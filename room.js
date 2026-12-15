'use strict';

const ROOM = { halfWidth: 2.35, halfDepth: 3.45, height: 2.9 };
const RUG = { x: -1.70, z: -2.22, width: 2.95, depth: 3.90 };
const TEA_X = -0.48;
const SEAT_X = 0.45;
const MOUSE_COLORS = [0xff4b37, 0x22d5e0, 0xffc42d];
const HOME = { x: 0.135, z: 2.43, yaw: 0.136, pitch: -0.218 };
const WALNUT = 0x844127;
const MAHOGANY = 0x592b20;
const HONEY = 0xb46734;
const BRASS = 0xf2ae52;
const IVORY = 0xffe6b5;

function inside(x, z, { x: left, z: back, width, depth }, margin = 0) {
  return x > left - margin && x < left + width + margin
    && z > back - margin && z < back + depth + margin;
}

// Contact shadows for the floor and three furnished walls. Their positions
// are in the same local coordinates as the panels, in metres.
function contactShadows(obstacles) {
  return paintTexture(1024, '#fff', ctx => {
    function plane(x, y, width, height, draw) {
      ctx.save();
      ctx.translate(x, 1024 - y);
      ctx.scale(512 / width, -512 / height);
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.clip();
      draw((u, v, w, h, opacity = 0.62, blur = 24) => {
        ctx.fillStyle = 'rgba(0,0,0,' + opacity + ')';
        ctx.filter = 'blur(' + blur + 'px)';
        ctx.fillRect(u, v, w, h);
      });
      ctx.restore();
    }
    plane(0, 0, 4.7, 6.9, shade => {
      for (const { x, z, width, depth, coversFloor } of obstacles) {
        if (!coversFloor) continue;
        shade(x + 2.35, z + 3.45, width, depth, 0.8, 10);
        shade(x + 2.5, z + 3.38, width, depth, 0.54, 22);
      }
    });
    plane(512, 0, 4.7, 2.9, shade => {
      shade(0.28, 0, 1.17, 2.21, 0.62, 9);
      shade(1.71, 1.70, 0.39, 0.86, 0.86, 7);
      shade(2.40, 1.43, 0.83, 0.80, 0.72, 7);
      shade(2.38, 0, 0.92, 1.04);
      shade(1.46, 0, 0.86, 0.54);
    });
    plane(0, 512, 6.9, 2.9, shade => {
      shade(2.38, 0, 3.32, 2.69);
      shade(0.44, 0.80, 2.07, 1.75);
    });
    plane(512, 512, 6.9, 2.9, shade => {
      shade(1.08, 0, 0.70, 2.54);
      shade(1.89, 1.19, 2.12, 1.35, 0.61, 8);
      shade(1.76, 0, 2.15, 1.21);
      shade(5.96, 0, 0.82, 1.18);
    });
  });
}

// A small light map for objects resting on a horizontal panel. Keep it
// separate from the dust mask so cleaning cannot erase a contact shadow.
function tabletopShadows(surface, draw) {
  surface.shadows = paintTexture(512, '#fff', ctx => {
    ctx.translate(0, 512);
    ctx.scale(512 / surface.width, -512 / surface.height);
    ctx.translate(-surface.origin[0], -surface.origin[2]);
    for (const [offset, blur, color] of [[0.055, 13, '#0006'], [0.007, 6, '#0009']]) {
      ctx.save();
      ctx.translate(offset, -0.5 * offset);
      ctx.filter = 'blur(' + blur + 'px)';
      ctx.fillStyle = color;
      draw(ctx, color);
      ctx.restore();
    }
  });
}

function buildRoom(renderer, cellSize) {
  const mesh = new Mesh();
  const panel = mesh.panel.bind(mesh);
  const block = mesh.block.bind(mesh);
  const { halfWidth, halfDepth, height } = ROOM;
  const chair = { x: 0.92, z: 1.89, width: 0.57, depth: 0.6 };
  const obstacles = [];
  const floorCover = [RUG];
  function obstacle(x, z, width, depth, coversFloor = true) {
    const bounds = { x, z, width, depth, coversFloor };
    obstacles.push(bounds);
    if (coversFloor) floorCover.push(bounds);
  }

  let dustId = 0;
  function dusty(surface, zone, covered = () => false, step = cellSize) {
    const { width, height } = surface;
    const columns = Math.max(1, Math.round(width / step));
    const rows = Math.max(1, Math.round(height / step));
    surface.dust = {
      id: dustId++, zone, columns, rows, covered, width, height,
      cellWidth: width / columns,
      cellHeight: height / rows,
      weight: width * height / (columns * rows * cellSize * cellSize),
      texture: renderer.createDustTexture(columns, rows),
      amount: new Float32Array(columns * rows),
      pixels: new Uint8Array(columns * rows * 2),
    };
    return surface.dust;
  }

  // A continuous projection over a piece of furniture lets a stroke cross
  // stitched edges and rounded corners. The ray and the shader share the UVs.
  function furniture(target, zone, across, along, build) {
    const start = target.faces.length;
    build();
    const parts = target.faces.slice(start);
    let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
    for (const { origin, across: a, along: b, triangle } of parts) {
      for (let i = 0; i < (triangle ? 3 : 4); i++) {
        const point = origin.map((v, j) => v + (i & 1) * a[j] + (i >> 1) * b[j]);
        const x = dot(point, across), y = dot(point, along);
        left = Math.min(left, x);
        right = Math.max(right, x);
        bottom = Math.min(bottom, y);
        top = Math.max(top, y);
      }
    }
    const dust = dusty({ width: right - left, height: top - bottom }, zone);
    dust.project = point => [(dot(point, across) - left) / dust.width, (dot(point, along) - bottom) / dust.height];
    for (const face of parts) face.dust = dust;
    return dust;
  }

  dusty(panel([-halfWidth, 0, -halfDepth], 'x', 'z', halfWidth * 2, halfDepth * 2, 0x995539, 'floor'),
    'floor', (u, v) => floorCover.some(bounds => inside(u - halfWidth, v - halfDepth, bounds)));
  dusty(panel([RUG.x, 0.009, RUG.z], 'x', 'z', RUG.width, RUG.depth, 0xffffff, 'rug'), 'carpet');
  panel([-halfWidth, height, -halfDepth], 'x', 'z', halfWidth * 2, halfDepth * 2, 0xe7c69f);
  for (const sign of [-1, 1]) {
    const sideX = sign * halfWidth;
    const endZ = sign * halfDepth;
    panel([-halfWidth, 0, endZ], 'x', 'y', halfWidth * 2, height, 0xffffff, 'wall');
    panel([sideX, 0, -halfDepth], 'z', 'y', halfDepth * 2, height, 0xffefdd, 'wall');
    for (const [y, h, color] of [[0, 0.095, WALNUT], [2.82, 0.065, 0xf1cda1], [2.885, 0.015, IVORY]]) {
      panel([-halfWidth, y, endZ - 0.006 * sign], 'x', 'y', halfWidth * 2, h, color);
      if (sign > 0 && !y) {
        panel([2.344, y, -halfDepth], 'z', 'y', 0.085, h, color);
        panel([2.344, y, -2.455], 'z', 'y', 5.905, h, color);
      } else {
        panel([sideX - 0.006 * sign, y, -halfDepth], 'z', 'y', halfDepth * 2, h, color);
      }
    }
  }

  block(-2.13, 0, -3.44, 1.18, 2.23, 0.064, 0xf8cf99, 'wood');
  block(-2.06, 0, -3.38, 1.04, 2.15, 0.023, 0x713620);
  block(-2.05, 0.013, -3.36, 1.02, 2.127, 0.022, 0xe7b888, 'wood');
  block(-1.16, 0.92, -3.34, 0.065, 0.17, 0.02, WALNUT);
  mesh.tube([-1.13, 1.04, -3.33], [-1.13, 1.04, -3.26], 0.026, BRASS);
  mesh.tube([-1.13, 1.04, -3.26], [-1.28, 1.04, -3.26], 0.022, BRASS);
  passage(mesh);
  wallDecor(mesh);

  // The left window is aligned with the projected panes in the light shader.
  block(-2.346, 0.82, -3.02, 0.055, 1.76, 2.26, IVORY, 'wood');
  panel([-2.285, 0.90, -2.94], 'z', 'y', 2.10, 1.60, 0xffffff, 'window');
  block(-2.28, 0.9, -1.92, 0.048, 1.60, 0.06, IVORY);
  block(-2.28, 1.956, -2.94, 0.052, 0.049, 2.10, IVORY);
  dusty(block(-2.34, 0.815, -3.04, 0.31, 0.08, 2.30, IVORY, 'wood').top, 'windowSill');
  obstacle(-2.35, -3.04, 0.32, 2.30, false);
  mesh.tube([-2.16, 2.64, -3.26], [-2.16, 2.64, -0.56], 0.024, WALNUT);
  for (const start of [-3.23, -1.01]) {
    for (let i = 0; i < 6; i++) {
      const z = start + i * 0.065;
      mesh.tube([-2.16, 2.65, z], [-2.14, 0.98, z], 0.048, i % 2 ? 0xed8d4a : 0xb44824, 0.063);
    }
  }

  obstacle(-2.35, -0.68, 0.56, 2.98);
  furniture(mesh, 'shelves', [0, 0, 1], [-0.25, 1, 0], () => wallUnit(mesh));
  obstacle(1.94, -2.37, 0.41, 0.70);
  furniture(mesh, 'china', [0, 0, 1], [0.20, 1, 0], () => chinaCabinet(mesh));
  panel([2.325, 1.26, -1.59], 'z', 'y', 2.07, 1.31, 0xffffff, 'rug');
  obstacle(1.35, -1.64, 1, 1.95);
  furniture(mesh, 'bed', [0, 0, 1], [1, 1, 0], () => sofaBed(mesh));
  obstacle(1.69, 0.34, 0.48, 0.43);
  floorLamp(mesh);
  obstacle(SEAT_X - 0.46, -3.45, 0.92, 0.99);
  furniture(mesh, 'armchair', [1, 0, 0], [0, 1, -0.88], () => armchair(mesh));
  obstacle(TEA_X - 0.43, -3.30, 0.82, 0.62);
  teaTable(mesh, dusty);

  obstacle(0.28, 2.68, 2.07, 0.77);
  obstacle(0.32, 2.60, 0.50, 0.13);
  desk(mesh, dusty);
  const seat = new Mesh();
  const chairDust = furniture(seat, 'chair', [1, 0, 0], [0, 1, -0.62], () => deskChair(seat, chair.x, chair.z));
  // The narrow pedestal has no cloth below the seat.
  chairDust.covered = (u, v) => v < 0.30;
  const { x: homeX, z: homeZ } = chair;
  const project = chairDust.project;
  chairDust.project = ([x, y, z]) => project([x - chair.x + homeX, y, z - chair.z + homeZ]);
  chair.faces = seat.faces;
  renderer.setShadows(contactShadows(obstacles));
  return { faces: mesh.faces, obstacles, chair };
}

function passage(m) {
  // A short, shadowed reveal. Only the cat crosses the room boundary.
  const z = -2.91, y = 1.78, r = 0.455;
  m.panel([2.35, 0, z - r], 'x', 'z', 1.55, r * 2, 0x854633, 'passage');
  m.panel([3.9, 0, z - r], 'z', 'y', r * 2, y + r, 0x301d26, 'passage');
  for (const side of [-1, 1]) {
    const edge = z + side * r;
    m.panel([2.35, 0, edge], 'x', 'y', 1.55, y, 0x704042, 'passage');
    m.block(2.305, 0, side === 1 ? edge : edge - 0.074, 0.045, y, 0.074, 0xffda9f, 'wood');
  }
  const arc = (i, radius, x) => [x, y + radius * Math.sin(i * Math.PI / 32),
    z + radius * Math.cos(i * Math.PI / 32)];
  for (let i = 0; i < 32; i++) {
    const a = arc(i, r, 2.305), b = arc(i + 1, r, 2.305);
    m.triangle(a, b, arc(i, r + 0.074, 2.305), 0xffda9f);
    m.triangle(b, arc(i, r + 0.074, 2.305), arc(i + 1, r + 0.074, 2.305), 0xffda9f);
    m.faces.push(facet(a, delta(b, a), [1.595, 0, 0], 0x704042, { style: 'passage' }));
  }
}

function wallDecor(m) {
  m.block(0.025, 1.445, -3.44, 0.84, 0.84, 0.054, MAHOGANY, 'wood');
  m.panel([0.048, 1.468, -3.381], 'x', 'y', 0.794, 0.794, BRASS);
  m.panel([0.058, 1.478, -3.377], 'x', 'y', 0.774, 0.774, 0xffffff, 'photo');
  const x = -0.50;
  m.oval(x, 2.44, -3.366, 0.18, 0.137, 0.064, WALNUT);
  m.block(x - 0.2, 1.72, -3.44, 0.40, 0.77, 0.137, WALNUT, 'wood');
  for (const y of [1.71, 2.46]) m.block(x - 0.23, y, -3.45, 0.46, 0.044, 0.18, HONEY, 'wood');
  for (const s of [-1, 1]) {
    m.block(x + 0.178 * s - 0.012, 1.755, -3.31, 0.024, 0.70, 0.036, HONEY);
    const y = 1.33 + s * 0.05;
    m.tube([x + 0.065 * s, 1.72, -3.39], [x + 0.065 * s, y, -3.39], 0.005, MAHOGANY, 0.005, 5);
    m.oval(x + 0.065 * s, y, -3.39, 0.031, 0.11, 0.032, BRASS);
  }
  m.tube([x, 2.27, -3.31], [x, 2.27, -3.27], 0.165, BRASS, 0.165, 32);
  m.panel([x - 0.15, 2.12, -3.26], 'x', 'y', 0.30, 0.30, 0xfff0ce, 'dial');
  m.tube([x, 1.92, -3.31], [x, 1.92, -3.29], 0.14, 0x341e21, 0.14, 24);
  m.block(x - 0.01, 1.91, -3.29, 0.02, 0.15, 0.01, BRASS);
  m.oval(x, 1.91, -3.27, 0.088, 0.091, 0.03, BRASS);
}

function books(m, x, y, z, count) {
  const covers = [0x495655, 0x9e3930, 0xd6954e, 0x5c3040, 0x5e663e, 0xa64032, 0xb5783e];
  for (let i = 0; i < count; i++) {
    const h = 0.235 + 0.061 * Math.cos(i * 2.7 + y);
    const w = 0.043 + 0.015 * (i % 3);
    m.block(x, y, z, 0.20, h, w, covers[i % covers.length]);
    m.block(x - 0.002, y + h - 0.07, z, 0.204, 0.009, w, BRASS);
    z += w + 0.005;
  }
}

function wallUnit(m) {
  const wood = (...args) => m.block(...args, WALNUT, 'wood');
  wood(-2.346, 0, -0.68, 0.44, 2.55, 2.98);
  m.block(-1.90, 0.63, -0.66, 0.02, 1.21, 2.93, 0x422321);
  for (const y of [0.07, 0.60, 1.81, 2.54]) {
    wood(-2.34, y, -0.69, 0.56, 0.044, 3.0);
  }
  for (const z of [-0.68, 0.13, 1.34, 2.25]) wood(-2.33, 0.1, z, 0.53, 2.44, 0.049);
  for (let i = 0; i < 6; i++) {
    const z = -0.66 + i * 0.49;
    for (const [y, h] of [[0.10, 0.49], [1.86, 0.67]]) {
      wood(-1.92, y, z, 0.115, h, 0.48);
      m.panel([-1.799, y + 0.04, z + 0.036], 'z', 'y', 0.408, h - 0.08, 0xa4532b, 'wood');
      m.block(-1.79, y + h * 0.38, z + (i % 2 ? 0.047 : 0.42), 0.025, 0.127, 0.015, BRASS);
    }
  }
  for (const z of [-0.62, 1.40]) {
    for (let i = 0; i < 3; i++) {
      const y = 0.644 + i * 0.39;
      if (i) wood(-2.27, y - 0.03, z, 0.47, 0.03, 0.76);
      books(m, -2.04, y, z + 0.032, 10 - i);
    }
  }
  wood(-2.30, 1.395, 0.16, 0.50, 0.043, 1.21);
  books(m, -2.04, 1.44, 0.35, 13);
  // A deep CRT case and a row of tuning buttons.
  m.block(-2.24, 0.665, 0.26, 0.49, 0.663, 0.986, 0x392c2e);
  m.block(-1.75, 0.717, 0.30, 0.027, 0.57, 0.75, 0x191820);
  m.panel([-1.719, 0.738, 0.323], 'z', 'y', 0.707, 0.53, 0x313739, 'glass');
  for (const y of [0.91, 1.16]) {
    m.tube([-1.75, y, 1.151], [-1.70, y, 1.151], 0.057, 0x675348);
  }
  for (let i = 0; i < 5; i++) m.block(-1.751, 0.75 + i * 0.019, 1.08, 0.01, 0.008, 0.135, 0x171622);
}

function chinaCabinet(m) {
  const wood = (...args) => m.block(...args, WALNUT, 'wood');
  m.block(2.28, 0.04, -2.35, 0.06, 2.36, 0.664, MAHOGANY, 'wood');
  for (const z of [-2.36, -1.72]) wood(1.95, 0.07, z, 0.39, 2.33, 0.04);
  for (const y of [0.06, 0.77, 1.29, 1.81, 2.37]) wood(1.93, y, -2.37, 0.41, 0.043, 0.70);
  for (const i of [0, 1]) {
    const z = -2.35 + i * 0.32;
    wood(1.96, 0.105, z, 0.34, 0.655, 0.31);
    m.panel([1.954, 0.15, z + 0.03], 'z', 'y', 0.25, 0.555, 0x984625, 'wood');
    m.block(1.93, 0.56, z + (i ? 0.05 : 0.26), 0.032, 0.107, 0.018, BRASS);
  }
  books(m, 2.02, 0.816, -2.31, 7);
  for (const z of [-2.24, -2.05, -1.86]) {
    const color = 0xffdca2;
    m.tube([2.11, 1.858, z], [2.11, 1.87, z], 0.074, color);
    m.tube([2.11, 1.87, z], [2.11, 2.01, z], 0.01, color);
    m.tube([2.11, 2.0, z], [2.11, 2.08, z], 0.016, color, 0.081);
    m.tube([2.11, 2.08, z], [2.11, 2.21, z], 0.081, color, 0.078);
  }
  for (let i = 0; i < 4; i++) {
    const y = 1.34 + i * 0.033;
    m.tube([2.12, y, -2.17], [2.12, y + 0.04, -2.17], 0.126, IVORY, 0.16, 20);
  }
  m.tube([2.21, 1.51, -1.865], [2.18, 1.51, -1.865], 0.17, IVORY, 0.17, 24);
  m.tube([2.18, 1.51, -1.865], [2.17, 1.51, -1.865], 0.117, 0x87615b, 0.108, 24);
  m.tube([2.17, 1.51, -1.865], [2.16, 1.51, -1.865], 0.093, IVORY);
  wood(1.952, 1.33, -2.02, 0.03, 1.04, 0.025);
  m.block(2.01, 2.42, -2.19, 0.23, 0.06, 0.34, 0x973435);
  m.block(2.04, 2.48, -2.26, 0.23, 0.05, 0.34, 0x6a754c);
}

function sofaBed(m) {
  m.block(1.42, 0.066, -1.61, 0.85, 0.203, 1.90, MAHOGANY, 'wood');
  m.block(1.40, 0.209, -1.61, 0.91, 0.05, 1.9, HONEY, 'wood');
  for (const z of [-1.51, -0.661]) {
    m.cushion(1.35, 0.257, z, 0.761, 0.236, 0.842, 0.088, 0xcc532b, 'weave');
    m.cushion(1.99, 0.43, z, 0.238, 0.68, 0.842, 0.106, 0xc6532f, 'weave', false, 0.126);
  }
  for (const z of [-1.64, 0.18]) {
    m.cushion(1.35, 0.085, z, 0.90, 0.56, 0.132, 0.065, 0x9c422b, 'weave');
    m.cushion(1.62, 0.488, z, 0.59, 0.26, 0.132, 0.08, 0x983722, 'weave');
    m.cushion(2.01, 0.47, z, 0.27, 0.68, 0.132, 0.112, WALNUT, 'wood', false, 0.066);
    m.cushion(1.36, 0.637, z - 0.006, 0.31, 0.036, 0.146, 0.016, HONEY, 'wood');
    m.cushion(1.675, 0.732, z - 0.006, 0.37, 0.039, 0.146, 0.017, HONEY, 'wood');
  }
}

function floorLamp(m) {
  const stem = (from, to, r, color, top = r, style) =>
    m.tube([1.91, from, 0.56], [1.91, to, 0.56], r, color, top, 32, style);
  stem(0, 0.047, 0.218, 0x804025);
  stem(0.047, 0.088, 0.218, BRASS, 0.084);
  stem(0.088, 1.371, 0.023, BRASS);
  stem(1.20, 1.62, 0.32, 0xffb348, 0.178, 'shade');
  stem(1.189, 1.21, 0.324, 0xa65929);
  stem(1.617, 1.635, 0.183, 0xb46632);
  stem(1.635, 1.641, 0.163, IVORY);
  m.tube([1.753, 1.285, 0.54], [1.753, 1.06, 0.54], 0.003, WALNUT);
  m.oval(1.753, 1.05, 0.54, 0.014, 0.026, 0.014, BRASS);
}

function armchair(m) {
  const x = SEAT_X;
  for (const side of [-1, 1]) {
    const arm = x + side * 0.39;
    for (const s of [-1, 1]) {
      m.tube([arm, 0.01, -2.91 + 0.361 * s], [arm, 0.643, -2.91 + 0.256 * s], 0.023, WALNUT, 0.037, 7);
    }
    m.cushion(arm - 0.056, 0.602, -3.246, 0.112, 0.061, 0.751, 0.03, HONEY, 'wood', true);
    m.oval(x + 0.145 * side, 0.84, -3.116, 0.023, 0.023, 0.016, WALNUT);
  }
  m.block(x - 0.37, 0.27, -3.25, 0.74, 0.074, 0.738, WALNUT, 'wood');
  m.cushion(x - 0.35, 0.323, -3.246, 0.70, 0.164, 0.752, 0.074, 0xf3ab48, 'plaid', true);
  m.cushion(x - 0.35, 0.419, -3.198, 0.70, 0.743, 0.183, 0.089, 0xf1a440, 'plaid', true, 0.254);
}

function teaTable(m, dusty) {
  for (const x of [-0.382, 0.31]) for (const z of [-3.25, -2.762]) {
    m.tube([x + TEA_X, 0.01, z], [x + TEA_X, 0.482, z], 0.023, WALNUT, 0.037, 6);
  }
  m.block(TEA_X - 0.385, 0.361, -3.246, 0.73, 0.115, 0.51, WALNUT, 'wood');
  const top = m.block(TEA_X - 0.43, 0.466, -3.30, 0.82, 0.057, 0.62, HONEY, 'wood').top;
  tabletopShadows(top, (ctx, color) => ellipse(ctx, TEA_X + 0.17, -2.98, 0.118, 0.118, color));
  dusty(top, 'cabinet', (u, v) => Math.hypot(u - 0.60, v - 0.32) < 0.12, 0.018);
  const x = TEA_X + 0.17;
  m.tube([x, 0.524, -2.98], [x, 0.542, -2.98], 0.10, 0xffe6bd, 0.124, 32);
  m.tube([x, 0.542, -2.98], [x, 0.545, -2.98], 0.115, 0xde8957, 0.111, 32);
}

function desk(m, dusty) {
  const plastic = 0x40353a;
  const top = m.block(0.28, 0.756, 2.68, 2.07, 0.074, 0.765, 0xc07d49, 'wood').top;
  m.block(0.33, 0, 3.25, 1.94, 0.76, 0.121, WALNUT, 'wood');
  for (const x of [0.312, 2.23]) m.block(x, 0, 2.72, 0.065, 0.76, 0.69, WALNUT, 'wood');
  for (let i = 0; i < 3; i++) {
    m.block(1.82, 0.02 + i * 0.245, 2.75, 0.41, 0.239, 0.581, HONEY, 'wood');
    m.block(1.946, 0.16 + i * 0.245, 2.721, 0.15, 0.028, 0.036, BRASS);
  }
  const footprints = [];
  function device(x, z, width, depth, height, color, clean = true) {
    footprints.push({ x, z, width, depth });
    const surface = m.block(x, 0.83, z, width, height, depth, color).top;
    if (clean) dusty(surface, 'desk');
    return surface;
  }
  dusty(top, 'desk', (u, v) => footprints.some(b => inside(u + 0.28, v + 2.68, b)));
  device(1.93, 2.90, 0.263, 0.438, 0.492, plastic);
  m.panel([1.958, 1.20, 2.896], 'x', 'y', 0.207, 0.044, 0x17141c);
  m.panel([2.105, 1.132, 2.896], 'x', 'y', 0.018, 0.018, 0x79ffee);
  device(1.013, 3.102, 0.444, 0.239, 0.029, plastic, false);
  m.block(1.185, 0.859, 3.186, 0.113, 0.207, 0.069, plastic);
  m.block(0.789, 0.984, 3.161, 0.894, 0.515, 0.074, plastic);
  dusty(m.panel([0.811, 1.022, 3.156], 'x', 'y', 0.85, 0.455, 0xffffff, 'desktop'), 'desk');
  device(0.956, 2.798, 0.568, 0.171, 0.037, 0x51474a).style = 'keys';
  const mat = device(0.566, 2.725, 0.33, 0.33, 0.006, 0x304656, false);
  mat.style = 'mat';
  dusty(mat, 'desk', (u, v) => Math.pow((u - 0.165) / 0.056, 2)
    + Math.pow(Math.abs(v - 0.165) / 0.086, 2.65) < 1, 0.006);
  mouseBox(m, 0.33, 0, 2.61, 'redBox', MOUSE_COLORS[0]);
  mouseBox(m, 0.58, 0, 2.62, 'blueBox', MOUSE_COLORS[1]);
  m.tube([0.56, 0.83, 3.204], [0.56, 1.018, 3.204], 0.063, IVORY, 0.082);
  footprints.push({ x: 0.484, z: 3.13, width: 0.15, depth: 0.15 });
  tabletopShadows(top, ctx => {
    for (const b of footprints) ctx.fillRect(b.x, b.z, b.width, b.depth);
    ctx.fillRect(0.8, 3.18, 0.89, 0.21);
  });
  for (let i = -1; i < 2; i++) {
    const tip = [0.56 + i * 0.104, 1.167 - i * 0.054, 3.204 + i * 0.027];
    m.tube([0.56, 0.885, 3.20], tip, 0.016, i ? 0xf2ab35 : 0x9a3e2e, 0.016, 6);
    m.tube(tip, [tip[0] + i * 0.012, tip[1] + 0.042, tip[2]], 0.016, IVORY, 0.002, 6);
  }
}

function mouseBox(m, x, y, z, label, color) {
  m.block(x, y, z, 0.226, 0.281, 0.117, 0xeed4b2);
  m.panel([x, y, z - 0.003], 'x', 'y', 0.226, 0.281, 0xffffff, label);
  m.block(x + 0.008, y + 0.281, z + 0.007, 0.21, 0.002, 0.10, 0x291e27);
  m.block(x, y + 0.282, z + 0.105, 0.226, 0.094, 0.012, color);
  m.block(x, y + 0.282, z, 0.011, 0.055, 0.09, 0xeed4b2);
}

function deskChair(m, x, z) {
  const fabric = 0x526266;
  const metal = 0x43333a;
  m.cushion(x, 0.419, z, 0.57, 0.102, 0.59, 0.046, fabric, 'plain', true);
  m.cushion(x, 0.511, z, 0.57, 0.592, 0.124, 0.057, fabric, 'plain', true);
  m.tube([x + 0.285, 0.078, z + 0.30], [x + 0.285, 0.42, z + 0.30], 0.049, metal);
  m.block(x + 0.014, 0.039, z + 0.256, 0.54, 0.064, 0.085, metal);
  m.block(x + 0.244, 0.039, z + 0.027, 0.087, 0.064, 0.542, metal);
}
