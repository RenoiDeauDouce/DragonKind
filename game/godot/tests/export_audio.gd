extends SceneTree
## Exporte les sons synthétisés par BattleAudio en fichiers .wav, pour les écouter hors du jeu.
##   godot --headless --path game/godot -s res://tests/export_audio.gd -- /dossier/de/sortie

func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var out := args[0] if args.size() > 0 else "user://sons"
	DirAccess.make_dir_recursive_absolute(out)
	var a := BattleAudio.new()
	a.build()
	for n in a.sounds:
		a.sounds[n].save_to_wav(out.path_join("%s.wav" % n))
		print(n, " : ", snappedf(a.sounds[n].get_length(), 0.01), " s")
	a.free()
	quit()
