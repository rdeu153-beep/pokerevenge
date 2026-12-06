extends CanvasLayer

signal modal_visibility_changed(is_open: bool)
signal pokemon_selected(pokemon_id: StringName)

const CATALOG := [
	{
		"id": "0001",
		"name": "Bulbasaur",
		"type": "Planta / Veneno",
		"note": "Pokémon Semilla; la semilla de su espalda crece con él.",
		"texture": "res://assets/pokemon/0001.png",
	},
	{
		"id": "0004",
		"name": "Charmander",
		"type": "Fuego",
		"note": "Pokémon Lagartija; la llama de su cola refleja su vitalidad.",
		"texture": "res://assets/pokemon/0004.png",
	},
	{
		"id": "0025",
		"name": "Pikachu",
		"type": "Eléctrico",
		"note": "Pokémon Ratón; almacena electricidad en las mejillas.",
		"texture": "res://assets/pokemon/0025.png",
	},
	{
		"id": "0133",
		"name": "Eevee",
		"type": "Normal",
		"note": "Pokémon Evolución; su estructura genética le permite varias evoluciones.",
		"texture": "res://assets/pokemon/0133.png",
	},
]

var overlay: ColorRect
var panel: PanelContainer
var panel_title: Label
var description_label: Label
var preview: TextureRect
var search_input: LineEdit
var results_box: VBoxContainer
var search_area: VBoxContainer
var hint_panel: PanelContainer
var hint_label: Label
var is_panel_open := false


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build_ui()
	set_process_unhandled_key_input(true)


func _build_ui() -> void:
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	var top_label := Label.new()
	top_label.position = Vector2(28, 22)
	top_label.text = "POKÉREVENGE  /  CENTRO POKÉDEX"
	top_label.add_theme_color_override("font_color", Color("#b9f4ff"))
	top_label.add_theme_font_size_override("font_size", 17)
	root.add_child(top_label)

	var controls_label := Label.new()
	controls_label.position = Vector2(28, 48)
	controls_label.text = "WASD / FLECHAS · MOVER     E · INTERACTUAR"
	controls_label.add_theme_color_override("font_color", Color("#75cfe5"))
	controls_label.add_theme_font_size_override("font_size", 13)
	root.add_child(controls_label)

	hint_panel = PanelContainer.new()
	hint_panel.position = Vector2(390, 650)
	hint_panel.size = Vector2(500, 48)
	hint_panel.visible = false
	hint_panel.add_theme_stylebox_override("panel", _panel_style(Color("#09253b"), Color("#70eaff")))
	root.add_child(hint_panel)

	hint_label = Label.new()
	hint_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	hint_label.add_theme_color_override("font_color", Color("#d2f7ff"))
	hint_label.add_theme_font_size_override("font_size", 17)
	hint_panel.add_child(hint_label)

	overlay = ColorRect.new()
	overlay.color = Color(0.01, 0.025, 0.05, 0.76)
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	overlay.visible = false
	root.add_child(overlay)

	panel = PanelContainer.new()
	panel.position = Vector2(240, 82)
	panel.size = Vector2(800, 556)
	panel.visible = false
	panel.add_theme_stylebox_override("panel", _panel_style(Color("#09243a"), Color("#59d9f3")))
	root.add_child(panel)

	var margins := MarginContainer.new()
	margins.add_theme_constant_override("margin_left", 22)
	margins.add_theme_constant_override("margin_right", 22)
	margins.add_theme_constant_override("margin_top", 18)
	margins.add_theme_constant_override("margin_bottom", 18)
	panel.add_child(margins)

	var content := VBoxContainer.new()
	content.add_theme_constant_override("separation", 12)
	margins.add_child(content)

	var header := HBoxContainer.new()
	content.add_child(header)

	panel_title = Label.new()
	panel_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	panel_title.add_theme_color_override("font_color", Color("#d2f7ff"))
	panel_title.add_theme_font_size_override("font_size", 25)
	header.add_child(panel_title)

	var close_button := Button.new()
	close_button.text = "CERRAR  ×"
	close_button.custom_minimum_size = Vector2(116, 38)
	close_button.pressed.connect(close_panel)
	header.add_child(close_button)

	var description_row := HBoxContainer.new()
	description_row.add_theme_constant_override("separation", 18)
	content.add_child(description_row)

	preview = TextureRect.new()
	preview.custom_minimum_size = Vector2(100, 100)
	preview.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	preview.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	preview.visible = false
	description_row.add_child(preview)

	description_label = Label.new()
	description_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	description_label.size_flags_vertical = Control.SIZE_EXPAND_FILL
	description_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	description_label.add_theme_color_override("font_color", Color("#b7e9f4"))
	description_label.add_theme_font_size_override("font_size", 17)
	description_row.add_child(description_label)

	search_area = VBoxContainer.new()
	search_area.add_theme_constant_override("separation", 8)
	content.add_child(search_area)

	search_input = LineEdit.new()
	search_input.placeholder_text = "Buscar Pokémon por nombre o número..."
	search_input.custom_minimum_size = Vector2(0, 42)
	search_input.text_changed.connect(_on_search_text_changed)
	search_area.add_child(search_input)

	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(0, 250)
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	search_area.add_child(scroll)

	results_box = VBoxContainer.new()
	results_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(results_box)

	var footer := Label.new()
	footer.text = "CATÁLOGO LOCAL DE MUESTRA · SIN FUNCIONES ONLINE"
	footer.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	footer.add_theme_color_override("font_color", Color("#69c5db"))
	footer.add_theme_font_size_override("font_size", 12)
	content.add_child(footer)


func _panel_style(background: Color, border: Color) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = background
	style.border_color = border
	style.set_border_width_all(3)
	style.set_corner_radius_all(2)
	style.content_margin_left = 10
	style.content_margin_right = 10
	style.content_margin_top = 10
	style.content_margin_bottom = 10
	return style


func set_interaction_hint(target: Area2D) -> void:
	if not is_instance_valid(target) or not target.has_method("get_payload") or is_panel_open:
		hint_panel.visible = false
		return

	var payload: Dictionary = target.get_payload()
	hint_label.text = "PULSA E PARA INTERACTUAR  ·  " + String(payload.get("title", ""))
	hint_panel.visible = true


func open_interaction(payload: Dictionary) -> void:
	panel_title.text = String(payload.get("title", "Centro Pokédex"))
	description_label.text = String(payload.get("description", ""))
	preview.visible = false
	search_area.visible = String(payload.get("category", "")) == "search"

	var category := String(payload.get("category", ""))
	if category == "progress":
		description_label.text = "Catálogo local: %d especies de muestra disponibles.\n\nEste panel provisional no consulta servicios online; puedes ampliar los registros añadiendo sprites y fichas propias." % CATALOG.size()
	elif category == "news":
		description_label.text = "• Centro Pokédex explorable disponible.\n• La cápsula holográfica acepta los sprites 2D del catálogo.\n• Las funciones de red y los intercambios no están habilitados."
	elif category == "library":
		description_label.text = "REGIONES\nKanto es la región de origen de las cuatro fichas de muestra.\n\nHÁBITATS\nLas notas de hábitat y la historia ampliada quedan preparadas para conectarse a los datos del juego."
	elif category == "research":
		description_label.text = "INVESTIGACIÓN · BULBASAUR\nTipo: Planta / Veneno\n\nLa semilla de su espalda crece desde su nacimiento. Ficha provisional preparada para enlazar estadísticas y datos completos."
	elif category == "rest":
		description_label.text = "Zona de descanso abierta. El suelo queda libre para caminar; no hay intercambios ni actividad online."
	elif category == "search":
		preview.visible = false
		search_input.text = ""
		_refresh_search_results("")
	elif category == "display" or category == "capsule":
		_show_pokemon(String(payload.get("pokemon_id", "")))

	is_panel_open = true
	overlay.visible = true
	panel.visible = true
	hint_panel.visible = false
	modal_visibility_changed.emit(true)
	if category == "search":
		search_input.call_deferred("grab_focus")


func close_panel() -> void:
	if not is_panel_open:
		return
	is_panel_open = false
	overlay.visible = false
	panel.visible = false
	modal_visibility_changed.emit(false)


func _unhandled_key_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_ESCAPE:
		close_panel()
		get_viewport().set_input_as_handled()


func _on_search_text_changed(query: String) -> void:
	_refresh_search_results(query)


func _refresh_search_results(query: String) -> void:
	for child in results_box.get_children():
		results_box.remove_child(child)
		child.queue_free()

	var normalized_query := query.strip_edges().to_lower()
	var match_count := 0
	for entry in CATALOG:
		var searchable := (String(entry["id"]) + " " + String(entry["name"])).to_lower()
		if not normalized_query.is_empty() and not searchable.contains(normalized_query):
			continue
		match_count += 1
		_add_catalog_row(entry)

	if match_count == 0:
		var empty_label := Label.new()
		empty_label.text = "No hay coincidencias en las fichas locales."
		empty_label.add_theme_color_override("font_color", Color("#b7e9f4"))
		results_box.add_child(empty_label)


func _add_catalog_row(entry: Dictionary) -> void:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	results_box.add_child(row)

	var icon := TextureRect.new()
	icon.custom_minimum_size = Vector2(48, 48)
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.texture = load(String(entry["texture"])) as Texture2D
	row.add_child(icon)

	var button := Button.new()
	button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	button.custom_minimum_size = Vector2(0, 48)
	button.text = "#%s  %s  ·  %s" % [String(entry["id"]), String(entry["name"]), String(entry["type"])]
	button.pressed.connect(_on_pokemon_chosen.bind(StringName(entry["id"])))
	row.add_child(button)


func _on_pokemon_chosen(pokemon_id: StringName) -> void:
	var entry := _find_entry(pokemon_id)
	if entry.is_empty():
		push_warning("No existe la ficha local para el ID " + String(pokemon_id))
		return

	_show_pokemon(String(pokemon_id))
	description_label.text = "%s · %s\n\n%s\n\nLa cápsula holográfica ya muestra este sprite." % [
		String(entry["name"]),
		String(entry["type"]),
		String(entry["note"]),
	]
	pokemon_selected.emit(pokemon_id)


func _show_pokemon(pokemon_id: String) -> void:
	var entry := _find_entry(StringName(pokemon_id))
	if entry.is_empty():
		return
	preview.texture = load(String(entry["texture"])) as Texture2D
	preview.visible = true
	description_label.text = "%s · %s\n\n%s" % [
		String(entry["name"]),
		String(entry["type"]),
		String(entry["note"]),
	]


func _find_entry(pokemon_id: StringName) -> Dictionary:
	for entry in CATALOG:
		if StringName(entry["id"]) == pokemon_id:
			return entry
	return {}
