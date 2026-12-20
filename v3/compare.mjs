// Usage: node compare.mjs SDK_DIR [shardNumber shardCount]
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {strict as assert} from 'node:assert';
import './v2.js';
const v2=globalThis.controller;
await import('./wing.js');
const wing=globalThis.controller,duo=globalThis.trainingOpponent;
await import('./controller.js');
const v3=globalThis.controller;
const [folder='sdk',start='0',count='1']=process.argv.slice(2);
assert(+start>=0&&+start<+count&&Number.isInteger(+count)&&Number.isInteger(+start));
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const sim=resolve(folder,'arena-sim.mjs');
assert.equal(hash(sim),'e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a');
const {rules,rules_hash}=JSON.parse(readFileSync(resolve(folder,'rules.json'),'utf8'));
assert.equal(rules_hash,'9b40fd0b');
assert.equal(rules.version,'s3.0.1');
const {runMatch,makeHouseBot,urbanFamilyFor,verifyReplay}=await import(pathToFileURL(sim));
const opts={rules,terrain:{heightClamp:true}};
const rows=[];
const local={v2,wing,duo,v3};
const versions=Object.fromEntries(['v2','wing','controller'].map(f=>[f,hash(new URL(f+'.js',import.meta.url))]));
const tasks=[['v3','v2'],['v3','wing']];
for(const bot of ['v2','wing','v3']) for(const foe of ['duo','hunter','holder','brawler','random'])tasks.push([bot,foe]);
let i=0;
for(const [batch,first,last] of [['test',9281,9344],['repeat',6101,6148],['cityReplayMap',0,0]]){
 for(let n=first;n<=last;n++){
  const seed=n?Math.imul(n,2654435761)>>>0:222424777;
  const family=urbanFamilyFor(seed,rules.urban.families);
  for(const [player,opponent] of tasks){
    if(batch==='repeat'&&(player!=='v3'||opponent==='wing'))continue;
    if(batch==='cityReplayMap'&&opponent!=='duo')continue;
    if(i++ % +count!==+start)continue;
    for(const side of [0,1]){
      let errors=0,launched=0,hits=0,airLost=0;
      const guard=b=>Object.fromEntries(['draft','hello','tick'].map(k=>[k,arg=>{
        try{return b[k](arg)} catch(e){errors++;throw e}
      }]));
      const own=guard(local[player]),hello=own.hello;
      const rockets=new Set(),drones=new Set(),shells=new Set();
      own.hello=h=>{
        for(const u of h.units){
          if(u.kind==='missile')rockets.add(u.id);
          if(u.kind==='drone')drones.add(u.id);
        }
        return hello(h);
      };
      const players=[own,guard(local[opponent]??makeHouseBot({style:opponent,seed:Math.imul(n,2246822519)>>>0}))];
      if(side)players.reverse();
      const refusals=[];
      const {replay,final}=runMatch(seed,...players,{...opts,onTick(state,events){
        for(const e of events){
          if(e.kind==='refused'&&e.side===side)refusals.push(e.reason);
          if(e.kind==='fire'&&rockets.has(e.unit)){launched++;shells.add(e.shell)}
          if(e.kind==='hit'&&shells.delete(e.shell))hits++;
          if(e.kind==='destroyed'&&drones.has(e.unit)&&state.tick<=600)airLost++;
        }
      }});
      assert.equal(errors,0);
      assert.equal(replay.header.rulesHash,rules_hash);
      assert.deepEqual(replay.header.drafts[side],local[player].draft());
      assert.equal(verifyReplay(replay,opts).ok,true);
      const w=final.winner===side?'W':final.winner===1-side?'L':'D';
      rows.push({batch,n,seed,side,player,opponent,family,w,reason:final.reason,ticks:final.tick,refusals,launched,hits,airLost});
    }
  }
 }
}
console.log(JSON.stringify({versions,verified:rows.length,rows}));
