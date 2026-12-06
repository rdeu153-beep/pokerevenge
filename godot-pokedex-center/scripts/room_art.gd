extends Node2D

const BULBASAUR := preload("res://assets/pokemon/0001.png")
const CHARMANDER := preload("res://assets/pokemon/0004.png")
const PIKACHU := preload("res://assets/pokemon/0025.png")
const EEVEE := preload("res://assets/pokemon/0133.png")

const FLOOR := Color("#102d49")
const TILE_A := Color("#143451")
const TILE_B := Color("#163955")
const CYAN := Color("#70eaff")
const PALE := Color("#d2f7ff")
const DARK := Color("#071827")


func _ready() -> void:
	queue_redraw()


func _draw() -> void:
	draw_rect(Rect2(-100, -100, 1800, 1100), Color("#04101c"))
	draw_rect(Rect2(0, 0, 1600, 900), Color("#071827"))
	draw_rect(Rect2(64, 96, 1472, 744), FLOOR)

	for row in range(16):
		for column in range(31):
			var tile_color := TILE_A if (row + column) % 2 == 0 else TILE_B
			draw_rect(Rect2(68 + column * 48, 100 + row * 46, 44, 42), tile_color)
			draw_rect(Rect2(68 + column * 48, 100 + row * 46, 44, 2), Color("#20506b"))

	_draw_walls()
	_draw_walkways()
	_draw_stats_screen(Vector2(420, 145), "REGISTRO")
	_draw_news_console(Vector2(1180, 145))
	_draw_workstation(Vector2(420, 452), "TERMINAL POKÉDEX")
	_draw_workstation(Vector2(1180, 452), "ESTADÍSTICAS")
	_draw_vitrine(Vector2(300, 315), "BULBASAUR", BULBASAUR)
	_draw_vitrine(Vector2(400, 315), "CHARMANDER", CHARMANDER)
	_draw_vitrine(Vector2(500, 315), "PIKACHU", PIKACHU)
	_draw_vitrine(Vector2(600, 315), "EEVEE", EEVEE)
	_draw_capsule_pedestal()
	_draw_research_table(Vector2(1180, 310))
	_draw_library(Vector2(1380, 685))
	_draw_rest_area(Vector2(260, 725))
	_draw_plant(Vector2(150, 230))
	_draw_plant(Vector2(1450, 230))
	_draw_plant(Vector2(150, 545))
	_draw_plant(Vector2(1450, 545))
	_draw_plant(Vector2(660, 205))
	_draw_plant(Vector2(940, 205))
	_draw_plant(Vector2(660, 585))
	_draw_plant(Vector2(940, 585))
	_draw_entry()
	_draw_title()


func _draw_walls() -> void:
	draw_rect(Rect2(0, 0, 1600, 96), Color("#061421"))
	draw_rect(Rect2(0, 840, 1600, 60), Color("#061421"))
	draw_rect(Rect2(0, 0, 64, 900), Color("#061421"))
	draw_rect(Rect2(1536, 0, 64, 900), Color("#061421"))
	draw_rect(Rect2(64, 78, 1472, 8), Color("#236080"))
	draw_rect(Rect2(64, 88, 1472, 4), CYAN)
	draw_rect(Rect2(82, 24, 330, 42), Color("#103653"))
	draw_rect(Rect2(1188, 24, 330, 42), Color("#103653"))
	draw_rect(Rect2(96, 34, 300, 22), Color("#1a4a68"))
	draw_rect(Rect2(1204, 34, 300, 22), Color("#1a4a68"))
	draw_rect(Rect2(96, 34, 300, 3), CYAN)
	draw_rect(Rect2(1204, 34, 300, 3), CYAN)

	for x in range(450, 1160, 86):
		draw_rect(Rect2(x, 20, 54, 48), Color("#0b2236"))
		draw_rect(Rect2(x + 5, 25, 44, 38), Color("#0e304a"))
		draw_rect(Rect2(x + 5, 25, 44, 3), Color("#50b8d5"))

	for y in range(128, 820, 76):
		draw_rect(Rect2(18, y, 28, 48), Color("#0e3048"))
		draw_rect(Rect2(1554, y, 28, 48), Color("#0e3048"))
		draw_rect(Rect2(23, y + 6, 4, 34), CYAN)
		draw_rect(Rect2(1573, y + 6, 4, 34), CYAN)


func _draw_walkways() -> void:
	draw_rect(Rect2(740, 98, 120, 742), Color("#1b4762"))
	draw_rect(Rect2(748, 102, 4, 730), Color("#4b9bb4"))
	draw_rect(Rect2(848, 102, 4, 730), Color("#4b9bb4"))
	draw_rect(Rect2(144, 382, 1312, 56), Color("#19415c"))
	draw_rect(Rect2(144, 384, 1312, 3), Color("#34718b"))
	draw_rect(Rect2(144, 433, 1312, 3), Color("#34718b"))
	draw_circle(Vector2(800, 535), 92, Color(0.08, 0.26, 0.43, 0.58))
	draw_arc(Vector2(800, 535), 88, 0, TAU, 48, Color("#55b9d6"), 4.0)
	draw_arc(Vector2(800, 535), 68, 0, TAU, 48, Color("#2d79a1"), 3.0)
	draw_line(Vector2(714, 535), Vector2(886, 535), Color("#3d95b7"), 4.0)
	draw_circle(Vector2(800, 535), 18, Color("#66c8e1"))
	draw_circle(Vector2(800, 535), 10, Color("#153f61"))

	for y in range(126, 822, 48):
		draw_rect(Rect2(794, y, 12, 4), Color("#70eaff", 0.45))


func _draw_workstation(center: Vector2, label: String) -> void:
	draw_rect(Rect2(center.x - 72, center.y - 68, 144, 76), DARK)
	draw_rect(Rect2(center.x - 65, center.y - 62, 130, 62), Color("#0b2237"))
	draw_rect(Rect2(center.x - 58, center.y - 55, 116, 48), Color("#14516b"))
	draw_rect(Rect2(center.x - 58, center.y - 55, 116, 4), CYAN)
	draw_rect(Rect2(center.x - 50, center.y - 44, 60, 3), Color("#a3f4ff"))
	draw_rect(Rect2(center.x - 50, center.y - 35, 88, 2), Color("#5fc1dc"))
	draw_rect(Rect2(center.x - 50, center.y - 27, 74, 2), Color("#5fc1dc"))
	draw_rect(Rect2(center.x - 132, center.y + 4, 264, 54), DARK)
	draw_rect(Rect2(center.x - 126, center.y + 4, 252, 42), Color("#1b4e68"))
	draw_rect(Rect2(center.x - 118, center.y + 5, 236, 4), PALE)
	draw_rect(Rect2(center.x - 48, center.y + 18, 96, 12), Color("#70cfe4"))
	draw_rect(Rect2(center.x - 34, center.y + 58, 68, 8), Color("#09243a"))
	draw_rect(Rect2(center.x - 54, center.y + 66, 108, 8), Color("#28708d"))
	_draw_label(label, center.x, center.y + 96, 264)


func _draw_stats_screen(center: Vector2, label: String) -> void:
	draw_rect(Rect2(center.x - 58, center.y - 30, 116, 54), DARK)
	draw_rect(Rect2(center.x - 52, center.y - 24, 104, 42), Color("#10506b"))
	draw_rect(Rect2(center.x - 48, center.y - 20, 96, 4), CYAN)
	draw_rect(Rect2(center.x - 46, center.y - 10, 34, 18), Color("#56bdd7"))
	draw_rect(Rect2(center.x - 6, center.y - 8, 12, 16), Color("#b5f7ff"))
	draw_rect(Rect2(center.x + 14, center.y - 15, 28, 23), Color("#2793b1"))
	draw_rect(Rect2(center.x - 58, center.y + 24, 116, 8), PALE)
	_draw_label(label + " · POKÉDEX", center.x, center.y + 52, 220)


func _draw_vitrine(center: Vector2, label: String, pokemon_texture: Texture2D) -> void:
	var frame := Rect2(center.x - 44, center.y - 36, 88, 72)
	draw_rect(frame, DARK)
	draw_rect(Rect2(center.x - 39, center.y - 31, 78, 49), Color("#1d5b73"))
	draw_rect(Rect2(center.x - 36, center.y - 27, 72, 3), Color("#b4f7ff"))
	draw_texture_rect(
		pokemon_texture,
		Rect2(center.x - 20, center.y - 25, 40, 40),
		false
	)
	draw_rect(Rect2(center.x - 44, center.y + 18, 88, 16), PALE)
	draw_rect(Rect2(center.x - 44, center.y + 18, 88, 4), CYAN)
	draw_rect(frame, Color("#5edcf3"), false, 3)
	_draw_label(label, center.x, center.y + 52, 94, 12)


func _draw_capsule_pedestal() -> void:
	draw_rect(Rect2(704, 320, 192, 52), DARK)
	draw_rect(Rect2(712, 326, 176, 38), Color("#1a5873"))
	draw_rect(Rect2(712, 326, 176, 4), PALE)
	draw_rect(Rect2(724, 364, 152, 8), CYAN)
	draw_rect(Rect2(742, 372, 116, 10), Color("#0a2234"))
	draw_rect(Rect2(758, 374, 84, 3), Color("#7beaff"))
	_draw_label("CÁPSULA HOLOGRÁFICA", 800, 398, 260)


func _draw_research_table(center: Vector2) -> void:
	draw_rect(Rect2(center.x - 90, center.y - 38, 180, 76), DARK)
	draw_rect(Rect2(center.x - 84, center.y - 33, 168, 55), Color("#1b4e68"))
	draw_rect(Rect2(center.x - 73, center.y - 23, 62, 34), Color("#77d7e9"))
	draw_rect(Rect2(center.x + 2, center.y - 23, 60, 34), Color("#0d2f47"))
	draw_rect(Rect2(center.x + 8, center.y - 17, 46, 3), CYAN)
	draw_rect(Rect2(center.x + 8, center.y - 9, 36, 2), Color("#74c7db"))
	draw_rect(Rect2(center.x - 90, center.y + 30, 180, 10), PALE)
	_draw_label("MESA DE INVESTIGACIÓN", center.x, center.y + 63, 250)


func _draw_library(center: Vector2) -> void:
	draw_rect(Rect2(center.x - 92, center.y - 34, 184, 68), DARK)
	draw_rect(Rect2(center.x - 86, center.y - 29, 172, 55), Color("#16415b"))
	for shelf_y in [center.y - 22, center.y + 1, center.y + 22]:
		draw_rect(Rect2(center.x - 78, shelf_y, 156, 3), PALE)
	for book_index in range(7):
		var book_x: float = center.x - 72 + book_index * 22
		var book_color := Color("#48b7d4") if book_index % 2 == 0 else Color("#8beaff")
		draw_rect(Rect2(book_x, center.y - 25, 14, 21), book_color)
		draw_rect(Rect2(book_x, center.y + 3, 14, 18), book_color.darkened(0.18))
	_draw_label("BIBLIOTECA", center.x, center.y + 60, 190)


func _draw_rest_area(center: Vector2) -> void:
	draw_rect(Rect2(center.x - 54, center.y - 24, 108, 48), DARK)
	draw_rect(Rect2(center.x - 48, center.y - 18, 96, 36), Color("#26617b"))
	draw_rect(Rect2(center.x - 38, center.y - 10, 54, 18), Color("#b4e9f4"))
	draw_rect(Rect2(center.x - 42, center.y - 26, 62, 5), CYAN)
	draw_rect(Rect2(center.x - 90, center.y - 18, 34, 32), DARK)
	draw_rect(Rect2(center.x - 86, center.y - 14, 26, 24), Color("#3284a0"))
	draw_rect(Rect2(center.x + 56, center.y - 18, 34, 32), DARK)
	draw_rect(Rect2(center.x + 60, center.y - 14, 26, 24), Color("#3284a0"))
	_draw_label("ZONA DE DESCANSO", center.x, center.y + 48, 220)


func _draw_news_console(center: Vector2) -> void:
	draw_rect(Rect2(center.x - 78, center.y - 28, 156, 56), DARK)
	draw_rect(Rect2(center.x - 72, center.y - 23, 144, 42), Color("#16546f"))
	draw_rect(Rect2(center.x - 65, center.y - 16, 130, 4), CYAN)
	draw_rect(Rect2(center.x - 62, center.y - 5, 84, 3), Color("#d2f7ff"))
	draw_rect(Rect2(center.x - 62, center.y + 3, 112, 3), Color("#70cfe4"))
	draw_rect(Rect2(center.x - 78, center.y + 22, 156, 8), PALE)
	_draw_label("PANTALLA DE INFORMACIÓN", center.x, center.y + 53, 260)


func _draw_plant(center: Vector2) -> void:
	draw_rect(Rect2(center.x - 19, center.y + 7, 38, 26), DARK)
	draw_rect(Rect2(center.x - 15, center.y + 11, 30, 18), Color("#28708d"))
	draw_rect(Rect2(center.x - 14, center.y - 7, 12, 18), Color("#45b878"))
	draw_rect(Rect2(center.x - 5, center.y - 20, 13, 30), Color("#59d18a"))
	draw_rect(Rect2(center.x + 5, center.y - 8, 14, 19), Color("#3ea86b"))
	draw_rect(Rect2(center.x - 25, center.y - 1, 13, 9), Color("#72e59a"))
	draw_rect(Rect2(center.x + 12, center.y - 2, 13, 9), Color("#72e59a"))


func _draw_entry() -> void:
	draw_rect(Rect2(670, 824, 260, 16), Color("#0b2235"))
	draw_rect(Rect2(708, 824, 184, 8), CYAN)
	draw_rect(Rect2(740, 840, 120, 60), Color("#123a54"))
	draw_rect(Rect2(748, 840, 104, 4), PALE)
	draw_rect(Rect2(756, 850, 88, 38), Color("#0b2237"))
	draw_rect(Rect2(796, 852, 8, 34), Color("#63e5fa"))
	_draw_label("ENTRADA PRINCIPAL", 800, 817, 250)


func _draw_title() -> void:
	draw_rect(Rect2(616, 28, 368, 42), Color("#0a2033"))
	draw_rect(Rect2(622, 34, 356, 30), Color("#12415c"))
	draw_rect(Rect2(622, 34, 356, 3), CYAN)
	_draw_label("CENTRO POKÉDEX", 800, 56, 340)


func _draw_label(
	text: String,
	center_x: float,
	baseline_y: float,
	width: float,
	font_size: int = 15
) -> void:
	draw_string(
		ThemeDB.fallback_font,
		Vector2(center_x - width * 0.5, baseline_y),
		text,
		HORIZONTAL_ALIGNMENT_CENTER,
		width,
		font_size,
		Color("#c9f5ff")
	)
