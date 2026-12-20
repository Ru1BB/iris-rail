// Optional paired comparison. Requires the pinned official SDK to run games.
// Print a plan without loading external code: node v5/compare.mjs --plan [focus|fresh]
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [sdk='--plan',mode='focus',part='0',count='1']=process.argv.slice(2);
assert(Number.isSafeInteger(+count)&&+count>=1&&+count<=32);
assert(Number.isSafeInteger(+part)&&+part>=0&&+part<+count);
assert(['focus','fresh'].includes(mode));
const read=p=>readFileSync(new URL(p,import.meta.url));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const repo='../';
const source=JSON.parse(read(repo+'v4/summary.json')).versions;
const versions={release:hash(read(repo+'v4/controller.js')),candidate:hash(read(repo+'controller.js'))};
assert.equal(versions.release,source.controller);
for(const name of ['v2','v3','wing'])assert.equal(hash(read(repo+'v4/'+name+'.js')),source[name]);
const history=Array.from({length:8},(_,n)=>JSON.parse(read(repo+'v4/results/part'+n+'.json')).rows)
  .flat().filter(r=>r.batch==='test'&&r.player==='v4');
const pairs=[];
if(mode==='focus'){
  for(const r of history.filter(r=>r.side===0).sort((a,b)=>a.n-b.n)){
    const swapped=history.find(t=>t.n===r.n&&t.opponent===r.opponent&&t.side===1);
    if(r.w!=='L'||swapped.w!=='L')continue;
    if(r.opponent==='hunter'||(r.family==='city'&&['v2','v3'].includes(r.opponent)))
      pairs.push([r.n,r.opponent]);
  }
  assert.equal(pairs.length,12);
}else{
  for(let n=15001;n<=15032;n++)
    for(const foe of ['hunter','holder','brawler','duo','random','v2','v3'])pairs.push([n,foe]);
}
const plan=pairs.filter((_,i)=>i % +count===+part).flatMap(([n,opponent])=>[0,1].map(side=>({n,opponent,side,seed:Math.imul(n,2654435761)>>>0})));
assert.equal(new Set(plan.map(p=>[p.n,p.opponent,p.side].join('/'))).size,plan.length);
const previous=p=>history.find(r=>r.n===p.n&&r.opponent===p.opponent&&r.side===p.side);
for(const p of plan)if(mode==='focus')assert.equal(previous(p).seed,p.seed);else assert(!history.some(r=>r.seed===p.seed));
if(sdk==='--plan'){
  console.log(JSON.stringify({mode,versions,plannedGames:plan.length*2,plan},null,2));
  process.exit(0);
}
const sim=resolve(sdk,'arena-sim.mjs');
assert.equal(hash(readFileSync(sim)),'e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a');
const {rules,rules_hash}=JSON.parse(readFileSync(resolve(sdk,'rules.json'),'utf8').replace(/^\uFEFF/,''));
assert.equal(rules_hash,'9b40fd0b');
assert.equal(rules.version,'s3.0.1');
const {runMatch,makeHouseBot,verifyReplay,urbanFamilyFor}=await import(pathToFileURL(sim));
const local={};
for(const [name,file] of Object.entries({release:repo+'v4/controller.js',candidate:repo+'controller.js',v2:repo+'v4/v2.js',v3:repo+'v4/v3.js',duo:repo+'v4/wing.js'})){
  await import(file);
  local[name]=name==='duo'?globalThis.trainingOpponent:globalThis.controller;
}
assert.equal(new Set(Object.values(local)).size,5);
const opts={rules,terrain:{heightClamp:true}};
function play(p,version){
  const {opponent,seed,n,side}=p;
  const errors=[],refusals=[],drafts=[],ground=new Set();
  let firstGroundLoss=null,entered=null,centre;
  function guard(bot,seat){
    return Object.fromEntries(['draft','hello','tick'].map(method=>[method,arg=>{
      try{
        if(seat===side&&method==='hello'){
          for(const u of arg.units)if(u.kind!=='drone')ground.add(u.id);
          centre=arg.objectives.reduce((a,b)=>a.weight>b.weight?a:b);
        }
        if(seat===side&&method==='tick'&&entered===null&&arg.units.some(u=>u.alive&&u.kind==='mbt'&&Math.hypot(u.x-centre.x,u.y-centre.y)<=centre.radius))entered=arg.tick;
        const out=bot[method](arg);
        if(method==='draft')drafts[seat]=out?.slice();
        return out;
      }catch(e){errors.push(String(e));throw e}
    }]));
  }
  const foe=local[opponent]??makeHouseBot({style:opponent,seed:Math.imul(n,2246822519)>>>0});
  const bots=[guard(local[version],side),guard(foe,1-side)];
  if(side)bots.reverse();
  const {final,replay}=runMatch(seed,...bots,{...opts,onTick(state,events){
    for(const e of events){
      if(e.kind==='refused'&&e.side===side)refusals.push(e.reason);
      if(e.kind==='destroyed'&&ground.has(e.unit)&&firstGroundLoss===null)firstGroundLoss=state.tick;
    }
  }});
  assert.deepEqual(errors,[]);
  assert.equal(replay.header.rulesHash,rules_hash);
  assert.deepEqual(replay.header.drafts[side],drafts[side]);
  if(local[opponent])assert.deepEqual(replay.header.drafts[1-side],drafts[1-side]);
  assert.equal(verifyReplay(replay,opts).ok,true);
  const w=final.winner===side?'W':final.winner===1-side?'L':'D';
  return {w,reason:final.reason,ticks:final.tick,mapHash:replay.header.mapHash,refusals,firstGroundLoss,entered};
}
const rows=[],totals={};
for(const p of plan){
  if(rows.length%12===0)console.error(mode,part,rows.length,plan.length);
  const release=play(p,'release');
  if(mode==='focus'){
    const prior=previous(p);
    for(const k of ['w','reason','ticks','mapHash','refusals'])assert.deepEqual(release[k],prior[k],'Baseline diverged on '+JSON.stringify(p)+' '+k);
  }
  const candidate=play(p,'candidate');
  assert.equal(release.mapHash,candidate.mapHash);
  rows.push({...p,family:urbanFamilyFor(p.seed,rules.urban.families),release,candidate});
  const key=release.w+' to '+candidate.w;
  const tally=totals[p.opponent]??={};
  tally[key]=(tally[key]??0)+1;
}
console.log(JSON.stringify({mode,versions,rules_hash,verified:rows.length*2,totals,rows}));
