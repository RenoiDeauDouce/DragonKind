class_name Rng32
extends RefCounted
## Générateur pseudo-aléatoire mulberry32, identique à rng() de combat.js :
## à graine égale, la version Godot et la version JavaScript tirent les mêmes nombres.
## Les entiers de GDScript font 64 bits : chaque opération est ramenée sur 32 bits non signés.

const MASK := 0xFFFFFFFF

var _state: int


func _init(seed: int = 1) -> void:
	_state = seed & MASK


## Multiplication 32 bits (équivalent de Math.imul), découpée en moitiés de 16 bits pour éviter tout débordement.
static func imul(a: int, b: int) -> int:
	a &= MASK
	b &= MASK
	var ah := a >> 16
	var al := a & 0xFFFF
	var bh := b >> 16
	var bl := b & 0xFFFF
	return (al * bl + (((ah * bl + al * bh) & 0xFFFF) << 16)) & MASK


## Nombre dans [0 ; 1[.
func next_float() -> float:
	_state = (_state + 0x6D2B79F5) & MASK
	var t := _state
	t = imul(t ^ (t >> 15), t | 1)
	t = (t ^ ((t + imul(t ^ (t >> 7), t | 61)) & MASK)) & MASK
	return float((t ^ (t >> 14)) & MASK) / 4294967296.0
