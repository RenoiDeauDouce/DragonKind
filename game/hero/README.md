# Héros bagarreur (16 bits, vue 3/4 dos)

Héros de combat d'EmberBorn **entièrement dessiné par le code** : aucune image source. Vu de dos en 3/4, regard vers le haut-gauche (l'angle des héros sur le plateau de `../battle/`).

Silhouette : grande chevelure sarcelle en pointes avec chignon cerclé d'or, veste jaune, écharpe rouge, pantalon noir bouffant, bandages, queue enroulée, bâton sur l'épaule droite, main gauche qui crépite d'étincelles rouges.

Image de 32 × 44 px, point d'appui au sol en `(16, 41)`, palette de 28 couleurs, animation `idle` de 4 images (souffle, queue, étincelles).

```js
HERO.drawFrame(ctx, 'idle', i, x, y, 3);        // dessin net (sans lissage)
const { w, h, data } = HERO.render('idle', i);  // index de palette, 255 = transparent
scene.place('H2', HERO.actor('idle'));          // sur le plateau de combat
```
