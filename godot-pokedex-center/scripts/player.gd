extends CharacterBody2D

signal interaction_requested(target: Area2D)
signal proximity_target_changed(target: Area2D)

const SpriteFrameBuilder = preload("res://animations/player_sprite_frames.gd")

@export var move_speed := 165.0
@export var idle_sheet: Texture2D
@export var walk_sheet: Texture2D

@onready var animated_sprite: AnimatedSprite2D = $AnimatedSprite2D
@onready var interaction_scanner: Area2D = $InteractionScanner
@onready var camera: Camera2D = $Camera2D

var facing := "down"
var current_target: Area2D
var nearby_targets: Array[Area2D] = []


func _ready() -> void:
	animated_sprite.sprite_frames = SpriteFrameBuilder.build(idle_sheet, walk_sheet)
	animated_sprite.play("idle_" + facing)
	interaction_scanner.area_entered.connect(_on_area_entered)
	interaction_scanner.area_exited.connect(_on_area_exited)
	camera.make_current()
	camera.limit_left = 0
	camera.limit_top = 0
	camera.limit_right = 1600
	camera.limit_bottom = 900
	set_process_unhandled_key_input(true)


func _physics_process(_delta: float) -> void:
	var direction := _movement_input()
	velocity = direction * move_speed
	move_and_slide()
	_update_animation(direction)
	_refresh_target()


func _unhandled_key_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_E:
		_refresh_target()
		if is_instance_valid(current_target):
			interaction_requested.emit(current_target)
			get_viewport().set_input_as_handled()


func _movement_input() -> Vector2:
	var horizontal := 0
	var vertical := 0

	if Input.is_action_pressed("move_left") or Input.is_key_pressed(KEY_LEFT):
		horizontal -= 1
	if Input.is_action_pressed("move_right") or Input.is_key_pressed(KEY_RIGHT):
		horizontal += 1
	if Input.is_action_pressed("move_up") or Input.is_key_pressed(KEY_UP):
		vertical -= 1
	if Input.is_action_pressed("move_down") or Input.is_key_pressed(KEY_DOWN):
		vertical += 1

	if horizontal != 0:
		return Vector2(horizontal, 0)
	if vertical != 0:
		return Vector2(0, vertical)
	return Vector2.ZERO


func _update_animation(direction: Vector2) -> void:
	if direction.x < 0:
		facing = "left"
	elif direction.x > 0:
		facing = "right"
	elif direction.y < 0:
		facing = "up"
	elif direction.y > 0:
		facing = "down"

	var prefix := "walk_" if direction != Vector2.ZERO else "idle_"
	var animation_name := prefix + facing
	if animated_sprite.animation != animation_name:
		animated_sprite.play(animation_name)


func _on_area_entered(area: Area2D) -> void:
	if area.has_method("get_payload") and not nearby_targets.has(area):
		nearby_targets.append(area)
	_refresh_target()


func _on_area_exited(area: Area2D) -> void:
	nearby_targets.erase(area)
	_refresh_target()


func _refresh_target() -> void:
	var nearest: Area2D
	var nearest_distance := INF

	for target in nearby_targets:
		if not is_instance_valid(target):
			continue
		var distance := global_position.distance_squared_to(target.global_position)
		if distance < nearest_distance:
			nearest = target
			nearest_distance = distance

	if nearest != current_target:
		current_target = nearest
		proximity_target_changed.emit(current_target)
