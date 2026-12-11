# Slime bleu de combat (16 bits)

Sprite d'ennemi en pixel art style SNES, en vue 3/4 dos ou 3/4 face (`view = 'front'`, yeux tournés vers le bas-droite, l'angle d'un ennemi sur le plateau de combat), **entièrement dessiné par le code** : aucune image source.

- `slime.js` : palette de 32 couleurs, données des 7 animations (9 images chacune, en paramètres JSON) et moteur de rendu sans dépendance. Fonctionne dans le navigateur (`window.SLIME`) et sous Node (`require`).
- `index.html` : visionneuse (sélecteur d'animation, lecture image par image, planche complète, palette). Ouvrir le fichier dans un navigateur suffit.

Animations : `idle`, `defense`, `slide`, `slam`, `spikes`, `hurt`, `ko`. Images de 64 × 56 px, ligne de sol à `y = 46`.

```js
SLIME.drawFrame(ctx, 'slam', i, x, y, 3);        // dessin net (sans lissage), vue de dos
SLIME.drawFrame(ctx, 'slam', i, x, y, 3, 'front'); // vue de face 3/4
const { w, h, data } = SLIME.render('slam', i);  // index de palette, 255 = transparent
const sheet = SLIME.buildSheet();                // canvas 9 × 7 images
```

Pour retoucher une image, modifier ses paramètres dans `SLIME.ANIMS` : `wl`/`wr` (demi-largeurs), `h` (hauteur), `lean` (inclinaison), `dx` (décalage), `spikes` (`[x, demi-base, hauteur, courbure]`), `face` (`angry`, `hurt`, `dizzy`), `fx` (particules), `flash`, `dim`.
