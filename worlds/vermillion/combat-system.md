# Système de combat

Tranché le 2026-11-30 : combat à l'arrêt, au tour par tour, dans la veine de Breath of Fire IV. Les rencontres se jouent sur le terrain lui-même, en caméra isométrique rotative, sans écran de combat séparé.

## Ce que cette décision coûte, et pourquoi elle vaut le coup

**Elle s'écarte du brief d'origine**, qui demandait « l'action avant tout », et la planche « Spiral Cut » décrivait un enchaînement en temps réel. C'est le plus grand écart du projet depuis le départ, et il doit être assumé : ce n'est plus un jeu d'action, c'est un jeu d'aventure au combat réfléchi.

**Ce qui est conservé.** Les activités du brief restent au programme, mais hors combat : courir, grimper, chevaucher, naviguer, dévaler une avalanche, courir sur la glace, déjouer des pièges. L'action vit dans l'exploration et dans les énigmes à pierre vive ; la réflexion vit dans les combats. La planche « Spiral Cut » devient une animation d'attaque, plus un schéma de contrôle.

**Ce qu'on y gagne.** Pour une personne seule, le tour par tour est beaucoup moins coûteux : pas de détection de collision fine, pas de fenêtres d'annulation, pas d'équilibrage image par image. Et surtout, il rend les sept étreintes meilleures, comme la suite l'explique.

## Combat ordinaire

**Équipe.** Trois combattants en ligne, d'autres en réserve, échangeables en cours de combat sans perdre son tour. C'est ce qui donne un rôle aux personnages de la couche 12 : Rikk, Siss ou une héritière se battent aux côtés de Grail selon le chapitre.

**Deux ressources.**

| Ressource | Rôle |
|---|---|
| Points de vie | Classiques, par personnage |
| Points d'éclat | Réserve commune à l'équipe, alimentée par les éclats de pierre vive portés |

Les points d'éclat remplacent la magie. Ils se dépensent pour les capacités et pour les registres de Grail, et ils se rechargent en achetant des éclats chez un tailleur de vif, jamais en dormant. Une équipe à sec doit frapper à l'épée.

**Commandes.** Attaquer, capacité, objet, garde, échanger, fuir.

**La pierre vive en combat.** Chaque personnage porte jusqu'à cinq éclats, un par espèce. Un éclat équipé donne une capacité et modifie les dégâts subis : la pierre blanche protège du feu, la rouge du froid, et ainsi de suite. Changer d'éclat coûte un tour. C'est le cœur tactique du jeu ordinaire.

## Les cinq registres de Grail

Chaque registre acquis devient une commande, payée en points d'éclat.

| Registre | En combat | Coût |
|---|---|---|
| Kuln | Embrase une zone, dégâts persistants | Moyen |
| Vask | Fige une cible, lui fait perdre son tour | Moyen |
| Immel | Onde de choc, brise les gardes et les armures | Élevé |
| Tesk | Foudre sur plusieurs cibles | Élevé |
| Alve | Entrave, empêche la fuite et les échanges | Faible |

**La règle de la pierre s'applique en combat.** Employer un registre près d'un éclat de la même espèce double l'effet et risque de faire éclater l'éclat ; près d'un éclat d'une autre espèce, le registre faiblit. Les adversaires équipés de pierres mêlées, ceux de Rusk notamment, éteignent donc les registres : contre eux, il faut l'épée.

## Les trois coûts, au tour par tour

Ils étaient conçus pour du temps réel et se traduisent mieux encore ici.

**le débordement.** Une jauge monte à chaque usage d'un registre et à chaque coup reçu. Pleine, elle agit seule au tour suivant : registre tiré au sort, cible tirée au sort, alliés compris. Elle redescend si Grail passe un tour sans pouvoir. C'est un compte à rebours que le joueur gère, et non un accident.

**La trace.** Chaque registre employé augmente la fréquence des rencontres et le niveau d'équipement des chasseurs de la Compagnie dans la région. Un joueur qui traverse un chapitre à l'épée croise des gardes ordinaires ; un joueur qui use du pouvoir croise des compagnies équipées contre lui. C'est la progression des adversaires au rythme du héros, rendue lisible.

**La dette.** Après avoir appelé un dragon, Grail porte le malus de l'espèce pendant un nombre fixe de combats, à l'image du caractère du dragon. Les cinq malus définis en couche 9 se lisent directement comme des règles de tour.

## L'Étreinte

C'est le combat contre un dragon vrai : un type de rencontre à part, avec ses propres règles.

**Principe.** Le dragon ne peut pas être vaincu aux points de vie. La barre à vider est une **barre de prise** : elle monte quand Grail respecte le caractère du dragon, elle retombe quand il l'enfreint. Le combat se gagne en comprenant la règle, pas en frappant plus fort.

**Les sept épreuves**, tirées des caractères de la couche 8 et traduites en règles de commande :

| Dragon | Caractère | Règle du combat |
|---|---|---|
| Vieille-Braise, le Fanal | Rancunier | Tout dégât infligé revient, doublé, trois tours plus tard. La prise monte en gardant et en encaissant, jamais en attaquant. |
| L'Aïeul des Cimes | Orgueilleux | Un tour où Grail inflige plus que le dragon annule toute la prise. Il faut rester en dessous, tour après tour. |
| La Preneuse | Possessif | Elle prend un objet par tour. La prise ne monte que les tours où Grail lui en offre un de lui-même. |
| L'Entier | Intransigeant | Les demi-mesures échouent : une garde, un objet ou une attaque partielle remettent la prise à zéro. Chaque tour doit être un engagement complet. |
| La Retenue, Blanc-Silence | Scrupuleux | Le dragon annonce une suite de commandes au premier tour. La prise ne monte que si Grail la répète exactement. C'est une épreuve de mémoire. |

**Pourquoi c'est meilleur ainsi.** En temps réel, ces épreuves auraient été des contraintes de doigté. Au tour par tour, ce sont des règles à comprendre, donc des énigmes. Le joueur qui a écouté le Diseur réciter la Trêve gagne contre la Retenue ; celui qui n'a pas écouté doit retourner l'entendre. Le récit et la mécanique se rejoignent.

**Échec.** Prise à zéro trois fois : Grail est désarçonné et le combat recommence. Aucune mort, aucun écran de fin.

## Interface

Reprise de la grammaire des références : noms des adversaires en haut à droite, points de vie et points d'éclat de l'équipe en bas, le tout posé sur le terrain sans écran séparé. Les noms d'adversaires portent l'humour du monde, comme dans les références : c'est là que les jeux de mots trouvent leur place.

Un indicateur de rotation de caméra reste affiché en permanence, en exploration comme en combat.

## Conséquences pour la production

**Ce qui disparaît.** Détection de collision des armes, fenêtres d'enchaînement, annulation de coup, équilibrage image par image.

**Ce qui apparaît.** Une machine de tour de jeu, une file d'initiative, un système d'états, et la table des cinq éclats contre les cinq types de dégâts.

**Les animations de Grail**, révisées : au lieu de trois coups enchaînés et d'esquives, il faut une attaque, une attaque de capacité, cinq poses de registre, une garde, un coup reçu, une victoire, une chute, et les cinq poses d'étreinte. Le détail est dans `grail-model-sheet.md`.

## Deux règles tranchées le 2026-11-30

**Adversaires visibles sur le terrain**, et non rencontres aléatoires. Ils patrouillent, on peut les contourner, les surprendre dans le dos pour ouvrir le combat avec un tour d'avance, ou se faire surprendre. C'est ce qui rend la trace lisible : quand Grail a usé de ses registres, le joueur voit littéralement les patrouilles se multiplier et changer d'équipement sur la carte. La pression devient visible au lieu d'être un chiffre caché.

**Points d'éclat communs à l'équipe.** Équiper les éclats est donc une seule décision, prise pour le groupe, et non cinq décisions séparées. Cela allège l'interface, rend les échanges de combattants plus intéressants, puisque la réserve ne change pas, et donne du poids à l'achat chez le tailleur de vif.
