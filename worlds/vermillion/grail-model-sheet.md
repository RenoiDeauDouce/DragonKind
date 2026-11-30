# Fiche de modélisation : Grail

Personnage jouable unique. Conçu pour la caméra isométrique et la méthode chibi 3D définies dans `art-direction-3d.md`. Toutes les valeurs sont des cibles de production, à ajuster après le premier essai en jeu.

**Personnage original.** Rien ici ne reprend l'apparence du Grail du jeu de TriLunar. Chaque élément vient des couches du monde : il est tailleur de vif à Trois-Fours, il a dix-neuf ans, il porte le gage du Téphra mort, et ses écailles percent sous les bandes.

## 1. Lecture avant tout

Avant toute modélisation, trois lectures doivent fonctionner. Elles commandent tout le reste.

| Lecture | Test | Critère |
|---|---|---|
| **Silhouette de dessus** | Vue à 30 degrés, contour noir plein, 200 pixels de haut | Le bras droit épais et la bandoulière doivent se distinguer |
| **Silhouette de profil** | Contour noir plein | Reconnaissable sans couleur |
| **Trois couleurs** | Réduire la texture à trois aplats | Il doit rester identifiable |

Si l'une échoue, revoir la forme avant d'ajouter quoi que ce soit.

## 2. Proportions

| Mesure | Valeur |
|---|---|
| Hauteur totale | 1,20 m en unités de jeu |
| Hauteur de tête | 0,40 m, soit trois têtes |
| Largeur d'épaules | 0,55 m, soit une tête et demie |
| Largeur de main | 0,13 m, volontairement large |
| Longueur de pied | 0,17 m, court et épais |
| Ligne des yeux | À 0,18 m du sommet du crâne |

Le cou est court et presque absent : la tête est posée sur les épaules. Les membres sont pleins, sans creux ni saillies musculaires. Aucune facette visible sur la tête, les épaules ni les membres.

## 3. La silhouette, élément par élément

**Ce qui est modélisé**, parce que cela casse le contour :

- Le bras droit, nettement plus épais que le gauche
- La bandoulière et les cinq pastilles de pierre vive
- Le pan avant du tablier de tailleur de vif
- La sacoche de ceinture, sur la hanche gauche
- Trois ou quatre pointes de cheveux, nettes et séparées
- Le revers des bottes
- La lame courbe, portée dans le dos

**Ce qui est peint**, parce que cela ne casse rien :

- Visage entier, yeux, sourcils, bouche
- Boucles, rivets, lacets, coutures
- Brûlures et taches du tablier
- Plis du tissu
- Fil et ébréchures de la lame

## 4. Le bras droit et ses quatre états

C'est la seule asymétrie du personnage et le cœur de son récit. Il se lit de dessus, donc il fonctionne en isométrie.

| État | Quand | Ce qu'on voit | Technique |
|---|---|---|---|
| 1 | Début du jeu | Bandes propres, serrées, du poignet au coude | Texture |
| 2 | Après la deuxième révélation | Bandes effilochées, tachées, un peu desserrées | Texture |
| 3 | Après la quatrième révélation | Écailles qui percent entre les tours de bande | Texture |
| 4 | Dernière partie | Avant-bras draconique assumé, griffes, bandes rompues aux poignets | **Échange de maillage** |

Les états 1 à 3 ne coûtent que de la peinture. Seul l'état 4 demande une seconde version de l'avant-bras, à prévoir dès la topologie : l'avant-bras droit doit être une pièce détachable, séparée au coude par une boucle d'arêtes propre.

Le bras droit est aussi celui qui s'accroche pendant l'étreinte. La main droite doit donc supporter une pose de prise franche, doigts écartés et crispés.

## 5. Palette

| Rôle | Couleur | Surface |
|---|---|---|
| Base, vêtement | Écru sale, chemise de travail | 40 % |
| Base, cuir | Brun moyen, tablier et bottes | 30 % |
| Neutre sombre | Gris-brun, pantalon, sangles | 15 % |
| Chair | Teint hâlé | 10 % |
| **Accent** | Les cinq pierres : rouge, blanc, gris, bleu, noir | 5 % |

Le seul éclat de couleur du personnage est sa bandoulière. C'est voulu : il n'est ni soldat ni noble, il est habillé pour travailler. À l'état 4, l'orangé des écailles devient un second accent, et c'est la seule fois où sa silhouette gagne de la couleur.

Les cheveux sont châtain foncé, en masse pleine, avec un dégradé plus clair aux pointes.

## 6. Budget et topologie

| Poste | Cible |
|---|---|
| Corps, tête et vêtements | 6 000 à 8 000 triangles |
| Avant-bras de rechange, état 4 | 600 triangles |
| Lame courbe | 500 triangles |
| Atlas | Un seul, 1 024 pixels |
| Matériaux | Un seul, plus une carte de relief sur les seules pièces métalliques |

**Topologie.** Quadrangles, avec trois boucles d'arêtes au coude et au genou, quatre à l'épaule et à la hanche. Boucle de séparation nette au coude droit, pour l'échange d'avant-bras. Pas de géométrie pour les yeux ni la bouche. Les mains ont des doigts séparés, index et majeur groupés, pour tenir le budget sans perdre la prise.

**Atlas, répartition indicative du carré de 1 024 :**

| Zone | Place |
|---|---|
| Visage et tête | Un quart supérieur gauche |
| Cheveux | Un huitième |
| Torse, chemise et tablier | Un quart |
| Bras, deux versions du droit | Un huitième |
| Jambes et bottes | Un huitième |
| Bandoulière, pierres, sacoche | Un huitième |
| Lame | Le reste |

Peindre à deux échelles : des aplats contrastés qui tiennent à 200 pixels, et du détail fin qui n'apparaîtra qu'en portrait.

## 7. Squelette

Squelette humanoïde standard, réutilisé par tous les personnages humains du jeu.

| Zone | Os |
|---|---|
| Tronc | Bassin, deux vertèbres, poitrine, cou, tête |
| Bras, par côté | Clavicule, épaule, coude, poignet, trois doigts groupés, pouce |
| Jambes, par côté | Hanche, genou, cheville, pointe de pied |
| Accessoires | Lame dans le dos, pan du tablier, bandoulière |
| Total | Environ 40 |

Les trois os d'accessoires suffisent à donner du mouvement au tablier sans simulation. L'avant-bras de l'état 4 se greffe sur les mêmes os que l'original.

## 8. Animations

Tirées des activités du brief d'origine. Le même jeu sert à tous les personnages humains, sauf les actions propres à Grail.

**Déplacement** : repos, repos long, marche, course, arrêt glissé, saut, chute, réception, roulade, nage, escalade verticale, passage de rebord, glissade sur glace, plané.

**Combat au tour par tour** : garde en attente de tour, avancée et retour en position, attaque d'épée, attaque de capacité, usage d'objet, garde, coup reçu léger, coup reçu lourd, chute, victoire, fuite.

**Pouvoir** : cinq poses de registre, une par espèce, plus la pose de débordement, où le pouvoir part sans lui.

**Étreinte** : saut d'accroche, prise tenue, montée, encaissement, offrande à la Preneuse, chute désarçonnée.

**Divers** : ramasser, parler, s'asseoir, monter à cheval, tenir la barre.

Environ trente-cinq séquences au total, contre quarante dans la version en temps réel. Le tour par tour supprime les enchaînements, les esquives et les annulations, et ajoute les poses d'attente et de transition propres au combat posé. À l'échelle isométrique, huit images par seconde suffisent pour la plupart ; réserver les cadences élevées aux attaques et à l'étreinte.

## 9. Visage

Pas d'animation faciale. Trois textures de visage échangées, toutes rangées dans le même quart d'atlas :

1. Neutre, celle de la quasi-totalité du jeu
2. Effort, pour le combat et l'escalade
3. Douleur, pour le débordement et les coups reçus

En isométrie, le visage fait quarante pixels. Il porte donc par les sourcils et par la masse des cheveux, pas par les yeux.

## 10. Livrables

- Planche de tour de modèle : trois quarts, face, dos, profil
- Vue de dessus, obligatoire, puisque c'est l'angle de jeu
- Les accessoires présentés à part : lame, bandoulière, avant-bras de l'état 4
- Les quatre états du bras droit, côte à côte
- Une capture à 200 pixels de haut, en situation isométrique
- Un test de silhouette en noir plein

## 11. Contrôles avant validation

1. Le contour vu de dessus distingue-t-il le bras droit ?
2. Le personnage reste-t-il lisible à 200 pixels ?
3. Le quart de tour de caméra révèle-t-il un angle bâclé ?
4. Le passage de l'état 1 à l'état 4 se remarque-t-il en jeu, sans gros plan ?
5. Aucune facette visible sur la tête, les épaules ni les membres ?
6. L'atlas tient-il en un seul fichier de 1 024 ?

## Reste à décider

- Rencontres aléatoires ou adversaires visibles sur le terrain (voir combat-system.md).

- Le traitement de la verticalité en isométrie : trois options rangées par coût dans `art-direction-3d.md`.
- Les portraits de dialogue : en 2D peints, ou en rendu du modèle.
