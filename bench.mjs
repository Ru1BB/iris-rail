// Local, deterministic two-sided trials. No network, no account, no match API.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {strict as assert} from 'node:assert';
import {performance} from 'node:perf_hooks';
const [sdk='sdk',part='0',count='1']=process.argv.slice(2);
assert(Number.isInteger(+count) && +count>=1 && +count<=64);
assert(Number.isInteger(+part) && +part>=0 && +part<+count);
const digest = data => createHash('sha256').update(data).digest('hex');
const sim = pathToFileURL(resolve(sdk,'arena-sim.mjs'));
assert.equal(digest(readFileSync(sim)), 'e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a','SDK contents changed');
const {runMatch,makeHouseBot,verifyReplay,urbanFamilyFor}=await import(sim.href);
const {rules,rules_hash}=JSON.parse(readFileSync(resolve(sdk,'rules.json'),'utf8'));
assert.equal(rules.version,'s3.0.1');
assert.equal(rules_hash,'9b40fd0b');
const options={rules,terrain:{heightClamp:true}};
const bots={},sha={};
for(const [id,file] of [['v1','v1.js'],['v2','controller.js']]){
  const url=new URL(file,import.meta.url);
  sha[id]=digest(readFileSync(url));
  await import(url.href);
  bots[id]=globalThis.controller;
  delete globalThis.controller;
}
assert.equal(sha.v1,'26ebf7a1158b5790eb15f677c3f9209e3c881ffa1d153104c71b8dbda02e1634');
// The game engine tolerates broken controllers. Fail this test if that happens.
let failures=[],refused=0,elapsed=[],init=[],games=[];
function guarded(bot,measure){
  const wrapper={};
  for(const fn of ['draft','hello','tick'])wrapper[fn]=o=>{
    try {
      const t=measure?performance.now():0;
      const result=bot[fn](o);
      if(measure)(fn==='tick'?elapsed:init).push(performance.now()-t);
      if(fn==='tick')assert(Array.isArray(result.units));
      return result;
    } catch(error){failures.push(String(error));throw error;}
  };
  return wrapper;
}
let serial=0;
function paired(suite,n,version,style){
  if(serial++ % +count !== +part)return;
  const seed=Math.imul(n,2654435761)>>>0;
  const houseSeed=style==='v1'?null:suite==='baseline'?7:Math.imul(n,2246822519)>>>0;
  const family=urbanFamilyFor(seed,rules.urban.families);
  const results=[];
  for(const side of [0,1]){
    const inputs=[guarded(bots[version],version==='v2'),style==='v1'?
      guarded(bots.v1,false):makeHouseBot({style,seed:houseSeed})];
    if(side)inputs.reverse();
    const {replay,final}=runMatch(seed,...inputs,{...options,onTick(_,events){
      for(const e of events)if(e.kind==='refused' && (e.side===side || style==='v1'))refused++;
    }});
    assert.deepEqual(failures,[]);
    assert.equal(refused,0);
    assert.equal(replay.header.rulesHash,rules_hash);
    assert.equal(verifyReplay(replay,options).ok,true);
    const w=final.winner===side?'W':final.winner===1-side?'L':'D';
    results.push([w,final.reason,final.tick,final.score[side],final.score[1-side]]);
  }
  games.push({suite,n,seed,family,version,style,houseSeed,results});
}
for(const [suite,first,last] of [['baseline',21,44],['unseen',1001,1064]])
  for(let n=first;n<=last;n++)
    for(const style of ['hunter','brawler','holder','random'])
      for(const v of ['v1','v2'])paired(suite,n,v,style);
for(let n=1201;n<=1392;n++)paired('duel',n,'v2','v1');
elapsed.sort((a,b)=>a-b);
console.log(JSON.stringify({sha,rules_hash,part:+part,count:+count,verified:games.length*2,
  refused,failures,profile:{ticks:elapsed.length,p99ms:elapsed[Math.floor(elapsed.length*.99)],maxInitMs:Math.max(...init)},games}));
