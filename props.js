'use strict';

function teacup(m) {
  const cream = 0xfff0ce, rim = 0xde5b37;
  const ring = (y, r) => Array.from({ length: 32 }, (_, i) =>
    [r * Math.sin(i * Math.PI / 16), y, r * Math.cos(i * Math.PI / 16)]);
  const base = ring(-0.075, 0.057);
  m.join([[0, -0.075, 0]], base, cream);
  m.join(base, ring(-0.056, 0.08), rim);
  m.join(ring(-0.056, 0.08), ring(0.063, 0.086), cream);
  m.join(ring(0.063, 0.086), ring(0.075, 0.086), rim);
  m.join(ring(0.075, 0.086), ring(0.075, 0.077), cream);
  m.join(ring(0.075, 0.077), ring(-0.059, 0.071), 0xe9c9a9);
  m.join(ring(-0.059, 0.071), [[0, -0.059, 0]], 0xba6b40);
  for (let i = 0; i < 12; i++) {
    const point = t => [0.081 + 0.052 * Math.sin(t), 0.047 * Math.cos(t), 0];
    m.tube(point(i * Math.PI / 12), point((i + 1) * Math.PI / 12), 0.011, rim, 0.011, 8);
  }
  for (const side of [-1, 1]) {
    m.oval(0, -0.012, side * 0.083, 0.022, 0.016, 0.004, 0x7d352b);
    for (const i of [-1.5, -0.5, 0.5, 1.5]) {
      m.oval(i * 0.018, 0.032 - i * i * 0.006, side * (0.084 - 0.002 * i * i),
        0.0075, 0.011, 0.003, 0x7d352b);
    }
  }
}

function openBook(m) {
  m.block(-0.161, -0.02, -0.117, 0.322, 0.009, 0.234, 0x952b28);
  for (const x of [-0.154, 0.004]) {
    m.block(x, -0.011, -0.111, 0.15, 0.03, 0.222, 0xe4ba7f);
  }
  // The head of the page points away from the reader.
  m.faces.push(facet([-0.154, 0.02, 0.111], [0.308, 0, 0], [0, 0, -0.222], 0xffffff, { style: 'pages' }));
  m.block(-0.009, 0.018, 0.004, 0.018, 0.004, 0.145, 0xb33126);
}

function hitBox(eye, ray, item, distance) {
  const basis = rotation(item.yaw);
  let near = 0;
  const offset = delta(item.pos, eye);
  for (let i = 0; i < 3; i++) {
    const axis = basis.slice(i * 3, i * 3 + 3);
    const center = dot(offset, axis);
    const speed = dot(ray, axis);
    const radius = item.extent[i] + 0.022;
    if (Math.abs(speed) < 0.00001) {
      if (Math.abs(center) > radius) return false;
      continue;
    }
    const a = (center - radius) / speed, b = (center + radius) / speed;
    near = Math.max(near, Math.min(a, b));
    distance = Math.min(distance, Math.max(a, b));
    if (distance < near) return false;
  }
  return true;
}

class Props {
  constructor(renderer, audio, aim) {
    this.renderer = renderer;
    this.audio = audio;
    this.aim = aim;
    const model = build => {
      const m = new Mesh();
      build(m);
      return renderer.prepare(m.faces);
    };
    this.cat = new Cat(model);
    this.cup = { mesh: model(teacup), home: [TEA_X + 0.17, 0.62, -2.98], extent: [0.111, 0.075, 0.086] };
    this.book = { mesh: model(openBook), home: [TEA_X - 0.21, 0.543, -2.98], extent: [0.161, 0.02, 0.117] };
    this.items = [this.book, this.cup];
    this.pieces = [0xffe6bc, 0xdb542d, 0xfff3da].map((color, i) => model(m => {
      const a = [-0.026, 0, -0.018], b = [0.012 + 0.012 * i, 0, -0.023], c = [0.008, 0.007, 0.018 + i * 0.01];
      m.triangle(a, b, c, color);
      m.triangle(a, b, [-0.017, 0.016, -0.026], i ? 0xfff3da : 0xdb542d);
    }));
    this.pieces.push(model(m => {
      const point = t => [0.052 * Math.sin(t), 0.01, 0.047 * Math.cos(t)];
      for (let i = 0; i < 10; i++) m.tube(point(i * 0.3), point((i + 1) * 0.3), 0.011, 0xde5b37, 0.011, 8);
    }));
    this.reset();
  }

  reset() {
    this.held = null;
    this.lift = 0;
    this.toolDrop = 0;
    this.shards = [];
    this.cat.reset();
    for (const item of this.items) {
      item.pos = [...item.home];
      item.yaw = item === this.book ? -0.12 : 0;
      item.pitch = 0;
      item.velocity = null;
      item.broken = false;
    }
  }

  interact({ eye, forward }, reach, toss = false) {
    if (!this.held) {
      const distance = Math.min(reach, this.aim(eye, forward)?.distance ?? reach);
      this.held = this.items.find(item => !item.broken && !item.velocity
        && hitBox(eye, forward, item, distance)) || null;
      this.lift = 0;
      return;
    }
    const item = this.held;
    this.held = null;
    this.toolDrop = 1;
    const space = this.aim(eye, forward)?.distance ?? 1;
    const length = Math.max(0, Math.min(0.46, space - 0.2));
    item.pos = eye.map((v, i) => v + length * forward[i]);
    item.velocity = forward.map(v => v * (toss ? 3.8 : 0.28));
    item.velocity[1] += toss ? 0.67 : 0;
    item.yaw = Math.atan2(-forward[0], -forward[2]);
    item.pitch = 0;
    item.spin = toss ? 6.4 : 1.1;
  }

  breakCup() {
    const { cup } = this;
    cup.broken = true;
    cup.velocity = null;
    this.audio.smash();
    this.cat.time = 0;
    for (let i = 0; i < 17; i++) {
      const angle = i * 2.4;
      const speed = 0.44 + Math.random() * 1.16;
      this.shards.push({
        mesh: this.pieces[i ? i % 3 : 3], pos: [...cup.pos], yaw: angle,
        velocity: [Math.sin(angle) * speed, 0.35 + Math.random() * 1.6, Math.cos(angle) * speed],
      });
    }
  }

  // Sweep along the flight path against the same triangles that stop the
  // cleaning ray. Small steps keep the book from skipping thin table edges.
  fly(item, dt) {
    const v = item.velocity;
    v[1] -= 9.81 * dt;
    const speed = Math.hypot(...v);
    const direction = unit(v);
    const radius = item === this.cup ? 0.076 : 0.02 + 0.12 * Math.hypot(direction[0], direction[2]);
    const hit = this.aim(item.pos, direction);
    const distance = Math.min(speed * dt, Math.max(0, (hit?.distance ?? Infinity) - radius));
    item.pos = item.pos.map((value, i) => value + distance * direction[i]);
    item.yaw += item.spin * dt * 0.45;
    item.pitch += item.spin * dt;
    if (distance >= speed * dt) return;
    if (item === this.cup) {
      this.breakCup();
      return;
    }
    const { surface } = hit;
    const normal = surface.plane?.normal ?? unit(cross(surface.across, surface.along));
    if (Math.abs(normal[1]) > 0.6 && v[1] < 0) {
      const down = this.aim(item.pos, [0, -1, 0]);
      if (down && down.distance < 0.20) {
        item.pos[1] += item.extent[1] - down.distance;
        item.pitch = 0;
        item.velocity = null;
        this.audio.thud();
        return;
      }
    }
    // Deflect away from sloping backs and armrests instead of repeatedly
    // intersecting the same face while falling straight down.
    const impact = dot(v, normal);
    for (let i = 0; i < 3; i++) {
      item.pos[i] -= Math.sign(impact) * normal[i] * 0.01;
      v[i] = (v[i] - 1.23 * impact * normal[i]) * 0.78;
    }
  }

  update(dt) {
    this.cat.update(dt);
    if (!this.book.velocity && !this.cup.velocity && (this.cat.time < 0 || this.cat.time > 3.4)) {
      this.toolDrop = Math.max(0, this.toolDrop - dt * 3);
    }
    this.lift = Math.min(1, this.lift + dt * 5);
    for (const item of this.items) {
      const steps = Math.ceil(dt * 90);
      for (let i = 0; i < steps && item.velocity; i++) this.fly(item, dt / steps);
    }
    for (const shard of this.shards) {
      const { velocity: v, pos } = shard;
      v[1] -= 9.81 * dt;
      for (let i = 0; i < 3; i++) pos[i] += v[i] * dt;
      for (const axis of [0, 2]) {
        const edge = (axis ? ROOM.halfDepth : ROOM.halfWidth) - 0.04;
        if (Math.abs(pos[axis]) > edge) {
          pos[axis] = Math.sign(pos[axis]) * edge;
          v[axis] *= -0.35;
        }
      }
      const onTable = Math.abs(pos[0] - TEA_X + 0.02) < 0.41 && Math.abs(pos[2] + 2.99) < 0.31;
      const floor = onTable && pos[1] - v[1] * dt >= 0.523 ? 0.525 : inside(pos[0], pos[2], RUG) ? 0.011 : 0.002;
      if (pos[1] < floor) {
        pos[1] = floor;
        v[1] *= -0.22;
        v[0] *= 0.55;
        v[2] *= 0.55;
      }
    }
    if (this.cat.time > 4) this.shards = [];
  }

  shadows() {
    const position = item => item.broken || item === this.held ? [0, -5, 0] : item.pos;
    this.renderer.propShadows(this.cat.position, position(this.book), position(this.cup));
  }

  draw() {
    const { renderer } = this;
    const off = [0, -5, 0];
    renderer.propShadows(off, off, off);
    this.cat.draw(renderer);
    for (const item of this.items) {
      if (item !== this.held && !item.broken) renderer.draw(item.mesh, item.pos, rotation(item.yaw, item.pitch));
    }
    for (const shard of this.shards) {
      renderer.draw(shard.mesh, shard.pos, rotation(shard.yaw, shard.velocity[1] * 2));
    }
  }

  drawHeld() {
    const drop = 0.23 * (1 - this.lift) ** 2;
    const book = this.held === this.book;
    this.renderer.draw(this.held.mesh, [0.065, -0.032 - drop, book ? -0.48 : -0.406],
      rotation(-0.14, book ? 0.79 : 0.16, -0.08));
  }
}
