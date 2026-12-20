// Compare observable orders in paired situations. No simulated score or damage.
import assert from 'node:assert/strict';
import '../v4/controller.js';
const release=globalThis.controller;
await import('../controller.js');
const trial=globalThis.controller;
assert.notEqual(release, trial);

// Synthetic Armor observations. Units use Q16 coordinates. No SDK required.
const F = 65536;
function world(side, rotation=0, gap=22) {
  const width=96, length=width*width;
  const map={width, height:width, family:'city', heights:Array(length).fill(0),
    terrain:Array(length).fill(0), fog:Array(length).fill(0), spawns:[]};
  const rules={
    tickHz:20, maxTicks:4800, objectives:{centreOpensAt:500}, terrainSpeed:{0:F,1:F/2,6:0,8:0},
    forestSensorFactor:55706, fogSensorFactor:F/2, muzzleReveal:{rangeMult:1.5*F},
    units:{
      missile:{gun:{minRange:6*F,maxRange:40*F,lockTicks:50},turnRate:34,sensorRange:18*F,eyeHeight:5,accel:246,hp:90},
      mbt:{eyeHeight:5,hp:160,radius:39322,turnRate:34,turretRate:51,sensorRange:20*F,
        maxSpeed:11469,accel:246,gun:{minRange:0,maxRange:30*F,shellSpeed:3*F}},
      drone:{sensorRange:36*F,turnRate:137,eyeHeight:40,hp:30},
      scout:{eyeHeight:6,hp:60},apc:{eyeHeight:5,hp:110},
      engineer:{eyeHeight:5},artillery:{eyeHeight:5}
    }
  };
  // Local coordinates relative to the centre, rotate around the map midpoint.
  function pos(x,y=0) {
    for(let i=0;i<rotation;i++) [x,y]=[-y,x];
    return {x:Math.round((48.5+x)*F),y:Math.round((48.5+y)*F)};
  }
  const heading=rotation*1024;
  for(const s of [side,1-side]){
    const p=pos(s===side?-31:31);
    map.spawns[s]=[p.x>>16,p.y>>16];
  }
  const index=({x,y})=>(x>>16)+width*(y>>16);
  const objectives=[{...pos(0),weight:4,radius:5*F,owner:null}];
  const own=(id,kind,x,y)=>({id,kind,...pos(x,y),heading,turret:heading,speed:0,ammo:6,
    alive:true,reload:0,hp:rules.units[kind].hp,lockTicks:0,lockTarget:0});
  const units=[own(1,'missile',-24,-5),own(2,'mbt',-gap,0),own(3,'drone',-6,10),own(4,'drone',-9,-10)];
  const contact=(id,kind,x,y=0)=>({id,kind,...pos(x,y),hpFrac:F,heading,speed:0,seenBy:[3]});
  const obs={tick:1200,side,units,contacts:[contact(7,'mbt',0)],objectives,canMove:true,smokes:[],incoming:[],score:[0,0]};
  const start=bot=>bot.hello({side,map,rules,objectives,units});
  return {map,rules,units,obs,start,contact,pos,index};
}

function run(bot) {
  const counts={};
  const record=(name,pass)=>counts[name]=(counts[name]??0)+Number(pass);
  for(const side of [0,1]) for(let rot=0;rot<4;rot++) for(const gap of [18,22,26]) {
    function tank(w) {
      w.start(bot);
      return bot.tick(w.obs).units.find(u=>u.id===2);
    }
    const w=world(side,rot,gap);
    const wall=w.index(w.pos(-gap/2));
    record('clearFire',!!tank(w).fire);
    w.map.terrain[wall]=6;
    record('blockedFire',!!tank(w).fire);
    w.map.terrain[wall]=8;
    w.map.heights[wall]=12;
    record('highRoofFire',!!tank(w).fire);
    w.map.heights[wall]=2;
    record('lowRoofFire',!!tank(w).fire);
    w.map.terrain[wall]=0;
    w.map.heights[wall]=0;
    w.map.terrain[w.index(w.pos(-gap/2,1))]=6;
    record('adjacentFire',!!tank(w).fire);
    Object.assign(w.units[0],w.pos(-gap/2));
    record('friendlyFire',!!tank(w).fire);

    // Keep the observation fixed except for time and reload. Stop at first
    // forward order, so no movement or arbitrary physics needs to be assumed.
    function approach(owner,behind,tick,kind='mbt',extraTank=false){
      const x=world(side,rot,gap);
      x.obs.objectives[0].owner=owner;
      x.obs.contacts[0].kind=kind;
      if(extraTank)x.obs.contacts.push(x.contact(8,'mbt',0,5));
      x.obs.score[behind?1-side:side]=400;
      x.start(bot);
      for(let i=0;i<30;i++){
        x.obs.tick=tick+i;
        x.units[1].reload=40-i;
        const order=bot.tick(x.obs).units.find(u=>u.id===2);
        if(order.throttle>0)return true;
      }
      return false;
    }
    record('trailingAdvance',approach(1-side,true,1200));
    record('leadingAdvance',approach(side,false,1200));
    record('enemyButAhead',approach(1-side,false,1200));
    record('ownButBehind',approach(side,true,1200));
    record('outnumbered',approach(1-side,true,1200,'mbt',true));
    record('openingAdvance',approach(null,false,200));
    record('apcAdvance',approach(1-side,true,1200,'apc'));

    // The drone should break ties by contact order, independent of the
    // floating point implementation of hypot. (20,5) and (19,8) tie.
    const z=world(side,rot,gap);
    Object.assign(z.units[3],z.pos(0,0));
    z.obs.contacts=[z.contact(8,'missile',20,-5),z.contact(9,'scout',19,8)];
    z.start(bot);
    const drone=bot.tick(z.obs).units.find(u=>u.id===4);
    if(bot===trial)assert(drone.steer>0);

    // A fully locked aircraft loiters inside the nominal range but outside
    // the firing margin. A second target stays within the usable range.
    function launch(distance,alternative,returning=false){
      const x=world(side,rot,gap);
      const launcher=x.units[0];
      Object.assign(launcher,{...x.pos(0,0),lockTicks:50,lockTarget:7});
      Object.assign(x.units[2],x.pos(16,6));
      x.obs.contacts=[x.contact(7,'drone',distance,0)];
      if(alternative)x.obs.contacts.push(x.contact(8,'mbt',gap,0));
      x.start(bot);
      for(let t=0;t<100;t++) {
        x.obs.tick=1200+t;
        if(returning&&t===6)Object.assign(x.obs.contacts[0],x.pos(38.5,0));
        const order=bot.tick(x.obs).units.find(u=>u.id===1);
        if(order.fire)return order.target;
        launcher.lockTicks=launcher.lockTarget===order.target?launcher.lockTicks+1:1;
        launcher.lockTarget=order.target;
      }
      return 0;
    }
    record('fallbackFire',launch(39.5,true)===8);
    record('validLockFire',launch(28,true)===7);
    record('shortExcursion',launch(39.5,true,true)===7);
    record('edgeOnlyFire',launch(39.5,false)!==0);
  }
  return counts;
}
const current=run(release), candidate=run(trial);
console.table(Object.entries(candidate).map(([scenario,v5])=>({scenario,v4:current[scenario],v5})));
assert.deepEqual(current,{clearFire:24,blockedFire:24,highRoofFire:24,lowRoofFire:24,adjacentFire:24,friendlyFire:0,
  trailingAdvance:0,leadingAdvance:0,enemyButAhead:0,ownButBehind:0,outnumbered:0,openingAdvance:0,apcAdvance:24,
  fallbackFire:0,validLockFire:24,shortExcursion:24,edgeOnlyFire:0});
assert.deepEqual(candidate,{...current,blockedFire:0,highRoofFire:0,trailingAdvance:24,fallbackFire:24});
