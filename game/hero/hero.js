/* Héros bagarreur d'EmberBorn, style 16 bits, vue 3/4 dos (regard vers le haut-gauche, angle des héros en combat).
 * Tout le pixel art est calculé par ce fichier : formes pleines par parties, ombrage à deux tons, contour extérieur.
 * Silhouette : grande chevelure sarcelle en pointes avec chignon cerclé d'or, veste jaune, écharpe rouge,
 * pantalon noir bouffant, bandages, queue enroulée, bâton sur l'épaule droite, main gauche qui crépite de rouge.
 * API : HERO.FW, HERO.FH, HERO.BASE, HERO.CX (point d'appui au sol), HERO.ANIMS,
 *       HERO.render(anim, i) -> { w, h, data } (index de palette, 255 = transparent),
 *       HERO.frameCanvas(anim, i), HERO.drawFrame(ctx, anim, i, x, y, scale).
 * Fonctionne dans le navigateur (window.HERO) et sous Node (module.exports). */
(function (root) {
  'use strict';
  const FW = 32, FH = 44, BASE = 41, CX = 16, T = 255;

  const PALETTE = [
    '#141026', // 0 contour
    '#1d3f52', '#2c6c85', '#4f9db3', '#8fd0da', // 1-4 cheveux (ombre, base, clair, reflet)
    '#c98a22', '#f2c23a', '#fbe28a',            // 5-7 veste
    '#a83a32', '#e0624a', '#f29a7a',            // 8-10 écharpe
    '#1c1828', '#2e2840', '#4a405e',            // 11-13 pantalon
    '#9c8c70', '#d8ccae', '#f2ead4',            // 14-16 bandages
    '#5e3322', '#8a4e32', '#b06c48',            // 17-19 peau
    '#b07a1a', '#e8b840',                       // 20-21 or
    '#26242e', '#55556a',                       // 22-23 bâton
    '#c42a46', '#ff5a6a', '#ffc0cc',            // 24-26 magie rouge
    '#0b0d18'                                   // 27 ombre au sol
  ];
  const TONES = {
    hair: [1, 2, 3], jacket: [5, 6, 7], sash: [8, 9, 10], pants: [11, 12, 13],
    band: [14, 15, 16], skin: [17, 18, 19], gold: [20, 21, 21], baton: [22, 22, 23]
  };

  // Attente : léger souffle du haut du corps, queue qui ondule, étincelles qui crépitent.
  const ANIMS = {
    idle: { label: 'Attente', fps: 6, loop: true, frames: [
      { bob: 0, tail: 0, spark: 0 }, { bob: 0, tail: 1, spark: 1 }, { bob: 1, tail: 1, spark: 2 }, { bob: 1, tail: 0, spark: 3 }] }
  };

  function render(anim, i) {
    const f = ANIMS[anim || 'idle'].frames[i % ANIMS[anim || 'idle'].frames.length];
    const N = FW * FH, out = new Uint8Array(N).fill(T), solid = new Uint8Array(N);
    const inB = (x, y) => x >= 0 && y >= 0 && x < FW && y < FH;

    // Une partie = masque plein, puis ombrage : bord haut-gauche éclairé, bord bas-droite dans l'ombre.
    function part(tone, fill, opts) {
      const M = new Uint8Array(N);
      fill((x, y) => { x = Math.round(x); y = Math.round(y); if (inB(x, y)) M[y * FW + x] = 1; });
      const has = (x, y) => inB(x, y) && M[y * FW + x];
      const [dk, md, lt] = TONES[tone];
      let x0 = FW, x1 = 0, y0 = FH, y1 = 0;
      for (let k = 0; k < N; k++) if (M[k]) { const x = k % FW, y = (k / FW) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0);
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
        if (!has(x, y)) continue;
        // Lumière du haut-gauche : zone claire en haut à gauche, ombre en bas à droite, bord bas-droite toujours sombre.
        const t = 0.4 * (x - x0) / bw + 0.6 * (y - y0) / bh;
        let c = t > 0.68 ? dk : md;
        if (t < 0.3 && !(opts && opts.noLight)) c = lt;
        if (!has(x + 1, y) || !has(x, y + 1)) c = dk;
        out[y * FW + x] = c; solid[y * FW + x] = 1;
      }
      return M;
    }
    function poly(pts, dy) {
      return (put) => {
        const P = pts.map(([x, y]) => [x, y + (dy || 0)]);
        const ys = P.map((p) => p[1]);
        for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
          for (let x = 0; x < FW; x++) {
            const px = x + 0.5, py = y + 0.5; let ins = false;
            for (let a = 0, b = P.length - 1; a < P.length; b = a++) {
              const [xa, ya] = P[a], [xb, yb] = P[b];
              if ((ya > py) !== (yb > py) && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) ins = !ins;
            }
            if (ins) put(x, y);
          }
        }
      };
    }
    function stroke(pts, r, dy) {
      return (put) => {
        for (let k = 0; k < pts.length - 1; k++) {
          const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
          for (let s = 0; s <= n; s++) {
            const cx = x0 + ((x1 - x0) * s) / n, cy = y0 + ((y1 - y0) * s) / n + (dy || 0);
            for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
              if ((x + 0.5 - cx - 0.5) ** 2 + (y + 0.5 - cy - 0.5) ** 2 <= r * r) put(x, y);
          }
        }
      };
    }
    const rect = (x0, y0, x1, y1, dy) => (put) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y + (dy || 0)); };
    const b = f.bob; // le haut du corps s'abaisse d'un pixel au souffle

    // Ombre au sol.
    for (let y = BASE - 1; y <= BASE + 2; y++) for (let x = 0; x < FW; x++) {
      const e = ((x + 0.5 - 15.5) / 9) ** 2 + ((y + 0.5 - (BASE + 0.5)) / 2.2) ** 2;
      if (e <= 1) out[y * FW + x] = 27;
    }

    // Queue : sort du bas du dos, s'enroule au sol à gauche.
    const sw = f.tail ? 1 : 0;
    part('hair', stroke([[11, 30 + b], [8, 33], [5 - sw, 36], [4 - sw, 39], [7 - sw, 40], [9, 39 - sw]], 1.4));
    // Jambes bandées et pieds.
    part('band', rect(11, 35, 13, 40)); part('band', rect(17, 35, 19, 40));
    part('band', rect(10, 40, 13, 41), { noLight: true }); part('band', rect(17, 40, 20, 41), { noLight: true });
    // Pantalon bouffant.
    part('pants', poly([[9, 29], [22, 29], [23, 33], [20, 36], [16, 34], [14, 36], [10, 36], [8, 33]], b));
    // Bras gauche (côté spectateur gauche) : manche, avant-bras bandé, main.
    part('jacket', poly([[10, 19], [7, 21], [6, 25], [8, 26], [10, 23]], b));
    part('band', rect(6, 26 + b, 8, 28 + b));
    part('skin', rect(5, 29 + b, 7, 30 + b));
    // Veste (dos), écharpe nouée, pan qui pend.
    part('jacket', poly([[10, 18], [21, 18], [23, 22], [23, 31], [9, 31], [8, 22]], b));
    part('sash', rect(9, 27 + b, 23, 29 + b));
    part('sash', poly([[19, 29], [22, 29], [23, 33], [21, 34]], b));
    // Nuque.
    part('skin', rect(14, 17 + b, 17, 19 + b), { noLight: true });
    // Bras droit relevé vers l'épaule, bâton posé sur l'épaule et pointé vers l'arrière-droite, main qui le tient.
    part('jacket', poly([[20, 19], [24, 20], [25, 23], [22, 23]], b));
    part('band', stroke([[24, 22], [23, 19]], 1, b));
    part('baton', stroke([[18, 20], [31, 15]], 0.9, b));
    part('skin', rect(21, 17 + b, 23, 19 + b));
    // Chevelure en grandes pointes, décalée vers la gauche (le regard part vers le haut-gauche), mèche-lame à droite.
    part('hair', poly([[8, 18], [3, 16], [6, 13], [1, 9], [7, 8], [5, 3], [11, 5], [13, 2], [16, 5], [19, 2], [21, 6], [27, 3], [24, 9], [31, 11], [24, 14], [24, 17], [20, 18], [17, 20], [13, 18]], b));
    // Oreille droite avec anneau d'or, au bord de la chevelure.
    part('skin', rect(23, 15 + b, 24, 17 + b), { noLight: true });
    out[(18 + b) * FW + 24] = 21; solid[(18 + b) * FW + 24] = 1;
    // Chignon et son anneau d'or.
    part('hair', poly([[13, 5], [14, 1], [18, 0], [23, 0], [19, 3], [17, 5]], b));
    part('gold', rect(13, 5 + b, 16, 5 + b), { noLight: true });
    // Reflets en traits le long des pointes (haut-gauche) et ombres sous la masse.
    const lit = (pts, c) => pts.forEach(([x, y]) => { const k = (y + b) * FW + x; if (solid[k]) out[k] = c; });
    lit([[5, 10], [6, 10], [7, 9], [7, 6], [8, 7], [9, 8], [13, 4], [13, 5], [14, 6], [19, 4], [19, 5], [24, 5], [23, 6]], 4);
    lit([[10, 11], [11, 12], [15, 9], [16, 10], [20, 10], [25, 12], [26, 12]], 3);
    lit([[6, 15], [9, 16], [12, 17], [16, 18], [20, 17], [22, 16]], 1);

    // Contour extérieur (pas sur l'ombre au sol).
    const fin = out.slice();
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const k = y * FW + x; if (solid[k]) continue;
      const n = (xx, yy) => inB(xx, yy) && solid[yy * FW + xx];
      if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) fin[k] = 0;
    }
    // Étincelles rouges autour de la main gauche (sans contour).
    const SP = [[[3, 27], [2, 31], [8, 32], [4, 25]], [[2, 28], [4, 32], [9, 30], [1, 26]], [[3, 26], [1, 30], [8, 33], [5, 24]], [[1, 28], [5, 33], [9, 31], [2, 25]]][f.spark];
    SP.forEach(([x, y], n) => { y += b; if (!inB(x, y)) return; fin[y * FW + x] = n === 1 ? 26 : 25; if (inB(x + 1, y) && fin[y * FW + x + 1] === T) fin[y * FW + x + 1] = 24; });
    return { w: FW, h: FH, data: fin };
  }

  let cache = {};
  function frameCanvas(anim, i) {
    const key = (anim || 'idle') + i; if (cache[key]) return cache[key];
    const fr = render(anim, i), c = document.createElement('canvas'); c.width = FW; c.height = FH;
    const g = c.getContext('2d'), id = g.createImageData(FW, FH);
    for (let k = 0; k < fr.data.length; k++) {
      const p = fr.data[k]; if (p === T) continue; const h = PALETTE[p];
      id.data.set([parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255], k * 4);
    }
    g.putImageData(id, 0, 0);
    return (cache[key] = c);
  }
  function drawFrame(ctx, anim, i, x, y, scale) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frameCanvas(anim, i), x, y, FW * (scale || 1), FH * (scale || 1));
  }
  // Acteur pour la scène de combat (game/battle/battle.js) : pied au point d'appui de la case.
  function actor(anim, opts) {
    const a = ANIMS[anim || 'idle'], phase = (opts && opts.phase) || 0;
    return { draw(ctx, x, y, t) { const i = Math.floor((t + phase) * a.fps) % a.frames.length; drawFrame(ctx, anim || 'idle', i, x - CX, y - BASE, 1); } };
  }

  const HERO = { FW, FH, BASE, CX, TRANSPARENT: T, PALETTE, ANIMS, render, frameCanvas, drawFrame, actor };
  if (typeof module !== 'undefined' && module.exports) module.exports = HERO; else root.HERO = HERO;
})(typeof window !== 'undefined' ? window : globalThis);
