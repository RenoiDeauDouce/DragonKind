class_name BattleHud
extends CanvasLayer
## Interface du combat, posée par-dessus la vue 3D : indicateur des ennemis (bas-gauche), menu de commandes
## (bas-centre), carte du héros actif et bandeaux des autres héros (bas-droite), file d'actions (haut),
## bandeau d'annonce (combo, sort, victoire). Construite en code pour garder la scène .tscn minimale.
## Elle n'applique aucune règle : battle_scene.gd lui dit quoi montrer.

const C := {
	"night0": Color("070811"), "night2": Color("12152a"), "night3": Color("161a2a"), "frame": Color("3f4868"),
	"red1": Color("3d1824"), "blu1": Color("182a52"), "ember": Color("de7a36"), "ember_hi": Color("f5c95d"),
	"ink": Color("e6ecff"), "mute": Color("a9aabd"), "dim": Color("575b77"),
	"hp": Color("4cc36a"), "hp_lo": Color("e0a33a"), "hp_crit": Color("d9453a"), "hp_back": Color("0e1a16"),
	"mp": Color("4ea9f8"), "mp_back": Color("0e1430"),
}
const FONT_SIZE := 14

var _enemy_rows: VBoxContainer
var _party_rows: VBoxContainer
var _portrait: TextureRect
var _card_name: Label
var _card_hp: Label
var _card_hp_bar: ProgressBar
var _card_mp: Label
var _card_mp_bar: ProgressBar
var _menu: PanelContainer
var _menu_title: Label
var _menu_rows: VBoxContainer
var _tip: Label
var _order: HBoxContainer
var _banner: PanelContainer
var _banner_text: Label
var _banner_sub: Label
var _banner_timer: SceneTreeTimer


func _ready() -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	# Indicateur des ennemis : un type par ligne, avec le nombre encore debout.
	var enemy_panel := _panel("ENNEMIS", C.ember)
	enemy_panel.position = Vector2(16, 0)
	enemy_panel.custom_minimum_size = Vector2(300, 0)
	_enemy_rows = enemy_panel.get_meta("body")
	root.add_child(enemy_panel)
	enemy_panel.set_meta("bottom", 16)

	# Carte du héros actif : portrait, PV en grand sur une barre longue, PM sur une fine barre.
	var card := _panel("", C.mp)
	card.custom_minimum_size = Vector2(344, 0)
	var card_body: VBoxContainer = card.get_meta("body")
	_card_name = card.get_meta("title")
	var line := HBoxContainer.new()
	line.add_theme_constant_override("separation", 12)
	card_body.add_child(line)
	_portrait = TextureRect.new()
	_portrait.custom_minimum_size = Vector2(64, 64)
	_portrait.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_portrait.stretch_mode = TextureRect.STRETCH_SCALE
	line.add_child(_portrait)
	var stats := VBoxContainer.new()
	stats.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	line.add_child(stats)
	_card_hp = _label("", 28, C.ink)
	stats.add_child(_card_hp)
	_card_hp_bar = _bar(C.hp, C.hp_back, 10)
	stats.add_child(_card_hp_bar)
	_card_mp = _label("", FONT_SIZE, C.mp)
	stats.add_child(_card_mp)
	_card_mp_bar = _bar(C.mp, C.mp_back, 4)
	card_body.add_child(_card_mp_bar)
	root.add_child(card)
	card.set_meta("right", 16)
	card.set_meta("bottom", 16)

	# Bandeaux compacts des autres héros, au-dessus de la carte.
	_party_rows = VBoxContainer.new()
	_party_rows.add_theme_constant_override("separation", 4)
	root.add_child(_party_rows)

	# Menu de commandes.
	_menu = _panel("", C.ember)
	_menu.custom_minimum_size = Vector2(248, 0)
	_menu_title = _menu.get_meta("title")
	_menu_rows = _menu.get_meta("body")
	root.add_child(_menu)
	_tip = _label("", FONT_SIZE, C.mp)
	_tip.add_theme_stylebox_override("normal", _box(C.night2, C.night0, 2))
	root.add_child(_tip)

	# File d'actions de la résolution.
	_order = HBoxContainer.new()
	_order.add_theme_constant_override("separation", 4)
	root.add_child(_order)

	# Bandeau d'annonce.
	_banner = PanelContainer.new()
	_banner.add_theme_stylebox_override("panel", _box(C.night2, C.ember, 3))
	var bv := VBoxContainer.new()
	bv.alignment = BoxContainer.ALIGNMENT_CENTER
	_banner.add_child(bv)
	_banner_text = _label("", 32, C.ember)
	_banner_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bv.add_child(_banner_text)
	_banner_sub = _label("", FONT_SIZE, C.ink)
	_banner_sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bv.add_child(_banner_sub)
	root.add_child(_banner)
	_banner.visible = false

	_menu.visible = false
	_tip.visible = false
	get_viewport().size_changed.connect(_layout)
	_layout.call_deferred()


# ---- API appelée par la scène ----

## enemies : [{ "name", "alive": bool }]. Regroupe par nom et compte ceux encore debout.
func set_enemies(enemies: Array) -> void:
	var groups := {}
	for e in enemies:
		groups[e.name] = groups.get(e.name, 0) + (1 if e.alive else 0)
	_clear(_enemy_rows)
	for n in groups:
		var row := HBoxContainer.new()
		var l := _label(n, FONT_SIZE, C.ink if groups[n] > 0 else C.dim)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(l)
		row.add_child(_label("×%d" % groups[n], FONT_SIZE, C.ember_hi if groups[n] > 0 else C.dim))
		_enemy_rows.add_child(row)
	_layout.call_deferred()


## party : [{ "name", "hp", "max_hp", "mp", "max_mp", "portrait" }] ; active : indice du héros montré sur la carte.
func set_party(party: Array, active: int) -> void:
	var p: Dictionary = party[active]
	_card_name.text = " %s " % p.name
	_portrait.texture = p.portrait
	var v: float = float(p.hp) / p.max_hp
	_card_hp.text = "PV %d / %d" % [p.hp, p.max_hp]
	_card_hp.add_theme_color_override("font_color", C.hp_crit if v <= 0.25 else C.ink)
	_card_hp_bar.value = v * 100.0
	_fill(_card_hp_bar, _hp_color(v))
	_card_mp.text = "PM %d / %d" % [p.mp, p.max_mp]
	_card_mp_bar.value = 100.0 * p.mp / maxf(1.0, p.max_mp)
	_clear(_party_rows)
	for i in party.size():
		if i == active:
			continue
		var q: Dictionary = party[i]
		var vv: float = float(q.hp) / q.max_hp
		var row := PanelContainer.new()
		row.add_theme_stylebox_override("panel", _box(C.night2, C.night0, 1))
		var h := HBoxContainer.new()
		h.add_theme_constant_override("separation", 8)
		row.add_child(h)
		var n := _label(q.name, FONT_SIZE, C.ink if q.hp > 0 else C.dim)
		n.custom_minimum_size.x = 56
		h.add_child(n)
		var bars := VBoxContainer.new()
		bars.add_theme_constant_override("separation", 2)
		bars.alignment = BoxContainer.ALIGNMENT_CENTER
		var hb := _bar(_hp_color(vv), C.hp_back, 6)
		hb.custom_minimum_size.x = 120
		hb.value = vv * 100.0
		bars.add_child(hb)
		var mb := _bar(C.mp, C.mp_back, 2)
		mb.value = 100.0 * q.mp / maxf(1.0, q.max_mp)
		bars.add_child(mb)
		h.add_child(bars)
		h.add_child(_label(str(q.hp), FONT_SIZE, C.hp_crit if vv <= 0.25 else C.mute))
		_party_rows.add_child(row)
	_layout.call_deferred()


## rows : [{ "label", "right", "ok" }] ; selected : ligne surlignée (-1 : aucune) ; tip : ligne d'aide au-dessus.
func show_menu(title: String, rows: Array, selected: int, tip: String, accent: Color, targeting: bool) -> void:
	_menu.visible = true
	_menu_title.text = " %s " % title
	_menu_title.add_theme_stylebox_override("normal", _box(accent, C.night0, 1))
	_clear(_menu_rows)
	for i in rows.size():
		var r: Dictionary = rows[i]
		var row := PanelContainer.new()
		row.add_theme_stylebox_override("panel", _box(C.night3 if targeting else C.blu1, Color.TRANSPARENT, 0) if i == selected else StyleBoxEmpty.new())
		var h := HBoxContainer.new()
		row.add_child(h)
		h.add_child(_label("> " if i == selected and not targeting else "  ", FONT_SIZE, C.ember_hi))
		var l := _label(r.label, FONT_SIZE, C.ink if r.ok else C.dim)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(l)
		if r.has("right"):
			h.add_child(_label(r.right, FONT_SIZE, C.mp if r.ok else C.dim))
		_menu_rows.add_child(row)
	_tip.visible = tip != ""
	_tip.text = " %s " % tip
	_tip.add_theme_color_override("font_color", C.ember_hi if targeting else C.mp)
	_layout.call_deferred()


func hide_menu() -> void:
	_menu.visible = false
	_tip.visible = false


## items : [{ "label", "hero": bool, "active": bool }].
func show_order(items: Array) -> void:
	_clear(_order)
	_order.add_child(_label("ORDRE", FONT_SIZE, C.mute))
	for it in items:
		var l := _label(" %s " % it.label, FONT_SIZE, C.night0 if it.active else C.ink)
		l.add_theme_stylebox_override("normal", _box(C.ember if it.active else (C.blu1 if it.hero else C.red1), C.night0, 1))
		_order.add_child(l)
	_order.visible = true
	_layout.call_deferred()


func hide_order() -> void:
	_order.visible = false


## side : bandeau d'action en haut à droite, pour ne pas masquer les chiffres au-dessus des ennemis.
func show_banner(text: String, sub: String, color: Color, seconds: float, side: bool = false) -> void:
	_banner_text.text = text
	_banner_text.add_theme_color_override("font_color", color)
	_banner_sub.text = sub
	_banner_sub.visible = sub != ""
	var box := _box(C.night2, color, 3)
	box.content_margin_left = 20
	box.content_margin_right = 20
	box.content_margin_top = 6
	box.content_margin_bottom = 8
	_banner.add_theme_stylebox_override("panel", box)
	_banner.set_meta("side", side)
	_banner.visible = true
	_banner.reset_size()
	_layout.call_deferred()
	if seconds > 0.0:
		var t := get_tree().create_timer(seconds)
		_banner_timer = t
		t.timeout.connect(func(): if _banner_timer == t: _banner.visible = false)
	else:
		_banner_timer = null


func hide_banner() -> void:
	_banner.visible = false


# ---- Mise en page ----

func _layout() -> void:
	var vp := get_viewport().get_visible_rect().size
	for c in [_menu, _tip, _order, _banner, _party_rows]:
		c.reset_size()
	var enemy_panel: Control = _enemy_rows.get_parent().get_parent()
	enemy_panel.reset_size()
	enemy_panel.position = Vector2(16, vp.y - enemy_panel.size.y - 16)
	var card: Control = _portrait.get_parent().get_parent().get_parent().get_parent()
	card.reset_size()
	card.position = Vector2(vp.x - card.size.x - 16, vp.y - card.size.y - 16)
	_party_rows.position = Vector2(card.position.x + 72, card.position.y - _party_rows.size.y - 18)
	_menu.position = Vector2(roundf((vp.x - _menu.size.x) / 2.0) - 8, vp.y - _menu.size.y - 16)
	_tip.position = Vector2(roundf(_menu.position.x + (_menu.size.x - _tip.size.x) / 2.0), _menu.position.y - _tip.size.y - 16)
	_order.position = Vector2(roundf((vp.x - _order.size.x) / 2.0), 10)
	var side: bool = _banner.get_meta("side", false)
	var cx := minf(vp.x - 16 - _banner.size.x / 2.0, 804.0) if side else vp.x / 2.0
	_banner.position = Vector2(roundf(cx - _banner.size.x / 2.0), 40)


# ---- Fabriques ----

func _box(bg: Color, border: Color, width: int) -> StyleBoxFlat:
	var b := StyleBoxFlat.new()
	b.bg_color = bg
	b.border_color = border
	b.set_border_width_all(width)
	b.set_content_margin_all(4)
	b.anti_aliasing = false
	return b


func _label(text: String, size: int, color: Color) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_shadow_color", C.night0)
	l.add_theme_constant_override("shadow_offset_x", 2)
	l.add_theme_constant_override("shadow_offset_y", 2)
	return l


func _bar(fill: Color, back: Color, height: int) -> ProgressBar:
	var p := ProgressBar.new()
	p.show_percentage = false
	p.custom_minimum_size = Vector2(0, height)
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var bg := StyleBoxFlat.new()
	bg.bg_color = back
	p.add_theme_stylebox_override("background", bg)
	_fill(p, fill)
	return p


func _fill(p: ProgressBar, color: Color) -> void:
	var f := StyleBoxFlat.new()
	f.bg_color = color
	p.add_theme_stylebox_override("fill", f)


func _hp_color(v: float) -> Color:
	return C.hp_crit if v <= 0.25 else (C.hp_lo if v <= 0.5 else C.hp)


## Panneau sombre à liseré, avec un onglet de titre ; le contenu va dans get_meta("body").
func _panel(title: String, accent: Color) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _box(C.night2, C.frame, 2))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 4)
	p.add_child(v)
	var t := _label(" %s " % title, FONT_SIZE, C.night0)
	t.remove_theme_color_override("font_shadow_color")
	t.add_theme_stylebox_override("normal", _box(accent, C.night0, 1))
	t.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	v.add_child(t)
	var body := VBoxContainer.new()
	body.add_theme_constant_override("separation", 2)
	v.add_child(body)
	p.set_meta("body", body)
	p.set_meta("title", t)
	return p


func _clear(node: Node) -> void:
	for c in node.get_children():
		node.remove_child(c)
		c.queue_free()
