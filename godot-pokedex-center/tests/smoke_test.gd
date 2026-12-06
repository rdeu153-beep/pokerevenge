extends SceneTree


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var packed_scene := load("res://scenes/main.tscn") as PackedScene
	assert(packed_scene != null, "No se pudo cargar la escena principal.")

	var world := packed_scene.instantiate()
	root.add_child(world)
	await physics_frame

	var player := world.get_node("Player") as CharacterBody2D
	assert(player != null, "Falta el jugador controlable.")
	assert(player.get_node("Camera2D") is Camera2D, "El jugador debe tener cámara.")

	player.global_position = Vector2(800, 650)
	await physics_frame
	var start_x: float = player.global_position.x
	Input.action_press("move_right")
	await physics_frame
	await physics_frame
	Input.action_release("move_right")
	assert(player.global_position.x > start_x, "El jugador debe caminar con WASD.")

	var solid_count := 0
	var interactable_count := 0
	var search_terminal: Area2D
	for child in world.get_children():
		if child is StaticBody2D:
			solid_count += 1
		elif child is Area2D and child.has_method("get_payload"):
			interactable_count += 1
			if String(child.get("target_id")) == "search_terminal":
				search_terminal = child

	assert(solid_count == 28, "Se esperaban 28 colisiones de paredes, plantas y mobiliario.")
	assert(interactable_count == 12, "Se esperaban 12 zonas interactivas.")
	assert(search_terminal != null, "Falta el terminal de búsqueda.")

	player.global_position = Vector2(800, 420)
	await physics_frame
	assert(
		player.test_move(player.global_transform, Vector2(0, -80)),
		"El jugador debería chocar con la base de la cápsula."
	)

	player.global_position = Vector2(420, 540)
	await physics_frame
	await physics_frame
	var current_target := player.get("current_target") as Area2D
	assert(current_target == search_terminal, "El terminal debe detectarse por proximidad.")

	var hud := world.get_node("HUD")
	hud.call("open_interaction", current_target.call("get_payload"))
	assert(bool(hud.get("is_panel_open")), "La interacción debe abrir el panel.")
	assert(not player.is_physics_processing(), "El movimiento debe pausarse durante el panel.")
	hud.call("_on_search_text_changed", "pikachu")
	var results_box := hud.get("results_box") as VBoxContainer
	assert(results_box.get_child_count() == 1, "El buscador debe filtrar el catálogo.")
	var result_button := results_box.get_child(0).get_child(1) as Button
	result_button.pressed.emit()
	var capsule := world.get_node("HologramCapsule")
	assert(
		String(capsule.get_node("PokemonSprite").texture.resource_path).ends_with("0025.png"),
		"Seleccionar un resultado debe cambiar el sprite holográfico."
	)
	hud.call("close_panel")
	assert(not bool(hud.get("is_panel_open")), "El panel debe poder cerrarse.")
	assert(player.is_physics_processing(), "El movimiento debe reanudarse al cerrar el panel.")

	capsule.call("set_pokemon_by_id", StringName("0004"))
	assert(
		String(capsule.get_node("PokemonSprite").texture.resource_path).ends_with("0004.png"),
		"La cápsula debe poder cambiar el sprite 2D."
	)

	print("Smoke test OK: escena, colisiones, proximidad, panel modal y sprite holográfico.")
	quit(0)
