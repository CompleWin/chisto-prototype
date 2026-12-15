'use strict';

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
  vacuum.cushion(-0.337, -0.36, -1.289, 0.44, 0.046, 0.161, 0.02, rubber, 'plain', true);
  vacuum.cushion(-0.33, -0.322, -1.283, 0.426, 0.053, 0.148, 0.024, 0x5b4b4c, 'plain', true);
  vacuum.block(-0.279, -0.27, -1.227, 0.098, 0.013, 0.067, 0x973b34);
  vacuum.tube([-0.119, -0.29, -1.196], [-0.08, -0.287, -1.072], 0.066, rubber, 0.05);
  vacuum.tube([-0.084, -0.287, -1.09], [0.131, -0.229, -0.59], 0.028, 0xc3ac98, 0.028, 18);
  vacuum.tube([0.11, -0.235, -0.641], [0.135, -0.222, -0.577], 0.039, rubber);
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
