// Targeted synthetic observations. No external simulator or account required.
import assert from 'node:assert/strict';
import './controller.js';
const bot=globalThis.controller,F=65536;
const report=[];
function test(name,fn){fn();report.push(name)}
const map={
  width:72,height:72,spawns:[[5,30],[5,30]],
  heights:Array(72*72).fill(0),terrain:Array(72*72).fill(0),fog:Array(72*72).fill(0)
};
const gun={minRange:6*F,maxRange:40*F,lockTicks:50};
const rules={
  units:{
    missile:{gun,turnRate:34,sensorRange:18*F,eyeHeight:5,accel:246,hp:90},
    drone:{sensorRange:36*F,turnRate:137,eyeHeight:40,hp:30},
    mbt:{eyeHeight:5,hp:160},scout:{eyeHeight:6,hp:60}
  },
  terrainSpeed:{0:F},maxTicks:4800,forestSensorFactor:55706,fogSensorFactor:F/2,muzzleReveal:{rangeMult:1.5*F}
};
const objectives=[{x:36*F,y:30*F,weight:4,owner:null}];
const own=(id,y)=>({id,kind:'missile',x:12*F,y:y*F,heading:0,speed:0,ammo:6,reload:0,alive:true,lockTicks:49,lockTarget:7});
const team=[own(1,30),own(2,31),{...own(3,30),kind:'drone',x:21*F}];
const target={id:7,kind:'drone',x:35*F,y:30*F,hpFrac:F,heading:0,speed:0,seenBy:[3]};
const init=()=>bot.hello({side:1,rules,map,objectives,units:team});
const frame=(tick=100,contact=target,units=team,smokes=[])=>({
  tick,side:1,canMove:true,units,contacts:[contact],objectives,smokes,score:[0,0]
});
const shots=o=>bot.tick(o).units.filter(a=>a.fire).map(a=>a.id);
test('draft is independent on each call',()=>{
  bot.draft().pop();
  assert.deepEqual(bot.draft(),['missile','missile','scout','drone']);
});
test('never fire during countdown',()=>{
  init();assert.deepEqual(shots({...frame(0),canMove:false}),[]);
});
test('one missile per low-HP contact, including next tick',()=>{
  init();assert.deepEqual(shots(frame()),[1]);
  assert.deepEqual(shots(frame(101)),[]);
  assert.deepEqual(shots(frame(135)),[1]);
});
test('hello clears outstanding reservations',()=>{
  init();assert.deepEqual(shots(frame()),[1]);
  init();assert.deepEqual(shots(frame()),[1]);
});
test('both launchers may engage armor',()=>{
  init();assert.deepEqual(shots(frame(100,{...target,kind:'mbt'})),[1,2]);
});
test('no fire before final lock tick or outside launch margins',()=>{
  init();assert.deepEqual(shots(frame(100,target,team.map(a=>({...a,lockTicks:48})))),[]);
  assert.deepEqual(shots(frame(101,{...target,x:17*F})),[]);
  assert.deepEqual(shots(frame(102,{...target,x:53*F})),[]);
});
test('observer can lose a moving contact behind a building',()=>{
  const m=structuredClone(map);
  m.terrain[31*m.width+34]=6;
  bot.hello({side:1,rules,map:m,objectives,units:team});
  const turn={...target,y:30.95*F|0,heading:1024,speed:Math.round(.3*F)};
  assert.deepEqual(shots(frame(100,turn)),[]);
  assert.deepEqual(shots(frame(101,{...turn,heading:3072})),[1]);
});
test('observer loses contact at sensor edge',()=>{
  init();
  const edge={...target,x:Math.floor(48.95*F),speed:F/4};
  const near=team.map(u=>u.id===3?{...u,x:13*F}:u);
  assert.deepEqual(shots(frame(100,edge,near)),[]);
  assert.deepEqual(shots(frame(101,{...edge,heading:2048},near)),[1]);
});
test('first side can fire before opposing motion',()=>{
  bot.hello({side:0,rules,map,objectives,units:team});
  const edge={...target,x:Math.floor(48.95*F),speed:F/4};
  const near=team.map(u=>u.id===3?{...u,x:13*F}:u);
  assert.deepEqual(shots({...frame(100,edge,near),side:0}),[1]);
});
console.log(JSON.stringify({passed:report.length,tests:report},null,2));
