/* Héros bagarreur d'EmberBorn, style 16 bits, vue 3/4 dos (regard vers le haut-gauche, angle des héros en combat).
 * Tout le pixel art est calculé par ce fichier : aucune image source.
 * Chaque image est une pose en JSON (décalages du corps, position des mains, angle du bâton, effets) ;
 * le moteur pose les parties dans l'ordre de profondeur, les ombre en dégradé tramé (lumière du haut-gauche),
 * trace les lignes de séparation entre parties et le contour extérieur.
 * API : HERO.FW, HERO.FH, HERO.BASE, HERO.CX (point d'appui au sol), HERO.PALETTE, HERO.ANIMS, HERO.ORDER,
 *       HERO.render(anim, i) -> { w, h, data } (index de palette, 255 = transparent),
 *       HERO.frameCanvas(anim, i), HERO.drawFrame(ctx, anim, i, x, y, scale), HERO.buildSheet(),
 *       HERO.portrait() / HERO.portraitCanvas() -> portrait 32 x 32 pour la carte du héros,
 *       HERO.actor(anim, { phase }) -> acteur pour la scène de combat (game/battle/battle.js).
 * Fonctionne dans le navigateur (window.HERO) et sous Node (module.exports). */
(function (root) {
  'use strict';
  const FW = 48, FH = 58, BASE = 53, CX = 24, T = 255;

  const PALETTE = [
    '#141026', // 0 contour
    '#163345', '#245a72', '#3a87a0', '#6cc0cf', '#b4ecf0', // 1-5 cheveux
    '#a86a1c', '#dca02c', '#f5c842', '#fde48e',            // 6-9 veste
    '#8a2c2e', '#c84a3e', '#ec7a5e', '#f8b096',            // 10-13 écharpe
    '#141220', '#241f33', '#38304c', '#544a6c',            // 14-17 pantalon
    '#8e7c62', '#c4b494', '#e8dcc0', '#fbf5e6',            // 18-21 bandages
    '#4e2a1c', '#7a4430', '#a5623f', '#c8865c',            // 22-25 peau
    '#8a5a12', '#d8a632', '#fbe07a',                       // 26-28 or
    '#1c1a24', '#34323f', '#5c5a6e', '#8c8aa0',            // 29-32 bâton (bois sombre ferré)
    '#9e1c36', '#e03a4e', '#ff7a6a', '#ffd0b8', '#fff6e8', // 33-37 magie de braise
    '#0b0d18'                                              // 38 ombre au sol
  ];
  // Rampes : [ligne/ombre, base, clair, reflet]
  const TONES = {
    hair: [1, 2, 3, 4], hairHi: [2, 3, 4, 5], hairDk: [1, 2, 3, 4], jacket: [6, 7, 8, 9], sash: [10, 11, 12, 13], pants: [14, 15, 16, 17],
    band: [18, 19, 20, 21], skin: [22, 23, 24, 25], gold: [26, 27, 28, 28], baton: [29, 30, 31, 32], tail: [1, 2, 3, 4]
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // ---- Poses. Pieds en y = BASE, centre en x = CX. Les mains sont relatives au centre des épaules. ----
  // bx, by : pas du corps entier ; bob : haut du corps ; crouch : flexion ; lean : inclinaison du buste (x) ;
  // R / L : mains droite et gauche ; bat : angle du bâton en degrés (0 = vers la droite, -90 = vers le haut) ;
  // batFront : bâton devant le héros (donc caché par son dos) ; batTop : brandi devant la chevelure ; batLen : longueur ; spark : 0-3 ; fx ; flash ; dim ; tail : -1..1.
  const P0 = { bx: 0, by: 0, bob: 0, crouch: 0, lean: 0, R: [6, -1], bat: -22, batFront: false, L: [-8, 10], spark: 1, tail: 0, head: 0 };
  const pose = (o) => Object.assign({}, P0, o);
  const ANIMS = {
    idle: { label: 'Attente', fps: 6, loop: true, frames: [
      pose({}), pose({ tail: 0.5, spark: 2 }), pose({ bob: 1, tail: 1, spark: 1, L: [-8, 11] }), pose({ bob: 1, tail: 0.5, spark: 3, L: [-8, 11] })] },
    attack: { label: 'Attaque : coup de bâton', fps: 12, loop: false, frames: [
      pose({}),
      pose({ crouch: 1, bob: 1, R: [8, -5], bat: -60, lean: 1, L: [-7, 8] }),
      pose({ crouch: 2, bob: 2, R: [7, -11], bat: -105, batTop: true, lean: 1, L: [-6, 6], tail: 1 }),
      pose({ bx: -3, by: -1, R: [1, -16], bat: -140, batTop: true, lean: -1, L: [-8, 4], tail: 1 }),
      pose({ bx: -5, by: -2, crouch: 1, R: [-11, -5], bat: -168, batFront: true, lean: -3, L: [-4, 9], tail: -1, fx: 'impact' }),
      pose({ bx: -5, by: -2, crouch: 2, bob: 1, R: [-9, 2], bat: 160, batFront: true, lean: -3, L: [-3, 10], tail: -1 }),
      pose({ bx: -2, by: -1, crouch: 1, R: [4, 2], bat: 20, lean: -1, L: [-7, 10] }),
      pose({})] },
    magic: { label: 'Magie : éclat de braise', fps: 10, loop: false, frames: [
      pose({ spark: 1 }),
      pose({ bob: 1, L: [-10, 6], spark: 2, tail: 0.5 }),
      pose({ crouch: 1, bob: 1, L: [-12, 1], spark: 3, fx: 'orb1', lean: -1 }),
      pose({ crouch: 1, bob: 1, L: [-13, -3], spark: 3, fx: 'orb2', lean: -1, tail: 1 }),
      pose({ bx: -1, by: -1, L: [-14, -6], spark: 0, fx: 'burst1', lean: -2, tail: 1 }),
      pose({ bx: -1, by: -1, L: [-13, -5], spark: 0, fx: 'burst2', lean: -2 }),
      pose({ L: [-10, 5], spark: 1, fx: 'smoke' }),
      pose({ spark: 1 })] },
    guard: { label: 'Garde', fps: 10, loop: false, frames: [
      pose({}),
      pose({ crouch: 1, R: [8, -1], bat: 185, batLen: 19, batFront: true, L: [-8, 1], spark: 0 }),
      pose({ crouch: 2, bob: 1, R: [9, -2], bat: 180, batLen: 21, batFront: true, L: [-10, -2], spark: 0, guard: true }),
      pose({ crouch: 2, bob: 1, R: [9, -2], bat: 180, batLen: 21, batFront: true, L: [-10, -2], spark: 0, guard: true, fx: 'shield' }),
      pose({ crouch: 1, R: [8, -1], bat: 185, batLen: 19, batFront: true, L: [-8, 1], spark: 0 }),
      pose({})] },
    hurt: { label: 'Blessure', fps: 10, loop: false, frames: [
      pose({}),
      pose({ bx: 2, by: 1, lean: 2, flash: 1, R: [7, 1], bat: -10, L: [-6, 9], spark: 0, head: 1, tail: -1 }),
      pose({ bx: 3, by: 1, crouch: 2, bob: 1, lean: 3, R: [8, 3], bat: 5, L: [-5, 10], spark: 0, head: 1, fx: 'stars' }),
      pose({ bx: 2, by: 1, crouch: 1, lean: 1, R: [7, 1], bat: -10, L: [-7, 10], spark: 0 }),
      pose({ bx: 1, R: [6, -1], bat: -18, spark: 1 }),
      pose({})] },
    ko: { label: 'K.-O.', fps: 7, loop: false, frames: [
      pose({ flash: 1, bx: 2, by: 1, lean: 2, spark: 0, head: 1 }),
      pose({ bx: 2, by: 1, crouch: 3, bob: 2, lean: 1, R: [8, 4], bat: 30, L: [-6, 10], spark: 0, head: 1 }),
      pose({ bx: 2, by: 1, crouch: 6, bob: 3, lean: -1, R: [9, 8], bat: 70, L: [-7, 10], spark: 0, head: 2, kneel: true }),
      pose({ bx: 2, by: 1, crouch: 7, bob: 4, lean: -2, R: [10, 10], dropBat: true, L: [-8, 11], spark: 0, head: 2, kneel: true, dim: 1 }),
      pose({ bx: 2, by: 1, crouch: 7, bob: 5, lean: -3, R: [9, 11], dropBat: true, L: [-8, 12], spark: 0, head: 3, kneel: true, dim: 1, fx: 'motes' }),
      pose({ bx: 2, by: 1, crouch: 7, bob: 5, lean: -3, R: [9, 11], dropBat: true, L: [-8, 12], spark: 0, head: 3, kneel: true, dim: 2 })] },
    victory: { label: 'Victoire', fps: 8, loop: true, frames: [
      pose({ R: [6, -19], bat: -80, batTop: true, L: [-8, 9], spark: 2 }),
      pose({ bob: -1, by: -1, R: [6, -20], bat: -78, batTop: true, L: [-9, 7], spark: 3, tail: 1, fx: 'sparkles' }),
      pose({ R: [6, -19], bat: -82, batTop: true, L: [-8, 9], spark: 2, tail: 0.5 }),
      pose({ bob: 1, R: [6, -18], bat: -80, batTop: true, L: [-8, 10], spark: 1, tail: -0.5 })] }
  };
  const ORDER = ['idle', 'attack', 'magic', 'guard', 'hurt', 'ko', 'victory'];

  const cache = {};
  // ---- Rendu ----
  // Boîte à outils de dessin par parties, pour une image de KW x KH.
  function kit(KW, KH) {
    const N = KW * KH, out = new Uint8Array(N).fill(T), solid = new Uint8Array(N), owner = new Int16Array(N).fill(-1);
    const inB = (x, y) => x >= 0 && y >= 0 && x < KW && y < KH;
    let pid = 0;

    // Une partie : masque plein, ombrage en dégradé tramé (haut-gauche clair), bord bas-droite sombre,
    // ligne de séparation là où elle recouvre une autre partie.
    function part(tone, fill, o) {
      o = o || {};
      const M = new Uint8Array(N);
      fill((x, y) => { x = Math.round(x); y = Math.round(y); if (inB(x, y)) M[y * KW + x] = 1; });
      const has = (x, y) => inB(x, y) && M[y * KW + x];
      let x0 = KW, x1 = 0, y0 = KH, y1 = 0;
      for (let k = 0; k < N; k++) if (M[k]) { const x = k % KW, y = (k / KW) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0), [dk, md, lt, hi] = TONES[tone];
      const id = pid++;
      const over = (xx, yy) => inB(xx, yy) && !M[yy * KW + xx] && solid[yy * KW + xx] && owner[yy * KW + xx] !== id;
      for (let y = 0; y < KH; y++) for (let x = 0; x < KW; x++) {
        if (!has(x, y)) continue;
        const k = y * KW + x, d = BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5;
        const t = (o.flat ? 0.5 : 0.45 * (x - x0) / bw + 0.55 * (y - y0) / bh) + d * 0.18;
        let c = t > 0.66 ? dk : t < 0.28 && !o.noLight ? lt : md;
        if (o.stripes && (y + (o.stripes | 0)) % 3 === 0) c = c === lt ? md : dk; // bandes des bandages
        if (!has(x + 1, y) || !has(x, y + 1)) c = dk;
        if (!o.noLine && (over(x - 1, y) || over(x + 1, y) || over(x, y - 1) || over(x, y + 1))) c = dk;
        if (o.rim && (!has(x - 1, y) || !has(x, y - 1)) && c !== dk) c = lt;
        if (o.hi && t < 0.1) c = hi;
        out[k] = c; solid[k] = 1; owner[k] = id;
      }
      return M;
    }
    function poly(pts) {
      return (put) => {
        const ys = pts.map((p) => p[1]);
        for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) for (let x = 0; x < KW; x++) {
          const px = x + 0.5, py = y + 0.5; let ins = false;
          for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
            const [xa, ya] = pts[a], [xb, yb] = pts[b];
            if ((ya > py) !== (yb > py) && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) ins = !ins;
          }
          if (ins) put(x, y);
        }
      };
    }
    function stroke(pts, r) {
      return (put) => {
        for (let k = 0; k < pts.length - 1; k++) {
          const [xa, ya] = pts[k], [xb, yb] = pts[k + 1], n = Math.max(1, Math.ceil(Math.hypot(xb - xa, yb - ya) * 2));
          for (let s = 0; s <= n; s++) {
            const cx = xa + ((xb - xa) * s) / n, cy = ya + ((yb - ya) * s) / n, rr = typeof r === 'function' ? r((k + s / n) / (pts.length - 1)) : r;
            for (let y = Math.floor(cy - rr - 1); y <= Math.ceil(cy + rr + 1); y++) for (let x = Math.floor(cx - rr - 1); x <= Math.ceil(cx + rr + 1); x++)
              if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rr * rr + 0.25) put(x, y);
          }
        }
      };
    }
    const rect = (xa, ya, xb, yb) => (put) => { for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) put(x, y); };
    const disc = (cx, cy, r) => (put) => { for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) put(x, y); };
    const px1 = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (inB(x, y)) out[y * KW + x] = c; };

    return { N, out, solid, inB, part, poly, stroke, rect, disc, px1 };
  }

  function render(anim, i) {
    const f = ANIMS[anim].frames[i];
    const K = kit(FW, FH), { N, out, solid, inB, part, poly, stroke, rect, disc, px1 } = K;

    // Repères du corps pour cette pose.
    const ox = CX + f.bx, gy = BASE + f.by;                // pieds
    const hipY = gy - 11 + f.crouch;                        // haut du pantalon
    const top = hipY - 12 + f.bob;                          // épaules
    const sx = ox + f.lean;                                 // centre des épaules
    const headX = sx - 2 + (f.head || 0) * 0.5, headY = top - 7 + (f.head || 0) * 0.5;
    const shR = [sx + 6, top + 2], shL = [sx - 6, top + 2];
    const hR = [sx + f.R[0], top + 2 + f.R[1]], hL = [sx + f.L[0], top + 2 + f.L[1]];
    const elbow = (s, h, side) => {
      const dx = h[0] - s[0], dy = h[1] - s[1], d = Math.hypot(dx, dy) || 1, L = 5.5;
      const bend = d < 2 * L ? Math.sqrt(L * L - (d / 2) ** 2) : 0;
      return [s[0] + dx / 2 - (dy / d) * bend * side, s[1] + dy / 2 + (dx / d) * bend * side];
    };
    const eR = elbow(shR, hR, -1), eL = elbow(shL, hL, 1);
    const a = (f.bat * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    const bl = f.batLen || 14, bat = [[hR[0] - ca * 3, hR[1] - sa * 3], [hR[0] + ca * bl, hR[1] + sa * bl]];

    // Ombre au sol.
    for (let y = gy - 2; y <= gy + 2; y++) for (let x = 0; x < FW; x++) {
      if (!inB(x, y)) continue;
      const e = ((x + 0.5 - ox) / 11) ** 2 + ((y + 0.5 - (gy + 0.5)) / 2.6) ** 2;
      if (e <= 1) out[y * FW + x] = 38;
    }
    // Bâton tombé au sol (K.-O.).
    if (f.dropBat) part('baton', stroke([[ox + 6, gy + 1], [ox + 19, gy - 2]], 0.9), { noLight: true });

    const drawBaton = () => {
      part('baton', stroke(bat, 1.0));
      const tip = bat[1];
      part('gold', stroke([[tip[0] - ca * 2, tip[1] - sa * 2], [tip[0], tip[1]]], 1.1), { noLine: true }); // ferrure
      px1(hR[0] + ca * 3, hR[1] + sa * 3, 27);                                                              // bague de prise
    };
    // 1. Ce qui est devant le héros (donc derrière lui pour nous) : bâton en frappe ou en garde, bras gauche.
    if (f.batFront && !f.dropBat) drawBaton();
    part('jacket', stroke([shL, eL], 1.8));
    part('band', stroke([eL, hL], 1.2), { stripes: 1 });
    part('skin', disc(hL[0], hL[1], 1.6));

    // 2. Queue : sort du bas du dos, s'enroule au sol à gauche, touffe claire au bout.
    const tw = f.tail || 0;
    part('tail', stroke([[ox - 4, hipY + 1], [ox - 8, hipY + 4], [ox - 12 - tw, gy - 4], [ox - 13 - tw, gy - 1], [ox - 10 - tw, gy], [ox - 7, gy - 2 - tw]], (u) => 1.9 - u * 0.6));
    part('hairHi', disc(ox - 7, gy - 2 - tw, 1.3), { noLine: true });

    // 3. Jambes : tibias et pieds bandés ; à genoux, les tibias se couchent au sol.
    if (f.kneel) {
      part('band', rect(ox - 7, gy - 2, ox - 1, gy), { stripes: 2 }); part('band', rect(ox + 2, gy - 2, ox + 8, gy), { stripes: 2 });
    } else {
      const leg = 9 - f.crouch, sp = f.crouch > 1 ? 1 : 0;
      part('band', rect(ox - 5 - sp, gy - leg, ox - 3 - sp, gy - 1), { stripes: 1 });
      part('band', rect(ox + 3 + sp, gy - leg, ox + 5 + sp, gy - 1), { stripes: 1 });
      part('band', rect(ox - 6 - sp, gy - 1, ox - 2 - sp, gy), { noLight: true });
      part('band', rect(ox + 3 + sp, gy - 1, ox + 7 + sp, gy), { noLight: true });
    }
    // 4. Pantalon bouffant, deux jambes séparées par un pli.
    const pb = f.kneel ? gy - 2 : gy - 8 + Math.floor(f.crouch / 2);
    part('pants', poly([[ox - 8, hipY], [ox - 1, hipY], [ox - 1, pb - 1], [ox - 3, pb + 1], [ox - 8, pb + 1], [ox - 9, pb - 3]]));
    part('pants', poly([[ox, hipY], [ox + 8, hipY], [ox + 9, pb - 3], [ox + 8, pb + 1], [ox + 2, pb + 1], [ox + 1, pb - 1]]));

    // 5. Veste : dos, couture centrale, pans fendus ; écharpe nouée sur la hanche droite, deux pans.
    part('jacket', poly([[sx - 6, top], [sx + 6, top], [sx + 8, top + 4], [ox + 8, hipY + 2], [ox + 1, hipY + 3], [ox, hipY + 1], [ox - 1, hipY + 3], [ox - 8, hipY + 2], [sx - 8, top + 4]]), { hi: true });
    for (let y = top + 3; y <= hipY; y++) { const x = Math.round(sx + (ox - sx) * (y - top) / Math.max(1, hipY - top)); if (inB(x, y) && solid[y * FW + x]) px1(x, y, 6); }
    part('sash', rect(ox - 8, hipY - 2, ox + 8, hipY), { hi: true });
    part('sash', poly([[ox + 4, hipY - 3], [ox + 8, hipY - 3], [ox + 8, hipY + 1], [ox + 4, hipY + 1]]));
    part('sash', poly([[ox + 5, hipY + 1], [ox + 7, hipY + 1], [ox + 9, hipY + 6], [ox + 7, hipY + 6]]));
    part('sash', poly([[ox + 7, hipY + 1], [ox + 9, hipY + 1], [ox + 11, hipY + 4], [ox + 10, hipY + 5]]));
    part('skin', rect(Math.round(headX + 1), top - 2, Math.round(headX + 4), top + 1), { noLight: true }); // nuque

    // 6. Bras droit (côté spectateur) et bâton posé derrière l'épaule.
    part('jacket', stroke([shR, eR], 1.8));
    part('band', stroke([eR, hR], 1.2), { stripes: 2 });
    if (!f.batFront && !f.batTop && !f.dropBat) drawBaton();
    part('skin', disc(hR[0], hR[1], 1.7));
    if (f.guard) part('skin', disc(hL[0], hL[1], 1.6)); // en garde, la main gauche tient l'autre bout

    // 7. Chevelure : masse arrière puis mèches en pointes (chacune séparée par une ligne), mèche-lame à droite.
    const H = (dx, dy) => [headX + dx, headY + dy];
    part('hairDk', poly([H(-8, 7), H(-9, 0), H(-6, -6), H(0, -8), H(7, -7), H(10, -1), H(9, 6), H(4, 9), H(-3, 9)]));
    [
      [H(-7, 4), H(-14, 3), H(-8, 0)], [H(-8, 0), H(-14, -5), H(-5, -4)], [H(-6, -4), H(-8, -11), H(-1, -6)],
      [H(-2, -6), H(1, -12), H(4, -6)], [H(3, -6), H(9, -11), H(8, -3)], [H(7, -2), H(16, -1), H(12, 2), H(8, 3)],
      [H(7, 3), H(12, 6), H(6, 7)], [H(-6, 6), H(-9, 10), H(-2, 8)], [H(0, 7), H(1, 11), H(4, 7)]
    ].forEach((pts, n) => part(n === 5 ? 'hairHi' : 'hair', poly(pts), { hi: n < 5, rim: true }));
    // Mèches intérieures : quelques pixels clairs qui donnent du relief à la masse.
    [H(-4, 0), H(-3, -1), H(2, -1), H(3, -2), H(-1, 4)].forEach(([x, y]) => px1(x, y, 4));
    // Oreille droite et son anneau d'or.
    part('skin', rect(Math.round(headX + 8), Math.round(headY + 3), Math.round(headX + 9), Math.round(headY + 5)), { noLight: true });
    px1(headX + 9, headY + 6, 28);
    // Chignon relevé et anneau d'or.
    part('hair', poly([H(-1, -8), H(0, -13), H(4, -15), H(8, -14), H(5, -11), H(3, -8)]), { hi: true });
    part('gold', rect(Math.round(headX - 1), Math.round(headY - 9), Math.round(headX + 3), Math.round(headY - 8)), { noLine: true });
    // Bâton brandi au-dessus de la tête : il passe devant la chevelure.
    if (f.batTop && !f.dropBat) { drawBaton(); part('skin', disc(hR[0], hR[1], 1.7)); }

    // Teinte d'ensemble (éclair de blessure, assombrissement du K.-O.).
    const ramps = Object.values(TONES);
    for (let k = 0; k < N; k++) {
      if (!solid[k]) continue;
      let c = out[k];
      if (f.flash) c = [37, 36, 37, 13][c % 4];
      if (f.dim) { const r = ramps.find((q) => q.includes(c)); if (r) c = r[Math.max(0, r.indexOf(c) - f.dim)]; }
      out[k] = c;
    }
    // Contour extérieur.
    const fin = out.slice();
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const k = y * FW + x; if (solid[k]) continue;
      const n = (xx, yy) => inB(xx, yy) && solid[yy * FW + xx];
      if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) fin[k] = 0;
    }
    const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (inB(x, y)) fin[y * FW + x] = c; };
    // Étincelles autour de la main gauche.
    const SP = [[-2, -3], [2, -2], [-3, 2], [1, 3], [-4, -1], [3, 0]];
    for (let k = 0; k < f.spark * 2; k++) { const [dx, dy] = SP[(k + i) % SP.length]; put(hL[0] + dx, hL[1] + dy, k % 2 ? 35 : 34); if (k < 2) put(hL[0] + dx * 1.6, hL[1] + dy * 1.6, 33); }
    // Effets.
    const ring = (cx, cy, r, c) => { for (let t = 0; t < 28; t++) { const q = (t / 28) * Math.PI * 2; put(cx + Math.cos(q) * r, cy + Math.sin(q) * r * 0.8, c); } };
    const orb = (cx, cy, r) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y) / r; if (d <= 1) put(cx + x, cy + y, d < 0.35 ? 37 : d < 0.65 ? 36 : d < 0.85 ? 35 : 34); } };
    const star = (x, y, c0, c1) => { put(x, y, c0); put(x - 1, y, c1); put(x + 1, y, c1); put(x, y - 1, c1); put(x, y + 1, c1); };
    const fx = f.fx;
    if (fx === 'orb1') orb(hL[0] - 2, hL[1] - 2, 2);
    if (fx === 'orb2') { orb(hL[0] - 3, hL[1] - 3, 3); ring(hL[0] - 3, hL[1] - 3, 5, 34); }
    if (fx === 'burst1' || fx === 'burst2') {
      const cx = hL[0] - 5, cy = hL[1] - 5, R = fx === 'burst1' ? 4 : 8;
      orb(cx, cy, fx === 'burst1' ? 4 : 2);
      for (let t = 0; t < 10; t++) { const q = (t / 10) * Math.PI * 2 + (fx === 'burst2' ? 0.3 : 0); put(cx + Math.cos(q) * R, cy + Math.sin(q) * R * 0.8, t % 2 ? 36 : 35); put(cx + Math.cos(q) * (R + 1.5), cy + Math.sin(q) * (R + 1.5) * 0.8, 33); }
    }
    if (fx === 'smoke') [[-4, -6], [-6, -8], [-3, -9], [-7, -5]].forEach(([dx, dy], n) => put(hL[0] + dx, hL[1] + dy, n % 2 ? 31 : 32));
    if (fx === 'impact') { const [tx, ty] = bat[1]; [[0, -3], [0, 3], [-3, 0], [3, 0], [-2, -2], [2, 2], [2, -2], [-2, 2]].forEach(([dx, dy], n) => put(tx + dx, ty + dy, n < 4 ? 37 : 36)); }
    if (fx === 'shield') ring(sx - 2, top + 4, 11, 4);
    if (fx === 'stars') [[headX - 6, headY - 10], [headX + 8, headY - 9], [headX + 1, headY - 13]].forEach(([x, y]) => star(x, y, 28, 27));
    if (fx === 'motes') [[-6, -14], [4, -18], [9, -12], [-2, -22], [12, -20]].forEach(([dx, dy], n) => put(ox + dx, gy + dy, n % 2 ? 4 : 35));
    if (fx === 'sparkles') [[hR[0] + 2, hR[1] - 16], [hR[0] - 5, hR[1] - 12], [hR[0] + 6, hR[1] - 8]].forEach(([x, y]) => star(x, y, 37, 35));
    return { w: FW, h: FH, data: fin };
  }

  // Portrait 32 x 32 pour la carte du héros : buste de 3/4, tourné vers la gauche (vers les ennemis).
  function portrait() {
    const W = 32, Hh = 32, K = kit(W, Hh), { N, out, solid, inB, part, poly, rect, disc, px1 } = K;
    // Épaules : veste jaune, col bandé.
    part('jacket', poly([[2, 32], [4, 26], [10, 23], [22, 23], [28, 27], [30, 32]]), { hi: true });
    part('band', poly([[11, 23], [21, 23], [19, 28], [13, 28]]), { stripes: 1 });
    part('gold', rect(13, 26, 18, 26), { noLine: true });
    // Cou et visage (peau mate), menton vers la gauche.
    part('skin', rect(14, 19, 19, 24), { noLight: true });
    part('skin', poly([[8, 11], [21, 9], [24, 14], [23, 20], [18, 23], [12, 22], [8, 18], [7, 14]]));
    // Oreille droite et anneau d'or.
    part('skin', disc(24, 15, 2), { noLight: true }); px1(25, 18, 28);
    // Yeux rouges cernés de blanc, sourcils froncés, bouche boudeuse.
    const eye = (x, y) => { px1(x, y, 37); px1(x + 1, y, 37); px1(x + 2, y, 21); px1(x, y + 1, 21); px1(x + 1, y + 1, 34); px1(x + 2, y + 1, 35); px1(x, y - 1, 0); px1(x + 1, y - 1, 0); px1(x + 2, y - 1, 0); };
    eye(9, 15); eye(15, 15);
    px1(8, 13, 0); px1(9, 13, 0); px1(10, 14, 0); px1(17, 14, 0); px1(16, 13, 0); px1(18, 13, 0);
    px1(11, 20, 22); px1(12, 20, 22); px1(13, 19, 23);
    // Chevelure en pointes qui couvre le front, chignon et mèche-lame vers la droite.
    part('hairDk', poly([[5, 13], [6, 6], [12, 2], [22, 2], [27, 7], [27, 14], [24, 12], [20, 9], [14, 10], [9, 11]]));
    [[[5, 12], [0, 14], [6, 9]], [[6, 8], [1, 5], [9, 5]], [[10, 4], [9, -1], [15, 3]], [[16, 3], [21, -1], [21, 4]],
     [[22, 5], [31, 6], [27, 10]], [[25, 10], [31, 15], [26, 15]], [[8, 11], [9, 15], [12, 11]], [[13, 10], [15, 14], [17, 10]]]
      .forEach((pts, n) => part(n === 4 ? 'hairHi' : 'hair', poly(pts), { hi: n < 4, rim: true }));
    part('gold', rect(15, 1, 18, 1), { noLine: true });
    // Contour extérieur.
    const fin = out.slice();
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x; if (solid[k]) continue;
      if ((inB(x - 1, y) && solid[k - 1]) || (inB(x + 1, y) && solid[k + 1]) || (inB(x, y - 1) && solid[k - W]) || (inB(x, y + 1) && solid[k + W])) fin[k] = 0;
    }
    void N;
    return { w: W, h: Hh, data: fin };
  }
  function portraitCanvas(variant) {
    const key = 'portrait' + (variant || 'aren'); if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = 32; c.height = 32;
    c.getContext('2d').putImageData(toImageData(portrait(), variant), 0, 0);
    return (cache[key] = c);
  }

  // Variantes de palette : même corps, autres couleurs (cheveux 1-5, veste 6-9, écharpe 10-13, magie 33-37).
  const VARIANTS = {
    aren: {},
    lyse: { 1: '#2e2450', 2: '#5a4a8e', 3: '#8f7fc4', 4: '#c6b8ea', 5: '#f2ecff', 6: '#1d5a5a', 7: '#2a8a86', 8: '#46b8a8', 9: '#9ae6d2',
      10: '#4a2a6a', 11: '#7a3e9a', 12: '#a866c0', 13: '#d8a0e0', 33: '#1c3a8a', 34: '#2f6ae0', 35: '#5aa8f8', 36: '#b0e0ff', 37: '#f0faff' },
    kip: { 1: '#4a1a10', 2: '#8a341a', 3: '#c85a28', 4: '#ec903a', 5: '#ffd08a', 6: '#2e5a24', 7: '#4a8a34', 8: '#6cb848', 9: '#b4e48a',
      10: '#1f2f7a', 11: '#2f4fb0', 12: '#4f7ae0', 13: '#9ab8f8', 33: '#1e6a4a', 34: '#3aa86a', 35: '#7ad89a', 36: '#c8f4d8', 37: '#f4fff8' }
  };
  const hex3 = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const RGB = {};
  function paletteOf(variant) {
    const v = variant || 'aren';
    return RGB[v] || (RGB[v] = PALETTE.map((h, k) => hex3((VARIANTS[v] || {})[k] || h)));
  }
  function toImageData(fr, variant) {
    const rgb = paletteOf(variant), id = new ImageData(fr.w, fr.h);
    for (let k = 0; k < fr.data.length; k++) { const c = fr.data[k]; if (c === T) continue; const p = rgb[c]; id.data.set([p[0], p[1], p[2], 255], k * 4); }
    return id;
  }
  function frameCanvas(anim, i, variant) {
    const key = anim + i + (variant || 'aren'); if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = FW; c.height = FH;
    c.getContext('2d').putImageData(toImageData(render(anim, i), variant), 0, 0);
    return (cache[key] = c);
  }
  function drawFrame(ctx, anim, i, x, y, scale, variant) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frameCanvas(anim, i, variant), x, y, FW * (scale || 1), FH * (scale || 1));
  }
  const COLS = Math.max(...ORDER.map((n) => ANIMS[n].frames.length));
  function buildSheet(variant) {
    const c = document.createElement('canvas'); c.width = FW * COLS; c.height = FH * ORDER.length;
    const g = c.getContext('2d');
    ORDER.forEach((n, r) => ANIMS[n].frames.forEach((_, i) => g.drawImage(frameCanvas(n, i, variant), i * FW, r * FH)));
    return c;
  }
  // Acteur pour la scène de combat : pied au point d'appui de la case.
  function actor(anim, opts) {
    anim = anim || 'idle';
    const A = ANIMS[anim], phase = (opts && opts.phase) || 0, variant = opts && opts.variant;
    return { draw(ctx, x, y, t) {
      const k = Math.floor((t + phase) * A.fps), n = A.frames.length;
      drawFrame(ctx, anim, A.loop ? k % n : Math.min(k, n - 1), x - CX, y - BASE, 1, variant);
    } };
  }

  const HERO = { FW, FH, BASE, CX, COLS, TRANSPARENT: T, PALETTE, VARIANTS, paletteOf, TONES, ANIMS, ORDER, render, portrait, portraitCanvas, toImageData, frameCanvas, drawFrame, buildSheet, actor };
  if (typeof module !== 'undefined' && module.exports) module.exports = HERO; else root.HERO = HERO;
})(typeof window !== 'undefined' ? window : globalThis);
