/* Génère game/godot/tests/parity.json : un combat complet joué avec une stratégie fixe et une graine fixe.
 * Le test Godot (tests/test_combat.gd) rejoue la même stratégie et doit obtenir exactement le même journal.
 * Usage : node game/combat/parity.js */
'use strict';
const path = require('path'), fs = require('fs');
const COMBAT = require('./combat.js'), STATS = require('./stats.js');

// Stratégie : potion sur soi sous 40 % de PV s'il en reste, sinon premier sort lançable, sinon attaque ; cible : premier ennemi vivant.
function policy(c, h) {
  const foe = c.living('enemy')[0].id;
  if (h.hp / h.hpMax < 0.4 && h.items > 0) return { type: 'item', target: h.id };
  const sp = h.spells.find((s) => h.mp >= COMBAT.SPELLS[s].cost);
  return sp ? { type: 'magic', spell: sp, target: foe } : { type: 'attack', target: foe };
}

const seeds = [7, 42, 2026], out = { rng: Array.from({ length: 8 }, ((r) => () => r())(COMBAT.rng(7))), fights: [] };
for (const seed of seeds) {
  const c = new COMBAT.Combat({ heroes: STATS.heroes, enemies: STATS.enemies, seed });
  let guard = 0;
  while (c.state === COMBAT.STATE.COMMANDS && guard++ < 100) {
    for (const h of c.pendingHeroes()) c.setCommand(h.id, policy(c, h));
    c.resolveTurn();
  }
  out.fights.push({ seed, state: c.state, turns: c.turn, log: c.log });
}
const file = path.join(__dirname, '../godot/tests/parity.json');
fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
console.log(out.fights.map((f) => 'graine ' + f.seed + ' : ' + f.state + ' au tour ' + f.turns + ', ' + f.log.length + ' événements').join('\n'));
