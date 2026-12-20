import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const old=JSON.parse(read('previous.json'));
for(const [name,digest] of Object.entries(old.versions)){
  assert.equal(createHash('sha256').update(read(name+'.js')).digest('hex'),digest);
}
const all=Array.from({length:8},(_,i)=>JSON.parse(read('results/part'+i+'.json')).rows).flat();
const targets=['duo','hunter','holder'];
const compact=(rows,lo,hi)=>{
  const labels={},grouped=new Map();
  for(const r of rows){
    assert(r.n>=lo&&r.n<=hi&&r.seed===(Math.imul(r.n,2654435761)>>>0));
    const id=[r.seed,r.family,r.side,r.opponent].join('/');
    const z=grouped.get(id)??{};
    assert(!z[r.player]);z[r.player]=r;grouped.set(id,z);
  }
  assert.equal(grouped.size,(hi-lo+1)*6);
  for(const group of grouped.values()){
    const {v2,v3,v4}=group;
    assert(v2&&v3&&v4);
    const label=labels[v4.opponent]??={v2:0,v3:0,v4:0,fromLossToWin:0,fromWinToLoss:0,lossByElimination:[0,0],lossByScore:[0,0],trials:0};
    for(const row of [v2,v3,v4]){
      if(row.w==='W')label[row.player]++;
      if(row.player!=='v2'&&row.w==='L')label[row.reason==='eliminated'?'lossByElimination':'lossByScore'][row.player==='v3'?0:1]++;
    }
    label.trials++;
    if(v3.w==='L'&&v4.w==='W')label.fromLossToWin++;
    if(v3.w==='W'&&v4.w==='L')label.fromWinToLoss++;
  }
  return labels;
};
const test=compact(all.filter(r=>r.batch==='test'&&targets.includes(r.opponent)),12801,12896);
const repeat=compact([...old.records,...all.filter(r=>r.batch==='repeat')],9281,9344);
console.log(JSON.stringify({test,repeat},null,2));
