/* Logique de combat d'EmberBorn : aucune fonction de dessin, testable sous Node, pensée pour être portée en GDScript.
 *
 * Déroulement (inspiré des mécaniques des J-RPG au tour par tour des années 1990) :
 *   COMMANDES  : chaque héros vivant choisit Attaque, Magie, Garde ou Objet, puis une cible.
 *   RÉSOLUTION : les ennemis choisissent leur action, puis toutes les actions sont triées par Agilité
 *                décroissante (égalité : héros d'abord, puis ordre des cases) et résolues une à une.
 *                Deux sorts de héros qui se suivent dans la file, sans action ennemie entre eux et formant
 *                une paire de la table COMBOS, fusionnent en un seul sort plus puissant.
 *   VICTOIRE / DÉFAITE : quand un camp n'a plus de combattant debout.
 * Le moteur ne joue rien à l'écran : resolveTurn() renvoie la liste des événements, que le rendu anime ensuite.
 *
 * API : new Combat({ heroes, enemies, seed }) ; combat.state ; combat.pendingHeroes() ;
 *       combat.setCommand(heroId, { type, spell, target }) ; combat.ready() ; combat.resolveTurn() -> événements.
 * Fonctionne dans le navigateur (window.COMBAT) et sous Node (module.exports). */
(function (root) {
  'use strict';

  const STATE = { COMMANDS: 'COMMANDES', RESOLVE: 'RESOLUTION', VICTORY: 'VICTOIRE', DEFEAT: 'DEFAITE' };

  // Sorts : élément, coût en PM, puissance (multiplie la stat de Magie).
  const SPELLS = {
    braise: { id: 'braise', name: 'BRAISE', element: 'braise', cost: 6, power: 1.6 },
    eau: { id: 'eau', name: 'ONDE', element: 'eau', cost: 6, power: 1.5 },
    vent: { id: 'vent', name: 'RAFALE', element: 'vent', cost: 5, power: 1.4 }
  };
  // Combos : la paire d'éléments (dans n'importe quel ordre) donne un sort fusionné, puissance x 1,8.
  const COMBO_MULT = 1.8;
  const COMBOS = {
    'braise+vent': { name: 'TEMPÊTE DE CENDRES' },
    'eau+vent': { name: 'GEL' },
    'braise+eau': { name: 'VAPEUR' }
  };
  const comboKey = (a, b) => [a, b].sort().join('+');
  const POTION_HEAL = 40;

  // Générateur pseudo-aléatoire à graine fixe (mulberry32), pour rejouer un combat à l'identique.
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Un combattant : statistiques de base (données) + état de combat.
  class Battler {
    constructor(data, side) {
      this.id = data.id; this.name = data.name; this.side = side; this.slot = data.slot;
      this.c = data.c || 0; this.r = data.r || 0; // case sur la grille (pour choisir la cible de remplacement)
      this.hpMax = data.hp; this.mpMax = data.mp || 0;
      this.hp = data.hpNow != null ? data.hpNow : data.hp; this.mp = data.mpNow != null ? data.mpNow : this.mpMax;
      this.atk = data.atk; this.def = data.def; this.mag = data.mag || 0; this.agi = data.agi;
      this.spells = data.spells || []; this.ai = data.ai || null; this.items = data.items || 0;
      this.guarding = false; this.command = null;
    }
    get alive() { return this.hp > 0; }
  }

  class Combat {
    constructor(opts) {
      this.random = rng(opts.seed || 1);
      this.heroes = opts.heroes.map((d) => new Battler(d, 'hero'));
      this.enemies = opts.enemies.map((d) => new Battler(d, 'enemy'));
      this.all = this.heroes.concat(this.enemies);
      this.state = STATE.COMMANDS; this.turn = 1; this.log = [];
    }
    get(id) { return this.all.find((b) => b.id === id); }
    living(side) { return this.all.filter((b) => b.side === side && b.alive); }
    pendingHeroes() { return this.state === STATE.COMMANDS ? this.living('hero').filter((h) => !h.command) : []; }
    ready() { return this.state === STATE.COMMANDS && this.pendingHeroes().length === 0; }

    // Commande d'un héros : { type: 'attack' | 'magic' | 'guard' | 'item', spell, target }.
    setCommand(heroId, cmd) {
      const h = this.get(heroId);
      if (!h || h.side !== 'hero' || !h.alive || this.state !== STATE.COMMANDS) throw new Error('Commande impossible pour ' + heroId);
      if (cmd.type === 'magic') {
        const sp = SPELLS[cmd.spell];
        if (!sp || !h.spells.includes(sp.id)) throw new Error(h.name + ' ne connaît pas ' + cmd.spell);
        if (h.mp < sp.cost) throw new Error('PM insuffisants');
      }
      if (cmd.type === 'item' && h.items <= 0) throw new Error('Plus d\'objet');
      h.command = Object.assign({}, cmd);
    }
    clearCommand(heroId) { const h = this.get(heroId); if (h) h.command = null; }

    // Dégâts = max(1, stat x puissance - Défense / 2) x aléa [0,9 ; 1,1], divisés par deux si la cible est en garde.
    damage(stat, power, target) {
      let d = Math.max(1, stat * power - target.def / 2) * (0.9 + this.random() * 0.2);
      if (target.guarding) d /= 2;
      return Math.max(1, Math.round(d));
    }

    // Cible de remplacement : si la cible est tombée, l'adversaire vivant le plus proche sur la grille.
    retarget(actor, targetId) {
      const t = this.get(targetId);
      if (t && t.alive) return t;
      const foes = this.living(actor.side === 'hero' ? 'enemy' : 'hero');
      if (!foes.length) return null;
      const ref = t || actor;
      return foes.slice().sort((a, b) => (Math.abs(a.c - ref.c) + Math.abs(a.r - ref.r)) - (Math.abs(b.c - ref.c) + Math.abs(b.r - ref.r)))[0];
    }

    // IA des ennemis : attaque (70 %), attaque lourde (20 %), garde (10 %), sur un héros vivant au hasard.
    chooseEnemyCommands() {
      for (const e of this.living('enemy')) {
        const heroes = this.living('hero'), roll = this.random();
        const target = heroes[Math.floor(this.random() * heroes.length)];
        if (roll < 0.7) e.command = { type: 'attack', skill: 'slam', target: target.id };
        else if (roll < 0.9) e.command = { type: 'attack', skill: 'spikes', power: 1.4, target: target.id };
        else e.command = { type: 'guard' };
      }
    }

    // File d'actions triée par Agilité décroissante ; égalité : héros d'abord, puis ordre de déclaration (cases).
    buildQueue() {
      const order = this.all.filter((b) => b.alive && b.command);
      return order.map((b, n) => ({ b, n })).sort((x, y) =>
        (y.b.agi - x.b.agi) || ((x.b.side === 'hero' ? 0 : 1) - (y.b.side === 'hero' ? 0 : 1)) || (x.n - y.n)).map((x) => x.b);
    }

    // Résout le tour entier et renvoie les événements, dans l'ordre où le rendu doit les jouer.
    resolveTurn() {
      if (!this.ready()) throw new Error('Toutes les commandes ne sont pas choisies');
      this.state = STATE.RESOLVE;
      const ev = [{ type: 'turn', turn: this.turn }];
      this.chooseEnemyCommands();
      // La garde prend effet dès le début du tour, quel que soit l'ordre.
      for (const b of this.all) b.guarding = b.alive && b.command && b.command.type === 'guard';
      const queue = this.buildQueue();
      ev.push({ type: 'order', ids: queue.map((b) => b.id) });

      for (let k = 0; k < queue.length; k++) {
        const a = queue[k];
        if (!a.alive) continue;
        const cmd = a.command;
        if (cmd.type === 'guard') { ev.push({ type: 'guard', actor: a.id }); continue; }
        if (cmd.type === 'item') {
          const t = this.get(cmd.target) && this.get(cmd.target).alive ? this.get(cmd.target) : a;
          const heal = Math.min(POTION_HEAL, t.hpMax - t.hp); t.hp += heal; a.items--;
          ev.push({ type: 'item', actor: a.id, target: t.id, heal, hp: t.hp });
          continue;
        }
        if (cmd.type === 'magic') {
          const sp = SPELLS[cmd.spell];
          if (a.mp < sp.cost) { ev.push({ type: 'fizzle', actor: a.id }); continue; }
          // Combo : le sort suivant de la file est un sort de héros compatible, sans action ennemie entre les deux.
          const nx = queue[k + 1];
          const combo = nx && nx.alive && nx.side === 'hero' && nx.command && nx.command.type === 'magic' &&
            nx.mp >= SPELLS[nx.command.spell].cost && COMBOS[comboKey(sp.element, SPELLS[nx.command.spell].element)];
          if (combo) {
            const sp2 = SPELLS[nx.command.spell];
            a.mp -= sp.cost; nx.mp -= sp2.cost;
            const t = this.retarget(nx, nx.command.target);
            if (!t) break;
            const dmg = this.damage((a.mag + nx.mag) / 2, ((sp.power + sp2.power) / 2) * COMBO_MULT, t);
            t.hp = Math.max(0, t.hp - dmg);
            ev.push({ type: 'combo', actors: [a.id, nx.id], spells: [sp.id, sp2.id], name: combo.name, target: t.id, damage: dmg, hp: t.hp });
            if (!t.alive) ev.push({ type: 'ko', target: t.id });
            k++; // le second sort est consommé par la fusion
          } else {
            a.mp -= sp.cost;
            const t = this.retarget(a, cmd.target);
            if (!t) break;
            const dmg = this.damage(a.mag, sp.power, t);
            t.hp = Math.max(0, t.hp - dmg);
            ev.push({ type: 'magic', actor: a.id, spell: sp.id, name: sp.name, target: t.id, damage: dmg, hp: t.hp });
            if (!t.alive) ev.push({ type: 'ko', target: t.id });
          }
        } else {
          const t = this.retarget(a, cmd.target);
          if (!t) break;
          const dmg = this.damage(a.atk, cmd.power || 1, t);
          t.hp = Math.max(0, t.hp - dmg);
          ev.push({ type: 'attack', actor: a.id, skill: cmd.skill || 'strike', target: t.id, damage: dmg, hp: t.hp });
          if (!t.alive) ev.push({ type: 'ko', target: t.id });
        }
        if (this.endCheck(ev)) break;
      }

      for (const b of this.all) { b.command = null; b.guarding = false; }
      if (this.state === STATE.RESOLVE && !this.endCheck(ev)) { this.state = STATE.COMMANDS; this.turn++; }
      this.log.push(...ev);
      return ev;
    }

    endCheck(ev) {
      if (this.state === STATE.VICTORY || this.state === STATE.DEFEAT) return true;
      if (!this.living('enemy').length) { this.state = STATE.VICTORY; ev.push({ type: 'end', result: 'victory' }); return true; }
      if (!this.living('hero').length) { this.state = STATE.DEFEAT; ev.push({ type: 'end', result: 'defeat' }); return true; }
      return false;
    }
  }

  const COMBAT = { STATE, SPELLS, COMBOS, COMBO_MULT, POTION_HEAL, comboKey, rng, Battler, Combat };
  if (typeof module !== 'undefined' && module.exports) module.exports = COMBAT; else root.COMBAT = COMBAT;
})(typeof window !== 'undefined' ? window : globalThis);
