/* Données des combattants du prototype (valeurs d'équilibrage provisoires).
 * Une entrée = statistiques de base : PV, PM, Attaque, Défense, Magie, Agilité, sorts, objets ; slot = case du plateau.
 * Le même JSON alimente la version JavaScript (combat.js) et la version Godot (CharacterStats). */
(function (root) {
  'use strict';
  const STATS = {
    heroes: [
      { id: 'aren', name: 'AREN', variant: 'aren', slot: 'H2', c: 6, r: 5, hp: 150, mp: 40, atk: 18, def: 10, mag: 12, agi: 12, spells: ['braise'], items: 2 },
      { id: 'lyse', name: 'LYSE', variant: 'lyse', slot: 'H3', c: 7, r: 3, hp: 110, mp: 60, atk: 11, def: 7, mag: 17, agi: 14, spells: ['eau', 'vent'], items: 1 },
      { id: 'kip', name: 'KIP', variant: 'kip', slot: 'H4', c: 6, r: 1, hp: 120, mp: 45, atk: 14, def: 8, mag: 14, agi: 16, spells: ['vent'], items: 1 }
    ],
    enemies: [
      { id: 'slimeA', name: 'SLIME BLEU', slot: 'E1', c: 1, r: 3, hp: 70, atk: 15, def: 6, agi: 9, ai: 'slime' },
      { id: 'slimeB', name: 'SLIME BLEU', slot: 'E2', c: 3, r: 2, hp: 70, atk: 15, def: 6, agi: 11, ai: 'slime' },
      { id: 'slimeC', name: 'SLIME BLEU', slot: 'E3', c: 3, r: 5, hp: 70, atk: 15, def: 6, agi: 10, ai: 'slime' },
      { id: 'slimeD', name: 'SLIME BLEU', slot: 'E4', c: 1, r: 6, hp: 70, atk: 15, def: 6, agi: 8, ai: 'slime' }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = STATS; else root.STATS = STATS;
})(typeof window !== 'undefined' ? window : globalThis);
