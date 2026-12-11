class_name BattlerView
extends Node3D
## Affichage d'un combattant : un Sprite3D en billboard, toujours tourné vers la caméra, posé par ses pieds
## sur le centre de sa case. Il lit sa planche (une rangée par animation) et joue l'animation demandée,
## puis revient à l'attente. Aucune règle de combat ici.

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
	sprite.modulate = Color(4, 4, 4, sprite.modulate.a)
	var tw := create_tween()
	tw.tween_interval(0.05)
	tw.tween_property(sprite, "modulate", Color(1, 1, 1, sprite.modulate.a), 0.1)


func fade_out(time: float) -> void:
	create_tween().tween_property(sprite, "modulate:a", 0.0, time)


func _process(delta: float) -> void:
	_time += delta
	_apply_frame()


func _apply_frame() -> void:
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
