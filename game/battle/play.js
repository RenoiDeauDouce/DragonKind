/* Contrôleur du prototype jouable : relie la logique (game/combat/combat.js) à la scène (battle.js).
 *
 * Phase COMMANDES : un menu par héros vivant (Attaque, Magie, Garde, Objet), puis une cible.
 * Phase RÉSOLUTION : le moteur renvoie la liste des événements du tour, que ce fichier joue un par un
 * (animations, dégâts qui montent, bandeau du combo, tremblement d'écran, K.-O.).
 * Fin : bandeau de victoire ou de défaite, R pour rejouer.
 *
 * Commandes : flèches ou W/S pour choisir, Entrée, Espace ou Z pour valider, Échap, Retour arrière ou X pour revenir.
 * Souris et tactile : un clic sur une ligne du menu la valide, un clic sur un ennemi l'attaque ou le vise.
 *
 * API : PLAY.create(scene, canvas, { HERO, SLIME, COMBAT, STATS, seed }) -> { restart(), get phase(), get combat() }. */
(function (root) {
  'use strict';

  const ELEMENT_COLORS = {
    braise: ['#fff1b0', '#ffd36b', '#de7a36', '#93302a'],
    eau: ['#e8fbff', '#bff4ff', '#4ea9f8', '#2443b8'],
    vent: ['#f6ffe8', '#c9f5a8', '#6fd07a', '#2f8a5a'],
    strike: ['#ffffff', '#ffe7b8', '#de7a36'],
    heal: ['#f0ffe8', '#9df0a0', '#3fbf6a']
  };

  function create(scene, canvas, lib) {
    const { HERO, SLIME, COMBAT, STATS } = lib;
    const C = scene.colors, W = scene.W, H = scene.H;
    let seed = lib.seed || 7, gen = 0;
    let combat, actors, disp, phase, cur, order, menu, target, lastEnemy, orderIds, acting, banner, popups, bursts, hitRects, pointer;

    const slotOf = (id) => scene.slots.find((s) => s.id === combat.get(id).slot);
    const heroIndex = (id) => combat.heroes.findIndex((h) => h.id === id);
    const isGen = (g) => g === gen;
    function sleep(ms, g) { return new Promise((res) => setTimeout(() => res(isGen(g)), ms)); }

    // ---- Acteurs animés : une animation en cours, retour à l'attente quand elle est finie. ----
    function makeActor(kind, variant, phaseOff) {
      const LIB = kind === 'hero' ? HERO : SLIME;
      return {
        anim: 'idle', start: 0, back: true, phase: phaseOff, lunge: null, alpha: 1, fade: null,
        duration(anim) { const A = LIB.ANIMS[anim]; return (A.frames.length / A.fps) * 1000; },
        play(anim, opts) {
          this.anim = anim; this.start = scene.time; this.back = !(opts && opts.hold);
          return this.duration(anim);
        },
        draw(ctx, x, y, t) {
          const A = LIB.ANIMS[this.anim], n = A.frames.length;
          const local = this.anim === 'idle' ? t + this.phase : t - this.start;
          let k = Math.floor(local * A.fps);
          if (!A.loop && k >= n && this.back) { this.anim = 'idle'; return this.draw(ctx, x, y, t); }
          const i = A.loop ? ((k % n) + n) % n : Math.min(Math.max(k, 0), n - 1);
          let dx = 0, dy = 0;
          if (this.lunge) { // aller-retour vers la cible
            const p = (t - this.lunge.t0) / this.lunge.dur;
            if (p >= 1) this.lunge = null; else { const s = Math.sin(Math.PI * Math.max(0, p)); dx = Math.round(this.lunge.dx * s); dy = Math.round(this.lunge.dy * s); }
          }
          let a = this.alpha;
          if (this.fade) { const p = (t - this.fade.t0) / this.fade.dur; a = Math.max(0, 1 - p); if (p >= 1) this.alpha = 0; }
          if (a <= 0) return;
          ctx.save(); ctx.globalAlpha = a;
          if (kind === 'hero') HERO.drawFrame(ctx, this.anim, i, x + dx - HERO.CX, y + dy - HERO.BASE, 1, variant);
          else SLIME.drawFrame(ctx, this.anim, i, x + dx - SLIME.CX, y + dy - SLIME.BASE, 1, 'front');
          ctx.restore();
        }
      };
    }

    function lungeTo(actorId, targetId, px, dur) {
      const a = slotOf(actorId), b = slotOf(targetId), d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      actors[actorId].lunge = { dx: (b.x - a.x) / d * px, dy: (b.y - a.y) / d * px, t0: scene.time, dur: dur / 1000 };
    }

    // ---- Effets : chiffres qui montent, éclats, bandeau. ----
    function popup(id, text, color, big) {
      const s = slotOf(id), lift = combat.get(id).side === 'hero' ? 48 : 28;
      popups.push({ text: String(text), color, big, x: s.x, y: s.y - lift, t0: scene.time, dur: 1.0 });
    }
    function burst(id, colors, size) {
      const s = slotOf(id), lift = combat.get(id).side === 'hero' ? 24 : 16;
      bursts.push({ x: s.x, y: s.y - lift, colors, r: size || 16, t0: scene.time, dur: 0.5 });
    }
    // side : bandeau d'action dans le ciel en haut à droite, pour ne pas masquer les chiffres au-dessus des ennemis.
    function showBanner(text, sub, color, ms, side) { banner = { text, sub, side, color: color || C.ember, t0: scene.time, until: ms ? scene.time + ms / 1000 : Infinity }; }

    scene.addLayer((ctx, t) => {
      bursts = bursts.filter((b) => t - b.t0 < b.dur);
      for (const b of bursts) {
        const p = (t - b.t0) / b.dur, r = Math.round(b.r * (0.3 + 0.7 * p));
        for (let n = 0; n < 14; n++) { // rayons pixelisés
          const ang = n / 14 * Math.PI * 2 + b.t0, rr = r * (n % 2 ? 0.7 : 1);
          ctx.fillStyle = b.colors[Math.min(b.colors.length - 1, Math.floor(p * b.colors.length + (n % 2)))];
          ctx.fillRect(Math.round(b.x + Math.cos(ang) * rr) - 1, Math.round(b.y + Math.sin(ang) * rr * 0.6) - 1, 2, 2);
        }
        if (p < 0.5) { // cœur de l'éclat
          const c = Math.round(b.r * 0.5 * (1 - p * 2)) + 1;
          ctx.fillStyle = b.colors[0]; ctx.fillRect(b.x - c, b.y - Math.ceil(c * 0.6), c * 2, Math.ceil(c * 1.2));
        }
      }
    }, 'fx');

    // ---- Interface du prototype : file d'actions, menu, bandeau. ----
    scene.addLayer((ctx, t) => {
      hitRects = [];
      if (orderIds && phase === 'busy') drawOrder(ctx);
      if (phase === 'menu' || phase === 'spell' || phase === 'target') drawMenu(ctx, t);
      if (banner && t < banner.until) drawBanner(ctx, t);
      // Chiffres de dégâts : au-dessus de tout, bandeau compris.
      popups = popups.filter((q) => t - q.t0 < q.dur);
      for (const q of popups) {
        const p = (t - q.t0) / q.dur, k = q.big ? 2 : 1, w = scene.textWidth(q.text) * k;
        const y = Math.round(q.y - 14 * Math.min(1, p * 2.5) + (p < 0.15 ? 0 : 0));
        ctx.save(); ctx.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
        if (k > 1) scene.drawTextBig(ctx, q.text, Math.round(q.x - w / 2), y, q.color, k, C.night0);
        else scene.drawText(ctx, q.text, Math.round(q.x - w / 2), y, q.color, C.night0);
        ctx.restore();
      }
    }, 'ui');

    function drawOrder(ctx) {
      const items = orderIds.filter((id) => combat.get(id).hp > 0 || id === acting).map((id) => {
        const b = combat.get(id); return { id, label: b.side === 'hero' ? b.name : b.slot, hero: b.side === 'hero' };
      });
      const label = 'ORDRE', widths = items.map((q) => scene.textWidth(q.label) + 6);
      const total = scene.textWidth(label) + 6 + widths.reduce((a, b) => a + b + 2, 0);
      let x = Math.round((W - total) / 2); const y = 5;
      scene.drawText(ctx, label, x, y + 2, C.mute, C.night0); x += scene.textWidth(label) + 6;
      items.forEach((q, n) => {
        const on = q.id === acting, w = widths[n];
        ctx.fillStyle = C.night0; ctx.fillRect(x - 1, y - 1, w + 2, 11);
        ctx.fillStyle = on ? C.ember : q.hero ? C.blu1 : C.red1; ctx.fillRect(x, y, w, 9);
        scene.drawText(ctx, q.label, x + 3, y + 1, on ? C.night0 : C.ink);
        x += w + 2;
      });
    }

    function menuRows() {
      const h = combat.get(cur);
      if (phase === 'spell') return h.spells.map((sp) => {
        const S = COMBAT.SPELLS[sp]; return { key: sp, label: S.name, right: S.cost + ' PM', ok: h.mp >= S.cost };
      });
      return [
        { key: 'attack', label: 'ATTAQUE', ok: true },
        { key: 'magic', label: 'MAGIE', ok: h.spells.some((sp) => h.mp >= COMBAT.SPELLS[sp].cost) },
        { key: 'guard', label: 'GARDE', ok: true },
        { key: 'item', label: 'POTION', right: '×' + h.items, ok: h.items > 0 }
      ];
    }

    function drawMenu(ctx, t) {
      const h = combat.get(cur), rows = menuRows(), w = 128, rh = 11, mh = 9 + rows.length * rh;
      const x = 166, y = H - mh - 8;
      scene.panel(ctx, x, y, w, mh, phase === 'spell' ? 'MAGIE' : h.name, phase === 'spell' ? C.mp : C.ember);
      rows.forEach((r, n) => {
        const yy = y + 7 + n * rh, sel = n === menu.idx;
        hitRects.push({ x, y: yy - 2, w, h: rh, n });
        if (sel) { ctx.fillStyle = phase === 'target' ? C.night3 : C.blu1; ctx.fillRect(x + 3, yy - 2, w - 6, rh); }
        if (sel && phase !== 'target' && Math.floor(t * 3) % 2 === 0) scene.drawText(ctx, '>', x + 5, yy, C.emberHi, C.night0);
        if (sel && phase !== 'target' && Math.floor(t * 3) % 2 === 1) scene.drawText(ctx, '>', x + 6, yy, C.emberHi, C.night0);
        scene.drawText(ctx, r.label, x + 14, yy, r.ok ? C.ink : C.dim, C.night0);
        if (r.right) scene.drawText(ctx, r.right, x + w - 8 - scene.textWidth(r.right), yy, r.ok ? C.mp : C.dim, C.night0);
      });
      // Indication du combo possible, au-dessus du menu, quand un sort est en vue.
      const tip = phase === 'target' ? (target.side === 'hero' ? 'SOIGNER : ' : 'CIBLE : ') + combat.get(target.list[target.idx]).name
        : phase === 'spell' ? comboTip(h, rows[menu.idx] && rows[menu.idx].key) : '';
      if (tip) {
        const tw = scene.textWidth(tip) + 8, tx = Math.max(4, Math.min(W - tw - 4, x + w / 2 - tw / 2)), ty = y - 21;
        ctx.fillStyle = C.night0; ctx.fillRect(tx - 1, ty - 1, tw + 2, 13);
        ctx.fillStyle = C.night2; ctx.fillRect(tx, ty, tw, 11);
        scene.drawText(ctx, tip, tx + 4, ty + 2, phase === 'target' ? C.emberHi : C.mp);
      }
    }

    // Combo : cherche un sort compatible déjà choisi par un autre héros, ou que pourrait lancer un héros encore à choisir.
    function comboTip(h, spellId) {
      if (!spellId) return '';
      const el = COMBAT.SPELLS[spellId].element;
      for (const o of combat.living('hero')) {
        if (o.id === h.id) continue;
        const spells = o.command ? (o.command.type === 'magic' ? [o.command.spell] : []) : o.spells;
        for (const sp of spells) {
          const c = COMBAT.COMBOS[COMBAT.comboKey(el, COMBAT.SPELLS[sp].element)];
          if (c && COMBAT.SPELLS[sp].element !== el) return 'COMBO AVEC ' + o.name + ' : ' + c.name;
        }
      }
      return '';
    }

    function drawBanner(ctx, t) {
      const b = banner, k = 2, tw = scene.textWidth(b.text) * k, sw = b.sub ? scene.textWidth(b.sub) : 0;
      const w = Math.max(tw, sw) + 24, h = b.sub ? 32 : 22, cx = b.side ? Math.min(W - 8 - w / 2, 402) : W / 2, y = b.side ? 20 : 22;
      const p = Math.min(1, (t - b.t0) * 6), ww = Math.round(w * p);
      ctx.fillStyle = C.night0; ctx.fillRect(Math.round(cx - ww / 2) - 1, y - 1, ww + 2, h + 2);
      ctx.fillStyle = C.night2; ctx.fillRect(Math.round(cx - ww / 2), y, ww, h);
      ctx.fillStyle = b.color; ctx.fillRect(Math.round(cx - ww / 2), y, ww, 2); ctx.fillRect(Math.round(cx - ww / 2), y + h - 2, ww, 2);
      if (p < 1) return;
      scene.drawTextBig(ctx, b.text, Math.round(cx - tw / 2), y + 5, b.color, k, C.night0);
      if (b.sub) scene.drawText(ctx, b.sub, Math.round(cx - sw / 2), y + 22, C.ink, C.night0);
    }

    // ---- Synchronisation des panneaux avec les valeurs affichées (qui suivent les événements, pas le moteur). ----
    function syncUI() {
      scene.setParty(combat.heroes.map((h) => ({
        slot: h.slot, name: h.name, hp: disp[h.id].hp, hpMax: h.hpMax, mp: disp[h.id].mp, mpMax: h.mpMax,
        portrait: HERO.portraitCanvas(h.variant)
      })));
      scene.setEnemies(combat.enemies.map((e) => ({ slot: e.slot, name: e.name, hp: disp[e.id].hp / e.hpMax })));
    }

    // ---- Phase COMMANDES ----
    function startCommands() {
      order = combat.living('hero').map((h) => h.id);
      cur = order[0]; phase = 'menu'; menu = { idx: 0 }; target = null; acting = null;
      for (const h of combat.living('hero')) if (actors[h.id].anim === 'guard') actors[h.id].play('idle');
      focusHero();
    }
    function focusHero() { scene.setActive(combat.get(cur).slot, heroIndex(cur)); scene.setTarget(null); }

    function confirm() {
      const h = combat.get(cur);
      if (phase === 'menu') {
        const r = menuRows()[menu.idx]; if (!r.ok) return;
        if (r.key === 'attack') openTarget('enemy', { type: 'attack' });
        else if (r.key === 'magic') { phase = 'spell'; menu = { idx: Math.max(0, h.spells.findIndex((sp) => h.mp >= COMBAT.SPELLS[sp].cost)), parent: menu.idx }; }
        else if (r.key === 'guard') commit({ type: 'guard' });
        else if (r.key === 'item') openTarget('hero', { type: 'item' });
      } else if (phase === 'spell') {
        const r = menuRows()[menu.idx]; if (!r.ok) return;
        openTarget('enemy', { type: 'magic', spell: r.key });
      } else if (phase === 'target') {
        const id = target.list[target.idx];
        if (target.side === 'enemy') lastEnemy = id;
        commit(Object.assign({}, target.cmd, { target: id }));
      }
    }

    function openTarget(side, cmd) {
      const list = (side === 'enemy' ? combat.living('enemy') : combat.living('hero')).map((b) => b.id);
      let idx = side === 'enemy' ? Math.max(0, list.indexOf(lastEnemy)) : list.indexOf(cur);
      if (side === 'hero') { // potion : par défaut le héros le plus blessé
        let worst = -1, v = 2; list.forEach((id, n) => { const b = combat.get(id), f = b.hp / b.hpMax; if (f < v) { v = f; worst = n; } });
        idx = worst;
      }
      target = { side, list, idx, cmd, from: phase, menuIdx: menu.idx, menuParent: menu.parent };
      phase = 'target'; scene.setTarget(combat.get(list[idx]).slot);
    }

    function back() {
      if (phase === 'target') { phase = target.from; menu = { idx: target.menuIdx, parent: target.menuParent }; target = null; scene.setTarget(null); return; }
      if (phase === 'spell') { phase = 'menu'; menu = { idx: menu.parent || 1 }; return; }
      if (phase === 'menu') { // revenir au héros précédent et annuler sa commande
        const n = order.indexOf(cur); if (n <= 0) return;
        cur = order[n - 1]; combat.clearCommand(cur); actors[cur].play('idle'); menu = { idx: 0 }; focusHero();
      }
    }

    function move(d) {
      if (phase === 'target') { target.idx = (target.idx + d + target.list.length) % target.list.length; scene.setTarget(combat.get(target.list[target.idx]).slot); return; }
      const n = menuRows().length; menu.idx = (menu.idx + d + n) % n;
    }

    function commit(cmd) {
      combat.setCommand(cur, cmd);
      if (cmd.type === 'guard') actors[cur].play('guard', { hold: true });
      scene.setTarget(null); target = null;
      const next = order.find((id) => !combat.get(id).command);
      if (!next) { runTurn(); return; }
      cur = next; phase = 'menu'; menu = { idx: 0 }; focusHero();
    }

    // ---- Phase RÉSOLUTION : joue les événements renvoyés par le moteur. ----
    async function runTurn() {
      const g = gen; phase = 'busy'; scene.setTarget(null);
      const events = combat.resolveTurn();
      for (const ev of events) { if (!(await playEvent(ev, g))) return; }
      if (!isGen(g)) return;
      acting = null; orderIds = null;
      if (combat.state === COMBAT.STATE.COMMANDS) startCommands();
    }

    async function playEvent(ev, g) {
      const A = (id) => actors[id], cost = (sp) => COMBAT.SPELLS[sp].cost;
      const setActing = (id) => {
        acting = id; const b = combat.get(id);
        if (b.side === 'hero') scene.setActive(b.slot, heroIndex(id)); else scene.setActive(null, activeHeroIdx());
      };
      switch (ev.type) {
        case 'turn': showBanner('TOUR ' + ev.turn, null, C.mp, 700); return sleep(750, g);
        case 'order': orderIds = ev.ids; return sleep(250, g);
        case 'guard': {
          setActing(ev.actor);
          const b = combat.get(ev.actor);
          if (b.side === 'enemy') A(ev.actor).play('defense', { hold: true });
          popup(ev.actor, 'GARDE', C.mp);
          return sleep(650, g);
        }
        case 'fizzle': setActing(ev.actor); popup(ev.actor, 'PM ?', C.dim); return sleep(600, g);
        case 'item': {
          setActing(ev.actor);
          disp[ev.actor].items--; A(ev.actor).play('magic'); showBanner('POTION', null, '#9df0a0', 900, true);
          if (!(await sleep(420, g))) return false;
          burst(ev.target, ELEMENT_COLORS.heal, 12); disp[ev.target].hp = ev.hp; syncUI();
          popup(ev.target, '+' + ev.heal, '#9df0a0');
          return sleep(700, g);
        }
        case 'attack': {
          setActing(ev.actor);
          const b = combat.get(ev.actor), anim = b.side === 'hero' ? 'attack' : (ev.skill === 'spikes' ? 'spikes' : 'slam');
          const d = A(ev.actor).play(anim); lungeTo(ev.actor, ev.target, b.side === 'hero' ? 12 : 10, d * 0.9);
          if (!(await sleep(d * 0.55, g))) return false;
          hit(ev.target, ev.damage, ev.hp, ELEMENT_COLORS.strike, ev.skill === 'spikes' ? 3 : 2);
          return sleep(Math.max(350, d * 0.45 + 150), g);
        }
        case 'magic': {
          setActing(ev.actor);
          disp[ev.actor].mp -= cost(ev.spell); syncUI();
          showBanner(ev.name, null, C.mp, 900, true);
          const d = A(ev.actor).play('magic');
          if (!(await sleep(d * 0.6, g))) return false;
          burst(ev.target, ELEMENT_COLORS[COMBAT.SPELLS[ev.spell].element], 16);
          hit(ev.target, ev.damage, ev.hp, null, 2);
          return sleep(Math.max(450, d * 0.4 + 200), g);
        }
        case 'combo': {
          const [a1, a2] = ev.actors; setActing(a1);
          disp[a1].mp -= cost(ev.spells[0]); disp[a2].mp -= cost(ev.spells[1]); syncUI();
          showBanner('COMBO !', ev.name, C.emberHi, 1500, true);
          const d = Math.max(A(a1).play('magic'), A(a2).play('magic'));
          if (!(await sleep(d * 0.6, g))) return false;
          const c1 = ELEMENT_COLORS[COMBAT.SPELLS[ev.spells[0]].element], c2 = ELEMENT_COLORS[COMBAT.SPELLS[ev.spells[1]].element];
          burst(ev.target, c1, 26); setTimeout(() => isGen(g) && burst(ev.target, c2, 20), 120);
          scene.shake(4, 0.35);
          hit(ev.target, ev.damage, ev.hp, null, 0, true);
          return sleep(1000, g);
        }
        case 'ko': {
          const b = combat.get(ev.target);
          const d = A(ev.target).play('ko', { hold: true });
          popup(ev.target, 'K.-O.', C.hpCrit);
          if (b.side === 'enemy') { if (!(await sleep(d, g))) return false; A(ev.target).fade = { t0: scene.time, dur: 0.4 }; return sleep(450, g); }
          return sleep(d, g);
        }
        case 'end': {
          acting = null; orderIds = null; phase = 'end'; scene.setTarget(null);
          if (ev.result === 'victory') {
            for (const h of combat.living('hero')) A(h.id).play('victory', { hold: true });
            showBanner('VICTOIRE !', 'R OU CLIC : REJOUER', C.emberHi);
          } else showBanner('DÉFAITE', 'R OU CLIC : REJOUER', C.hpCrit);
          return true;
        }
      }
      return true;
    }
    function activeHeroIdx() { return Math.max(0, heroIndex(cur)); }

    function hit(id, dmg, hp, colors, shake, big) {
      const b = combat.get(id), a = actors[id];
      if (colors) burst(id, colors, 9);
      disp[id].hp = hp; syncUI();
      popup(id, dmg, b.side === 'hero' ? '#ff8a7a' : C.ink, big);
      if (a.anim !== 'guard' && a.anim !== 'defense' && hp > 0) a.play('hurt');
      if (shake) scene.shake(shake, 0.18);
    }

    // ---- Entrées ----
    function onKey(ev) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const k = ev.key.toLowerCase();
      if (k === 'r' && phase === 'end') { restart(); ev.preventDefault(); return; }
      if (!['menu', 'spell', 'target'].includes(phase)) return;
      if (k === 'arrowup' || k === 'w') move(-1);
      else if (k === 'arrowdown' || k === 's') move(1);
      else if (phase === 'target' && (k === 'arrowleft' || k === 'a')) move(-1);
      else if (phase === 'target' && (k === 'arrowright' || k === 'd')) move(1);
      else if (k === 'enter' || k === ' ' || k === 'z') confirm();
      else if (k === 'escape' || k === 'backspace' || k === 'x') back();
      else return;
      ev.preventDefault();
    }
    addEventListener('keydown', onKey);

    function logical(ev) { const r = canvas.getBoundingClientRect(); return { x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height) }; }
    canvas.addEventListener('pointermove', (ev) => {
      pointer = logical(ev);
      if (phase !== 'menu' && phase !== 'spell') return;
      const h = (hitRects || []).find((q) => pointer.x >= q.x && pointer.x < q.x + q.w && pointer.y >= q.y && pointer.y < q.y + q.h);
      if (h) menu.idx = h.n;
    });
    scene.onClick((p) => {
      if (phase === 'end') { restart(); return; }
      if (!['menu', 'spell', 'target'].includes(phase)) return;
      const h = (hitRects || []).find((q) => p.x >= q.x && p.x < q.x + q.w && p.y >= q.y && p.y < q.y + q.h);
      if (h && phase !== 'target') { menu.idx = h.n; confirm(); return; }
      // Un clic sur le corps d'un sprite vaut un clic sur sa case (le plus au premier plan l'emporte).
      const onSprite = combat.all.filter((q) => q.alive).map((q) => ({ q, s: slotOf(q.id) })).filter(({ q, s }) =>
        p.x >= s.x - 13 && p.x <= s.x + 13 && p.y <= s.y + 6 && p.y >= s.y - (q.side === 'hero' ? 46 : 26)).sort((u, v) => v.s.y - u.s.y)[0];
      const b = onSprite ? onSprite.q : p.id && combat.all.find((q) => q.slot === p.id && q.alive);
      if (!b) { if (phase === 'target' && !h) back(); return; }
      if (phase === 'target') {
        const n = target.list.indexOf(b.id); if (n < 0) return;
        target.idx = n; scene.setTarget(b.slot); confirm(); return;
      }
      if (b.side === 'enemy') { // clic direct sur un ennemi depuis le menu : Attaque, ou le sort surligné
        if (phase === 'spell') { const r = menuRows()[menu.idx]; if (!r.ok) return; lastEnemy = b.id; commit({ type: 'magic', spell: r.key, target: b.id }); }
        else { lastEnemy = b.id; commit({ type: 'attack', target: b.id }); }
      }
    });

    // ---- Mise en place ----
    function restart() {
      gen++; seed++;
      const heroes = STATS.heroes.map((h) => Object.assign({}, h)), enemies = STATS.enemies.map((e) => Object.assign({}, e));
      combat = new COMBAT.Combat({ heroes, enemies, seed });
      combat.heroes.forEach((h, n) => { h.variant = heroes[n].variant; });
      actors = {}; disp = {}; popups = []; bursts = []; banner = null; orderIds = null; lastEnemy = null;
      scene.slots.forEach((s) => scene.clear(s.id));
      combat.heroes.forEach((h, n) => { actors[h.id] = makeActor('hero', h.variant, n * 0.37); scene.place(h.slot, actors[h.id]); });
      combat.enemies.forEach((e, n) => { actors[e.id] = makeActor('slime', null, [0, 0.35, 0.7, 0.2][n % 4]); scene.place(e.slot, actors[e.id]); });
      combat.all.forEach((b) => { disp[b.id] = { hp: b.hp, mp: b.mp, items: b.items }; });
      syncUI(); startCommands();
    }
    restart();

    return { restart, get phase() { return phase; }, get combat() { return combat; }, get current() { return cur; } };
  }

  const PLAY = { create, ELEMENT_COLORS };
  if (typeof module !== 'undefined' && module.exports) module.exports = PLAY; else root.PLAY = PLAY;
})(typeof window !== 'undefined' ? window : globalThis);
