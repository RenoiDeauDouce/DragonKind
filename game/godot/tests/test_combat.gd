extends SceneTree
## Tests de la logique de combat (BattleManager), sans fenêtre :
##   godot --headless --path game/godot -s res://tests/test_combat.gd
## Reprend les tests de game/combat/combat.test.js, puis vérifie que trois combats complets donnent
## exactement le même journal que la version JavaScript (tests/parity.json, produit par game/combat/parity.js).

var _passed := 0
var _failed := 0
var _managers: Array[BattleManager] = []


func _initialize() -> void:
	_run("ordre par agilité décroissante", _test_order)
	_run("égalité : héros d'abord, puis ordre des cases", _test_ties)
	_run("cible morte : redirection vers l'ennemi vivant le plus proche", _test_retarget)
	_run("combo : deux sorts compatibles consécutifs fusionnent", _test_combo)
	_run("combo cassé par une action ennemie entre les deux sorts", _test_combo_broken)
	_run("fin de combat : victoire", _test_victory)
	_run("fin de combat : défaite", _test_defeat)
	_run("même graine, même combat", _test_determinism)
	_run("mulberry32 : mêmes tirages que la version JavaScript", _test_rng_parity)
	_run("trois combats complets identiques à la version JavaScript", _test_full_parity)
	print("%d tests réussis, %d en échec" % [_passed, _failed])
	for m in _managers: # BattleManager est un Node : à libérer à la main hors de l'arbre
		m.free()
	quit(1 if _failed > 0 else 0)


func _run(label: String, fn: Callable) -> void:
	var err: String = fn.call()
	if err == "":
		_passed += 1
		print("ok - " + label)
	else:
		_failed += 1
		print("ÉCHEC - %s : %s" % [label, err])


# ---- Fabriques de données (équivalents de H() et E() du test JavaScript) ----

func _hero(id: String, o: Dictionary = {}) -> CharacterStats:
	var s := CharacterStats.new()
	s.id = id
	s.display_name = id.to_upper()
	s.side = CharacterStats.Team.HERO
	s.max_hp = o.get("hp", 100)
	s.max_mp = o.get("mp", 50)
	s.attack = o.get("atk", 10)
	s.defense = o.get("def", 5)
	s.magic = o.get("mag", 10)
	s.agility = o.get("agi", 10)
	s.spells = PackedStringArray(["braise", "eau", "vent"])
	s.items = 1
	return s


func _enemy(id: String, o: Dictionary = {}) -> CharacterStats:
	var s := CharacterStats.new()
	s.id = id
	s.display_name = "SLIME"
	s.side = CharacterStats.Team.ENEMY
	s.max_hp = o.get("hp", 60)
	s.attack = o.get("atk", 10)
	s.defense = o.get("def", 5)
	s.agility = o.get("agi", 5)
	s.cell = Vector2i(o.get("c", 0), o.get("r", 0))
	return s


func _battle(heroes: Array, enemies: Array, seed: int) -> BattleManager:
	var hs: Array[CharacterStats] = []
	var es: Array[CharacterStats] = []
	hs.assign(heroes)
	es.assign(enemies)
	var m := BattleManager.new()
	_managers.append(m)
	m.setup(hs, es, seed)
	return m


func _find(ev: Array, type: String) -> Dictionary:
	for e in ev:
		if e.type == type:
			return e
	return {}


func _count(ev: Array, type: String) -> int:
	return ev.filter(func(e): return e.type == type).size()


func _ids(arr: Array) -> Array:
	return arr.map(func(x): return str(x))


# ---- Tests repris de combat.test.js ----

func _test_order() -> String:
	var m := _battle([_hero("lent", { "agi": 5 }), _hero("vif", { "agi": 20 })], [_enemy("e1", { "agi": 12, "hp": 999 })], 3)
	m.set_command(&"lent", { "type": "guard" })
	m.set_command(&"vif", { "type": "guard" })
	var order := _ids(_find(m.resolve_turn(), "order").ids)
	return "" if order == ["vif", "e1", "lent"] else "ordre obtenu : %s" % [order]


func _test_ties() -> String:
	var m := _battle([_hero("h1"), _hero("h2")], [_enemy("e1", { "agi": 10, "hp": 999 })], 3)
	m.set_command(&"h2", { "type": "guard" })
	m.set_command(&"h1", { "type": "guard" })
	var order := _ids(_find(m.resolve_turn(), "order").ids)
	return "" if order == ["h1", "h2", "e1"] else "ordre obtenu : %s" % [order]


func _test_retarget() -> String:
	var m := _battle([_hero("a", { "agi": 20, "atk": 200 }), _hero("b", { "agi": 19 })],
		[_enemy("e1", { "c": 1, "r": 1, "hp": 10 }), _enemy("e2", { "c": 1, "r": 2, "hp": 500 }), _enemy("e3", { "c": 4, "r": 7, "hp": 500 })], 7)
	m.set_command(&"a", { "type": "attack", "target": &"e1" })
	m.set_command(&"b", { "type": "attack", "target": &"e1" })
	for e in m.resolve_turn():
		if e.type == "attack" and str(e.actor) == "b":
			return "" if str(e.target) == "e2" else "cible obtenue : %s" % e.target
	return "aucune attaque de b"


func _test_combo() -> String:
	var m := _battle([_hero("a", { "agi": 20 }), _hero("b", { "agi": 19 })], [_enemy("e1", { "agi": 1, "hp": 999 })], 11)
	m.set_command(&"a", { "type": "magic", "spell": "braise", "target": &"e1" })
	m.set_command(&"b", { "type": "magic", "spell": "vent", "target": &"e1" })
	var ev := m.resolve_turn()
	var combo := _find(ev, "combo")
	if combo.is_empty():
		return "pas d'événement combo"
	if combo.name != "TEMPÊTE DE CENDRES":
		return "nom : " + combo.name
	if _count(ev, "magic") != 0:
		return "les deux sorts devaient être consommés"
	if m.get_battler(&"a").mp != 44 or m.get_battler(&"b").mp != 45:
		return "PM restants inattendus"
	return ""


func _test_combo_broken() -> String:
	var m := _battle([_hero("a", { "agi": 20 }), _hero("b", { "agi": 5, "hp": 999 })], [_enemy("e1", { "agi": 10, "hp": 999 })], 11)
	m.set_command(&"a", { "type": "magic", "spell": "braise", "target": &"e1" })
	m.set_command(&"b", { "type": "magic", "spell": "vent", "target": &"e1" })
	var ev := m.resolve_turn()
	return "" if _count(ev, "combo") == 0 and _count(ev, "magic") == 2 else "combo inattendu"


func _test_victory() -> String:
	var m := _battle([_hero("a", { "agi": 20, "atk": 500 })], [_enemy("e1", { "hp": 30 })], 5)
	m.set_command(&"a", { "type": "attack", "target": &"e1" })
	var ev := m.resolve_turn()
	if m.state != BattleManager.State.VICTORY:
		return "état : %s" % m.state
	return "" if ev[-2].type == "ko" and ev[-1].type == "end" else "fin du journal inattendue"


func _test_defeat() -> String:
	var m := _battle([_hero("a", { "agi": 1, "hp": 1, "def": 0 })], [_enemy("e1", { "agi": 9, "atk": 100, "hp": 999 })], 5)
	m.set_command(&"a", { "type": "guard" })
	m.resolve_turn()
	return "" if m.state == BattleManager.State.DEFEAT else "état : %s" % m.state


func _test_determinism() -> String:
	var run := func() -> String:
		var m := _battle([_hero("a")], [_enemy("e1"), _enemy("e2")], 42)
		m.set_command(&"a", { "type": "attack", "target": &"e1" })
		return JSON.stringify(m.resolve_turn())
	return "" if run.call() == run.call() else "deux journaux différents"


# ---- Parité avec la version JavaScript ----

func _load_parity() -> Dictionary:
	var f := FileAccess.open("res://tests/parity.json", FileAccess.READ)
	return JSON.parse_string(f.get_as_text()) if f else {}


func _test_rng_parity() -> String:
	var data := _load_parity()
	if data.is_empty():
		return "tests/parity.json introuvable"
	var r := Rng32.new(7)
	for i in data.rng.size():
		var v := r.next_float()
		if absf(v - data.rng[i]) > 1e-12:
			return "tirage %d : %f au lieu de %f" % [i, v, data.rng[i]]
	return ""


## Même stratégie que game/combat/parity.js : potion sur soi sous 40 % de PV, sinon premier sort lançable, sinon attaque.
func _policy(m: BattleManager, h: Battler) -> Dictionary:
	var foe := m.living_enemies()[0].id
	if float(h.hp) / h.max_hp < 0.4 and h.items > 0:
		return { "type": "item", "target": h.id }
	for sp in h.spells:
		if h.mp >= BattleManager.SPELLS[sp].cost:
			return { "type": "magic", "spell": sp, "target": foe }
	return { "type": "attack", "target": foe }


func _test_full_parity() -> String:
	var data := _load_parity()
	var heroes: Array[CharacterStats] = []
	var enemies: Array[CharacterStats] = []
	for n in ["aren", "lyse", "kip"]:
		heroes.append(load("res://data/%s.tres" % n))
	for n in ["e1", "e2", "e3", "e4"]:
		enemies.append(load("res://data/slime_%s.tres" % n))
	for fight in data.fights:
		var m := _battle(heroes, enemies, int(fight.seed))
		var guard := 0
		while m.state == BattleManager.State.COMMANDS and guard < 100:
			guard += 1
			for h in m.pending_heroes():
				m.set_command(h.id, _policy(m, h))
			m.resolve_turn()
		var mine: Array = _normalize(m.log)
		var theirs: Array = _normalize(fight.log)
		if mine.size() != theirs.size():
			return "graine %d : %d événements au lieu de %d" % [fight.seed, mine.size(), theirs.size()]
		for i in mine.size():
			if JSON.stringify(mine[i], "", true) != JSON.stringify(theirs[i], "", true):
				return "graine %d, événement %d : %s au lieu de %s" % [fight.seed, i, mine[i], theirs[i]]
	return ""


## Ramène les deux journaux à la même forme : identifiants en texte, nombres entiers en int.
func _normalize(v: Variant) -> Variant:
	match typeof(v):
		TYPE_DICTIONARY:
			var d := {}
			for k in v:
				d[str(k)] = _normalize(v[k])
			return d
		TYPE_ARRAY:
			return v.map(func(x): return _normalize(x))
		TYPE_FLOAT:
			return int(v) if v == floorf(v) else v
		TYPE_STRING_NAME:
			return str(v)
	return v
