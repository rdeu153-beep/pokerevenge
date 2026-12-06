extends Area2D

@export var target_id: StringName
@export var display_title := "Objeto interactivo"
@export_multiline var description := ""
@export var category: StringName
@export var pokemon_id: StringName
@export var interaction_radius := 78.0


func _ready() -> void:
	collision_layer = 2
	collision_mask = 0
	var collision_shape := get_node_or_null("ProximityShape") as CollisionShape2D
	if collision_shape == null:
		collision_shape = CollisionShape2D.new()
		collision_shape.name = "ProximityShape"
		add_child(collision_shape)

	var circle := collision_shape.shape as CircleShape2D
	if circle == null:
		circle = CircleShape2D.new()
		collision_shape.shape = circle
	circle.radius = interaction_radius


func get_payload() -> Dictionary:
	return {
		"target_id": target_id,
		"title": display_title,
		"description": description,
		"category": category,
		"pokemon_id": pokemon_id,
	}
