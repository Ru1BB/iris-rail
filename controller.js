// Iris Rail v5 / Armor S3.0.1, developed with OpenAI Codex.
// No network, opponent metadata or replay access. Reset all match state in hello.
globalThis.controller = (() => {
  // The main tank contests objectives while the launcher uses shared sight.
  const lineup = ["missile","mbt","drone","drone"];
  const F=65536, rad=Math.PI/2048;
  const bearing=(x,y)=>Math.round(Math.atan2(y,x)/rad)&4095;
  const diff=(a,b)=>((b-a+2048)&4095)-2048;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/F;
  const unit=x=>Math.max(-1,Math.min(1,x));
  const move=(angle,u,speed,spec)=>({
    steer:Math.round(F*unit(diff(u.heading,angle)/spec.turnRate)),
    throttle:Math.round(F*speed)
  });
  let formationUntil,terrainMap,rules,home,mid,centreIndex,px,py,hx,hy,W,H,open,fields,plans;
  function field(p){
    // Reverse search. No diagonal shortcuts through building corners.
    const d=new Uint16Array(W*H); d.fill(65535);
    const q=new Uint16Array(W*H);
    let end=0;
    for(let j=-1;j<=1;++j)for(let i=-1;i<=1;++i){
      const k=(j+(p.y>>16))*W+i+(p.x>>16);
      if(open[k]){d[k]=0;q[end++]=k}
    }
    for(let head=0;head<end;++head){
      const k=q[head];
      for(const v of [k-W,k+1,k+W,k-1]){
        if(open[v]&&d[v]===65535){q[end++]=v;d[v]=d[k]+1}
      }
    }
    return d;
  }
  function hello(h){
    formationUntil=0;terrainMap=h.map;rules=h.rules;W=h.map.width;H=h.map.height;
    home={x:(h.map.spawns[h.side][0]+.5)*F,y:(h.map.spawns[h.side][1]+.5)*F};
    const points=h.objectives;
    mid=points.reduce((p,q)=>q.weight>p.weight?q:p);
    centreIndex=points.indexOf(mid);
    hx=(mid.x-home.x)/F/dist(mid,home);hy=(mid.y-home.y)/F/dist(mid,home);
    px=-hy;py=hx;
    open=new Uint8Array(W*H);
    for(let i=W;i<open.length-W;i++){
      if(i%W&&i%W!==W-1&&rules.terrainSpeed[h.map.terrain[i]]>0)open[i]=1;
    }
    fields=new Map([mid,home].map(p=>[p,field(p)]));plans={};
    for(const u of h.units){
      plans[u.id]={keep:0,escortUntil:0,ranged:false,wait:0,reverse:0,attempts:0,driving:false};
    }
  }
  function clear(x,y,dx,dy){
    let i=x|0,j=y|0;
    const steps=Math.ceil(4*Math.max(Math.abs(dx),Math.abs(dy)));
    for(let n=1;n<=steps;n++){
      const a=(x+n*dx/steps)|0,b=(y+n*dy/steps)|0;
      if(!open[b*W+a] || (a!==i&&b!==j&&!open[b*W+i]&&!open[j*W+a]))return false;
      i=a;j=b;
    }
    return true;
  }
  function road(u,p){
    const x=u.x/F,y=u.y/F,tx=p.x/F,ty=p.y/F;
    if(dist(u,p)<10&&clear(x,y,tx-x,ty-y))return bearing(tx-x,ty-y);
    const f=fields.get(p);
    let k=(x|0)+(y|0)*W,a=tx-x,b=ty-y;
    for(let i=0;i<7;i++){
      const dx=tx-(k%W+.5),dy=ty-((k/W|0)+.5);
      const vx=dx>0?1:-1,vy=dy>0?W:-W;
      const row=Math.abs(dx)>Math.abs(dy);
      const first=row?vx:vy,second=row?vy:vx;
      if(f[k+first]<f[k])k+=first;
      else if(f[k+second]<f[k])k+=second;
      else if(f[k-second]<f[k])k-=second;
      else if(f[k-first]<f[k])k-=first;
      else break;
      const ax=k%W+.5-x,ay=(k/W|0)+.5-y;
      if(i&&!clear(x,y,ax,ay))break;
      a=ax;b=ay;
    }
    return bearing(a,b);
  }
  function drive(o,u,p,team,stop){
    const s=rules.units[u.kind],plan=plans[u.id];
    let angle=road(u,p),speed=1;
    const brake=Math.max(0,u.speed)**2/(2*s.accel*F);
    if(dist(u,p)<(p===home?1.65:2.6)+brake || stop) speed=0;
    if(speed){
      for(const a of team){
        if(a.id===u.id||a.kind==="drone"||dist(u,a)>2)continue;
        const da=diff(angle,bearing(a.x-u.x,a.y-u.y));
        if(Math.abs(da)<440)angle+=(da<20?1:-1)*(540-Math.abs(da));
      }
    }
    if(plan.driving&&u.blocked&&speed&&(u.stunnedUntil||0)<=o.tick)plan.wait++;
    else plan.wait=0;
    if(plan.wait>13){plan.reverse=16;plan.attempts++;plan.wait=0}
    if(plan.reverse){
      plan.reverse--;speed=-.85;
      angle=u.heading+(plan.attempts%2===0?1:-1)*s.turnRate;
    }else{
      const turn=Math.abs(diff(u.heading,angle));
      if(turn>480)speed=0;
      else if(turn>180)speed*=.58;
    }
    plan.driving=speed>0;
    return move(angle,u,speed,s);
  }
  // A recent anti-air sighting plus a long-range threat calls for a rear orbit.
  // Keep the ordinary forward sweep against unsupported ground squads.
  function air(o,u){
    const plan=plans[u.id];
    for(const e of o.contacts){
      if(e.kind==="scout"||e.kind==="apc")plan.escortUntil=o.tick+220;
      if(e.kind==="drone"||e.kind==="missile")plan.ranged=true;
    }
    const escort=plan.ranged&&o.tick<plan.escortUntil;
    // The two drones sweep opposite flanks, using their own IDs to split.
    const side=(u.id%2?9:-9)*Math.cos(o.tick*.017),depth=escort?-16:(o.tick>=formationUntil?0:5);
    const stolen=o.objectives.find(p=>p.owner===1-o.side&&p.weight<=2);
    const anchor=stolen&&o.tick%930>510?stolen:mid;
    let dx=anchor.x/F+side*px+depth*hx-u.x/F;
    let dy=anchor.y/F+side*py+depth*hy-u.y/F;
    // Compare squared Q16 distances. Math.hypot can break geometric ties
    // differently in different runtimes. Keep contact order for equal ranges.
    let danger,nearest=((escort?22:20)*F)**2;
    for(const e of o.contacts){
      if(e.kind!=="scout"&&e.kind!=="apc"&&!(escort&&e.kind==="missile"))continue;
      const d2=(e.x-u.x)**2+(e.y-u.y)**2;
      if(d2<nearest){danger=e;nearest=d2}
    }
    if(danger){
      dx=(u.x-danger.x)/F;dy=(u.y-danger.y)/F;
    }
    const a=bearing(dx,dy),v=Math.hypot(dx,dy)<2?0:Math.abs(diff(u.heading,a))>480?0:1;
    return {id:u.id,...move(a,u,v,rules.units.drone)};
  }

  // On side 1, lock is checked after side 0 moves but before our orders move us.
  // Predict one frame only for moving contacts on launch frames.
  function lockWindow(o,e,team){
    if(!o.side||!e.speed)return true;
    const x=e.x+Math.cos(e.heading*rad)*e.speed,y=e.y+Math.sin(e.heading*rad)*e.speed;
    if(x<0||y<0||x>=W*F||y>=H*F)return true;
    function reach(a,x,y){
      const end=(x>>16)+(y>>16)*W,dx=x-a.x,dy=y-a.y;
      let i=a.x>>16,j=a.y>>16,k=i+W*j;
      let range=rules.units[a.kind].sensorRange;
      const z0=terrainMap.heights[k]+rules.units[a.kind].eyeHeight;
      const z1=terrainMap.heights[end]+(rules.units[e.kind].eyeHeight>>1);
      const ix=dx<0?-1:1,iy=dy<0?-1:1;
      let mist=terrainMap.fog[k]===1;
      let tx=dx?((i+(ix>0))*F-a.x)/dx:Infinity,ty=dy?((j+(iy>0))*F-a.y)/dy:Infinity;
      const sx=F/Math.abs(dx),sy=F/Math.abs(dy);
      for(let n=0;k!==end&&n<W+H;n++){
        const entry=Math.min(tx,ty);
        if(tx===entry){i+=ix;tx+=sx}
        if(ty===entry){j+=iy;ty+=sy}
        k=i+W*j;
        const tile=terrainMap.terrain[k];
        if(tile===1)range*=rules.forestSensorFactor/F;
        if(terrainMap.fog[k]===1)mist=true;
        const q=z1<z0?Math.min(tx,ty,1):entry;
        if(k!==end&&(tile===6||terrainMap.heights[k]>z0+(z1-z0)*q))return 0;
      }
      return mist?range*rules.fogSensorFactor/F:range;
    }
    return team.some(a=>{
      if(!e.seenBy.includes(a.id))return false;
      const dx=x-a.x,dy=y-a.y,dd=dx*dx+dy*dy;
      for(const cloud of o.smokes){
        if(cloud.until<=o.tick)continue;
        const cx=cloud.x-a.x,cy=cloud.y-a.y,t=Math.min(1,Math.max(0,(cx*dx+cy*dy)/(dd||1)));
        if((cx-t*dx)**2+(cy-t*dy)**2<=cloud.radius**2)return false;
      }
      const next=reach(a,x,y),mr=rules.muzzleReveal;
      if(dd<=next**2)return true;
      // Infer muzzle reveal only from the *current* sightline, not the next one.
      return !!mr&&dd<=(next*mr.rangeMult/F)**2&&Math.hypot(e.x-a.x,e.y-a.y)>reach(a,e.x,e.y)+2;
    });
  }

  // A spotter can see around a building. Check the tank's own firing line
  // to the predicted intercept, stepping across grid edges in travel order.
  function blockedShot(u,x,y){
    let i=u.x>>16,j=u.y>>16;
    const dx=x-u.x,dy=y-u.y,ix=Math.sign(dx),iy=Math.sign(dy);
    if(x<0||x>=W*F||y<0||y>=H*F)return true;
    const origin=j*W+i,end=(y>>16)*W+(x>>16);
    const muzzle=terrainMap.heights[origin]+rules.units.mbt.eyeHeight;
    const target=(terrainMap.ground||terrainMap.heights)[end]+3;
    let tx=dx?((i+(ix>0))*F-u.x)/dx:Infinity;
    let ty=dy?((j+(iy>0))*F-u.y)/dy:Infinity;
    const sx=F/Math.abs(dx),sy=F/Math.abs(dy);
    while(Math.min(tx,ty)<1){
      const entry=Math.min(tx,ty);
      if(tx===entry){i+=ix;tx+=sx}
      if(ty===entry){j+=iy;ty+=sy}
      const k=j*W+i,tile=terrainMap.terrain[k];
      if(tile===6)return true; // Ruins always block direct fire.
      if(tile===8){
        // Check the lowest point of the nominal shot over the building.
        const t=target<muzzle?Math.min(tx,ty,1):entry;
        if(terrainMap.heights[k]>muzzle+(target-muzzle)*t)return true;
      }
    }
    return false;
  }
  const launchable=(g,d)=>d>g.minRange/F+1.3&&d<g.maxRange/F-1.3;

  function command(o,u,team){
    if(!o.canMove)return {id:u.id};
    if(u.kind==="drone")return air(o,u);
    const s=rules.units[u.kind],g=s.gun,rocket=u.kind==="missile";
    const fast=o.tick>=formationUntil;
    // Keep stand-off range against a confirmed ground threat. Push for
    // the center sooner if the only contacts are aircraft and launchers.
    const mem=plans[u.id];
    if(o.contacts.some(e=>e.kind==='apc'))mem.armorCar=true;
    // Repeated contact refreshes formationUntil. Don't wait indefinitely
    // outside an enemy-held centre when behind and between shots.
    const contest=!rocket&&o.tick>=rules.objectives.centreOpensAt+100&&
      o.objectives[centreIndex].owner===1-o.side&&o.score[o.side]<o.score[1-o.side];
    const wait=!fast&&!mem.armorCar;
    const pick={id:u.id};
    let best,high=-Infinity,alternate,altScore=-Infinity,nearbyTanks=0;
    for(const e of o.contacts){
      const flying=e.kind==="drone";
      if(flying&&!rocket)continue;
      const d=dist(e,u),within=(d*F>=g.minRange&&d*F<=g.maxRange);
      if(contest&&e.kind==="mbt"&&within)nearbyTanks++;
      // The tank favors its own line of sight. The launcher prefers to
      // finish a lock instead of restarting on every fresh contact.
      const score=(!rocket&&e.seenBy.includes(u.id)?42:0)+(within?75:0)
        +(flying?24:0)+(e.kind==="missile"?30:0)+(e.kind==="scout"?16:0)
        -e.hpFrac/F*12-d*.42+(e.id===u.lockTarget?48:0);
      if(score>high){high=score;best=e}
      if(rocket&&launchable(g,d)&&score>altScore){altScore=score;alternate=e}
    }
    // Give a lock near a launch boundary half a second to move back in.
    // If still stuck when ready, start locking a reachable alternative.
    if(rocket){
      const stalled=alternate&&best.id===u.lockTarget&&u.ammo!==0&&u.reload<=1&&
        u.lockTicks+1>=g.lockTicks&&!launchable(g,dist(best,u));
      if(!stalled)mem.stuckTarget=null;
      else if(mem.stuckTarget!==best.id){mem.stuckTarget=best.id;mem.since=o.tick}
      else if(o.tick-mem.since>=10)best=alternate;
    }
    const d=best?dist(best,u):Infinity;
    let hold=false;
    if(best&&rocket){
      pick.target=best.id;
      const ready=u.reload<=1&&u.ammo!==0&&u.lockTarget===best.id&&u.lockTicks+1>=g.lockTicks;
      // Leave 1.3 tiles for motion between observation and launch.
      if(ready&&launchable(g,d)&&lockWindow(o,best,team)){
        pick.fire=true;
      }
      hold=d<(fast?34:36) && d>9 && u.ammo!==0;
    }else if(best){
      // Make the final approach between shots, brake for the next shot.
      const t=Math.ceil(Math.max(0,d*F-s.radius)/g.shellSpeed);
      const ax=Math.round(best.x+best.speed*t*Math.cos(best.heading*rad));
      const ay=Math.round(best.y+best.speed*t*Math.sin(best.heading*rad));
      const x=(ax-u.x)/F,y=(ay-u.y)/F,r2=x*x+y*y;
      const aligned=Math.abs(diff(u.turret,bearing(x,y)))<s.turretRate-2;
      const clearShot=!team.some(a=>{
        if(a.id===u.id||a.kind==="drone")return false;
        const xx=(a.x-u.x)/F,yy=(a.y-u.y)/F,q=xx*x+yy*y;
        return q>0&&q<r2&&(x*yy-y*xx)**2<.63*r2;
      });
      pick.aimAt=[ax,ay];
      const lane=u.ammo!==0&&u.reload<10&&d*F<g.maxRange&&clearShot&&!blockedShot(u,ax,ay);
      // Keep moving to the objective between shots, including when a
      // building blocks the shared sighting. drive() brakes at the centre.
      // Avoid a forced push into multiple tanks in gun range.
      hold=contest&&nearbyTanks<2?lane:d<(wait?28:17)||(d<g.maxRange/F&&u.reload<10);
      if(lane&&u.reload<=1&&aligned)pick.fire=true;
    }
    // Pause on a short break in shared sight before following the tank.
    if(rocket&&best&&d<38){mem.keep=o.tick+(fast?0:90);}
    if(rocket&&!best&&o.tick<mem.keep&&u.ammo!==0)hold=true;
    // Let the opening missile exchange play out before entering center.
    if(wait&&!rocket&&o.tick<rules.objectives.centreOpensAt+100&&dist(u,mid)<22)hold=true;
    const resupply=(u.ammo===0&&o.tick<rules.maxTicks-500)||(rocket&&u.reload>90&&u.ammo<5&&dist(u,home)<12);
    Object.assign(pick,drive(o,u,resupply?home:mid,team,!resupply&&hold));
    if(!resupply&&rocket&&best&&d<((best.kind==='drone'||best.kind==='missile')?25:32)&&dist(u,home)>4){
      const a=bearing(best.x-u.x,best.y-u.y);
      Object.assign(pick,move(a,u,Math.abs(diff(u.heading,a))<520?-1:0,s));
    }
    // Put frontal armor toward the threat. Avoid long shots at speed.
    if(!rocket&&hold&&best){
      pick.steer=move(bearing(best.x-u.x,best.y-u.y),u,0,s).steer;
      if(pick.fire&&d>8&&Math.abs(u.speed)*d>s.maxSpeed*8)pick.fire=false;
    }
    if(pick.fire&&!rocket)pick.steer=0;
    return pick;
  }
  function tick(o){
    if(o.contacts.some(e=>e.kind==="scout"||e.kind==="apc"||e.kind==="mbt"))formationUntil=o.tick+600;
    const team=o.units.filter(a=>a.alive);
    return {units:team.map(u=>command(o,u,team))};
  }
  return {draft:()=>lineup.slice(),hello,tick};
})();
