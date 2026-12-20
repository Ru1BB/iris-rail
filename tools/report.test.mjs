import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { collect, report } from './report.mjs';

const read = f => readFileSync(new URL(f,import.meta.url),'utf8').replace(/\r\n/g, '\n');
const sample = () => JSON.parse(read('sample.json'));
const bot = 'iris-rail';
const date = '2026-12-20';
const run = (...docs) => report(docs,bot,date);

test('published example matches generated output exactly', () => {
  assert.equal(run(sample()),read('sample.md'));
});

test('B plays spawn 1 then 0, while scores and winner stay in A/B order', () => {
  const row = collect([sample()],bot).sets[0];
  assert.equal(row.result,'Draw');
  assert.deepEqual(row.games.map(g => [g.spawn,g.result,g.ours,g.theirs]),[
    [1,'Win',2244,0], [0,'Loss',3400,67],
  ]);
  assert.deepEqual(row.games[1].losses,[650,1229,1648]);
  assert.match(run(sample()),/3333-point lead/);
});

test('A perspective reverses outcomes, scores, stats and kills exactly once', () => {
  const row = collect([sample()],'seeker').sets[0];
  assert.deepEqual(row.games.map(g => [g.spawn,g.result,g.ours,g.theirs]),[
    [0,'Loss',0,2244], [1,'Win',67,3400],
  ]);
  assert.equal(row.ours.fires,47);
  assert.deepEqual(row.games[0].losses,[400,963,1306]);
});

test('two single sets and a repeated summary give two sets, not three', () => {
  const summary = sample();
  delete summary.stats;
  const other = sample();
  other.id = 'm_other';
  other.games[1].winner = 1;
  other.winner = 1;
  delete other.stats;
  const md = run({matches:[summary]},[other],sample());
  assert.match(md,/Sets 1–0–1 · Games 3–1–0/);
  assert.match(md,/duplicates 1/);
  assert.equal(md.split('Counters for the entire set').length,2);
  assert.equal(md.split('[Watch]').length,5);
  assert.equal(md.split('[JSONL]').length,5);
});

test('waiting, scrimmage, cup, other theater and unrelated results are excluded', () => {
  const extra = [
    {id:'m_queued',status:'queued'},
    {...sample(),id:'scr_friendly'},
    {...sample(),ladder:'cup'},
    {...sample(),theater:'air'},
    {...sample(),b:{bot:'someone-else'}},
  ];
  assert.deepEqual(collect([[...extra,sample()]],bot).skipped,
    {unfinished:1,otherLadders:3,otherBots:1,duplicates:0});
  assert.throws(() => run(extra), /No completed/);
});

test('missing detail or score is not a measured zero', () => {
  const row = sample();
  row.games[1].score[1] = null;
  row.stats[1].sandbox = null;
  assert.match(run(row),/All games \| 2 \| 1–1–0 \| —–67/);
  assert.doesNotMatch(run(row),/Review priority/);
  assert.ok(run(row).includes('513 | 0 | — | —'));
  delete row.stats;
  assert.doesNotMatch(run(row),/Counters for the entire set/);
});

test('a drawn game and reversed array order still work', () => {
  const row = sample();
  row.winner = 0;
  row.games[0].winner = null;
  row.games[0].reason = 'draw';
  row.games.reverse();
  delete row.stats;
  const md = run(row);
  assert.match(md,/Sets 0–1–0 · Games 0–1–1/);
  assert.match(md,/Game 1 \| 1 \| 0–0–1/);
});

test('malformed or contradictory records fail before rendering', () => {
  for (const edit of [
    r => { r.games[1].swap = false; },
    r => { r.games[1].g = 1; },
    r => { r.games.pop(); },
    r => { delete r.winner; },
    r => { r.games[1].winner = 3; },
    r => { r.games[0].score = [-1,2]; },
    r => { r.id = 'm_x)[unsafe](url)'; },
  ]) {
    const row = sample();
    edit(row);
    assert.throws(() => run(row), /invalid/);
  }
  const conflict = sample();
  conflict.games[1].score[1]++;
  assert.throws(() => run(sample(), conflict), /Conflicting/);
  assert.throws(() => report([sample()],bot,'2026-02-29'), /retrieval date/);
});

test('game links are built from validated set ID and game number', () => {
  const row = sample();
  row.games[1].watch_url = 'https://invalid.example/';
  row.games[1].replay_url = 'https://invalid.example/';
  const md = run(row);
  assert.doesNotMatch(md,/invalid\.example/);
  assert.ok(md.includes('https://battle.training/watch?match=m_1d4a2b709bf4&game=2'));
  assert.ok(md.includes('https://api.battle.training/api/replays/m_1d4a2b709bf4.jsonl?game=2'));
});
