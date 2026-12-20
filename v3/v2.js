// Iris Rail v2 candidate. Built with OpenAI Codex, for battle.training Armor s3.0.1.
// All navigation distances are in tiles; orders use Q16.16.
globalThis.controller = (() => {
  const F = 65536, TURN = 4096, RAD = 2 * Math.PI / TURN;
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const bearing = (x, y) => Math.round(Math.atan2(y, x) / RAD);
  const turn = (a, b) => ((b - a + 2048) & 4095) - 2048;
  const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / F;
  let W, H, open, spec, central, wing, flow, lanes, mid, friendly, lastContact;
  let forward, probeUntil, map, forestLimit, regroupUntil;
  const index = (x, y) => (x | 0) + W * (y | 0);

  // One flood per destination, shared by the squad. Mark tiles by their
  // shortest four-way distance so an alley need not point toward the goal.
  function distanceField(point) {
    const q = new Int32Array(W * H);
    const d = new Uint16Array(W * H);
    d.fill(65535);
    let tail = 0;
    const x = point.x / F, y = point.y / F;
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
        const k = index(i, j);
        if (open[k]) { q[tail++] = k; d[k] = 0; }
      }
    }
    for (let head = 0; head < tail; ++head) {
      const k = q[head], cost = d[k] + 1;
      for (let i = 0; i < 4; i++) {
        const n = k + (i === 0 ? -1 : i === 1 ? 1 : i === 2 ? W : -W);
        if (open[n] && d[n] === 65535) { d[n] = cost; q[tail++] = n; }
      }
    }
    return d;
  }

  function hello(h) {
    W = h.map.width; H = h.map.height; spec = h.rules.units.mbt;
    friendly = h.rules.friendlyFire;
    open = new Uint8Array(W * H);
    for (let i = W; i < W * (H - 1); ++i) {
      if (i % W && i % W !== W - 1 && h.rules.terrainSpeed[h.map.terrain[i]] > 0) open[i] = 1;
    }
    mid = h.objectives;
    central = 0;
    for (let i = 1; i < mid.length; i++) if (mid[i].weight > mid[central].weight) central = i;
    const home = h.map.spawns[h.side], goal = mid[central];
    const hx = home[0] - goal.x / F, hy = home[1] - goal.y / F;
    wing = -1;
    let best = Infinity;
    for (let i = 0; i < mid.length; ++i) {
      if (i === central) continue;
      const dist = Math.hypot(mid[i].x / F - home[0], mid[i].y / F - home[1]);
      if (dist < best) { wing = i; best = dist; }
    }
    const len = Math.hypot(hx, hy) || 1;
    forward = bearing(-hx, -hy) & 4095;
    map = h.map;
    forestLimit = h.rules.forestStopsShellsAfter;
    // City blocks break sight lines. Move directly into the plaza there.
    // Elsewhere group up before the center can score, but get to a narrow
    // bridge sooner so that we don't concede both access lanes.
    const opens = h.rules.objectives.centreOpensAt;
    regroupUntil = map.family === "city" ? 0 : opens - (map.family === "bridge" ? 10 : 5)*h.rules.tickHz;
    probeUntil = -1;
    const sorted = h.units.slice().sort((a,b) => (a.y - b.y)*hx - (a.x - b.x)*hy);
    lanes = {};
    for (let i = 0; i < sorted.length; ++i) {
      const lateral = (i - 1) * 2.5;
      const depth = map.family === "city" ? (i === 1 ? -1 : 1) : 3;
      lanes[sorted[i].id] = {
        dx: (hx * depth - hy * lateral) / len,
        dy: (hy * depth + hx * lateral) / len,
        side: i === 0 ? -1 : 1,
        stuck: 0, reverse: 0, roam: -1, hp: spec.hp, track: -1
      };
    }
    flow = [];
    for (let i = 0; i < mid.length; i++) flow.push(distanceField(mid[i]));
    lastContact = -1e4;
  }

  function clear(x, y, dx, dy) {
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 4);
    for (let i = 1; i <= steps; i++) if (!open[index(x + dx*i/steps, y + dy*i/steps)]) return false;
    return true;
  }

  function waypoint(u, dest, lane) {
    const x = u.x / F, y = u.y / F, p = mid[dest];
    let tx = p.x / F, ty = p.y / F;
    if (dest === central && open[index(tx + lane.dx, ty + lane.dy)]) {
      tx += lane.dx;
      ty += lane.dy;
    }
    if (Math.hypot(tx - x, ty - y) < 12 && clear(x, y, tx-x, ty-y)) return [tx-x, ty-y];
    const dist = flow[dest];
    let k = index(x, y), bx = 0, by = 0;
    for (let step = 0; step < 9; ++step) {
      const cx = (k % W) + 0.5, cy = (k / W | 0) + 0.5;
      const vx = tx - cx, vy = ty - cy;
      const dx = vx < 0 ? -1 : 1, dy = vy < 0 ? -W : W;
      const a = Math.abs(vx) > Math.abs(vy) ? dx : dy, b = a === dx ? dy : dx;
      if (dist[k+a] < dist[k]) k += a;
      else if (dist[k+b] < dist[k]) k += b;
      else if (dist[k-a] < dist[k]) k -= a;
      else if (dist[k-b] < dist[k]) k -= b;
      else break;
      const ax = k % W + 0.5 - x, ay = (k / W | 0) + 0.5 - y;
      if (step > 0 && !clear(x, y, ax, ay)) break;
      bx = ax; by = ay;
    }
    return [bx, by];
  }

  function friendlyInLine(u, dx, dy, team) {
    if (!friendly) return false;
    const sq = dx*dx + dy*dy;
    for (const a of team) {
      if (a.id === u.id) continue;
      const x = (a.x - u.x) / F, y = (a.y - u.y) / F;
      const dot = dx*x + dy*y;
      if (dot > 0 && dot < sq && (dy*x - dx*y)**2 < sq*0.60) return true;
    }
    return false;
  }

  // A shared contact may still be behind cover for this particular unit.
  // Sample the map only for indirect sightings, before committing ammo.
  function channel(u, dx, dy) {
    const x = u.x/F, y = u.y/F;
    const n = Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*2);
    const z0 = map.heights[index(x,y)] + spec.eyeHeight;
    const end = index(x+dx,y+dy);
    const dz = (map.ground || map.heights)[end] + 3 - z0;
    let forest = 0, prev = -1;
    for (let i=1; i<n; i++) {
      const k = index(x+dx*i/n, y+dy*i/n);
      if (map.terrain[k] === 6 || map.heights[k] > z0 + dz*i/n) return false;
      if (forestLimit && k !== prev && map.terrain[k] === 1 && ++forest >= forestLimit) return false;
      prev = k;
    }
    return true;
  }

  function target(u, enemies, team) {
    let best = null, high = -Infinity;
    for (const e of enemies) {
      if (e.kind === "drone" && !spec.gun.antiAir) continue;
      const d = range(u, e);
      // A shell takes its first step on the tick it leaves the muzzle.
      const time = Math.max(1, Math.ceil((d*F - spec.radius)/spec.gun.shellSpeed));
      const ax = Math.round(e.x + Math.cos(e.heading*RAD) * time * e.speed);
      const ay = Math.round(e.y + Math.sin(e.heading*RAD) * time * e.speed);
      const dx = (ax-u.x)/F, dy = (ay-u.y)/F;
      const friendlyBlock = friendlyInLine(u, dx, dy, team);
      const direct = e.seenBy.includes(u.id);
      const visual = direct || (d <= 30 && channel(u,dx,dy));
      const danger = e.kind === "mbt" || e.kind === "missile";
      const value = (visual ? 35 : 0) + (danger ? 12 : 0) - d*0.35
        - e.hpFrac/F*32 + (range(e, mid[central]) < 7 ? 5 : 0)
        - (friendlyBlock ? 60 : 0) - (d*F > spec.gun.maxRange ? 80 : 0);
      if (value > high) {
        high = value;
        best = { ax, ay, angle: bearing(dx,dy), d, visual, friendlyBlock, e };
      }
    }
    return best;
  }

  function command(o, u, dest, team) {
    const lane = lanes[u.id], p = mid[dest], shot = target(u, o.contacts, team);
    const order = {id:u.id};
    if (shot) {
      order.aimAt = [shot.ax, shot.ay];
      lane.track = o.tick + 85;
      lane.angle = shot.angle & 4095;
    } else {
      const dx = mid[central].x - u.x, dy = mid[central].y - u.y;
      order.turret = o.tick < lane.track ? lane.angle : Math.hypot(dx,dy) > 9*F ? bearing(dx,dy) & 4095 : forward;
    }
    if (!o.canMove) return order;

    const [x,y] = waypoint(u, dest, lane);
    const near = range(u, p) * F <= p.radius - F * 0.3;
    let face = bearing(x, y), drive = 1;
    if (near && (Math.hypot(x,y) <= 1.15 || dest !== central || u.blocked)) {
      drive = 0;
      face = shot ? shot.angle : u.heading;
    } else {
      for (const a of team) {
        if (a.id === u.id || range(u,a) > 2.35) continue;
        const diff = turn(face, bearing(a.x-u.x, a.y-u.y));
        if (Math.abs(diff) < 400) face += (diff < 0 ? 1 : -1) * (570 - Math.abs(diff));
      }
    }
    if (shot && shot.d < 30 && !shot.friendlyBlock && shot.visual) {
      if (near || shot.d < 18) { face = shot.angle; drive = 0; }
      if (u.reload < 12 && u.ammo !== 0) drive = 0;
    }
    // A visible threat or a warning overrides the opening regroup.
    if (!shot && o.tick < regroupUntil && range(u,p) < 13) {
      drive = 0;
      face = forward;
    }
    // Break a static hold when taking unseen damage. A new sighting
    // immediately gives priority back to the normal combat controller.
    if (o.tick < probeUntil && !shot && range(u,p) < 11) {
      // Cross a nearby tile boundary instead of retracing the approach.
      face = forward + TURN / 128;
      drive = 1;
    }
    // Keep moving between warnings so the next impact is less likely to
    // land on a stationary cluster. Don't pivot into the impact circle.
    if (o.incoming.some(s => range(s,u) < 6)) lane.roam = o.tick + 220;
    if (o.tick < lane.roam && range(u,p) < 10) {
      const a = Math.atan2(u.y-p.y,u.x-p.x) + 1.48;
      face = bearing(p.x/F + 5*Math.cos(a) - u.x/F, p.y/F + 5*Math.sin(a) - u.y/F);
      drive = 1;
      if (o.incoming.some(s => range(s,u) < 3.4)) face = u.heading;
    }
    lane.stuck = (u.blocked && drive) ? lane.stuck+1 : 0;
    if (lane.stuck >= 18) { lane.reverse = 19; lane.side *= -1; lane.stuck = 0; }
    let delta = turn(u.heading, face);
    if (lane.reverse > 0) {
      lane.reverse--;
      drive = -1; delta = lane.side * 24;
    } else if (Math.abs(delta) > 510) drive = 0;
    else if (Math.abs(delta) > 225) drive *= 0.56;
    order.steer = Math.round(F * clamp(delta / spec.turnRate, -1, 1));
    order.throttle = Math.round(F * drive);
    if (shot && u.reload <= 1 && u.ammo !== 0 && !shot.friendlyBlock
      && shot.d*F <= spec.gun.maxRange && Math.abs(turn(u.turret,shot.angle)) < spec.turretRate - 2
      && (shot.visual || shot.d < 10)
      && (shot.d < 8 || Math.abs(u.speed) * shot.d < spec.maxSpeed * 8)) {
      order.steer = 0;
      order.fire = true;
    }
    return order;
  }

  function tick(o) {
    const team = o.units.filter(u => u.alive);
    const center = o.objectives[central];
    for (const u of team) {
      const lane = lanes[u.id];
      if (u.hp < lane.hp && !o.contacts.some(e => e.kind !== "drone" && e.seenBy.includes(u.id))
          && o.tick >= lane.roam && range(u,center) < 12) {
        lastContact = o.tick;
        probeUntil = o.tick + 100;
      }
      lane.hp = u.hp;
    }
    if (o.contacts.some(e => e.kind !== "drone" && range(e, center) < 16)) lastContact = o.tick;
    let runner = -1;
    if (wing >= 0 && team.length >= 2 && center.owner === o.side && o.tick - lastContact > 140) {
      let best = Infinity;
      for (const u of team) {
        const d = range(u, mid[wing]);
        if (d < best) { best = d; runner = u.id; }
      }
    }
    // A leading, isolated survivor already at the wing needn't cross back
    // through the center unless the opponent starts scoring there.
    if (team.length === 1 && wing >= 0 && range(team[0],mid[wing]) < 10
        && o.score[o.side] > o.score[1-o.side] && center.owner !== 1-o.side) runner = team[0].id;
    return { units: team.map(u => command(o, u, u.id === runner ? wing : central, team)) };
  }
  return {draft: () => ["mbt","mbt","mbt"], hello, tick};
})();
