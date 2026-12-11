# Héros bagarreur (16 bits, vue 3/4 dos)

Héros de combat d'EmberBorn **entièrement dessiné par le code** : aucune image source. Vu de dos en 3/4, regard vers le haut-gauche (l'angle des héros sur le plateau de `../battle/`).

Silhouette : grande chevelure sarcelle en mèches pointues avec chignon cerclé d'or, mèche-lame à droite, oreille et anneau d'or, veste jaune à couture centrale, écharpe rouge nouée sur la hanche, pantalon noir bouffant, bandages rayés, queue enroulée, bâton ferré sur l'épaule, magie de braise dans la main gauche.

- `hero.js` : palette de 39 couleurs, 7 animations décrites en poses JSON, moteur de rendu par parties (ombrage tramé, lignes de séparation, contour), portrait 32 × 32 pour l'interface. Navigateur (`window.HERO`) et Node (`require`).
- `index.html` : planche (aperçu animé sur sa case, lecture image par image, planche complète, portrait, palette).

Images de 48 × 58 px, pieds en `(24, 53)`.

| Animation | Images | Contenu |
|---|---|---|
| `idle` | 4 | souffle, queue, étincelles |
| `attack` | 8 | armé, bâton au-dessus de la tête, pas en avant, frappe avec impact, retour |
| `magic` | 8 | main levée, orbe de braise qui grossit, éclat, fumée |
| `guard` | 6 | bâton tenu à deux mains devant lui, onde de garde |
| `hurt` | 6 | éclair, recul, étoiles, retour |
| `ko` | 6 | chute à genoux, bâton lâché, assombrissement |
| `victory` | 4 | bâton brandi, étincelles (en boucle) |

```js
HERO.drawFrame(ctx, 'attack', i, x, y, 3);       // dessin net (sans lissage)
scene.place('H2', HERO.actor('idle'));           // sur le plateau de combat
scene.setParty([{ slot: 'H2', name: 'HÉROS', hp: 132, hpMax: 150, mp: 24, mpMax: 40, portrait: HERO.portraitCanvas() }]);
```

Pour retoucher une image, modifier sa pose dans `HERO.ANIMS` : `R` et `L` (mains, relatives aux épaules), `bat` (angle du bâton), `batFront` / `batTop` (profondeur du bâton), `crouch`, `lean`, `bx`, `by`, `tail`, `spark`, `fx`.
