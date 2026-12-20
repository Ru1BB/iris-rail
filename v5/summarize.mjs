// Verify the saved comparisons or use one or more fresh result shards supplied on the command line.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const local=path=>new URL(path,import.meta.url);
const read=path=>JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
const digest=path=>createHash('sha256').update(readFileSync(local(path))).digest('hex');
const versions={release:digest('../v4/controller.js'),candidate:digest('../controller.js')};
const opponents=['hunter','holder','brawler','duo','random','v2','v3'];
const id=r=>[r.n,r.opponent,r.side].join('/');
const past=Array.from({length:8},(_,i)=>read(local('../v4/results/part'+i+'.json')).rows)
  .flat().filter(r=>r.batch==='test'&&r.player==='v4');
const old=new Map(past.map(r=>[id(r),r]));

function summarize(mode,files) {
  const rows=files.flatMap(file=>{
    const data=read(file);
    assert.equal(data.mode,mode);
    assert.equal(data.rules_hash,'9b40fd0b');
    assert.deepEqual(data.versions,versions);
    assert.equal(data.verified,data.rows.length*2);
    return data.rows;
  });
  const expected=new Set();
  if(mode==='fresh'){
    for(let n=15001;n<=15032;n++)
      for(const opponent of opponents)for(const side of [0,1])expected.add(id({n,opponent,side}));
  }else{
    for(const r of past){
      if(r.w==='L'&&old.get(id({...r,side:1-r.side})).w==='L'&&
        (r.opponent==='hunter'||(r.family==='city'&&['v2','v3'].includes(r.opponent))))expected.add(id(r));
    }
  }
  assert.equal(expected.size,mode==='fresh'?448:24);
  const maps=new Map(),totals={};
  const counts=()=>({W:0,D:0,L:0,refused:0});
  rows.sort((a,b)=>a.n-b.n||opponents.indexOf(a.opponent)-opponents.indexOf(b.opponent)||a.side-b.side);
  for(const r of rows){
    const {n,seed,opponent,side,family,release,candidate}=r;
    assert([0,1].includes(side)&&Number.isInteger(n)&&expected.delete(id(r)),id(r));
    assert.equal(seed,Math.imul(n,2654435761)>>>0);
    assert(['city','nature','bridge'].includes(family));
    if(mode==='focus'){
      const before=old.get(id(r));
      assert.equal(before.family,family);
      for(const k of ['ticks','w','reason','mapHash','refusals'])assert.deepEqual(release[k],before[k]);
    }
    for(const game of [release,candidate]){
      assert(['W','D','L'].includes(game.w));
      assert(['eliminated','hill_locked','hill','hp','draw'].includes(game.reason));
      assert(Number.isSafeInteger(game.ticks)&&game.ticks>0&&game.ticks<=4800);
      assert(Number.isSafeInteger(game.mapHash));
      assert(Array.isArray(game.refusals)&&game.refusals.every(x=>typeof x==='string'));
      for(const t of [game.firstGroundLoss,game.entered])assert(t===null||(Number.isInteger(t)&&t>=0&&t<=game.ticks));
      if(!maps.has(n))maps.set(n,[family,game.mapHash]);
      assert.deepEqual(maps.get(n),[family,game.mapHash]);
    }
    const tags=[opponent];
    if(mode==='fresh'&&!['v2','v3'].includes(opponent))tags.push('common');
    for(const tag of tags){
      const t=totals[tag]??={v4:counts(),v5:counts(),changes:{}};
      for(const [version,game] of [['v4',release],['v5',candidate]]){
        t[version][game.w]++;
        t[version].refused+=game.refusals.length;
      }
      const k=release.w+' to '+candidate.w;
      t.changes[k]=(t.changes[k]??0)+1;
    }
  }
  assert.equal(expected.size,0);
  const terrain={};
  for(const [family] of maps.values())terrain[family]=(terrain[family]??0)+1;
  return {verified:rows.length*2,terrain,totals};
}
const files=process.argv.slice(2);
const focus=summarize('focus',[local('results/focus.json')]);
const fresh=summarize('fresh',files.length?files:[local('results/fresh.json')]);
console.log(JSON.stringify({versions,focus,fresh},null,2));
