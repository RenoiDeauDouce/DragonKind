# Logique de combat d'EmberBorn

Règles du combat au tour par tour, sans aucun dessin : le même code sert au prototype jouable (`../battle/`) et de référence au portage Godot (`../godot/`).

- `combat.js` : machine à états COMMANDES → RÉSOLUTION → VICTOIRE ou DÉFAITE. Les actions du tour sont triées par Agilité décroissante (égalité : héros d'abord, puis ordre des cases). Deux sorts de héros consécutifs dans la file, sans ennemi entre eux et formant une paire compatible, fusionnent en un sort 1,8 fois plus fort (Braise + Rafale : Tempête de cendres ; Onde + Rafale : Gel ; Braise + Onde : Vapeur). `resolveTurn()` renvoie la liste des événements du tour, que le rendu anime ensuite. Aléa à graine fixe (mulberry32).
- `stats.js` : données des combattants (Aren, Lyse, Kip, quatre slimes bleus). Valeurs d'équilibrage provisoires.
- `combat.test.js` : 8 tests, `node game/combat/combat.test.js`.
- `parity.js` : écrit `../godot/tests/parity.json`, trois combats complets joués avec une stratégie fixe ; le test Godot doit retrouver exactement le même journal. À relancer après toute modification des règles : `node game/combat/parity.js`.
