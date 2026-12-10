# Combat d'EmberBorn : scène isométrique et prototype jouable (16 bits)

Plateau de combat d'EmberBorn entièrement dessiné par le code (aucune image source), et prototype jouable au tour par tour.

- `battle.js` : sol isométrique en plongée (cases de 32 × 16 px, pente 2:1, soit 26,57°), zones ennemie (haut-gauche, rouge) et héros (bas-droite, bleu), ligne de partage, 8 cases pleines et numérotées qui représentent chacune un combattant, indicateur des ennemis groupés par type avec leur nombre (bas-gauche), carte du héros actif avec portrait, PV en grand et PM, bandeaux des autres héros (bas-droite), jauge de PV au-dessus de l'ennemi visé, tremblement d'écran, calques d'effets, police bitmap 5 × 7. Fonctionne dans le navigateur (`window.BATTLE`) et sous Node (`require`, sans le rendu).
- `play.js` : contrôleur du prototype. Il relie la logique de `../combat/combat.js` à la scène : menu de commandes (Attaque, Magie, Garde, Potion), choix de la cible au clavier, à la souris ou au toucher, résolution du tour jouée événement par événement (animations, dégâts, bandeau du combo, K.-O.), victoire ou défaite, R pour rejouer.
- `index.html` : la page jouable, avec Aren (H2), Lyse (H3) et Kip (H4) contre quatre slimes bleus (E1 à E4). Ouvrir le fichier dans un navigateur suffit.

La logique de combat est dans `../combat/` (sans aucun dessin, testée sous Node) et sa traduction Godot 4 en 2.5D dans `../godot/`.

Résolution logique 480 × 270, agrandie en entier par le CSS (`image-rendering: pixelated`).

## Repère

`c` suit l'axe d'attaque, de `c = 0` (fond ennemi, haut-gauche) à `c = 10` (fond héros, bas-droite) ; la ligne de partage est en `c = 5`. `r` va de `r = 0` (haut-droite) à `r = 8` (bas-gauche).

| Emplacement | Camp | Case | Appui (px) |
|---|---|---|---|
| E1 | ennemi, grand, en retrait | c1 r3 | 192, 70 |
| E2 | ennemi, en retrait pour rester visible derrière H2 | c2 r1 | 240, 62 |
| E3 | ennemi | c3 r5 | 192, 102 |
| E4 | ennemi | c1 r6 | 144, 94 |
| H1 | héros, petit, premier plan | c7 r7 | 224, 150 |
| H2 | héros | c6 r5 | 240, 126 |
| H3 | héros | c7 r3 | 288, 118 |
| H4 | héros, au fond | c6 r1 | 304, 94 |

## Poser un sprite

Un acteur est un objet `{ draw(ctx, x, y, t) }` : `(x, y)` est le point d'appui au sol (centre de la case) et `t` le temps en secondes. Les acteurs sont triés du fond vers le premier plan.

```js
const scene = BATTLE.createScene(canvas);
scene.place('E2', BATTLE.slimeActor(SLIME, 'idle')); // slime de ../slime/slime.js, calé sur sa ligne de sol
scene.setEnemies([{ slot: 'E2', name: 'SLIME BLEU', hp: 1 }]);
scene.setParty([{ slot: 'H4', name: 'AREN', hp: 132, hpMax: 150, mp: 24, mpMax: 40 }]);
scene.set({ grid: true, markers: true, embers: true });
scene.start();
```

Les ennemis doivent être vus de face en 3/4 (regard vers le bas-droite) et les héros de dos en 3/4 (regard vers le haut-gauche). `slimeActor` dessine le slime en vue 3/4 face (`view: 'front'`) ; `view: 'back'` redonne la vue de dos. Les noms et valeurs des panneaux sont factices.
