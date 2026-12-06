export const RESOURCE = {
  wood: { name: "Madera", icon: "▰" },
  stone: { name: "Piedra", icon: "◆" },
  ore: { name: "Mineral", icon: "◈" },
  herb: { name: "Hierba", icon: "❧" },
  berries: { name: "Bayas", icon: "●" },
  crystal: { name: "Cristal", icon: "◇" },
  pokeball: { name: "Poké Ball", icon: "◒" },
  potion: { name: "Poción", icon: "✚" },
  plank: { name: "Tablón", icon: "▤" },
  bridge: { name: "Puente", icon: "▥" }
};

export const SPECIES = {
  bulbasaur: { id: 1, name: "Bulbasaur", type: "Planta", rarity: "Común", biome: ["forest", "meadow"], role: "Recolecta hierbas", ability: "Las plantas cercanas rinden el doble.", color: "#7fb46d", attack: 8, maxHp: 38, drop: "herb", portrait: "0001.png", evolutions: [{ level: 8, id: "ivysaur" }] },
  ivysaur: { id: 2, name: "Ivysaur", type: "Planta", rarity: "Raro", biome: ["forest"], role: "Cultiva bayas", ability: "Acelera las granjas de bayas.", color: "#6d9d76", attack: 14, maxHp: 55, drop: "berries", portrait: "0002.png", evolvesFrom: "bulbasaur", evolutions: [{ level: 16, id: "venusaur" }] },
  venusaur: { id: 3, name: "Venusaur", type: "Planta", rarity: "Épico", biome: ["forest"], role: "Jardinero experto", ability: "Las plantas cercanas rinden el triple.", color: "#5c925f", attack: 22, maxHp: 88, drop: "herb", portrait: "0003.png", evolvesFrom: "ivysaur", evolutions: [] },
  charmander: { id: 4, name: "Charmander", type: "Fuego", rarity: "Común", biome: ["meadow", "mountain"], role: "Minero ígneo", ability: "Obtiene mineral extra al extraer vetas.", color: "#df9a61", attack: 10, maxHp: 35, drop: "ore", portrait: "0004.png", evolutions: [{ level: 8, id: "charmeleon" }] },
  charmeleon: { id: 5, name: "Charmeleon", type: "Fuego", rarity: "Raro", biome: ["mountain"], role: "Minero ígneo", ability: "Duplica minerales de roca.", color: "#d7855c", attack: 17, maxHp: 59, drop: "ore", portrait: "0005.png", evolvesFrom: "charmander", evolutions: [{ level: 16, id: "charizard" }] },
  charizard: { id: 6, name: "Charizard", type: "Fuego / Volador", rarity: "Épico", biome: ["mountain"], role: "Explorador del cielo", ability: "Aumenta la energía y el daño del equipo.", color: "#df8750", attack: 26, maxHp: 92, drop: "ore", portrait: "0006.png", evolvesFrom: "charmeleon", evolutions: [] },
  squirtle: { id: 7, name: "Squirtle", type: "Agua", rarity: "Común", biome: ["beach", "meadow"], role: "Riega cultivos", ability: "Riega y acelera las granjas.", color: "#76a6cf", attack: 9, maxHp: 42, drop: "berries", portrait: "0007.png", evolutions: [{ level: 8, id: "wartortle" }] },
  wartortle: { id: 8, name: "Wartortle", type: "Agua", rarity: "Raro", biome: ["beach"], role: "Pescador", ability: "Encuentra bayas y minerales en la costa.", color: "#7599bd", attack: 16, maxHp: 62, drop: "berries", portrait: "0008.png", evolvesFrom: "squirtle", evolutions: [{ level: 16, id: "blastoise" }] },
  blastoise: { id: 9, name: "Blastoise", type: "Agua", rarity: "Épico", biome: ["beach"], role: "Guardián de la costa", ability: "Reduce el daño que recibe el equipo.", color: "#668ba8", attack: 25, maxHp: 96, drop: "berries", portrait: "0009.png", evolvesFrom: "wartortle", evolutions: [] },
  oddish: { id: 43, name: "Oddish", type: "Planta", rarity: "Común", biome: ["forest"], role: "Recolector de hierbas", ability: "A veces encuentra una hierba extra.", color: "#728aa7", attack: 7, maxHp: 32, drop: "herb", portrait: "0043.png", evolutions: [] },
  geodude: { id: 74, name: "Geodude", type: "Roca", rarity: "Común", biome: ["cave", "mountain"], role: "Minero", ability: "Rompe rocas sin gastar energía.", color: "#a99a78", attack: 11, maxHp: 48, drop: "stone", portrait: "0074.png", evolutions: [{ level: 8, id: "graveler" }] },
  graveler: { id: 75, name: "Graveler", type: "Roca", rarity: "Raro", biome: ["cave"], role: "Minero experto", ability: "Encuentra mineral al extraer piedra.", color: "#9d8b6b", attack: 18, maxHp: 73, drop: "ore", portrait: "0075.png", evolvesFrom: "geodude", evolutions: [] },
  pikachu: { id: 25, name: "Pikachu", type: "Eléctrico", rarity: "Poco común", biome: ["forest", "meadow"], role: "Genera energía", ability: "Recupera energía poco a poco.", color: "#e5cb72", attack: 13, maxHp: 40, drop: "berries", portrait: "0025.png", evolutions: [] },
  eevee: { id: 133, name: "Eevee", type: "Normal", rarity: "Poco común", biome: ["meadow"], role: "Compañero adaptable", ability: "Aumenta ligeramente toda la recolección.", color: "#b78f69", attack: 11, maxHp: 44, drop: "herb", portrait: "0133.png", evolutions: [] },
  meowth: { id: 52, name: "Meowth", type: "Normal", rarity: "Poco común", biome: ["beach", "meadow"], role: "Recolector de objetos", ability: "A veces encuentra bayas adicionales.", color: "#d5c092", attack: 12, maxHp: 42, drop: "berries", portrait: "0052.png", evolutions: [] },
  gastly: { id: 92, name: "Gastly", type: "Fantasma", rarity: "Raro", biome: ["cave"], role: "Excavador espectral", ability: "Encuentra cristales en cuevas.", color: "#ae8ac8", attack: 16, maxHp: 37, drop: "crystal", portrait: "0092.png", evolutions: [] },
  abra: { id: 63, name: "Abra", type: "Psíquico", rarity: "Raro", biome: ["special"], role: "Explorador", ability: "Atrae Pokémon salvajes raros.", color: "#c59e75", attack: 17, maxHp: 34, drop: "crystal", portrait: "0063.png", evolutions: [] }
};

export const BIOMES = {
  forest: { name: "Bosque Susurrante", island: "ISLA VERDE", level: 1, color: "#477452", accent: "#8bab68", resources: ["tree", "tree", "bush", "grass", "rock"], wild: ["bulbasaur", "oddish", "pikachu"], boss: "Trevenant, guardián del bosque" },
  meadow: { name: "Pradera del Alba", island: "ISLA VERDE", level: 1, color: "#66915b", accent: "#a1bf72", resources: ["tree", "grass", "grass", "bush", "rock"], wild: ["charmander", "squirtle", "eevee", "pikachu"], boss: "Rapidash, llama del alba" },
  beach: { name: "Costa Espumosa", island: "ISLA CORAL", level: 3, color: "#a9a16c", accent: "#d1c17d", resources: ["driftwood", "bush", "rock", "grass"], wild: ["squirtle", "meowth", "pikachu"], boss: "Lapras, vigía de la marea" },
  mountain: { name: "Cumbres de Brasa", island: "ISLA ROCA", level: 4, color: "#777968", accent: "#a9a58b", resources: ["rock", "ore", "rock", "tree"], wild: ["charmander", "geodude", "graveler"], boss: "Golem, titán de la cumbre" },
  cave: { name: "Cueva de Cristal", island: "ISLA SOMBRA", level: 5, color: "#525d65", accent: "#8d9ba4", resources: ["rock", "ore", "crystal", "rock"], wild: ["geodude", "graveler", "gastly"], boss: "Gengar, eco de la cueva" },
  special: { name: "Jardín Celeste", island: "ISLA NUBE", level: 7, color: "#658779", accent: "#afcf9e", resources: ["grass", "crystal", "bush", "ore"], wild: ["abra", "bulbasaur", "eevee"], boss: "Dragonite, guardián de las nubes" }
};

export const RECIPES = [
  { id: "pokeball", name: "Poké Ball", icon: "◒", description: "Captura un Pokémon salvaje debilitado.", cost: { berries: 3, ore: 1 }, output: { pokeball: 1 }, unlock: 1 },
  { id: "potion", name: "Poción", icon: "✚", description: "Restaura 45 puntos de salud.", cost: { berries: 2, herb: 2 }, output: { potion: 1 }, unlock: 1 },
  { id: "plank", name: "Tablones", icon: "▤", description: "Madera preparada para construir.", cost: { wood: 3 }, output: { plank: 2 }, unlock: 1 },
  { id: "axe1", name: "Hacha reforzada", icon: "↗", description: "Aumenta el daño a árboles.", cost: { wood: 12, stone: 5 }, tool: "axe", level: 1, unlock: 2 },
  { id: "pickaxe1", name: "Pico reforzado", icon: "⌁", description: "Aumenta el daño a rocas y minerales.", cost: { wood: 8, stone: 12 }, tool: "pickaxe", level: 1, unlock: 2 },
  { id: "bridge", name: "Puente de madera", icon: "▥", description: "Abre el paso a una nueva isla.", cost: { plank: 8, stone: 6 }, output: { bridge: 1 }, unlock: 3 },
  { id: "superball", name: "Super Ball", icon: "◉", description: "Una captura más fiable en combate.", cost: { berries: 6, ore: 3 }, output: { pokeball: 3 }, unlock: 5 }
];

export const BUILDINGS = [
  { id: "house", name: "Cabaña", icon: "⌂", description: "Tu refugio. Descansar aquí restaura la salud.", cost: { wood: 18, stone: 8, plank: 6 }, effect: "Descanso y punto de regreso." },
  { id: "pokecenter", name: "Centro Pokémon", icon: "✚", description: "Cura a tu equipo y acelera su entrenamiento.", cost: { wood: 20, stone: 14, berries: 8 }, effect: "Cura al equipo cada amanecer." },
  { id: "farm", name: "Granja de bayas", icon: "♧", description: "Produce bayas automáticamente con el tiempo.", cost: { wood: 12, stone: 4, berries: 2 }, effect: "Genera bayas cada día." },
  { id: "storage", name: "Almacén", icon: "▤", description: "Organiza tus materiales en el refugio.", cost: { wood: 15, stone: 10, plank: 4 }, effect: "Desbloquea espacio de almacenamiento." },
  { id: "workshop", name: "Taller", icon: "⚒", description: "Con un Pokémon trabajador, genera objetos.", cost: { wood: 18, stone: 12, ore: 3 }, effect: "El compañero acelera la producción." },
  { id: "lookout", name: "Mirador", icon: "⌖", description: "Señala recursos y Pokémon cercanos.", cost: { wood: 14, plank: 6 }, effect: "Mejora el mapa." }
];

export const RESOURCE_NODES = {
  tree: { name: "Árbol", drop: "wood", amount: [3, 5], hp: 3, tool: "axe", xp: 8 },
  driftwood: { name: "Madera flotante", drop: "wood", amount: [2, 4], hp: 2, tool: "hand", xp: 6 },
  rock: { name: "Roca", drop: "stone", amount: [2, 4], hp: 4, tool: "pickaxe", xp: 9 },
  ore: { name: "Veta mineral", drop: "ore", amount: [1, 3], hp: 5, tool: "pickaxe", xp: 12 },
  crystal: { name: "Cristal", drop: "crystal", amount: [1, 2], hp: 5, tool: "pickaxe", xp: 15 },
  bush: { name: "Arbusto de bayas", drop: "berries", amount: [2, 4], hp: 2, tool: "hand", xp: 6 },
  grass: { name: "Hierba alta", drop: "herb", amount: [1, 3], hp: 1, tool: "hand", xp: 4 }
};

export const STARTER_OPTIONS = ["bulbasaur", "charmander", "squirtle"];

export const levelForXp = xp => Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 35)) + 1);
export const xpForNextLevel = level => (level * level) * 35;
export const speciesById = id => Object.values(SPECIES).find(species => species.id === id);
