'use strict';

const roomVertexShader = `
attribute vec3 aPosition, aNormal, aColor;
attribute vec2 aUv, aSize;
uniform mat3 uRotation;
uniform vec3 uOffset, uEye, uRight, uUp, uForward;
uniform vec2 uProjection;
uniform float uTime;
uniform mediump int uStyle;
varying vec3 vWorld, vNormal, vColor;
varying vec2 vUv, vSize;
varying float vDepth;

void main() {
  vWorld = uRotation * aPosition + uOffset;
  if (uStyle == -1) {
    float phase = aPosition.z * 31.0;
    vWorld.xy += 0.045 * vec2(sin(uTime * 0.47 + phase), cos(uTime * 0.64 - phase));
  }
  vNormal = uRotation * aNormal;
  vColor = aColor;
  vUv = aUv;
  vSize = aSize;
  vec3 offset = vWorld - uEye;
  vDepth = dot(offset, uForward);
  gl_PointSize = clamp((10.0 + 5.0 * sin(aPosition.x * 67.0)) / max(0.1, vDepth), 1.0, 6.0);
  gl_Position = vec4(
    dot(offset, uRight) * uProjection.x,
    dot(offset, uUp) * uProjection.y,
    vDepth * 1.025 - 0.28,
    vDepth
  );
}
`;

const roomFragmentShader = `
precision highp float;
varying vec3 vWorld, vNormal, vColor;
varying vec2 vUv, vSize;
varying float vDepth;
uniform vec3 uEye;
uniform vec2 uChair;
uniform vec3 uCat, uBook, uCup;
uniform vec3 uRight;
uniform vec4 uNozzle;
uniform sampler2D uDust, uDustGrain, uPaint, uPaper, uShadows, uLint;
uniform float uHighlight, uPixelAngle;
uniform bool uEquipment;
uniform mediump int uStyle;

const int FLOOR = 1, WALL = 2, WOOD = 3, RUG = 4, WEAVE = 5, PLAID = 6;
const int WINDOW = 7, SHADE = 8, GLASS = 9, DIAL = 10, DESKTOP = 11, KEYS = 12;
const int MAT = 13, PASSAGE = 14, DEBRIS = 15;

float stripe(float t, float halfWidth, float blur) {
  return 1.0 - smoothstep(halfWidth, halfWidth + blur, abs(t));
}

vec3 material(vec2 at, vec3 grain) {
  vec3 color = vColor;
  if (uStyle == FLOOR) {
    float board = floor(at.x / 0.21);
    float groove = stripe(mod(at.x + 0.105, 0.21) - 0.105, 0.001, 0.004);
    float joint = stripe(mod(at.y + board * 0.51, 1.73) - 0.865, 0.001, 0.004);
    color *= 0.97 + mod(board * 13.0, 7.0) * 0.014 - 0.35 * max(groove, joint);
    color *= 0.81 + grain.b * 0.36;
  } else if (uStyle == WALL) {
    if (vWorld.x > 2.349 && abs(vNormal.x) > 0.9 &&
        length(vec2(vWorld.z + 2.91, max(0.0, vWorld.y - 1.78))) < 0.455) discard;
    color *= texture2D(uPaint, at * 0.77).rgb * vec3(0.95, 0.78, 0.79);
  } else if (uStyle == WOOD) {
    color *= 0.84 + 0.32 * grain.b;
  } else if (uStyle == RUG) {
    vec2 weave = texture2D(uPaper, at * 0.95).rg;
    vec2 uv = vWorld.y < 0.1 ? vUv : vUv.yx;
    color *= texture2D(uPaint, uv + (weave - 0.5) * 0.0035).rgb * vec3(0.86, 0.76, 0.78);
  } else if (uStyle == WEAVE) {
    float band = abs(fract(vWorld.z * 3.65) - 0.5);
    float crossBand = abs(fract((vWorld.y - vWorld.x) * 4.0) - 0.5);
    color = mix(color, vec3(1.0, 0.70, 0.38), smoothstep(0.20, 0.22, band) * 0.64);
    color *= 1.0 - 0.35 * stripe(band - 0.26, 0.015, 0.02);
    color += vec3(0.24, 0.19, 0.14) * max(stripe(band - 0.22, 0.009, 0.008),
      stripe(abs(crossBand - 0.36) - 0.028, 0.007, 0.012));
  } else if (uStyle == PLAID) {
    vec2 check = abs(fract(vec2(vWorld.x, vWorld.y + vWorld.z) * 7.0) - 0.5);
    color *= 1.0 - 0.22 * step(0.32, check.x) - 0.18 * step(0.32, check.y);
    color *= 1.0 - 0.28 * stripe(min(check.x, check.y) - 0.21, 0.012, 0.018);
  } else if (uStyle == WINDOW) {
    color = mix(vec3(1.0, 0.88, 0.61), vec3(1.0, 0.99, 0.84), vUv.y);
  } else if (uStyle == SHADE) {
    float fold = fract(32.0 * atan(vWorld.x - 1.91, vWorld.z - 0.56) / 6.283185);
    color *= 0.77 + 0.19 * fold + 0.19 * stripe(vWorld.y - 1.42, 0.03, 0.23);
  } else if (uStyle == GLASS) {
    float glare = abs(fract(vUv.x - vUv.y * 0.57) - 0.5);
    color += vec3(0.27, 0.20, 0.16) * (stripe(glare, 0.04, 0.01) + stripe(glare - 0.095, 0.01, 0.01));
    color += vec3(0.08) * vUv.y;
  } else if (uStyle == DIAL) {
    if (length(vUv - 0.5) > 0.5) discard;
    color *= texture2D(uPaint, vUv).rgb;
  } else if (uStyle == KEYS) {
    vec2 key = abs(fract(vUv * vec2(16.0, 5.0)) - 0.5);
    color *= 0.56 + 0.62 * step(max(key.x, key.y), 0.42);
  } else {
    color *= texture2D(uPaint, vUv).rgb;
  }
  return color;
}

// Trace the parallel sun rays back to the window in the left wall.
vec2 windowPoint(vec3 p) {
  return p.zy - vec2(-1.89, 1.70) + (p.x + 2.35) * vec2(0.67, 0.67);
}

float sun(vec2 p, float blur) {
  float opening = stripe(p.x, 0.99, blur) * stripe(p.y, 0.76, blur);
  return opening * (1.0 - 0.85 * stripe(p.x, 0.022, blur))
    * (1.0 - 0.80 * stripe(p.y - 0.28, 0.018, blur));
}

vec3 lighting(vec3 color, vec3 n) {
  float diffuse = dot(n, normalize(vec3(-0.74, 0.92, 0.47)));
  float band = 0.56 + 0.16 * step(-0.28, diffuse) + 0.14 * step(0.16, diffuse)
    + 0.15 * step(0.62, diffuse);
  vec3 lit = color * mix(vec3(0.87, 0.80, 0.93), vec3(1.03, 0.97, 0.89), band);
  lit *= band;
  if (uEquipment) return lit * vec3(0.94, 0.81, 0.79) + vec3(0.10, 0.065, 0.04) * step(0.86, diffuse);
  vec3 p = vWorld;
  vec3 lamp = vec3(1.91, 1.43, 0.56) - p;
  float glow = max(0.0, dot(n, normalize(lamp))) / (0.42 + dot(lamp, lamp));
  float pool = sun(windowPoint(p), 0.02 + 0.032 * (p.x + 2.35));
  float facing = dot(n, normalize(vec3(-1.0, 0.67, 0.67)));
  float key = pool * smoothstep(0.0, 0.66, facing);
  vec3 roomEdge = vec3(2.35, 2.90, 3.45) - abs(p);
  float nearWall = min(roomEdge.x + abs(n.x), roomEdge.z + abs(n.z));
  float corner = min(min(roomEdge.y, p.y) + abs(n.y), nearWall);
  float ao = 0.63 + 0.37 * smoothstep(0.0, 0.63, corner);
  if (abs(n.y) > 0.8 && !uEquipment) {
    vec3 cat = (p - uCat) * vec3(3.0, 2.0, 4.5);
    vec3 book = (p - uBook) * vec3(4.7, 5.0, 5.7);
    ao *= 0.37 + 0.63 * smoothstep(0.3, 1.0, length(cat));
    ao *= 0.48 + 0.52 * smoothstep(0.4, 1.0, length(book));
    ao *= 0.55 + 0.45 * smoothstep(0.05, 0.14, distance(p, uCup));
  }
  if (uStyle == FLOOR || (uStyle == RUG && p.y < 0.1)) {
    ao *= texture2D(uShadows, (p.xz / vec2(4.70, 6.90) + 0.5) * 0.5).r;
    ao *= 0.52 + 0.48 * smoothstep(0.26, 0.63, distance(p.xz, uChair));
  } else if (uStyle == WALL) {
    vec2 tile = abs(n.z) > 0.5 ? vec2(0.5, 0.0) : vec2(step(0.0, p.x) * 0.5, 0.5);
    if (p.z < 3.44) ao *= texture2D(uShadows, tile + vUv * 0.5).r;
  }
  lit *= ao * vec3(0.93, 0.78, 0.77);
  lit += (min(color, vec3(0.73)) + 0.19) * vec3(0.43, 0.29, 0.11) * key;
  lit += (color + 0.25) * vec3(0.49, 0.24, 0.068) * glow;
  if (uStyle == SHADE || uStyle == WINDOW) return color;
  if (uStyle == DESKTOP) return color * 0.94;
  if (uStyle == PASSAGE) return mix(color, vec3(0.087, 0.052, 0.103), smoothstep(2.33, 3.55, p.x));
  return lit;
}

void main() {
  if (uStyle == -2) {
    float falloff = 1.0 - smoothstep(0.06, 1.0, dot(vUv, vUv));
    gl_FragColor = vec4(vColor, falloff * vSize.x);
    return;
  }
  if (uStyle == -1) {
    float softness = 1.0 - smoothstep(0.06, 0.50, length(gl_PointCoord - 0.5));
    float opacity = smoothstep(0.4, 1.6, vDepth) * (0.32 + 0.25 * sin(vWorld.y * 42.0));
    gl_FragColor = vec4(1.0, 0.77, 0.48, softness * opacity);
    return;
  }
  vec2 at = vUv * vSize;
  vec3 n = dot(vNormal, uEye - vWorld) < 0.0 ? -vNormal : vNormal;
  if (uStyle == DEBRIS) n = normalize(n);
  vec2 paperUv = abs(n.y) > 0.8 ? vWorld.xz : vec2(vWorld.x - vWorld.z, vWorld.y);
  vec3 grain = texture2D(uPaper, paperUv).rgb;
  vec3 color = material(at, grain);
  color *= 0.84 + 0.28 * grain.g + 0.054 * grain.r;

  vec4 dust = texture2D(uDust, vUv);
  vec2 fabricUv = vec2(vWorld.x + vWorld.y, vWorld.z + 0.47 * vWorld.y);
  float flecks = texture2D(uDustGrain, paperUv / 2.2).a;
  float density = min(1.0, dust.a * 1.65);
  float buildup = smoothstep(0.27, 0.84, dust.r);
  float lightSurface = smoothstep(0.43, 0.75, dot(color, vec3(0.299, 0.587, 0.114)));
  vec3 film = mix(vec3(0.70, 0.56, 0.47), vec3(0.47, 0.32, 0.26), lightSurface);
  vec3 dirt = mix(vec3(1.0, 0.86, 0.67), vec3(0.29, 0.20, 0.15), lightSurface);
  if (uStyle == RUG || uStyle == WEAVE || uStyle == PLAID) {
    float lint = texture2D(uLint, fabricUv * (uStyle == RUG ? 0.75 : 0.99)).a;
    float fluff = mix(0.18, 0.54, smoothstep(0.19, 0.83, dust.r * 0.62 + grain.g * 0.38));
    if (uStyle == RUG && vWorld.y < 0.1) fluff = 0.23 + 1.12 * fluff;
    color = mix(color, vec3(0.57, 0.48, 0.44), density * fluff);
    color = mix(color, vec3(1.0, 0.90, 0.72), density * min(1.0, lint + flecks * 0.22));
  } else if (uStyle == MAT) {
    color = mix(color, vec3(0.91, 0.79, 0.66), min(1.0, dust.a * 2.4) * (0.65 + 0.3 * flecks));
  } else {
    if (uStyle == FLOOR) {
      film = vec3(0.51, 0.42, 0.39);
      color *= 1.0 - 0.25 * density;
      buildup = 0.49 + 0.51 * buildup;
    }
    color = mix(color, film, density * mix(0.13, 0.66, buildup));
    color = mix(color, dirt, density * flecks * 0.95);
  }
  color = lighting(color, n);
  if (uNozzle.w > 0.0 && !uEquipment && abs(vWorld.y - uNozzle.y) < 0.10) {
    vec2 p = vWorld.xz - uNozzle.xz;
    float across = dot(p, uRight.xz);
    float along = dot(p, vec2(uRight.z, -uRight.x));
    float edge = 1.0 - smoothstep(0.23, 0.38, abs(across));
    float shadow = stripe(along + 0.062, 0.04, 0.13);
    color *= 1.0 - 0.46 * edge * shadow * uNozzle.w;
    float light = stripe(along - 0.072, 0.014, 0.17);
    color += vec3(1.0, 0.76, 0.44) * (0.10 + 0.17 * density) * light * edge * uNozzle.w;
  }
  if (uStyle == WOOD || uStyle == PLAID) color *= texture2D(uPaint, vUv).r;
  if (vSize.x > 0.0 && uStyle != WALL && uStyle != FLOOR && uStyle != WINDOW) {
    vec2 edge = min(at, vSize - at);
    float incidence = abs(dot(n, normalize(uEye - vWorld)));
    if (abs(n.y) > 0.99) edge.y *= max(incidence, 0.25);
    float pen = vDepth * uPixelAngle * (0.57 + grain.r * 0.44 + grain.g * 0.76);
    float line = 1.0 - smoothstep(0.20 * pen, 1.48 * pen, min(edge.x, edge.y));
    color = mix(color, vec3(0.09, 0.03, 0.04), line * 0.82);
  }
  float highlight = uStyle == DEBRIS && !uEquipment ? 1.0 : density * mix(0.78, 1.0, flecks);
  color = mix(color, vec3(1.0, 0.76, 0.31), uHighlight * highlight);
  if (!uEquipment) {
    vec2 ray = windowPoint(vWorld);
    vec2 start = windowPoint(uEye);
    float haze = 0.0;
    for (int i = 0; i < 6; i++) {
      haze += sun(mix(start, ray, (float(i) + 0.5) / 6.0), 0.23);
    }
    color += vec3(1.0, 0.48, 0.11) * haze * 0.021 * min(vDepth, 6.0);
    color = mix(color, vec3(0.94, 0.54, 0.36), min(vDepth * 0.013, 0.10));
    color = mix(color, vec3(0.087, 0.052, 0.103), smoothstep(2.38, 3.54, vWorld.x));
  }

  // Store logarithmic depth in alpha, reserving a separate range for the hand.
  float depth = uEquipment ? 0.02 + vDepth * 0.16 : 0.28 + 0.145 * log2(vDepth + 0.9);
  gl_FragColor = vec4(color, depth);
}
`;

const inkVertexShader = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const inkFragmentShader = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uScene, uPaper;
uniform vec2 uPixel;
void main() {
  vec4 c = texture2D(uScene, vUv);
  vec3 grain = texture2D(uPaper, gl_FragCoord.xy / 512.0).rgb;
  vec2 d = uPixel * (0.86 + 0.50 * grain.g + 0.21 * grain.r);
  vec4 dx = texture2D(uScene, vUv + vec2(d.x, 0.0)) + texture2D(uScene, vUv - vec2(d.x, 0.0));
  vec4 dy = texture2D(uScene, vUv + vec2(0.0, d.y)) + texture2D(uScene, vUv - vec2(0.0, d.y));
  // A second difference rejects smooth changes of depth on the floor and walls.
  vec4 edge = max(abs(dx - 2.0 * c), abs(dy - 2.0 * c));
  float ink = smoothstep(0.006, 0.023, edge.a);
  ink = max(ink, 0.62 * smoothstep(0.28, 0.57, dot(edge.rgb, vec3(0.3, 0.5, 0.2))));
  vec3 pigment = c.rgb * 0.80 + 0.05 * (dx.rgb + dy.rgb);
  vec3 color = mix(pigment, vec3(0.076, 0.029, 0.031), ink * (0.98 - 0.16 * grain.r));
  vec2 radius = vUv - 0.5;
  color *= 1.045 - 0.61 * dot(radius, radius);
  color += (grain.r - 0.5) * 0.042;
  gl_FragColor = vec4(color, 1.0);
}
`;

// Index matches the material constants in the fragment shader.
const STYLES = ['plain', 'floor', 'wall', 'wood', 'rug', 'weave', 'plaid',
  'window', 'shade', 'glass', 'dial', 'desktop', 'keys', 'mat', 'passage', 'debris'];
const ATTRIBUTES = { Position: 3, Normal: 3, Color: 3, Uv: 2, Size: 2 };
const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const STRIDE = Object.values(ATTRIBUTES).reduce((total, size) => total + size, 0);

function shaderProgram(gl, vertex, fragment, names) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  Object.keys(ATTRIBUTES).forEach((name, i) => gl.bindAttribLocation(program, i, 'a' + name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms = Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, 'u' + name)]));
  return { program, uniforms };
}

class RoomRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    this.ink = shaderProgram(gl, inkVertexShader, inkFragmentShader, ['Scene', 'Paper', 'Pixel']);
    gl.uniform1i(this.ink.uniforms.Scene, 0);
    gl.uniform1i(this.ink.uniforms.Paper, 2);
    this.screen = this.buffer([-1, -1, 3, -1, -1, 3]);
    this.target = gl.createFramebuffer();
    this.image = gl.createTexture();
    this.depth = gl.createRenderbuffer();
    gl.bindTexture(gl.TEXTURE_2D, this.image);
    this.clampTexture();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.image, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);

    this.scene = shaderProgram(gl, roomVertexShader, roomFragmentShader, [
      'Offset', 'Rotation', 'Eye', 'Right', 'Up', 'Forward', 'Projection', 'Chair', 'Equipment', 'Lint',
      'Style', 'Dust', 'DustGrain', 'Paper', 'Paint', 'Highlight', 'Shadows', 'PixelAngle', 'Time',
      'Cat', 'Book', 'Cup', 'Nozzle',
    ]);
    const { uniforms } = this.scene;
    gl.clearColor(0.11, 0.07, 0.10, 1);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.blank = this.createDustTexture(1, 1);
    gl.uniform1i(uniforms.Dust, 0);
    gl.activeTexture(gl.TEXTURE1);
    this.createDustGrainTexture();
    const motes = [];
    for (let i = 0; i < 1150; i++) {
      const x = Math.random() * 3.25;
      const y = 0.98 + Math.random() * 1.47 - x * 0.67;
      const z = -0.92 - Math.random() * 1.90 - x * 0.67;
      if (y > 0.1 && z > -3.32) motes.push(x - 2.35, y, z);
    }
    this.motes = this.buffer(motes);
    this.moteCount = motes.length / 3;
    this.dustBuffer = gl.createBuffer();
    this.dustBytes = 0;
    gl.uniform1i(uniforms.DustGrain, 1);
    gl.activeTexture(gl.TEXTURE2);
    this.paint = {};
    for (const [name, canvas] of Object.entries(paintMaterials())) {
      this.paint[name] = this.upload(canvas);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.paint.grain);
    gl.uniform1i(uniforms.Paper, 2);
    gl.uniform1i(uniforms.Paint, 3);
    gl.uniform1i(uniforms.Shadows, 4);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.paint.lint);
    gl.uniform1i(uniforms.Lint, 5);
    gl.activeTexture(gl.TEXTURE0);
  }

  buffer(data) {
    const gl = this.gl;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return buffer;
  }

  async loadPhotos() {
    await Promise.all(Object.entries(PHOTO_SOURCES).map(async ([name, src]) => {
      const photo = new Image();
      photo.src = src;
      try {
        await photo.decode();
        this.paint[name] = this.upload(photo);
      } catch (error) {
        console.warn('Не удалось загрузить фотографию', name, error);
      }
    }));
  }

  upload(source) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  }

  setShadows(canvas) {
    this.gl.activeTexture(this.gl.TEXTURE4);
    this.upload(canvas);
    this.gl.activeTexture(this.gl.TEXTURE0);
  }

  // Static geometry is uploaded once per mesh. Dusty panels need their own
  // texture binding, all other faces of the same material can share a draw.
  prepare(faces) {
    const groups = new Map();
    for (const surface of faces) {
      const { origin, across, along, color, width, height, style, triangle, dust } = surface;
      const key = surface.shadows || (dust ? dust.id + ':' + style : style);
      if (!groups.has(key)) {
        const paint = surface.shadows ? this.upload(surface.shadows) : this.paint[style] || this.paint.plain;
        groups.set(key, { style, dust, paint, data: [] });
      }
      const { data } = groups.get(key);
      const normal = unit(cross(across, along));
      const corners = triangle ? [0, 1, 2] : [0, 1, 2, 2, 1, 3];
      for (const corner of corners) {
        const s = corner & 1;
        const t = corner >> 1;
        const position = origin.map((p, i) => p + s * across[i] + t * along[i]);
        data.push(...position, ...normal, ...color, s, t, surface.plane ? 0 : width, height);
      }
    }
    const ranges = [];
    const vertices = [];
    for (const { style, dust, paint, data } of groups.values()) {
      ranges.push({ style: Math.max(0, STYLES.indexOf(style)), paint,
        dust: dust?.texture || this.blank, start: vertices.length / STRIDE, count: data.length / STRIDE });
      for (const value of data) vertices.push(value);
    }
    return { buffer: this.buffer(vertices), ranges };
  }

  clampTexture() {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  createDustGrainTexture() {
    const gl = this.gl;
    const size = 512;
    const pixels = new Uint8Array(size * size);
    let seed = 47;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    function scatterGrain(x, y, radius, opacity) {
      const angle = random() * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const width = radius * (0.40 + random() * 0.52);
      for (let row = Math.floor(y - radius); row <= Math.ceil(y + radius); row++) {
        for (let column = Math.floor(x - radius); column <= Math.ceil(x + radius); column++) {
          const dx = column + 0.5 - x;
          const dy = row + 0.5 - y;
          const along = (dx * cos + dy * sin) / radius;
          const across = (dy * cos - dx * sin) / width;
          const coverage = Math.max(0, 1 - along * along - across * across);
          const index = ((row + size) % size) * size + (column + size) % size;
          pixels[index] = Math.max(pixels[index], Math.round(255 * opacity * coverage));
        }
      }
    }

    for (let i = 0; i < 3600; i++) {
      scatterGrain(random() * size, random() * size, 0.9 + random() * 1.9, 0.45 + random() * 0.55);
    }
    for (let i = 0; i < 460; i++) {
      const x = random() * size;
      const y = random() * size;
      scatterGrain(x, y, 2.6 + random() * 2.6, 0.60 + random() * 0.35);
      for (let fleck = 0; fleck < 5; fleck++) {
        scatterGrain(x + (random() - 0.5) * 14, y + (random() - 0.5) * 14, 1 + random() * 1.8, 0.70);
      }
    }

    // Mipmaps keep subpixel grains from flickering as the player moves.
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, size, size, 0, gl.ALPHA, gl.UNSIGNED_BYTE, pixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  createDustTexture(width, height) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    this.clampTexture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, width, height, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, null);
    return texture;
  }

  updateDustTexture(dust) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, dust.texture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, dust.columns, dust.rows, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, dust.pixels);
  }

  beginFrame({ eye, right, up, forward }, chair, highlight) {
    const { canvas, gl, scene } = this;
    const { uniforms } = scene;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.round(canvas.clientWidth * scale));
    const height = Math.max(1, Math.round(canvas.clientHeight * scale));
    gl.useProgram(scene.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    if (canvas.width !== width || canvas.height !== height || !this.ready) {
      canvas.width = width;
      canvas.height = height;
      gl.bindTexture(gl.TEXTURE_2D, this.image);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
      this.ready = true;
    }
    gl.viewport(0, 0, width, height);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const aspect = width / height;
    const focal = Math.min(1.82, Math.max(1.34, 1.035 * aspect));
    this.focal = focal;
    this.equipmentAspect = Math.max(1.35, aspect);
    gl.uniform2f(uniforms.Projection, focal / aspect, focal);
    gl.uniform1f(uniforms.PixelAngle, 2 / (height * focal));
    gl.uniform2f(uniforms.Chair, chair.x + chair.width / 2, chair.z + chair.depth / 2);
    gl.uniform1f(uniforms.Highlight, highlight);
    gl.uniform1i(uniforms.Equipment, 0);
    this.setCamera(eye, right, up, forward);
  }

  setCamera(eye, right, up, forward) {
    const { gl, scene: { uniforms } } = this;
    gl.uniform3fv(uniforms.Eye, eye);
    gl.uniform3fv(uniforms.Right, right);
    gl.uniform3fv(uniforms.Up, up);
    gl.uniform3fv(uniforms.Forward, forward);
  }

  propShadows(cat, book, cup) {
    const { gl, scene: { uniforms } } = this;
    gl.uniform3fv(uniforms.Cat, cat);
    gl.uniform3fv(uniforms.Book, book);
    gl.uniform3fv(uniforms.Cup, cup);
  }

  // Undo the view model's projection so the last point of every trajectory
  // lands on the lip, including on ultrawide and narrow windows.
  equipmentRay([x, y, z], { forward, right, up }) {
    const scale = 1.4 / (-z * this.focal);
    const horizontal = x * scale * (this.canvas.width / this.canvas.height) / this.equipmentAspect;
    const vertical = (y + 0.157 * z) * scale;
    return forward.map((v, i) => v + horizontal * right[i] + vertical * up[i]);
  }

  nozzle(x, y, z, strength) {
    this.gl.uniform4f(this.scene.uniforms.Nozzle, x, y, z, strength);
  }

  draw(mesh, offset = [0, 0, 0], rotation = IDENTITY) {
    const { gl, scene: { uniforms } } = this;
    gl.uniform3fv(uniforms.Offset, offset);
    gl.uniformMatrix3fv(uniforms.Rotation, false, rotation);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    let start = 0;
    Object.values(ATTRIBUTES).forEach((size, index) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, STRIDE * 4, start * 4);
      start += size;
    });
    for (const range of mesh.ranges) {
      gl.uniform1i(uniforms.Style, range.style);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, range.paint);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, range.dust);
      gl.drawArrays(gl.TRIANGLES, range.start, range.count);
    }
  }

  // All soft contact shadows, airborne grains and wisps share one dynamic buffer.
  drawDust(data) {
    if (!data.length) return;
    const { gl, scene: { uniforms } } = this;
    gl.uniform1i(uniforms.Style, -2);
    gl.uniformMatrix3fv(uniforms.Rotation, false, IDENTITY);
    gl.uniform3f(uniforms.Offset, 0, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuffer);
    if (data.byteLength > this.dustBytes) {
      this.dustBytes = data.byteLength * 2;
      gl.bufferData(gl.ARRAY_BUFFER, this.dustBytes, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.disableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 12);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 36, 24);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 36, 32);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  drawMotes(now) {
    const { gl, scene: { uniforms } } = this;
    gl.uniform1i(uniforms.Style, -1);
    gl.uniformMatrix3fv(uniforms.Rotation, false, IDENTITY);
    gl.uniform1f(uniforms.Time, now / 1000);
    gl.uniform3f(uniforms.Offset, 0, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.motes);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    for (let i = 1; i < Object.keys(ATTRIBUTES).length; i++) gl.disableVertexAttribArray(i);
    gl.enable(gl.BLEND);
    // Brighten only the colour channels. Preserve depth in alpha for the ink pass.
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, this.moteCount);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  beginEquipment() {
    const { gl, scene: { uniforms } } = this;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(uniforms.Equipment, 1);
    gl.uniform2f(uniforms.Projection, 1.40 / this.equipmentAspect, 1.40);
    this.setCamera([0, 0, 0], [1, 0, 0], [0, 1, 0.157], [0, 0, -1]);
  }

  finishFrame() {
    const { gl, canvas, ink } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(ink.program);
    gl.disable(gl.DEPTH_TEST);
    gl.bindTexture(gl.TEXTURE_2D, this.image);
    gl.uniform2f(ink.uniforms.Pixel, 1 / canvas.width, 1 / canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.screen);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (let i = 1; i < Object.keys(ATTRIBUTES).length; i++) gl.disableVertexAttribArray(i);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
