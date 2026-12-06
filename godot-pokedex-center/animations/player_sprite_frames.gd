extends RefCounted
class_name PlayerSpriteFrames

const IDLE_FRAME_SIZE := Vector2i(32, 40)
const WALK_FRAME_SIZE := Vector2i(40, 40)
const IDLE_FRAME_COUNT := 3
const WALK_FRAME_COUNT := 6
const DIRECTION_ROWS := {
	"down": 0,
	"right": 2,
	"up": 4,
	"left": 6,
}


static func build(idle_sheet: Texture2D, walk_sheet: Texture2D) -> SpriteFrames:
	var frames := SpriteFrames.new()
	frames.remove_animation("default")

	for direction in DIRECTION_ROWS:
		var row: int = DIRECTION_ROWS[direction]
		_add_animation(frames, "idle_" + direction, idle_sheet, IDLE_FRAME_SIZE, row, IDLE_FRAME_COUNT, 5.0)
		_add_animation(frames, "walk_" + direction, walk_sheet, WALK_FRAME_SIZE, row, WALK_FRAME_COUNT, 10.0)

	return frames


static func _add_animation(
	frames: SpriteFrames,
	animation_name: String,
	sheet: Texture2D,
	frame_size: Vector2i,
	row: int,
	frame_count: int,
	fps: float
) -> void:
	frames.add_animation(animation_name)
	frames.set_animation_loop(animation_name, true)
	frames.set_animation_speed(animation_name, fps)

	for column in range(frame_count):
		var frame := AtlasTexture.new()
		frame.atlas = sheet
		frame.region = Rect2(
			column * frame_size.x,
			row * frame_size.y,
			frame_size.x,
			frame_size.y
		)
		frames.add_frame(animation_name, frame)
