// Every surface is generated here from noise, so the game downloads no images.
import * as THREE from 'three';
import { makeRng } from '../game/rng.js';

/** Tileable fractal noise, n x n, roughly 0..1. */
export function fbm(n, cells, octaves, seed, gain = 0.5) {
  const r = makeRng(seed);
  const out = new Float32Array(n * n);
  let amp = 1;
  let sum = 0;
  for (let o = 0; o < octaves && cells <= n; o++, cells *= 2, amp *= gain) {
    const g = Float32Array.from({ length: cells * cells }, r.next);
    sum += amp;
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * cells;
      const y0 = Math.floor(fy);
      let ty = fy - y0;
      ty = ty * ty * (3 - 2 * ty);
      const r0 = y0 * cells;
      const r1 = ((y0 + 1) % cells) * cells;
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * cells;
        const x0 = Math.floor(fx);
        let tx = fx - x0;
        tx = tx * tx * (3 - 2 * tx);
        const x1 = (x0 + 1) % cells;
        const a = g[r0 + x0] + (g[r0 + x1] - g[r0 + x0]) * tx;
        const b = g[r1 + x0] + (g[r1 + x1] - g[r1 + x0]) * tx;
        out[y * n + x] += (a + (b - a) * ty) * amp;
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

export const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const times = (c, k) => c.map((v) => Math.min(255, v * k));

function toTexture(canvas, srgb, repeat = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** shade(i, x, y) gives the colour and `height` becomes the normal map. */
function surface(n, { shade, height, strength }) {
  const draw = (fn, srgb) => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(n, n);
    for (let y = 0, i = 0; y < n; y++) {
      for (let x = 0; x < n; x++, i++) {
        const v = fn(i, x, y);
        img.data[i * 4] = v[0];
        img.data[i * 4 + 1] = v[1];
        img.data[i * 4 + 2] = v[2];
        img.data[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return toTexture(c, srgb);
  };
  return {
    map: draw(shade, true),
    normalMap: draw((i, x, y) => {
      const nx = (height[y * n + ((x + n - 1) % n)] - height[y * n + ((x + 1) % n)]) * strength;
      const ny = (height[((y + 1) % n) * n + x] - height[((y + n - 1) % n) * n + x]) * strength;
      const k = 127.5 / Math.hypot(nx, ny, 1);
      return [nx * k + 127.5, ny * k + 127.5, k + 127.5];
    }),
  };
}

/** Rows of blocks with worn edges. Returns, for every pixel, how far inside a block it is and which block. */
function blocks(n, rows, cols, joint, seed, uneven = 0) {
  const wob = fbm(n, 16, 3, seed);
  const inside = new Float32Array(n * n);
  const id = new Int32Array(n * n);
  const r = makeRng(seed + 1);
  const cuts = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (r.next() - 0.5) * uneven));
  for (let y = 0; y < n; y++) {
    const fy = (y / n) * rows;
    const row = Math.floor(fy);
    const dy = Math.min(fy - row, row + 1 - fy) / rows;
    for (let x = 0; x < n; x++) {
      const fx = (x / n) * cols + (row % 2) * 0.5;
      let col = Math.floor(fx);
      const at = (k) => k + cuts[row][((k % cols) + cols) % cols];
      if (fx < at(col)) col--;
      else if (fx >= at(col + 1)) col++;
      const dx = Math.min(fx - at(col), at(col + 1) - fx) / cols;
      const i = y * n + x;
      inside[i] = smooth(joint * 0.35, joint, Math.min(dx, dy) + (wob[i] - 0.5) * joint * 0.9);
      id[i] = row * cols + (((col % cols) + cols) % cols);
    }
  }
  return { inside, id };
}

/** Old Newar brick: thin courses, no two bricks quite alike, soot and lime in places. */
export function brick(n = 1024) {
  const { inside, id } = blocks(n, 20, 7, 0.008, 41);
  const big = fbm(n, 3, 5, 43);
  const fine = fbm(n, 64, 4, 44, 0.7);
  const r = makeRng(45);
  const tone = Array.from({ length: 140 }, () => [r.next(), r.range(0.82, 1.14), r.next()]);
  const h = inside.map((v, i) => v * (0.8 + tone[id[i]][2] * 0.35) + fine[i] * 0.35);
  const [a, b, mortar, lime] = [0x7c3d2c, 0xa8583d, 0x7d6c5b, 0xb79f8a].map(hex);
  return surface(n, {
    height: h,
    strength: 3.2,
    shade: (i) => {
      const [k, light] = tone[id[i]];
      let c = times(mix(a, b, k), light * (0.78 + fine[i] * 0.44));
      c = mix(mortar, c, inside[i]);
      c = mix(c, lime, smooth(0.6, 0.78, big[i]) * 0.3);
      return times(c, 0.8 + big[i] * 0.4);
    },
  });
}

/** Lime plaster: stains, hairline cracks and patches that have come away. The wall gives the colour. */
export function plaster(n = 512) {
  const big = fbm(n, 3, 5, 51);
  const fine = fbm(n, 64, 3, 52, 0.7);
  const streak = fbm(n, 32, 2, 53);
  const line = fbm(n, 6, 4, 54);
  const bare = big.map((v, i) => smooth(0.66, 0.69, v + (fine[i] - 0.5) * 0.08));
  const crack = line.map((v) => 1 - smooth(0, 0.006, Math.abs(v - 0.5)));
  const h = big.map((v, i) => v + fine[i] * 0.35 - bare[i] * 0.5 - crack[i] * 0.25);
  const [a, b, under] = [0xc9c3b6, 0xf4f0e6, 0xa58f7c].map(hex);
  return surface(n, {
    height: h,
    strength: 2.2,
    shade: (i, x) => {
      let c = mix(a, b, smooth(0.25, 0.7, big[i] * 0.6 + fine[i] * 0.4));
      c = mix(c, under, bare[i] * 0.8);
      return times(c, 1 - 0.2 * smooth(0.5, 0.8, streak[x]) * smooth(0.35, 0.65, big[i]) - crack[i] * 0.25);
    },
  });
}

/** Stone paving, worn smooth, with dust packed into the joints. */
export function paving(n = 1024) {
  const { inside, id } = blocks(n, 7, 5, 0.007, 61, 0.45);
  const big = fbm(n, 4, 5, 63);
  const fine = fbm(n, 64, 4, 64, 0.7);
  const r = makeRng(65);
  const tone = Array.from({ length: 35 }, () => [r.next(), r.range(0.86, 1.1)]);
  const h = inside.map((v, i) => v * (0.75 + tone[id[i]][0] * 0.4) + big[i] * 0.8 + fine[i] * 0.3);
  const [a, b, dust] = [0x7d6f5e, 0xa39480, 0xa68a64].map(hex);
  return surface(n, {
    height: h,
    strength: 2.4,
    shade: (i) => {
      const [k, light] = tone[id[i]];
      let c = times(mix(a, b, k * 0.6 + fine[i] * 0.4), light);
      c = mix(times(dust, 0.72), c, inside[i]);
      c = mix(c, dust, smooth(0.38, 0.72, big[i]) * 0.6);
      return times(c, 0.84 + fine[i] * 0.32);
    },
  });
}

/** Weathered timber. The grain runs along u, and the part gives the colour. */
export function wood(n = 512) {
  const warp = fbm(n, 4, 3, 31);
  const fine = fbm(n, 64, 3, 32);
  const h = new Float32Array(n * n);
  for (let y = 0, i = 0; y < n; y++) {
    for (let x = 0; x < n; x++, i++) {
      h[i] = fine[y * n + (x >> 4)] * 0.65 + (0.5 + 0.5 * Math.sin((y / n) * Math.PI * 36 + warp[i] * 14)) * 0.35;
    }
  }
  const [a, b] = [0x8f8578, 0xf0e4d2].map(hex);
  return surface(n, { height: h, strength: 1.6, shade: (i) => times(mix(a, b, smooth(0.15, 0.85, h[i])), 0.85 + warp[i] * 0.3) });
}

/** A rolled steel shop shutter: slats across, paint worn to rust. */
export function shutter(n = 256) {
  const rust = fbm(n, 5, 5, 71);
  const h = new Float32Array(n * n);
  for (let y = 0, i = 0; y < n; y++) {
    const v = ((y / n) * 10) % 1;
    const slat = smooth(0, 0.2, v) * (1 - smooth(0.78, 0.98, v));
    for (let x = 0; x < n; x++, i++) h[i] = slat;
  }
  const [paint, worn] = [0xe9e7e0, 0x9b7259].map(hex);
  return surface(n, { height: h, strength: 2.6, shade: (i) => times(mix(paint, worn, smooth(0.56, 0.74, rust[i])), 0.68 + h[i] * 0.32) });
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return toTexture(c, true, false);
}

/** Dust worn into the pitch and the chalk lines. Lies over the paving, x -5..5, z 9..-44. */
export const pitchTexture = () => canvasTexture(512, 2048, (g, w, h) => {
  const rng = makeRng(21);
  const X = (x) => ((x + 5) / 10) * w;
  const Z = (z) => ((9 - z) / 53) * h;
  for (let i = 0; i < 150; i++) {
    const [x, z, r] = [X(rng.range(-1.1, 1.1)), Z(rng.range(-19, 3)), rng.range(40, 95)];
    const grd = g.createRadialGradient(x, z, 0, x, z, r);
    grd.addColorStop(0, 'rgba(176,142,100,.2)');
    grd.addColorStop(1, 'rgba(168,136,98,0)');
    g.fillStyle = grd;
    g.fillRect(x - r, z - r, r * 2, r * 2);
  }
  const chalk = (x0, z0, x1, z1) => {
    const n = Math.hypot(X(x1) - X(x0), Z(z1) - Z(z0)) * 5;
    for (let i = 0; i < n; i++) {
      const k = rng.next();
      g.fillStyle = `rgba(240,236,224,${rng.range(0.1, 0.65)})`;
      g.fillRect(X(x0 + (x1 - x0) * k) + rng.range(-1.6, 1.6), Z(z0 + (z1 - z0) * k) + rng.range(-1.6, 1.6), 1.6, 1.6);
    }
  };
  chalk(-1.6, -1.2, 1.6, -1.2);
  chalk(-1.1, 0.9, 1.1, 0.9);
  chalk(-1.1, -1.2, -1.1, 0.9);
  chalk(1.1, -1.2, 1.1, 0.9);
  chalk(-1.3, -16.6, 1.3, -16.6);
  chalk(-5, -43.6, 5, -43.6);
});

/** A hand-painted board, faded by the sun. */
export const signTexture = (lines, back, front, w = 420, h = 150) => canvasTexture(w, h, (g) => {
  const rng = makeRng(lines.join('').length * 7);
  g.fillStyle = back;
  g.fillRect(0, 0, w, h);
  g.fillStyle = front;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const size = (h / lines.length) * 0.62;
  g.font = `700 ${size}px Khand, sans-serif`;
  lines.forEach((l, i) => g.fillText(l, w / 2, (h * (i + 0.5)) / lines.length + size * 0.08, w - 40));
  for (let i = 0; i < 700; i++) {
    g.fillStyle = rng.chance(0.5) ? 'rgba(230,220,200,.09)' : 'rgba(40,28,18,.1)';
    g.fillRect(rng.next() * w, rng.next() * h, rng.range(1, 9), rng.range(1, 5));
  }
});
