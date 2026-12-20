// Independent, local-only check. Supply the game's public rules JSON and simulator.
import { runMatch, makeHouseBot, verifyReplay, urbanFamilyFor } from "./sdk/arena-sim.mjs";
import { readFileSync } from "node:fs";
import "./controller.js";
const bot = globalThis.controller;
const {rules, rules_hash} = JSON.parse(readFileSync(new URL("./sdk/rules.json", import.meta.url)));
if (rules.version !== "s3.0.1") throw new Error("Expected the s3.0.1 rules");
const opts = {rules, terrain:{heightClamp:true}};
const record = {};
const maps = {};
let errors = 0, refusals = 0, verified = 0;
const candidate = {
  hello:h=>bot.hello(h),
  draft:h=>bot.draft(h),
  tick(o) {
    try {return {tick:o.tick,...bot.tick(o)};}
    catch(e) {if (!errors++) console.log(e); return {tick:o.tick,units:[]};}
  }
};
for (let n = 21; n <= 44; ++n) {
  const seed = Math.imul(n, 2654435761) >>> 0;
  const family = urbanFamilyFor(seed, rules.urban.families);
  for (const style of ["hunter", "brawler", "holder", "random"]) {
    for (const side of [0,1]) {
      const players = [candidate,makeHouseBot({style,seed:7})];
      if (side) players.reverse();
      const {replay,final} = runMatch(seed, ...players, {...opts, onTick(st, events) {
        for (const e of events) if (e.kind==="refused" && e.side === side) ++refusals;
      }});
      if (replay.header.rulesHash !== rules_hash) throw new Error("Unexpected sim rules hash " + replay.header.rulesHash);
      const result = final.winner === side ? 0 : final.winner === 1-side ? 1 : 2;
      (record[style] ??= [0,0,0])[result]++;
      (maps[family] ??= [0,0,0])[result]++;
      if (result !== 0) console.log({n,seed,family,style,side,result,score:final.score,reason:final.reason});
      if (verifyReplay(replay,opts).ok) ++verified;
      else throw new Error("Replay mismatch");
    }
  }
}
console.log({rules_hash,record,maps,errors,refusals,verified});
if (errors || refusals || verified !== 192) process.exitCode = 1;
