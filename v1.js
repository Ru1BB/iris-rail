// Armor, season 3. All navigation distances are in tiles; orders use Q16.16.
globalThis.controller = (() => {
  const F = 65536, TURN = 4096, RAD = 2 * Math.PI / TURN;
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const bearing = (x, y) => Math.round(Math.atan2(y, x) / RAD);
  const turn = (a, b) => ((b - a + 2048) & 4095) - 2048;
  const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / F;
  let W, H, open, spec, central, wing, flow, lanes, mid, friendly, lastContact;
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
    const sorted = h.units.slice().sort((a,b) => (a.y - b.y)*hx - (a.x - b.x)*hy);
    lanes = {};
    for (let i = 0; i < sorted.length; ++i) {
      const lateral = (i - 1) * 2.5, depth = i === 1 ? -1 : 1;
      lanes[sorted[i].id] = {
        dx: (hx * depth - hy * lateral) / len,
        dy: (hy * depth + hx * lateral) / len,
        side: i === 0 ? -1 : 1,
        stuck: 0, reverse: 0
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
      const visual = e.seenBy.includes(u.id);
      const danger = e.kind === "mbt" || e.kind === "missile";
      const value = (visual ? 14 : 0) + (danger ? 12 : 0) - d*0.55
        - e.hpFrac/F*15 + (range(e, mid[central]) < 7 ? 5 : 0)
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
    if (shot) order.aimAt = [shot.ax, shot.ay];
    else {
      const dx = mid[central].x - u.x, dy = mid[central].y - u.y;
      order.turret = Math.hypot(dx,dy) > 9*F ? bearing(dx,dy) & 4095 : u.heading;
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
    if (shot && shot.d < 20 && !shot.friendlyBlock && shot.visual) {
      if (near || (shot.d < 10 && range(u,p) < 11)) { face = shot.angle; drive = 0; }
      if (u.reload < 12 && u.ammo !== 0) drive = 0;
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
    if (o.contacts.some(e => e.kind !== "drone" && range(e, center) < 16)) lastContact = o.tick;
    let runner = -1;
    if (wing >= 0 && team.length >= 2 && center.owner === o.side && o.tick - lastContact > 140) {
      let best = Infinity;
      for (const u of team) {
        const d = range(u, mid[wing]);
        if (d < best) { best = d; runner = u.id; }
      }
    }
    return { units: team.map(u => command(o, u, u.id === runner ? wing : central, team)) };
  }
  return {draft: () => ["mbt","mbt","mbt"], hello, tick};
})();
