# EmberBorn, combat en 2.5D (Godot 4)

Portage Godot 4.3 du prototype de combat de `../battle/` : plateau en 3D vu par une caméra isométrique fixe, combattants en formes géométriques simples (maquette du prototype), logique traduite de `../combat/combat.js` en GDScript.

![Combo Gel dans la scène Godot](docs/capture_combo.png)

## Lancer

Ouvrir le dossier `game/godot` dans Godot 4.3 ou plus récent, puis lancer la scène principale (F5). Le moteur de rendu est « Compatibilité », pour tourner aussi sur des machines modestes.

Commandes : flèches haut et bas pour choisir, Entrée ou Espace pour valider, Échap pour revenir (jusqu'au héros précédent), flèches gauche et droite pour changer de cible, R pour rejouer à la fin. Une manette fonctionne aussi, par les actions `ui_*` de Godot. À la souris ou au toucher, un clic sur une ligne du menu la valide et un clic sur un slime l'attaque, ou lui lance le sort surligné.

## Architecture

```
game/godot/
  project.godot              fenêtre 960 x 540, filtrage au plus proche, rendu Compatibilité, action « restart » (R)
  scenes/battle.tscn         un seul nœud Node3D : tout le reste est construit par battle_scene.gd
  scripts/
    character_stats.gd       CharacterStats (Resource) : statistiques de base d'un combattant, éditables dans l'inspecteur
    battler.gd               Battler (RefCounted) : un combattant en cours de combat (PV, PM, garde, commande)
    battle_manager.gd        BattleManager (Node) : machine à états du combat, sans affichage ; traduction de combat.js
    rng32.gd                 Rng32 : aléa mulberry32, mêmes tirages que la version JavaScript
    battle_scene.gd          contrôleur : plateau 3D, caméra, entrées, lecture animée des événements
    battler_view.gd          BattlerView : Sprite3D en billboard calé par les pieds, animations de la planche
    battle_fx.gd             BattleFx : gerbes de particules en pixels par élément et par combo (CPUParticles3D)
    battle_audio.gd          BattleAudio : bruitages et musique de combat synthétisés au lancement, sans fichier audio
    battle_hud.gd            BattleHud (CanvasLayer) : interface dessinée en pixels sur un écran logique de 480 x 270
    pixel_font.gd            PixelFont : police bitmap 5 x 7 du prototype JavaScript
  data/                      une ressource .tres par combattant (aren, lyse, kip, slime_e1 à slime_e4)
  assets/                    planches de sprites exportées du prototype JavaScript, et sprites.json (tables d'animation)
  tests/
    test_combat.gd           10 tests de la logique, sans fenêtre
    parity.json              trois combats complets de référence, produits par game/combat/parity.js
    capture.gd               joue un tour au clavier simulé et enregistre des captures
    export_audio.gd          exporte les sons synthétisés en .wav pour les écouter
```

La séparation suit trois couches. Les **données** (`CharacterStats`, en `.tres`) ne bougent pas pendant le combat. La **logique** (`BattleManager` et `Battler`) ne connaît ni la scène ni l'affichage : `resolve_turn()` renvoie une liste d'événements (`attack`, `magic`, `combo`, `guard`, `item`, `ko`, `end`…) avec les mêmes clés qu'en JavaScript. La **présentation** (`battle_scene.gd`, `BattlerView`, `BattleHud`) joue ces événements un par un avec des `await` et des `Tween`, en suivant ses propres valeurs affichées de PV et de PM.

Machine à états : `COMMANDES` (chaque héros vivant choisit Attaque, Magie, Garde ou Potion, puis une cible) → `RÉSOLUTION` (IA des ennemis, tri par Agilité, résolution action par action, combos) → retour à `COMMANDES`, ou `VICTOIRE` ou `DÉFAITE`. Les signaux `state_changed` et `turn_resolved` permettent de brancher d'autres écrans.

## Le rendu 2.5D

- **Repère.** Une case de la grille mesure 1 × 1 sur le plan XZ. La colonne suit +X et la rangée suit +Z, comme `c` et `r` dans `battle.js` ; la zone ennemie couvre les colonnes 0 à 4.
- **Caméra.** Orthographique, placée sur la diagonale de la grille avec une plongée de 30° : une case s'affiche en losange 2:1, exactement comme dans le prototype. La hauteur visible correspond à 270 pixels logiques, si bien qu'un pixel de sprite vaut un pixel du plateau.
- **Sprites.** `Sprite3D` en billboard complet, filtrage au plus proche, `pixel_size` = √2 / 32. Le point d'appui (les pieds) est posé sur le centre de la case par `offset`.
- **Sol.** Les matériaux du sol sont transparents et dessinés avant les sprites (`render_priority` négative), sans écrire de profondeur : l'ombre des sprites, sous la ligne des pieds, n'est jamais coupée par le sol.

## Sensations

- **Impact.** Au coup, la cible passe au blanc une fraction de seconde (`BattlerView.flash`), le jeu marque un arrêt sur image (`Engine.time_scale` presque nul pendant 60 à 120 ms) et l'écran tremble.
- **Particules.** Chaque élément a sa gerbe (braise qui monte, onde qui retombe, rafale qui tourbillonne) et chaque combo la sienne, doublée : cendres, éclats de gel, nuage de vapeur. Les particules sont des carrés de 2 pixels du plateau, pour rester dans le style.
- **Caméra.** Pendant un combo, elle zoome à 72 % sur la cible, puis revient au cadrage de base.
- **Son.** Bruitages (menu, coup, coup lourd, sort, combo, soin, garde, K.-O., victoire, défaite) et une boucle de combat de 8 mesures en La mineur à 140 bpm, synthétisés en code par `BattleAudio`. Pour les écouter hors du jeu : `godot --headless --path game/godot -s res://tests/export_audio.gd -- /dossier`.

## Tests

```
godot --headless --path game/godot --import
godot --headless --path game/godot -s res://tests/test_combat.gd
```

Les 8 tests de `combat.test.js` y sont repris, plus deux contrôles de parité : les tirages de mulberry32 et trois combats complets (graines 7, 42 et 2026) donnent exactement le même journal d'événements qu'en JavaScript. Après une modification des règles côté JavaScript, relancer `node game/combat/parity.js`, puis ce test.

Captures de contrôle (rendu réel, par exemple sous Xvfb) :

```
xvfb-run godot --path game/godot --rendering-driver opengl3 -s res://tests/capture.gd -- /tmp/captures
```

## Limites connues

- **Formes géométriques (2026-12-11).** Le prototype n'affiche plus de sprites : chaque héros est un cylindre surmonté d'une sphère avec un cône pour arme (Aren ambre, Lyse magenta, Kip vert), chaque slime une sphère aplatie bleue avec deux yeux. `BattlerView.setup_shape` les construit et anime les sept actions par le code (penchée, saut, rotation, écrasement, teinte), aux durées des planches. Une lumière directionnelle éclaire les formes, le sol reste sans éclairage. Le portrait de la carte du héros est dessiné de la même façon. Pour revenir aux sprites, rappeler `setup(b.stats.sprite_sheet, kind, phase)` dans `battle_scene.gd` : les planches et les `.tres` sont intacts.
- Planches en réserve : Aren utilise la première version SpriteCook, retenue par Yoh (`assets/hero_aren_spritecook_v1.png`, type `hero_sc1` : 48 x 64, pieds en (24, 61)), dont les 7 animations sont des déplacements et des teintes. La version Pixelwright articulée (`assets/hero_aren_pixelwright.png`, type `hero_pw`) et le sprite SpriteCook natif 48 x 64 (`assets/hero_aren_spritecook.png`, type `hero_tall`) restent dans le dépôt : changer `sheet_kind` et `sprite_sheet` dans `data/aren.tres` pour les essayer.
