/* Scène de combat isométrique d'EmberBorn, style 16 bits, sans personnage.
 * Tout est dessiné par ce fichier : sol, zones, cases des emplacements, panneaux, police.
 * Résolution logique 480 x 270, agrandie en entier par le CSS (image-rendering: pixelated).
 *
 * Repère : c (colonne) suit l'axe d'attaque, du haut-gauche (ennemis, c = 0) vers le bas-droite
 * (héros, c = COLS) ; r (rangée) va du haut-droite vers le bas-gauche. Une case fait 32 x 16 px (pente 2:1, 26,57°).
 *
 * Les emplacements sont des cases pleines (E1 à E4 pour les ennemis, H1 à H4 pour les héros).
 * API : const scene = BATTLE.createScene(canvas, options)
 *   scene.slots                      -> [{ id, side, c, r, size, x, y }] (x, y = point d'appui au sol, au centre de la case)
 *   scene.place(id, actor)           -> pose un acteur { draw(ctx, x, y, t) } sur l'emplacement
 *   scene.clear(id)                  -> retire l'acteur
 *   scene.setEnemies(list) / scene.setParty(list) -> données de l'interface (party[0] = héros actif, champ portrait facultatif : canvas 32 x 32)
 *   scene.set({ grid, markers, embers })           -> affichages
 *   scene.tileToScreen(c, r), scene.screenToTile(x, y)
 *   BATTLE.slimeActor(SLIME, anim, { phase, view }) -> acteur du slime de game/slime/slime.js (phase en secondes, view 'front' par défaut)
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
    '\u00c9': '...#.######....####.#....#....#####', '\u00c8': '.#...######....####.#....#....#####', '\u00d7': '.....#...#.#.#...#...#.#.#...#.....', '!': '..#....#....#....#....#.........#..', '+': '.......#....#..#####..#....#.......',
    '\u00ca': '..#..######....####.#....#....#####', '>': '#.....#.....#.....#...#...#...#....',
    '?': '.###.#...#....#...#...#.........#..', ',': '....................##....#...#.....', ' ': '.'.repeat(35)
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

  // Texte agrandi (chiffres des PV) : chaque pixel de la police devient un carré de k x k.
  function drawTextBig(ctx, s, x, y, color, k, shadow) {
    if (shadow) drawTextBig(ctx, s, x + 1, y + 1, shadow, k);
    ctx.fillStyle = color;
    for (let n = 0; n < s.length; n++) {
      const g = GLYPH[s[n].toUpperCase()] || GLYPH[' '];
      for (let q = 0; q < 35; q++) if (g[q] === '#') ctx.fillRect(x + n * 6 * k + (q % 5) * k, y + ((q / 5) | 0) * k, k, k);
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
  function fillDiamond(ctx, cx, cy, hw, color) {
    ctx.fillStyle = color;
    for (let yo = 0; yo < hw / 2; yo++) { const h = hw - 2 * yo; ctx.fillRect(cx - h, cy - 1 - yo, 2 * h, 1); ctx.fillRect(cx - h, cy + yo, 2 * h, 1); }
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

  // ---- Panneaux d'interface. ----
  function panel(ctx, x, y, w, h, title, accent, tx) {
    tx = tx || 6;
    ctx.fillStyle = C.night0; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = C.frame; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = C.night2; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = C.night3; ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillStyle = accent; // encoches aux quatre coins
    [[x, y], [x + w - 2, y], [x, y + h - 2], [x + w - 2, y + h - 2]].forEach(([a, b]) => ctx.fillRect(a, b, 2, 2));
    const tw = textWidth(title) + 8;
    ctx.fillStyle = C.night0; ctx.fillRect(x + tx, y - 7, tw + 2, 12);
    ctx.fillStyle = accent; ctx.fillRect(x + tx + 1, y - 6, tw, 10);
    drawText(ctx, title, x + tx + 5, y - 5, C.night0);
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
    const o = Object.assign({ grid: true, markers: true, embers: true }, options || {});
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const doc = canvas.ownerDocument || document;
    const slots = SLOTS.map((s) => Object.assign({}, s, slotAnchor(s)));
    const byId = {}; slots.forEach((s) => (byId[s.id] = s));
    const actors = {};
    let enemies = ENEMIES.map((e) => Object.assign({}, e)), party = PARTY.map((p) => Object.assign({}, p));
    let floor = { grid: null, plain: null }, hover = null, raf = 0, t0 = 0, target = null, active = null, activeIdx = 0;
    let shakeAmp = 0, shakeEnd = 0, now = 0;
    const fxLayers = [], uiLayers = [], clicks = [];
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

    // Chaque emplacement est une case pleine : un ennemi ou un héros à venir s'y tiendra.
    function drawMarkers(t) {
      const pulse = (Math.sin(t * 3) + 1) / 2;
      for (const s of slots) {
        const enemy = s.side === 'enemy', isHover = (hover && hover.id === s.id) || target === s.id || active === s.id, occupied = !!actors[s.id];
        if (!o.markers && !isHover) continue;
        fillDiamond(ctx, s.x, s.y, TW / 2, enemy ? C.red3 : C.blu3);
        fillDiamond(ctx, s.x, s.y, TW / 2 - 4, enemy ? C.red2 : C.blu2);
        diamond(ctx, s.x, s.y, TW / 2, isHover ? C.ink : enemy ? (pulse > 0.5 ? C.emberHi : C.ember) : (pulse > 0.5 ? '#8fdcfd' : C.mp));
        if (!occupied) drawText(ctx, s.id, s.x - 5, s.y - 4, C.ink, C.night0);
      }
    }

    function drawActors(t) {
      slots.filter((s) => actors[s.id]).sort((a, b) => (a.c + a.r) - (b.c + b.r) || a.x - b.x)
        .forEach((s) => actors[s.id].draw(ctx, s.x, s.y, t, s));
    }

    function drawHoverTile() {
      if (!hover) return;
      if (hover.id && byId[hover.id].side === 'enemy') return; // un ennemi visé montre sa jauge de PV à la place
      const p = tileToScreen(hover.i + 0.5, hover.j + 0.5);
      if (!hover.id) diamond(ctx, Math.round(p.x), Math.round(p.y), TW / 2, 'rgba(230,236,255,0.55)'); // une case d'emplacement est déjà surlignée sous l'acteur
      const label = (hover.id ? 'EMPLACEMENT ' + hover.id + '  ' : '') + 'C' + hover.i + ' R' + hover.j;
      const w = textWidth(label) + 8, x = Math.max(2, Math.min(W - w - 2, Math.round(p.x - w / 2))), y = Math.round(p.y) - 34;
      ctx.fillStyle = C.night0; ctx.fillRect(x - 1, y - 1, w + 2, 13);
      ctx.fillStyle = C.night2; ctx.fillRect(x, y, w, 11);
      drawText(ctx, label, x + 4, y + 2, hover.id ? C.ink : C.mute);
    }

    // Indicateur des ennemis : un type par ligne, avec le nombre encore debout (comme « SLIME BLEU ×4 »).
    function drawEnemyPanel() {
      const groups = [];
      enemies.forEach((e) => {
        let g = groups.find((q) => q.name === e.name);
        if (!g) groups.push(g = { name: e.name, n: 0, slots: [] });
        if (e.hp > 0) g.n++;
        g.slots.push(e.slot);
      });
      const rows = groups.slice(0, 4), w = 150, h = 10 + rows.length * 11, x = 8, y = H - h - 8;
      panel(ctx, x, y, w, h, 'ENNEMIS', C.ember);
      rows.forEach((g, n) => {
        const yy = y + 7 + n * 11, hl = (hover && g.slots.includes(hover.id)) || g.slots.includes(target);
        if (hl) { ctx.fillStyle = C.red1; ctx.fillRect(x + 3, yy - 2, w - 6, 11); }
        drawText(ctx, g.name, x + 8, yy, g.n > 0 ? C.ink : C.dim, C.night0);
        const cnt = '×' + g.n;
        drawText(ctx, cnt, x + w - 8 - textWidth(cnt), yy, g.n > 0 ? C.emberHi : C.dim, C.night0);
      });
    }

    // Petite jauge de PV au-dessus d'un ennemi visé (survol).
    function drawTargetGauge() {
      const id = target || (hover && hover.id); if (!id) return;
      const s = byId[id], e = enemies.find((q) => q.slot === id);
      if (!s || !e || s.side !== 'enemy' || e.hp <= 0) return;
      const x = s.x - 12, y = s.y - 30;
      bar(ctx, x, y, 24, 2, e.hp, hpColor(e.hp), C.hpBack);
      ctx.fillStyle = C.emberHi; ctx.fillRect(s.x - 1, y - 5, 3, 1); ctx.fillRect(s.x, y - 4, 1, 1); // curseur
    }

    // Carte du héros actif : portrait qui déborde du cadre, PV en grands chiffres, barre de PV longue, PM en fine barre au ras du bord.
    function drawPartyPanel() {
      const p = party[activeIdx] || party[0]; if (!p) return;
      const w = 172, h = 44, x = W - w - 8, y = H - h - 8, v = p.hp / p.hpMax, hl = hover && hover.id === p.slot;
      // Les autres héros : bandeaux compacts (nom, PV, PM) empilés au-dessus de la carte.
      party.filter((q) => q !== p).forEach((q, n) => {
        const bx = x + 36, by = y - 22 - n * 13, vv = q.hp / q.hpMax;
        ctx.fillStyle = C.night0; ctx.fillRect(bx - 1, by - 1, w - 34, 12);
        ctx.fillStyle = C.night2; ctx.fillRect(bx, by, w - 36, 10);
        drawText(ctx, q.name, bx + 3, by + 2, q.hp > 0 ? C.ink : C.dim, C.night0);
        bar(ctx, bx + 36, by + 3, 60, 3, vv, hpColor(vv), C.hpBack);
        drawText(ctx, String(q.hp), bx + 100, by + 2, vv <= 0.25 ? C.hpCrit : C.mute, C.night0);
        if (q.mpMax) bar(ctx, bx + 36, by + 8, 60, 1, q.mp / q.mpMax, C.mp, C.mpBack);
      });
      panel(ctx, x, y, w, h, p.name, hl ? C.emberHi : C.mp, 44);
      // Portrait : cadre 34 x 34 qui dépasse au-dessus du panneau.
      const fx = x + 5, fy = y - 12;
      ctx.fillStyle = C.night0; ctx.fillRect(fx - 1, fy - 1, 36, 36);
      ctx.fillStyle = hl ? C.emberHi : C.ember; ctx.fillRect(fx, fy, 34, 34);
      ctx.fillStyle = C.blu0; ctx.fillRect(fx + 1, fy + 1, 32, 32);
      ctx.fillStyle = C.blu1; ctx.fillRect(fx + 1, fy + 1, 32, 12);
      if (p.portrait) ctx.drawImage(p.portrait, fx + 1, fy + 1, 32, 32);
      // PV : libellé, valeur en grand, maximum en petit, barre longue.
      const tx = x + 46;
      drawText(ctx, 'PV', tx, y + 9, C.emberHi, C.night0);
      const hp = String(p.hp);
      drawTextBig(ctx, hp, tx + 15, y + 5, v <= 0.25 ? C.hpCrit : C.ink, 2, C.night0);
      drawText(ctx, '/' + p.hpMax, tx + 15 + hp.length * 12 + 2, y + 12, C.mute, C.night0);
      bar(ctx, tx, y + 22, w - 46 - 8, 5, v, hpColor(v), C.hpBack);
      // PM : libellé et valeur, fine barre au ras du bord inférieur.
      drawText(ctx, 'PM', tx, y + 31, C.mp, C.night0);
      drawText(ctx, p.mp + '/' + p.mpMax, tx + 15, y + 31, C.ink, C.night0);
      bar(ctx, x + 3, y + h - 4, w - 6, 2, p.mpMax ? p.mp / p.mpMax : 0, C.mp, C.mpBack);
    }

    function frame(t) {
      now = t;
      // Tremblement d'écran : seul le monde bouge, l'interface reste fixe.
      const sh = t < shakeEnd ? Math.round(shakeAmp * (Math.random() * 2 - 1)) : 0;
      ctx.save(); ctx.translate(sh, sh ? Math.round(shakeAmp * (Math.random() - 0.5)) : 0);
      ctx.fillStyle = C.night0; ctx.fillRect(-4, -4, W + 8, H + 8);
      ctx.drawImage(floorLayer(), 0, 0);
      if (o.embers) drawEmbers(t);
      drawMarkers(t);
      drawActors(t);
      fxLayers.forEach((fn) => fn(ctx, t));
      ctx.restore();
      drawHoverTile();
      drawTargetGauge();
      drawEnemyPanel();
      drawPartyPanel();
      uiLayers.forEach((fn) => fn(ctx, t));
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
    function toLogical(ev) { const b = canvas.getBoundingClientRect(); return { x: (ev.clientX - b.left) * (W / b.width), y: (ev.clientY - b.top) * (H / b.height) }; }
    canvas.addEventListener('pointerdown', (ev) => {
      onMove(ev);
      const p = toLogical(ev);
      clicks.forEach((fn) => fn({ x: p.x, y: p.y, id: hover ? hover.id : null, tile: hover }));
    });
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
      onClick(fn) { clicks.push(fn); },
      addLayer(fn, layer) { (layer === 'ui' ? uiLayers : fxLayers).push(fn); }, // 'fx' : au-dessus des acteurs, tremble avec le monde ; 'ui' : au-dessus de l'interface
      setTarget(id) { target = id || null; },
      setActive(slotId, partyIndex) { active = slotId || null; activeIdx = partyIndex || 0; },
      shake(px, seconds) { shakeAmp = px; shakeEnd = now + seconds; },
      get time() { return now; },
      drawText, drawTextBig, textWidth, panel, bar, colors: C,
      render(t) { frame(t || 0); },
      start() { if (!raf) raf = requestAnimationFrame(loop); },
      stop() { cancelAnimationFrame(raf); raf = 0; }
    };
  }

  // Acteur pour le slime de game/slime/slime.js : son point d'appui est (CX, BASE) dans l'image 64 x 56.
  function slimeActor(SLIME, anim, opts) {
    const a = SLIME.ANIMS[anim || 'idle'], scale = (opts && opts.scale) || 1, phase = (opts && opts.phase) || 0;
    const view = (opts && opts.view) || 'front'; // ennemi : vu de face 3/4, regard vers le bas-droite
    return {
      anim: anim || 'idle',
      draw(ctx, x, y, t) {
        const n = a.frames.length, k = Math.floor((t + phase) * a.fps);
        const i = a.loop ? k % n : Math.min(k, n - 1);
        SLIME.drawFrame(ctx, this.anim, i, x - SLIME.CX * scale, y - SLIME.BASE * scale, scale, view);
      }
    };
  }

  const BATTLE = { W, H, TW, TH, COLS, ROWS, SPLIT, SLOTS, ENEMIES, PARTY, COLORS: C, tileToScreen, screenToTile, slotAnchor, createScene, slimeActor, drawText, textWidth };
  if (typeof module !== 'undefined' && module.exports) module.exports = BATTLE; else root.BATTLE = BATTLE;
})(typeof window !== 'undefined' ? window : globalThis);
