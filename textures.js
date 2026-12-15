'use strict';

// Paint in local canvases once. These textures also work when index.html is
// opened over file://, where loading separate images into WebGL is restricted.
function paintTexture(size, background, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);
  paint(ctx);
  return canvas;
}

function ellipse(ctx, x, y, w, h, color, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, angle, 0, 2 * Math.PI);
  ctx.fill();
}

function rugPattern(ctx) {
  const wine = '#7d2330', red = '#b4382a', coral = '#df6c43', cream = '#ffcb84';
  const blue = '#393441', ink = '#49222a', sage = '#909062';
  ctx.scale(1024 / 768, 1);
  ctx.translate(384, 512);

  function radial(count, draw) {
    ctx.save();
    for (let i = 0; i < count; i++) {
      draw(i);
      ctx.rotate(2 * Math.PI / count);
    }
    ctx.restore();
  }

  function flower(x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    radial(8, i => {
      ellipse(ctx, 0, r * 0.62, r * 0.17, r * 0.41, i % 2 ? color : coral);
      ellipse(ctx, 0, r * 0.69, r * 0.06, r * 0.19, wine);
    });
    ellipse(ctx, 0, 0, r * 0.36, r * 0.36, ink);
    ellipse(ctx, 0, 0, r * 0.21, r * 0.21, cream);
    ctx.restore();
  }

  // Scalloped medallions with a serrated edge and alternating palmettes.
  function crest(radius, fill, outline, count) {
    ctx.beginPath();
    for (let i = 0; i < 32 * count; i++) {
      const t = i * Math.PI / (16 * count);
      const r = radius * (1 + 0.12 * Math.cos(t * count) + 0.035 * Math.cos(t * count * 3))
        + (i % 2 ? 2 : -2);
      ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  for (const [gap, color] of [[4, coral], [8, wine], [22, cream], [25, blue], [78, coral],
    [82, wine], [96, cream], [100, ink], [105, red]]) {
    ctx.fillStyle = color;
    ctx.fillRect(gap - 384, gap - 512, 768 - gap * 2, 1024 - gap * 2);
  }
  for (let side = 0; side < 4; side++) {
    const w = side % 2 ? 512 : 384;
    const h = side % 2 ? 384 : 512;
    for (let x = 0; x < w * 2 - 20; x += 16) {
      for (const y of [15, 89]) {
        if (x + 2 * y >= 2 * w) continue;
        ellipse(ctx, y - w + x, y - h, 5, 3, cream, x % 32 ? 0.7 : -0.7);
      }
    }
    const repeats = Math.round((2 * w - 104) / 48);
    for (let i = 0; i < repeats; i++) {
      const x = 52 - w + i * (2 * w - 104) / repeats;
      flower(x, 52 - h, i % 2 ? 16 : 24, i % 2 ? sage : cream);
      for (const s of [-1, 1]) ellipse(ctx, x + 23, 52 - h + s * 13, 9, 3, sage, s * 0.7);
    }
    ctx.rotate(Math.PI / 2);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.save();
    ctx.scale(sx, sy);
    ctx.beginPath();
    ctx.rect(0, 0, 279, 407);
    ctx.clip();
    for (let y = 16; y < 407; y += 42) {
      for (let x = y % 84 === 16 ? 16 : 41; x < 280; x += 50) {
        flower(x, y, 11, cream);
        ellipse(ctx, x + 18, y + 14, 12, 4, sage, 0.78);
        ellipse(ctx, x + 10, y + 20, 7, 3, wine, 0.15);
      }
    }
    ctx.translate(279, 407);
    crest(154, wine, cream, 8);
    crest(134, blue, coral, 8);
    radial(16, () => flower(0, 99, 17, cream));
    crest(72, red, cream, 8);
    flower(0, 0, 56, cream);
    ctx.restore();
  }
  ctx.scale(1, 1.38);
  crest(239, wine, cream, 8);
  crest(227, coral, ink, 8);
  crest(215, blue, cream, 8);
  radial(32, i => flower(0, 185 + 18 * Math.cos(i * Math.PI / 2), 14, i % 2 ? cream : sage));
  crest(153, cream, red, 8);
  crest(144, wine, coral, 8);
  radial(8, () => {
    flower(0, 122, 28, cream);
    for (const s of [-1, 1]) {
      ellipse(ctx, s * 24, 97, 6, 14, sage, -s * 0.7);
      flower(s * 36, 90, 8, coral);
    }
  });
  crest(81, red, cream, 8);
  crest(61, blue, coral, 8);
  flower(0, 0, 54, cream);
}

function wallpaper(ctx) {
  ctx.globalAlpha = 0.68;
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * 128 + 64 + 21 * Math.sin(i * 35);
    const y = Math.floor(i / 4) * 128 + 64 + 23 * Math.cos(i * 13);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.84 * Math.sin(i * 7) + (i % 2 ? Math.PI : 0));
    ctx.scale(0.9, 0.94);
    ctx.strokeStyle = '#d1ae80';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-26, 43);
    ctx.bezierCurveTo(20, 26, -28, -19, 31, -42);
    ctx.stroke();
    for (const [a, b, t] of [[-16, 23, 0.4], [3, 17, -0.8], [-9, -17, 0.95], [23, -25, -0.28], [14, -39, 1.5]]) {
      ellipse(ctx, a, b, 11, 4, '#c7a576', t);
      ellipse(ctx, a + 1, b - 2, 9, 2, '#dcbc86', t);
    }
    for (const [a, b, scale] of [[0, 0, 1], [18, -8, 0.6], [-23, 33, 0.35]]) {
      ctx.save();
      ctx.translate(a, b);
      ctx.scale(scale, scale);
      for (let j = 0; j < 10; j++) {
        ctx.rotate(2.4);
        ellipse(ctx, 9 - j, 0, 6, 8 - j / 2, j % 2 ? '#f5ae81' : '#d97b62', 0.7);
      }
      ellipse(ctx, 0, 0, 2.5, 3, '#994440');
      ctx.restore();
    }
    ctx.restore();
  }
}

function mousePackage(ctx, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillRect(0, 230, 256, 26);
  ctx.fillStyle = '#242333';
  ctx.beginPath();
  ctx.roundRect(68, 42, 120, 173, 58);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(73, 44, 110, 157, 50);
  ctx.fill();
  ctx.fillStyle = '#242333';
  ctx.fillRect(126, 43, 5, 68);
  ctx.fillRect(71, 108, 114, 5);
  ellipse(ctx, 128, 83, 11, 20, '#242333');
  ellipse(ctx, 128, 81, 5, 13, '#ffeec5');
}

function lint(ctx) {
  // Seeded curves of different lengths, with occasional little tangles of fur.
  let seed = 227;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#fff';
  for (let i = 0; i < 1400; i++) {
    const x = random() * 1024, y = random() * 1024;
    for (let j = 0; j < (i % 14 ? 1 : 8); j++) {
      ctx.save();
      ctx.translate(x + random() * 11, y + random() * 11);
      ctx.rotate(random() * 6.28);
      ctx.lineWidth = 1.1 + random() * 1.8;
      ctx.globalAlpha = 0.53 + random() * 0.47;
      const len = 2 + random() ** 3 * 24;
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.quadraticCurveTo(0, len * random() * 0.65, len / 2, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function pages(ctx) {
  ctx.fillStyle = '#734134';
  for (let side = 0; side < 2; side++) {
    const x = 25 + side * 254;
    for (let line = 0; line < 24; line++) {
      if (!side && line < 7) continue;
      for (let i = 0; i < 6; i++) {
        const w = 17 + 13 * Math.abs(Math.sin(line + i * 7));
        ctx.fillRect(x + i * 35, 37 + line * 19, w, 4);
      }
    }
  }
  ctx.fillStyle = '#628077';
  ctx.fillRect(27, 38, 195, 110);
  ellipse(ctx, 80, 76, 26, 26, '#ffbe63');
  for (const [x, h] of [[53, 62], [156, 96], [186, 72]]) {
    ctx.fillStyle = '#34454b';
    ctx.fill(new Path2D(`M${x} ${148 - h} l31 ${h} h-62Z`));
  }
  ctx.fillStyle = '#995536';
  ctx.fillRect(252, 0, 8, 512);
}

function dial(ctx) {
  ctx.translate(128, 128);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 25px Georgia';
  ctx.fillStyle = '#532e21';
  for (let i = 1; i <= 60; i++) {
    const t = i * Math.PI / 30;
    ctx.save();
    ctx.rotate(t);
    ctx.fillRect(-1, -119, 2, i % 5 ? 5 : 10);
    ctx.restore();
    if (i % 5 === 0) ctx.fillText(i / 5, 90 * Math.sin(t), -90 * Math.cos(t));
  }
  ctx.rotate(-1.03);
  ctx.fillRect(-4, -68, 8, 86);
  ctx.rotate(2.14);
  ctx.fillRect(-2, -96, 4, 117);
  ellipse(ctx, 0, 0, 9, 9, '#874431');
}

function desktop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#278bda');
  sky.addColorStop(0.74, '#b7ebfc');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 512);
  for (const [x, y, w, color] of [[311, 484, 451, '#94cf46'], [110, 512, 412, '#66ad33'],
    [437, 557, 425, '#478f2f']]) ellipse(ctx, x, y, w, 181, color);
  ctx.strokeStyle = '#ffffff88';
  ctx.lineWidth = 2;
  for (const [x, y, r] of [[105, 258, 24], [67, 83, 11], [179, 176, 12], [395, 235, 17], [236, 132, 32]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.87, 0, 0, Math.PI * 2);
    ctx.stroke();
    ellipse(ctx, x + 0.47 * r, y - 1.18 * r, r * 0.12, r * 0.38, '#ffffffb0', -0.57);
  }
}

// Independent scales for pigment variation, fine paper grain and veneer.
function grain(ctx) {
  let seed = 123;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pixels = ctx.createImageData(512, 512);
  const clouds = [8, 16, 32, 64, 128].map(n => {
    const grid = Float32Array.from({ length: n * n }, random);
    const at = (x, y) => grid[(x % n) + (y % n) * n];
    return (u, v) => {
      const x = Math.floor(u * n), y = Math.floor(v * n);
      const fx = u * n - x, fy = v * n - y;
      return (at(x, y) * (1 - fx) + at(x + 1, y) * fx) * (1 - fy)
        + (at(x, y + 1) * (1 - fx) + at(x + 1, y + 1) * fx) * fy;
    };
  });
  for (let i = 0; i < 512 * 512; i++) {
    const u = (i % 512) / 512, v = Math.floor(i / 512) / 512;
    const cloud = clouds.reduce((sum, noise) => sum + noise(u, v), 0);
    const warp = u + 0.015 * clouds[0](u, v);
    pixels.data[i * 4] = random() * 255;
    pixels.data[i * 4 + 1] = cloud * 51;
    pixels.data[i * 4 + 2] = 100 * clouds[3](warp * 4, v / 4) + 120 * clouds[0](warp * 7, v)
      + 35 * Math.sin(440 * warp);
    pixels.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
}

function paintMaterials() {
  return {
    plain: paintTexture(1, '#fff', () => {}),
    grain: paintTexture(512, '#000', grain),
    rug: paintTexture(1024, '#481c25', rugPattern),
    wall: paintTexture(512, '#f9d6a4', wallpaper),
    redBox: paintTexture(256, '#fff5db', ctx => mousePackage(ctx, '#ff4b37')),
    blueBox: paintTexture(256, '#fff5db', ctx => mousePackage(ctx, '#22d5e0')),
    lint: paintTexture(1024, 'transparent', lint),
    pages: paintTexture(512, '#ffe9be', pages),
    dial: paintTexture(256, '#ffe2a1', dial),
    desktop: paintTexture(512, '#7bbaf6', desktop),
  };
}
