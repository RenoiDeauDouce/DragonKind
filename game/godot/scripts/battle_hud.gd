class_name BattleHud
extends CanvasLayer
## Interface du combat, dessinée en pixels comme dans le prototype JavaScript : écran logique de 480 x 270,
## agrandi d'un facteur entier, police bitmap 5 x 7 (PixelFont). Indicateur des ennemis (bas-gauche),
## menu de commandes (bas-centre), carte du héros actif et bandeaux des autres héros (bas-droite),
## file d'actions (haut), bandeau d'annonce, jauge de la cible, chiffres de dégâts et éclats de sorts.
## Elle n'applique aucune règle : battle_scene.gd lui dit quoi montrer.

const W := 480
const H := 270
const C := {
	"night0": Color("070811"), "night2": Color("12152a"), "night3": Color("161a2a"), "frame": Color("3f4868"),
	"red1": Color("3d1824"), "blu0": Color("142040"), "blu1": Color("182a52"),
	"ember": Color("de7a36"), "ember_hi": Color("f5c95d"),
	"ink": Color("e6ecff"), "mute": Color("a9aabd"), "dim": Color("575b77"),
	"hp": Color("4cc36a"), "hp_lo": Color("e0a33a"), "hp_crit": Color("d9453a"), "hp_back": Color("0e1a16"),
	"mp": Color("4ea9f8"), "mp_back": Color("0e1430"),
}

var _canvas: Control
var _t := 0.0
var _enemies: Array = []
var _party: Array = []
var _active := 0
var _menu := {} # { title, rows, selected, tip, accent, targeting } ; vide : menu masqué
var _menu_rects: Array[Rect2] = []
var _order: Array = []
var _banner := {}
var _target := {} # { slot, pos, hp }
var _popups: Array = []
var _bursts: Array = []


func _ready() -> void:
	_canvas = Control.new()
	_canvas.set_anchors_preset(Control.PRESET_FULL_RECT)
	_canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_canvas.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_canvas.draw.connect(_draw_hud)
	add_child(_canvas)


func _process(delta: float) -> void:
	_t += delta
	_canvas.queue_redraw()


## Facteur d'agrandissement entier de l'écran logique 480 x 270.
func scale_factor() -> float:
	var vp := get_viewport().get_visible_rect().size
	return maxf(1.0, floorf(minf(vp.x / W, vp.y / H)))


func _origin() -> Vector2:
	var vp := get_viewport().get_visible_rect().size
	return ((vp - Vector2(W, H) * scale_factor()) / 2.0).floor()


## Point de l'écran (souris, Camera3D.unproject_position) -> pixel logique.
func to_logical(p: Vector2) -> Vector2:
	return (p - _origin()) / scale_factor()


# ---- API appelée par la scène ----

## enemies : [{ "slot", "name", "alive" }].
func set_enemies(enemies: Array) -> void:
	_enemies = enemies


## party : [{ "name", "hp", "max_hp", "mp", "max_mp", "portrait" }] ; active : héros montré sur la carte.
func set_party(party: Array, active: int) -> void:
	_party = party
	_active = clampi(active, 0, maxi(0, party.size() - 1))


## rows : [{ "label", "right", "ok" }] ; selected : ligne surlignée ; tip : ligne d'aide au-dessus du menu.
func show_menu(title: String, rows: Array, selected: int, tip: String, accent: Color, targeting: bool) -> void:
	_menu = { "title": title, "rows": rows, "selected": selected, "tip": tip, "accent": accent, "targeting": targeting }


func hide_menu() -> void:
	_menu = {}
	_menu_rects.clear()


## Ligne du menu sous un point logique, -1 sinon.
func menu_row_at(p: Vector2) -> int:
	for i in _menu_rects.size():
		if _menu_rects[i].has_point(p):
			return i
	return -1


## items : [{ "label", "hero": bool, "active": bool }].
func show_order(items: Array) -> void:
	_order = items


func hide_order() -> void:
	_order = []


## side : bandeau d'action dans le ciel en haut à droite, pour ne pas masquer les chiffres au-dessus des ennemis.
func show_banner(text: String, sub: String, color: Color, seconds: float, side: bool = false) -> void:
	_banner = { "text": text, "sub": sub, "color": color, "t0": _t, "until": _t + seconds if seconds > 0.0 else INF, "side": side }


func hide_banner() -> void:
	_banner = {}


## Jauge de PV et curseur au-dessus de l'ennemi visé ; slot vide : aucune cible.
func set_target(slot: String, pos: Vector2 = Vector2.ZERO, hp: float = 1.0) -> void:
	_target = {} if slot == "" else { "slot": slot, "pos": pos, "hp": hp }


## Chiffre qui monte (position logique).
func popup(pos: Vector2, text: String, color: Color, big: bool = false) -> void:
	_popups.append({ "pos": pos, "text": text, "color": color, "big": big, "t0": _t, "dur": 1.0 })


## Éclat pixelisé : rayons qui s'écartent et changent de teinte, cœur clair au début.
func burst(pos: Vector2, colors: Array, radius: float) -> void:
	_bursts.append({ "pos": pos, "colors": colors, "r": radius, "t0": _t, "dur": 0.5 })


# ---- Dessin ----

func _draw_hud() -> void:
	var ci := _canvas
	var k := scale_factor()
	ci.draw_set_transform(_origin(), 0.0, Vector2(k, k))
	_draw_bursts(ci)
	_draw_target_gauge(ci)
	_draw_enemy_panel(ci)
	_draw_party_panel(ci)
	_menu_rects.clear()
	if not _menu.is_empty():
		_draw_menu(ci)
	if not _order.is_empty():
		_draw_order(ci)
	if not _banner.is_empty() and _t < _banner.until:
		_draw_banner(ci)
	_draw_popups(ci)


func _text(ci: CanvasItem, s: String, x: float, y: float, color: Color, shadow: Color = Color.TRANSPARENT, k: int = 1) -> void:
	PixelFont.draw(ci, s, roundf(x), roundf(y), color, shadow, k)


func _rect(ci: CanvasItem, x: float, y: float, w: float, h: float, color: Color) -> void:
	ci.draw_rect(Rect2(roundf(x), roundf(y), w, h), color)


## Panneau sombre à liseré, encoches aux quatre coins et onglet de titre.
func _panel(ci: CanvasItem, x: float, y: float, w: float, h: float, title: String, accent: Color, tx: float = 6) -> void:
	_rect(ci, x - 1, y - 1, w + 2, h + 2, C.night0)
	_rect(ci, x, y, w, h, C.frame)
	_rect(ci, x + 1, y + 1, w - 2, h - 2, C.night2)
	_rect(ci, x + 1, y + 1, w - 2, 1, C.night3)
	for p in [Vector2(x, y), Vector2(x + w - 2, y), Vector2(x, y + h - 2), Vector2(x + w - 2, y + h - 2)]:
		_rect(ci, p.x, p.y, 2, 2, accent)
	if title == "":
		return
	var tw := PixelFont.width(title) + 8
	_rect(ci, x + tx, y - 7, tw + 2, 12, C.night0)
	_rect(ci, x + tx + 1, y - 6, tw, 10, accent)
	_text(ci, title, x + tx + 5, y - 5, C.night0)


func _bar(ci: CanvasItem, x: float, y: float, w: float, h: float, v: float, fg: Color, bg: Color) -> void:
	_rect(ci, x - 1, y - 1, w + 2, h + 2, C.night0)
	_rect(ci, x, y, w, h, bg)
	var f := clampf(roundf(w * v), 0.0, w)
	_rect(ci, x, y, f, h, fg)
	if f > 1:
		_rect(ci, x, y, f, 1, Color(1, 1, 1, 0.28))


func _hp_color(v: float) -> Color:
	return C.hp_crit if v <= 0.25 else (C.hp_lo if v <= 0.5 else C.hp)


func _draw_enemy_panel(ci: CanvasItem) -> void:
	var groups: Array = []
	for e in _enemies:
		var g: Dictionary = {}
		for q in groups:
			if q.name == e.name:
				g = q
		if g.is_empty():
			g = { "name": e.name, "n": 0, "slots": [] }
			groups.append(g)
		if e.alive:
			g.n += 1
		g.slots.append(e.slot)
	var rows := groups.slice(0, 4)
	var w := 150.0
	var h := 10.0 + rows.size() * 11
	var x := 8.0
	var y := H - h - 8
	_panel(ci, x, y, w, h, "ENNEMIS", C.ember)
	for n in rows.size():
		var g: Dictionary = rows[n]
		var yy := y + 7 + n * 11
		if not _target.is_empty() and g.slots.has(_target.slot):
			_rect(ci, x + 3, yy - 2, w - 6, 11, C.red1)
		_text(ci, g.name, x + 8, yy, C.ink if g.n > 0 else C.dim, C.night0)
		var cnt := "×%d" % g.n
		_text(ci, cnt, x + w - 8 - PixelFont.width(cnt), yy, C.ember_hi if g.n > 0 else C.dim, C.night0)


func _draw_party_panel(ci: CanvasItem) -> void:
	if _party.is_empty():
		return
	var p: Dictionary = _party[_active]
	var w := 172.0
	var h := 44.0
	var x := W - w - 8
	var y := H - h - 8
	var v: float = float(p.hp) / p.max_hp
	# Les autres héros : bandeaux compacts (nom, PV, PM) empilés au-dessus de la carte.
	var n := 0
	for q in _party:
		if q == p:
			continue
		var bx := x + 36
		var by := y - 22 - n * 13
		var vv: float = float(q.hp) / q.max_hp
		_rect(ci, bx - 1, by - 1, w - 34, 12, C.night0)
		_rect(ci, bx, by, w - 36, 10, C.night2)
		_text(ci, q.name, bx + 3, by + 2, C.ink if q.hp > 0 else C.dim, C.night0)
		_bar(ci, bx + 36, by + 3, 60, 3, vv, _hp_color(vv), C.hp_back)
		_text(ci, str(q.hp), bx + 100, by + 2, C.hp_crit if vv <= 0.25 else C.mute, C.night0)
		if q.max_mp > 0:
			_bar(ci, bx + 36, by + 8, 60, 1, float(q.mp) / q.max_mp, C.mp, C.mp_back)
		n += 1
	_panel(ci, x, y, w, h, p.name, C.mp, 44)
	# Portrait : cadre 34 x 34 qui dépasse au-dessus du panneau.
	var fx := x + 5
	var fy := y - 12
	_rect(ci, fx - 1, fy - 1, 36, 36, C.night0)
	_rect(ci, fx, fy, 34, 34, C.ember)
	_rect(ci, fx + 1, fy + 1, 32, 32, C.blu0)
	_rect(ci, fx + 1, fy + 1, 32, 12, C.blu1)
	if p.get("portrait"):
		ci.draw_texture_rect(p.portrait, Rect2(fx + 1, fy + 1, 32, 32), false)
	elif p.has("color"):
		# Portrait du prototype : la tête et le corps du héros en formes simples, à sa couleur.
		var col: Color = p.color
		ci.draw_rect(Rect2(fx + 9, fy + 20, 16, 13), col.darkened(0.15))
		ci.draw_circle(Vector2(fx + 17, fy + 14), 7.0, col.lightened(0.35))
	# PV : libellé, valeur en grand, maximum en petit, barre longue ; PM : valeur et fine barre au ras du bord.
	var tx := x + 46
	_text(ci, "PV", tx, y + 9, C.ember_hi, C.night0)
	var hp := str(p.hp)
	_text(ci, hp, tx + 15, y + 5, C.hp_crit if v <= 0.25 else C.ink, C.night0, 2)
	_text(ci, "/%d" % p.max_hp, tx + 15 + hp.length() * 12 + 2, y + 12, C.mute, C.night0)
	_bar(ci, tx, y + 22, w - 46 - 8, 5, v, _hp_color(v), C.hp_back)
	_text(ci, "PM", tx, y + 31, C.mp, C.night0)
	_text(ci, "%d/%d" % [p.mp, p.max_mp], tx + 15, y + 31, C.ink, C.night0)
	_bar(ci, x + 3, y + h - 4, w - 6, 2, float(p.mp) / maxf(1.0, p.max_mp), C.mp, C.mp_back)


func _draw_menu(ci: CanvasItem) -> void:
	var rows: Array = _menu.rows
	var targeting: bool = _menu.targeting
	var w := 128.0
	var rh := 11.0
	var mh := 9.0 + rows.size() * rh
	var x := 166.0
	var y := H - mh - 8
	_panel(ci, x, y, w, mh, _menu.title, _menu.accent)
	for n in rows.size():
		var r: Dictionary = rows[n]
		var yy := y + 7 + n * rh
		var sel: bool = n == _menu.selected
		_menu_rects.append(Rect2(x, yy - 2, w, rh))
		if sel:
			_rect(ci, x + 3, yy - 2, w - 6, rh, C.night3 if targeting else C.blu1)
			if not targeting:
				_text(ci, ">", x + 5 + (int(_t * 3) % 2), yy, C.ember_hi, C.night0)
		_text(ci, r.label, x + 14, yy, C.ink if r.ok else C.dim, C.night0)
		if r.has("right"):
			_text(ci, r.right, x + w - 8 - PixelFont.width(r.right), yy, C.mp if r.ok else C.dim, C.night0)
	var tip: String = _menu.tip
	if tip != "":
		var tw := PixelFont.width(tip) + 8
		var tx := clampf(x + w / 2 - tw / 2.0, 4, W - tw - 4)
		var ty := y - 21
		_rect(ci, tx - 1, ty - 1, tw + 2, 13, C.night0)
		_rect(ci, tx, ty, tw, 11, C.night2)
		_text(ci, tip, tx + 4, ty + 2, C.ember_hi if targeting else C.mp)


func _draw_order(ci: CanvasItem) -> void:
	var label := "ORDRE"
	var total := PixelFont.width(label) + 6.0
	for it in _order:
		total += PixelFont.width(it.label) + 8
	var x := roundf((W - total) / 2.0)
	var y := 5.0
	_text(ci, label, x, y + 2, C.mute, C.night0)
	x += PixelFont.width(label) + 6
	for it in _order:
		var w := PixelFont.width(it.label) + 6
		_rect(ci, x - 1, y - 1, w + 2, 11, C.night0)
		_rect(ci, x, y, w, 9, C.ember if it.active else (C.blu1 if it.hero else C.red1))
		_text(ci, it.label, x + 3, y + 1, C.night0 if it.active else C.ink)
		x += w + 2


func _draw_banner(ci: CanvasItem) -> void:
	var b := _banner
	var tw := PixelFont.width(b.text, 2)
	var sw := PixelFont.width(b.sub) if b.sub != "" else 0
	var w := maxi(tw, sw) + 24
	var h := 32 if b.sub != "" else 22
	var cx: float = minf(W - 8 - w / 2.0, 402.0) if b.side else W / 2.0
	var y := 22.0
	var p := minf(1.0, (_t - b.t0) * 6.0)
	var ww := roundf(w * p)
	var x0 := roundf(cx - ww / 2.0)
	_rect(ci, x0 - 1, y - 1, ww + 2, h + 2, C.night0)
	_rect(ci, x0, y, ww, h, C.night2)
	_rect(ci, x0, y, ww, 2, b.color)
	_rect(ci, x0, y + h - 2, ww, 2, b.color)
	if p < 1.0:
		return
	_text(ci, b.text, roundf(cx - tw / 2.0), y + 5, b.color, C.night0, 2)
	if b.sub != "":
		_text(ci, b.sub, roundf(cx - sw / 2.0), y + 22, C.ink, C.night0)


func _draw_target_gauge(ci: CanvasItem) -> void:
	if _target.is_empty():
		return
	var s: Vector2 = _target.pos.round()
	var x := s.x - 12
	var y := s.y - 30
	_bar(ci, x, y, 24, 2, _target.hp, _hp_color(_target.hp), C.hp_back)
	_rect(ci, s.x - 1, y - 5, 3, 1, C.ember_hi)
	_rect(ci, s.x, y - 4, 1, 1, C.ember_hi)


func _draw_popups(ci: CanvasItem) -> void:
	_popups = _popups.filter(func(q): return _t - q.t0 < q.dur)
	for q in _popups:
		var p: float = (_t - q.t0) / q.dur
		var k := 2 if q.big else 1
		var w := PixelFont.width(q.text, k)
		var y: float = q.pos.y - 14.0 * minf(1.0, p * 2.5)
		var a := 1.0 - (p - 0.7) / 0.3 if p > 0.7 else 1.0
		var col: Color = q.color
		_text(ci, q.text, roundf(q.pos.x - w / 2.0), roundf(y), Color(col, a), Color(C.night0, a), k)


func _draw_bursts(ci: CanvasItem) -> void:
	_bursts = _bursts.filter(func(b): return _t - b.t0 < b.dur)
	for b in _bursts:
		var p: float = (_t - b.t0) / b.dur
		var r: float = roundf(b.r * (0.3 + 0.7 * p))
		var cols: Array = b.colors
		for n in 14: # rayons pixelisés
			var ang: float = n / 14.0 * TAU + b.t0
			var rr: float = r * (0.7 if n % 2 else 1.0)
			var col: Color = cols[mini(cols.size() - 1, int(p * cols.size()) + n % 2)]
			_rect(ci, roundf(b.pos.x + cos(ang) * rr) - 1, roundf(b.pos.y + sin(ang) * rr * 0.6) - 1, 2, 2, col)
		if p < 0.5: # cœur de l'éclat
			var c := roundf(b.r * 0.5 * (1.0 - p * 2.0)) + 1
			_rect(ci, b.pos.x - c, b.pos.y - ceilf(c * 0.6), c * 2, ceilf(c * 1.2), cols[0])
