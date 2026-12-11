class_name Battler
extends RefCounted
## Un combattant pendant le combat : ses statistiques de base (CharacterStats) et son état
## (PV, PM, garde, commande du tour). Aucune donnée d'affichage ici : voir BattlerView.

var stats: CharacterStats
var id: StringName
var display_name: String
var side: CharacterStats.Team
var slot: String
var cell: Vector2i
var max_hp: int
var max_mp: int
var hp: int
var mp: int
var attack: int
var defense: int
var magic: int
var agility: int
var spells: PackedStringArray
var items: int
var guarding := false
## Commande du tour : {} tant qu'elle n'est pas choisie, sinon { "type", "spell", "target", ... }.
var command: Dictionary = {}


func _init(data: CharacterStats) -> void:
	stats = data
	id = data.id
	display_name = data.display_name
	side = data.side
	slot = data.slot
	cell = data.cell
	max_hp = data.max_hp
	max_mp = data.max_mp
	hp = data.max_hp
	mp = data.max_mp
	attack = data.attack
	defense = data.defense
	magic = data.magic
	agility = data.agility
	spells = data.spells.duplicate()
	items = data.items


func is_alive() -> bool:
	return hp > 0


func is_hero() -> bool:
	return side == CharacterStats.Team.HERO


func has_command() -> bool:
	return not command.is_empty()
