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

## L'entre-deux (deuxième passe, 2026-11-29)

L'auteur a ensuite précisé sa cible avec trois images : le modèle anguleux à maillage apparent, l'illustration très détaillée sous filigrane, et un modèle chibi lisse et rond. La consigne : modéliser comme le troisième, avec le niveau de détail du deuxième, en trouvant le milieu.

**Mise en garde.** Le troisième modèle est celui d'un personnage de jeu connu, immédiatement reconnaissable. Il sert de repère technique, pour les proportions, le lissage et la lisibilité. Son habillement, sa coiffure et sa silhouette ne doivent pas être repris.

### La règle des trois niveaux

C'est elle qui tranche l'entre-deux, élément par élément.

| Niveau | Ce qui le porte | Exemples |
|---|---|---|
| **La silhouette** | La géométrie | Épaulières, écharpe, sacoches, pointes de cheveux, arme |
| **La matière et le contraste** | La texture peinte | Cuir contre métal, usure, salissures, plis de tissu |
| **Le petit détail** | La texture seule | Boucles, coutures, rivets, lacets, visage |

**Le seuil.** Tout ce qui, à l'échelle du personnage, mesure moins de trois centimètres est peint et non modélisé. Une boucle de ceinture est peinte ; une sacoche qui dépasse du corps est modélisée.

**Le lissage.** C'est la différence principale entre le modèle anguleux et la cible. Aucune facette ne doit se voir sur la tête, les épaules ni les membres : les formes sont rondes et pleines. C'est ce qui coûte des polygones, et c'est là qu'il faut les dépenser.

### Budget technique révisé

| Élément | Cible | Remarque |
|---|---|---|
| Grail | 6 000 à 8 000 triangles | Le seul personnage à ce niveau |
| Personnage secondaire | 3 000 à 4 000 triangles | Les vingt personnages de la couche 12 |
| Figurant | 1 500 à 2 500 triangles | Foule, gardes, mineurs |
| Arme ou accessoire | 300 à 800 triangles | Présenté séparément |
| Texture, Grail | Un atlas de 1 024 pixels | Visage compris |
| Texture, les autres | Un atlas de 512 pixels | |
| Matériaux | Un seul par personnage | Couleur peinte, plus une carte de relief sur les seules pièces de métal |
| Ombrage | Doux, à bandes larges | Pas de rendu physique réaliste |

Ces chiffres doublent ceux de ma première passe, qui visaient le modèle anguleux. C'est le prix du lissage, et il reste modeste.

### Grail, élément par élément

| Élément | Modélisé | Peint |
|---|---|---|
| Tête et visage | Volume lisse, oreilles | Yeux, sourcils, bouche, rougeur des joues |
| Cheveux | Mèches en blocs ronds, trois ou quatre pointes nettes | Dégradé de la racine aux pointes |
| Tablier de tailleur de vif | Le pan qui pend devant | Brûlures, taches, coutures |
| Bandoulière à pierres | La sangle et les cinq pastilles | Les couleurs des cinq pierres, les attaches |
| Bandes aux avant-bras | L'épaisseur de l'enroulement | Les tours de bande, l'usure, puis les écailles qui apparaissent |
| Ceinture et sacoche | La sacoche | Boucles, rivets, lanières |
| Bottes | Le volume, le revers | Lacets, semelle, boue |
| Lame courbe | Entièrement | Le fil, les ébréchures |

**Les quatre états de Grail** se font tous en repeignant l'atlas, sans toucher au modèle : bandes intactes, bandes effilochées, premières écailles visibles, écailles installées.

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
- **Les sept dragons vrais** sont des personnages à part entière. Un modèle par dragon, autour de quinze mille triangles et un atlas de 2 048, puisqu'ils occupent l'écran entier pendant l'étreinte.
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

## Caméra isométrique (tranché le 2026-11-29)

**Réglage.** Caméra orthographique, inclinée de 30 degrés, orientée à 45 degrés, rotation du joueur par quarts de tour. L'orthographie est ce qui donne la lecture en tuiles ; une caméra en perspective, même inclinée pareil, ne produit pas le même effet.

**Taille à l'écran.** À une distance de jeu normale, un personnage de trois têtes occupe environ 200 pixels de haut sur un écran de 1080. Son visage en fait 40, et un détail de moins de 5 pixels est invisible.

### Trois conséquences

**1. On voit le dessus des personnages.** C'est la particularité de l'isométrie, et elle renverse les priorités. Les épaules, le dessus de la tête et la coiffure portent toute la reconnaissance ; le visage ne se voit presque pas. Un personnage doit donc être identifiable par sa silhouette vue de haut.

**2. Le détail fin ne sert à rien en jeu.** Les coutures, les boucles et les rivets disparaissent. Ils gardent leur utilité dans les portraits de dialogue et les gros plans, pas ailleurs. La texture doit donc être lisible à deux échelles : de grands aplats contrastés qui tiennent à 200 pixels, et du détail fin qui n'apparaît qu'en gros plan.

**3. La rotation par quarts de tour impose les quatre côtés.** Aucun angle ne peut être bâclé, mais l'animation faciale devient inutile : l'expression passe par la pose et par deux ou trois textures de visage interchangeables.

### Budget ajusté

Les chiffres de la passe précédente restent valables : ils donnent de la marge pour les gros plans et les portraits. Deux économies s'ajoutent, propres à l'isométrie.

| Poste | Économie |
|---|---|
| Animation faciale | Supprimée. Textures de visage échangées à la place. |
| Dessous des pieds, intérieur des manches, plante des mains | Non modélisés, jamais vus |
| Ombres portées | Une tache douce projetée suffit pour les figurants |

### Une tension à régler

Notre monde est vertical : les Mille Piliers, les gouffres, les parois à escalader. Or l'isométrie supporte mal la verticalité, parce que les étages se masquent les uns les autres. Trois réponses possibles, par ordre de coût :

1. **Effacer les obstacles** entre la caméra et le personnage, par transparence. C'est la solution la plus courante et la moins chère.
2. **Découper les niveaux par paliers**, avec un changement de hauteur de caméra au passage d'un étage.
3. **Limiter la verticalité au décor**, en gardant le jeu sur un seul plan.

Je recommande la première, et de réserver la troisième aux chapitres qui s'y prêtent. À trancher avant de dessiner le moindre niveau.

## La caméra, deuxième passe : Breath of Fire IV

L'auteur indique le 2026-11-30 que la caméra s'inspire de Breath of Fire IV. Cette référence corrige le diagnostic que j'avais posé plus haut.

**Ce que j'avais dit à tort.** J'avais présenté les Mille Piliers comme incompatibles avec l'isométrie, parce que les piliers se masquent. C'est faux : notre caméra tourne déjà par quarts de tour, et c'est exactement le mécanisme par lequel ce jeu résout l'occultation. Le joueur tourne pour voir derrière. Breath of Fire III, son prédécesseur, utilisait même la rotation comme ressort de jeu, pour trouver des objets et des leviers cachés derrière le décor.

**Ce que la référence confirme.** Caméra orthographique rotative, sans inclinaison réglable, sur des décors en 3D simple, dont la richesse vient de la peinture des textures et d'un éclairage précalculé plutôt que de la géométrie. C'est précisément notre méthode : peu de polygones, beaucoup de peinture.

**Ce qu'elle nous apprend en négatif.** Les critiques de l'époque reprochaient deux choses à ce jeu, et ce sont nos deux risques :

1. **Les quarts de tour manquent de précision** dans les environnements serrés. Nos niveaux doivent donc rester lisibles depuis les quatre angles, sans couloir étroit dont la lecture dépendrait d'un angle intermédiaire.
2. **On se perd, surtout en ville.** Une ville dense vue de quatre angles désoriente. Il faut des repères hauts et uniques, visibles de partout : le mât d'offrande à Cime-aux-Tambours, les cheminées de Trois-Fours, la tour de signaux de Hauteporte.

**Les Mille Piliers, résolus.** La région se joue en isométrie à trois conditions : le jeu se déroule sur la canopée, c'est-à-dire les sommets et les ponts, les gouffres servant de profondeur lisible et non de terrain ; chaque pilier jouable porte un repère unique ; et les descentes dans les gouffres sont des zones séparées, avec leur propre hauteur de caméra. Aucune retouche de la couche 1 n'est nécessaire.

**Le plané du Nimbe.** Il reste lisible si le point de départ et le point d'arrivée sont visibles ensemble dans le cadre. Cela contraint la portée du plané, pas la caméra.
