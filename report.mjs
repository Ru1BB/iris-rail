// Read one complete result or all shards. Each record contains one two-leg set.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
const parts=process.argv.slice(2).map(file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,'')));
assert(parts.length>0,'Pass the JSON produced by bench.mjs');
parts.sort((a,b)=>a.part-b.part);
const sha=parts[0].sha;
for(const [id,file] of [['v1','v1.js'],['v2','controller.js']]){
  assert.equal(createHash('sha256').update(readFileSync(new URL(file,import.meta.url))).digest('hex'),sha[id]);
}
for(const [i,p] of parts.entries()){
  assert.equal(p.part,i);
  assert.equal(p.count,parts.length);
  assert.equal(p.rules_hash,'9b40fd0b');
  assert.deepEqual(p.sha,sha);
  assert.deepEqual(p.failures,[]);
  assert.equal(p.refused,0);
  assert.equal(p.verified,p.games.length*2);
}
const rows=parts.flatMap(p=>p.games);
rows.sort((a,b)=>a.suite.localeCompare(b.suite)||a.n-b.n||a.style.localeCompare(b.style)||a.version.localeCompare(b.version));
assert.equal(rows.length,896);
assert.equal(new Set(rows.map(r=>[r.suite,r.version,r.n,r.style].join('/'))).size,896);
const counts={};
const add=(category,k)=>{
  const t=counts[category]??={W:0,L:0,D:0};
  assert(['W','D','L'].includes(k));t[k]++;
};
let changed={};
const baseline=new Map();
for(const {suite,n,version,style,family,results} of rows){
  const id=suite+' '+version;
  assert.equal(results.length,2);
  let net=0;
  const score=w=>w==='W'?1:w==='L'?-1:0;
  for(const [side,[w]] of results.entries()){
    add(id+' games',w);add(id+' '+style,w);add(id+' '+family,w);add(id+' side'+side,w);
    net+=score(w);
    if(suite==='duel')continue;
    const key=[suite,n,style,side].join('/');
    if(version==='v1')baseline.set(key,score(w));
    else{
      const d=score(w)-baseline.get(key);
      assert(Number.isFinite(d));
      const pair=changed[suite]??={improved:0,worse:0,same:0};
      pair[d>0?'improved':d<0?'worse':'same']++;
    }
  }
  add(id+' sets',net>0?'W':net<0?'L':'D');
}
const summary={sha,verified:rows.length*2,refusals:0,failures:0,
  v2ticks:parts.reduce((sum,p)=>sum+p.profile.ticks,0),
  slowestShardP99ms:Math.max(...parts.map(p=>p.profile.p99ms)),
  maxInitMs:Math.max(...parts.map(p=>p.profile.maxInitMs)),changed,counts};
console.log(JSON.stringify(summary,null,2));
