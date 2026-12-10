extends Node3D
## Scène de combat 2.5D : plateau en 3D (cases de 1 x 1 sur le plan XZ), caméra orthographique isométrique fixe,
## combattants en sprites 2D billboard (BattlerView), interface en 2D (BattleHud).
## Ce script est le contrôleur : il lit les entrées pendant la phase COMMANDES, transmet les commandes au
## BattleManager, puis joue un par un les événements que renvoie resolve_turn(). Traduction de game/battle/play.js.
##
## Repère : la colonne c suit +X (vers le bas-droite de l'écran), la rangée r suit +Z (vers le bas-gauche).
## Zone ennemie : c < SPLIT (haut-gauche) ; zone des héros : c >= SPLIT (bas-droite).

const COLS := 10
const ROWS := 8
const SPLIT := 5
const HERO_FILES := ["res://data/aren.tres", "res://data/lyse.tres", "res://data/kip.tres"]
const ENEMY_FILES := ["res://data/slime_e1.tres", "res://data/slime_e2.tres", "res://data/slime_e3.tres", "res://data/slime_e4.tres"]
## Emplacements du plateau (mêmes cases que battle.js) ; H1 reste libre pour un compagnon.
const SLOTS := {
	"E1": Vector2i(1, 3), "E2": Vector2i(3, 2), "E3": Vector2i(3, 5), "E4": Vector2i(1, 6),
	"H1": Vector2i(7, 7), "H2": Vector2i(6, 5), "H3": Vector2i(7, 3), "H4": Vector2i(6, 1),
}
const ELEMENT_COLORS := { "braise": Color("de7a36"), "eau": Color("4ea9f8"), "vent": Color("6fd07a"), "strike": Color("ffe7b8"), "heal": Color("9df0a0") }
const C := BattleHud.C

@export var seed := 7

var manager: BattleManager
var hud: BattleHud
var camera: Camera3D
var views := {} # id du combattant -> BattlerView
var shown := {} # id -> { hp, mp } : valeurs affichées, qui suivent les événements et non le moteur

var _phase := "menu" # menu, spell, target, busy, end
var _order: Array = [] # héros vivants du tour, dans l'ordre de saisie
var _current: StringName
var _menu_idx := 0
var _menu_parent := 0
var _target := {} # { side, list, idx, cmd, from, menu_idx, menu_parent }
var _last_enemy: StringName = &""
var _gen := 0
var _queue_ids: Array = []
var _acting: StringName = &""
var _slot_tiles := {} # emplacement -> matériau de bordure (pour surligner la cible)


func _ready() -> void:
	_build_board()
	_build_camera()
	hud = BattleHud.new()
	add_child(hud)
	manager = BattleManager.new()
	add_child(manager)
	restart()


# ---- Plateau 3D ----

static func cell_center(cell: Vector2i) -> Vector3:
	return Vector3(cell.x + 0.5, 0.0, cell.y + 0.5)


## Matériau du sol : transparent et dessiné avant les sprites (priorité négative), sans écrire de profondeur,
## pour que la partie des sprites sous la ligne des pieds (ombre) ne soit jamais coupée par le sol.
func _floor_mat(color: Color, priority: int) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.render_priority = priority
	return m


func _quad(size: Vector2, pos: Vector3, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = size
	mi.mesh = pm
	mi.material_override = mat
	mi.position = pos
	add_child(mi)
	return mi


func _build_board() -> void:
	# Socle : épaisseur visible sur les deux faces avant, comme le plateau du prototype JavaScript.
	var base := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(COLS, 0.35, ROWS)
	base.mesh = bm
	base.material_override = _floor_mat(Color("161a2a"), -10)
	base.position = Vector3(COLS / 2.0, -0.18, ROWS / 2.0)
	add_child(base)
	# Lignes de la grille : un fond coloré par camp, que les cases laissent voir entre elles.
	_quad(Vector2(SPLIT, ROWS), Vector3(SPLIT / 2.0, 0.0, ROWS / 2.0), _floor_mat(Color("6a2a32"), -9))
	_quad(Vector2(COLS - SPLIT, ROWS), Vector3((COLS + SPLIT) / 2.0, 0.0, ROWS / 2.0), _floor_mat(Color("2a4278"), -9))
	var mats := [_floor_mat(Color("2a1420"), -8), _floor_mat(Color("3d1824"), -8), _floor_mat(Color("142040"), -8), _floor_mat(Color("182a52"), -8)]
	for c in COLS:
		for r in ROWS:
			var hero_side := c >= SPLIT
			_quad(Vector2(0.92, 0.92), cell_center(Vector2i(c, r)) + Vector3(0, 0.001, 0), mats[(2 if hero_side else 0) + (c + r) % 2])
	# Ligne de braise entre les deux camps.
	_quad(Vector2(0.06, ROWS), Vector3(SPLIT, 0.003, ROWS / 2.0), _floor_mat(C.ember, -6))
	# Cases des combattants : bordure (surlignée quand on vise) et intérieur plein.
	for id in SLOTS:
		var enemy: bool = id.begins_with("E")
		var border := _floor_mat(C.ember if enemy else C.mp, -7)
		_slot_tiles[id] = border
		_quad(Vector2(0.96, 0.96), cell_center(SLOTS[id]) + Vector3(0, 0.002, 0), border)
		_quad(Vector2(0.78, 0.78), cell_center(SLOTS[id]) + Vector3(0, 0.003, 0), _floor_mat(Color("5c1622") if enemy else Color("1f3190"), -6))


## Caméra orthographique en plongée de 30°, alignée sur la diagonale de la grille : une case de 1 x 1 s'affiche
## en losange 2:1, comme dans le prototype JavaScript (32 x 16 pixels à l'échelle 1).
func _build_camera() -> void:
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	var center := Vector3(COLS / 2.0, 0.0, ROWS / 2.0)
	var d := 12.0
	camera.position = center + Vector3(d, d * sqrt(2.0) * tan(deg_to_rad(30.0)), d)
	add_child(camera)
	camera.look_at(center, Vector3.UP)
	camera.size = 270.0 / (32.0 / sqrt(2.0)) # 270 pixels logiques de haut, 32 pixels par diagonale de case
	camera.v_offset = -1.46 # remonte le plateau, pour laisser la place de l'interface en bas
	camera.near = 0.1
	camera.far = 100.0


func _shake(strength: float, time: float) -> void:
	var tw := create_tween()
	var steps := int(time / 0.03)
	for i in steps:
		tw.tween_property(camera, "h_offset", randf_range(-strength, strength), 0.03)
	tw.tween_property(camera, "h_offset", 0.0, 0.03)


# ---- Mise en place ----

func restart() -> void:
	_gen += 1
	seed += 1
	for v in views.values():
		v.queue_free()
	views.clear()
	shown.clear()
	var hs: Array[CharacterStats] = []
	var es: Array[CharacterStats] = []
	for f in HERO_FILES:
		hs.append(load(f))
	for f in ENEMY_FILES:
		es.append(load(f))
	manager.setup(hs, es, seed)
	var phases := [0.0, 0.35, 0.7, 0.2]
	var n := 0
	for b in manager.all:
		var v := BattlerView.new()
		add_child(v)
		v.setup(b.stats.sprite_sheet, "hero" if b.is_hero() else "slime", phases[n % 4] if not b.is_hero() else n * 0.37)
		v.set_home(cell_center(SLOTS[b.slot]))
		views[b.id] = v
		shown[b.id] = { "hp": b.hp, "mp": b.mp }
		n += 1
	_last_enemy = &""
	hud.hide_banner()
	hud.hide_order()
	_sync_ui()
	_start_commands()


func _sync_ui() -> void:
	var party := []
	for h in manager.heroes:
		party.append({ "name": h.display_name, "hp": shown[h.id].hp, "max_hp": h.max_hp, "mp": shown[h.id].mp, "max_mp": h.max_mp, "portrait": h.stats.portrait })
	var active := maxi(0, manager.heroes.find(manager.get_battler(_acting if _acting != &"" and manager.get_battler(_acting).is_hero() else _current)))
	hud.set_party(party, active)
	var enemies := []
	for e in manager.enemies:
		enemies.append({ "name": e.display_name, "alive": shown[e.id].hp > 0 })
	hud.set_enemies(enemies)


func _highlight(slot: String) -> void:
	for id in _slot_tiles:
		var mat: StandardMaterial3D = _slot_tiles[id]
		mat.albedo_color = C.ink if id == slot else (C.ember if id.begins_with("E") else C.mp)


# ---- Phase COMMANDES ----

func _start_commands() -> void:
	_order = manager.living_heroes().map(func(h): return h.id)
	_current = _order[0]
	_phase = "menu"
	_menu_idx = 0
	_acting = &""
	for h in manager.living_heroes():
		if views[h.id].anim == "guard":
			views[h.id].play("idle")
	_refresh_menu()


func _menu_rows() -> Array:
	var h := manager.get_battler(_current)
	if _phase == "spell" or (_phase == "target" and _target.from == "spell"):
		return Array(h.spells).map(func(sp): return { "key": sp, "label": BattleManager.SPELLS[sp].name,
			"right": "%d PM" % BattleManager.SPELLS[sp].cost, "ok": h.mp >= BattleManager.SPELLS[sp].cost })
	var can_cast := false
	for sp in h.spells:
		can_cast = can_cast or h.mp >= BattleManager.SPELLS[sp].cost
	return [
		{ "key": "attack", "label": "ATTAQUE", "ok": true },
		{ "key": "magic", "label": "MAGIE", "ok": can_cast },
		{ "key": "guard", "label": "GARDE", "ok": true },
		{ "key": "item", "label": "POTION", "right": "×%d" % h.items, "ok": h.items > 0 },
	]


func _refresh_menu() -> void:
	_sync_ui()
	if _phase not in ["menu", "spell", "target"]:
		hud.hide_menu()
		_highlight("")
		return
	var h := manager.get_battler(_current)
	var rows := _menu_rows()
	var tip := ""
	var targeting := _phase == "target"
	if targeting:
		var t := manager.get_battler(_target.list[_target.idx])
		tip = ("SOIGNER : " if _target.side == "hero" else "CIBLE : ") + t.display_name
		_highlight(t.slot)
	else:
		_highlight(h.slot)
		if _phase == "spell":
			tip = _combo_tip(h, rows[_menu_idx].key)
	var title := "MAGIE" if _phase == "spell" or (targeting and _target.from == "spell") else h.display_name
	var sel: int = _target.menu_idx if targeting else _menu_idx
	hud.show_menu(title, rows, sel, tip, C.mp if title == "MAGIE" else C.ember, targeting)


## Combo possible : un sort compatible déjà choisi par un autre héros, ou qu'un héros encore à choisir connaît.
func _combo_tip(h: Battler, spell: String) -> String:
	var el: String = BattleManager.SPELLS[spell].element
	for o in manager.living_heroes():
		if o == h:
			continue
		var spells: Array = ([o.command.spell] if o.command.type == "magic" else []) if o.has_command() else Array(o.spells)
		for sp in spells:
			var other: String = BattleManager.SPELLS[sp].element
			var name: String = BattleManager.COMBOS.get(BattleManager.combo_key(el, other), "")
			if name != "" and other != el:
				return "COMBO AVEC %s : %s" % [o.display_name, name]
	return ""


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("restart") and _phase == "end":
		restart()
		return
	if _phase not in ["menu", "spell", "target"]:
		return
	if event.is_action_pressed("ui_up"):
		_move(-1)
	elif event.is_action_pressed("ui_down"):
		_move(1)
	elif _phase == "target" and event.is_action_pressed("ui_left"):
		_move(-1)
	elif _phase == "target" and event.is_action_pressed("ui_right"):
		_move(1)
	elif event.is_action_pressed("ui_accept"):
		_confirm()
	elif event.is_action_pressed("ui_cancel"):
		_back()
	else:
		return
	get_viewport().set_input_as_handled()


func _move(d: int) -> void:
	if _phase == "target":
		_target.idx = posmod(_target.idx + d, _target.list.size())
	else:
		_menu_idx = posmod(_menu_idx + d, _menu_rows().size())
	_refresh_menu()


func _confirm() -> void:
	var h := manager.get_battler(_current)
	match _phase:
		"menu":
			var r: Dictionary = _menu_rows()[_menu_idx]
			if not r.ok:
				return
			match r.key:
				"attack":
					_open_target("enemy", { "type": "attack" })
				"magic":
					_menu_parent = _menu_idx
					_phase = "spell"
					_menu_idx = 0
					for i in h.spells.size():
						if h.mp >= BattleManager.SPELLS[h.spells[i]].cost:
							_menu_idx = i
							break
				"guard":
					_commit({ "type": "guard" })
					return
				"item":
					_open_target("hero", { "type": "item" })
		"spell":
			var r: Dictionary = _menu_rows()[_menu_idx]
			if not r.ok:
				return
			_open_target("enemy", { "type": "magic", "spell": r.key })
		"target":
			var id: StringName = _target.list[_target.idx]
			if _target.side == "enemy":
				_last_enemy = id
			var cmd: Dictionary = _target.cmd.duplicate()
			cmd.target = id
			_commit(cmd)
			return
	_refresh_menu()


func _open_target(side: String, cmd: Dictionary) -> void:
	var list: Array = (manager.living_enemies() if side == "enemy" else manager.living_heroes()).map(func(b): return b.id)
	var idx := maxi(0, list.find(_last_enemy))
	if side == "hero": # potion : par défaut, le héros le plus blessé
		var worst := 2.0
		for i in list.size():
			var b := manager.get_battler(list[i])
			if float(b.hp) / b.max_hp < worst:
				worst = float(b.hp) / b.max_hp
				idx = i
	_target = { "side": side, "list": list, "idx": idx, "cmd": cmd, "from": _phase, "menu_idx": _menu_idx, "menu_parent": _menu_parent }
	_phase = "target"


func _back() -> void:
	match _phase:
		"target":
			_phase = _target.from
			_menu_idx = _target.menu_idx
			_menu_parent = _target.menu_parent
			_target = {}
		"spell":
			_phase = "menu"
			_menu_idx = _menu_parent
		"menu": # revenir au héros précédent et annuler sa commande
			var n := _order.find(_current)
			if n <= 0:
				return
			_current = _order[n - 1]
			manager.clear_command(_current)
			views[_current].play("idle")
			_menu_idx = 0
	_refresh_menu()


func _commit(cmd: Dictionary) -> void:
	if not manager.set_command(_current, cmd):
		return
	if cmd.type == "guard":
		views[_current].play("guard", true)
	_target = {}
	for id in _order:
		if not manager.get_battler(id).has_command():
			_current = id
			_phase = "menu"
			_menu_idx = 0
			_refresh_menu()
			return
	_run_turn()


# ---- Phase RÉSOLUTION : joue les événements renvoyés par le BattleManager ----

func _wait(seconds: float, gen: int) -> bool:
	await get_tree().create_timer(seconds).timeout
	return gen == _gen


func _run_turn() -> void:
	var gen := _gen
	_phase = "busy"
	_refresh_menu()
	var events := manager.resolve_turn()
	for ev in events:
		if not await _play_event(ev, gen):
			return
	_acting = &""
	hud.hide_order()
	if manager.state == BattleManager.State.COMMANDS:
		_start_commands()


func _show_order() -> void:
	var items := []
	for id in _queue_ids:
		var b := manager.get_battler(id)
		if shown[id].hp > 0 or id == _acting:
			items.append({ "label": b.display_name if b.is_hero() else b.slot, "hero": b.is_hero(), "active": id == _acting })
	hud.show_order(items)


func _set_acting(id: StringName) -> void:
	_acting = id
	_show_order()
	_sync_ui()


func _play_event(ev: Dictionary, gen: int) -> bool:
	match ev.type:
		"turn":
			hud.show_banner("TOUR %d" % ev.turn, "", C.mp, 0.7)
			return await _wait(0.75, gen)
		"order":
			_queue_ids = ev.ids
			_show_order()
			return await _wait(0.25, gen)
		"guard":
			_set_acting(ev.actor)
			if not manager.get_battler(ev.actor).is_hero():
				views[ev.actor].play("defense", true)
			_popup(ev.actor, "GARDE", C.mp)
			return await _wait(0.65, gen)
		"fizzle":
			_set_acting(ev.actor)
			_popup(ev.actor, "PM ?", C.dim)
			return await _wait(0.6, gen)
		"item":
			_set_acting(ev.actor)
			hud.show_banner("POTION", "", ELEMENT_COLORS.heal, 0.9, true)
			views[ev.actor].play("magic")
			if not await _wait(0.42, gen):
				return false
			_burst(ev.target, ELEMENT_COLORS.heal, 0.5)
			shown[ev.target].hp = ev.hp
			_sync_ui()
			_popup(ev.target, "+%d" % ev.heal, ELEMENT_COLORS.heal)
			return await _wait(0.7, gen)
		"attack":
			_set_acting(ev.actor)
			var hero := manager.get_battler(ev.actor).is_hero()
			var anim := "attack" if hero else ("spikes" if ev.skill == "spikes" else "slam")
			var d: float = views[ev.actor].play(anim)
			views[ev.actor].lunge_toward(views[ev.target].position, 0.45, d * 0.9)
			if not await _wait(d * 0.55, gen):
				return false
			_hit(ev.target, ev.damage, ev.hp, 0.06 if ev.skill == "spikes" else 0.04, false)
			_burst(ev.target, ELEMENT_COLORS.strike, 0.35)
			return await _wait(maxf(0.35, d * 0.45 + 0.15), gen)
		"magic":
			_set_acting(ev.actor)
			shown[ev.actor].mp -= BattleManager.SPELLS[ev.spell].cost
			_sync_ui()
			hud.show_banner(ev.name, "", C.mp, 0.9, true)
			var d: float = views[ev.actor].play("magic")
			if not await _wait(d * 0.6, gen):
				return false
			_burst(ev.target, ELEMENT_COLORS[BattleManager.SPELLS[ev.spell].element], 0.7)
			_hit(ev.target, ev.damage, ev.hp, 0.04, false)
			return await _wait(maxf(0.45, d * 0.4 + 0.2), gen)
		"combo":
			var a1: StringName = ev.actors[0]
			var a2: StringName = ev.actors[1]
			_set_acting(a1)
			shown[a1].mp -= BattleManager.SPELLS[ev.spells[0]].cost
			shown[a2].mp -= BattleManager.SPELLS[ev.spells[1]].cost
			_sync_ui()
			hud.show_banner("COMBO !", ev.name, C.ember_hi, 1.5, true)
			var d: float = maxf(views[a1].play("magic"), views[a2].play("magic"))
			if not await _wait(d * 0.6, gen):
				return false
			_burst(ev.target, ELEMENT_COLORS[BattleManager.SPELLS[ev.spells[0]].element], 1.1)
			_burst(ev.target, ELEMENT_COLORS[BattleManager.SPELLS[ev.spells[1]].element], 0.8)
			_hit(ev.target, ev.damage, ev.hp, 0.1, true)
			return await _wait(1.0, gen)
		"ko":
			var b := manager.get_battler(ev.target)
			var d: float = views[ev.target].play("ko", true)
			_popup(ev.target, "K.-O.", C.hp_crit)
			if not b.is_hero():
				if not await _wait(d, gen):
					return false
				views[ev.target].fade_out(0.4)
				return await _wait(0.45, gen)
			return await _wait(d, gen)
		"end":
			_acting = &""
			_phase = "end"
			hud.hide_order()
			_highlight("")
			if ev.result == "victory":
				for h in manager.living_heroes():
					views[h.id].play("victory", true)
				hud.show_banner("VICTOIRE !", "R : REJOUER", C.ember_hi, 0.0)
			else:
				hud.show_banner("DÉFAITE", "R : REJOUER", C.hp_crit, 0.0)
	return true


func _hit(id: StringName, dmg: int, hp: int, shake: float, big: bool) -> void:
	var b := manager.get_battler(id)
	shown[id].hp = hp
	_sync_ui()
	_popup(id, str(dmg), Color("ff8a7a") if b.is_hero() else C.ink, big)
	var v: BattlerView = views[id]
	if v.anim != "guard" and v.anim != "defense" and hp > 0:
		v.play("hurt")
	if shake > 0.0:
		_shake(shake, 0.18)


## Chiffre qui monte au-dessus d'un combattant (Label3D en billboard, toujours visible).
func _popup(id: StringName, text: String, color: Color, big: bool = false) -> void:
	var l := Label3D.new()
	l.text = text
	l.modulate = color
	l.outline_modulate = C.night0
	l.font_size = 40 if big else 24
	l.outline_size = 8
	l.pixel_size = 0.012
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = true
	l.render_priority = 10
	l.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	var lift := 1.9 if manager.get_battler(id).is_hero() else 1.2
	l.position = views[id].position + Vector3(0, lift, 0)
	add_child(l)
	var tw := create_tween()
	tw.tween_property(l, "position:y", l.position.y + 0.5, 0.4).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.tween_interval(0.3)
	tw.tween_property(l, "modulate:a", 0.0, 0.3)
	tw.tween_callback(l.queue_free)


## Éclat de couleur sur la cible : une sphère sans ombrage qui grossit et s'efface.
func _burst(id: StringName, color: Color, radius: float) -> void:
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = radius
	sm.height = radius * 2.0
	sm.radial_segments = 12
	sm.rings = 6
	mi.mesh = sm
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(color, 0.85)
	m.no_depth_test = true
	m.render_priority = 5
	mi.material_override = m
	var lift := 0.9 if manager.get_battler(id).is_hero() else 0.5
	mi.position = views[id].position + Vector3(0, lift, 0)
	mi.scale = Vector3.ONE * 0.2
	add_child(mi)
	var tw := create_tween().set_parallel()
	tw.tween_property(mi, "scale", Vector3.ONE, 0.25).set_ease(Tween.EASE_OUT)
	tw.tween_property(m, "albedo_color:a", 0.0, 0.45)
	tw.chain().tween_callback(mi.queue_free)
