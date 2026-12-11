class_name BattleFx
extends Node3D
## Effets 3D du combat : gerbes de particules carrées (pixels), une recette par élément et par combo.
## Les particules sont des CPUParticles3D (compatibles avec le rendu « Compatibilité »), en billboard,
## dessinées par-dessus le plateau, et se libèrent seules à la fin de leur vie.

## Un pixel de particule = 2 pixels du plateau.
const PIXEL := 2.0 * 1.41421356 / 32.0

## Recettes : couleurs (du début à la fin de vie), nombre, vie, vitesse, gravité, dispersion, tourbillon.
const RECIPES := {
	"braise": { "colors": ["fff1b0", "ffd36b", "de7a36", "93302a"], "amount": 28, "life": 0.7, "speed": [1.2, 2.6], "gravity": Vector3(0, 2.0, 0), "spread": 70.0, "swirl": 0.0 },
	"eau": { "colors": ["e8fbff", "bff4ff", "4ea9f8", "2443b8"], "amount": 30, "life": 0.7, "speed": [1.6, 3.0], "gravity": Vector3(0, -7.0, 0), "spread": 60.0, "swirl": 0.0 },
	"vent": { "colors": ["f6ffe8", "c9f5a8", "6fd07a", "2f8a5a"], "amount": 30, "life": 0.6, "speed": [0.6, 1.2], "gravity": Vector3.ZERO, "spread": 180.0, "swirl": 9.0 },
	"strike": { "colors": ["ffffff", "ffe7b8", "de7a36"], "amount": 14, "life": 0.3, "speed": [2.5, 4.5], "gravity": Vector3(0, -6.0, 0), "spread": 180.0, "swirl": 0.0 },
	"heal": { "colors": ["f0ffe8", "9df0a0", "3fbf6a"], "amount": 20, "life": 0.9, "speed": [0.4, 0.9], "gravity": Vector3(0, 1.5, 0), "spread": 30.0, "swirl": 3.0 },
	# Combos
	"TEMPÊTE DE CENDRES": { "colors": ["ffd36b", "de7a36", "575b77", "2a2d3a"], "amount": 70, "life": 1.3, "speed": [0.8, 2.0], "gravity": Vector3(0, 1.2, 0), "spread": 180.0, "swirl": 7.0 },
	"GEL": { "colors": ["ffffff", "e8fbff", "8fdcfd", "4ea9f8"], "amount": 60, "life": 1.1, "speed": [1.5, 3.2], "gravity": Vector3(0, -5.0, 0), "spread": 180.0, "swirl": 2.0 },
	"VAPEUR": { "colors": ["ffffff", "e6ecff", "a9aabd", "575b77"], "amount": 50, "life": 1.4, "speed": [0.5, 1.4], "gravity": Vector3(0, 2.2, 0), "spread": 50.0, "swirl": 4.0 },
}

var _material: StandardMaterial3D


func _ready() -> void:
	_material = StandardMaterial3D.new()
	_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_material.vertex_color_use_as_albedo = true
	_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_material.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	_material.no_depth_test = true
	_material.render_priority = 6


## Lance une gerbe en pos. recipe : élément (braise, eau, vent), strike, heal, ou nom de combo. big : double la gerbe.
func spawn(recipe: String, pos: Vector3, big: bool = false) -> void:
	var r: Dictionary = RECIPES.get(recipe, RECIPES.strike)
	var p := CPUParticles3D.new()
	var quad := QuadMesh.new()
	quad.size = Vector2(PIXEL, PIXEL)
	quad.material = _material
	p.mesh = quad
	p.amount = r.amount * (2 if big else 1)
	p.lifetime = r.life
	p.one_shot = true
	p.explosiveness = 0.85
	p.randomness = 0.5
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	p.emission_sphere_radius = 0.35 if big else 0.2
	p.direction = Vector3.UP
	p.spread = r.spread
	p.initial_velocity_min = r.speed[0]
	p.initial_velocity_max = r.speed[1]
	p.gravity = r.gravity
	p.damping_min = 1.0
	p.damping_max = 2.5
	p.tangential_accel_min = r.swirl * 0.6
	p.tangential_accel_max = r.swirl
	p.scale_amount_min = 0.8
	p.scale_amount_max = 1.6 if big else 1.2
	var g := Gradient.new()
	var cols: Array = r.colors
	g.offsets = PackedFloat32Array(range(cols.size()).map(func(i): return float(i) / (cols.size() - 1)))
	g.colors = PackedColorArray(cols.map(func(c): return Color(c)))
	g.set_color(cols.size() - 1, Color(Color(cols[-1]), 0.0))
	p.color_ramp = g
	p.position = pos
	add_child(p)
	p.emitting = true
	get_tree().create_timer(r.life + 0.3).timeout.connect(p.queue_free)
