class_name BattleManager
extends Node
## Machine à états du combat, sans aucun affichage : traduction en GDScript de game/combat/combat.js.
##
## COMMANDES  : chaque héros vivant choisit Attaque, Magie, Garde ou Objet, puis une cible (set_command).
## RÉSOLUTION : les ennemis choisissent leur action, puis toutes les actions sont triées par Agilité
##              décroissante (égalité : héros d'abord, puis ordre de déclaration) et résolues une à une.
##              Deux sorts de héros qui se suivent dans la file, sans action ennemie entre eux et formant
##              une paire de COMBOS, fusionnent en un seul sort plus puissant.
## VICTOIRE / DÉFAITE : quand un camp n'a plus personne debout.
##
## resolve_turn() renvoie la liste des événements du tour (mêmes clés que la version JavaScript) ;
## la scène (battle_scene.gd) les joue ensuite à l'écran. Le gestionnaire ne connaît pas la scène.

signal state_changed(new_state: State)
signal turn_resolved(events: Array)

enum State { COMMANDS, RESOLVE, VICTORY, DEFEAT }

## Sorts : élément, coût en PM, puissance (multiplie la Magie).
const SPELLS := {
	"braise": { "name": "BRAISE", "element": "braise", "cost": 6, "power": 1.6 },
	"eau": { "name": "ONDE", "element": "eau", "cost": 6, "power": 1.5 },
	"vent": { "name": "RAFALE", "element": "vent", "cost": 5, "power": 1.4 },
}
## Combos : paire d'éléments triée par ordre alphabétique -> nom du sort fusionné (puissance x COMBO_MULT).
const COMBOS := {
	"braise+vent": "TEMPÊTE DE CENDRES",
	"eau+vent": "GEL",
	"braise+eau": "VAPEUR",
}
const COMBO_MULT := 1.8
const POTION_HEAL := 40

var state: State = State.COMMANDS
var turn := 1
var heroes: Array[Battler] = []
var enemies: Array[Battler] = []
var all: Array[Battler] = []
var log: Array[Dictionary] = []
var _rng: Rng32


static func combo_key(a: String, b: String) -> String:
	var pair := [a, b]
	pair.sort()
	return "%s+%s" % pair


## Prépare un combat. À graine égale, le combat se déroule comme dans la version JavaScript.
func setup(hero_stats: Array[CharacterStats], enemy_stats: Array[CharacterStats], seed: int = 1) -> void:
	_rng = Rng32.new(seed if seed != 0 else 1)
	heroes.clear()
	enemies.clear()
	for s in hero_stats:
		heroes.append(Battler.new(s))
	for s in enemy_stats:
		enemies.append(Battler.new(s))
	all.assign(heroes + enemies)
	turn = 1
	log.clear()
	_set_state(State.COMMANDS)


func get_battler(id: StringName) -> Battler:
	for b in all:
		if b.id == id:
			return b
	return null


func living(side: CharacterStats.Team) -> Array[Battler]:
	var out: Array[Battler] = []
	for b in all:
		if b.side == side and b.is_alive():
			out.append(b)
	return out


func living_heroes() -> Array[Battler]:
	return living(CharacterStats.Team.HERO)


func living_enemies() -> Array[Battler]:
	return living(CharacterStats.Team.ENEMY)


func pending_heroes() -> Array[Battler]:
	var out: Array[Battler] = []
	if state != State.COMMANDS:
		return out
	for h in living_heroes():
		if not h.has_command():
			out.append(h)
	return out


func is_ready() -> bool:
	return state == State.COMMANDS and pending_heroes().is_empty()


## Commande d'un héros : { "type": "attack" | "magic" | "guard" | "item", "spell": StringName, "target": StringName }.
## Renvoie false (et ne change rien) si la commande est impossible.
func set_command(hero_id: StringName, cmd: Dictionary) -> bool:
	var h := get_battler(hero_id)
	if h == null or not h.is_hero() or not h.is_alive() or state != State.COMMANDS:
		push_warning("Commande impossible pour %s" % hero_id)
		return false
	if cmd.get("type") == "magic":
		var sp := str(cmd.get("spell", ""))
		if not SPELLS.has(sp) or not h.spells.has(sp):
			push_warning("%s ne connaît pas %s" % [h.display_name, sp])
			return false
		if h.mp < SPELLS[sp].cost:
			push_warning("PM insuffisants")
			return false
	if cmd.get("type") == "item" and h.items <= 0:
		push_warning("Plus d'objet")
		return false
	h.command = cmd.duplicate()
	if h.command.has("spell"):
		h.command.spell = str(h.command.spell)
	return true


func clear_command(hero_id: StringName) -> void:
	var h := get_battler(hero_id)
	if h:
		h.command = {}


## Dégâts = max(1, stat x puissance - Défense / 2) x aléa [0,9 ; 1,1], divisés par deux si la cible est en garde.
func damage(stat: float, power: float, target: Battler) -> int:
	var d := maxf(1.0, stat * power - target.defense / 2.0) * (0.9 + _rng.next_float() * 0.2)
	if target.guarding:
		d /= 2.0
	return maxi(1, roundi(d))


## Cible de remplacement : si la cible est tombée, l'adversaire vivant le plus proche sur la grille.
func retarget(actor: Battler, target_id: StringName) -> Battler:
	var t := get_battler(target_id)
	if t and t.is_alive():
		return t
	var foes := living_enemies() if actor.is_hero() else living_heroes()
	if foes.is_empty():
		return null
	var ref := t if t else actor
	var best: Battler = null
	var best_d := 1 << 30
	for f in foes: # le premier des plus proches l'emporte, comme le tri stable de la version JavaScript
		var d := absi(f.cell.x - ref.cell.x) + absi(f.cell.y - ref.cell.y)
		if d < best_d:
			best_d = d
			best = f
	return best


## IA des ennemis : attaque (70 %), attaque lourde (20 %), garde (10 %), sur un héros vivant au hasard.
func choose_enemy_commands() -> void:
	for e in living_enemies():
		var hs := living_heroes()
		var roll := _rng.next_float()
		var target := hs[int(floor(_rng.next_float() * hs.size()))]
		if roll < 0.7:
			e.command = { "type": "attack", "skill": "slam", "target": target.id }
		elif roll < 0.9:
			e.command = { "type": "attack", "skill": "spikes", "power": 1.4, "target": target.id }
		else:
			e.command = { "type": "guard" }


## File d'actions : Agilité décroissante ; égalité : héros d'abord, puis ordre de déclaration.
func build_queue() -> Array[Battler]:
	var entries := []
	for b in all:
		if b.is_alive() and b.has_command():
			entries.append({ "b": b, "n": entries.size() })
	entries.sort_custom(func(x, y):
		if x.b.agility != y.b.agility:
			return x.b.agility > y.b.agility
		var xh := 0 if x.b.is_hero() else 1
		var yh := 0 if y.b.is_hero() else 1
		if xh != yh:
			return xh < yh
		return x.n < y.n)
	var out: Array[Battler] = []
	for e in entries:
		out.append(e.b)
	return out


## Résout le tour entier et renvoie les événements, dans l'ordre où la scène doit les jouer.
func resolve_turn() -> Array[Dictionary]:
	var ev: Array[Dictionary] = []
	if not is_ready():
		push_warning("Toutes les commandes ne sont pas choisies")
		return ev
	_set_state(State.RESOLVE)
	ev.append({ "type": "turn", "turn": turn })
	choose_enemy_commands()
	# La garde prend effet dès le début du tour, quel que soit l'ordre.
	for b in all:
		b.guarding = b.is_alive() and b.command.get("type") == "guard"
	var queue := build_queue()
	ev.append({ "type": "order", "ids": queue.map(func(b): return b.id) })

	var k := 0
	while k < queue.size():
		var a := queue[k]
		k += 1
		if not a.is_alive():
			continue
		var cmd := a.command
		match cmd.get("type"):
			"guard":
				ev.append({ "type": "guard", "actor": a.id })
				continue
			"item":
				var t := get_battler(cmd.get("target", &""))
				if t == null or not t.is_alive():
					t = a
				var heal := mini(POTION_HEAL, t.max_hp - t.hp)
				t.hp += heal
				a.items -= 1
				ev.append({ "type": "item", "actor": a.id, "target": t.id, "heal": heal, "hp": t.hp })
				continue
			"magic":
				var sp: Dictionary = SPELLS[cmd.spell]
				if a.mp < sp.cost:
					ev.append({ "type": "fizzle", "actor": a.id })
					continue
				# Combo : le sort suivant de la file est un sort de héros compatible, sans ennemi entre les deux.
				var nx: Battler = queue[k] if k < queue.size() else null
				var combo_name := ""
				if nx and nx.is_alive() and nx.is_hero() and nx.command.get("type") == "magic" \
						and nx.mp >= SPELLS[nx.command.spell].cost:
					combo_name = COMBOS.get(combo_key(sp.element, SPELLS[nx.command.spell].element), "")
				if combo_name != "":
					var sp2: Dictionary = SPELLS[nx.command.spell]
					a.mp -= sp.cost
					nx.mp -= sp2.cost
					var t := retarget(nx, nx.command.get("target", &""))
					if t == null:
						break
					var dmg := damage((a.magic + nx.magic) / 2.0, ((sp.power + sp2.power) / 2.0) * COMBO_MULT, t)
					t.hp = maxi(0, t.hp - dmg)
					ev.append({ "type": "combo", "actors": [a.id, nx.id], "spells": [cmd.spell, nx.command.spell],
						"name": combo_name, "target": t.id, "damage": dmg, "hp": t.hp })
					if not t.is_alive():
						ev.append({ "type": "ko", "target": t.id })
					k += 1 # le second sort est consommé par la fusion
				else:
					a.mp -= sp.cost
					var t := retarget(a, cmd.get("target", &""))
					if t == null:
						break
					var dmg := damage(a.magic, sp.power, t)
					t.hp = maxi(0, t.hp - dmg)
					ev.append({ "type": "magic", "actor": a.id, "spell": cmd.spell, "name": sp.name,
						"target": t.id, "damage": dmg, "hp": t.hp })
					if not t.is_alive():
						ev.append({ "type": "ko", "target": t.id })
			_:
				var t := retarget(a, cmd.get("target", &""))
				if t == null:
					break
				var dmg := damage(a.attack, cmd.get("power", 1.0), t)
				t.hp = maxi(0, t.hp - dmg)
				ev.append({ "type": "attack", "actor": a.id, "skill": cmd.get("skill", "strike"),
					"target": t.id, "damage": dmg, "hp": t.hp })
				if not t.is_alive():
					ev.append({ "type": "ko", "target": t.id })
		if _end_check(ev):
			break

	for b in all:
		b.command = {}
		b.guarding = false
	if state == State.RESOLVE and not _end_check(ev):
		turn += 1
		_set_state(State.COMMANDS)
	log.append_array(ev)
	turn_resolved.emit(ev)
	return ev


func _end_check(ev: Array[Dictionary]) -> bool:
	if state == State.VICTORY or state == State.DEFEAT:
		return true
	if living_enemies().is_empty():
		_set_state(State.VICTORY)
		ev.append({ "type": "end", "result": "victory" })
		return true
	if living_heroes().is_empty():
		_set_state(State.DEFEAT)
		ev.append({ "type": "end", "result": "defeat" })
		return true
	return false


func _set_state(s: State) -> void:
	state = s
	state_changed.emit(s)
