# Notes d'intention : modélisation 3D

Établi d'après quatre images d'intention fournies par l'auteur le 2026-11-29. Elles tranchent la piste de production et les proportions ; le reste est déduit et reste à valider.

## Ce que les quatre images décident

| Image | Ce qu'elle apporte | Statut |
|---|---|---|
| Héros chibi très abouti, sous filigrane de banque d'images | L'allure visée : grosse tête, corps court, armure partielle, un accent de couleur vive | Référence de **sensation** seulement. Elle est sous filigrane et ne peut servir de base. Voir la mise en garde plus bas. |
| Chibi bleu et noir, avec maillage et atlas apparents | La **recette technique** : très peu de polygones, un seul atlas peint qui contient le visage | Retenu comme méthode |
| Épéiste isométrique sur un cube d'herbe | La **présentation** : vue isométrique, personnage posé sur une tuile | Ambigu : cette image est en pixel art. Voir la question ouverte. |
| Tour de modèle d'un garçon aux cheveux blancs, épée et bouclier à part | Le **livrable** : trois quarts, face, dos, et les accessoires présentés séparément | Retenu comme format |

**Décisions acquises.** La production est en chibi 3D. Les proportions sont chibi, et non les proportions trapues que je recommandais. Je note que vous avez tranché contre mon avis, ce qui clôt la question.

## Spécification du personnage

**Proportions.** Trois têtes de haut. La tête fait environ un tiers de la hauteur totale, les mains sont larges, les pieds courts et épais. Les épaules ne dépassent pas une tête et demie de large.

**Visage.** Peint dans la texture, sans géométrie : pas de globes oculaires, pas de bouche modélisée. Les sourcils et les yeux portent toute l'expression.

**Cheveux.** Une forme pleine, en blocs taillés, jamais de mèches séparées. C'est la pièce qui distingue le plus vite deux personnages, donc elle doit être interchangeable.

**Budget technique.**

| Élément | Cible |
|---|---|
| Corps complet | 1 500 à 3 000 triangles |
| Arme ou accessoire | 100 à 400 triangles |
| Texture | Un seul atlas de 512 pixels, peint à la main, visage compris |
| Matériau | Un seul, sans carte de relief ni de rugosité |

Un atlas de 512 pixels suffit à cette échelle et divise par quatre le temps de peinture par rapport à 1 024. Passer à 1 024 seulement pour Grail et les sept dragons.

**Livrable par personnage.** Une planche de tour de modèle : trois quarts, face, dos, accessoires présentés à part.

## La méthode modulaire

C'est elle qui rend le projet tenable pour une personne seule.

1. **Un corps de base**, modélisé et articulé une seule fois.
2. **Un squelette unique**, donc toutes les animations se réutilisent d'un personnage à l'autre.
3. **Les variantes se font par la texture**, en repeignant l'atlas, et par l'échange de la chevelure.
4. **Deux gabarits de corps seulement** : un humain et un plus petit pour les Eyrins et les Susurs.

Avec cette méthode, le premier personnage coûte cher et les suivants coûtent peu. Le travail à faire une fois est le corps, le squelette et le jeu d'animations ; le reste est une affaire de peinture.

## Grail

L'allure du héros de l'image sous filigrane, cheveux bruns en pointes, écharpe rouge, tunique bleue et épaulières d'argent, est devenue un passe-partout du jeu mobile. Je propose de garder ses qualités, à savoir la lisibilité et l'accent de couleur vive, et de tirer tout le reste de notre monde.

| Élément | Proposition | D'où cela vient |
|---|---|---|
| Métier avant l'aventure | Tablier de cuir de tailleur de vif, brûlé par endroits | Il est élevé dans la boutique de Bess, à Trois-Fours |
| Accent de couleur | Les cinq pierres vives, en pastilles sur une bandoulière : rouge, blanche, grise, bleue, noire | C'est son inventaire, visible sur lui |
| Les avant-bras | Bandes de tissu, des poignets aux coudes | Il croit cacher des brûlures ; ce sont ses premières écailles |
| Pas d'armure | Vêtements de travail, pas de plaques | Il n'est ni soldat ni chevalier |
| L'arme | Une lame courbe, large et lourde, d'un seul tenant | Reprise du dessin d'origine |
| Silhouette | Asymétrique : la bandoulière d'un côté, la lame de l'autre | Un personnage doit se reconnaître à son contour |

**Évolution visible.** Les bandes se défont à mesure que l'histoire avance, et laissent voir les écailles. C'est la seule transformation du personnage, et elle suit les cinq révélations de la trame. Techniquement, cela se fait en repeignant l'atlas : trois ou quatre états, sans toucher au modèle.

## Les sept dragons

Ils échappent à la méthode modulaire et constituent le gros du travail de modélisation.

- **Vouivres et drakes** sont des créatures ordinaires : un gabarit chacun, décliné par la texture selon les cinq espèces.
- **Les sept dragons vrais** sont des personnages à part entière. Un modèle par dragon, avec un budget plus élevé, autour de dix mille triangles et un atlas de 1 024.
- **L'étreinte** impose une contrainte forte : Grail s'accroche, grimpe et tient sur le corps du dragon. Il faut donc que chaque dragon ait des prises nettes, crêtes, écailles saillantes, cornes, et une échelle qui rende l'escalade crédible, soit au moins quinze fois la taille de Grail.

## Question ouverte

**La vue.** Votre troisième image est en pixel art isométrique, alors que les trois autres portent sur la 3D. J'y vois deux lectures possibles, et je ne sais pas laquelle est la vôtre :

1. **La caméra.** Vous voulez une vue isométrique, obtenue en 3D. C'est économique, puisqu'une caméra fixe évite d'avoir à soigner les angles, mais cela cadre mal avec le combat en trois temps de la planche « Spiral Cut » et avec la verticalité des décors.
2. **La présentation.** C'est le personnage posé sur une tuile qui vous intéresse, comme façon de présenter un modèle, et la caméra du jeu reste à décider.

Dites-moi laquelle, et j'écris la spécification de caméra et de niveaux qui en découle.

## Ce qui reste en attente

- Le combat : en temps réel, comme le brief le demandait, ou à l'arrêt.
- Les animaux debout : personnages secondaires ou peuple à part.
- L'allègement de la bible, proposé et pas encore tranché.
