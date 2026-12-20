#!/usr/bin/env node
// Offline review of two-game sets from the public battle.training Armor ladder.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const api = 'https://api.battle.training/api';
const code = value => '`' + String(value ?? 'unknown').replace(/[`|\r\n]/g, '_') + '`';
const results = ['Win', 'Loss', 'Draw'];
const names = {eliminated: 'Elimination', hill_locked: 'Locked lead', hill: 'Objectives', hp: 'Remaining HP', draw: 'Draw'};
const count = v => Number.isSafeInteger(v) && v >= 0;
const metric = v => count(v) ? v : '—';
const outcome = (winner, seat) => winner === null ? 'Draw' : winner === seat ? 'Win' : 'Loss';
const score = (a,b) => `${metric(a)}–${metric(b)}`;
const total = values => values.every(count) ? values.reduce((n,x) => n+x,0) : null;
const tallies = rows => results.map(key => rows.filter(r => r.result === key).length).join('–');
const isWinner = value => [0,1,null].includes(value);
const byGame = (a,b) => a.g - b.g;

function numericStats(stats, game) {
  if (!Array.isArray(stats?.kills)) return null;
  const ticks = stats.kills.filter(k => k?.game === game.g).map(k => k.tick);
  if (!ticks.every(t => count(t) && t <= game.ticks)) return null;
  return ticks.sort((a,b) => a-b);
}

// A and B are stable throughout the JSON. Only replay spawn indices change.
function normalize(m, bot) {
  function check(valid, what) {
    if (!valid) throw new Error(`${m.id}: invalid ${what}`);
  }
  check(/^m_[A-Za-z0-9_-]+$/.test(m.id), 'match ID');
  check(typeof m.a?.bot === 'string' && typeof m.b?.bot === 'string' && m.a.bot !== m.b.bot, 'players');
  check(isWinner(m.winner), 'set winner');
  check(m.set_size === 2 && Array.isArray(m.games) && m.games.length === 2, 'set size');
  const seat = m.a.bot === bot ? 0 : 1;
  const players = [m.a, m.b];
  const games = m.games.slice().sort(byGame).map((g,i) => {
    check(g?.g === i+1 && typeof g.swap === 'boolean', 'game number or swap');
    check(isWinner(g.winner), 'game winner');
    check(count(g.ticks) && typeof g.reason === 'string', 'duration or end reason');
    check(Array.isArray(g.score) && g.score.length === 2 && g.score.every(n => n === null || count(n)), 'score');
    const ours = g.score[seat], theirs = g.score[1-seat];
    const result = outcome(g.winner, seat);
    return {
      g: g.g, swap: g.swap, spawn: g.swap ? 1-seat : seat, result,
      ours, theirs, ticks: g.ticks, reason: g.reason,
      lostAhead: result === 'Loss' && count(ours) && count(theirs) && ours > theirs,
      kills: numericStats(m.stats?.[seat], g), losses: numericStats(m.stats?.[1-seat], g),
    };
  });
  check(games[0].spawn !== games[1].spawn, 'spawn swap');
  return {
    id:m.id, seat, version:players[seat].version, rival:players[1-seat].bot,
    rivalVersion:players[1-seat].version, result:outcome(m.winner,seat), games,
    // Set-level counters have no per-game breakdown. Keep them here.
    ours:m.stats?.[seat], theirs:m.stats?.[1-seat],
  };
}

function sameSet(a,b) {
  const snapshot = s => JSON.stringify([s.seat,s.rival,s.result,s.version,s.rivalVersion,
    s.games.map(({kills,losses,...game}) => game)]);
  return snapshot(a) === snapshot(b);
}

export function collect(inputs,bot) {
  if (typeof bot !== 'string' || !bot.trim()) throw new Error('Specify a bot name');
  const sets = new Map();
  const skipped = {unfinished:0, otherLadders:0, otherBots:0, duplicates:0};
  for (const doc of inputs) {
    const rows = Array.isArray(doc) ? doc : (doc?.matches ?? [doc]);
    if (!Array.isArray(rows)) throw new Error('Expected a matches array');
    for (const m of rows) {
      if (typeof m?.id !== 'string' || typeof m.status !== 'string') throw new Error('Expected a match ID and status');
      if (m.status !== 'done') { skipped.unfinished++; continue; }
      if (m.ladder !== 'public' || (m.theater && m.theater !== 'armor') || m.id.startsWith('scr_')) {
        skipped.otherLadders++; continue;
      }
      if (m.a?.bot !== bot && m.b?.bot !== bot) { skipped.otherBots++; continue; }
      const row = normalize(m,bot);
      const old = sets.get(row.id);
      if (old) {
        if (!sameSet(old,row)) throw new Error(`Conflicting results for ${row.id}`);
        skipped.duplicates++;
        if (old.ours || !row.ours) continue;
      }
      sets.set(row.id,row);
    }
  }
  if (!sets.size) throw new Error(`No completed public Armor sets for ${bot}`);
  return {sets:[...sets.values()], skipped};
}

const reasonName = key => Object.hasOwn(names,key) ? names[key] : code(key);
const timings = ticks => ticks === null ? '—' : ticks.join(', ') || 'None';
const rowStats = stats => [stats?.fires,stats?.hits,stats?.damageDealt,stats?.damageTaken,
  stats?.blocked,stats?.refused,stats?.sandbox?.timeouts,stats?.sandbox?.exceptions].map(metric).join(' | ');
const link = (id, g) => `[Watch](https://battle.training/watch?match=${id}&game=${g}) · [JSONL](${api}/replays/${id}.jsonl?game=${g})`;
const aggregate = rows => score(total(rows.map(r => r.ours)),total(rows.map(r => r.theirs)));
const validDate = day => /^\d{4}-\d{2}-\d{2}$/.test(day)
  && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;

export function report(inputs,bot,day) {
  if (!validDate(day)) throw new Error('Provide a valid retrieval date (YYYY-MM-DD)');
  const {sets,skipped} = collect(inputs,bot);
  const games = sets.flatMap(s => s.games);
  const ahead = games.filter(g => g.lostAhead).length;
  const out = [
    `# ${code(bot)} · Armor match review`, '',
    `Public ladder · Data retrieved ${day} · ${sets.length} completed ${sets.length === 1 ? 'set' : 'sets'} · ${games.length} games`, '',
    `**Sets ${tallies(sets)} · Games ${tallies(games)}** (wins–losses–draws). Scores show ${code(bot)} first.`, '',
  ];
  if (ahead) out.push(`**Review priority** · ${ahead} ${ahead === 1 ? 'loss' : 'losses'} with a higher final objective score. Check the closing ticks in the linked replays.`,'');
  out.push('## Game order and spawns', '',
    '| Sample | Games | W–L–D | Objectives |',
    '| :--- | ---: | :---: | ---: |');
  for (const [label, subset] of [
    ['Game 1', games.filter(g => g.g === 1)],
    ['Game 2', games.filter(g => g.g === 2)],
    ['Spawn 0', games.filter(g => g.spawn === 0)],
    ['Spawn 1', games.filter(g => g.spawn === 1)],
    ['All games', games],
  ]) out.push(`| ${label} | ${subset.length} | ${tallies(subset)} | ${aggregate(subset)} |`);
  out.push('', 'Order and spawn are separate views of the same games. Both players act simultaneously. A spawn split alone cannot establish a map advantage.', '',
    '## How games ended', '', '| End condition | Games | W–L–D |', '| :--- | ---: | :---: |');
  for (const reason of new Set(games.map(g => g.reason))) {
    const subset = games.filter(g => g.reason === reason);
    out.push(`| ${reasonName(reason)} | ${subset.length} | ${tallies(subset)} |`);
  }
  for (const s of sets) {
    out.push('', `## ${s.result} vs ${code(s.rival)} · [${s.id}](${api}/matches/${s.id})`, '',
      `${code(bot)} ${code(s.version)} (${'AB'[s.seat]}) vs ${code(s.rival)} ${code(s.rivalVersion)} (${'AB'[1-s.seat]}). Combined objectives **${aggregate(s.games)}**.`, '',
      '| Game | Swapped | Spawn | Result | Objectives | End condition | Ticks | Replay |',
      '| ---: | :---: | ---: | :--- | ---: | :--- | ---: | :--- |');
    for (const g of s.games) {
      out.push(`| ${g.g} | ${g.swap ? 'Yes' : 'No'} | ${g.spawn} | ${g.result} | ${score(g.ours,g.theirs)} | ${reasonName(g.reason)} | ${g.ticks} | ${link(s.id,g.g)} |`);
    }
    if (s.result === 'Draw' && tallies(s.games) === '1–1–0') {
      out.push('', 'Each bot won one game. The set was a draw regardless of the combined objective score.');
    }
    for (const g of s.games.filter(g => g.lostAhead)) {
      const event = g.reason === 'eliminated' ? 'was eliminated' : 'lost';
      out.push('', `**Game ${g.g}.** ${code(bot)} ${event} at tick ${g.ticks} with a ${g.ours-g.theirs}-point lead.${g.losses?.length ? ' Review the moments before the opponent’s first recorded kill at tick '+g.losses[0]+'.' : ''}`);
    }
    if (s.games.some(g => g.kills !== null || g.losses !== null)) {
      out.push('', '| Game | Kills by our bot (ticks) | Kills by opponent (ticks) |',
        '| ---: | :--- | :--- |');
      for (const g of s.games) out.push(`| ${g.g} | ${timings(g.kills)} | ${timings(g.losses)} |`);
    }
    if (s.ours || s.theirs) {
      out.push('', 'Counters for the entire set', '',
        '| Bot | Shots | Hits | Damage dealt | Damage taken | Blocked | Refused | Timeouts | Exceptions |',
        '| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
        `| ${code(bot)} | ${rowStats(s.ours)} |`,
        `| ${code(s.rival)} | ${rowStats(s.theirs)} |`);
    }
  }
  out.push('', '## Sources and limits', '',
    `- [battle.training](https://battle.training/), retrieved ${day}. Each set links to its public match data. Scores and kills are regrouped from ${code(bot)}’s perspective.`,
    '- [Match rules](https://battle.training/docs/matchmaking) determine the result. The report uses the published winner fields. Replay links may expire.',
    '- [Open standings](https://battle.training/data) are credited to battle.training under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This report links to replays without redistributing them.',
    '- An em dash indicates unavailable data. Blocked counts are events. The report does not infer their causes.',
    `- Excluded input rows — unfinished or failed ${skipped.unfinished}, outside the public Armor ladder ${skipped.otherLadders}, other bots ${skipped.otherBots}, duplicates ${skipped.duplicates}.`,
    '');
  return out.join('\n');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const args = process.argv.slice(2);
    if (args.length < 5 || args[0] !== '--bot' || args[2] !== '--as-of') {
      throw new Error('Usage: node report.mjs --bot NAME --as-of YYYY-MM-DD match.json [more.json ...]');
    }
    const docs = args.slice(4).map(file => JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,'')));
    process.stdout.write(report(docs,args[1],args[3]));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
