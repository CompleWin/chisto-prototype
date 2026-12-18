'use strict';

// Unit-sized meshes. A tuft has a loose fringe, a crumb has jagged broken faces.
function looseDustModels(renderer) {
  const fluff = new Mesh();
  fluff.oval(0, 0, 0, 0.87, 0.58, 0.8, 0xc3b9b4, 7);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const r = 0.34 + 0.09 * Math.cos(i * 3);
    fluff.oval(0.66 * Math.cos(a), i % 2 ? 0.28 : -0.13, 0.61 * Math.sin(a),
      r, r, r, [0xaaa1a0, 0xe7d8c6, 0xc6bdb9][i % 3], 5);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const strand = (r, y, t) => [r * Math.cos(a + t), y, r * Math.sin(a + t)];
    const y = 0.24 + 0.43 * Math.sin(i * 3.8);
    const bend = strand(1.05, y + 0.17, 0.23);
    const end = strand(1.23 + 0.24 * Math.sin(i), y - 0.08, 0.52);
    const color = i % 3 ? 0xf3ddc2 : 0x746468;
    fluff.triangle(strand(0.56, y, 0), strand(0.59, y + 0.12, 0.15), bend, color);
    fluff.triangle(bend, strand(0.99, y + 0.10, 0.22), end, color);
  }

  const crumb = new Mesh();
  const base = [[-0.8, -0.38, -0.56], [0.43, -0.38, -0.72], [1, -0.38, 0.38], [-0.38, -0.38, 0.85]];
  const crust = [[-0.6, 0.3, -0.58], [0.31, 0.45, -0.58], [0.81, 0.18, 0.14], [-0.22, 0.33, 0.54]];
  crumb.join([[0, -0.38, 0]], base, 0xba5325);
  crumb.join(base, crust, 0xe39234);
  crumb.join(crust, [[0, 0.6, 0]], 0xffdb82);

  const ring = new Mesh();
  const loop = (r, y) => Array.from({ length: 10 }, (_, i) =>
    [r * Math.cos(i * Math.PI / 5), y, r * Math.sin(i * Math.PI / 5)]);
  const outer = loop(1, 0), inner = loop(0.36, 0);
  for (const sign of [-1, 1]) {
    const ridge = loop(0.72, sign * 0.32);
    ring.join(outer, ridge, 0xe69838);
    ring.join(ridge, inner, 0xffcf6d);
  }
  const prepare = mesh => {
    for (const face of mesh.faces) face.style = 'debris';
    return renderer.prepare(mesh.faces);
  };
  return { fluff: prepare(fluff), crumb: prepare(crumb), ring: prepare(ring) };
}

const SHADOW_COLOR = [0.09, 0.03, 0.05];
const GRAIN_COLORS = [[0.92, 0.79, 0.64], [0.30, 0.22, 0.21], [0.59, 0.48, 0.43], [0.79, 0.71, 0.68]];

class Vacuum {
  constructor(renderer, audio) {
    this.renderer = renderer;
    this.audio = audio;
    this.models = looseDustModels(renderer);
    this.quads = new Float32Array(512 * 6 * 9);
    this.reset();
  }

  reset() {
    this.loose = [];
    this.putAway();
  }

  putAway() {
    this.stream = [];
    this.pipe = [];
    this.credit = this.lift = this.swing = this.kick = this.load = 0;
    this.lastForward = null;
    this.floor = 0;
  }

  clearZone(zone) {
    this.loose = this.loose.filter(p => p.surface.dust.zone !== zone);
  }

  scatter(surface) {
    const { dust, width, height, origin } = surface;
    const rug = dust.zone === 'carpet';
    if (!rug && dust.zone !== 'floor') return 0;
    let weight = 0;
    const add = (kind, x, z, radius) => {
      const u = x - origin[0], v = z - origin[2];
      if (u < radius || v < radius || u > width - radius || v > height - radius) return;
      if (dust.covered(u, v) || dust.covered(u - radius, v - radius) || dust.covered(u + radius, v + radius)) return;
      const mass = (radius / 0.03) ** 3 * (kind === 'fluff' ? 0.54 : 1);
      const y = origin[1] + radius * (kind === 'fluff' ? 0.55 : 0.36);
      this.loose.push({ kind, surface, x, y, z, radius, mass, vx: 0, vz: 0, angle: Math.random() * 6.28 });
      weight += mass;
    };
    const pile = (x, z, soft) => {
      if (soft) add('fluff', x, z, 0.04 + Math.random() * 0.019);
      else if (Math.random() < 0.52) add('ring', x, z, 0.031 + Math.random() * 0.011);
      const count = soft ? 3 : 7;
      for (let i = 0; i < count; i++) {
        const angle = 6.28 * Math.random(), gap = 0.047 + Math.random() * 0.16;
        add(soft ? 'fluff' : 'crumb', x + Math.cos(angle) * gap, z + Math.sin(angle) * gap,
          (soft ? 0.016 : 0.008) + Math.random() * 0.018);
      }
    };
    // A small mixed spill on the first strip of rug, within reach from HOME.
    if (rug) {
      pile(0.17, 1.05, true);
      pile(0.32, 0.86, false);
      add('ring', 0.32, 1.16, 0.04);
      pile(-0.3, 0.87, false);
    }
    for (let i = 0; i < width * height * 2.6; i++) {
      const u = Math.random() * width, v = Math.random() * height;
      const cell = Math.floor(v / dust.cellHeight) * dust.columns + Math.floor(u / dust.cellWidth);
      if (dust.amount[cell] < 0.43) continue;
      pile(origin[0] + u, origin[2] + v, Math.random() < (rug ? 0.60 : 0.43));
    }
    return weight;
  }

  // Register each piece once when it is caught. The flight and the sound
  // can finish after releasing the button without charging the zone twice.
  sweep(surface, from, hit, radius, dt, vacuuming) {
    const x = hit.u - from.u, z = hit.v - from.v;
    const lengthSq = x * x + z * z;
    let removed = 0;
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const p = this.loose[i];
      if (p.surface !== surface) continue;
      const dx = surface.origin[0] + from.u - p.x, dz = surface.origin[2] + from.v - p.z;
      const t = lengthSq ? Math.max(0, Math.min(1, -(x * dx + z * dz) / lengthSq)) : 0;
      const ax = dx + x * t, az = dz + z * t;
      const distance = Math.hypot(ax, az);
      const soft = p.kind === 'fluff';
      const reach = radius * (soft ? 1.85 : 1.48);
      if (vacuuming && distance < reach && distance > 0) {
        const force = (1 - distance / reach) * (soft ? 25 : 17) * dt / distance;
        p.vx += ax * force;
        p.vz += az * force;
      }
      if (distance > radius + p.radius * 0.4) continue;
      this.loose.splice(i, 1);
      removed += p.mass;
      if (vacuuming) this.liftOff(p, soft ? 0.37 : 0.29);
    }
    return removed;
  }

  // Emit from the exact cells being cleaned, proportional to lost mass, not FPS.
  grain(surface, u, v, amount) {
    this.credit += 1.45 * amount;
    if (this.credit < 1) return;
    this.credit--;
    if (this.stream.length >= 320) return;
    const { origin } = surface;
    const wisp = Math.random() < 0.19;
    this.liftOff({
      surface, x: origin[0] + u, y: origin[1] + 0.009, z: origin[2] + v,
      vx: 0, vz: 0, angle: Math.random() * 6.28, wisp,
      radius: wisp ? 0.044 + Math.random() * 0.042 : 0.004 + Math.random() * 0.008,
      color: GRAIN_COLORS[Math.floor(Math.random() * GRAIN_COLORS.length)],
    }, 0.22);
  }

  liftOff(p, duration) {
    p.startX = p.x;
    p.startY = p.y;
    p.startZ = p.z;
    p.life = 0;
    p.duration = duration + Math.random() * 0.12;
    p.lane = Math.sin(p.angle * 4) * 0.12;
    this.stream.push(p);
  }

  // Uncaught debris rolls a little further, but cannot cross the carpet edge
  // or slide under furniture. Exponential drag also settles a short tap.
  roll(dt) {
    for (const p of this.loose) {
      if (!p.vx && !p.vz) continue;
      const { origin, width, height, dust } = p.surface;
      const drag = Math.exp(-(p.kind === 'fluff' ? 7 : 10) * dt);
      p.vx *= drag;
      p.vz *= drag;
      const u = p.x + p.vx * dt - origin[0], v = p.z + p.vz * dt - origin[2];
      if (u < p.radius || v < p.radius || u > width - p.radius || v > height - p.radius
        || dust.covered(u, v) || Math.abs(p.vx) + Math.abs(p.vz) < 0.003) {
        p.vx = p.vz = 0;
        continue;
      }
      p.angle += (p.vx - p.vz) * dt / p.radius;
      p.x = origin[0] + u;
      p.z = origin[2] + v;
    }
  }

  merge(p, index) {
    for (let i = index - 1; i >= 0; i--) {
      const other = this.stream[i];
      if (other.kind !== 'fluff' || other.life > 0.82 || other.surface !== p.surface) continue;
      if (Math.hypot(p.x - other.x, p.y - other.y, p.z - other.z) > (p.radius + other.radius) * 1.15) continue;
      other.mass += p.mass;
      other.radius = Math.cbrt(other.radius ** 3 + p.radius ** 3);
      this.stream.splice(index, 1);
      return;
    }
  }

  fly(dt, { right, up }, mouth, depth) {
    let hard = 0, soft = 0;
    for (let i = this.pipe.length - 1; i >= 0; i--) {
      const p = this.pipe[i];
      p.travel += dt / (p.kind === 'fluff' ? 0.19 : 0.14);
      if (p.travel >= 1) this.pipe.splice(i, 1);
    }
    for (let i = this.stream.length - 1; i >= 0; i--) {
      const p = this.stream[i];
      p.life += dt / p.duration;
      const t = p.life;
      if (t >= 1) {
        if (p.kind === 'fluff') soft += p.mass;
        else if (p.kind) hard += p.mass;
        if (p.kind) {
          p.travel = 0;
          this.pipe.push(p);
        }
        this.stream.splice(i, 1);
        continue;
      }
      // Slide first, then rise into a narrowing arc and accelerate into the slot.
      const pull = t * t * (0.75 + 0.25 * t);
      const drift = t * (1 - t);
      const light = !p.kind || p.kind === 'fluff';
      const curl = light ? Math.sin(p.angle + 5 * t) * 0.22 * drift : 0;
      const lane = p.lane * depth * 0.52 * pull + curl;
      const x = p.x, y = p.y, z = p.z;
      p.x = p.startX + (mouth[0] - p.startX) * pull + right[0] * lane + p.vx * drift * 0.19;
      p.z = p.startZ + (mouth[2] - p.startZ) * pull + right[2] * lane + p.vz * drift * 0.19;
      const lift = light ? drift * (0.40 + 0.21 * Math.cos(p.angle)) : Math.abs(Math.sin(t * 8)) * drift * 0.23;
      p.y = p.startY + (mouth[1] - p.startY) * pull + lift;
      if (!p.kind) {
        const dx = (p.x - x) * right[0] + (p.z - z) * right[2];
        const dy = (p.x - x) * up[0] + (p.y - y) * up[1] + (p.z - z) * up[2];
        p.direction = Math.atan2(-dx, dy);
        p.streak = Math.min(0.031, Math.hypot(dx, dy) * 0.006 / Math.max(dt, 0.001));
      }
      if (p.kind === 'fluff' && t < 0.82) this.merge(p, i);
    }
    if (hard || soft) {
      this.kick = Math.min(1, this.kick + 0.32 * Math.sqrt(hard + soft));
      this.audio.swallow(hard, soft);
    }
  }

  toolPoint(point, offset = this.offset) {
    return offset.map((v, i) => v + point[0] * this.rotation[i]
      + point[1] * this.rotation[i + 3] + point[2] * this.rotation[i + 6]);
  }

  update(dt, view, hit, running, removed, drop) {
    this.roll(dt);
    this.kick *= Math.exp(-19 * dt);
    this.lift += ((running ? 1 : hit ? 0.54 : 0) - this.lift) * (1 - Math.exp(-16 * dt));
    const turn = this.lastForward ? dot(view.right, this.lastForward) : 0;
    this.lastForward = view.forward;
    this.swing = Math.max(-0.082, Math.min(0.082, (this.swing - turn * 0.55) * Math.exp(-12 * dt)));
    this.load += (Math.min(1, removed / Math.max(dt * 145, 0.01)) - this.load) * (1 - Math.exp(-21 * dt));

    const pitch = -0.245 * (1 - this.lift) + this.kick * 0.046 + this.load * 0.012;
    this.rotation = rotation(this.swing, pitch, -this.swing * 0.54);
    const pivot = [0.18, -0.19, -0.56];
    this.offset = delta(pivot, this.toolPoint(pivot, [0, 0, 0]));
    this.offset[1] -= drop * 0.55;
    this.offset[2] += this.kick * 0.044;
    const lip = this.toolPoint(VACUUM_LIP);
    const ray = this.renderer.equipmentRay(lip, view);
    if (hit) this.floor = hit.surface.origin[1];
    const depth = Math.min(2.4, (view.eye[1] - this.floor - 0.055) / Math.max(0.04, -ray[1]));
    const mouth = view.eye.map((v, i) => v + depth * ray[i]);
    this.renderer.nozzle(mouth[0], this.floor, mouth[2], hit ? this.lift : 0);
    this.fly(dt, view, mouth, depth);
  }

  drawTool(mesh) {
    this.renderer.draw(mesh, this.offset, this.rotation);
    for (const p of this.pipe) {
      const point = this.toolPoint(vacuumStem(0.28 + 0.56 * p.travel));
      const radius = Math.min(0.025, p.radius);
      const spin = rotation(p.angle + p.travel * 7, p.travel * 11);
      this.renderer.draw(this.models[p.kind], point, spin.map(v => v * radius));
    }
  }

  quad(p, right, up, w, h, color, opacity, y = p.y, angle = 0) {
    if (this.count + 54 > this.quads.length) {
      const larger = new Float32Array(this.quads.length * 2);
      larger.set(this.quads);
      this.quads = larger;
    }
    const data = this.quads;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    for (const corner of [0, 1, 2, 2, 1, 3]) {
      const u = (corner & 1) * 2 - 1, v = (corner >> 1) * 2 - 1;
      const dx = w * u * cos - h * v * sin, dy = w * u * sin + h * v * cos;
      data[this.count++] = p.x + right[0] * dx + up[0] * dy;
      data[this.count++] = y + right[1] * dx + up[1] * dy;
      data[this.count++] = p.z + right[2] * dx + up[2] * dy;
      data[this.count++] = color[0];
      data[this.count++] = color[1];
      data[this.count++] = color[2];
      data[this.count++] = u;
      data[this.count++] = v;
      data[this.count++] = opacity;
    }
  }

  draw({ eye, forward, right, up }) {
    this.count = 0;
    for (const particles of [this.loose, this.stream]) {
      for (const p of particles) {
        const pos = [p.x, p.y, p.z];
        const relative = delta(pos, eye);
        const depth = dot(relative, forward);
        if (depth < 0.1 || Math.abs(dot(relative, right)) > 1.6 * depth + p.radius
          || Math.abs(dot(relative, up)) > 0.82 * depth + p.radius) continue;
        const t = p.life || 0;
        const r = p.radius * Math.min(1, (1 - t) * 5);
        if (!p.kind) {
          this.quad(p, right, up, r, r + p.streak, p.color,
            p.wisp ? 0.26 * Math.sin(Math.PI * t) : 0.87, p.y, p.direction);
          continue;
        }
        const floor = p.surface.origin[1];
        const shadow = Math.max(0, 1 - (p.y - floor) * 4);
        this.quad(p, [1, 0, 0], [0, 0, 1], r * 1.66, r * 1.49, SHADOW_COLOR, 0.76 * shadow, floor + 0.002);
        if (p.kind === 'fluff') this.quad(p, right, up, r * 1.45, r * 1.24, GRAIN_COLORS[3], 0.35);
        const spin = rotation(p.angle + 6 * t, t * (p.kind === 'fluff' ? 3 : 11), t * 2);
        this.renderer.draw(this.models[p.kind], pos, spin.map(value => value * r));
      }
    }
    this.renderer.drawDust(this.quads.subarray(0, this.count));
  }
}
