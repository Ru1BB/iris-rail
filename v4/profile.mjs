// This measures local Node timings only. It cannot establish QuickJS interrupt counts.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {strict as assert} from 'node:assert';
import './controller.js';
const b=globalThis.controller;
const folder=process.argv[2]||'sdk';
const sha256=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const sim=resolve(folder,'arena-sim.mjs');
assert.equal(sha256(sim),'e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a');
const {rules,rules_hash}=JSON.parse(readFileSync(resolve(folder,'rules.json'),'utf8'));
assert.equal(rules_hash,'9b40fd0b');
const {Match,makeHouseBot}=await import(pathToFileURL(sim));
const hello=[],tick=[];
const jsonCopy=o=>JSON.parse(JSON.stringify(o));
function measure(k,arg,values){
  const clean=jsonCopy(arg);
  const t=performance.now(),out=b[k](clean);
  values.push(performance.now()-t);
  return out;
}
for(let n=6101;n<=6108;n++){
  for(const side of [0,1]){
    const m=new Match(Math.imul(n,2654435761)>>>0,{rules,terrain:{heightClamp:true}});
    const p=makeHouseBot({style:'hunter',seed:Math.imul(n,2246822519)>>>0});
    assert(m.draft(side,b.draft(jsonCopy(m.hello(side)))).ok);
    assert(m.draft(1-side,p.draft(m.hello(1-side))).ok);
    m.start();
    measure('hello',m.hello(side),hello);p.hello(m.hello(1-side));
    while(!m.isOver){
      const counter=p.tick(m.observe(1-side));
      const order=measure('tick',m.observe(side),tick);
      for(const u of order.units){
        for(const x of [u.steer,u.throttle])if(x!==undefined)assert(Number.isInteger(x)&&Math.abs(x)<=65536);
        if(u.aimAt)assert(u.aimAt.length===2&&u.aimAt.every(Number.isInteger));
      }
      counter.tick=order.tick=m.currentTick;
      m.step(side?[counter,order]:[order,counter]);
    }
  }
}
function stats(a){
 a.sort((x,y)=>x-y);
 const at=p=>+a[Math.ceil(a.length*p)-1].toFixed(5);
 return {count:a.length,p50:at(.5),p99:at(.99),max:at(1)};
}
console.log(JSON.stringify({node:process.version,controller:sha256(new URL('./controller.js',import.meta.url)),unit:'ms',hello:stats(hello),tick:stats(tick)},null,2));
