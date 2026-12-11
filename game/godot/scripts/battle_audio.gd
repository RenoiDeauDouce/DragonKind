class_name BattleAudio
extends Node
## Son du combat, entièrement synthétisé au lancement (aucun fichier audio) : bruitages 16 bits en ondes
## carrées, triangles et bruit, et une boucle de musique de combat (La mineur, 140 bpm, 8 mesures).
## play("hit") joue un bruitage ; la musique démarre avec start_music().

const RATE := 22050

var sounds := {} # nom -> AudioStreamWAV
var _players: Array[AudioStreamPlayer] = []
var _next := 0
var _music: AudioStreamPlayer


func _ready() -> void:
	build()
	for i in 8:
		var p := AudioStreamPlayer.new()
		p.volume_db = -6.0
		add_child(p)
		_players.append(p)
	_music = AudioStreamPlayer.new()
	_music.stream = sounds.music
	_music.volume_db = -15.0
	add_child(_music)


func play(name: String, pitch: float = 1.0) -> void:
	if not sounds.has(name) or _players.is_empty():
		return
	var p := _players[_next]
	_next = (_next + 1) % _players.size()
	p.stream = sounds[name]
	p.pitch_scale = pitch
	p.play()


func start_music() -> void:
	if not _music.playing:
		_music.play()


func stop_music() -> void:
	_music.stop()


## Construit tous les sons (appelé une fois ; utilisable sans arbre de scène pour exporter les .wav).
func build() -> void:
	if not sounds.is_empty():
		return
	sounds.move = _wav(_tone(880, 880, 0.04, "square", 0.25))
	sounds.confirm = _wav(_cat([_tone(660, 660, 0.05, "square", 0.3), _tone(990, 990, 0.08, "square", 0.3)]))
	sounds.back = _wav(_cat([_tone(520, 520, 0.05, "square", 0.25), _tone(390, 390, 0.07, "square", 0.25)]))
	sounds.hit = _wav(_mix([_noise(0.12, 0.45, 0.35), _tone(140, 50, 0.14, "sine", 0.55)]))
	sounds.heavy = _wav(_mix([_noise(0.2, 0.5, 0.2), _tone(110, 35, 0.22, "square", 0.35)]))
	sounds.cast = _wav(_vibrato(_tone(400, 1300, 0.38, "triangle", 0.45)))
	sounds.combo = _wav(_mix([_tone(220, 880, 0.75, "saw", 0.22), _tone(277, 1108, 0.75, "saw", 0.18), _tone(330, 1320, 0.75, "saw", 0.18), _noise(0.75, 0.15, 0.6)]))
	sounds.heal = _wav(_cat([_tone(523, 523, 0.07, "triangle", 0.4), _tone(659, 659, 0.07, "triangle", 0.4), _tone(784, 784, 0.07, "triangle", 0.4), _tone(1046, 1046, 0.16, "triangle", 0.4)]))
	sounds.guard = _wav(_mix([_tone(300, 300, 0.15, "triangle", 0.4), _tone(452, 452, 0.15, "triangle", 0.3)]))
	sounds.ko = _wav(_tone(600, 70, 0.5, "square", 0.3))
	sounds.victory = _wav(_cat([_tone(523, 523, 0.12, "square", 0.3), _tone(659, 659, 0.12, "square", 0.3), _tone(784, 784, 0.12, "square", 0.3), _tone(1046, 1046, 0.45, "square", 0.3)]))
	sounds.defeat = _wav(_cat([_tone(440, 440, 0.2, "triangle", 0.4), _tone(415, 415, 0.2, "triangle", 0.4), _tone(392, 392, 0.2, "triangle", 0.4), _tone(330, 330, 0.6, "triangle", 0.4)]))
	var music := _wav(_music_loop())
	music.loop_mode = AudioStreamWAV.LOOP_FORWARD
	music.loop_end = music.data.size() / 2
	sounds.music = music


# ---- Synthèse ----

## Note de f0 à f1 Hz (glissando), avec attaque brève et extinction linéaire.
func _tone(f0: float, f1: float, dur: float, wave: String, vol: float) -> PackedFloat32Array:
	var n := int(dur * RATE)
	var out := PackedFloat32Array()
	out.resize(n)
	var phase := 0.0
	for i in n:
		var t := float(i) / n
		phase += (f0 + (f1 - f0) * t) / RATE
		var x := fmod(phase, 1.0)
		var s := 0.0
		match wave:
			"square":
				s = 1.0 if x < 0.5 else -1.0
			"triangle":
				s = 4.0 * absf(x - 0.5) - 1.0
			"saw":
				s = 2.0 * x - 1.0
			_:
				s = sin(TAU * x)
		var env := minf(1.0, i / (0.005 * RATE)) * (1.0 - t)
		out[i] = s * env * vol
	return out


## Bruit blanc filtré (passe-bas simple, smooth entre 0 et 1), extinction rapide.
func _noise(dur: float, vol: float, smooth: float) -> PackedFloat32Array:
	var n := int(dur * RATE)
	var out := PackedFloat32Array()
	out.resize(n)
	var rng := RandomNumberGenerator.new()
	rng.seed = 1234
	var y := 0.0
	for i in n:
		y = lerpf(rng.randf_range(-1.0, 1.0), y, smooth)
		out[i] = y * vol * pow(1.0 - float(i) / n, 2.0)
	return out


func _vibrato(a: PackedFloat32Array) -> PackedFloat32Array:
	for i in a.size():
		a[i] *= 0.75 + 0.25 * sin(TAU * 18.0 * i / RATE)
	return a


func _cat(parts: Array) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	for p in parts:
		out.append_array(p)
	return out


func _mix(parts: Array) -> PackedFloat32Array:
	var n := 0
	for p in parts:
		n = maxi(n, p.size())
	var out := PackedFloat32Array()
	out.resize(n)
	for p in parts:
		for i in p.size():
			out[i] += p[i]
	return out


## Boucle de combat : basse en triangle (croches), arpège en carré discret, caisse en bruit sur les temps 2 et 4.
func _music_loop() -> PackedFloat32Array:
	var bpm := 140.0
	var eighth := 60.0 / bpm / 2.0
	var chords := [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]] # La m, Fa, Do, Sol (MIDI)
	var out := PackedFloat32Array()
	for bar in 8:
		var ch: Array = chords[bar % 4]
		for k in 8:
			var bass := _tone(_hz(ch[0] - 24), _hz(ch[0] - 24), eighth, "triangle", 0.5)
			var arp_note: int = ch[[0, 1, 2, 1, 0, 2, 1, 2][k]] + (12 if bar >= 4 and k % 2 == 1 else 0)
			var arp := _tone(_hz(arp_note), _hz(arp_note), eighth * 0.8, "square", 0.12)
			var parts := [bass, arp]
			if k == 2 or k == 6:
				parts.append(_noise(eighth * 0.6, 0.25, 0.1))
			var step := _mix(parts)
			step.resize(int(eighth * RATE))
			out.append_array(step)
	return out


func _hz(midi: int) -> float:
	return 440.0 * pow(2.0, (midi - 69) / 12.0)


func _wav(samples: PackedFloat32Array) -> AudioStreamWAV:
	var data := PackedByteArray()
	data.resize(samples.size() * 2)
	for i in samples.size():
		data.encode_s16(i * 2, int(clampf(samples[i], -1.0, 1.0) * 32000.0))
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = RATE
	w.stereo = false
	w.data = data
	return w
