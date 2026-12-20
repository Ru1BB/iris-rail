// Iris Rail / Wing experiment. Written with OpenAI Codex for battle.training Armor S3.
// All inputs are public map data and per-tick team observations.
function createFlight(doubleDrone=false) {
  // The alternate roster is only for offline comparisons.
  const lineup = ["missile","missile",doubleDrone?"drone":"scout","drone"];
  const F=65536, rad=Math.PI/2048;
  const bearing=(x,y)=>Math.round(Math.atan2(y,x)/rad)&4095;
  const diff=(a,b)=>((b-a+2048)&4095)-2048;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/F;
  const unit=x=>Math.max(-1,Math.min(1,x));
  const move=(angle,u,speed,spec)=>({
    steer:Math.round(F*unit(diff(u.heading,angle)/spec.turnRate)),
    throttle:Math.round(F*speed)
  });
  let rules,points,home,mid,near,px,py,hx,hy,W,H,open,fields,plans;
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
    rules=h.rules;W=h.map.width;H=h.map.height;
    home={x:(h.map.spawns[h.side][0]+.5)*F,y:(h.map.spawns[h.side][1]+.5)*F};
    points=h.objectives;
    mid=points.reduce((p,q)=>q.weight>p.weight?q:p);
    near=points.filter(p=>p!==mid).sort((a,b)=>dist(a,home)-dist(b,home))[0]||mid;
    hx=(mid.x-home.x)/F/dist(mid,home);hy=(mid.y-home.y)/F/dist(mid,home);
    px=-hy;py=hx;
    open=new Uint8Array(W*H);
    for(let i=W;i<open.length-W;i++){
      if(i%W&&i%W!==W-1&&rules.terrainSpeed[h.map.terrain[i]]>0)open[i]=1;
    }
    fields=new Map([mid,near,home].map(p=>[p,field(p)]));plans={};
    const assigned={};
    for(const u of h.units){
      const role=assigned[u.kind]||0;
      assigned[u.kind]=role+1;
      plans[u.id]={role,wait:0,reverse:0,attempts:0,driving:false};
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
  function air(o,u){
    const sign=plans[u.id].role===0?1:-1;
    const side=sign*9*Math.cos(o.tick*.017),depth=doubleDrone?(sign===1?-7:4):(sign===1?5:8);
    const stolen=o.objectives.find(p=>p.owner===1-o.side&&p.weight<=2);
    let anchor=stolen&&o.tick%930>510?stolen:mid;
    let dx=anchor.x/F+side*px+depth*hx-u.x/F;
    let dy=anchor.y/F+side*py+depth*hy-u.y/F;
    const danger=o.contacts.filter(e=>e.kind==="scout"||e.kind==="apc").sort((a,b)=>dist(a,u)-dist(b,u))[0];
    if(danger&&dist(u,danger)<20){
      dx=(u.x-danger.x)/F;dy=(u.y-danger.y)/F;
    }
    const a=bearing(dx,dy),v=Math.hypot(dx,dy)<2?0:Math.abs(diff(u.heading,a))>480?0:1;
    return {id:u.id,...move(a,u,v,rules.units.drone)};
  }
  function command(o,u,team){
    if(!o.canMove)return {id:u.id};
    if(u.kind==="drone")return air(o,u);
    const s=rules.units[u.kind],g=s.gun,rocket=u.kind==="missile";
    const pick={id:u.id};
    let best,high=-Infinity;
    for(const e of o.contacts){
      const flying=e.kind==="drone";
      if(flying&&!g.antiAir&&!rocket)continue;
      const d=dist(e,u),within=(d*F>=g.minRange&&d*F<=g.maxRange);
      const score=(within?75:0)+(flying?65:0)+(e.kind==="missile"?26:0)
        -e.hpFrac/F*12-d*.42+(e.id===u.lockTarget?13:0);
      if(score>high){high=score;best=e}
    }
    const d=best?dist(best,u):Infinity;
    let hold=false;
    if(best&&rocket){
      pick.target=best.id;
      const ready=u.reload<=1&&u.ammo!==0&&u.lockTarget===best.id&&u.lockTicks+1>=g.lockTicks;
      // Avoid committing two rounds to a 30-HP flying unit.
      const duplicate=best.kind==="drone" && plans[u.id].role && team.some(a=>
        a.kind==="missile"&&a.id!==u.id&&a.lockTarget===best.id&&a.ammo!==0&&
        a.reload<2&&a.lockTicks>=49&&dist(a,best)<38&&dist(a,best)>8);
      if(ready&&d>7.3&&d<38.7&&!duplicate)pick.fire=true;
      hold=d<34 && d>9 && u.ammo!==0;
    }else if(best){
      const t=Math.ceil(Math.max(0,d*F-s.radius)/g.shellSpeed);
      const ax=Math.round(best.x+best.speed*t*Math.cos(best.heading*rad));
      const ay=Math.round(best.y+best.speed*t*Math.sin(best.heading*rad));
      const x=(ax-u.x)/F,y=(ay-u.y)/F,r2=x*x+y*y;
      const aligned=Math.abs(diff(u.turret,bearing(x,y)))<s.turretRate-2;
      const clearShot=!team.some(a=>{
        if(a.id===u.id||a.kind==="drone"&&!g.antiAir)return false;
        const xx=(a.x-u.x)/F,yy=(a.y-u.y)/F,q=xx*x+yy*y;
        return q>0&&q<r2&&(x*yy-y*xx)**2<.63*r2;
      });
      pick.aimAt=[ax,ay];
      if(u.ammo!==0&&u.reload<=1&&aligned&&d*F<g.maxRange&&clearShot)pick.fire=true;
    }
    const resupply=(u.ammo===0&&o.tick<rules.maxTicks-500)||(rocket&&u.reload>90&&u.ammo<5&&dist(u,home)<12);
    Object.assign(pick,drive(o,u,resupply?home:mid,team,!resupply&&hold));
    if(!resupply&&rocket&&d<27&&dist(u,home)>4){
      const a=bearing(best.x-u.x,best.y-u.y);
      Object.assign(pick,move(a,u,Math.abs(diff(u.heading,a))<520?-1:0,s));
    }
    if(pick.fire&&!rocket)pick.steer=0;
    return pick;
  }
  function tick(o){
    const team=o.units.filter(a=>a.alive);
    return {units:team.map(u=>command(o,u,team))};
  }
  return {draft:()=>lineup.slice(),hello,tick};
}
globalThis.controller = createFlight();
globalThis.trainingOpponent = createFlight(true);
