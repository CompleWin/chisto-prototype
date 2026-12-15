'use strict';

const FUR = 0xfff1d5, GINGER = 0xec7936, PATCH = 0x513237;
const SEAT_Y = 0.487, CAT_Z = -2.825;

function catHead(m, awake) {
  m.oval(0, 0, 0, 0.132, 0.11, 0.115, FUR, 16);
  for (const s of [-1, 1]) {
    const color = s > 0 ? PATCH : GINGER;
    m.oval(s * 0.066, 0.054, 0.022, 0.063, 0.057, 0.088, color);
    const tip = [s * 0.114, 0.164, 0.006];
    m.tube([s * 0.079, 0.064, 0], tip, 0.057, color, 0.006, 6);
    m.triangle([s * 0.104, 0.142, 0.026], [s * 0.057, 0.079, 0.051],
      [s * 0.118, 0.073, 0.045], 0xfa9887);
    const x = s * 0.051;
    if (awake) {
      m.oval(x, 0.013, 0.104, 0.024, 0.028, 0.012, 0xb9c955);
      m.oval(x, 0.013, 0.113, 0.017, 0.025, 0.009, 0x221523);
      m.oval(x - 0.006, 0.024, 0.12, 0.006, 0.006, 0.004, 0xffffff, 6);
    } else {
      m.tube([x - 0.021, 0.007, 0.104], [x, 0, 0.112], 0.004, PATCH, 0.005, 6);
      m.tube([x, 0, 0.112], [x + 0.021, 0.007, 0.104], 0.005, PATCH, 0.004, 6);
    }
    m.oval(s * 0.022, -0.024, 0.104, 0.029, 0.024, 0.018, 0xfffaf0);
    for (const dy of [-1, 1]) {
      m.tube([s * 0.038, -0.026, 0.119], [s * 0.157, -0.02 + dy * 0.025, 0.131], 0.002, 0x684433, 0.0007, 4);
    }
  }
  m.oval(0, -0.012, 0.124, 0.015, 0.01, 0.009, 0xcc6060, 8);
}

function wirelessMouse(m, color) {
  const rubber = 0x24202a;
  const ring = (w, h, z) => Array.from({ length: 16 }, (_, i) => {
    const t = Math.PI * i / 8;
    return [w * Math.cos(t), 0.012 + h * Math.max(0, Math.sin(t)), z];
  });
  // Rounded palm rest, dark rubber base, separate click buttons and scroll wheel.
  let previous = [[0, 0.012, 0.093]];
  for (const [w, h, z] of [[0.047, 0.035, 0.075], [0.062, 0.053, 0.035], [0.059, 0.051, -0.003],
    [0.059, 0.051, -0.011], [0.058, 0.044, -0.067], [0.05, 0.028, -0.086], [0.043, 0, -0.089]]) {
    const next = ring(w, h, z);
    m.join(previous, next, z === -0.011 ? rubber : color);
    previous = next;
  }
  m.oval(0, 0.011, 0, 0.061, 0.013, 0.088, rubber, 16);
  m.tube([0, 0.065, -0.008], [0, 0.056, -0.069], 0.004, rubber, 0.003, 5);
  m.tube([0, 0.056, -0.069], [0, 0.04, -0.086], 0.003, rubber, 0.003, 5);
  m.oval(0, 0.060, -0.041, 0.012, 0.012, 0.022, rubber);
  m.oval(0, 0.067, -0.041, 0.005, 0.006, 0.015, 0xfff1d5);
}

class Cat {
  constructor(model) {
    this.heads = [false, true].map(awake => model(m => catHead(m, awake)));
    this.body = model(m => {
      m.oval(0, 0, 0, 0.14, 0.129, 0.224, FUR, 14);
      m.oval(0.034, 0.036, -0.076, 0.111, 0.104, 0.133, GINGER, 12);
      m.oval(-0.027, 0.046, 0.057, 0.116, 0.094, 0.098, PATCH);
      m.oval(0, 0.033, 0.159, 0.105, 0.097, 0.048, 0xca3731);
    });
    this.curled = model(m => {
      for (const x of [-0.195, -0.101]) m.oval(x, -0.094, 0.171, 0.049, 0.029, 0.065, FUR);
      m.oval(0.103, -0.048, 0.083, 0.123, 0.072, 0.077, FUR);
      const point = i => [0.025 + 0.211 * Math.cos(i * 0.19), -0.084, 0.184 * Math.sin(i * 0.19)];
      for (let i = 0; i < 10; i++) {
        m.tube(point(i), point(i + 1), 0.034, i < 5 ? GINGER : i < 8 ? PATCH : FUR, 0.034, 9);
      }
    });
    this.leg = model(m => {
      m.tube([0, 0, 0], [0, -0.176, 0], 0.045, FUR, 0.025, 8);
      m.oval(0, -0.183, 0.014, 0.035, 0.023, 0.052, FUR);
    });
    this.tail = model(m => {
      m.tube([0, 0, 0], [0, 0.028, -0.16], 0.033, GINGER, 0.031);
      m.tube([0, 0.028, -0.16], [0, 0.055, -0.24], 0.031, PATCH, 0.026);
      m.tube([0, 0.055, -0.24], [0, 0.101, -0.30], 0.026, FUR, 0.019);
      m.oval(0, 0.101, -0.30, 0.02, 0.02, 0.02, FUR);
    });
    this.mice = MOUSE_COLORS.map(color => model(m => wirelessMouse(m, color)));
    this.reset();
  }

  reset() {
    this.time = -1;
    this.breath = 0;
    this.position = [SEAT_X, SEAT_Y, CAT_Z];
  }

  update(dt) {
    this.breath += dt;
    if (this.time < 0 || this.time > 4) return;
    this.time += dt;
    const jump = Math.min(1, Math.max(0, (this.time - 0.77) / 0.49));
    const run = Math.max(0, this.time - 1.26);
    this.position = [
      SEAT_X + jump * 0.91 + run * 2.85,
      (1 - jump) * (SEAT_Y + 1.91 * jump) + Math.abs(Math.sin(run * 23)) * 0.053,
      CAT_Z - jump * 0.066,
    ];
  }

  draw(renderer) {
    const t = this.time;
    const phase = (start, duration) => {
      const u = Math.min(1, Math.max(0, (t - start) / duration));
      return u * u * (3 - 2 * u);
    };
    if (t > 0.32) {
      renderer.draw(this.mice[0], [SEAT_X - 0.122, SEAT_Y, -2.81], rotation(2.48));
      renderer.draw(this.mice[1], [SEAT_X + 0.107, SEAT_Y, -2.883], rotation(-2.87));
      const slide = phase(0.79, 0.57);
      const fall = Math.max(0, t - 1.08);
      const bounce = phase(1.39, 0.16);
      const y = Math.max(0.009, SEAT_Y - 4.9 * fall * fall) + 0.04 * Math.sin(Math.PI * bounce);
      renderer.draw(this.mice[2], [SEAT_X + 0.025 + 0.155 * slide, y, -2.708 + 0.397 * slide + 0.15 * bounce],
        rotation(2.81 + slide * 1.09, -Math.PI * 2 * phase(1.065, 0.42)));
    }
    if (t > 2.14) return;
    const lift = phase(0.16, 0.33), turn = phase(0.33, 0.42);
    const jump = phase(0.77, 0.49), stretch = Math.sin(jump * Math.PI);
    const run = Math.max(0, t - 1.26);
    const yaw = -1.32 + turn * 2.89;
    const [x, floor, z] = this.position;
    const y = floor + 0.126 + 0.089 * lift - 0.045 * Math.sin(phase(0.60, 0.20) * Math.PI)
      + (1 - lift) * 0.005 * Math.sin(this.breath * 2.8);
    const at = (side, h, forward) => [x + side * Math.cos(yaw) + forward * Math.sin(yaw), y + h,
      z - side * Math.sin(yaw) + forward * Math.cos(yaw)];
    const tilt = 0.43 * stretch - 0.25 * Math.sin(phase(0.73, 0.20) * Math.PI);
    renderer.draw(this.body, [x, y, z], rotation(yaw, tilt));
    renderer.draw(this.heads[Number(t >= 0.045)], at(0.082 * (1 - lift),
      -0.008 + 0.134 * phase(0.045, 0.19) - 0.145 * tilt, 0.175 + lift * 0.037),
      rotation(-0.12 + turn * 1.69, -0.1 - 0.25 * phase(0.07, 0.13) + 0.36 * lift + tilt * 0.7));
    if (lift < 0.23) {
      renderer.draw(this.curled, [x, y, z]);
      return;
    }
    renderer.draw(this.tail, at(0, -0.065 * (1 - lift), -0.17),
      rotation(yaw - 2.28 * (1 - lift), 0.64 * lift + 0.21 * Math.sin(t * 11) * lift));
    for (const s of [-1, 1]) for (const end of [-1, 1]) {
      const step = end * Math.sin(run * 23 + s * 0.45) * Math.min(1, run * 16);
      const angle = -end * (1.21 * (1 - lift) + 0.86 * stretch) + 0.81 * step;
      renderer.draw(this.leg, at(s * 0.066, -0.006 - 0.038 * (1 - lift), end * 0.116),
        rotation(yaw, angle));
    }
  }
}
