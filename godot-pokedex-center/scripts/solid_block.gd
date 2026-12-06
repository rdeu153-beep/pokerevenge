extends StaticBody2D

@export var block_size := Vector2(96, 64)


func _ready() -> void:
	collision_layer = 1
	collision_mask = 1

	var collision_shape := CollisionShape2D.new()
	var rectangle := RectangleShape2D.new()
	rectangle.size = block_size
	collision_shape.shape = rectangle
	add_child(collision_shape)
