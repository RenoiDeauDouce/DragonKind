class_name CharacterStats
extends Resource
## Données d'un combattant : statistiques de base, sans aucun état de combat.
## Une ressource .tres par combattant (data/), éditable dans l'inspecteur de Godot.
## Mêmes champs que game/combat/stats.js côté JavaScript.

enum Team { HERO, ENEMY }

@export var id: StringName
@export var display_name := ""
@export var side: Team = Team.HERO
## Emplacement sur le plateau : H1 à H4 pour les héros, E1 à E4 pour les ennemis.
@export var slot := ""
## Case (colonne, rangée) de la grille 10 x 8, pour choisir la cible de remplacement.
@export var cell := Vector2i.ZERO

@export_group("Statistiques")
@export var max_hp := 100
@export var max_mp := 0
@export var attack := 10
@export var defense := 5
@export var magic := 0
@export var agility := 10
@export var spells := PackedStringArray()
@export var items := 0

@export_group("Apparence")
## Planche de sprites : une rangée par animation (voir BattlerView.ANIMS).
@export var sprite_sheet: Texture2D
## Format de la planche (BattlerView.SHEETS) ; vide : « hero » pour un héros, « slime » pour un ennemi.
@export var sheet_kind := ""
@export var portrait: Texture2D
