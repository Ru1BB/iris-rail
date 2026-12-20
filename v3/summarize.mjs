import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
const files=process.argv.slice(2);
const input=files.length?files:Array.from({length:8},(_,i)=>new URL('./results/part'+i+'.json',import.meta.url));
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const versions=Object.fromEntries(['v2','wing','controller'].map(f=>[f,hash(new URL(f+'.js',import.meta.url))]));
const games=input.flatMap(file=>{
  const data=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  assert.deepEqual(data.versions,versions);
  assert.equal(data.verified,data.rows.length);
  return data.rows;
});
const house=['hunter','holder','brawler','random'];
const foes=['duo',...house];
const players=['v2','wing','v3'];
const expected={test:2176,repeat:576,cityReplayMap:6};
const report={};
for(const [batch,count] of Object.entries(expected)){
  const rows=games.filter(r=>r.batch===batch);
  assert.equal(rows.length,count);
  const sets=new Map(),ids=new Set(),pd={},fam={},totals={},paired={},issues={},maps=new Map();
  for(const g of rows){
    const {n,seed,side,player,opponent,family,w,refusals}=g;
    assert([0,1].includes(side)&&players.includes(player)&&['W','D','L'].includes(w));
    assert(foes.includes(opponent)||(player==='v3'&&['v2','wing'].includes(opponent)));
    assert(['nature','city','bridge'].includes(family));
    assert(g.ticks>0&&g.ticks<=4800&&g.hits>=0&&g.hits<=g.launched);
    if(batch==='test')assert(n>=9281&&n<=9344);
    if(batch==='repeat')assert(n>=6101&&n<=6148&&player==='v3'&&opponent!=='wing');
    if(batch==='cityReplayMap')assert(n===0&&opponent==='duo');
    assert(Number.isInteger(n)&&seed===(n?Math.imul(n,2654435761)>>>0:222424777));
    if(maps.has(n))assert.equal(maps.get(n),family);
    else {maps.set(n,family); fam[family]=(fam[family]??0)+1;}
    const tag=player+' vs '+opponent,key=tag+'/'+n;
    assert(!ids.has(key+'/'+side));ids.add(key+'/'+side);
    const pair=sets.get(key)??[];
    pair.push(w==='W'?1:w==='L'?-1:0);
    sets.set(key,pair);
    const tags=[tag];
    if(house.includes(opponent))tags.push(player+' vs house');
    if(foes.includes(opponent))tags.push(player+' vs common');
    for(const label of tags){
      const r=totals[label]??={W:0,D:0,L:0,refused:0,launched:0,hits:0,airLostEarly:0};
      r[w]++;r.refused+=refusals.length;r.launched+=g.launched;r.hits+=g.hits;r.airLostEarly+=g.airLost;
      const f=(pd[label]??={})[family]??={W:0,D:0,L:0};
      f[w]++;
    }
    for(const why of refusals){
      const d=issues[player]??={};
      d[why]=(d[why]??0)+1;
    }
  }
  for(const [k,pair] of sets){
    assert.equal(pair.length,2);
    const v=paired[k.split('/')[0]]??={W:0,D:0,L:0};
    v[pair[0]+pair[1]>0?'W':pair[0]+pair[1]<0?'L':'D']++;
  }
  report[batch]={verified:count,maps:fam,totals,paired,issues,families:pd};
}
assert.equal(games.length,Object.values(expected).reduce((a,b)=>a+b));
console.log(JSON.stringify({versions,verified:games.length,...report},null,2));
