extends SceneTree
## Joue un tour au clavier simulé et enregistre des captures de la scène (vérification visuelle).
##   xvfb-run godot --path game/godot --rendering-driver opengl3 -s res://tests/capture.gd -- /dossier/de/sortie
## Tour joué : Aren attaque, Lyse lance Onde, Kip lance Rafale (combo Gel), puis attaques jusqu'à la fin.

var out_dir := "user://captures"
var battle: Node


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() > 0:
		out_dir = args[0]
	DirAccess.make_dir_recursive_absolute(out_dir)
	battle = load("res://scenes/battle.tscn").instantiate()
	root.add_child(battle)
	_script.call_deferred()


func _press(action: String) -> void:
	var e := InputEventAction.new()
	e.action = action
	e.pressed = true
	Input.parse_input_event(e)
	await process_frame
	var r := InputEventAction.new()
	r.action = action
	r.pressed = false
	Input.parse_input_event(r)
	await create_timer(0.12).timeout


func _shot(name: String) -> void:
	await process_frame
	root.get_viewport().get_texture().get_image().save_png(out_dir.path_join(name + ".png"))


func _script() -> void:
	await create_timer(1.0).timeout
	await _shot("01_menu")
	await _press("ui_accept")
	await _shot("02_cible")
	await _press("ui_accept")                     # Aren : attaque
	for a in ["ui_down", "ui_accept"]:
		await _press(a)
	await _shot("03_magie_lyse")
	await _press("ui_accept")
	await _press("ui_accept")                     # Lyse : Onde
	for a in ["ui_down", "ui_accept"]:
		await _press(a)
	await _shot("04_magie_kip")
	await _press("ui_accept")
	await _press("ui_accept")                     # Kip : Rafale -> combo Gel
	for i in 10:
		await create_timer(0.35).timeout
		await _shot("05_resolution_%02d" % i)
	# Souris : au tour suivant, clic sur le premier ennemi debout (attaque directe du héros actif).
	while battle._phase == "busy":
		await create_timer(0.2).timeout
	var hero: StringName = battle._current
	var foe: Battler = battle.manager.living_enemies()[0]
	var k: float = battle.hud.scale_factor()
	var at: Vector2 = battle.hud._origin() + (battle._foot(foe.id) - Vector2(0, 12)) * k
	var click := InputEventMouseButton.new()
	click.button_index = MOUSE_BUTTON_LEFT
	click.pressed = true
	click.position = at
	Input.parse_input_event(click)
	await process_frame
	await process_frame
	print("souris : ", hero, " -> ", battle.manager.get_battler(hero).command)
	await _shot("06_apres_clic")
	var guard := 0
	while battle._phase != "end" and guard < 3000:
		guard += 1
		if battle._phase == "busy":
			await create_timer(0.2).timeout
		else:
			await _press("ui_accept")
	await create_timer(1.2).timeout
	await _shot("09_fin")
	print("fin : ", battle.manager.state, " au tour ", battle.manager.turn)
	quit()
