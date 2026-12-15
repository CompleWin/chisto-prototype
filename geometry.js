'use strict';

const AXES = { x: 0, y: 1, z: 2 };

function face(origin, acrossAxis, alongAxis, width, height, color, style = 'plain') {
  const uAxis = AXES[acrossAxis];
  const vAxis = AXES[alongAxis];
  const across = [0, 0, 0];
  const along = [0, 0, 0];
  across[uAxis] = width;
  along[vAxis] = height;
  return { origin, across, along, uAxis, vAxis, normalAxis: 3 - uAxis - vAxis, width, height, color: rgb(color), style };
}

function rgb(color) {
  return [16, 8, 0].map(shift => ((color >> shift) & 255) / 255);
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function facet(origin, across, along, color, { style = 'plain', triangle = false } = {}) {
  const normal = cross(across, along);
  const size = dot(normal, normal);
  // Project intersections into the facet's unit square, including skewed cap triangles.
  const u = cross(along, normal).map(value => value / size);
  const v = cross(normal, across).map(value => value / size);
  return {
    origin, across, along, width: Math.hypot(...across), height: Math.hypot(...along), color: rgb(color),
    style, triangle, plane: { normal: unit(normal), u, v },
  };
}

function intersectFacet(surface, eye, direction, nearest) {
  const { normal, u, v } = surface.plane;
  const facing = dot(direction, normal);
  if (Math.abs(facing) < 0.000001) return null;
  // Avoid allocating temporary vectors for every triangle on each mouse ray.
  const x = eye[0] - surface.origin[0];
  const y = eye[1] - surface.origin[1];
  const z = eye[2] - surface.origin[2];
  const distance = -(x * normal[0] + y * normal[1] + z * normal[2]) / facing;
  if (distance <= 0 || distance >= nearest) return null;
  const dx = x + direction[0] * distance;
  const dy = y + direction[1] * distance;
  const dz = z + direction[2] * distance;
  const s = dx * u[0] + dy * u[1] + dz * u[2];
  if (s < 0 || s > 1) return null;
  const t = dx * v[0] + dy * v[1] + dz * v[2];
  return t >= 0 && t <= 1 && (!surface.triangle || s + t <= 1)
    ? distance : null;
}

function unit(vector) {
  const scale = 1 / Math.hypot(...vector);
  return vector.map(c => c * scale);
}

function delta(a, b) {
  return a.map((c, i) => c - b[i]);
}

// Column-major basis, local +Z is forward.
function rotation(yaw = 0, pitch = 0, roll = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const a = Math.cos(pitch), b = Math.sin(pitch);
  const d = Math.cos(roll), e = Math.sin(roll);
  return [
    c*d + s*b*e, a*e, -s*d + c*b*e,
    -c*e + s*b*d, a*d, s*e + c*b*d,
    s*a, -b, c*a,
  ];
}

// Axis-aligned panels retain their local coordinates for cleaning. Curves use
// the same triangles for rendering and occlusion of the player's cleaning ray.
class Mesh {
  faces = [];

  panel(...args) {
    const surface = face(...args);
    this.faces.push(surface);
    return surface;
  }

  block(x, y, z, w, h, d, color, style) {
    return {
      top: this.panel([x, y + h, z], 'x', 'z', w, d, color, style),
      front: this.panel([x, y, z + d], 'x', 'y', w, h, color, style),
      left: this.panel([x, y, z], 'z', 'y', d, h, color, style),
      right: this.panel([x + w, y, z], 'z', 'y', d, h, color, style),
      back: this.panel([x, y, z], 'x', 'y', w, h, color, style),
      bottom: this.panel([x, y, z], 'x', 'z', w, d, color, style),
    };
  }

  triangle(a, b, c, color, style) {
    this.faces.push(facet(a, delta(b, a), delta(c, a), color, { style, triangle: true }));
  }

  // Join two polygon rings, or close a ring with a fan at a single point.
  join(a, b, color, style) {
    const count = Math.max(a.length, b.length);
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      if (a.length > 1) this.triangle(a[i], a[j], b[j % b.length], color, style);
      if (b.length > 1) this.triangle(b[j], b[i], a[i % a.length], color, style);
    }
  }

  tube(a, b, r, color, endRadius = r, sides = 12, style) {
    const axis = unit(delta(b, a));
    const u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const v = cross(axis, u);
    const ring = (center, radius) => Array.from({ length: sides }, (_, i) => {
      const t = i * 2 * Math.PI / sides;
      return center.map((c, j) => c + radius * (u[j] * Math.cos(t) + v[j] * Math.sin(t)));
    });
    const first = ring(a, r);
    const last = ring(b, endRadius);
    this.join([a], first, color);
    this.join(first, last, color, style);
    this.join(last, [b], color);
  }

  oval(x, y, z, rx, ry, rz, color, sides = 10) {
    let lower = [[x, y - ry, z]];
    for (const phi of [-1.05, -0.55, 0, 0.55, 1.05]) {
      const upper = Array.from({ length: sides }, (_, i) => {
        const t = i * 2 * Math.PI / sides;
        return [x + rx * Math.cos(phi) * Math.cos(t), y + ry * Math.sin(phi),
          z + rz * Math.cos(phi) * Math.sin(t)];
      });
      this.join(lower, upper, color);
      lower = upper;
    }
    this.join(lower, [[x, y + ry, z]], color);
  }

  // Extrude a rounded cross-section along Z (sofa) or X (armchair).
  cushion(x, y, z, w, h, d, radius, color, style, alongX = false, recline = 0) {
    const span = alongX ? d : w;
    const point = (s, t, end) => alongX
      ? [x + end * w, y + t, z + s - t * recline]
      : [x + s + t * recline, y + t, z + end * d];
    const section = [];
    for (let corner = 0; corner < 4; corner++) {
      const cx = corner === 0 || corner === 3 ? span - radius : radius;
      const cy = corner < 2 ? h - radius : radius;
      for (let i = 0; i <= 3; i++) {
        const t = (corner + i / 3) * Math.PI / 2;
        section.push([cx + radius * Math.cos(t), cy + radius * Math.sin(t)]);
      }
    }
    const a = section.map(([s, t]) => point(s, t, 0));
    const b = section.map(([s, t]) => point(s, t, 1));
    this.join([point(span / 2, h / 2, 0)], a, color, style);
    this.join(b, [point(span / 2, h / 2, 1)], color, style);
    let top;
    for (let i = 0; i < a.length; i++) {
      if (i === 3) {
        top = this.panel(point(radius, h, 0), 'x', 'z', alongX ? w : w - 2 * radius,
          alongX ? d - 2 * radius : d, color, style);
      } else {
        const u = delta(a[(i + 1) % a.length], a[i]);
        this.faces.push(facet(a[i], u, delta(b[i], a[i]), color, { style }));
      }
    }
    return top;
  }
}
