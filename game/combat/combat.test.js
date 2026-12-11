// Tests de la logique de combat : node game/combat/combat.test.js
'use strict';
const assert = require('assert');
const { Combat, SPELLS, COMBO_MULT } = require('./combat.js');

const H = (id, o) => Object.assign({ id, name: id.toUpperCase(), hp: 100, mp: 50, atk: 10, def: 5, mag: 10, agi: 10, spells: ['braise', 'eau', 'vent'], items: 1 }, o);
const E = (id, o) => Object.assign({ id, name: 'SLIME', hp: 60, atk: 10, def: 5, agi: 5, ai: 'slime' }, o);
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok - ' + name); }

test('ordre par agilité décroissante', () => {
  const c = new Combat({ seed: 3, heroes: [H('lent', { agi: 5 }), H('vif', { agi: 20 })], enemies: [E('e1', { agi: 12, hp: 999 })] });
  c.setCommand('lent', { type: 'guard' }); c.setCommand('vif', { type: 'guard' });
  const order = c.resolveTurn().find((e) => e.type === 'order').ids;
  assert.deepStrictEqual(order, ['vif', 'e1', 'lent']);
});

test('égalité : héros d\'abord, puis ordre des cases', () => {
  const c = new Combat({ seed: 3, heroes: [H('h1', { agi: 10 }), H('h2', { agi: 10 })], enemies: [E('e1', { agi: 10, hp: 999 })] });
  c.setCommand('h2', { type: 'guard' }); c.setCommand('h1', { type: 'guard' });
  const order = c.resolveTurn().find((e) => e.type === 'order').ids;
  assert.deepStrictEqual(order, ['h1', 'h2', 'e1']);
});

test('cible morte : redirection vers l\'ennemi vivant le plus proche', () => {
  const c = new Combat({ seed: 7, heroes: [H('a', { agi: 20, atk: 200 }), H('b', { agi: 19 })],
    enemies: [E('e1', { c: 1, r: 1, hp: 10 }), E('e2', { c: 1, r: 2, hp: 500 }), E('e3', { c: 4, r: 7, hp: 500 })] });
  c.setCommand('a', { type: 'attack', target: 'e1' }); c.setCommand('b', { type: 'attack', target: 'e1' });
  const ev = c.resolveTurn();
  const hits = ev.filter((e) => e.type === 'attack' && e.actor === 'b');
  assert.strictEqual(hits[0].target, 'e2');
});

test('combo : deux sorts compatibles consécutifs fusionnent', () => {
  const c = new Combat({ seed: 11, heroes: [H('a', { agi: 20 }), H('b', { agi: 19 })], enemies: [E('e1', { agi: 1, hp: 999 })] });
  c.setCommand('a', { type: 'magic', spell: 'braise', target: 'e1' }); c.setCommand('b', { type: 'magic', spell: 'vent', target: 'e1' });
  const ev = c.resolveTurn();
  const combo = ev.find((e) => e.type === 'combo');
  assert.ok(combo, 'un événement combo est attendu');
  assert.strictEqual(combo.name, 'TEMPÊTE DE CENDRES');
  assert.strictEqual(ev.filter((e) => e.type === 'magic').length, 0, 'les deux sorts sont consommés par la fusion');
  assert.strictEqual(c.get('a').mp, 50 - SPELLS.braise.cost); assert.strictEqual(c.get('b').mp, 50 - SPELLS.vent.cost);
  // Le combo frappe plus fort qu'un sort seul : borne basse x1,8 x 0,9 contre borne haute x1 x 1,1.
  assert.ok(combo.damage > (10 * 1.6 - 2.5) * 1.1 * (COMBO_MULT * 0.9 / 1.1) * 0.9);
});

test('combo cassé par une action ennemie entre les deux sorts', () => {
  const c = new Combat({ seed: 11, heroes: [H('a', { agi: 20 }), H('b', { agi: 5, hp: 999 })], enemies: [E('e1', { agi: 10, hp: 999 })] });
  c.setCommand('a', { type: 'magic', spell: 'braise', target: 'e1' }); c.setCommand('b', { type: 'magic', spell: 'vent', target: 'e1' });
  const ev = c.resolveTurn();
  assert.strictEqual(ev.filter((e) => e.type === 'combo').length, 0);
  assert.strictEqual(ev.filter((e) => e.type === 'magic').length, 2);
});

test('fin de combat : victoire quand tous les ennemis tombent', () => {
  const c = new Combat({ seed: 5, heroes: [H('a', { agi: 20, atk: 500 })], enemies: [E('e1', { hp: 30 })] });
  c.setCommand('a', { type: 'attack', target: 'e1' });
  const ev = c.resolveTurn();
  assert.strictEqual(c.state, 'VICTOIRE');
  assert.deepStrictEqual(ev.slice(-2).map((e) => e.type), ['ko', 'end']);
});

test('fin de combat : défaite quand tous les héros tombent', () => {
  const c = new Combat({ seed: 5, heroes: [H('a', { agi: 1, hp: 1, def: 0 })], enemies: [E('e1', { agi: 9, atk: 100, hp: 999 })] });
  c.setCommand('a', { type: 'guard' });
  c.resolveTurn();
  assert.strictEqual(c.state, 'DEFAITE');
});

test('même graine, même combat', () => {
  const run = () => { const c = new Combat({ seed: 42, heroes: [H('a')], enemies: [E('e1'), E('e2')] }); c.setCommand('a', { type: 'attack', target: 'e1' }); return JSON.stringify(c.resolveTurn()); };
  assert.strictEqual(run(), run());
});

console.log(passed + ' tests réussis');
