/* Scène de combat isométrique d'EmberBorn, style 16 bits, sans personnage.
 * Tout est dessiné par ce fichier : sol, zones, emplacements, axe d'attaque, panneaux, police.
 * Résolution logique 480 x 270, agrandie en entier par le CSS (image-rendering: pixelated).
 *
 * Repère : c (colonne) suit l'axe d'attaque, du haut-gauche (ennemis, c = 0) vers le bas-droite
 * (héros, c = COLS) ; r (rangée) va du haut-droite vers le bas-gauche. Une case fait 32 x 16 px (pente 2:1, 26,57°).
 *
 * API : const scene = BATTLE.createScene(canvas, options)
 *   scene.slots                      -> [{ id, side, c, r, size, x, y }] (x, y = point d'appui au sol, au centre de la case)
 *   scene.place(id, actor)           -> pose un acteur { draw(ctx, x, y, t) } sur l'emplacement
 *   scene.clear(id)                  -> retire l'acteur
 *   scene.setEnemies(list) / scene.setParty(list) -> données des panneaux
 *   scene.set({ grid, markers, axis, embers })     -> affichages
 *   scene.tileToScreen(c, r), scene.screenToTile(x, y)
 *   BATTLE.slimeActor(SLIME, anim) -> acteur prêt pour le slime de game/slime/slime.js
 * Fonctionne dans le navigateur (window.BATTLE) et sous Node (module.exports, sans le rendu). */
(function (root) {
  'use strict';
  const W = 480, H = 270, TW = 32, TH = 16, COLS = 10, ROWS = 8, SPLIT = 5, SLAB = 6;
  const OX = 224, OY = 30; // sommet haut du losange (c = 0, r = 0)

  const C = {
    night0: '#070811', night1: '#0b0d18', night2: '#12152a', night3: '#161a2a',
    floorA: '#1e2236', floorB: '#222740', line: '#2e3552',
    red0: '#2a1420', red1: '#3d1824', red2: '#5c1622', red3: '#93302a', redLine: '#6a2a32',
    blu0: '#142040', blu1: '#182a52', blu2: '#1f3190', blu3: '#2443b8', bluLine: '#2a4278',
    ember: '#de7a36', emberHi: '#f5c95d', emberLo: '#93302a',
    faceL: '#161a2a', faceR: '#0e1030', rim: '#3a3e58',
    ink: '#e6ecff', mute: '#a9aabd', dim: '#575b77', frame: '#3f4868',
    hp: '#4cc36a', hpLo: '#e0a33a', hpCrit: '#d9453a', hpBack: '#0e1a16', mp: '#4ea9f8', mpBack: '#0e1430'
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // Emplacements : ennemis groupés près du coin haut-gauche (le plus gros en retrait),
  // héros étagés en diagonale du premier plan (bas-gauche) vers le fond (haut-droite).
  const SLOTS = [
    { id: 'E1', side: 'enemy', c: 1, r: 3, size: 'L' },
    { id: 'E2', side: 'enemy', c: 3, r: 2, size: 'M' },
    { id: 'E3', side: 'enemy', c: 3, r: 5, size: 'M' },
    { id: 'E4', side: 'enemy', c: 1, r: 6, size: 'M' },
    { id: 'H1', side: 'hero', c: 7, r: 7, size: 'S' },
    { id: 'H2', side: 'hero', c: 6, r: 5, size: 'M' },
    { id: 'H3', side: 'hero', c: 7, r: 3, size: 'M' },
    { id: 'H4', side: 'hero', c: 6, r: 1, size: 'M' }
  ];

  const ENEMIES = [
    { slot: 'E1', name: 'GOLEM DE BRAISE', hp: 1 },
    { slot: 'E2', name: 'SLIME BLEU', hp: 1 },
    { slot: 'E3', name: 'SLIME BLEU', hp: 0.6 },
    { slot: 'E4', name: 'CHAUVE-SOURIS', hp: 1 }
  ];
  const PARTY = [
    { slot: 'H4', name: 'AREN', hp: 132, hpMax: 150, mp: 24, mpMax: 40 },
    { slot: 'H3', name: 'LYSE', hp: 88, hpMax: 96, mp: 61, mpMax: 70 },
    { slot: 'H2', name: 'BORO', hp: 41, hpMax: 180, mp: 8, mpMax: 20 },
    { slot: 'H1', name: 'KIP', hp: 12, hpMax: 64, mp: 0, mpMax: 0 }
  ];

  // ---- Police bitmap 5 x 7, dessinée en code. ----
  const G = {
    A: '.###.#...##...#######...##...##...#', B: '####.#...##...#####.#...##...#####.', C: '.###.#...##....#....#....#...#.###.',
    D: '####.#...##...##...##...##...#####.', E: '######....#....####.#....#....#####', F: '######....#....####.#....#....#....',
    G: '.###.#...##....#.####...##...#.####', H: '#...##...##...#######...##...##...#', I: '.###...#....#....#....#....#...###.',
    J: '..###...#....#....#.#..#.#..#..##..', K: '#...##..#.#.#..##...#.#..#..#.#...#', L: '#....#....#....#....#....#....#####',
    M: '#...###.###.#.##.#.##...##...##...#', N: '#...###..##.#.##..###...##...##...#', O: '.###.#...##...##...##...##...#.###.',
    P: '####.#...##...#####.#....#....#....', Q: '.###.#...##...##...##.#.##..#..##.#', R: '####.#...##...#####.#.#..#..#.#...#',
    S: '.#####....#.....###.....#....#####.', T: '#####..#....#....#....#....#....#..', U: '#...##...##...##...##...##...#.###.',
    V: '#...##...##...##...##...#.#.#...#..', W: '#...##...##...##.#.##.#.##.#.#.#.#.', X: '#...##...#.#.#...#...#.#.#...##...#',
    Y: '#...##...#.#.#...#....#....#....#..', Z: '#####....#...#...#...#...#....#####',
    0: '.###.#...##..###.#.###..##...#.###.', 1: '..#...##....#....#....#....#...###.', 2: '.###.#...#....#...#...#...#...#####',
    3: '####.....#....#.###.....#....#####.', 4: '...#...##..#.#.#..#.#####...#....#.', 5: '######....####.....#....##...#.###.',
    6: '.###.#....#....####.#...##...#.###.', 7: '#####....#...#...#...#....#....#...', 8: '.###.#...##...#.###.#...##...#.###.',
    9: '.###.#...##...#.####....#....#.###.', '/': '....#...#....#...#...#....#...#....', ':': '.......#....#.........#....#.......',
    '.': '..........................##...##..', '-': '................###................', "'": '..#....#...#.......................',
    '\u00c9': '...#.######....####.#....#....#####', '\u00c8': '.#...######....####.#....#....#####', ' ': '.'.repeat(35)
  };
  const GLYPH = {};
  for (const k in G) GLYPH[k] = G[k].padEnd(35, '.');
  function textWidth(s) { return s.length * 6 - 1; }
  function drawText(ctx, s, x, y, color, shadow) {
    if (shadow) drawText(ctx, s, x + 1, y + 1, shadow);
    ctx.fillStyle = color;
    for (let n = 0; n < s.length; n++) {
      const g = GLYPH[s[n].toUpperCase()] || GLYPH[' '];
      for (let k = 0; k < 35; k++) if (g[k] === '#') ctx.fillRect(x + n * 6 + (k % 5), y + ((k / 5) | 0), 1, 1);
    }
  }

  // ---- Géométrie isométrique. ----
  function tileToScreen(c, r) { return { x: OX + (c - r) * (TW / 2), y: OY + (c + r) * (TH / 2) }; }
  function screenToTile(x, y) {
    const dx = x - OX, dy = y - OY;
    return { c: (dx / (TW / 2) + dy / (TH / 2)) / 2, r: (dy / (TH / 2) - dx / (TW / 2)) / 2 };
  }
  // Point d'appui d'un emplacement : centre de la case.
  function slotAnchor(s) { const p = tileToScreen(s.c + 0.5, s.r + 0.5); return { x: Math.round(p.x), y: Math.round(p.y) }; }

  // ---- Couche fixe : fond, sol, zones, ligne de partage, tranche du plateau. ----
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function buildFloor(doc, showGrid) {
    const cv = doc.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), id = g.createImageData(W, H), d = id.data;
    const P = {}; for (const k in C) P[k] = hex(C[k]);
    const cell = (x, y) => {
      const t = screenToTile(x + 0.5, y + 0.5);
      return (t.c < 0 || t.r < 0 || t.c >= COLS || t.r >= ROWS) ? null : { i: Math.floor(t.c), j: Math.floor(t.r), c: t.c, r: t.r };
    };
    const bottomX = OX + (COLS - ROWS) * (TW / 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const b = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      let col;
      const k = cell(x, y);
      if (k) {
        const up = cell(x, y - 1), enemy = k.i < SPLIT;
        const edge = !up || up.i !== k.i || up.j !== k.j;
        const split = !!up && (up.i < SPLIT) !== enemy;
        // Intensité de la teinte : forte au fond de chaque camp, faible près de la ligne de partage.
        const depth = enemy ? 1 - k.c / SPLIT : (k.c - SPLIT) / (COLS - SPLIT);
        const lvl = Math.min(2, Math.floor(depth * 2.2 + b));
        const chk = (k.i + k.j) & 1;
        if (enemy) col = [[P.red0, P.red1], [P.red1, P.red2], [P.red2, P.red2]][lvl][chk];
        else col = [[P.blu0, P.blu1], [P.blu1, P.blu1], [P.blu1, P.blu2]][lvl][chk];
        if (edge && showGrid) col = enemy ? P.redLine : P.bluLine;
        if (split && up) col = P.ember;
        if (!up) col = enemy ? P.red3 : P.blu3; // arête haute du plateau
      } else {
        // Tranche du plateau sous les deux arêtes basses.
        let face = 0;
        for (let s = 1; s <= SLAB; s++) if (cell(x, y - s)) { face = s; break; }
        if (face) {
          const left = x < bottomX;
          col = face === 1 ? P.rim : (left ? P.faceL : P.faceR);
          if (face > 1 && face >= SLAB - 1 && b > 0.5) col = P.night1;
          const t = screenToTile(x + 0.5, y + 0.5 - face);
          if (face > 1 && Math.abs(t.c - SPLIT) < 0.06) col = P.emberLo;
        } else {
          // Fond nocturne : dégradé tramé vers le bas.
          const v = y / H + (b - 0.5) * 0.12;
          col = v < 0.35 ? P.night1 : v < 0.75 ? P.night2 : P.night3;
          const vx = Math.abs(x - W / 2) / (W / 2) + (b - 0.5) * 0.1;
          if (vx > 0.86) col = P.night0;
        }
      }
      const o = (y * W + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    return cv;
  }

  // ---- Primitives pixel. ----
  function px(ctx, x, y, color) { ctx.fillStyle = color; ctx.fillRect(x | 0, y | 0, 1, 1); }
  function line(ctx, x0, y0, x1, y1, color) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0; ctx.fillStyle = color;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) { ctx.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  // Losange isométrique net (pente 2:1) centré en (cx, cy), demi-largeur hw (multiple de 2).
  function diamond(ctx, cx, cy, hw, color) {
    ctx.fillStyle = color;
    for (let k = 0; k < hw; k++) {
      const yo = k >> 1;
      ctx.fillRect(cx - hw + k, cy - 1 - yo, 1, 1); ctx.fillRect(cx + hw - 1 - k, cy - 1 - yo, 1, 1);
      ctx.fillRect(cx - hw + k, cy + yo, 1, 1); ctx.fillRect(cx + hw - 1 - k, cy + yo, 1, 1);
    }
  }
  // Coins de visée isométriques (marqueur discret).
  function corners(ctx, cx, cy, hw, color) {
    ctx.fillStyle = color; const hh = hw / 2;
    const seg = (x, y, sx, sy) => { for (let k = 0; k < 6; k++) ctx.fillRect(x + sx * k, y + sy * (k >> 1), 1, 1); };
    seg(cx - hw, cy, 1, -1); seg(cx - hw, cy, 1, 1);
    seg(cx + hw - 1, cy, -1, -1); seg(cx + hw - 1, cy, -1, 1);
    seg(cx - 1, cy - hh, -1, 1); seg(cx, cy - hh, 1, 1);
    seg(cx - 1, cy + hh, -1, -1); seg(cx, cy + hh, 1, -1);
  }
  function shadow(ctx, cx, cy, rw, color) {
    ctx.fillStyle = color; const rh = rw / 2;
    for (let y = -rh; y <= rh; y++) { const w = Math.round(rw * Math.sqrt(1 - (y * y) / (rh * rh + 0.01))); if (w > 0) ctx.fillRect(cx - w, cy + y, w * 2, 1); }
  }

  // Flèche peinte au sol le long de l'axe c, de c0 vers c1, centrée sur la rangée r ; alpha tramé (0 à 1).
  function floorArrow(ctx, c0, c1, r, color, edge, alpha) {
    const dir = Math.sign(c1 - c0), L = Math.abs(c1 - c0), HEAD = 0.55;
    const inside = (x, y) => {
      const t = screenToTile(x + 0.5, y + 0.5), u = (t.c - c0) * dir, v = Math.abs(t.r - r);
      if (u < 0 || u > L) return false;
      return u < L - HEAD ? v < 0.17 : v < 0.42 * (L - u) / HEAD;
    };
    const pts = [tileToScreen(c0, r - 0.4), tileToScreen(c0, r + 0.4), tileToScreen(c1, r - 0.4), tileToScreen(c1, r + 0.4)];
    const x0 = Math.floor(Math.min(...pts.map((q) => q.x))), x1 = Math.ceil(Math.max(...pts.map((q) => q.x)));
    const y0 = Math.floor(Math.min(...pts.map((q) => q.y))), y1 = Math.ceil(Math.max(...pts.map((q) => q.y)));
    for (let y = y0; y <= y1 + 1; y++) for (let x = x0; x <= x1; x++) {
      if (BAYER[(y & 3) * 4 + (x & 3)] / 16 >= alpha) continue;
      if (inside(x, y)) px(ctx, x, y, inside(x, y - 1) ? color : edge);
      else if (inside(x, y - 1)) px(ctx, x, y, C.night0);
    }
  }

  // ---- Panneaux d'interface. ----
  function panel(ctx, x, y, w, h, title, accent) {
    ctx.fillStyle = C.night0; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = C.frame; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = C.night2; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = C.night3; ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillStyle = accent; // encoches aux quatre coins
    [[x, y], [x + w - 2, y], [x, y + h - 2], [x + w - 2, y + h - 2]].forEach(([a, b]) => ctx.fillRect(a, b, 2, 2));
    const tw = textWidth(title) + 8;
    ctx.fillStyle = C.night0; ctx.fillRect(x + 6, y - 7, tw + 2, 12);
    ctx.fillStyle = accent; ctx.fillRect(x + 7, y - 6, tw, 10);
    drawText(ctx, title, x + 11, y - 5, C.night0);
  }
  function bar(ctx, x, y, w, h, v, fg, bg) {
    ctx.fillStyle = C.night0; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
    const f = Math.max(0, Math.min(w, Math.round(w * v)));
    ctx.fillStyle = fg; ctx.fillRect(x, y, f, h);
    if (f > 1) { ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x, y, f, 1); }
  }
  function hpColor(v) { return v <= 0.25 ? C.hpCrit : v <= 0.5 ? C.hpLo : C.hp; }

  // ---- Scène. ----
  function createScene(canvas, options) {
    const o = Object.assign({ grid: true, markers: true, axis: true, embers: true }, options || {});
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const doc = canvas.ownerDocument || document;
    const slots = SLOTS.map((s) => Object.assign({}, s, slotAnchor(s)));
    const byId = {}; slots.forEach((s) => (byId[s.id] = s));
    const actors = {};
    let enemies = ENEMIES.map((e) => Object.assign({}, e)), party = PARTY.map((p) => Object.assign({}, p));
    let floor = { grid: null, plain: null }, hover = null, raf = 0, t0 = 0;
    const embers = Array.from({ length: 26 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % H, s: 6 + (i % 5) * 3, ph: i * 1.7 }));
    const listeners = [];

    function floorLayer() {
      const k = o.grid ? 'grid' : 'plain';
      return floor[k] || (floor[k] = buildFloor(doc, o.grid));
    }

    function drawEmbers(t) {
      for (const e of embers) {
        const y = ((e.y - t * e.s) % H + H) % H, x = e.x + Math.round(Math.sin(t * 0.8 + e.ph) * 3);
        const inGrid = screenToTile(x, y); if (inGrid.c >= -0.2 && inGrid.r >= -0.2 && inGrid.c <= COLS + 0.2 && inGrid.r <= ROWS + 0.6) continue;
        const life = (Math.sin(t * 2 + e.ph) + 1) / 2;
        px(ctx, x, y, life > 0.6 ? C.emberHi : life > 0.25 ? C.ember : C.emberLo);
      }
    }

    function drawAxis(t) {
      const k = (t * 0.45) % 1, a = Math.min(1, Math.sin(k * Math.PI) * 1.6) * 0.85, mid = ROWS / 2, d = k * 0.8;
      floorArrow(ctx, 1.6 + d, 4.0 + d, mid, C.ember, C.emberHi, a);
      floorArrow(ctx, COLS - 1.6 - d, COLS - 4.0 - d, mid, C.mp, '#8fdcfd', a);
    }

    function drawMarkers(t) {
      const pulse = (Math.sin(t * 3) + 1) / 2;
      for (const s of slots) {
        const occupied = !!actors[s.id];
        const enemy = s.side === 'enemy', hw = s.size === 'L' ? 18 : s.size === 'S' ? 12 : 14;
        const isHover = hover && hover.id === s.id;
        if (!occupied) shadow(ctx, s.x, s.y, hw - 8, enemy ? C.red0 : C.blu0);
        if (!o.markers && !isHover) continue;
        const col = isHover ? C.ink : enemy ? (pulse > 0.5 ? C.emberHi : C.ember) : (pulse > 0.5 ? '#8fdcfd' : C.mp);
        if (!occupied || isHover) corners(ctx, s.x, s.y, hw, col);
        if (!occupied && !isHover) px(ctx, s.x, s.y, col), px(ctx, s.x - 1, s.y, col);
      }
    }

    function drawActors(t) {
      slots.filter((s) => actors[s.id]).sort((a, b) => (a.c + a.r) - (b.c + b.r) || a.x - b.x)
        .forEach((s) => actors[s.id].draw(ctx, s.x, s.y, t, s));
    }

    function drawHoverTile() {
      if (!hover) return;
      const p = tileToScreen(hover.i + 0.5, hover.j + 0.5);
      diamond(ctx, Math.round(p.x), Math.round(p.y), TW / 2, 'rgba(230,236,255,0.55)');
      const label = (hover.id ? 'EMPLACEMENT ' + hover.id + '  ' : '') + 'C' + hover.i + ' R' + hover.j;
      const w = textWidth(label) + 8, x = Math.max(2, Math.min(W - w - 2, Math.round(p.x - w / 2))), y = Math.round(p.y) - 34;
      ctx.fillStyle = C.night0; ctx.fillRect(x - 1, y - 1, w + 2, 13);
      ctx.fillStyle = C.night2; ctx.fillRect(x, y, w, 11);
      drawText(ctx, label, x + 4, y + 2, hover.id ? C.ink : C.mute);
    }

    function drawEnemyPanel() {
      const x = 8, y = 206, w = 172, h = 58;
      panel(ctx, x, y, w, h, 'ENNEMIS', C.ember);
      enemies.slice(0, 4).forEach((e, n) => {
        const yy = y + 9 + n * 12, hl = hover && hover.id === e.slot;
        if (hl) { ctx.fillStyle = C.red1; ctx.fillRect(x + 3, yy - 2, w - 6, 11); }
        ctx.fillStyle = e.hp > 0 ? C.hpCrit : C.dim; ctx.fillRect(x + 7, yy + 1, 4, 4);
        ctx.fillStyle = C.night0; ctx.fillRect(x + 7, yy + 5, 4, 1);
        drawText(ctx, e.name, x + 15, yy, e.hp > 0 ? C.ink : C.dim, C.night0);
        drawText(ctx, e.slot, x + w - 17, yy, hl ? C.emberHi : C.dim);
      });
    }

    function drawPartyPanel() {
      const w = 200, h = 58, x = W - w - 8, y = 206;
      panel(ctx, x, y, w, h, '\u00c9QUIPE', C.mp);
      party.slice(0, 4).forEach((p, n) => {
        const yy = y + 9 + n * 12, hl = hover && hover.id === p.slot, v = p.hp / p.hpMax;
        if (hl) { ctx.fillStyle = C.blu1; ctx.fillRect(x + 3, yy - 2, w - 6, 11); }
        drawText(ctx, p.name, x + 7, yy, hl ? C.emberHi : C.ink, C.night0);
        bar(ctx, x + 40, yy + 1, 52, 4, v, hpColor(v), C.hpBack);
        const num = String(p.hp).padStart(3, ' ') + '/' + String(p.hpMax).padStart(3, ' ');
        drawText(ctx, num, x + 98, yy, v <= 0.25 ? C.hpCrit : C.ink, C.night0);
        if (p.mpMax > 0) bar(ctx, x + 146, yy + 2, 46, 2, p.mp / p.mpMax, C.mp, C.mpBack);
        else drawText(ctx, '-', x + 167, yy, C.dim);
      });
    }

    function frame(t) {
      ctx.drawImage(floorLayer(), 0, 0);
      if (o.embers) drawEmbers(t);
      if (o.axis) drawAxis(t);
      drawMarkers(t);
      drawActors(t);
      drawHoverTile();
      drawEnemyPanel();
      drawPartyPanel();
    }

    function loop(now) { if (!t0) t0 = now; frame((now - t0) / 1000); raf = requestAnimationFrame(loop); }

    function onMove(ev) {
      const b = canvas.getBoundingClientRect();
      const x = (ev.clientX - b.left) * (W / b.width), y = (ev.clientY - b.top) * (H / b.height);
      const t = screenToTile(x, y);
      if (t.c < 0 || t.r < 0 || t.c >= COLS || t.r >= ROWS) { hover = null; }
      else {
        const i = Math.floor(t.c), j = Math.floor(t.r), s = slots.find((q) => q.c === i && q.r === j);
        hover = { i, j, id: s ? s.id : null };
      }
      listeners.forEach((fn) => fn(hover));
    }
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', () => { hover = null; listeners.forEach((fn) => fn(hover)); });

    return {
      W, H, COLS, ROWS, SPLIT, slots,
      tileToScreen, screenToTile,
      place(id, actor) { if (!byId[id]) throw new Error('Emplacement inconnu : ' + id); actors[id] = actor; },
      clear(id) { delete actors[id]; },
      setEnemies(list) { enemies = list.map((e) => Object.assign({}, e)); },
      setParty(list) { party = list.map((p) => Object.assign({}, p)); },
      set(opts) { Object.assign(o, opts); },
      get options() { return Object.assign({}, o); },
      onHover(fn) { listeners.push(fn); },
      render(t) { frame(t || 0); },
      start() { if (!raf) raf = requestAnimationFrame(loop); },
      stop() { cancelAnimationFrame(raf); raf = 0; }
    };
  }

  // Acteur pour le slime de game/slime/slime.js : son point d'appui est (CX, BASE) dans l'image 64 x 56.
  function slimeActor(SLIME, anim, opts) {
    const a = SLIME.ANIMS[anim || 'idle'], scale = (opts && opts.scale) || 1;
    return {
      anim: anim || 'idle',
      draw(ctx, x, y, t) {
        const n = a.frames.length, k = Math.floor(t * a.fps);
        const i = a.loop ? k % n : Math.min(k, n - 1);
        SLIME.drawFrame(ctx, this.anim, i, x - SLIME.CX * scale, y - SLIME.BASE * scale, scale);
      }
    };
  }

  const BATTLE = { W, H, TW, TH, COLS, ROWS, SPLIT, SLOTS, ENEMIES, PARTY, COLORS: C, tileToScreen, screenToTile, slotAnchor, createScene, slimeActor, drawText, textWidth };
  if (typeof module !== 'undefined' && module.exports) module.exports = BATTLE; else root.BATTLE = BATTLE;
})(typeof window !== 'undefined' ? window : globalThis);
