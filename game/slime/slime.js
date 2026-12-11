/* Slime bleu de combat, style SNES 16 bits, en vue 3/4 dos (par défaut) ou 3/4 face (view = 'front').
 * Tout le pixel art est calculé par ce fichier : aucune image source.
 * API : SLIME.PALETTE (32 couleurs), SLIME.ANIMS (7 animations de 9 images),
 *       SLIME.render(anim, i, view) -> { w, h, data } (index de palette, 255 = transparent),
 *       SLIME.toImageData(frame), SLIME.drawFrame(ctx, anim, i, x, y, scale, view),
 *       SLIME.buildSheet() -> canvas de la planche complète (9 colonnes x 7 lignes).
 * Fonctionne dans le navigateur (window.SLIME) et sous Node (module.exports). */
(function (root) {
  'use strict';
  const FW = 64, FH = 56, BASE = 46, CX = 32, T = 255;

  const PALETTE = [
    '#0e1030', '#1a2160', '#1f3190', '#2443b8', '#2a59d6', '#3271ea', '#3d8cf3', '#4ea9f8',
    '#63c4fb', '#8fdcfd', '#c8f1ff', '#ffffff', '#5c1622', '#93302a', '#c4552f', '#de7a36',
    '#eba347', '#f5c95d', '#fbefbd', '#d9d4c3', '#a9aabd', '#7d809b', '#575b77', '#3a3e58',
    '#2a2e45', '#1e2236', '#161a2a', '#0b0d18', '#2e3552', '#3f4868', '#12152a', '#070811'
  ];
  // Rampe du corps : niveau 0 (ombre) à 9 (reflet), index dans PALETTE.
  const RAMP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const OUTLINE = 0, SHADOW = 27, WHITE = 11;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // ---- Données des images : chaque image est un objet JSON de paramètres. ----
  const D = { wl: 14, wr: 14, h: 13, lean: 0, dx: 0, p: 2.3, wob: 0, seed: 0 };
  const idle = (h) => { const w = 14 - 0.8 * (h - 13); return { wl: w, wr: w, h }; };
  const nubs = (k, s) => [[-9, 2, 3 * s, -1], [-4, 2, 4 * s, 0], [0, 2, 4 * s, 0], [4, 2, 4 * s, 0], [9, 2, 3 * s, 1]].slice(0, 5).filter((_, i) => k === 5 || i % 2 === 0);
  const I = idle(13);

  const ANIMS = {
    idle: { label: 'Attente / garde haute', fps: 8, loop: true, frames:
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => idle(+(13 + 1.4 * Math.sin((i / 9) * Math.PI * 2)).toFixed(2))) },
    defense: { label: 'Défense', fps: 10, loop: false, frames: [
      I, { wl: 15, wr: 15, h: 12 }, { wl: 16, wr: 16, h: 10 }, { wl: 16.5, wr: 16.5, h: 9.5 },
      { wl: 15.5, wr: 15.5, h: 10, spikes: nubs(3, 0.8), face: 'angry' },
      { wl: 15, wr: 15, h: 11, spikes: nubs(5, 1), face: 'angry' },
      { wl: 15.5, wr: 15.5, h: 10.5, spikes: nubs(3, 0.7), face: 'angry' },
      { wl: 15, wr: 15, h: 11.5 }, I] },
    slide: { label: 'Glissade / charge', fps: 12, loop: false, frames: [
      I, { wl: 17, wr: 16, h: 8, lean: 1 },
      { wl: 18, wr: 12, h: 10, lean: 4, dx: 2 },
      { wl: 21, wr: 10, h: 12, lean: 6, dx: 3, fx: { type: 'trail', n: 5, seed: 3 } },
      { wl: 18, wr: 9, h: 14, lean: 7, dx: 4, fx: { type: 'trail', n: 3, seed: 7 } },
      { wl: 14, wr: 9, h: 17, lean: 7, dx: 5, p: 2 },
      { wl: 15, wr: 12, h: 11, lean: 3, dx: 3 },
      { wl: 17, wr: 17, h: 7 }, I] },
    slam: { label: 'Attaque 1\u00a0: écrasement', fps: 10, loop: false, frames: [
      I, { wl: 11, wr: 11, h: 18, lean: -1 },
      { wl: 10, wr: 10, h: 24, lean: 1, p: 1.9 },
      { wl: 10, wr: 11, h: 25, lean: 6, p: 1.9 },
      { wl: 11, wr: 13, h: 20, lean: 9, p: 2 },
      { wl: 13, wr: 14, h: 13, lean: 5, fx: { type: 'splash', n: 14, r: 18, ph: 0.45, seed: 11 } },
      { wl: 17, wr: 17, h: 7, wob: 0.5, fx: { type: 'splash', n: 18, r: 26, ph: 0.85, seed: 11 } },
      { wl: 19, wr: 19, h: 5 }, I] },
    spikes: { label: 'Attaque 2\u00a0: pics', fps: 10, loop: false, frames: [
      I, { wl: 16, wr: 16, h: 9 },
      { wl: 14, wr: 14, h: 10, spikes: [[0, 4, 10, 0], [-8, 3, 5, -2], [8, 3, 5, 2]] },
      { wl: 14, wr: 14, h: 11, spikes: [[0, 5, 17, 0], [-9, 3, 8, -3], [9, 3, 8, 3]] },
      { wl: 15, wr: 15, h: 12, face: 'angry', spikes: [[0, 5, 18, 0], [-6, 3, 10, -2], [6, 3, 10, 2], [-13, 3, 6, -5], [13, 3, 6, 5]] },
      { wl: 16, wr: 16, h: 12, face: 'angry', spikes: [[0, 5, 24, 0], [-7, 4, 13, -2], [7, 4, 13, 2], [-14, 3, 9, -6], [14, 3, 9, 6]] },
      { wl: 18, wr: 18, h: 5, wob: 0.6, fx: { type: 'splash', n: 8, r: 14, ph: 0.6, seed: 5 } },
      { wl: 20, wr: 20, h: 3 }, I] },
    hurt: { label: 'Blessure / recul', fps: 10, loop: false, frames: [
      I, { wl: 12, wr: 12, h: 15, lean: -2, flash: 1 },
      { wl: 13, wr: 15, h: 12, lean: -4, face: 'hurt' },
      { wl: 16, wr: 16, h: 9, lean: -2, face: 'hurt' },
      { wl: 17, wr: 17, h: 7, face: 'hurt' },
      { wl: 16, wr: 16, h: 8, face: 'dizzy', fx: { type: 'sparks' } },
      { wl: 15, wr: 15, h: 11 }, { wl: 13, wr: 13, h: 14 }, I] },
    ko: { label: 'K.-O.', fps: 8, loop: false, frames: [
      { wl: 19, wr: 19, h: 6, wob: 0.6, seed: 1 },
      { wl: 20, wr: 20, h: 5, wob: 1, seed: 2, dim: 1 },
      { wl: 22, wr: 22, h: 3, wob: 1, seed: 3, dim: 1 },
      { wl: 21, wr: 21, h: 2, wob: 1.2, seed: 4, dim: 2, fx: { type: 'motes', n: 6, rise: 8, spread: 18, seed: 4, dim: 1 } },
      { empty: true, fx: { type: 'motes', n: 9, rise: 14, spread: 20, seed: 8, dim: 2 } },
      { empty: true, fx: { type: 'motes', n: 5, rise: 18, spread: 20, seed: 9, dim: 3 } },
      { empty: true }, { empty: true }, { empty: true }] }
  };
  const ORDER = ['idle', 'defense', 'slide', 'slam', 'spikes', 'hurt', 'ko'];

  // ---- Rendu ----
  function rng(seed) { let s = (seed * 16807 + 12345) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function render(anim, i, view) {
    const d = Object.assign({}, D, ANIMS[anim].frames[i]);
    const front = view === 'front'; // vue de face 3/4, regard vers le bas-droite (ennemi en combat)
    if (front && !d.face && !d.empty) d.face = 'calm';
    d.h *= 1.2; d.wl *= 0.95; d.wr *= 0.95; // proportions globales du sprite
    const N = FW * FH, M = new Uint8Array(N), out = new Uint8Array(N).fill(T);
    const at = (x, y) => (x < 0 || y < 0 || x >= FW || y >= FH ? 0 : M[y * FW + x]);
    let bx0 = FW, bx1 = -1, by0 = FH, by1 = -1;

    if (!d.empty) {
      // Corps : dôme en super-ellipse, penché par lean, largeurs gauche/droite séparées.
      for (let y = 0; y <= BASE; y++) {
        const t = (BASE - y) / d.h; if (t > 1) continue;
        let f = Math.pow(1 - Math.pow(t, d.p), 1 / d.p) * (1 + 0.07 * Math.sin(Math.PI * Math.min(t * 1.8, 1))); if (BASE - y < 1) f *= 0.95;
        const c = CX + d.dx + d.lean * Math.pow(t, 1.6);
        const wob = d.wob ? d.wob * Math.sin(y * 1.7 + d.seed * 2.3) : 0;
        const L = c - d.wl * f - wob, R = c + d.wr * f + wob;
        for (let x = 0; x < FW; x++) if (x + 0.5 >= L && x + 0.5 <= R) M[y * FW + x] = 1;
      }
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (M[y * FW + x]) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
      // Pics : triangles courbés plantés dans le haut du corps.
      for (const [sx, b, hg, ln] of d.spikes || []) {
        const col = Math.round(CX + d.dx + sx); let top = BASE;
        for (let y = 0; y <= BASE; y++) if (at(col, y)) { top = y; break; }
        const yb = top + 2;
        for (let s = 0; s <= hg + 2; s++) {
          const fr = Math.min(1, s / (hg + 2)), hw = b * Math.pow(1 - fr, 0.85), cc = CX + d.dx + sx + ln * fr * fr + 0.5, y = yb - s;
          if (y < 0) break;
          for (let x = Math.floor(cc - hw - 1); x <= Math.ceil(cc + hw); x++) if (x >= 0 && x < FW && x + 0.5 >= cc - hw && x + 0.5 <= cc + hw) M[y * FW + x] = 1;
          if (hw < 0.5) M[y * FW + clamp(Math.floor(cc), 0, FW - 1)] = 1;
        }
      }
      // Volume : distance au bord (chanfrein), relief circulaire, normale par gradient.
      const Dt = new Float32Array(N);
      for (let k = 0; k < N; k++) Dt[k] = M[k] ? 99 : 0;
      const pass = (y0, y1, dy, x0, x1, dx) => {
        for (let y = y0; y !== y1; y += dy) for (let x = x0; x !== x1; x += dx) {
          const k = y * FW + x; if (!M[k]) continue;
          const g = (xx, yy) => (xx < 0 || yy < 0 || xx >= FW || yy >= FH ? 0 : Dt[yy * FW + xx]);
          Dt[k] = Math.min(Dt[k], g(x - dx, y) + 1, g(x, y - dy) + 1, g(x - dx, y - dy) + 1.41, g(x + dx, y - dy) + 1.41);
        }
      };
      pass(0, FH, 1, 0, FW, 1); pass(FH - 1, -1, -1, FW - 1, -1, -1);
      const R = 4.5, Z = new Float32Array(N);
      for (let k = 0; k < N; k++) if (M[k]) { const q = 1 - Math.min(Dt[k] / R, 1); Z[k] = Math.sqrt(1 - q * q); }
      const z = (x, y) => (x < 0 || y < 0 || x >= FW || y >= FH ? 0 : Z[y * FW + x]);
      let my0 = FH; for (let k = 0; k < N; k++) if (M[k]) { my0 = Math.floor(k / FW); break; }
      const tall = Math.max(1, BASE - my0);
      const lv = new Int8Array(N);
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
        const k = y * FW + x; if (!M[k]) continue;
        const gx = (z(x + 1, y) - z(x - 1, y)) / 2, gy = (z(x, y + 1) - z(x, y - 1)) / 2;
        let b = 0.12 + 1.0 * (0.6 * gx + 0.8 * gy) + 0.55 * ((BASE - y) / tall) + 0.14 * Z[k];
        const dith = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.7;
        let l = Math.round(b * 9 + dith);
        if (!at(x + 1, y) || !at(x, y + 1)) l -= 2;          // contour sélectif côté ombre
        if (!at(x, y + 1) && at(x, y - 1) && at(x, y - 2) && y >= BASE - 1) l = 1; // base sombre
        else if (!at(x, y + 2) && at(x, y + 1) && y >= BASE - 2 && l < 5) l = 5;     // reflet de base
        lv[k] = l;
      }
      // Reflet spéculaire en haut à gauche du corps.
      const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
      if (bw >= 10 && bh >= 5) {
        const sx = bx0 + bw * 0.3 + d.lean * 0.35, sy = by0 + Math.max(1.5, bh * 0.24), rx = Math.max(1.6, bw * 0.08), ry = Math.max(0.9, bh * 0.08);
        for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
          const k = y * FW + x; if (!M[k]) continue;
          const e = ((x + 0.5 - sx) / rx) ** 2 + ((y + 0.5 - sy) / ry) ** 2;
          if (e <= 0.55) lv[k] = 10; else if (e <= 1.25) lv[k] = 9; else if (e <= 2.6) lv[k] = Math.max(lv[k], 7);
        }
      }
      for (let k = 0; k < N; k++) if (M[k]) {
        let l = lv[k];
        if (d.flash) l = l + 4;
        if (d.dim) l = l - 2 * d.dim;
        out[k] = l >= 10 && !d.dim ? WHITE : RAMP[clamp(l, 0, 9)];
      }
      // Visage : garde et blessure en vue de dos ; toujours visible en vue de face, décalé vers la droite (3/4).
      if (d.face) {
        const ex = Math.round((bx0 + bx1) / 2 + d.lean * 0.4 + (front ? bw * 0.12 : 0)), ey = Math.round(by0 + bh * (front ? 0.52 : 0.5));
        const px = (x, y, c) => { if (at(x, y)) out[y * FW + x] = c; };
        for (const s of [-1, 1]) {
          const x0 = ex + s * (front ? (s < 0 ? 3 : 4) : 4) - (s < 0 ? 1 : 0); // en 3/4, l'œil gauche se rapproche du centre
          if (d.face === 'calm') {
            for (let j = -1; j <= 1; j++) { px(x0, ey + j, OUTLINE); px(x0 + 1, ey + j, OUTLINE); }
            px(x0, ey - 1, WHITE);
          } else if (d.face === 'angry') {
            px(x0, ey, OUTLINE); px(x0 + 1, ey, OUTLINE); px(x0, ey + 1, OUTLINE); px(x0 + 1, ey + 1, OUTLINE);
            px(s < 0 ? x0 : x0 + 1, ey, 9);
            px(s < 0 ? x0 - 1 : x0 + 2, ey - 2, OUTLINE); px(x0, ey - 1, OUTLINE); px(x0 + 1, ey - 1, OUTLINE);
          } else if (d.face === 'hurt') {
            const a = s < 0 ? 0 : 1;
            px(x0 + a, ey - 1, OUTLINE); px(x0 + 1 - a, ey, OUTLINE); px(x0 + a, ey + 1, OUTLINE);
          } else {
            px(x0 - 1, ey, OUTLINE); px(x0, ey, OUTLINE); px(x0 + 1, ey, OUTLINE);
          }
        }
        if (d.face === 'calm') { px(ex, ey + 3, 2); px(ex + 1, ey + 3, 2); }
        else if (d.face !== 'angry') { px(ex - 1, ey + 3, OUTLINE); px(ex, ey + 2, OUTLINE); px(ex + 1, ey + 3, OUTLINE); }
      }
      // Ombre au sol, puis contour extérieur.
      const sw = (bx1 - bx0) / 2 + 2, sc = (bx0 + bx1 + 1) / 2;
      for (let y = BASE + 1; y <= BASE + 3; y++) for (let x = 0; x < FW; x++) {
        const e = ((x + 0.5 - sc) / sw) ** 2 + ((y - BASE - 1) / 2.4) ** 2;
        if (e <= 1 && !M[y * FW + x]) out[y * FW + x] = SHADOW;
      }
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
        const k = y * FW + x; if (M[k]) continue;
        if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) out[k] = OUTLINE;
      }
    }
    // Particules : gouttes, traînée, étincelles, poussière de K.-O.
    const fx = d.fx; if (fx) {
      const r = rng(fx.seed || 1), dot = (x, y, l, s) => {
        x = Math.round(x); y = Math.round(y);
        for (let j = 0; j < s; j++) for (let i2 = 0; i2 < s; i2++) {
          const xx = x + i2, yy = y + j; if (xx < 0 || yy < 0 || xx >= FW || yy >= FH) continue;
          out[yy * FW + xx] = RAMP[clamp(l - (i2 + j > 0 ? 2 : 0), 0, 9)];
        }
      };
      const cx = CX + d.dx;
      if (fx.type === 'splash') for (let k = 0; k < fx.n; k++) {
        const a = Math.PI * (1.08 + 0.84 * r()), dist = fx.r * (0.45 + 0.55 * r()) * fx.ph;
        dot(cx + Math.cos(a) * dist * 1.15, BASE - 1 + Math.sin(a) * dist * 0.6 + 7 * fx.ph * fx.ph * r(), 6 + Math.floor(r() * 4), r() < 0.35 ? 2 : 1);
      }
      if (fx.type === 'trail') for (let k = 0; k < fx.n; k++) dot(cx - d.wl - 2 - k * 2.6 - r() * 2, BASE - r() * 4, 4 + Math.floor(r() * 3), 1);
      if (fx.type === 'motes') for (let k = 0; k < fx.n; k++) dot(CX + (r() - 0.5) * 2 * fx.spread, BASE - 1 - fx.rise * r(), 5 + Math.floor(r() * 3) - 2 * (fx.dim || 0), r() < 0.25 ? 2 : 1);
      if (fx.type === 'sparks') for (const s of [-1, 1]) {
        const x0 = s < 0 ? bx0 - 1 : bx1 + 1, y0 = by0 - 1;
        for (let j = 0; j < 3; j++) dot(x0 + s * j, y0 - j, 9, 1);
        dot(x0 + s * 3, y0 + 1, 8, 1);
      }
    }
    return { w: FW, h: FH, data: out };
  }

  const rgb = PALETTE.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  function toImageData(fr) {
    const id = new ImageData(fr.w, fr.h);
    for (let k = 0; k < fr.data.length; k++) { const c = fr.data[k]; if (c === T) continue; const p = rgb[c]; id.data.set([p[0], p[1], p[2], 255], k * 4); }
    return id;
  }
  const cache = {};
  function frameCanvas(anim, i, view) {
    const key = anim + i + (view || 'back'); if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = FW; c.height = FH;
    c.getContext('2d').putImageData(toImageData(render(anim, i, view)), 0, 0);
    return (cache[key] = c);
  }
  function drawFrame(ctx, anim, i, x, y, scale, view) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frameCanvas(anim, i, view), x, y, FW * (scale || 1), FH * (scale || 1));
  }
  function buildSheet() {
    const c = document.createElement('canvas'); c.width = FW * 9; c.height = FH * ORDER.length;
    const g = c.getContext('2d');
    ORDER.forEach((a, r) => { for (let i = 0; i < 9; i++) g.drawImage(frameCanvas(a, i), i * FW, r * FH); });
    return c;
  }

  const SLIME = { FW, FH, BASE, CX, TRANSPARENT: T, PALETTE, RAMP, ANIMS, ORDER, render, toImageData, frameCanvas, drawFrame, buildSheet };
  if (typeof module !== 'undefined' && module.exports) module.exports = SLIME; else root.SLIME = SLIME;
})(typeof window !== 'undefined' ? window : globalThis);
