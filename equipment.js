'use strict';

// Centre of the intake, in the same camera space as the first-person model.
const VACUUM_LIP = [0, -0.003, -1.32];
const vacuumStem = t => [0.129 * t, -0.047 - 0.18 * t, -1.191 + 0.598 * t];

// Leave the near half open except for two narrow reflections. The collars
// and the far half of the pipe hide pieces entering and leaving the window.
function sightGlass(mesh) {
  const axis = unit(delta(vacuumStem(1), vacuumStem(0)));
  const side = unit(cross(axis, vacuumStem(0)));
  const front = cross(axis, side);
  const point = (t, angle) => vacuumStem(t).map((v, i) =>
    v + 0.034 * (side[i] * Math.cos(angle) + front[i] * Math.sin(angle)));
  function strip(a, b, color) {
    const p = point(0.31, a);
    mesh.faces.push(facet(p, delta(point(0.31, b), p), delta(point(0.79, a), p), color));
  }
  for (let i = 0; i < 10; i++) {
    strip(-i * Math.PI / 10, -(i + 1) * Math.PI / 10, i < 3 ? 0x3c656a : 0x243b45);
  }
  strip(0, 0.45, 0x78a9ad);
  strip(0.45, 0.56, 0xd8fff8);
  strip(2.42, 2.56, 0xb5e7db);
  strip(2.84, Math.PI, 0x5c878d);
}

// First-person models are in camera space. The cuff and fingers overlap
// the tool, so the same grip follows it throughout a cleaning stroke.
function buildEquipment() {
  const rubber = 0x343039;
  const glove = 0x72a59f;
  const sleeve = 0x474674;

  function hand(m, x, y, z, open) {
    const p = (a, b, c) => [x + a * 0.84, y + b, z + c * 0.88];
    const wrist = t => p(t, -0.50 * t, 0.66 * t);
    m.tube(wrist(0.11), wrist(0.29), 0.058, sleeve, 0.105, 20);
    m.tube(wrist(0.132), wrist(0.148), 0.068, 0x383659, 0.078, 20);
    m.tube(wrist(0.148), wrist(0.175), 0.078, sleeve, 0.072, 20);
    m.tube(wrist(0.04), wrist(0.124), 0.051, glove, 0.064, 20);
    m.tube(wrist(0.088), wrist(0.093), 0.062, 0x385053, 0.062, 20);
    m.tube(wrist(0.111), wrist(0.124), 0.066, 0x528883, 0.067, 20);
    m.tube(wrist(0.124), wrist(0.128), 0.067, 0x273136, 0.067, 20);
    m.oval(x, y, z, 0.078, 0.053, 0.071, glove, 20);
    for (let i = 0; i < 4; i++) {
      const dz = -0.058 + i * 0.036;
      const tip = -0.119 + 0.006 * (i - 1) ** 2;
      const joint = p(tip, open ? -0.008 : 0.013, dz - 0.012);
      const end = p(tip - (open ? 0.047 : 0.008), -0.043, dz - 0.017);
      m.tube(p(-0.028, 0.024, dz), joint, 0.022, glove, 0.017, 16);
      m.oval(...joint, 0.018, 0.018, 0.017, glove);
      m.tube(joint, end, 0.017, glove, 0.015);
      m.oval(...end, 0.015, 0.016, 0.015, glove);
      if (i < 3) {
        m.tube(p(tip, open ? -0.001 : 0.02, dz + 0.008),
          p(-0.072, open ? 0.021 : 0.032, dz + 0.012), 0.0018, 0x304244, 0.0007, 5);
      }
    }
    const thumb = p(-0.083, -0.038, 0.076);
    m.tube(p(0.002, -0.003, 0.042), thumb, 0.033, glove, 0.019, 16);
    m.oval(...thumb, 0.021, 0.021, 0.019, glove, 14);
  }

  const vacuum = new Mesh();
  const enamel = 0xc34032;
  const shell = new Mesh();
  const head = (w, y, z, h, d, r, color) =>
    shell.cushion(-w / 2, y, z, w, h, d, r, color, 'plain', true);
  head(0.61, -0.075, -1.33, 0.053, 0.205, 0.024, rubber);
  head(0.59, -0.033, -1.32, 0.072, 0.18, 0.034, enamel);
  head(0.57, 0.026, -1.335, 0.029, 0.061, 0.012, 0x211e28);
  head(0.51, 0.045, -1.301, 0.013, 0.029, 0.006, 0xffda95);
  for (const side of [-1, 1]) {
    const x = side * 0.25;
    shell.cushion(x - 0.024, -0.066, -1.19, 0.054, 0.117, 0.09, 0.026, rubber, 'plain', true);
    for (let i = 0; i < 4; i++) {
      shell.block(side * (0.117 + i * 0.025) - 0.005, 0.036, -1.235, 0.01, 0.006, 0.057, 0x61242a);
    }
  }
  // Slope the deck toward the handle so the intake and vents remain visible.
  const slope = ([x, y, z], origin = 0) => [x, y - 0.42 * (z + origin), z];
  for (const face of shell.faces) {
    vacuum.faces.push({ ...face, origin: slope(face.origin, 1.33),
      across: slope(face.across), along: slope(face.along) });
  }
  vacuum.tube([-0.089, -0.047, -1.191], [0.089, -0.047, -1.191], 0.067, rubber, 0.067, 16);
  const stem = vacuumStem;
  vacuum.tube(stem(0), stem(0.165), 0.069, rubber, 0.046, 16);
  vacuum.tube(stem(0.16), stem(0.3), 0.032, 0xc4b9ad, 0.032, 18);
  vacuum.tube(stem(0.16), stem(0.195), 0.043, enamel);
  vacuum.tube(stem(0.28), stem(0.32), 0.039, rubber);
  sightGlass(vacuum);
  vacuum.tube(stem(0.78), stem(0.82), 0.039, rubber);
  vacuum.tube(stem(0.82), stem(0.9), 0.032, 0xc4b9ad, 0.032, 18);
  vacuum.tube(stem(0.87), stem(0.90), 0.037, enamel);
  vacuum.tube(stem(0.90), stem(1.02), 0.041, rubber);
  vacuum.tube([0.124, -0.226, -0.604], [0.29, -0.216, -0.495], 0.042, rubber);
  vacuum.tube([0.126, -0.229, -0.602], [0.124, -0.321, -0.547], 0.029, rubber);
  vacuum.tube([0.124, -0.321, -0.547], [0.263, -0.316, -0.443], 0.03, rubber);
  vacuum.block(0.118, -0.191, -0.608, 0.038, 0.021, 0.04, 0x7ea6a1);
  hand(vacuum, 0.269, -0.167, -0.517, false);

  const rag = new Mesh();
  for (let i = 0; i < 2; i++) {
    rag.cushion(0.023 - i * 0.014, -0.257 + i * 0.019, -0.806 + i * 0.013,
      0.345, 0.022, 0.315, 0.01, i ? 0xffd69a : 0xe9a559, 'plain', true);
  }
  for (let i = 0; i < 20; i++) {
    rag.oval(0.011 + i * 0.0175, -0.227, -0.798 + Math.sin(i) * 0.006,
      0.017, 0.012, 0.014, 0xffce84, 6);
  }
  for (const x of [0.023, 0.33]) rag.block(x, -0.216, -0.785, 0.006, 0.001, 0.29, 0xcc713d);
  hand(rag, 0.224, -0.171, -0.605, true);

  const brush = new Mesh();
  brush.cushion(-0.073, -0.242, -0.947, 0.324, 0.071, 0.177, 0.034, HONEY, 'wood', true);
  for (let i = 0; i < 10; i++) {
    for (const z of [-0.91, -0.849, -0.796]) {
      brush.tube([-0.054 + i * 0.031, -0.233, z], [-0.062 + i * 0.033, -0.304, z + 0.014],
        0.017, i % 2 ? 0xffdb94 : 0xe9bd75, 0.022, 6);
    }
  }
  brush.tube([0.083, -0.214, -0.854], [0.264, -0.212, -0.539], 0.039, HONEY, 0.031);
  hand(brush, 0.254, -0.166, -0.577, false);
  return [vacuum, rag, brush];
}
