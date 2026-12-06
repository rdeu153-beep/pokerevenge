extends Node2D

const ROOM_ART_SCRIPT := preload("res://scripts/room_art.gd")
const SOLID_BLOCK_SCRIPT := preload("res://scripts/solid_block.gd")
const PLAYER_SCENE := preload("res://scenes/player.tscn")
const INTERACTABLE_SCENE := preload("res://scenes/interactable.tscn")
const CAPSULE_SCENE := preload("res://scenes/hologram_capsule.tscn")
const HUD_SCENE := preload("res://interfaces/hud.tscn")

var player: CharacterBody2D
var hud: CanvasLayer
var capsule: Node2D


func _ready() -> void:
	var room_art := Node2D.new()
	room_art.name = "RoomArt"
	room_art.set_script(ROOM_ART_SCRIPT)
	add_child(room_art)

	_create_solids()
	_create_interactables()
	_create_capsule()
	_create_player()
	_create_hud()


func _create_solids() -> void:
	var blocks: Array[Dictionary] = [
		{"name": "NorthWall", "position": Vector2(800, 32), "size": Vector2(1600, 64)},
		{"name": "WestWall", "position": Vector2(32, 450), "size": Vector2(64, 900)},
		{"name": "EastWall", "position": Vector2(1568, 450), "size": Vector2(64, 900)},
		{"name": "EntryWallLeft", "position": Vector2(370, 868), "size": Vector2(740, 64)},
		{"name": "EntryWallRight", "position": Vector2(1230, 868), "size": Vector2(740, 64)},
		{"name": "EntryBoundary", "position": Vector2(800, 930), "size": Vector2(1600, 60)},
		{"name": "CapsuleBase", "position": Vector2(800, 344), "size": Vector2(192, 56)},
		{"name": "VitrineBulbasaur", "position": Vector2(300, 315), "size": Vector2(88, 72)},
		{"name": "VitrineCharmander", "position": Vector2(400, 315), "size": Vector2(88, 72)},
		{"name": "VitrinePikachu", "position": Vector2(500, 315), "size": Vector2(88, 72)},
		{"name": "VitrineEevee", "position": Vector2(600, 315), "size": Vector2(88, 72)},
		{"name": "SearchTerminalDesk", "position": Vector2(420, 481), "size": Vector2(264, 54)},
		{"name": "StatsWallScreen", "position": Vector2(420, 145), "size": Vector2(116, 54)},
		{"name": "StatsDesk", "position": Vector2(1180, 481), "size": Vector2(264, 54)},
		{"name": "ResearchDesk", "position": Vector2(1180, 310), "size": Vector2(180, 76)},
		{"name": "LibraryShelves", "position": Vector2(1380, 685), "size": Vector2(184, 68)},
		{"name": "RestTable", "position": Vector2(260, 725), "size": Vector2(108, 48)},
		{"name": "RestChairLeft", "position": Vector2(187, 725), "size": Vector2(34, 32)},
		{"name": "RestChairRight", "position": Vector2(333, 725), "size": Vector2(34, 32)},
		{"name": "NewsWallScreen", "position": Vector2(1180, 145), "size": Vector2(156, 56)},
		{"name": "PlantWestNorth", "position": Vector2(150, 230), "size": Vector2(50, 54)},
		{"name": "PlantEastNorth", "position": Vector2(1450, 230), "size": Vector2(50, 54)},
		{"name": "PlantWestSouth", "position": Vector2(150, 545), "size": Vector2(50, 54)},
		{"name": "PlantEastSouth", "position": Vector2(1450, 545), "size": Vector2(50, 54)},
		{"name": "PlantNorthCenterLeft", "position": Vector2(660, 205), "size": Vector2(50, 54)},
		{"name": "PlantNorthCenterRight", "position": Vector2(940, 205), "size": Vector2(50, 54)},
		{"name": "PlantSouthCenterLeft", "position": Vector2(660, 585), "size": Vector2(50, 54)},
		{"name": "PlantSouthCenterRight", "position": Vector2(940, 585), "size": Vector2(50, 54)},
	]

	for block in blocks:
		_add_solid(block["name"], block["position"], block["size"])


func _add_solid(block_name: String, block_position: Vector2, block_size: Vector2) -> void:
	var block := StaticBody2D.new()
	block.name = block_name
	block.set_script(SOLID_BLOCK_SCRIPT)
	block.set("block_size", block_size)
	block.position = block_position
	add_child(block)


func _create_interactables() -> void:
	var entries: Array[Dictionary] = [
		{
			"id": "search_terminal",
			"title": "Terminal de búsqueda",
			"category": "search",
			"description": "Busca entre las fichas locales de muestra y elige qué Pokémon mostrar en la cápsula.",
			"position": Vector2(420, 420),
			"pokemon_id": "",
		},
		{
			"id": "hologram_capsule",
			"title": "Cápsula holográfica",
			"category": "capsule",
			"description": "La cápsula usa sprites 2D del proyecto y flota con iluminación cian. Cambia el Pokémon desde el terminal.",
			"position": Vector2(800, 270),
			"pokemon_id": "0025",
		},
		{
			"id": "stats_catalog",
			"title": "Progreso de la Pokédex",
			"category": "progress",
			"description": "Panel provisional de progreso para el catálogo local.",
			"position": Vector2(420, 145),
			"pokemon_id": "",
		},
		{
			"id": "stats_center",
			"title": "Estadísticas del Centro",
			"category": "progress",
			"description": "Resumen local del contenido cargado en esta escena.",
			"position": Vector2(1180, 420),
			"pokemon_id": "",
		},
		{
			"id": "display_bulbasaur",
			"title": "Vitrina · Bulbasaur",
			"category": "display",
			"description": "Pokémon Semilla. Una ficha de muestra para conectar más adelante con los datos completos de la Pokédex.",
			"position": Vector2(300, 315),
			"pokemon_id": "0001",
		},
		{
			"id": "display_charmander",
			"title": "Vitrina · Charmander",
			"category": "display",
			"description": "Pokémon Lagartija. Esta vitrina muestra el sprite 2D local de Charmander.",
			"position": Vector2(400, 315),
			"pokemon_id": "0004",
		},
		{
			"id": "display_pikachu",
			"title": "Vitrina · Pikachu",
			"category": "display",
			"description": "Pokémon Ratón. La ficha y el sprite son una muestra local, no un registro online.",
			"position": Vector2(500, 315),
			"pokemon_id": "0025",
		},
		{
			"id": "display_eevee",
			"title": "Vitrina · Eevee",
			"category": "display",
			"description": "Pokémon Evolución. La vitrina queda preparada para vincularse a una Pokédex más amplia.",
			"position": Vector2(600, 315),
			"pokemon_id": "0133",
		},
		{
			"id": "research_table",
			"title": "Mesa de investigación",
			"category": "research",
			"description": "Zona de consulta avanzada: revisa tipo, número y nota de investigación del Pokémon seleccionado.",
			"position": Vector2(1180, 310),
			"pokemon_id": "0001",
		},
		{
			"id": "news_screen",
			"title": "Pantalla de información",
			"category": "news",
			"description": "Novedades locales del Centro Pokédex.",
			"position": Vector2(1180, 145),
			"pokemon_id": "",
		},
		{
			"id": "library",
			"title": "Biblioteca",
			"category": "library",
			"description": "Consulta apuntes provisionales sobre regiones, hábitats e historia Pokémon.",
			"position": Vector2(1380, 685),
			"pokemon_id": "",
		},
		{
			"id": "rest_area",
			"title": "Zona de descanso",
			"category": "rest",
			"description": "Un espacio libre para caminar y hacer una pausa. No requiere conexión ni intercambios online.",
			"position": Vector2(260, 690),
			"pokemon_id": "",
		},
	]

	for entry in entries:
		var area := INTERACTABLE_SCENE.instantiate() as Area2D
		area.set("target_id", StringName(entry["id"]))
		area.set("display_title", entry["title"])
		area.set("category", StringName(entry["category"]))
		area.set("description", entry["description"])
		area.set("pokemon_id", StringName(entry["pokemon_id"]))
		area.position = entry["position"]
		add_child(area)


func _create_capsule() -> void:
	capsule = CAPSULE_SCENE.instantiate() as Node2D
	capsule.name = "HologramCapsule"
	capsule.position = Vector2(800, 270)
	add_child(capsule)


func _create_player() -> void:
	player = PLAYER_SCENE.instantiate() as CharacterBody2D
	player.name = "Player"
	player.position = Vector2(800, 500)
	add_child(player)
	player.interaction_requested.connect(_on_interaction_requested)


func _create_hud() -> void:
	hud = HUD_SCENE.instantiate() as CanvasLayer
	add_child(hud)
	player.proximity_target_changed.connect(hud.set_interaction_hint)
	hud.modal_visibility_changed.connect(_on_modal_visibility_changed)
	hud.pokemon_selected.connect(capsule.set_pokemon_by_id)


func _on_interaction_requested(target: Area2D) -> void:
	if is_instance_valid(target) and target.has_method("get_payload"):
		hud.open_interaction(target.get_payload())


func _on_modal_visibility_changed(is_open: bool) -> void:
	player.set_physics_process(not is_open)
	player.set_process_unhandled_key_input(not is_open)
