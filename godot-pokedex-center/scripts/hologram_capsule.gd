extends Node2D

const POKEMON_TEXTURES := {
	"0001": "res://assets/pokemon/0001.png",
	"0004": "res://assets/pokemon/0004.png",
	"0025": "res://assets/pokemon/0025.png",
	"0133": "res://assets/pokemon/0133.png",
}

@export var default_pokemon_id := "0025"

@onready var pokemon_sprite: Sprite2D = $PokemonSprite

var sprite_base_y := 0.0


func _ready() -> void:
	sprite_base_y = pokemon_sprite.position.y
	set_pokemon_by_id(default_pokemon_id)


func _process(_delta: float) -> void:
	var time := float(Time.get_ticks_msec()) / 1000.0
	pokemon_sprite.position.y = sprite_base_y + sin(time * 1.8) * 5.0
	queue_redraw()


func _draw() -> void:
	var time := float(Time.get_ticks_msec()) / 1000.0
	var pulse := 0.5 + 0.5 * sin(time * 2.2)
	var glow := Color(0.22, 0.88, 1.0, 0.18 + pulse * 0.12)
	draw_arc(Vector2(0, 18), 54, 0, TAU, 48, glow, 3.0)
	draw_arc(Vector2(0, 18), 64, 0, TAU, 48, Color(0.35, 0.91, 1.0, 0.32), 2.0)
	draw_line(Vector2(-44, 18), Vector2(44, 18), Color(0.37, 0.91, 1.0, 0.3), 1.0)


func set_pokemon_by_id(pokemon_id: StringName) -> void:
	var key := String(pokemon_id)
	if not POKEMON_TEXTURES.has(key):
		push_warning("No hay sprite holográfico asignado para el ID " + key)
		return

	var texture_path: String = POKEMON_TEXTURES[key]
	var texture := load(texture_path) as Texture2D
	if texture == null:
		push_error("No se pudo cargar el sprite: " + texture_path)
		return

	pokemon_sprite.texture = texture
