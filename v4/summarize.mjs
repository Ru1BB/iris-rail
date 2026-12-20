// Offline checks against saved trials. Without arguments, read results/part0..7.json.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';

const files=process.argv.slice(2);
const input=files.length?files:Array.from({length:8},(_,i)=>new URL('./results/part'+i+'.json',import.meta.url));
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const versions=Object.fromEntries(['v2','wing','v3','controller'].map(f=>[f,hash(new URL(f+'.js',import.meta.url))]));
const games=input.flatMap(file=>{
  const data=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  assert.deepEqual(data.versions,versions);
  assert.equal(data.verified,data.rows.length);
  return data.rows;
});
const house=['hunter','holder','brawler','random'];
const priority=['duo','hunter','holder'],foes=['duo',...house];
const players=['v2','v3','v4'];
const expected={test:[12801,12896,18],repeat:[9281,9344,3],cityReplayMap:[0,0,3]};
const report={};
const score=()=>({W:0,D:0,L:0});
const add=(table,key)=>table[key]=(table[key]??0)+1;
const validCount=v=>Number.isSafeInteger(v)&&v>=0;
const allSeeds=new Set();
for(const [batch,[first,last,pairs]] of Object.entries(expected)){
  const count=(last-first+1)*pairs*2;
  const rows=games.filter(r=>r.batch===batch);
  assert.equal(rows.length,count);
  const sets=new Map(),ids=new Set(),families={},maps={},totals={},paired={},issues={},familySets={};
  const reasons={},refusalReasons={},drafts={},mapInfo=new Map(),draftInfo=new Map();
  rows.sort((a,b)=>a.n-b.n||a.player.localeCompare(b.player)||a.opponent.localeCompare(b.opponent)||a.side-b.side);
  for(const g of rows){
    const {n,seed,side,player,opponent,family,w,refusals,reason,draft,mapHash}=g;
    assert([0,1].includes(side)&&players.includes(player)&&['W','D','L'].includes(w));
    assert(foes.includes(opponent)||(player==='v4'&&['v3','v2'].includes(opponent))||(player==='v3'&&opponent==='v2'));
    assert(['nature','city','bridge'].includes(family));
    assert(['eliminated','hill_locked','hill','hp','draw'].includes(reason));
    assert(validCount(g.ticks)&&g.ticks>0&&g.ticks<=4800);
    assert(validCount(g.hits)&&validCount(g.launched)&&g.hits<=g.launched);
    assert(Array.isArray(draft)&&draft.length>=3&&draft.length<=5);
    assert(draft.every(d=>['missile','mbt','scout','drone','artillery','apc','engineer'].includes(d)));
    assert(validCount(g.airLost)&&g.airLost<=draft.filter(d=>d==='drone').length);
    assert(Array.isArray(refusals)&&refusals.every(r=>typeof r==='string'&&/^[a-z_]+$/.test(r)));
    if(batch==='repeat')assert(player==='v4'&&priority.includes(opponent));
    if(batch==='cityReplayMap')assert(opponent==='duo');
    assert(Number.isInteger(n)&&n>=first&&n<=last);
    assert(seed===(n?Math.imul(n,2654435761)>>>0:222424777));
    assert(Number.isSafeInteger(mapHash));
    if(mapInfo.has(n))assert.deepEqual(mapInfo.get(n),[family,mapHash]);
    else{
      assert(!allSeeds.has(seed));
      allSeeds.add(seed);
      mapInfo.set(n,[family,mapHash]);
      add(maps,family);
    }
    const draftKey=[player,n,side].join('/'),roster=draft.join(',');
    if(draftInfo.has(draftKey))assert.equal(draftInfo.get(draftKey),roster);
    else draftInfo.set(draftKey,roster);
    add(drafts[player]??={},roster);
    const tag=player+' vs '+opponent,key=tag+'/'+n;
    assert(!ids.has(key+'/'+side));ids.add(key+'/'+side);
    const tags=[tag];
    if(priority.includes(opponent))tags.push(player+' vs priority');
    if(house.includes(opponent))tags.push(player+' vs house');
    if(foes.includes(opponent))tags.push(player+' vs common');
    const pair=sets.get(key)??{tags,family,points:0,count:0};
    pair.points+=w==='W'?1:w==='L'?-1:0;
    pair.count++;sets.set(key,pair);
    for(const label of tags){
      const r=totals[label]??={...score(),refused:0,launched:0,hits:0,airLostEarly:0};
      r[w]++;r.refused+=refusals.length;r.launched+=g.launched;r.hits+=g.hits;r.airLostEarly+=g.airLost;
      const f=(families[label]??={})[family]??=score();f[w]++;
      const endings=(reasons[label]??={})[reason]??=score();endings[w]++;
      for(const why of refusals)add(refusalReasons[label]??={},why);
    }
    for(const why of refusals)add(issues[player]??={},why);
  }
  for(const {tags,family,points,count} of sets.values()){
    assert.equal(count,2);
    const result=points>0?'W':points<0?'L':'D';
    for(const label of tags){
      (paired[label]??=score())[result]++;
      ((familySets[label]??={})[family]??=score())[result]++;
    }
  }
  report[batch]={verified:count,maps,totals,paired,issues,families,familySets,reasons,refusalReasons,drafts};
}
assert.equal(games.length,Object.values(report).reduce((sum,r)=>sum+r.verified,0));
console.log(JSON.stringify({versions,verified:games.length,...report},null,2));
