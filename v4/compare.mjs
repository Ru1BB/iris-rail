// Local benchmark. node compare.mjs SDK_DIR [shardNumber shardCount] > trials.json
// Both starting sides of a set always go into the same shard.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {strict as assert} from 'node:assert';

const [folder='sdk',start='0',count='1']=process.argv.slice(2);
assert(+start>=0&&+start<+count&&Number.isSafeInteger(+count)&&Number.isSafeInteger(+start));
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const sim=resolve(folder,'arena-sim.mjs');
assert.equal(hash(sim),'e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a');
const {rules,rules_hash}=JSON.parse(readFileSync(resolve(folder,'rules.json'),'utf8').replace(/^\uFEFF/,''));
assert.equal(rules_hash,'9b40fd0b');
assert.equal(rules.version,'s3.0.1');
const {runMatch,makeHouseBot,urbanFamilyFor,verifyReplay}=await import(pathToFileURL(sim));
const opts={rules,terrain:{heightClamp:true}};
const versions=Object.fromEntries(['v2','wing','v3','controller'].map(f=>[f,hash(new URL(f+'.js',import.meta.url))]));
await import('./v2.js');
const v2=globalThis.controller;
await import('./wing.js');
const duo=globalThis.trainingOpponent;
await import('./v3.js');
const v3=globalThis.controller;
await import('./controller.js');
const v4=globalThis.controller;
const local={v2,duo,v3,v4};
assert.equal(new Set(Object.values(local)).size,4);
const players=['v2','v3','v4'],priority=['duo','hunter','holder'];
const tasks=[['v4','v3'],['v4','v2'],['v3','v2']];
for(const bot of players)for(const foe of [...priority,'brawler','random'])tasks.push([bot,foe]);
const batches=[
  ['test',12801,12896,tasks],
  ['repeat',9281,9344,priority.map(foe=>['v4',foe])],
  ['cityReplayMap',0,0,players.map(bot=>[bot,'duo'])]
];
const rows=[];
let i=0;
for(const [batch,first,last,pairs] of batches){
  for(let n=first;n<=last;n++){
    const seed=n?Math.imul(n,2654435761)>>>0:222424777;
    const family=urbanFamilyFor(seed,rules.urban.families);
    for(const [player,opponent] of pairs){
      if(i++ % +count!==+start)continue;
      for(const side of [0,1]){
        let errors=0,launched=0,hits=0,airLost=0;
        const rockets=new Set(),drones=new Set(),shells=new Set(),refusals=[];
        const choices=[];
        // The SDK can recover from controller exceptions or invalid drafts. Reject
        // such runs, recording the actual map-dependent draft exactly once.
        function guard(bot,seat){
          return {
            draft(h){
              try{
                const pick=bot.draft(h);
                choices[seat]=pick?.slice();
                return pick;
              }catch(e){errors++;throw e}
            },
            hello(h){
              if(seat===side)for(const u of h.units){
                if(u.kind==='missile')rockets.add(u.id);
                if(u.kind==='drone')drones.add(u.id);
              }
              try{return bot.hello(h)}catch(e){errors++;throw e}
            },
            tick(o){
              try{return bot.tick(o)}catch(e){errors++;throw e}
            }
          };
        }
        const opponentBot=local[opponent]??makeHouseBot({style:opponent,seed:Math.imul(n,2246822519)>>>0});
        const bots=[guard(local[player],side),guard(opponentBot,1-side)];
        if(side)bots.reverse();
        const {replay,final}=runMatch(seed,...bots,{...opts,onTick(state,events){
          for(const e of events){
            if(e.kind==='refused'&&e.side===side)refusals.push(e.reason);
            if(e.kind==='fire'&&rockets.has(e.unit)){launched++;shells.add(e.shell)}
            if(e.kind==='hit'&&shells.delete(e.shell))hits++;
            if(e.kind==='destroyed'&&drones.has(e.unit)&&state.tick<=rules.tickHz*30)airLost++;
          }
        }});
        assert.equal(errors,0);
        assert.equal(replay.header.rulesHash,rules_hash);
        assert.deepEqual(replay.header.drafts[side],choices[side]);
        if(local[opponent])assert.deepEqual(replay.header.drafts[1-side],choices[1-side]);
        assert.equal(verifyReplay(replay,opts).ok,true);
        const w=final.winner===side?'W':final.winner===1-side?'L':'D';
        rows.push({batch,n,seed,side,player,opponent,family,w,reason:final.reason,ticks:final.tick,
          draft:choices[side],mapHash:replay.header.mapHash,refusals,launched,hits,airLost});
      }
    }
  }
}
console.log(JSON.stringify({versions,verified:rows.length,rows}));
