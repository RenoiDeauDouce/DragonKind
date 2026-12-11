class_name BattlerView
extends Node3D
## Affichage d'un combattant, posé par ses pieds sur le centre de sa case. Deux modes :
## - formes géométriques (setup_shape) : maquette grise du prototype, animée par le code ;
## - planche de sprites en billboard (setup), gardée pour plus tard.
## Il joue l'animation demandée, puis revient à l'attente. Aucune règle de combat ici.

signal animation_finished(anim: String)

## Tables d'animation des planches exportées depuis le prototype JavaScript (assets/sprites.json).
const SHEETS := {
	"hero": {
		"size": Vector2i(48, 58), "foot": Vector2i(24, 53), "cols": 8,
		"anims": {
			"idle": [0, 4, 6, true], "attack": [1, 8, 12, false], "magic": [2, 8, 10, false],
			"guard": [3, 6, 10, false], "hurt": [4, 6, 10, false], "ko": [5, 6, 7, false], "victory": [6, 4, 8, true],
		},
	},
	# Héros généré avec SpriteCook : cases de 56 x 64 (image de 48 x 64 et marge pour les élans), pieds en (28, 61).
	"hero_tall": {
		"size": Vector2i(56, 64), "foot": Vector2i(28, 61), "cols": 8,
		"anims": {
			"idle": [0, 4, 6, true], "attack": [1, 8, 12, false], "magic": [2, 8, 10, false],
			"guard": [3, 6, 10, false], "hurt": [4, 6, 10, false], "ko": [5, 6, 7, false], "victory": [6, 4, 8, true],
		},
	},
	# Héros dessiné dans Pixelwright (personnage articulé, vue 3/4 dos) : cases de 72 x 72, pieds en (36, 70).
	# Les durées d'image de Pixelwright sont ramenées à des pas de 50 ms (20 images par seconde), images répétées.
	# Première version SpriteCook (variante 2 réduite, celle que Yoh a retenue) : image de 48 x 64, pieds en (24, 61).
	"hero_sc1": {
		"size": Vector2i(48, 64), "foot": Vector2i(24, 61), "cols": 8,
		"anims": {
			"idle": [0, 4, 6, true], "attack": [1, 8, 12, false], "magic": [2, 8, 10, false],
			"guard": [3, 6, 10, false], "hurt": [4, 6, 10, false], "ko": [5, 6, 7, false], "victory": [6, 4, 8, true],
		},
	},
	"hero_pw": {
		"size": Vector2i(72, 72), "foot": Vector2i(36, 70), "cols": 26,
		"anims": {
			"idle": [0, 20, 20, true], "attack": [1, 16, 20, false], "magic": [2, 20, 20, false],
			"guard": [3, 6, 20, false], "hurt": [4, 9, 20, false], "ko": [5, 10, 20, false], "victory": [6, 26, 20, true],
		},
	},
	"slime": {
		"size": Vector2i(64, 56), "foot": Vector2i(32, 46), "cols": 9,
		"anims": {
			"idle": [0, 9, 8, true], "defense": [1, 9, 10, false], "slide": [2, 9, 12, false],
			"slam": [3, 9, 10, false], "spikes": [4, 9, 10, false], "hurt": [5, 9, 10, false], "ko": [6, 9, 8, false],
		},
	},
}
## Un pixel de sprite = un pixel du plateau : une case de 1 x 1 mesure 32 pixels de large à l'écran (sa diagonale, racine de 2).
const PIXEL_SIZE := 1.41421356 / 32.0

var kind := "hero"
var anim := "idle"
var sprite: Sprite3D

var _sheet: Dictionary
var _time := 0.0
var _phase := 0.0
var _hold := false
var _home := Vector3.ZERO
## Mode formes : pivot animé, matériaux à teinter, rôle (héros ou slime).
var _body: Node3D
var _mats: Array[StandardMaterial3D] = []
var _colors: Array[Color] = []
var _hero := true
var _alpha := 1.0
var _flash := 0.0


func setup(texture: Texture2D, sheet_kind: String, phase: float = 0.0) -> void:
	kind = sheet_kind
	_sheet = SHEETS[kind]
	_phase = phase
	sprite = Sprite3D.new()
	sprite.texture = texture
	sprite.hframes = _sheet.cols
	sprite.vframes = _sheet.anims.size()
	sprite.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	sprite.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	sprite.shaded = false
	sprite.pixel_size = PIXEL_SIZE
	# Point d'appui : les pieds (foot) à l'origine du nœud. L'axe y du Sprite3D monte.
	sprite.centered = false
	sprite.offset = Vector2(-_sheet.foot.x, -(_sheet.size.y - _sheet.foot.y))
	add_child(sprite)
	_home = position
	_apply_frame()


## Mode formes géométriques. Héros : cylindre (corps), sphère (tête) et cône (arme) tourné vers les ennemis.
## Slime : sphère aplatie. Chacun a une ombre ronde au sol. Les durées reprennent celles des planches.
func setup_shape(is_hero: bool, color: Color, phase: float = 0.0) -> void:
	_hero = is_hero
	kind = "hero" if is_hero else "slime"
	_sheet = SHEETS[kind]
	_phase = phase
	var shadow := _mesh(_cylinder(0.26 if is_hero else 0.32, 0.26 if is_hero else 0.32, 0.005), Color(0, 0, 0, 0.35), self)
	shadow.position.y = 0.004
	(shadow.material_override as StandardMaterial3D).transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_mats.clear()
	_colors.clear()
	_body = Node3D.new()
	add_child(_body)
	if is_hero:
		var torso := _mesh(_cylinder(0.15, 0.2, 0.5), color, _body)
		torso.position.y = 0.25
		var head := _mesh(_sphere(0.15, 0.3), color.lightened(0.35), _body)
		head.position.y = 0.66
		# Arme : cône couché vers le haut-gauche de l'écran (les ennemis sont à x décroissant).
		var weapon := _mesh(_cylinder(0.0, 0.06, 0.34), Color("e8d9a0"), _body)
		weapon.position = Vector3(-0.2, 0.36, 0.0)
		weapon.rotation.z = PI / 2.0
	else:
		var blob := _mesh(_sphere(0.28, 0.4), color, _body)
		blob.position.y = 0.2
		var eye := _sphere(0.045, 0.09)
		for dz in [-0.09, 0.09]:
			var e := _mesh(eye, Color("10142a"), _body)
			e.position = Vector3(0.22, 0.27, dz)
	# Un peu plus grand que nature pour rester lisible à la taille des sprites (46 px de haut pour un héros).
	scale = Vector3.ONE * 1.3
	_home = position
	_pose()


func _cylinder(top: float, bottom: float, h: float) -> CylinderMesh:
	var m := CylinderMesh.new()
	m.top_radius = top
	m.bottom_radius = bottom
	m.height = h
	m.radial_segments = 16
	return m


func _sphere(r: float, h: float) -> SphereMesh:
	var m := SphereMesh.new()
	m.radius = r
	m.height = h
	m.radial_segments = 16
	m.rings = 8
	return m


func _mesh(mesh: Mesh, color: Color, parent: Node3D) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	mi.material_override = m
	parent.add_child(mi)
	if parent == _body:
		_mats.append(m)
		_colors.append(color)
	return mi


func set_home(p: Vector3) -> void:
	_home = p
	position = p


## Lance une animation et renvoie sa durée en secondes. hold : rester sur la dernière image (garde, K.-O.).
func play(name: String, hold: bool = false) -> float:
	anim = name
	_time = 0.0
	_hold = hold
	_apply_frame()
	var a: Array = _sheet.anims[name]
	return float(a[1]) / float(a[2])


func duration(name: String) -> float:
	var a: Array = _sheet.anims[name]
	return float(a[1]) / float(a[2])


## Aller-retour vers une cible (coup porté).
func lunge_toward(target: Vector3, distance: float, time: float) -> void:
	var dir := (target - _home)
	dir.y = 0.0
	dir = dir.normalized() * distance
	var tw := create_tween().set_trans(Tween.TRANS_SINE)
	tw.tween_property(self, "position", _home + dir, time * 0.5).set_ease(Tween.EASE_OUT)
	tw.tween_property(self, "position", _home, time * 0.5).set_ease(Tween.EASE_IN)


## Éclair blanc à l'impact : les couleurs claires saturent au blanc, le contour reste sombre.
func flash() -> void:
	if _body:
		_flash = 0.15
		return
	sprite.modulate = Color(4, 4, 4, sprite.modulate.a)
	var tw := create_tween()
	tw.tween_interval(0.05)
	tw.tween_property(sprite, "modulate", Color(1, 1, 1, sprite.modulate.a), 0.1)


func fade_out(time: float) -> void:
	if _body:
		for m in _mats:
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		create_tween().tween_property(self, "_alpha", 0.0, time)
		return
	create_tween().tween_property(sprite, "modulate:a", 0.0, time)


func _process(delta: float) -> void:
	_time += delta
	_flash = maxf(0.0, _flash - delta)
	_apply_frame()


func _apply_frame() -> void:
	if _body:
		var d := duration(anim)
		if not _sheet.anims[anim][3] and _time >= d and not _hold:
			var done := anim
			anim = "idle"
			_time = 0.0
			animation_finished.emit(done)
		_pose()
		return
	if sprite == null:
		return
	var a: Array = _sheet.anims[anim]
	var row: int = a[0]
	var count: int = a[1]
	var fps: float = a[2]
	var loop: bool = a[3]
	var t := _time + (_phase if anim == "idle" else 0.0)
	var k := int(floor(t * fps))
	if not loop and k >= count and not _hold:
		var done := anim
		anim = "idle"
		_time = 0.0
		animation_finished.emit(done)
		_apply_frame()
		return
	var i := posmod(k, count) if loop else clampi(k, 0, count - 1)
	sprite.frame = row * _sheet.cols + i


## Pose procédurale du mode formes. k : avancement de 0 à 1 dans l'animation.
func _pose() -> void:
	var d := duration(anim)
	var k := clampf(_time / d, 0.0, 1.0)
	var t := _time + _phase
	var pos := Vector3.ZERO
	var rot := Vector3.ZERO
	var sc := Vector3.ONE
	var tint := Color(0, 0, 0, 0)
	match anim:
		"idle":
			var b := sin(TAU * 1.2 * t)
			if _hero:
				pos.y = 0.015 * b
			else:
				sc = Vector3(1.0 - 0.05 * b, 1.0 + 0.08 * b, 1.0 - 0.05 * b)
		"attack", "slam", "slide":
			# Armé, puis détente : le corps se penche vers la cible.
			var s := sin(PI * k)
			rot.z = 0.5 * s
			sc = Vector3(1.0 + 0.1 * s, 1.0 - 0.1 * s, 1.0)
			if anim == "slam":
				pos.y = 0.35 * s
		"magic", "spikes":
			rot.y = TAU * 2.0 * k
			pos.y = 0.12 * sin(PI * k)
			tint = Color(0.5, 0.7, 1.0, 0.5 * sin(PI * k))
		"guard", "defense":
			var g := minf(1.0, k * 4.0)
			sc = Vector3(1.0 + 0.12 * g, 1.0 - 0.2 * g, 1.0 + 0.12 * g)
		"hurt":
			pos.x = 0.06 * sin(TAU * 8.0 * k) * (1.0 - k)
			tint = Color(1.0, 0.2, 0.2, 0.6 * (1.0 - k))
		"ko":
			if _hero:
				rot.z = -PI / 2.0 * k
				pos.y = -0.05 * k
			else:
				sc = Vector3(1.0 + 0.3 * k, 1.0 - 0.8 * k, 1.0 + 0.3 * k)
			tint = Color(0.2, 0.2, 0.25, 0.6 * k)
		"victory":
			pos.y = 0.18 * absf(sin(TAU * 1.5 * t))
	_body.position = pos
	_body.rotation = rot
	_body.scale = sc
	if _flash > 0.0:
		tint = Color(1, 1, 1, 1)
	for i in _mats.size():
		var c := _colors[i].lerp(Color(tint.r, tint.g, tint.b), tint.a)
		c.a = _alpha
		_mats[i].albedo_color = c
