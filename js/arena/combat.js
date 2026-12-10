import { ARENAS, BASIC_ATTACK_COOLDOWN, COOLDOWN_INCREASE_SCALE, DIFFICULTIES, getAbilityCooldown, getPokemonSizeScale, MODES, POKEMON } from "./data.js?v=hoopa-cinematic-6";
import { getAnimation, getArenaImage, getSpriteGeometry, isArenaSurfaceAt } from "./assets.js?v=hoopa-cinematic-9";
import { createCombatPokemon, getDefaultMoveIdsAtLevel, getMoveIdsUnlockedAtLevel } from "../progression/moves.js?v=hoopa-cinematic-7";
import { hydrateOnlineTeam } from "./online-team.js?v=hoopa-cinematic-3";

const WORLD = { width: 1500, height: 960 };
const ISLAND_WORLD = { width: WORLD.width * 3, height: WORLD.height * 3 };
const CAMERA_ZOOM_MULTIPLIER = 1.05;
const ONLINE_INTERPOLATION_DELAY_MS = 180;
export const POKEMON_MOVEMENT_SPEED_MULTIPLIER = 1.05;
const DASH_SPEED = 720;
export const DASH_RECHARGE_TIME = 3.1;
const BOT_CENTER_RADIUS = 340;
const AUTO_AIM_RANGE = 680;
const DEFAULT_ABILITY_RANGE = 430;
const BASIC_ATTACK_RANGE = 155;
const DAMAGE_SCALE = 0.36;
const MAX_HEALING_PER_SECOND_FRACTION = 0.03;
// Special0 lasts 268 animation ticks in Hoopa's PMD data.
const ISLAND_BOSS_ENRAGE_DURATION = 268 / 60;
export const ISLAND_BOSS_SUMMON_INTERVAL = 40;
const HOOPA_BOSS_MOVE_VFX = [
  { shape: "shadow", palette: "ghost" },
  { shape: "spiral", palette: "psychic" },
  { shape: "wind", palette: "ghost" },
  { shape: "eye", palette: "psychic" }
];
const getHoopaBossData = pokemon => ({
  ...pokemon,
  moves: pokemon.moves.map((move, index) => ({
    ...move,
    vfx: HOOPA_BOSS_MOVE_VFX[index] || move.vfx,
    ...(move.key === "Q" ? { special: true } : {})
  }))
});
const NORMAL_HIT_DAMAGE_CAPS = {
  projectile: 22,
  target: 20,
  beam: 20,
  area: 16,
  wave: 16,
  slash: 12,
  dash: 20,
  blink: 20
};
const CRITICAL_DAMAGE_THRESHOLD = 25 * DAMAGE_SCALE / 0.8;
const PROJECTILE_SPEED_SCALE = 0.78;
const PROJECTILE_RADIUS_SCALE = 1.5;
const AREA_RADIUS_SCALE = 1.3;
const TYPE_EFFECT_SPRITES = {
  "Eléctrico": "electric",
  Planta: "bubbles",
  Fuego: "fire",
  Agua: "water",
  Fantasma: "ghost",
  Normal: "star",
  "Psíquico": "psychic",
  Bicho: "bubbles",
  Volador: "star",
  Veneno: "ghost",
  Tierra: "impact",
  Lucha: "impact",
  Hada: "psychic"
};
const MOVE_EFFECT_SPRITES = {
  shock: "electric",
  rayo: "rayo",
  vine: "bubbles",
  burn: "fire",
  water: "water",
  shadow: "ghost",
  ghost: "ghost",
  star: "star",
  psychic: "psychic"
};
const OBSTACLES = [
  { x: 260, y: 220, w: 104, h: 86, kind: "tree" }, { x: 1240, y: 220, w: 122, h: 78, kind: "rock" },
  { x: 180, y: 480, w: 120, h: 82, kind: "rock" }, { x: 1320, y: 480, w: 88, h: 112, kind: "tree" },
  { x: 300, y: 740, w: 100, h: 98, kind: "tree" }, { x: 1200, y: 740, w: 132, h: 80, kind: "rock" },
  { x: 750, y: 75, w: 92, h: 72, kind: "rock" }, { x: 750, y: 885, w: 96, h: 88, kind: "tree" }
];
const ISLAND_REFERENCE_SIZE = { width: 1152, height: 768 };
const ISLAND_SCALE = Math.max(WORLD.width / ISLAND_REFERENCE_SIZE.width, WORLD.height / ISLAND_REFERENCE_SIZE.height);
const ISLAND_OFFSET = {
  x: (WORLD.width - ISLAND_REFERENCE_SIZE.width * ISLAND_SCALE) / 2,
  y: (WORLD.height - ISLAND_REFERENCE_SIZE.height * ISLAND_SCALE) / 2
};
const RUINS_OBSTACLES_REFERENCE = [
  { x: 298, y: 82, w: 70, h: 140 }, { x: 862, y: 82, w: 70, h: 140 },
  { x: 941, y: 132, w: 50, h: 134 }, { x: 178, y: 492, w: 68, h: 140 },
  { x: 978, y: 492, w: 68, h: 140 },
  { x: 420, y: 104, w: 66, h: 80 }, { x: 733, y: 104, w: 66, h: 80 },
  { x: 420, y: 603, w: 66, h: 80 }, { x: 733, y: 603, w: 66, h: 80 },
  { x: 178, y: 180, w: 62, h: 48 }, { x: 151, y: 230, w: 42, h: 38 },
  { x: 151, y: 278, w: 58, h: 50 }, { x: 41, y: 356, w: 38, h: 34 },
  { x: 109, y: 367, w: 38, h: 28 }, { x: 137, y: 418, w: 58, h: 42 },
  { x: 1035, y: 308, w: 46, h: 32 }, { x: 1110, y: 381, w: 30, h: 44 },
  { x: 1084, y: 462, w: 46, h: 40 }, { x: 910, y: 584, w: 62, h: 42 },
  { x: 866, y: 615, w: 48, h: 34 }, { x: 235, y: 570, w: 42, h: 42 },
  { x: 278, y: 599, w: 46, h: 40 }, { x: 310, y: 617, w: 46, h: 36 }
];
const RUINS_OBSTACLES = RUINS_OBSTACLES_REFERENCE.map(rect => ({
  x: rect.x * ISLAND_SCALE + ISLAND_OFFSET.x,
  y: rect.y * ISLAND_SCALE + ISLAND_OFFSET.y,
  w: rect.w * ISLAND_SCALE,
  h: rect.h * ISLAND_SCALE
}));
const ARENA_MAP_IMAGE_KEYS = {
  ruins: "island",
  beach: "beach",
  cave: "cave",
  volcano: "volcano",
  forest: "forest",
  hoopaIsland: "hoopaIsland"
};
export const MAPS_WITHOUT_INTERNAL_COLLISIONS = new Set(["ruins", "volcano", "forest", "cave", "hoopaIsland", "tower"]);
const worldForArena = arenaKey => arenaKey === "hoopaIsland" ? ISLAND_WORLD : WORLD;
const ARENA_MAP_REFERENCE_SIZE = { width: 1365, height: 768 };
const ARENA_MAP_SCALE = Math.max(
  WORLD.width / ARENA_MAP_REFERENCE_SIZE.width,
  WORLD.height / ARENA_MAP_REFERENCE_SIZE.height
);
const ARENA_MAP_OFFSET = {
  x: (WORLD.width - ARENA_MAP_REFERENCE_SIZE.width * ARENA_MAP_SCALE) / 2,
  y: (WORLD.height - ARENA_MAP_REFERENCE_SIZE.height * ARENA_MAP_SCALE) / 2
};
const ARENA_MAP_OBSTACLES_REFERENCE = {
  beach: [
    { x: 319, y: 132, w: 42, h: 82 }, { x: 875, y: 158, w: 44, h: 92 },
    { x: 225, y: 444, w: 50, h: 96 }, { x: 1125, y: 508, w: 48, h: 94 },
    { x: 370, y: 253, w: 22, h: 56 }, { x: 430, y: 294, w: 46, h: 52 },
    { x: 925, y: 374, w: 22, h: 58 }, { x: 985, y: 403, w: 46, h: 52 },
    { x: 795, y: 231, w: 44, h: 48 }, { x: 1068, y: 174, w: 112, h: 104 },
    { x: 1283, y: 208, w: 58, h: 74 }, { x: 190, y: 300, w: 40, h: 34 },
    { x: 260, y: 300, w: 42, h: 34 }, { x: 125, y: 466, w: 46, h: 34 },
    { x: 1225, y: 525, w: 44, h: 40 }, { x: 82, y: 292, w: 82, h: 112 },
    { x: 105, y: 139, w: 210, h: 40 }
  ],
  cave: [
    { x: 866, y: 361, w: 122, h: 110 }, { x: 1175, y: 407, w: 104, h: 100 },
    { x: 590, y: 286, w: 40, h: 36 }, { x: 744, y: 371, w: 20, h: 24 },
    { x: 520, y: 350, w: 58, h: 50 }, { x: 636, y: 601, w: 44, h: 40 },
    { x: 1098, y: 309, w: 52, h: 48 }, { x: 1215, y: 465, w: 54, h: 44 },
    { x: 810, y: 501, w: 66, h: 48 }, { x: 170, y: 155, w: 66, h: 84 },
    { x: 660, y: 120, w: 68, h: 86 }, { x: 1235, y: 244, w: 72, h: 90 },
    { x: 174, y: 256, w: 64, h: 82 }, { x: 978, y: 606, w: 74, h: 90 },
    { x: 223, y: 97, w: 24, h: 34 }, { x: 956, y: 143, w: 24, h: 36 },
    { x: 1117, y: 143, w: 24, h: 36 }, { x: 790, y: 354, w: 24, h: 36 },
    { x: 1240, y: 381, w: 24, h: 36 }, { x: 740, y: 713, w: 24, h: 36 },
    { x: 1130, y: 204, w: 78, h: 76 }, { x: 1048, y: 282, w: 46, h: 142 }
  ],
  volcano: [
    { x: 576, y: 120, w: 48, h: 132 }, { x: 790, y: 120, w: 48, h: 132 },
    { x: 575, y: 177, w: 38, h: 50 }, { x: 790, y: 177, w: 38, h: 50 },
    { x: 130, y: 72, w: 60, h: 80 }, { x: 1235, y: 82, w: 68, h: 82 },
    { x: 110, y: 310, w: 64, h: 90 }, { x: 1280, y: 385, w: 60, h: 84 },
    { x: 610, y: 655, w: 74, h: 86 }, { x: 81, y: 167, w: 86, h: 68 },
    { x: 265, y: 246, w: 72, h: 56 }, { x: 550, y: 304, w: 66, h: 58 },
    { x: 1084, y: 390, w: 110, h: 100 },
    { x: 460, y: 520, w: 122, h: 98 }, { x: 920, y: 625, w: 102, h: 86 },
    { x: 350, y: 682, w: 74, h: 68 }, { x: 1284, y: 503, w: 52, h: 48 },
    { x: 530, y: 190, w: 42, h: 46 }, { x: 834, y: 195, w: 42, h: 46 }
  ],
  forest: [
    { x: 176, y: 200, w: 64, h: 62 }, { x: 510, y: 390, w: 32, h: 24 },
    { x: 620, y: 584, w: 28, h: 20 }, { x: 1177, y: 534, w: 28, h: 24 },
    { x: 1236, y: 535, w: 52, h: 48 }
  ]
};
const ARENA_MAP_OBSTACLES = Object.fromEntries(
  Object.entries(ARENA_MAP_OBSTACLES_REFERENCE).map(([arenaKey, obstacles]) => [
    arenaKey,
    obstacles.map(rect => ({
      x: rect.x * ARENA_MAP_SCALE + ARENA_MAP_OFFSET.x,
      y: rect.y * ARENA_MAP_SCALE + ARENA_MAP_OFFSET.y,
      w: rect.w * ARENA_MAP_SCALE,
      h: rect.h * ARENA_MAP_SCALE
    }))
  ])
);
const BEACH_WALKABLE_AREAS = [
  { x: 597, y: 155, w: 112, h: 138 },
  { x: 723, y: 671, w: 146, h: 194 }
];
const CAVE_WALKABLE_AREAS = [{ x: 418, y: 270, w: 164, h: 94 }];
const FOREST_WALKABLE_BOUNDARY = [
  [72, 150], [250, 150], [340, 150], [440, 118], [505, 112], [590, 140],
  [820, 140], [870, 152], [890, 210], [900, 270], [935, 302], [1010, 316],
  [1120, 325], [1255, 350], [1288, 390], [1280, 590], [1235, 650], [1140, 680],
  [250, 680], [170, 675], [88, 640], [50, 590], [42, 480], [45, 300]
];
// Walkable edge traced from the transparent outline of the supplied island art.
const ISLAND_BOUNDARY = [
  [174, 100], [150, 140], [94, 160], [76, 180], [73, 200], [66, 240], [47, 280],
  [37, 300], [13, 340], [11, 360], [25, 380], [33, 400], [45, 420], [28, 460],
  [22, 480], [27, 500], [36, 540], [44, 580], [79, 600], [142, 620], [160, 640],
  [186, 680], [388, 700], [461, 720], [558, 740], [595, 740], [695, 720], [811, 700],
  [974, 680], [983, 660], [1000, 640], [1026, 620], [1050, 600], [1064, 580],
  [1084, 540], [1090, 520], [1098, 500], [1100, 480], [1097, 460], [1104, 440],
  [1106, 420], [1101, 400], [1105, 380], [1104, 360], [1111, 340], [1081, 320],
  [1083, 300], [1090, 280], [1095, 260], [1090, 240], [1068, 220], [1067, 200],
  [1068, 180], [1056, 160], [997, 140], [988, 120], [976, 100]
].map(([x, y]) => [x * ISLAND_SCALE + ISLAND_OFFSET.x, y * ISLAND_SCALE + ISLAND_OFFSET.y]);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const withinBotZone = (actor, x, y) => actor.id === "player" ||
  Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) <= BOT_CENTER_RADIUS;
const insideIsland = (x, y) => {
  let inside = false;
  for (let i = 0, j = ISLAND_BOUNDARY.length - 1; i < ISLAND_BOUNDARY.length; j = i, i += 1) {
    const [xi, yi] = ISLAND_BOUNDARY[i];
    const [xj, yj] = ISLAND_BOUNDARY[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const pointInPolygon = (x, y, polygon) => {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const pointInRect = (x, y, rect) =>
  x >= rect.x - rect.w / 2 && x <= rect.x + rect.w / 2 &&
  y >= rect.y - rect.h / 2 && y <= rect.y + rect.h / 2;
const obstaclesForArena = arenaKey => {
  if (MAPS_WITHOUT_INTERNAL_COLLISIONS.has(arenaKey)) return [];
  return ARENA_MAP_OBSTACLES[arenaKey] || OBSTACLES;
};
const arenaMapPointIsWalkable = (arenaKey, worldX, worldY) => {
  const image = getArenaImage(ARENA_MAP_IMAGE_KEYS[arenaKey]);
  if (!image?.complete || !image.naturalWidth) return null;

  const world = worldForArena(arenaKey);
  const scale = Math.max(world.width / image.naturalWidth, world.height / image.naturalHeight);
  const offsetX = (world.width - image.naturalWidth * scale) / 2;
  const offsetY = (world.height - image.naturalHeight * scale) / 2;
  const imageX = (worldX - offsetX) / scale;
  const imageY = (worldY - offsetY) / scale;
  if (arenaKey === "forest" && !pointInPolygon(imageX, imageY, FOREST_WALKABLE_BOUNDARY)) return false;
  if (arenaKey === "ruins" && !insideIsland(worldX, worldY)) return false;

  const surface = isArenaSurfaceAt(arenaKey, imageX, imageY);
  if (surface === true) return true;
  if (arenaKey === "beach" && BEACH_WALKABLE_AREAS.some(area => pointInRect(imageX, imageY, area))) return true;
  if (arenaKey === "cave" && CAVE_WALKABLE_AREAS.some(area => pointInRect(imageX, imageY, area))) return true;
  return surface;
};
export const bodyCenter = actor => ({ x: actor.x, y: actor.y - actor.spriteHeight / 2 });
const combatPoint = value => value?.data ? bodyCenter(value) : value;
export const actorHitRadius = actor => Math.max(actor.hitboxRadius * 2, actor.spriteWidth * 0.4);
export const hitboxDistance = (a, b) => distance(combatPoint(a), combatPoint(b));
export const distanceToSegment = (point, start, end) => {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const projection = lengthSquared
    ? clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1)
    : 0;
  return distance(point, { x: start.x + dx * projection, y: start.y + dy * projection });
};
const normalized = (x, y) => {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
};
// SpriteCollab rows map down, down-right, right, up-right, up, up-left, left, down-left.
const directionRow = (x, y) =>
  ((Math.round((Math.PI / 2 - Math.atan2(y, x)) / (Math.PI / 4)) % 8) + 8) % 8;
const normalizeText = value => String(value || "").normalize("NFD")
  .replace(/\p{Diacritic}/gu, "").toLowerCase();
const abilityEffectSprite = (actor, ability) =>
  MOVE_EFFECT_SPRITES[ability.effect] || TYPE_EFFECT_SPRITES[actor.data.type] || "impact";

function serializeNetworkValue(value, actorReferences, seen = new WeakSet()) {
  if (value === null || typeof value !== "object") return value;
  const actorReference = actorReferences.get(value);
  if (actorReference) return { __actorRef: actorReference.side, teamIndex: actorReference.teamIndex };
  if (seen.has(value)) return null;
  seen.add(value);
  if (value instanceof Set || Array.isArray(value)) {
    const serialized = [...value].map(item => serializeNetworkValue(item, actorReferences, seen));
    seen.delete(value);
    return serialized;
  }
  const serialized = {};
  for (const [key, nested] of Object.entries(value)) {
    if (["teamState", "brain", "data", "dashHitTargets"].includes(key)) continue;
    serialized[key] = serializeNetworkValue(nested, actorReferences, seen);
  }
  seen.delete(value);
  return serialized;
}

function deserializeNetworkValue(value, actorLookup) {
  if (value === null || typeof value !== "object") return value;
  if (value.__actorRef) return actorLookup.get(`${value.__actorRef}:${value.teamIndex}`) || null;
  if (Array.isArray(value)) return value.map(item => deserializeNetworkValue(item, actorLookup));
  return Object.fromEntries(Object.entries(value).map(([key, nested]) => [
    key,
    deserializeNetworkValue(nested, actorLookup)
  ]));
}

export class ArenaCombat {
  constructor({
    onHud, onEnd, onToast, onIslandBossAwaken = complete => complete(),
    onIslandBossEnrage = () => {},
    onSpecial = (ability, complete) => complete(), onTowerBossSpecial = () => {},
    onSound = () => {}
  }) {
    this.onHud = onHud;
    this.onEnd = onEnd;
    this.onToast = onToast;
    this.onIslandBossAwaken = onIslandBossAwaken;
    this.onIslandBossEnrage = onIslandBossEnrage;
    this.onSpecial = onSpecial;
    this.onTowerBossSpecial = onTowerBossSpecial;
    this.onSound = onSound;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, hasPosition: false };
    this.frame = 0;
    this.cameraShake = 0;
    this.screenFlash = 0;
    this.paused = false;
    this.islandBossSpecialCinematic = null;
    this.islandBossVictoryCinematic = null;
    this.islandBossFinalForm = false;
    this.islandBossSummonCount = 0;
    this.roundMatch = false;
    this.teamMode = false;
    this.islandMode = false;
    this.islandCompanions = [];
    this.islandCompanionsEliminatedByBoss = false;
    this.islandSpectating = false;
    this.islandSpectateTarget = null;
    this.world = WORLD;
    this.teamSelectionPending = false;
    this.online = false;
    this.onlineRole = null;
    this.remoteKeys = new Set();
    this.remoteAimPoint = null;
    this.onlineActorSnapshots = new Map();
  }

  healActor(actor, requestedAmount, bypassRateLimit = false) {
    if (
      !actor?.alive ||
      actor.hp <= 0 ||
      actor.hp >= actor.maxHp ||
      !Number.isFinite(actor.maxHp) ||
      actor.maxHp <= 0 ||
      !Number.isFinite(requestedAmount) ||
      requestedAmount <= 0
    ) return 0;

    const now = Number.isFinite(this.elapsed) ? this.elapsed : 0;
    const recentHealing = Array.isArray(actor.recentHealing) ? actor.recentHealing : [];
    const activeHealing = recentHealing.filter(entry =>
      Number.isFinite(entry.time) && Number.isFinite(entry.amount) &&
      now >= entry.time && now - entry.time < 1
    );
    const healingInWindow = activeHealing.reduce((total, entry) => total + entry.amount, 0);
    const healingLimit = bypassRateLimit
      ? Infinity
      : actor.maxHp * MAX_HEALING_PER_SECOND_FRACTION - healingInWindow;
    const amount = Math.min(
      requestedAmount,
      healingLimit,
      actor.maxHp - actor.hp
    );
    actor.recentHealing = activeHealing;
    if (amount <= 0) return 0;

    actor.hp += amount;
    activeHealing.push({ time: now, amount });
    return amount;
  }

  recordTeamDamage(actor, damage) {
    if (!actor?.teamState?.isPlayer) return;
    const stats = actor.teamState.pokemonStats.get(actor.species);
    if (stats) stats.damage += damage;
  }

  start(config) {
    this.finished = false;
    this.islandBossAwakening = false;
    this.islandBossSpecialCinematic = null;
    this.islandBossVictoryCinematic = null;
    this.islandCompanionsEliminatedByBoss = false;
    this.specialPending = false;
    this.frame = 0;
    this.keys.clear();
    this.mouse = { x: 0, y: 0, hasPosition: false };
    this.selectedAbility = null;
    this.mode = config.mode;
    this.islandMode = config.mode === "island";
    this.towerEncounter = Boolean(config.towerEncounter);
    this.towerFloor = Number.isInteger(config.towerFloor) ? config.towerFloor : 0;
    this.chestRoomEncounter = Boolean(config.chestRoomEncounter);
    this.islandBossTest = this.islandMode && Boolean(config.islandBossTest);
    this.islandBossFinalForm = this.islandMode && Boolean(config.islandBossFinalForm);
    this.islandBossSummonCount = 0;
    this.world = this.islandMode ? ISLAND_WORLD : WORLD;
    this.islandWave = this.islandMode ? 1 : 0;
    if (this.islandBossTest) this.islandWave = 5;
    this.islandPowerMultiplier = this.islandMode && Number.isFinite(config.islandPowerMultiplier)
      ? Math.max(1, config.islandPowerMultiplier)
      : 1;
    this.online = Boolean(config.online);
    this.onlineRole = config.onlineRole || null;
    this.remoteKeys = new Set();
    this.remoteAimPoint = null;
    this.onlineActorSnapshots.clear();
    this.ranked = config.mode === "ranked";
    this.matchId = config.matchId || null;
    this.rankedOpponentElo = config.rankedOpponentElo || null;
    this.difficulty = this.ranked ? config.rankedDifficulty : DIFFICULTIES[config.difficulty];
    if (!this.difficulty) throw new Error(`No hay una dificultad válida para el modo ${config.mode}.`);
    this.arena = ARENAS[config.arena];
    this.arenaKey = config.arena;
    this.elapsed = 0;
    this.roundElapsed = 0;
    this.teamMode = config.mode === "duel" || config.mode === "ranked" || this.islandMode || this.online;
    this.teamSelectionPending = false;
    this.pendingTeamState = null;
    this.playerTeam = null;
    this.opponentTeams = [];
    this.roundMatch = config.roundMatch === true || config.mode === "brawl";
    this.roundMatchTargetWins = this.roundMatch ? 2 : 0;
    this.roundMatchMaxRounds = this.roundMatch ? 3 : 0;
    this.roundNumber = 0;
    this.roundWins = { player: 0, opponents: 0 };
    this.roundPhase = null;
    this.roundPhaseTimer = 0;
    this.roundPhasePrepared = false;
    this.lastRoundWinner = null;
    this.roundWinner = null;
    this.roundWinnerAnimation = null;
    this.ceruledgeSpecialTimer = 0;
    this.ceruledgeSpecialSequence = 0;
    this.kills = 0;
    this.damageDone = 0;
    this.cameraShake = 0;
    this.screenFlash = 0;
    this.projectiles = [];
    this.effects = [];
    this.pendingCasts = [];
    this.turrets = [];
    this.decoys = [];
    this.weather = null;
    this.attackCombos = [];
    this.texts = [];
    const centerX = this.world.width / 2;
    const centerY = this.world.height / 2;
    const playerSpawn = config.chestRoomEncounter
      ? { x: centerX - 160, y: centerY - 70 }
      : config.mode === "training"
      ? { x: centerX, y: centerY }
      : { x: centerX - 120, y: centerY };
    if (config.arena === "cave" && config.mode !== "training" && !config.chestRoomEncounter) {
      playerSpawn.x += 25;
      playerSpawn.y -= 15;
    }
    if (this.teamMode) {
      if (!Array.isArray(config.pokemonTeam) || config.pokemonTeam.length !== 3 ||
          new Set(config.pokemonTeam.map(member => member?.species)).size !== 3 ||
          config.pokemonTeam.some(member => !POKEMON[member?.species] || !member.data)) {
        throw new Error("Los combates por equipos requieren tres Pokémon únicos y preparados.");
      }
      this.playerTeam = {
        isPlayer: true,
        members: config.pokemonTeam,
        spawn: playerSpawn,
        activeIndex: 0,
        defeated: new Set(),
        usedPokemon: new Set(),
        pokemonStats: new Map()
      };
    }
    const onlineOpponentTeam = this.online ? hydrateOnlineTeam(config.opponentTeam) : null;
    this.player = this.teamMode
      ? this.makeTeamActor(this.playerTeam, 0)
      : this.makeActor(config.pokemon, "player", playerSpawn.x, playerSpawn.y, 0, config.playerStatMultiplier || 1, config.pokemonData);
    this.islandCompanions = [];
    this.islandSpectating = false;
    this.islandSpectateTarget = null;
    if (this.islandMode) {
      this.islandCompanions = this.playerTeam.members.slice(1).map((_, index) => {
        const teamIndex = index + 1;
        const companion = this.makeTeamActor(this.playerTeam, teamIndex);
        companion.id = `island-companion-${teamIndex}`;
        companion.isIslandCompanion = true;
        companion.difficulty = DIFFICULTIES.hard;
        companion.attackMultiplier *= companion.difficulty.damage;
        companion.spawn = {
          x: playerSpawn.x - 56,
          y: playerSpawn.y + (index === 0 ? -56 : 56)
        };
        companion.x = companion.spawn.x;
        companion.y = companion.spawn.y;
        return companion;
      });
      this.playerTeam.activeIndex = 0;
    }
    this.cameraPosition = { x: this.player.x, y: this.player.y };
    if (this.islandMode) {
      this.bots = this.createIslandWaveActors(centerX, centerY);
    } else {
      const botCount = MODES[config.mode].bots;
      const availableSpecies = Object.keys(POKEMON).filter(key => !POKEMON[key].islandOnly);
      if (config.mode === "portGuard" && !availableSpecies.includes(config.opponentPokemon)) {
        throw new Error("El Pokémon elegido por la guardia del puerto no está disponible.");
      }
      this.bots = Array.from({ length: botCount }, (_, index) => {
        const opponentTeam = this.towerEncounter && index === 0
          ? config.opponentTeam
          : this.online && index === 0 ? onlineOpponentTeam : null;
        const speciesIndex = opponentTeam
          ? availableSpecies.indexOf(opponentTeam[0].species)
          : config.mode === "portGuard"
            ? availableSpecies.indexOf(config.opponentPokemon)
            : Math.floor(Math.random() * availableSpecies.length);
        const [species] = availableSpecies.splice(speciesIndex, 1);
        const angle = botCount > 1
          ? -Math.PI / 2 + Math.PI * index / (botCount - 1)
          : 0;
        const spawn = config.chestRoomEncounter
          ? { x: centerX, y: centerY - this.world.height * 0.32 }
          : config.mode === "training"
          ? { x: centerX + 225, y: centerY + 65 }
          : config.mode === "duel" || config.mode === "portGuard"
            ? { x: centerX + 120, y: centerY }
            : { x: centerX + Math.cos(angle) * 140, y: centerY + Math.sin(angle) * 140 };
        if (config.arena === "cave") {
          if (config.mode === "training") {
            spawn.x -= 5;
            spawn.y += 10;
          } else if (config.mode === "duel") {
            spawn.x -= 10;
            spawn.y += 20;
          } else if (index === 1) {
            spawn.y -= 15;
          }
        }
        const botMultiplier = this.ranked ? this.difficulty.healthMultiplier : 1;
        if (this.teamMode) {
          const teamSpecies = opponentTeam
            ? opponentTeam.map(member => member.species)
            : [species];
          if (!opponentTeam) {
            while (teamSpecies.length < 3) {
              const nextIndex = Math.floor(Math.random() * availableSpecies.length);
              teamSpecies.push(availableSpecies.splice(nextIndex, 1)[0]);
            }
          }
          const team = {
            isPlayer: false,
            remotePlayer: Boolean(this.online && opponentTeam),
            botIndex: index,
            members: opponentTeam || teamSpecies.map(key => ({
              species: key,
              data: createCombatPokemon(key, {
                level: 1,
                unlockedMoveIds: getMoveIdsUnlockedAtLevel(key, 1),
                equippedMoveIds: getDefaultMoveIdsAtLevel(key, 1)
              }),
              statMultiplier: botMultiplier
            })),
            spawn,
            activeIndex: 0,
            defeated: new Set(),
            usedPokemon: new Set(),
            pokemonStats: new Map(),
            speedMultiplier: this.ranked ? this.difficulty.speedMultiplier : 1,
            difficulty: this.difficulty
          };
          this.opponentTeams.push(team);
          const bot = this.makeTeamActor(team, 0);
          bot.dummy = false;
          return bot;
        }
        const botData = createCombatPokemon(species, {
          level: 1,
          unlockedMoveIds: getMoveIdsUnlockedAtLevel(species, 1),
          equippedMoveIds: getDefaultMoveIdsAtLevel(species, 1)
        });
        const bot = this.makeActor(species, `bot-${index}`, spawn.x, spawn.y, index + 1, botMultiplier, botData);
        bot.speedMultiplier = this.ranked ? this.difficulty.speedMultiplier : 1;
        bot.dummy = config.mode === "training";
        bot.difficulty = this.difficulty;
        return bot;
      });
    }
    this.combatants = [this.player, ...this.islandCompanions, ...this.bots];
    this.paused = false;
    if (this.islandBossTest) {
      if (!this.islandBossFinalForm) this.eliminateIslandCompanions();
      this.islandBossAwakening = true;
      this.paused = true;
      this.onIslandBossAwaken(() => this.revealIslandBoss());
    }
    if (this.roundMatch) this.beginRound(1);
    this.onHud(this.getHudState());
  }

  createIslandWaveActors(centerX, centerY) {
    const bossWave = this.islandWave === 5;
    const speciesPool = Object.keys(POKEMON).filter(key => !POKEMON[key].islandOnly);
    const species = bossWave ? ["hoopa"] : Array.from({ length: 2 }, () => {
      const index = Math.floor(Math.random() * speciesPool.length);
      return speciesPool.splice(index, 1)[0];
    });
    return species.map((key, index) => {
      const finalForm = key === "hoopa" && this.islandBossFinalForm;
      const actorSpecies = finalForm ? "hoopa_unbound" : key;
      const spawn = {
        x: centerX + 150,
        y: centerY + (species.length === 1 ? 0 : (index === 0 ? -85 : 85))
      };
      const data = key === "hoopa"
        ? getHoopaBossData(finalForm ? POKEMON.hoopa_unbound : POKEMON.hoopa)
        : createCombatPokemon(key, {
          level: 1,
          unlockedMoveIds: getMoveIdsUnlockedAtLevel(key, 1),
          equippedMoveIds: getDefaultMoveIdsAtLevel(key, 1)
        });
      const multiplier = key === "hoopa" ? this.islandPowerMultiplier : 1;
      const bot = this.makeActor(actorSpecies, `bot-${index}`, spawn.x, spawn.y, 1, multiplier, data);
      if (key === "hoopa") {
        bot.islandBoss = true;
        bot.islandBossHidden = true;
        bot.islandBossBaseSpriteWidth = bot.spriteWidth;
        bot.islandBossBaseSpriteHeight = bot.spriteHeight;
        bot.islandBossBaseHitboxRadius = bot.hitboxRadius;
        bot.islandBossFinalForm = finalForm;
        bot.islandBossScale = finalForm ? 2 : 1;
        if (finalForm) {
          bot.islandBossEnraged = true;
          bot.spriteWidth = bot.islandBossBaseSpriteWidth * 2;
          bot.hitboxRadius = bot.islandBossBaseHitboxRadius * 2;
          bot.islandBossSummonTimer = ISLAND_BOSS_SUMMON_INTERVAL;
          bot.enrageAnimationTimer = 0;
          const geometry = getSpriteGeometry(actorSpecies, bot.spriteWidth);
          bot.spriteHeight = geometry?.bodyHeight || bot.islandBossBaseSpriteHeight * 2;
          bot.spriteGeometryReady = Boolean(geometry);
        }
      }
      const bossDamageMultiplier = finalForm ? 1.2 : key === "hoopa" ? 0.55 : 1;
      bot.speedMultiplier = key === "hoopa" ? finalForm ? 1.2 : 0.8 : 1;
      bot.attackMultiplier = multiplier * bossDamageMultiplier;
      bot.difficulty = {
        ...this.difficulty,
        damage: this.difficulty.damage * multiplier * bossDamageMultiplier
      };
      return bot;
    });
  }

  advanceIslandWave() {
    if (!this.islandMode || !this.finished || this.islandWave >= 5) return false;
    for (const actor of this.combatants) {
      if (actor.teamState !== this.playerTeam || !actor.alive) continue;
      const recovery = Math.round(actor.maxHp * 0.3);
      actor.hp = Math.min(actor.maxHp, actor.hp + recovery);
      actor.recentHealing = [];
    }
    this.islandWave += 1;
    this.bots = this.createIslandWaveActors(this.world.width / 2, this.world.height / 2);
    this.combatants = [this.player, ...this.islandCompanions, ...this.bots];
    this.projectiles = [];
    this.effects = [];
    this.pendingCasts = [];
    this.turrets = [];
    this.decoys = [];
    this.attackCombos = [];
    this.texts = [];
    this.finished = false;
    if (this.islandWave === 5) {
      if (!this.islandBossFinalForm) this.eliminateIslandCompanions();
      if (this.finished) return true;
      this.islandBossAwakening = true;
      this.paused = true;
      this.onIslandBossAwaken(() => this.revealIslandBoss());
    } else {
      this.onToast(`Oleada ${this.islandWave} de 5 · aparecen dos Pokémon`);
    }
    this.onHud(this.getHudState());
    return true;
  }

  startIslandBossCinematic(actor, animationName, title, onComplete = null) {
    if (!actor || actor.islandBossHidden) return false;
    const animation = getAnimation(actor.species, animationName);
    const animationDuration = animation?.durations?.reduce((sum, duration) => sum + duration, 0) / 60;
    if (!animation || !Number.isFinite(animationDuration) || animationDuration <= 0) return false;
    const preludeDuration = actor.islandBossEnraged && animationName === "special0" ? 0.82 : 0;
    this.islandBossSpecialCinematic = {
      actor,
      animationName,
      title,
      animationDuration,
      preludeDuration,
      duration: preludeDuration + Math.max(1.05, animationDuration + 0.3),
      startedAt: performance.now(),
      onComplete
    };
    this.paused = true;
    this.keys.clear();
    this.onHud(this.getHudState());
    return true;
  }

  eliminateIslandCompanions() {
    const boss = this.bots.find(actor => actor.islandBoss);
    if (!boss || !this.islandCompanions.some(actor => actor.alive)) return;
    this.islandCompanionsEliminatedByBoss = true;
    for (const companion of this.islandCompanions) {
      if (companion.alive) this.handleDeath(companion, boss);
    }
    this.islandCompanions = [];
    this.islandSpectateTarget = null;
  }

  revealIslandBoss() {
    if (!this.islandBossAwakening) return;
    const boss = this.bots.find(actor => actor.islandBoss);
    if (boss) {
      boss.islandBossHidden = false;
      boss.anim = "shoot";
      boss.animTime = 0;
      boss.islandBossEntranceTimer = 0.9;
      boss.islandBossBurstTimer = 0.9;
      boss.invulnerable = Math.max(boss.invulnerable, 0.9);
    }
    if (this.islandCompanionsEliminatedByBoss) {
      this.islandCompanionsEliminatedByBoss = false;
    }
    this.islandBossAwakening = false;
    this.paused = false;
    this.cameraShake = Math.max(this.cameraShake, 8);
    this.screenFlash = Math.max(this.screenFlash, 0.65);
    this.onHud(this.getHudState());
  }

  finishIslandWave(skipVictoryCinematic = false) {
    if (this.finished) return;
    const boss = this.islandMode ? this.bots.find(actor => actor.islandBoss) : null;
    if (!skipVictoryCinematic && this.islandWave === 5 && boss && !boss.alive) {
      boss.islandBossHidden = true;
      this.islandBossVictoryCinematic = {
        actor: boss,
        startedAt: performance.now(),
        duration: 4.4
      };
      this.paused = true;
      this.onHud(this.getHudState());
      return;
    }
    this.finished = true;
    this.onHud(this.getHudState());
    this.onEnd({
      win: this.islandWave === 5,
      islandWaveComplete: true,
      islandWave: this.islandWave,
      kills: this.kills,
      damage: Math.round(this.damageDone),
      time: this.elapsed,
      reason: this.islandWave === 5 ? "¡Hoopa ha sido derrotado!" : `Oleada ${this.islandWave} superada`,
      mode: "island",
      matchId: this.matchId,
      pokemonKey: this.playerTeam.members[0].species,
      pokemonKeys: this.playerTeam.members.map(member => member.species)
    });
  }

  makeActor(species, id, x, y, team, statMultiplier = 1, dataOverride = null) {
    const data = dataOverride || POKEMON[species];
    const sizeScale = getPokemonSizeScale(data.id, data.heightMeters);
    const spriteWidth = 96 * sizeScale;
    const spriteGeometry = getSpriteGeometry(species, spriteWidth);
    return {
      id, species, data, x, y, vx: 0, vy: 0, spriteWidth,
      speedMultiplier: statMultiplier,
      attackMultiplier: team === 0 ? statMultiplier : 1,
      hitboxRadius: data.radius * sizeScale,
      spriteHeight: spriteGeometry?.bodyHeight || spriteWidth * 0.55,
      spriteGeometryReady: Boolean(spriteGeometry),
      aim: { x: id === "player" ? 1 : -1, y: 0 },
      hp: Math.round(data.hp * statMultiplier), maxHp: Math.round(data.hp * statMultiplier), shield: 0, shieldTime: 0, alive: true,
      hurtTimer: 0, invulnerable: 0, stun: 0, slow: 0, root: 0,
      cooldowns: [0, 0, 0, 0], basicCooldown: 0, dashCharges: 2, dashRecharge: [],
      dashTime: 0, dashDirection: { x: 0, y: 0 }, dashSpeed: DASH_SPEED, dashCooldown: 0,
      dashCombo: null, dashVfx: null,
      knockX: 0, knockY: 0, team, moving: false, facing: 0,
      anim: "idle", animTime: 0, hitFlash: 0, kills: 0, decision: Math.random() * 0.2,
      brain: { strafe: Math.random() > 0.5 ? 1 : -1, target: null },
      specialBuff: null, battleBuff: null, screenGuard: null,
      statusEffects: {}, sleepTimer: 0, dashHitTargets: new Set(), dashAttack: null, trailAttack: null,
      spawn: { x, y }, deathTimer: 0
    };
  }

  makeTeamActor(team, memberIndex) {
    const member = team.members[memberIndex];
    const id = team.isPlayer ? "player" : `bot-${team.botIndex}`;
    const actor = this.makeActor(
      member.species,
      id,
      team.spawn.x,
      team.spawn.y,
      team.isPlayer ? 0 : team.botIndex + 1,
      member.statMultiplier || 1,
      member.data
    );
    actor.teamState = team;
    actor.teamIndex = memberIndex;
    actor.isIslandCompanion = this.islandMode && team.isPlayer && memberIndex > 0;
    actor.isRemotePlayer = Boolean(team.remotePlayer);
    actor.spectral = Boolean(member.spectral);
    actor.boss = Boolean(member.boss);
    actor.bossName = member.bossName || null;
    actor.secondPhase = Boolean(member.secondPhase);
    actor.secondPhaseTriggered = Boolean(team.pokemonStats.get(member.species)?.secondPhaseTriggered);
    actor.invulnerable = 1;
    if (!team.isPlayer) {
      actor.speedMultiplier = team.speedMultiplier;
      actor.difficulty = team.difficulty;
    }
    team.activeIndex = memberIndex;
    team.usedPokemon.add(member.species);
    if (!team.pokemonStats.has(member.species)) {
      team.pokemonStats.set(member.species, { pokemonKey: member.species, damage: 0, kos: 0 });
    }
    return actor;
  }

  isPlayerTeamActor(actor) {
    return actor === this.player || Boolean(actor?.teamState?.isPlayer);
  }

  getRemainingTeamMembers(team) {
    return team.members
      .map((member, index) => ({ member, index }))
      .filter(({ index }) => !team.defeated.has(index));
  }

  chooseTeamPokemon(species) {
    const team = this.pendingTeamState;
    if (!this.teamSelectionPending || !team?.isPlayer) return false;
    const replacement = this.getRemainingTeamMembers(team)
      .find(({ member }) => member.species === species);
    if (!replacement) return false;
    this.activateTeamMember(team, replacement.index);
    this.teamSelectionPending = false;
    this.pendingTeamState = null;
    this.keys.clear();
    this.cameraPosition = { x: this.player.x, y: this.player.y };
    this.onToast(`${this.player.data.name} entra en combate`);
    this.onHud(this.getHudState());
    return true;
  }

  chooseOnlineTeamPokemon(species) {
    const team = this.pendingTeamState;
    if (!this.online || !team?.remotePlayer || !this.teamSelectionPending) return false;
    const replacement = this.getRemainingTeamMembers(team)
      .find(({ member }) => member.species === species);
    if (!replacement) return false;
    this.activateTeamMember(team, replacement.index);
    this.teamSelectionPending = false;
    this.pendingTeamState = null;
    this.remoteKeys.clear();
    this.onHud(this.getHudState());
    return true;
  }

  activateTeamMember(team, memberIndex) {
    const previousActor = this.combatants.find(actor =>
      actor.teamState === team && actor.teamIndex === team.activeIndex
    );
    const actor = this.makeTeamActor(team, memberIndex);
    this.combatants.push(actor);
    if (team.isPlayer) {
      this.player = actor;
    } else {
      const botIndex = this.bots.indexOf(previousActor);
      if (botIndex >= 0) this.bots[botIndex] = actor;
      else this.bots.push(actor);
    }
    for (const opponent of this.bots) {
      if (opponent.alive) {
        opponent.brain.target = null;
        const center = bodyCenter(opponent);
        const targetCenter = bodyCenter(team.isPlayer ? actor : this.player);
        opponent.aim = normalized(targetCenter.x - center.x, targetCenter.y - center.y);
      }
    }
    if (!team.isPlayer) this.onHud(this.getHudState());
    return actor;
  }

  finishTeamMatch(playerWon, reasonOverride = null) {
    if (this.finished) return;
    this.finished = true;
    this.teamSelectionPending = false;
    this.pendingTeamState = null;
    const pokemonStats = [...this.playerTeam.pokemonStats.values()]
      .filter(item => this.playerTeam.usedPokemon.has(item.pokemonKey))
      .map(item => ({ ...item, damage: Math.round(item.damage) }));
    this.onHud(this.getHudState());
    this.onEnd({
      win: playerWon,
      place: playerWon ? 1 : null,
      kills: this.kills,
      damage: Math.round(this.damageDone),
      time: this.elapsed,
      reason: reasonOverride || (playerWon ? "¡Victoria por equipos!" : "Se han derrotado los tres Pokémon"),
      mode: this.online ? "online" : this.mode,
      matchId: this.matchId,
      pokemonKey: this.playerTeam.members[0].species,
      pokemonKeys: this.playerTeam.members.map(member => member.species),
      pokemonStats
    });
  }

  beginRound(roundNumber) {
    this.roundNumber = roundNumber;
    this.roundElapsed = 0;
    this.roundPhase = "countdown";
    this.roundPhaseTimer = 4;
    this.roundPhasePrepared = true;
    this.ceruledgeSpecialTimer = 4.5;
    this.keys.clear();
    if (this.roundMatch && this.teamMode && roundNumber > 1) {
      this.resetRoundTeams();
    }
    this.resetRoundActors("idle");
    this.onHud(this.getHudState());
  }

  resetRoundTeams() {
    const teams = [this.playerTeam, ...this.opponentTeams].filter(Boolean);
    for (const team of teams) {
      const previousActor = this.combatants.find(actor =>
        actor.teamState === team && actor.teamIndex === team.activeIndex
      );
      team.defeated.clear();
      team.activeIndex = 0;
      team.usedPokemon.clear();
      for (const stats of team.pokemonStats.values()) {
        stats.secondPhaseTriggered = false;
      }
      const actor = this.makeTeamActor(team, 0);
      this.combatants = this.combatants.filter(combatant => combatant.teamState !== team);
      this.combatants.push(actor);
      if (team.isPlayer) {
        this.player = actor;
      } else {
        const botIndex = this.bots.indexOf(previousActor);
        if (botIndex >= 0) this.bots[botIndex] = actor;
        else this.bots.push(actor);
      }
    }
    this.teamSelectionPending = false;
    this.pendingTeamState = null;
  }

  resetRoundActors(animation) {
    this.projectiles = [];
    this.effects = [];
    this.pendingCasts = [];
    this.turrets = [];
    this.decoys = [];
    this.weather = null;
    this.attackCombos = [];
    this.texts = [];
    this.cameraShake = 0;
    this.screenFlash = 0;
    this.keys.clear();
    for (const actor of this.combatants) {
      actor.alive = true;
      actor.hp = actor.maxHp;
      actor.x = actor.spawn.x;
      actor.y = actor.spawn.y;
      actor.vx = 0;
      actor.vy = 0;
      actor.shield = 0;
      actor.shieldTime = 0;
      actor.hurtTimer = 0;
      actor.invulnerable = 0;
      actor.stun = 0;
      actor.slow = 0;
      actor.root = 0;
      actor.cooldowns = [0, 0, 0, 0];
      actor.basicCooldown = 0;
      actor.dashCharges = 2;
      actor.dashRecharge = [];
      actor.dashTime = 0;
      actor.dashDirection = { x: 0, y: 0 };
      actor.dashCooldown = 0;
      actor.dashCombo = null;
      actor.dashVfx = null;
      actor.dashAttack = null;
      actor.trailAttack = null;
      actor.knockX = 0;
      actor.knockY = 0;
      actor.moving = false;
      actor.anim = this.roundAnimationFor(actor, animation);
      actor.animTime = 0;
      actor.hitFlash = 0;
      actor.kills = 0;
      actor.decision = Math.random() * 0.2;
      actor.brain.target = null;
      actor.specialBuff = null;
      actor.battleBuff = null;
      actor.screenGuard = null;
      actor.statusEffects = {};
      actor.sleepTimer = 0;
      actor.dashHitTargets = new Set();
      actor.deathTimer = 0;
      actor.respawnPending = false;
    }
    for (const actor of this.combatants) {
      const target = this.aimTarget(actor);
      if (!target) continue;
      const center = bodyCenter(actor);
      const targetCenter = bodyCenter(target);
      actor.aim = normalized(targetCenter.x - center.x, targetCenter.y - center.y);
      if (actor !== this.player) actor.facing = directionRow(actor.aim.x, actor.aim.y);
    }
    this.cameraPosition = { x: this.player.x, y: this.player.y };
  }

  roundAnimationFor(actor, name) {
    if (getAnimation(actor.species, name)) return name;
    if (name === "pose" && getAnimation(actor.species, "deepbreath")) return "deepbreath";
    if (name === "deepbreath" && getAnimation(actor.species, "pose")) return "pose";
    return "idle";
  }

  roundAnimationDuration(name, minimum, actors = this.combatants) {
    const durations = actors.map(actor => {
      const animationName = this.roundAnimationFor(actor, name);
      const frames = getAnimation(actor.species, animationName)?.durations.reduce((sum, duration) => sum + duration, 0);
      return frames ? frames / 60 : minimum;
    });
    return Math.max(minimum, ...durations);
  }

  updateRoundPhase(dt) {
    const phase = this.roundPhase;
    const previousCount = Math.ceil(this.roundPhaseTimer);
    if (!this.roundPhasePrepared) {
      this.resetRoundActors(phase === "intermission" ? "sleep" : phase === "final" ? "deepbreath" : "idle");
      if (phase === "victory" && this.roundWinner) {
        this.roundWinner.anim = this.roundWinnerAnimation;
        this.roundWinner.animTime = 0;
      }
      this.roundPhasePrepared = true;
    }
    this.roundPhaseTimer = Math.max(0, this.roundPhaseTimer - dt);
    this.frame += 1;
    for (const actor of this.combatants) {
      if (actor.alive) actor.animTime += dt;
    }
    if (this.roundPhaseTimer <= 0) {
      if (phase === "countdown") {
        this.roundPhase = null;
        this.roundPhaseTimer = 0;
        for (const actor of this.combatants) {
          actor.x = actor.spawn.x;
          actor.y = actor.spawn.y;
          actor.anim = "idle";
          actor.animTime = 0;
          actor.moving = false;
        }
        this.cameraPosition = { x: this.player.x, y: this.player.y };
        this.onToast(`¡Ronda ${this.roundNumber}, empieza!`);
        this.onHud(this.getHudState());
      } else if (phase === "victory") {
        const matchComplete = this.roundNumber >= this.roundMatchMaxRounds ||
          this.roundWins.player >= this.roundMatchTargetWins ||
          this.roundWins.opponents >= this.roundMatchTargetWins;
        const nextPhase = matchComplete ? "final" : "intermission";
        const animation = nextPhase === "final" ? "deepbreath" : "sleep";
        this.roundPhase = nextPhase;
        this.roundPhaseTimer = this.roundAnimationDuration(animation, nextPhase === "final" ? 1.5 : 1.2);
        this.roundPhasePrepared = false;
        this.onHud(this.getHudState());
      } else if (phase === "intermission") {
        this.beginRound(this.roundNumber + 1);
      } else if (phase === "final") {
        this.finishMatch();
      }
      return;
    }
    if (previousCount !== Math.ceil(this.roundPhaseTimer) || this.frame % 5 === 0) {
      this.onHud(this.getHudState());
    }
  }

  finishRound(playerWon, winnerActor = null) {
    if (!this.roundMatch || this.roundPhase || this.finished) return;
    this.lastRoundWinner = playerWon ? "player" : "opponents";
    this.roundWins[playerWon ? "player" : "opponents"] += 1;
    const ranking = this.rankCombatants();
    this.roundWinner = winnerActor || (playerWon ? this.player : ranking.find(actor => actor !== this.player)) || this.player;
    this.roundWinnerAnimation = this.roundAnimationFor(this.roundWinner, "pose");
    this.roundPhase = "victory";
    this.roundPhaseTimer = this.roundAnimationDuration(this.roundWinnerAnimation, 1.3, [this.roundWinner]);
    this.roundPhasePrepared = false;
    this.keys.clear();
    this.onHud(this.getHudState());
  }

  finishMatch() {
    this.finished = true;
    this.roundPhase = null;
    this.roundPhaseTimer = 0;
    const playerWon = this.roundWins.player > this.roundWins.opponents;
    const tied = this.roundWins.player === this.roundWins.opponents;
    this.onHud(this.getHudState());
    this.onEnd({
      win: playerWon,
      place: this.mode === "brawl" && playerWon ? 1 : null,
      kills: this.kills,
      damage: Math.round(this.damageDone),
      time: this.elapsed,
      reason: tied ? "Empate en rondas" : playerWon ? "¡Victoria por rondas!" : "Derrota por rondas",
      rounds: { ...this.roundWins },
      mode: this.mode,
      matchId: this.matchId
    });
  }

  finishPortGuard(playerWon) {
    if (this.finished) return;
    this.finished = true;
    this.roundPhase = null;
    this.roundPhaseTimer = 0;
    this.onHud(this.getHudState());
    this.onEnd({
      win: playerWon,
      kills: this.kills,
      damage: Math.round(this.damageDone),
      time: this.elapsed,
      reason: playerWon ? "¡Has ganado el duelo!" : "La guardia te ha vencido.",
      mode: this.mode,
      matchId: this.matchId
    });
  }

  setPaused(value) {
    this.paused = value;
  }

  handleKeyDown(event) {
    if (this.paused || this.roundPhase || this.teamSelectionPending || this.islandSpectating) return;
    this.keys.add(event.code);
    if (event.code === "Space") this.dash(this.player, this.mouseAimDirection());
    if (event.code === "Digit1") this.useAbility(this.player, 0);
    if (event.code === "Digit2") this.useAbility(this.player, 1);
    if (event.code === "Digit3") this.useAbility(this.player, 2);
    if (event.code === "KeyQ") this.useAbility(this.player, 3);
  }

  handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  setMouse(x, y) {
    this.mouse.x = x;
    this.mouse.y = y;
    this.mouse.hasPosition = true;
  }

  screenToWorld(x, y) {
    const camera = this.camera;
    return {
      x: clamp((x - camera.offsetX) / camera.zoom + camera.x, 0, this.world.width),
      y: clamp((y - camera.offsetY) / camera.zoom + camera.y, 0, this.world.height)
    };
  }

  mouseAimDirection(actor = this.player) {
    if (!actor || !this.mouse.hasPosition) return null;
    const center = bodyCenter(actor);
    const aimPoint = this.screenToWorld(this.mouse.x, this.mouse.y);
    const aimX = aimPoint.x - center.x;
    const aimY = aimPoint.y - center.y;
    return Math.hypot(aimX, aimY) > 0.001 ? normalized(aimX, aimY) : null;
  }

  attack() {
    if (this.player && !this.roundPhase && !this.paused) this.basicAttack(this.player);
  }

  applyOnlineInput(input) {
    if (!this.online || this.onlineRole !== "host" || this.finished || !input || typeof input !== "object") return;
    const team = this.opponentTeams[0];
    const actor = team && this.bots.find(bot => bot.teamState === team && bot.teamIndex === team.activeIndex);
    if (!actor || !actor.alive || this.teamSelectionPending || this.paused) return;
    if (input.aimPoint && Number.isFinite(input.aimPoint.x) && Number.isFinite(input.aimPoint.y)) {
      this.remoteAimPoint = {
        x: clamp(input.aimPoint.x, 0, this.world.width),
        y: clamp(input.aimPoint.y, 0, this.world.height)
      };
    }
    if (input.kind === "pointer" && Number.isFinite(input.x) && Number.isFinite(input.y)) {
      this.remoteAimPoint = {
        x: clamp(input.x, 0, this.world.width),
        y: clamp(input.y, 0, this.world.height)
      };
      return;
    }
    if (input.kind === "key" && typeof input.code === "string") {
      const allowedKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
      if (allowedKeys.has(input.code)) {
        if (input.down) this.remoteKeys.add(input.code);
        else this.remoteKeys.delete(input.code);
        return;
      }
      if (!input.down) return;
      if (input.code === "Space") {
        const center = bodyCenter(actor);
        const aim = this.remoteAimPoint
          ? normalized(this.remoteAimPoint.x - center.x, this.remoteAimPoint.y - center.y)
          : actor.aim;
        this.dash(actor, aim);
      } else {
        const abilityIndex = { Digit1: 0, Digit2: 1, Digit3: 2, KeyQ: 3 }[input.code];
        if (abilityIndex !== undefined) this.useAbility(actor, abilityIndex, null, this.remoteAimPoint);
      }
      return;
    }
    if (input.kind === "attack") {
      this.basicAttack(actor);
      return;
    }
    if (input.kind === "ability" && Number.isInteger(input.index) && input.index >= 0 && input.index < 4) {
      this.useAbility(actor, input.index, null, this.remoteAimPoint);
    }
  }

  updateRemotePlayer(dt) {
    if (!this.online || this.onlineRole !== "host" || this.teamSelectionPending) return;
    const team = this.opponentTeams[0];
    const actor = team && this.bots.find(bot => bot.teamState === team && bot.teamIndex === team.activeIndex);
    if (!actor?.alive) return;
    if (this.remoteAimPoint) {
      const center = bodyCenter(actor);
      actor.aim = normalized(this.remoteAimPoint.x - center.x, this.remoteAimPoint.y - center.y);
    }
    const axisX = Number(this.remoteKeys.has("KeyD") || this.remoteKeys.has("ArrowRight")) -
      Number(this.remoteKeys.has("KeyA") || this.remoteKeys.has("ArrowLeft"));
    const axisY = Number(this.remoteKeys.has("KeyS") || this.remoteKeys.has("ArrowDown")) -
      Number(this.remoteKeys.has("KeyW") || this.remoteKeys.has("ArrowUp"));
    const move = normalized(axisX, axisY);
    this.moveActor(actor, move.x, move.y, dt);
  }

  getOnlineSnapshot() {
    if (!this.online || this.onlineRole !== "host") return null;
    const hostTeam = this.playerTeam;
    const guestTeam = this.opponentTeams[0];
    const sideForTeam = team => team === hostTeam ? "host" : "guest";
    const actorReferences = new Map(this.combatants
      .filter(actor => actor.teamState === hostTeam || actor.teamState === guestTeam)
      .map(actor => [actor, { side: sideForTeam(actor.teamState), teamIndex: actor.teamIndex }]));
    const serialize = value => serializeNetworkValue(value, actorReferences);
    const teams = [hostTeam, guestTeam].map(team => ({
      side: sideForTeam(team),
      activeIndex: team.activeIndex,
      defeated: [...team.defeated]
    }));
    return {
      elapsed: this.elapsed,
      kills: this.kills,
      damageDone: this.damageDone,
      waitingSide: this.teamSelectionPending && this.pendingTeamState
        ? sideForTeam(this.pendingTeamState)
        : null,
      teams,
      actors: this.combatants
        .filter(actor => actor.teamState === hostTeam || actor.teamState === guestTeam)
        .map(actor => ({
          side: sideForTeam(actor.teamState),
          teamIndex: actor.teamIndex,
          state: serialize(Object.fromEntries(Object.entries(actor).filter(([key]) =>
            !["teamState", "brain", "data", "dashHitTargets"].includes(key)
          )))
        })),
      projectiles: serialize(this.projectiles.slice(-120)),
      effects: serialize(this.effects.slice(-160)),
      pendingCasts: serialize(this.pendingCasts),
      turrets: serialize(this.turrets),
      decoys: serialize(this.decoys),
      weather: serialize(this.weather),
      attackCombos: serialize(this.attackCombos),
      texts: serialize(this.texts.slice(-80))
    };
  }

  applyOnlineSnapshot(snapshot, receivedAt = performance.now()) {
    if (!this.online || this.onlineRole !== "guest" || !snapshot ||
        !Array.isArray(snapshot.teams) || snapshot.teams.length !== 2 ||
        !Array.isArray(snapshot.actors)) return;
    const teamForSide = side => side === "host" ? this.opponentTeams[0] : this.playerTeam;
    for (const teamSnapshot of snapshot.teams) {
      const team = teamForSide(teamSnapshot.side);
      if (!team || !Number.isInteger(teamSnapshot.activeIndex) ||
          teamSnapshot.activeIndex < 0 || teamSnapshot.activeIndex >= team.members.length ||
          !Array.isArray(teamSnapshot.defeated)) return;
      team.defeated = new Set(teamSnapshot.defeated);
      if (team.activeIndex !== teamSnapshot.activeIndex) this.activateTeamMember(team, teamSnapshot.activeIndex);
    }
    const actorLookup = new Map();
    for (const actor of this.combatants) {
      const side = actor.teamState?.isPlayer ? "guest" : "host";
      actorLookup.set(`${side}:${actor.teamIndex}`, actor);
    }
    const deserialize = value => deserializeNetworkValue(value, actorLookup);
    for (const actorSnapshot of snapshot.actors || []) {
      const actor = actorLookup.get(`${actorSnapshot.side}:${actorSnapshot.teamIndex}`);
      if (!actor) continue;
      const previousAnim = actor.anim;
      const previousAnimTime = actor.animTime;
      const state = deserialize(actorSnapshot.state);
      Object.assign(actor, state);
      if (previousAnim === actor.anim) actor.animTime = Math.max(previousAnimTime, actor.animTime);
      if (!Number.isFinite(actor.x) || !Number.isFinite(actor.y)) continue;
      const positions = this.onlineActorSnapshots.get(actor) || [];
      positions.push({ at: receivedAt, x: actor.x, y: actor.y });
      while (positions.length > 2 && positions[1].at <= receivedAt - ONLINE_INTERPOLATION_DELAY_MS) {
        positions.shift();
      }
      this.onlineActorSnapshots.set(actor, positions);
    }
    this.elapsed = snapshot.elapsed;
    this.kills = snapshot.kills;
    this.damageDone = snapshot.damageDone;
    const waitingOnGuest = snapshot.waitingSide === "guest";
    this.teamSelectionPending = waitingOnGuest;
    this.pendingTeamState = waitingOnGuest ? this.playerTeam : null;
    this.projectiles = deserialize(snapshot.projectiles || []);
    this.effects = deserialize(snapshot.effects || []);
    this.pendingCasts = deserialize(snapshot.pendingCasts || []);
    this.turrets = deserialize(snapshot.turrets || []);
    this.decoys = deserialize(snapshot.decoys || []);
    this.weather = deserialize(snapshot.weather);
    this.attackCombos = deserialize(snapshot.attackCombos || []);
    this.texts = deserialize(snapshot.texts || []);
    this.updateOnlineActorPositions(receivedAt);
    this.onHud(this.getHudState());
  }

  updateOnlineActorPositions(now) {
    const renderAt = now - ONLINE_INTERPOLATION_DELAY_MS;
    for (const [actor, positions] of this.onlineActorSnapshots) {
      if (!positions.length) continue;
      let before = positions[0];
      let after = positions[positions.length - 1];
      for (let index = 1; index < positions.length; index += 1) {
        if (positions[index].at >= renderAt) {
          after = positions[index];
          before = positions[index - 1];
          break;
        }
        before = positions[index];
      }
      const span = after.at - before.at;
      const progress = span > 0 ? clamp((renderAt - before.at) / span, 0, 1) : 1;
      actor.x = before.x + (after.x - before.x) * progress;
      actor.y = before.y + (after.y - before.y) * progress;
    }
    if (this.player) this.cameraPosition = { x: this.player.x, y: this.player.y };
  }

  updateOnlinePresentation(dt, now = performance.now()) {
    if (!this.online || this.onlineRole !== "guest") return;
    this.updateOnlineActorPositions(now);
    for (const actor of this.combatants) {
      if (actor.alive) actor.animTime += dt;
    }
  }

  update(dt) {
    if (this.islandBossVictoryCinematic) {
      const cinematic = this.islandBossVictoryCinematic;
      const elapsed = Math.max(0, (performance.now() - cinematic.startedAt) / 1000);
      if (elapsed < cinematic.duration) return;
      this.islandBossVictoryCinematic = null;
      this.paused = false;
      this.finishIslandWave(true);
      return;
    }
    if (this.islandBossSpecialCinematic) {
      const cinematic = this.islandBossSpecialCinematic;
      const elapsed = Math.max(0, (performance.now() - cinematic.startedAt) / 1000);
      if (elapsed < cinematic.duration) return;
      this.islandBossSpecialCinematic = null;
      this.paused = false;
      cinematic.onComplete?.(elapsed);
      this.onHud(this.getHudState());
      return;
    }
    if (this.paused || !this.player || this.finished || this.teamSelectionPending) return;
    dt = Math.max(0, Math.min(dt, 0.04));
    if (this.roundPhase) {
      this.updateRoundPhase(dt);
      return;
    }
    this.elapsed += dt;
    this.roundElapsed += dt;
    this.cameraShake = Math.max(0, this.cameraShake - dt * 28);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 2.8);
    this.frame += 1;
    this.updateActorTimers(dt);
    this.updateCeruledgeSpecial(dt);
    if (this.islandBossSpecialCinematic) return;
    if (this.teamSelectionPending || this.finished) return;
    this.updateIslandBossSummons(dt);
    if (this.finished) return;
    this.updateDashCombos(dt);
    this.updateAttackCombos(dt);
    if (this.roundPhase) return;
    this.updatePlayer(dt);
    if (this.roundPhase || this.teamSelectionPending || this.finished) return;
    this.updateRemotePlayer(dt);
    if (this.roundPhase || this.teamSelectionPending || this.finished) return;
    if (this.islandMode) {
      for (const companion of this.islandCompanions) {
        this.updateBot(companion, dt);
        if (this.finished) return;
      }

    }
    for (const bot of this.bots) {
      if (bot.isRemotePlayer) continue;
      this.updateBot(bot, dt);
      if (this.roundPhase || this.teamSelectionPending || this.finished) return;
    }
    this.updateProjectiles(dt);
    if (this.roundPhase || this.teamSelectionPending || this.finished) return;
    this.updateAreas(dt);
    this.updateSummons(dt);
    if (this.roundPhase) return;
    this.updatePendingCasts(dt);
    if (this.roundPhase || this.teamSelectionPending || this.finished) return;
    this.updateEffects(dt);
    this.updateDeaths(dt);
    this.updateCamera(dt);
    if (this.mode === "brawl") this.checkBrawlEnd();
    if (this.frame % 5 === 0) this.onHud(this.getHudState());
  }

  updateCeruledgeSpecial(dt) {
    if (!this.roundMatch || this.towerFloor !== 20 || this.roundPhase ||
        this.finished || this.islandBossSpecialCinematic) return;
    this.ceruledgeSpecialTimer -= dt;
    if (this.ceruledgeSpecialTimer > 0) return;
    const boss = this.bots.find(actor => actor.boss && actor.alive);
    if (!boss) return;
    const specialIndex = this.ceruledgeSpecialSequence % 2;
    this.ceruledgeSpecialSequence += 1;
    this.ceruledgeSpecialTimer = 10;
    this.useAbility(boss, specialIndex, this.player);
  }

  updateIslandBossSummons(dt) {
    if (!this.islandBossFinalForm) return;
    const boss = this.bots.find(actor => actor.islandBoss);
    if (!boss?.alive) return;
    boss.islandBossSummonTimer = Math.max(0, boss.islandBossSummonTimer - dt);
    if (boss.islandBossSummonTimer > 0) return;
    boss.islandBossSummonTimer = ISLAND_BOSS_SUMMON_INTERVAL;

    const speciesPool = Object.keys(POKEMON).filter(key => !POKEMON[key].islandOnly);
    if (!speciesPool.length) throw new Error("No hay Pokémon disponibles para la invocación de Hoopa.");
    const species = speciesPool[Math.floor(Math.random() * speciesPool.length)];
    const data = createCombatPokemon(species, {
      level: 1,
      unlockedMoveIds: getMoveIdsUnlockedAtLevel(species, 1),
      equippedMoveIds: getDefaultMoveIdsAtLevel(species, 1)
    });
    const angle = Math.random() * Math.PI * 2;
    const distance = boss.hitboxRadius + 110;
    let x = clamp(boss.x + Math.cos(angle) * distance, 48, this.world.width - 48);
    let y = clamp(boss.y + Math.sin(angle) * distance, 48, this.world.height - 48);
    for (let attempt = 0; attempt < 8 && this.collides(x, y, data.radius); attempt += 1) {
      const alternateAngle = angle + (attempt + 1) * Math.PI / 4;
      x = clamp(boss.x + Math.cos(alternateAngle) * distance, 48, this.world.width - 48);
      y = clamp(boss.y + Math.sin(alternateAngle) * distance, 48, this.world.height - 48);
    }

    const summon = this.makeActor(
      species, `island-summon-${++this.islandBossSummonCount}`, x, y, 1, 1, data
    );
    summon.islandBossSummon = true;
    summon.attackMultiplier = this.islandPowerMultiplier;
    summon.difficulty = {
      ...this.difficulty,
      damage: this.difficulty.damage * this.islandPowerMultiplier
    };
    summon.brain.target = this.player;
    summon.decision = 0;
    this.bots.push(summon);
    this.combatants.push(summon);
    this.effects.push({
      kind: "impact", sprite: "impact", size: 128, x, y,
      color: "#d8a1ff", life: 0.45, maxLife: 0.45
    });
    this.onToast(`${POKEMON[species].name} ha sido invocado por Hoopa. ¡Va a por ti!`);
  }

  updateActorTimers(dt) {
    for (const actor of [...this.combatants, ...this.decoys]) {
      if (!actor.alive) {
        actor.deathTimer -= dt;
        continue;
      }
      actor.invulnerable = Math.max(0, actor.invulnerable - dt);
      actor.basicCooldown = Math.max(0, actor.basicCooldown - dt);
      actor.hurtTimer = Math.max(0, actor.hurtTimer - dt);
      actor.stun = Math.max(0, actor.stun - dt);
      actor.slow = Math.max(0, actor.slow - dt);
      actor.root = Math.max(0, actor.root - dt);
      actor.sleepTimer = Math.max(0, actor.sleepTimer - dt);
      actor.hitFlash = Math.max(0, actor.hitFlash - dt);
      actor.dashCooldown = Math.max(0, actor.dashCooldown - dt);
      actor.enrageAnimationTimer = Math.max(0, (actor.enrageAnimationTimer || 0) - dt);
      actor.islandBossAnimationTimer = Math.max(0, (actor.islandBossAnimationTimer || 0) - dt);
      actor.islandBossEntranceTimer = Math.max(0, (actor.islandBossEntranceTimer || 0) - dt);
      actor.islandBossBurstTimer = Math.max(0, (actor.islandBossBurstTimer || 0) - dt);
      if (actor.islandBossEnraged) {
        const growthDuration = actor.islandBossGrowthDuration || 0.8;
        if (actor.islandBossGrowthTimer > 0) {
          actor.islandBossGrowthTimer = Math.max(0, actor.islandBossGrowthTimer - dt);
          const progress = 1 - actor.islandBossGrowthTimer / growthDuration;
          actor.islandBossScale = 1 + Math.max(0, Math.min(1, progress));
          actor.hitboxRadius = actor.islandBossBaseHitboxRadius * actor.islandBossScale;
        } else {
          actor.islandBossScale = 2;
          actor.hitboxRadius = actor.islandBossBaseHitboxRadius * 2;
        }
      }
      actor.animTime += dt;
      if (actor.anim === "hurt" && actor.hurtTimer <= 0) actor.anim = "idle";
      if ((actor.anim === "attack" || actor.anim === "shoot" || actor.anim === "dash") && actor.animTime > 0.48) actor.anim = "idle";
      if (actor.shieldTime > 0) {
        actor.shieldTime = Math.max(0, actor.shieldTime - dt);
        if (!actor.shieldTime) actor.shield = 0;
      }
      if (actor.specialBuff) {
        actor.specialBuff.timer = Math.max(0, actor.specialBuff.timer - dt);
        this.healActor(actor, (actor.specialBuff.ability.healPerSecond || 0) * dt);
        if (!actor.specialBuff.timer) actor.specialBuff = null;
      }
      if (actor.battleBuff) {
        actor.battleBuff.timer = Math.max(0, actor.battleBuff.timer - dt);
        this.healActor(actor, (actor.battleBuff.regeneration || 0) * dt);
        if (!actor.battleBuff.timer) actor.battleBuff = null;
      }
      if (actor.screenGuard) {
        actor.screenGuard.timer = Math.max(0, actor.screenGuard.timer - dt);
        if (!actor.screenGuard.timer) actor.screenGuard = null;
      }
      this.updateStatusEffects(actor, dt);
      if (this.teamSelectionPending) break;
      actor.cooldowns = actor.cooldowns.map(value => Math.max(0, value - dt));
      actor.dashRecharge = actor.dashRecharge.map(value => Math.max(0, value - dt));
      if (actor.dashRecharge.length && actor.dashRecharge[0] <= 0) {
        actor.dashRecharge.shift();
        actor.dashCharges = Math.min(2, actor.dashCharges + 1);
      }
    }
    if (this.weather) {
      this.weather.timer = Math.max(0, this.weather.timer - dt);
      if (!this.weather.timer) this.weather = null;
    }
  }

  updateStatusEffects(actor, dt) {
    for (const [kind, status] of Object.entries(actor.statusEffects || {})) {
      status.timer -= dt;
      if (status.damagePerSecond > 0) {
        const damage = Math.min(actor.hp, status.damagePerSecond * dt);
        actor.hp = Math.max(0, actor.hp - damage);
        this.checkIslandBossRage(actor);
        if (this.isPlayerTeamActor(status.source)) {
          this.damageDone += damage;
          this.recordTeamDamage(status.source, damage);
        }
        if (actor.hp <= 0) {
          this.handleDeath(actor, status.source || this.player);
          break;
        }
      }
      if (status.timer <= 0) delete actor.statusEffects[kind];
    }
  }

  updatePlayer(dt) {
    const actor = this.player;
    if (!actor.alive || this.islandSpectating) return;
    const aim = this.mouseAimDirection(actor);
    if (aim) actor.aim = aim;
    const axisX = Number(this.keys.has("KeyD") || this.keys.has("ArrowRight")) - Number(this.keys.has("KeyA") || this.keys.has("ArrowLeft"));
    const axisY = Number(this.keys.has("KeyS") || this.keys.has("ArrowDown")) - Number(this.keys.has("KeyW") || this.keys.has("ArrowUp"));
    const move = normalized(axisX, axisY);
    this.moveActor(actor, move.x, move.y, dt);
  }

  updateBot(bot, dt) {
    if (!bot.alive) return;
    if (bot.dummy) {
      bot.moving = false;
      bot.vx = 0;
      bot.vy = 0;
      return;
    }
    const difficulty = bot.difficulty || this.difficulty;
    bot.decision -= dt;
    const target = bot.brain.target;
    if (bot.decision <= 0 || !target?.alive) {
      bot.decision = difficulty.reaction * 0.85 + Math.random() * 0.12;
      const candidates = this.islandMode
        ? bot.teamState?.isPlayer
          ? this.bots.filter(actor => actor.alive)
          : this.getIslandPlayerParty()
        : [...this.combatants, ...this.decoys]
          .filter(actor => actor !== bot && actor.alive && actor.team !== bot.team);
      const alternateTargets = bot.islandBossFinalForm
        ? candidates.filter(actor => actor !== target)
        : [];
      bot.brain.target = alternateTargets.length
        ? alternateTargets[Math.floor(Math.random() * alternateTargets.length)]
        : candidates.sort((a, b) => distance(bot, a) - distance(bot, b))[0] || this.player;
      if (Math.random() < 0.35 + (this.ranked ? (1 - difficulty.aim) * 0.12 : 0)) bot.brain.strafe *= -1;
      const nextTarget = bot.brain.target;
      if (!nextTarget) return;
      const d = distance(bot, nextTarget);
      const targetCenter = bodyCenter(nextTarget);
      const botCenter = bodyCenter(bot);
      const targetDirection = normalized(targetCenter.x - botCenter.x, targetCenter.y - botCenter.y);
      bot.aim = this.addAimError(bot, targetDirection);
      const move = bot.data.moves;
      const incoming = this.isProjectileThreatening(bot);
      if (incoming && bot.dashCharges > 0 && Math.random() < (difficulty.dodgeChance ?? 0.25)) {
        this.dash(bot, normalized(bot.x - incoming.owner.x, bot.y - incoming.owner.y));
      } else if (d < 175 && Math.random() < 0.14 * difficulty.aggression && bot.dashCharges > 0) {
        this.dash(bot, normalized(bot.x - nextTarget.x, bot.y - nextTarget.y));
      } else if (d < 205 && Math.random() < 0.22 * difficulty.aggression) {
        this.dash(bot, normalized(nextTarget.x - bot.x, nextTarget.y - bot.y));
      }
      bot.aim = this.addAimError(bot, targetDirection);
      const ready = move.map((ability, index) => ({ ability, index })).filter(item => bot.cooldowns[item.index] <= 0);
      const aimRangeScale = this.ranked ? 0.65 + 0.35 * difficulty.aim : difficulty.aim;
      const choices = ready.filter(item => d < (item.ability.range || 430) * aimRangeScale);
      if (choices.length && Math.random() < Math.min(0.95, 0.76 * difficulty.aggression)) {
        const choice = choices[Math.floor(Math.random() * choices.length)];
        this.useAbility(bot, choice.index, nextTarget);
        if (this.roundPhase) return;
      }
      if (d < BASIC_ATTACK_RANGE + bot.hitboxRadius && Math.random() < difficulty.aggression) this.basicAttack(bot);
      if (this.roundPhase) return;
    }
    const targetNow = bot.brain.target;
    if (!targetNow?.alive || bot.stun > 0) {
      this.moveActor(bot, 0, 0, dt);
      return;
    }
    const direction = normalized(targetNow.x - bot.x, targetNow.y - bot.y);
    const d = distance(bot, targetNow);
    const preferred = (bot.data.moves[0].kind === "slash" ? 78 : 175) *
      (difficulty.preferredRangeMultiplier || 1);
    let mx = 0;
    let my = 0;
    if (d > preferred + 30) {
      mx = direction.x;
      my = direction.y;
    } else if (d < preferred - 65) {
      mx = -direction.x * 0.72 + -direction.y * bot.brain.strafe * 0.72;
      my = -direction.y * 0.72 + direction.x * bot.brain.strafe * 0.72;
    } else {
      mx = -direction.y * bot.brain.strafe * 0.48;
      my = direction.x * bot.brain.strafe * 0.48;
    }
    if (this.collides(bot.x + mx * 48, bot.y + my * 48, bot.hitboxRadius)) {
      mx = -direction.y * bot.brain.strafe;
      my = direction.x * bot.brain.strafe;
      if (this.collides(bot.x + mx * 48, bot.y + my * 48, bot.hitboxRadius)) {
        bot.brain.strafe *= -1;
        mx = -mx;
        my = -my;
      }
    }
    const targetCenter = bodyCenter(targetNow);
    const botCenter = bodyCenter(bot);
    bot.aim = this.addAimError(bot, normalized(targetCenter.x - botCenter.x, targetCenter.y - botCenter.y));
    if (this.ranked && difficulty.pursuitMultiplier) {
      mx *= difficulty.pursuitMultiplier;
      my *= difficulty.pursuitMultiplier;
    }
    this.moveActor(bot, mx, my, dt);
  }

  addAimError(actor, direction) {
    const difficulty = actor.difficulty || this.difficulty;
    if (actor === this.player || !difficulty.aimError) return direction;
    const angle = Math.atan2(direction.y, direction.x) +
      (Math.random() * 2 - 1) * difficulty.aimError;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  }

  isProjectileThreatening(actor) {
    return this.projectiles.find(shot => {
      if (shot.owner === actor) return false;
      const speedSquared = shot.vx * shot.vx + shot.vy * shot.vy;
      if (speedSquared < 1) return false;
      const center = bodyCenter(actor);
      const relativeX = center.x - shot.x;
      const relativeY = center.y - shot.y;
      const time = (relativeX * shot.vx + relativeY * shot.vy) / speedSquared;
      if (time <= 0 || time > 0.7) return false;
      const end = { x: shot.x + shot.vx * time, y: shot.y + shot.vy * time };
      return distanceToSegment(center, shot, end) < actorHitRadius(actor) + shot.radius;
    });
  }

  moveActor(actor, x, y, dt) {
    if (!actor.alive || actor.stun > 0 || actor.sleepTimer > 0) {
      actor.vx *= 0.75;
      actor.vy *= 0.75;
      const oldX = actor.x;
      const oldY = actor.y;
      this.applyMovement(actor, actor.vx * dt + actor.knockX * dt, actor.vy * dt + actor.knockY * dt);
      const movedX = actor.x - oldX;
      const movedY = actor.y - oldY;
      actor.moving = Math.hypot(movedX, movedY) / Math.max(dt, 0.001) > 18;
      if (actor.moving) actor.facing = directionRow(movedX, movedY);
      else if (actor !== this.player && actor.aim) actor.facing = directionRow(actor.aim.x, actor.aim.y);
      actor.knockX *= Math.max(0, 1 - dt * 8);
      actor.knockY *= Math.max(0, 1 - dt * 8);
      return;
    }
    if (actor.root > 0) actor.dashTime = 0;
    const direction = normalized(x, y);
    const hasInput = Math.hypot(x, y) > 0.1;
    if (hasInput) {
      const movementScale = actor.root > 0 ? 0.1 : actor.slow > 0 ? 0.62 : 1;
      const speed = actor.data.speed * POKEMON_MOVEMENT_SPEED_MULTIPLIER *
        (actor.speedMultiplier || 1) * (actor.battleBuff?.speed || 1) *
        movementScale * (actor.specialBuff?.ability.speedMultiplier || 1);
      const acceleration = actor.dashTime > 0 ? 1 : 1 - Math.exp(-dt * 13);
      actor.vx += (direction.x * speed - actor.vx) * acceleration;
      actor.vy += (direction.y * speed - actor.vy) * acceleration;
      if (actor.anim !== "attack" && actor.anim !== "shoot") {
        actor.facing = directionRow(direction.x, direction.y);
      }
    } else if (actor.dashTime <= 0) {
      actor.vx *= Math.exp(-dt * 10);
      actor.vy *= Math.exp(-dt * 10);
    }
    let dx = actor.vx * dt + actor.knockX * dt;
    let dy = actor.vy * dt + actor.knockY * dt;
    if (actor.dashTime > 0) {
      actor.dashTime -= dt;
      dx = actor.dashDirection.x * actor.dashSpeed * dt + actor.knockX * dt;
      dy = actor.dashDirection.y * actor.dashSpeed * dt + actor.knockY * dt;
      actor.vx = actor.dashDirection.x * actor.dashSpeed;
      actor.vy = actor.dashDirection.y * actor.dashSpeed;
      actor.facing = directionRow(actor.dashDirection.x, actor.dashDirection.y);
      const center = bodyCenter(actor);
      const tailOffset = actor.hitboxRadius * 1.65;
      this.effects.push({
        kind: "dashTrail",
        sprite: TYPE_EFFECT_SPRITES[actor.data.type] || "impact",
        spriteSize: actor.dashCombo ? 112 : 96,
        spriteOpacity: 0.9,
        x: center.x - actor.dashDirection.x * tailOffset,
        y: center.y - actor.dashDirection.y * tailOffset,
        angle: Math.atan2(actor.dashDirection.y, actor.dashDirection.x),
        size: actor.dashCombo ? 58 : 40,
        color: actor.dashCombo ? "#fff2a1" : actor.data.color,
        vfx: actor.dashVfx,
        vfxSize: 64,
        life: 0.17, maxLife: 0.17
      });
    }
    const oldX = actor.x;
    const oldY = actor.y;
    const oldCenter = bodyCenter(actor);
    this.applyMovement(actor, dx, dy);
    const movedX = actor.x - oldX;
    const movedY = actor.y - oldY;
    if (actor.dashAttack && Math.hypot(movedX, movedY) > 0) {
      const newCenter = bodyCenter(actor);
      actor.dashHitTargets ||= new Set();
      for (const enemy of this.enemiesOf(actor)) {
        if (actor.dashHitTargets.has(enemy) || this.blocked(actor, enemy)) continue;
        if (distanceToSegment(bodyCenter(enemy), oldCenter, newCenter) >
            actorHitRadius(enemy) + (actor.dashAttack.width || 24)) continue;
        actor.dashHitTargets.add(enemy);
        const damage = actor.dashAttack.dashDamage || actor.dashAttack.damage;
        this.hit(enemy, actor, damage, actor.dashDirection, actor.dashAttack.knockback || 260, actor.dashAttack);
        if (this.roundPhase) return;
      }
    }
    actor.moving = Math.hypot(movedX, movedY) / Math.max(dt, 0.001) > 18;
    const actionAnimation = actor.anim === "attack" || actor.anim === "shoot";
    if (actor.moving && !hasInput && actor.dashTime <= 0 && !actionAnimation) {
      actor.facing = directionRow(movedX, movedY);
    } else if (!actor.moving && !hasInput && actor.dashTime <= 0 && actor !== this.player && actor.aim && !actionAnimation) {
      actor.facing = directionRow(actor.aim.x, actor.aim.y);
    }
    if (actor.dashTime > 0 && Math.hypot(actor.x - oldX, actor.y - oldY) < 3) actor.dashTime = 0;
    actor.knockX *= Math.max(0, 1 - dt * 7.5);
    actor.knockY *= Math.max(0, 1 - dt * 7.5);
  }

  applyMovement(actor, dx, dy) {
    const radius = actor.hitboxRadius;
    const nextX = actor.x + dx;
    if ((this.islandMode || withinBotZone(actor, nextX, actor.y)) && !this.collides(nextX, actor.y, radius)) actor.x = nextX;
    const nextY = actor.y + dy;
    if ((this.islandMode || withinBotZone(actor, actor.x, nextY)) && !this.collides(actor.x, nextY, radius)) actor.y = nextY;
  }

  collides(x, y, radius) {
    if (ARENA_MAP_IMAGE_KEYS[this.arenaKey]) {
      const edgeSamples = this.arenaKey === "hoopaIsland"
        ? [[0, 0], ...Array.from({ length: 16 }, (_, index) => {
          const angle = index * Math.PI / 8;
          return [Math.cos(angle) * radius, Math.sin(angle) * radius];
        })]
        : [
          [0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius],
          [radius * 0.7, radius * 0.7], [-radius * 0.7, radius * 0.7],
          [radius * 0.7, -radius * 0.7], [-radius * 0.7, -radius * 0.7]
        ];
      if (edgeSamples.some(([dx, dy]) => {
        const worldX = x + dx;
        const worldY = y + dy;
        const onWalkableSurface = arenaMapPointIsWalkable(this.arenaKey, worldX, worldY);
        if (onWalkableSurface !== null) return !onWalkableSurface;
        if (this.arenaKey === "ruins") return !insideIsland(worldX, worldY);
        return worldX < 24 || worldX > this.world.width - 24 ||
          worldY < 24 || worldY > this.world.height - 24;
      })) return true;
    } else if (x < radius + 24 || x > this.world.width - radius - 24 ||
               y < radius + 24 || y > this.world.height - radius - 24) {
      return true;
    }
    return (this.chestRoomEncounter ? [] : obstaclesForArena(this.arenaKey)).some(rect => {
      const nearestX = clamp(x, rect.x - rect.w / 2, rect.x + rect.w / 2);
      const nearestY = clamp(y, rect.y - rect.h / 2, rect.y + rect.h / 2);
      return Math.hypot(x - nearestX, y - nearestY) < radius + 3;
    });
  }

  basicAttack(actor) {
    if (!actor?.alive || actor.stun > 0 || actor.sleepTimer > 0 || actor.basicCooldown > 0) return;
    actor.basicCooldown = BASIC_ATTACK_COOLDOWN;
    if (actor === this.player) this.onSound("punch");
    actor.anim = "attack";
    actor.animTime = 0;
    this.cameraShake = Math.max(this.cameraShake, 1.4);
    const target = this.aimTarget(actor, BASIC_ATTACK_RANGE + actorHitRadius(actor));
    const targetCenter = target ? bodyCenter(target) : null;
    const center = bodyCenter(actor);
    const direction = targetCenter
      ? this.addAimError(actor, normalized(targetCenter.x - center.x, targetCenter.y - center.y))
      : actor.aim;
    actor.aim = direction;
    if (targetCenter || actor !== this.player) actor.facing = directionRow(direction.x, direction.y);
    const basicAttackVfx = actor.data.basicAttackVfx;
    this.effects.push({
      kind: "slash", sprite: "melee", size: 82, x: center.x, y: center.y,
      angle: Math.atan2(direction.y, direction.x), color: actor.data.color,
      vfx: basicAttackVfx, vfxSize: 82, life: 0.3, maxLife: 0.3
    });
    if (target) {
      if (this.hit(target, actor, actor.data.attack, direction, 185, { vfx: basicAttackVfx })) {
        this.onToast(`${actor.data.name}: golpe conectado`);
      }
    }
  }

  useAbility(actor, index, explicitTarget = null, explicitPoint = null, specialReady = false, cinematicComplete = false) {
    const ability = actor?.data.moves[index];
    if (this.paused || this.roundPhase || this.finished || !actor?.alive || !ability || ability.empty || actor.cooldowns[index] > 0 || actor.stun > 0 || actor.sleepTimer > 0) return;
    if (actor.root > 0 && (ability.kind === "dash" || ability.kind === "blink" || ability.specialKind === "ultradash")) {
      if (actor === this.player) this.onToast("¡Atrapado! No puedes usar un dash");
      return;
    }
    if (ability.special && actor === this.player && !specialReady) {
      if (this.specialPending) return;
      this.specialPending = true;
      this.paused = true;
      this.keys.clear();
      this.onSpecial(ability, () => {
        if (!this.specialPending || this.finished) return;
        this.specialPending = false;
        this.paused = false;
        this.useAbility(actor, index, explicitTarget, explicitPoint, true);
      });
      return;
    }
    const bossAnimation = actor.boss && ability.special
      ? ability.specialKind === "ceruledgeRain" ? "shoot" : "attack"
      : actor.islandBossEnraged && ability.special &&
        ability.specialKind !== "ultradash"
        ? ability.specialKind === "shadowVortex" ? "special2" : "special1"
        : null;
    if (bossAnimation && !cinematicComplete) {
      const started = this.startIslandBossCinematic(actor, bossAnimation, ability.name, () => {
        this.useAbility(actor, index, explicitTarget, explicitPoint, specialReady, true);
      });
      if (started) {
        if (actor.boss) this.onTowerBossSpecial(ability.name);
        return;
      }
    }
    if (actor === this.player && !ability.special) this.onSound("ability");
    const sprite = abilityEffectSprite(actor, ability);
    actor.cooldowns[index] = getAbilityCooldown(ability);
    this.cameraShake = Math.max(this.cameraShake, 1.8);
    actor.anim = ability.specialKind === "ultradash"
      ? "double"
      : ability.kind === "projectile" || ability.kind === "beam" || ability.kind === "volley" ? "shoot" : "attack";
    actor.animTime = 0;
    const targetRange = Math.min(ability.range || DEFAULT_ABILITY_RANGE, AUTO_AIM_RANGE);
    const point = explicitPoint ? this.limitAimPoint(actor, explicitPoint, targetRange) : null;
    const target = explicitTarget?.alive && hitboxDistance(actor, explicitTarget) <= targetRange
      ? explicitTarget
      : ability.effect === "rayo"
        ? this.enemiesOf(actor)
          .filter(enemy => hitboxDistance(actor, enemy) <= targetRange)
          .sort((a, b) => hitboxDistance(actor, a) - hitboxDistance(actor, b))[0] || null
        : this.aimTarget(actor, targetRange);
    const origin = bodyCenter(actor);
    const targetCenter = target ? bodyCenter(target) : null;
    const aim = targetCenter
      ? this.addAimError(actor, normalized(targetCenter.x - origin.x, targetCenter.y - origin.y))
      : point ? normalized(point.x - origin.x, point.y - origin.y) : actor.aim;
    actor.aim = aim;
    if (targetCenter || actor !== this.player) actor.facing = directionRow(aim.x, aim.y);
    if (ability.specialKind) {
      this.useSpecial(actor, index, ability, target, point, aim, origin);
      if (actor === this.player) this.onHud(this.getHudState());
      return;
    }
    if (this.useInstructionAbility(actor, index, ability, target, point, aim, origin)) {
      if (actor === this.player) this.onHud(this.getHudState());
      return;
    }
    if (ability.kind === "projectile") {
      const range = ability.range || DEFAULT_ABILITY_RANGE;
      const radius = Math.max(22, (ability.radius || 14) * PROJECTILE_RADIUS_SCALE);
      const speed = ability.speed * PROJECTILE_SPEED_SCALE;
      const collisionRadius = clamp(radius * 0.14, 5, 12);
      this.projectiles.push({
        ...ability,
        x: origin.x, y: origin.y,
        vx: aim.x * speed, vy: aim.y * speed, owner: actor,
        damage: ability.damage, moveKind: ability.kind, special: ability.special,
        range, travelled: 0, radius, collisionRadius, visualRadius: clamp(radius * 0.18, 7, 18),
        color: ability.color, effect: ability.effect, sprite, vfx: ability.vfx, projectileImage: ability.projectileImage,
        trail: ability.projectileImage || actor.islandBoss ? [] : null,
        age: 0,
        ttl: range / speed * (1 + (ability.bounceCount || 0) + Number(Boolean(ability.returnToOwner))) + 0.3,
        bounceRemaining: ability.bounceCount || 0, returnToOwner: Boolean(ability.returnToOwner),
        returning: false, hitTargets: new Set(), dead: false,
        slow: ability.slow || 0, stun: ability.stun || 0, root: ability.root || 0, heal: ability.heal || 0
      });
    } else if (ability.kind === "volley") {
      const count = ability.projectileCount || 5;
      const range = ability.range || DEFAULT_ABILITY_RANGE;
      const baseAngle = Math.atan2(aim.y, aim.x);
      for (let shotIndex = 0; shotIndex < count; shotIndex += 1) {
        const angle = baseAngle + (shotIndex - (count - 1) / 2) * (ability.spread || 0.14);
        const radius = ability.radius || 14;
        this.projectiles.push({
          ...ability,
          x: origin.x, y: origin.y,
          vx: Math.cos(angle) * ability.speed, vy: Math.sin(angle) * ability.speed,
          owner: actor, homingTarget: target, homing: ability.homing || 0,
          damage: ability.damage, moveKind: ability.kind, special: ability.special,
          projectileCount: count, range, travelled: 0,
          radius, collisionRadius: clamp(radius * 0.35, 5, 12),
          visualRadius: clamp(radius * 0.8, 8, 14), color: ability.color,
          effect: ability.effect || "star", sprite, vfx: ability.vfx,
          trail: actor.islandBoss ? [] : null,
          age: -shotIndex * (ability.shotInterval || 0.05),
          ttl: range / ability.speed * (1 + (ability.bounceCount || 0) + Number(Boolean(ability.returnToOwner))) + 0.3,
          bounceRemaining: ability.bounceCount || 0, returnToOwner: Boolean(ability.returnToOwner),
          returning: false, hitTargets: new Set(), dead: false,
          slow: ability.slow || 0, stun: ability.stun || 0, root: ability.root || 0, heal: ability.heal || 0
        });
      }
      this.effects.push({
        kind: "specialBurst", specialKind: "starVolley",
        x: origin.x, y: origin.y, radius: 72, color: ability.color,
        vfx: ability.vfx, vfxSize: 72, life: 0.42, maxLife: 0.42
      });
    } else if (ability.kind === "beam") {
      const width = ability.width * 1.5;
      this.effects.push({
        kind: "beam", sprite, size: 118, spriteOpacity: 0.95, x: origin.x, y: origin.y,
        aim, length: ability.range, width, color: ability.color, vfx: ability.vfx,
        vfxSize: 52, life: 0.38, maxLife: 0.38
      });
      for (const enemy of this.enemiesOf(actor)) {
        const enemyCenter = bodyCenter(enemy);
        const rx = enemyCenter.x - origin.x;
        const ry = enemyCenter.y - origin.y;
        const forward = rx * aim.x + ry * aim.y;
        const side = Math.abs(rx * aim.y - ry * aim.x);
        if (forward > 0 && forward < ability.range && side < width + actorHitRadius(enemy) && !this.blocked(actor, enemy)) {
          this.hit(enemy, actor, ability.damage, aim, 300, ability);
        }
      }
    } else if (ability.kind === "dash" || ability.kind === "blink") {
      if (ability.dashes > 1 || ability.chainDashes) {
        this.startDashCombo(actor, ability, target, aim);
      } else if (ability.kind === "blink") {
        const start = bodyCenter(actor);
        this.dash(actor, aim, ability.distance, true, DASH_SPEED, ability.vfx);
        const end = bodyCenter(actor);
        this.effects.push({ kind: "blink", x: start.x, y: start.y, color: ability.color, vfx: ability.vfx, vfxSize: 96, life: 0.3, maxLife: 0.3 });
        this.effects.push({ kind: "blink", x: end.x, y: end.y, color: ability.color, vfx: ability.vfx, vfxSize: 96, life: 0.3, maxLife: 0.3 });
      } else {
        this.dash(actor, aim, ability.distance, true, DASH_SPEED, ability.vfx, ability);
      }
    } else if (ability.kind === "shield") {
      actor.shield = Math.max(actor.shield, ability.shield);
      actor.shieldTime = ability.duration;
      if (ability.heal) this.healActor(actor, ability.heal);
      if (ability.healFraction) this.healActor(actor, Math.round(actor.maxHp * ability.healFraction));
      this.effects.push({
        kind: "shield", sprite: "shield", size: 144, x: origin.x, y: origin.y,
        color: ability.color, vfx: ability.vfx, vfxSize: 132, life: ability.duration, maxLife: ability.duration
      });
      this.onToast(`${actor.data.name}: escudo activado`);
    } else if (ability.kind === "area" || ability.kind === "wave") {
      const radius = ability.radius * AREA_RADIUS_SCALE;
      const center = ability.kind === "wave" ? origin : target ? bodyCenter(target) : point || { x: origin.x + aim.x * 115, y: origin.y + aim.y * 115 };
      this.effects.push({
        kind: ability.kind === "wave" ? "wave" : "area", x: center.x, y: center.y,
        radius, sprite, size: Math.max(136, radius * 1.5), spriteOpacity: 0.85, color: ability.color, life: ability.duration || 0.42,
        vfx: ability.vfx, vfxSize: Math.min(196, Math.max(72, radius * 1.05)),
        maxLife: ability.duration || 0.42, damage: ability.damage, moveKind: ability.kind,
        special: ability.special, tick: ability.tick || 0,
        tickTimer: 0, owner: actor, slow: ability.slow || 0, stun: ability.stun || 0,
        heal: ability.heal || 0
      });
      if (ability.kind === "wave") {
        for (const enemy of this.enemiesOf(actor)) {
          if (hitboxDistance(center, enemy) <= radius + actorHitRadius(enemy)) {
            const enemyCenter = bodyCenter(enemy);
            this.hit(enemy, actor, ability.damage, normalized(enemyCenter.x - center.x, enemyCenter.y - center.y), 230, ability);
          }
        }
      }
    } else if (ability.kind === "target") {
      const center = target ? bodyCenter(target) : point;
      const blocked = ability.effect === "rayo" && target
        ? false
        : center && this.blocked(actor, center);
      if (!center || hitboxDistance(actor, center) > (ability.range || 430) || blocked) {
        this.onToast("Sin objetivo en alcance");
        actor.cooldowns[index] = getAbilityCooldown(ability);
        return;
      }
      const radius = (ability.radius || 32) * AREA_RADIUS_SCALE;
      if (ability.castDelay) {
        const telegraph = {
          kind: "target",
          specialKind: ability.effect === "rayo" ? "rayoTelegraph" : undefined,
          sprite,
          size: Math.max(128, radius * 1.45),
          spriteOpacity: 0.9,
          x: center.x,
          y: center.y,
          color: ability.color,
          radius,
          vfx: ability.vfx,
          vfxSize: Math.min(196, Math.max(72, radius * 1.05)),
          life: ability.castDelay,
          maxLife: ability.castDelay
        };
        this.effects.push(telegraph);
        this.pendingCasts.push({
          actor, ability, sprite, x: center.x, y: center.y, radius,
          remaining: ability.castDelay,
          target: ability.effect === "rayo" ? target : null,
          telegraph
        });
      } else {
        this.resolveTargetAbility(actor, ability, sprite, center, radius);
      }
    } else if (ability.kind === "slash") {
      const range = ability.range * 1.3;
      this.effects.push({
        kind: "slash", sprite: "melee", size: 82, x: origin.x, y: origin.y,
        angle: Math.atan2(aim.y, aim.x), color: ability.color,
        vfx: ability.vfx, vfxSize: 82, life: 0.3, maxLife: 0.3
      });
      for (const enemy of this.enemiesOf(actor)) {
        const enemyCenter = bodyCenter(enemy);
        const d = hitboxDistance(actor, enemy);
        const toward = normalized(enemyCenter.x - origin.x, enemyCenter.y - origin.y);
        if (d < range + actorHitRadius(enemy) && toward.x * aim.x + toward.y * aim.y > Math.cos(ability.angle) && !this.blocked(actor, enemy)) this.hit(enemy, actor, ability.damage, aim, 270, ability);
      }
    }
    if (actor === this.player) this.onHud(this.getHudState());
  }

  useInstructionAbility(actor, index, ability, target, point, aim, origin) {
    const color = ability.color || actor.data.color;
    const addEffect = (kind, duration = ability.duration || 0.6, extra = {}) => {
      this.effects.push({
        kind, x: origin.x, y: origin.y, color, vfx: ability.vfx,
        vfxSize: 120, life: duration, maxLife: duration, ...extra
      });
    };
    if (ability.behavior === "nova" || ability.behavior === "cone" || ability.behavior === "orbit") {
      this.launchInstructionProjectiles(actor, ability, target, origin, aim);
      return true;
    }
    if (ability.behavior === "chain") {
      let previous = origin;
      const chained = new Set();
      for (let index = 0; index < ability.chain; index += 1) {
        const next = this.enemiesOf(actor)
          .filter(enemy => !enemy.decoy && !chained.has(enemy))
          .sort((a, b) => distance(previous, bodyCenter(a)) - distance(previous, bodyCenter(b)))
          .find(enemy => distance(previous, bodyCenter(enemy)) <= (ability.range || 430));
        if (!next) break;
        const nextCenter = bodyCenter(next);
        const direction = normalized(nextCenter.x - previous.x, nextCenter.y - previous.y);
        this.effects.push({
          kind: "beam", x: previous.x, y: previous.y, aim: direction,
          length: distance(previous, nextCenter), width: 18, color, vfx: ability.vfx,
          vfxSize: 38, life: 0.35, maxLife: 0.35
        });
        this.hit(next, actor, ability.damage, direction, 160, ability);
        chained.add(next);
        previous = nextCenter;
      }
      return true;
    }
    if (ability.behavior === "wave" || ability.behavior === "shove") {
      const lineLength = ability.behavior === "wave" ? ability.range || 430 : ability.radius || 150;
      const width = ability.behavior === "wave" ? 64 : lineLength;
      const end = { x: origin.x + aim.x * lineLength, y: origin.y + aim.y * lineLength };
      for (let segment = 1; segment <= 3; segment += 1) {
        const progress = segment / 3;
        const center = { x: origin.x + (end.x - origin.x) * progress, y: origin.y + (end.y - origin.y) * progress };
        this.effects.push({
          kind: "wave", x: center.x, y: center.y, radius: width * 0.7,
          color, vfx: ability.vfx, vfxSize: 84, life: 0.46, maxLife: 0.46
        });
      }
      for (const enemy of this.enemiesOf(actor)) {
        const enemyCenter = bodyCenter(enemy);
        const proximity = distanceToSegment(enemyCenter, origin, end);
        if (proximity <= width + actorHitRadius(enemy)) {
          this.hit(enemy, actor, ability.damage, aim, ability.knockback || 420, ability);
        }
      }
      return true;
    }
    if (ability.behavior === "meteor" || ability.behavior === "storm") {
      const candidates = this.enemiesOf(actor).filter(enemy => !enemy.decoy);
      const selected = ability.behavior === "storm"
        ? candidates.slice().sort(() => Math.random() - 0.5).slice(0, ability.randomStrikes)
        : candidates.filter(enemy => hitboxDistance(actor, enemy) <= (ability.range || 430));
      for (const enemy of selected) {
        const center = bodyCenter(enemy);
        const radius = ability.behavior === "meteor" ? 64 : 32;
        const telegraph = {
          kind: "target", sprite: "impact", x: center.x, y: center.y,
          radius, size: radius * 2, color, vfx: ability.vfx, vfxSize: radius * 1.5,
          life: ability.behavior === "meteor" ? 0.55 : 0.35,
          maxLife: ability.behavior === "meteor" ? 0.55 : 0.35
        };
        this.effects.push(telegraph);
        this.pendingCasts.push({
          type: ability.behavior, actor, ability, x: center.x, y: center.y,
          radius, remaining: telegraph.life, target: enemy, telegraph
        });
      }
      return true;
    }
    if (ability.behavior === "charge") {
      const beam = {
        type: "beam", actor, ability, x: origin.x, y: origin.y, aim,
        remaining: ability.castDelay || 0.72,
        telegraph: {
          kind: "beam", x: origin.x, y: origin.y, aim, length: ability.range,
          width: ability.width, color, vfx: ability.vfx, vfxSize: 48,
          life: ability.castDelay || 0.72, maxLife: ability.castDelay || 0.72
        }
      };
      this.pendingCasts.push(beam);
      this.effects.push(beam.telegraph);
      return true;
    }
    if (ability.behavior === "aura" || ability.behavior === "tremor" ||
        ability.behavior === "mine" || ability.behavior === "vortex") {
      const center = ability.behavior === "aura" || ability.behavior === "tremor"
        ? origin
        : target ? bodyCenter(target) : point || { x: origin.x + aim.x * 115, y: origin.y + aim.y * 115 };
      const radius = ability.behavior === "mine" ? 58 : ability.radius || 150;
      const duration = ability.behavior === "mine" ? 9 : ability.duration || 1.8;
      this.effects.push({
        kind: "area", x: center.x, y: center.y, radius, size: radius * 1.55,
        color, vfx: ability.vfx, vfxSize: radius * 1.2, life: duration, maxLife: duration,
        damage: ability.damage, moveKind: ability.kind, owner: actor,
        tick: ability.behavior === "aura" ? 0.45 : ability.behavior === "tremor" ? 0.28 :
          ability.behavior === "vortex" ? 0.4 : 0,
        tickTimer: 0, mine: ability.behavior === "mine",
        radialRing: ability.behavior === "tremor", triggered: false,
        pull: ability.behavior === "vortex" ? ability.pull || 130 : 0,
        slow: ability.slow, root: ability.root, stun: ability.stun,
        poisonDamage: ability.poisonDamage, poisonDuration: ability.poisonDuration,
        statusEffects: ability.instructionEffects,
        burnDamage: ability.burnDamage, burnDuration: ability.burnDuration,
        burnTick: ability.burnTick, heal: ability.heal
      });
      return true;
    }
    if (ability.behavior === "trail") {
      actor.trailAttack = { ability, timer: 4, tick: 0 };
      addEffect("specialAura", 4, { owner: actor, radius: 48, vfxSize: 88 });
      return true;
    }
    if (ability.behavior === "cross") {
      const center = target ? bodyCenter(target) : point || { x: origin.x + aim.x * 150, y: origin.y + aim.y * 150 };
      const radius = ability.radius || 118;
      this.effects.push({
        kind: "area", x: center.x, y: center.y, radius, color,
        vfx: ability.vfx, vfxSize: 140, life: 0.55, maxLife: 0.55
      });
      for (const enemy of this.enemiesOf(actor)) {
        const enemyCenter = bodyCenter(enemy);
        if (Math.abs(enemyCenter.x - center.x) <= radius && Math.abs(enemyCenter.y - center.y) <= 24 ||
            Math.abs(enemyCenter.y - center.y) <= radius && Math.abs(enemyCenter.x - center.x) <= 24) {
          this.hit(enemy, actor, ability.damage, normalized(enemyCenter.x - center.x, enemyCenter.y - center.y), 220, ability);
        }
      }
      return true;
    }
    if (ability.behavior === "quake") {
      const range = ability.range || 430;
      for (let wave = 1; wave <= 3; wave += 1) {
        const distanceAlong = range * wave / 3;
        const center = { x: origin.x + aim.x * distanceAlong, y: origin.y + aim.y * distanceAlong };
        this.effects.push({
          kind: "wave", x: center.x, y: center.y, radius: 64, color,
          vfx: ability.vfx, vfxSize: 82, life: 0.42, maxLife: 0.42
        });
        for (const enemy of this.enemiesOf(actor)) {
          if (distance(center, bodyCenter(enemy)) <= 64 + actorHitRadius(enemy)) {
            this.hit(enemy, actor, ability.damage, aim, 220, ability);
          }
        }
      }
      return true;
    }
    if (ability.behavior === "spin" || ability.behavior === "punch" || ability.behavior === "scissor") {
      this.attackCombos ||= [];
      this.attackCombos.push({
        actor, ability, aim, remaining: ability.behavior === "spin" ? 4 : ability.behavior === "scissor" ? 2 : 3,
        timer: 0, interval: 0.14, totalHits: ability.behavior === "spin" ? 4 : ability.behavior === "scissor" ? 2 : 3,
        hitTargets: new Set(), center: origin
      });
      return true;
    }
    if (ability.behavior === "leap") {
      const direction = target
        ? normalized(bodyCenter(target).x - origin.x, bodyCenter(target).y - origin.y)
        : aim;
      this.dash(actor, direction, 110, true, DASH_SPEED, ability.vfx, ability);
      return true;
    }
    if (ability.behavior === "buff") {
      const buff = actor.battleBuff || {
        attack: 1, specialAttack: 1, speed: 1, defense: 1, regeneration: 0, stacks: 0, timer: 0
      };
      buff.stacks = Math.min(3, buff.stacks + 1);
      buff.timer = ability.buffDuration;
      const multiplier = Math.min(2, ability.buffMultiplier ** buff.stacks);
      if (ability.buffStat === "attack") buff.attack = multiplier;
      if (ability.buffStat === "specialAttack") buff.specialAttack = multiplier;
      if (ability.buffStat === "speed") buff.speed = multiplier;
      if (ability.buffStat === "defense") buff.defense = 1 / multiplier;
      if (ability.buffStat === "regeneration") buff.regeneration = 1.5 * buff.stacks;
      actor.battleBuff = buff;
      addEffect("specialAura", ability.buffDuration, { owner: actor, radius: 64, spriteSize: 116 });
      this.onToast(`${actor.data.name}: ${ability.name} · ${buff.stacks}/3`);
      return true;
    }
    if (ability.behavior === "guard") {
      actor.invulnerable = Math.max(actor.invulnerable, ability.invulnerableDuration || 1.5);
      addEffect("shield", ability.invulnerableDuration || 1.5, { vfxSize: 138 });
      this.onToast(`${actor.data.name}: invulnerable`);
      return true;
    }
    if (ability.behavior === "decoy") {
      const decoy = this.makeActor(actor.species, `decoy-${actor.id}-${this.frame}`, actor.x, actor.y, actor.team, 1, actor.data);
      decoy.id = `decoy-${actor.id}-${this.frame}`;
      decoy.decoy = true;
      decoy.owner = actor;
      decoy.hp = Math.max(1, Math.round(actor.maxHp * 0.24));
      decoy.maxHp = decoy.hp;
      decoy.hitboxRadius = actor.hitboxRadius * 0.9;
      decoy.life = 5;
      this.decoys.push(decoy);
      this.effects.push({
        kind: "decoy", x: decoy.x, y: decoy.y, color, vfx: ability.vfx,
        vfxSize: 104, life: decoy.life, maxLife: decoy.life, owner: decoy
      });
      this.onToast(`${actor.data.name}: señuelo`);
      return true;
    }
    if (ability.behavior === "rest") {
      this.healActor(actor, Math.round(actor.maxHp * ability.healFraction), ability.bypassHealingRateLimit);
      actor.sleepTimer = ability.sleepDuration || 1.8;
      actor.vx = 0;
      actor.vy = 0;
      addEffect("shield", actor.sleepTimer, { vfxSize: 112 });
      this.onToast(`${actor.data.name}: descanso`);
      return true;
    }
    if (ability.behavior === "screen") {
      actor.screenGuard = {
        type: ability.screenType || "physical",
        reduction: 0.35,
        timer: ability.duration || 5
      };
      addEffect("shield", actor.screenGuard.timer, { vfxSize: 136 });
      this.onToast(`${actor.data.name}: protección ${actor.screenGuard.type === "special" ? "especial" : "física"}`);
      return true;
    }
    if (ability.behavior === "weather") {
      const text = normalizeText(ability.instruction);
      const kind = text.includes("llueve") ? "rain" : text.includes("tormenta de arena") ? "sand" : "sun";
      this.weather = { kind, timer: ability.weatherDuration || 8, owner: actor };
      addEffect("specialAura", this.weather.timer, { owner: actor, radius: 92, vfxSize: 148 });
      this.onToast(`${actor.data.name}: clima ${kind}`);
      return true;
    }
    if (ability.behavior === "boom") {
      const selfCost = Math.min(Math.max(0, actor.hp - 1), Math.round(actor.hp * (ability.selfCostFraction || 0.25)));
      actor.hp -= selfCost;
      this.checkIslandBossRage(actor);
      this.effects.push({
        kind: "area", x: origin.x, y: origin.y, radius: 180, size: 220,
        color, vfx: ability.vfx, vfxSize: 180, life: 0.5, maxLife: 0.5
      });
      for (const enemy of this.enemiesOf(actor)) {
        if (hitboxDistance(origin, enemy) <= 180 + actorHitRadius(enemy)) {
          const center = bodyCenter(enemy);
          this.hit(enemy, actor, ability.damage, normalized(center.x - origin.x, center.y - origin.y), 360, ability);
        }
      }
      this.onToast(`${actor.data.name}: explosión`);
      return true;
    }
    if (ability.behavior === "turret") {
      const turret = {
        x: origin.x, y: origin.y, owner: actor, color,
        vfx: ability.vfx, damage: ability.damage, range: ability.range || 430,
        speed: ability.speed || 360, radius: 12, life: 5, cooldown: 0,
        statusEffects: ability.instructionEffects,
        poisonDamage: ability.poisonDamage, poisonDuration: ability.poisonDuration,
        burnDamage: ability.burnDamage, burnDuration: ability.burnDuration, burnTick: ability.burnTick
      };
      this.turrets.push(turret);
      this.effects.push({ kind: "turret", x: turret.x, y: turret.y, color, vfx: ability.vfx, vfxSize: 84, life: turret.life, maxLife: turret.life, owner: turret });
      this.onToast(`${actor.data.name}: torreta desplegada`);
      return true;
    }
    return false;
  }

  launchInstructionProjectiles(actor, ability, target, origin, aim) {
    const behavior = ability.behavior;
    const count = behavior === "cone" ? 7 : behavior === "nova" ? 10 : ability.orbitCount || 4;
    const baseAngle = Math.atan2(aim.y, aim.x);
    const spread = behavior === "cone" ? 0.62 : ability.spread || 0.14;
    for (let shotIndex = 0; shotIndex < count; shotIndex += 1) {
      const angle = behavior === "nova"
        ? baseAngle + Math.PI * 2 * shotIndex / count
        : baseAngle + (shotIndex - (count - 1) / 2) * spread;
      const speed = ability.speed || 380;
      const orbit = behavior === "orbit";
      this.projectiles.push({
        ...ability,
        x: origin.x, y: origin.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        owner: actor, homingTarget: orbit ? null : target,
        homing: ability.homing || 0,
        moveKind: ability.kind, projectileCount: count,
        range: ability.range || 430, travelled: 0,
        radius: orbit ? 12 : ability.radius || 14,
        collisionRadius: orbit ? 8 : 6,
        visualRadius: orbit ? 11 : 13,
        color: ability.color, effect: ability.effect || "star",
        orbit, orbitIndex: shotIndex, orbitCount: count, orbitRadius: 86,
        orbitHits: new Map(),
        age: -shotIndex * (ability.shotInterval || 0.045),
        ttl: orbit ? ability.duration || 3.4 : (ability.range || 430) / speed *
          (1 + (ability.bounceCount || 0) + Number(Boolean(ability.returnToOwner))) + 0.3,
        bounceRemaining: ability.bounceCount || 0,
        returning: false, hitTargets: new Set(), dead: false
      });
    }
    if (behavior === "nova") {
      this.effects.push({
        kind: "specialBurst", x: origin.x, y: origin.y, radius: 48,
        color: ability.color, vfx: ability.vfx, vfxSize: 64,
        life: 0.38, maxLife: 0.38
      });
    }
  }

  updateAttackCombos(dt) {
    if (!this.attackCombos?.length) return;
    const activeCombos = [];
    for (const combo of this.attackCombos) {
      if (!combo.actor.alive || combo.actor.sleepTimer > 0) continue;
      combo.timer -= dt;
      if (combo.timer > 0) {
        activeCombos.push(combo);
        continue;
      }
      const center = combo.ability.behavior === "spin"
        ? bodyCenter(combo.actor)
        : bodyCenter(combo.actor);
      const radius = combo.ability.behavior === "spin" ? 128 : combo.ability.range || 115;
      const targets = this.enemiesOf(combo.actor).filter(enemy => {
        if (enemy.decoy || hitboxDistance(center, enemy) > radius + actorHitRadius(enemy)) return false;
        if (combo.ability.behavior === "spin") return true;
        const enemyCenter = bodyCenter(enemy);
        const direction = normalized(enemyCenter.x - center.x, enemyCenter.y - center.y);
        return direction.x * combo.aim.x + direction.y * combo.aim.y > Math.cos(combo.ability.angle || 1.25);
      });
      for (const enemy of targets) {
        const enemyCenter = bodyCenter(enemy);
        const direction = normalized(enemyCenter.x - center.x, enemyCenter.y - center.y);
        this.hit(enemy, combo.actor, combo.ability.damage / combo.totalHits, direction, 210, combo.ability);
        if (combo.ability.behavior !== "spin") break;
      }
      this.effects.push({
        kind: "slash", x: center.x, y: center.y,
        angle: combo.aim ? Math.atan2(combo.aim.y, combo.aim.x) : 0,
        color: combo.ability.color, vfx: combo.ability.vfx, vfxSize: 112,
        life: 0.22, maxLife: 0.22
      });
      combo.remaining -= 1;
      combo.timer = combo.interval;
      if (combo.remaining > 0) activeCombos.push(combo);
    }
    this.attackCombos = activeCombos;
  }

  useSpecial(actor, index, ability, target, point, aim, origin) {
    const specialTarget = ability.range && target && hitboxDistance(actor, target) > ability.range ? null : target;
    let center = specialTarget ? bodyCenter(specialTarget) : point || { x: origin.x + aim.x * 180, y: origin.y + aim.y * 180 };
    if (ability.range && hitboxDistance(actor, center) > ability.range) center = this.limitAimPoint(actor, center, ability.range);
    switch (ability.specialKind) {
      case "ultradash":
        this.startDashCombo(actor, ability, specialTarget, aim);
        break;
      case "rootGarden":
      case "shadowVortex":
        this.effects.push({
          kind: "area", specialKind: ability.specialKind, x: center.x, y: center.y,
          radius: ability.radius * AREA_RADIUS_SCALE, sprite: ability.specialKind === "rootGarden" ? "bubbles" : "ghost",
          size: ability.radius * 1.6, spriteOpacity: 0.85, color: ability.color, life: ability.duration, maxLife: ability.duration,
          damage: ability.damage, special: true, tick: ability.tick, tickTimer: 0.15, slow: ability.slow,
          root: ability.root || 0, heal: ability.heal || 0, pull: ability.pull || 0, owner: actor
        });
        this.effects.push({ kind: "specialBurst", specialKind: ability.specialKind, x: center.x, y: center.y, radius: ability.radius, color: ability.color, life: 0.5, maxLife: 0.5 });
        break;
      case "fireMeteor": {
        const telegraph = {
          kind: "target", specialKind: ability.specialKind, sprite: "fire",
          size: ability.radius * 1.8, spriteOpacity: 0.95, x: center.x, y: center.y, color: ability.color,
          radius: ability.radius * AREA_RADIUS_SCALE, life: ability.castDelay, maxLife: ability.castDelay,
          followTarget: specialTarget || null
        };
        this.effects.push(telegraph);
        this.pendingCasts.push({
          actor, ability, sprite: "fire", x: center.x, y: center.y,
          radius: ability.radius * AREA_RADIUS_SCALE, remaining: ability.castDelay,
          target: specialTarget || null, telegraph
        });
        break;
      }
      case "tidalGuard":
        actor.shield = Math.max(actor.shield, ability.shield);
        actor.shieldTime = ability.duration;
        this.effects.push({ kind: "shield", sprite: "shield", size: 180, x: origin.x, y: origin.y, color: ability.color, life: ability.duration, maxLife: ability.duration });
        this.effects.push({ kind: "wave", specialKind: ability.specialKind, sprite: "water", x: origin.x, y: origin.y, radius: ability.radius * AREA_RADIUS_SCALE, size: ability.radius * 1.55, spriteOpacity: 0.9, color: ability.color, life: 0.62, maxLife: 0.62 });
        for (const enemy of this.enemiesOf(actor)) {
          if (hitboxDistance(actor, enemy) <= ability.radius + actorHitRadius(enemy) && !this.blocked(actor, enemy)) {
            const enemyCenter = bodyCenter(enemy);
            this.hit(enemy, actor, ability.damage, normalized(enemyCenter.x - origin.x, enemyCenter.y - origin.y), ability.knockback, ability);
          }
        }
        break;
      case "starEvolution":
        this.healActor(actor, 8);
        actor.shield = Math.max(actor.shield, ability.shield);
        actor.shieldTime = Math.max(actor.shieldTime, ability.duration);
        actor.specialBuff = { timer: ability.duration, ability };
        this.effects.push({ kind: "specialAura", specialKind: ability.specialKind, sprite: "star", spriteSize: 168, spriteOpacity: 0.9, owner: actor, x: origin.x, y: origin.y, radius: 88, color: ability.color, life: ability.duration, maxLife: ability.duration });
        this.texts.push({ x: origin.x, y: origin.y - 56, text: "¡EVOLUCIÓN!", color: ability.color, life: 0.9, maxLife: 0.9, critical: true });
        break;
      case "coinBarrage": {
        const count = ability.projectileCount;
        const baseAngle = Math.atan2(aim.y, aim.x);
        for (let shotIndex = 0; shotIndex < count; shotIndex += 1) {
          const spread = (shotIndex - (count - 1) / 2) * 0.16;
          const angle = baseAngle + spread;
          this.projectiles.push({
            x: origin.x, y: origin.y,
            vx: Math.cos(angle) * ability.speed, vy: Math.sin(angle) * ability.speed,
            owner: actor, homingTarget: specialTarget, homing: 5.5, damage: ability.damage,
            moveKind: ability.kind, special: true, projectileCount: count,
            range: ability.range, travelled: 0,
            radius: ability.radius, collisionRadius: 7, visualRadius: 12, color: ability.color, effect: "coin", sprite: "star", vfx: ability.vfx,
            age: -shotIndex * 0.055, ttl: ability.range / ability.speed + 0.3, slow: 0, stun: 0, heal: 0
          });
        }
        this.effects.push({ kind: "specialBurst", specialKind: ability.specialKind, x: origin.x, y: origin.y, radius: 76, color: ability.color, life: 0.42, maxLife: 0.42 });
        break;
      }
      case "ceruledgeRain": {
        const count = ability.projectileCount || 14;
        const targetCenter = specialTarget ? bodyCenter(specialTarget) : center;
        const spread = ability.radius || 240;
        const speed = ability.speed || 480;
        for (let shotIndex = 0; shotIndex < count; shotIndex += 1) {
          const x = targetCenter.x + (Math.random() - 0.5) * spread * 2;
          const y = targetCenter.y - 420 - (shotIndex % 4) * 22;
          const direction = normalized(targetCenter.x - x, targetCenter.y - y);
          this.projectiles.push({
            x, y,
            vx: direction.x * speed, vy: direction.y * speed,
            owner: actor, homingTarget: specialTarget, homing: 1.35,
            damage: ability.damage, moveKind: "volley", special: true,
            projectileCount: count, range: ability.range || 620, travelled: 0,
            radius: ability.radius || 18, collisionRadius: 8, visualRadius: 18,
            color: ability.color, effect: "ceruledgeRain", vfx: ability.vfx,
            age: -shotIndex * 0.075, ttl: (ability.range || 620) / speed + 0.7,
            slow: 0, stun: 0, heal: 0, ceruledgeRain: true
          });
        }
        this.effects.push({
          kind: "specialBurst", specialKind: ability.specialKind,
          x: origin.x, y: origin.y, radius: 92, color: ability.color,
          life: 0.55, maxLife: 0.55
        });
        break;
      }
      case "ceruledgeFury": {
        this.effects.push({
          kind: "area", specialKind: ability.specialKind,
          x: center.x, y: center.y, radius: ability.radius * AREA_RADIUS_SCALE,
          size: ability.radius * 1.65, sprite: "ghost", spriteOpacity: 0.9,
          color: ability.color, life: ability.duration, maxLife: ability.duration,
          damage: ability.damage, special: true, tick: ability.tick,
          tickTimer: 0.12, slow: ability.slow, pull: ability.pull || 0,
          owner: actor
        });
        this.effects.push({
          kind: "specialBurst", specialKind: ability.specialKind,
          x: center.x, y: center.y, radius: ability.radius,
          color: ability.color, life: 0.62, maxLife: 0.62
        });
        break;
      }
      case "psychicTime":
        this.effects.push({ kind: "timeStop", specialKind: ability.specialKind, sprite: "psychic", x: origin.x, y: origin.y, radius: ability.radius, size: ability.radius * 1.55, spriteOpacity: 0.9, color: ability.color, life: 0.9, maxLife: 0.9 });
        for (const enemy of this.enemiesOf(actor)) {
          if (hitboxDistance(actor, enemy) <= ability.radius + actorHitRadius(enemy) && !this.blocked(actor, enemy)) {
            const enemyCenter = bodyCenter(enemy);
            this.hit(enemy, actor, ability.damage, normalized(enemyCenter.x - origin.x, enemyCenter.y - origin.y), 320, ability);
          }
        }
        this.screenFlash = Math.max(this.screenFlash, 0.2);
        break;
      default:
        this.onToast(`Especial desconocido: ${ability.name}`);
        actor.cooldowns[index] = 0;
        return;
    }
    this.cameraShake = Math.max(this.cameraShake, ability.specialKind === "ultradash" ? 5 : 3);
    this.onToast(`${actor.data.name}: ${ability.name}`);
  }

  updatePendingCasts(dt) {
    const pending = [];
    for (const cast of this.pendingCasts) {
      if (!cast.actor.alive) continue;
      cast.remaining -= dt;
      if (cast.remaining > 0) {
        if (cast.target?.alive && !this.blocked(cast.actor, cast.target)) {
          const center = bodyCenter(cast.target);
          cast.x = center.x;
          cast.y = center.y;
          cast.telegraph.x = cast.x;
          cast.telegraph.y = cast.y;
        } else if (cast.target) {
          cast.target = null;
        }
        pending.push(cast);
        continue;
      }
      if (cast.type === "beam") this.resolveBeamAbility(cast.actor, cast.ability, { x: cast.x, y: cast.y }, cast.aim);
      else this.resolveTargetAbility(cast.actor, cast.ability, cast.sprite, { x: cast.x, y: cast.y }, cast.radius);
    }
    this.pendingCasts = pending;
  }

  resolveBeamAbility(actor, ability, origin, aim) {
    const width = ability.width * 1.5;
    this.effects.push({
      kind: "beam", x: origin.x, y: origin.y, aim, length: ability.range,
      width, color: ability.color, vfx: ability.vfx, vfxSize: 50,
      life: 0.42, maxLife: 0.42
    });
    for (const enemy of this.enemiesOf(actor)) {
      const enemyCenter = bodyCenter(enemy);
      const rx = enemyCenter.x - origin.x;
      const ry = enemyCenter.y - origin.y;
      const forward = rx * aim.x + ry * aim.y;
      const side = Math.abs(rx * aim.y - ry * aim.x);
      if (forward > 0 && forward < ability.range && side < width + actorHitRadius(enemy) && !this.blocked(actor, enemy)) {
        this.hit(enemy, actor, ability.damage, aim, 300, ability);
      }
    }
  }

  resolveTargetAbility(actor, ability, sprite, center, radius) {
    if (ability.effect === "rayo") {
      this.effects.push({
        kind: "lightningStrike", sprite, size: 164, x: center.x, y: center.y,
        color: ability.color, vfx: ability.vfx, vfxSize: 112, life: 0.48, maxLife: 0.48
      });
    } else {
      this.effects.push({
        kind: "target", sprite, size: Math.max(128, radius * 1.45), spriteOpacity: 0.9,
        x: center.x, y: center.y, color: ability.color, radius, vfx: ability.vfx,
        vfxSize: Math.min(196, Math.max(72, radius * 1.05)), life: 0.5, maxLife: 0.5
      });
    }
    for (const enemy of this.enemiesOf(actor)) {
      if (hitboxDistance(center, enemy) <= radius + actorHitRadius(enemy)) {
        const enemyCenter = bodyCenter(enemy);
        this.hit(enemy, actor, ability.damage, normalized(enemyCenter.x - center.x, enemyCenter.y - center.y), 220, ability);
      }
    }
    if (ability.burnDamage) {
      this.effects.push({
        kind: "area", specialKind: "fireMeteor", x: center.x, y: center.y,
        radius, sprite: "fire", size: radius * 1.55, spriteOpacity: 0.9, color: ability.color,
        vfx: ability.vfx, vfxSize: Math.min(196, Math.max(72, radius * 1.05)),
        life: ability.burnDuration, maxLife: ability.burnDuration, damage: ability.burnDamage,
        special: ability.special, tick: ability.burnTick, tickTimer: 0.2, root: ability.root || 0, owner: actor
      });
    }
    if (ability.heal) this.healActor(actor, ability.heal);
  }

  startDashCombo(actor, ability, target, direction) {
    actor.dashCombo = {
      target,
      direction,
      remaining: ability.dashes,
      distance: ability.distance,
      damage: ability.damage / ability.dashes,
      interval: ability.dashInterval || 0.085,
      speed: ability.dashSpeed || DASH_SPEED,
      animationTime: 0,
      timer: 0,
      ability
    };
  }

  updateDashCombos(dt) {
    for (const actor of this.combatants) {
      const combo = actor.dashCombo;
      if (!combo || !actor.alive || actor.stun > 0 || actor.root > 0) continue;
      combo.animationTime += dt;
      combo.timer -= dt;
      if (combo.timer > 0) continue;
      if (combo.target && !combo.target.alive) {
        combo.target = this.aimTarget(actor, AUTO_AIM_RANGE);
        if (!combo.target) {
          actor.dashCombo = null;
          continue;
        }
      }
      if (combo.target && this.blocked(actor, combo.target)) {
        actor.dashCombo = null;
        continue;
      }
      if (combo.target) {
        const targetCenter = bodyCenter(combo.target);
        const actorCenter = bodyCenter(actor);
        combo.direction = normalized(targetCenter.x - actorCenter.x, targetCenter.y - actorCenter.y);
      }
      this.dash(actor, combo.direction, combo.distance, true, combo.speed, combo.ability.vfx, combo.ability);
      if (combo.target && hitboxDistance(actor, combo.target) <= combo.distance + actorHitRadius(actor) + actorHitRadius(combo.target) + 32 &&
          !this.blocked(actor, combo.target)) {
        const landed = this.hit(combo.target, actor, combo.damage, combo.direction, combo.ability.knockback || 190, combo.ability);
        if (this.roundPhase) return;
        if (landed && combo.remaining === 1) {
          const center = bodyCenter(combo.target);
          this.cameraShake = Math.max(this.cameraShake, 20);
          this.screenFlash = Math.max(this.screenFlash, 0.28);
          this.effects.push({ kind: "impact", sprite: "impact", size: 220, x: center.x, y: center.y, color: "#fff2a1", life: 0.46, maxLife: 0.46 });
          this.texts.push({ x: center.x, y: center.y - 54, text: `¡${combo.ability.name}!`, color: "#fff2a1", life: 0.8, maxLife: 0.8, critical: true });
        }
      }
      combo.remaining -= 1;
      combo.timer = combo.interval;
      if (combo.remaining <= 0) actor.dashCombo = null;
    }
  }

  limitAimPoint(actor, point, range) {
    const center = bodyCenter(actor);
    const offsetX = point.x - center.x;
    const offsetY = point.y - center.y;
    const distanceToPoint = Math.hypot(offsetX, offsetY);
    const direction = distanceToPoint > 0.001 ? normalized(offsetX, offsetY) : actor.aim;
    const distanceInRange = Math.min(distanceToPoint, range);
    return {
      x: clamp(center.x + direction.x * distanceInRange, 24, this.world.width - 24),
      y: clamp(center.y + direction.y * distanceInRange, 24, this.world.height - 24)
    };
  }

  aimTarget(actor, range = AUTO_AIM_RANGE) {
    const targets = this.enemiesOf(actor).filter(enemy => {
      return hitboxDistance(actor, enemy) <= range && !this.blocked(actor, enemy);
    }).sort((a, b) => hitboxDistance(actor, a) - hitboxDistance(actor, b));
    return targets[0] || null;
  }

  enemiesOf(actor) {
    if (this.islandMode && actor !== this.player && !actor?.teamState?.isPlayer) {
      return this.getIslandPlayerParty();
    }
    return [...this.combatants, ...this.decoys]
      .filter(other => other !== actor && other.alive && other.team !== actor.team);
  }

  getIslandPlayerParty() {
    return [this.player, ...this.islandCompanions].filter(actor => actor?.alive);
  }

  updateSummons(dt) {
    this.decoys = this.decoys.filter(decoy => {
      if (!decoy.alive) return false;
      decoy.life -= dt;
      if (decoy.life <= 0) {
        decoy.alive = false;
        return false;
      }
      return true;
    });
    for (const turret of this.turrets) {
      turret.life -= dt;
      turret.cooldown = Math.max(0, turret.cooldown - dt);
      if (turret.life <= 0 || turret.cooldown > 0 || !turret.owner.alive) continue;
      const target = this.enemiesOf(turret.owner)
        .filter(enemy => !enemy.decoy && hitboxDistance(turret, enemy) <= turret.range)
        .sort((a, b) => hitboxDistance(turret, a) - hitboxDistance(turret, b))[0];
      if (!target) continue;
      const center = bodyCenter(target);
      const direction = normalized(center.x - turret.x, center.y - turret.y);
      this.projectiles.push({
        x: turret.x, y: turret.y, vx: direction.x * turret.speed, vy: direction.y * turret.speed,
        owner: turret.owner, damage: turret.damage, moveKind: "projectile", range: turret.range,
        travelled: 0, radius: turret.radius, collisionRadius: 6, visualRadius: 12,
        color: turret.color, vfx: turret.vfx, homingTarget: target, homing: 3,
        statusEffects: turret.statusEffects, poisonDamage: turret.poisonDamage,
        poisonDuration: turret.poisonDuration, burnDamage: turret.burnDamage,
        burnDuration: turret.burnDuration, burnTick: turret.burnTick,
        age: 0, ttl: turret.range / turret.speed, dead: false
      });
      turret.cooldown = 0.65 * COOLDOWN_INCREASE_SCALE;
    }
    this.turrets = this.turrets.filter(turret => turret.life > 0 && turret.owner.alive);
  }

  dash(actor, explicitDirection = null, distanceValue = 175, abilityDash = false, speedValue = DASH_SPEED, vfx = null, attackAbility = null) {
    if (this.paused || this.roundPhase || this.finished || !actor?.alive || actor.root > 0 || (!abilityDash && (actor.dashCharges <= 0 || actor.dashCooldown > 0))) {
      if (actor === this.player && !abilityDash) this.onToast(actor.root > 0 ? "¡Atrapado! No puedes moverte" : "Dash recargando");
      return false;
    }
    if (!abilityDash) actor.dashCombo = null;
    actor.dashVfx = abilityDash ? vfx : null;
    actor.dashAttack = abilityDash && attackAbility?.specialKind !== "ultradash" ? attackAbility : null;
    actor.dashHitTargets = new Set();
    let direction = explicitDirection || actor.aim;
    if (!explicitDirection && actor !== this.player) {
      const target = actor.brain.target;
      if (target) {
        const targetCenter = bodyCenter(target);
        const actorCenter = bodyCenter(actor);
        direction = normalized(targetCenter.x - actorCenter.x, targetCenter.y - actorCenter.y);
      }
    }
    direction = normalized(direction.x, direction.y);
    if (!abilityDash) {
      actor.dashCharges -= 1;
      const lastRecharge = actor.dashRecharge[actor.dashRecharge.length - 1] || 0;
      actor.dashRecharge.push(lastRecharge + DASH_RECHARGE_TIME);
      actor.dashCooldown = 0.2;
    }
    actor.dashDirection = direction;
    actor.dashSpeed = speedValue;
    actor.dashTime = distanceValue / speedValue;
    actor.invulnerable = Math.max(actor.invulnerable, actor.dashTime + 0.04);
    actor.aim = direction;
    actor.vx = direction.x * speedValue;
    actor.vy = direction.y * speedValue;
    actor.facing = directionRow(direction.x, direction.y);
    actor.anim = "dash";
    actor.animTime = 0;
    this.cameraShake = Math.max(this.cameraShake, actor === this.player ? 3.2 : 1.8);
    this.onSound("dash");
    if (actor === this.player) this.onHud(this.getHudState());
    return true;
  }

  checkIslandBossRage(actor) {
    if (!actor.islandBoss || actor.islandBossHidden || actor.islandBossEnraged ||
        actor.hp <= 0 || actor.hp > actor.maxHp * 0.5) return false;
    actor.islandBossEnraged = true;
    actor.species = "hoopa_unbound";
    actor.data = getHoopaBossData(POKEMON.hoopa_unbound);
    const baseSpriteWidth = actor.islandBossBaseSpriteWidth || actor.spriteWidth;
    const baseSpriteHeight = actor.islandBossBaseSpriteHeight || actor.spriteHeight;
    const baseHitboxRadius = actor.islandBossBaseHitboxRadius || actor.hitboxRadius;
    actor.spriteWidth = baseSpriteWidth * 2;
    actor.hitboxRadius = baseHitboxRadius;
    actor.islandBossScale = 1;
    actor.islandBossGrowthDuration = 0.8;
    actor.islandBossGrowthTimer = actor.islandBossGrowthDuration;
    const geometry = getSpriteGeometry(actor.species, actor.spriteWidth);
    if (geometry) {
      actor.spriteHeight = geometry.bodyHeight;
      actor.spriteGeometryReady = true;
    } else {
      actor.spriteHeight = baseSpriteHeight * 2;
      actor.spriteGeometryReady = false;
    }
    actor.anim = "idle";
    actor.animTime = 0;
    actor.enrageAnimationTimer = ISLAND_BOSS_ENRAGE_DURATION;
    actor.islandBossBurstTimer = 1.2;
    actor.invulnerable = Math.max(actor.invulnerable, ISLAND_BOSS_ENRAGE_DURATION);
    actor.stun = Math.max(actor.stun || 0, ISLAND_BOSS_ENRAGE_DURATION);
    actor.speedMultiplier = 1.15;
    actor.attackMultiplier = this.islandPowerMultiplier * 1.25;
    actor.difficulty = {
      ...actor.difficulty,
      damage: this.difficulty.damage * this.islandPowerMultiplier * 1.25
    };
    this.cameraShake = Math.max(this.cameraShake, 18);
    this.screenFlash = Math.max(this.screenFlash, 0.8);
    this.onToast("Hoopa se ha enfurecido!");
    this.onSound("special");
    const cinematicStarted = this.startIslandBossCinematic(actor, "special0", "HOOPA DESATADO", elapsed => {
      actor.enrageAnimationTimer = 0;
      actor.animTime = 0;
      actor.invulnerable = Math.max(0, actor.invulnerable - elapsed);
      actor.stun = Math.max(0, actor.stun - elapsed);
    });
    if (!cinematicStarted) this.onIslandBossEnrage();
    return true;
  }

  hit(target, source, damage, direction, knockback = 160, ability = {}) {
    if (this.paused || this.roundPhase || this.teamSelectionPending || this.finished ||
        !target.alive || target.invulnerable > 0 || target.decoyInvulnerable) return false;
    this.onSound(target === this.player ? "playerHit" : "hit");
    const moveKind = ability.moveKind || ability.kind;
    const damageCap = ability.special
      ? Infinity
      : moveKind === "volley"
        ? 20 / Math.max(1, ability.projectileCount || 5)
        : NORMAL_HIT_DAMAGE_CAPS[moveKind] || Infinity;
    let remaining = Math.min(damage, damageCap) * DAMAGE_SCALE;
    if (this.isPlayerTeamActor(source)) remaining *= source.attackMultiplier || 1;
    if (!this.isPlayerTeamActor(source) && source.difficulty) remaining *= source.difficulty.damage;
    if (source.specialBuff?.timer > 0) remaining *= source.specialBuff.ability.damageMultiplier || 1;
    const damageClass = ability.officialDamageClass || "physical";
    if (source.battleBuff) {
      remaining *= damageClass === "physical" ? source.battleBuff.attack : source.battleBuff.specialAttack;
    }
    if (target.battleBuff) remaining *= target.battleBuff.defense;
    if (target.screenGuard?.type === damageClass) remaining *= 1 - target.screenGuard.reduction;
    if (target.statusEffects?.weakened?.timer > 0) remaining *= target.statusEffects.weakened.damageTaken || 1.25;
    const attackType = ability.officialType || ability.type;
    if (this.weather && attackType) remaining *= this.getWeatherDamageMultiplier(attackType);
    const criticalChance = ability.criticalChance || 0;
    const critical = criticalChance > 0 && Math.random() < criticalChance;
    if (critical) remaining *= 1.5;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
      if (!target.shield) target.shieldTime = 0;
    }
    target.hp = Math.max(0, target.hp - remaining);
    if (target.boss && target.secondPhase && !target.secondPhaseTriggered &&
        target.hp > 0 && target.hp <= target.maxHp * 0.5) {
      target.secondPhaseTriggered = true;
      target.hp = Math.min(target.maxHp, target.hp + target.maxHp * 0.2);
      target.attackMultiplier *= 1.2;
      target.speedMultiplier *= 1.12;
      target.teamState.pokemonStats.get(target.species).secondPhaseTriggered = true;
      this.onToast(`${target.bossName || target.data.name} desata su segunda fase`);
    }
    target.invulnerable = 0.04;
    target.hitFlash = 0.13;
    target.hurtTimer = 0.22;
    target.anim = target.hp <= 0 ? "faint" : "hurt";
    target.animTime = 0;
    this.checkIslandBossRage(target);
    const center = bodyCenter(target);
    const force = normalized(direction.x, direction.y);
    const knockbackScale = source.species === "meowth" ? 0.58 : 1;
    const appliedKnockback = ability.instructionEffects?.includes("knockback")
      ? ability.knockback || knockback
      : knockback;
    target.knockX += force.x * appliedKnockback * knockbackScale * 1.12;
    target.knockY += force.y * appliedKnockback * knockbackScale * 1.12;
    this.cameraShake = Math.min(18, this.cameraShake + (remaining >= CRITICAL_DAMAGE_THRESHOLD ? 10 : 7));
    this.screenFlash = Math.max(this.screenFlash, remaining >= CRITICAL_DAMAGE_THRESHOLD ? 0.22 : 0.14);
    target.slow = Math.max(target.slow, ability.slow || 0);
    target.stun = Math.max(target.stun, ability.stun || 0);
    if (ability.freeze) target.stun = Math.max(target.stun, ability.freeze);
    this.applyInstructionEffects(target, source, ability);
    if (ability.root) {
      const newlyRooted = target.root <= 0;
      target.root = Math.max(target.root, ability.root);
      if (newlyRooted) {
        target.vx *= 0.1;
        target.vy *= 0.1;
        target.dashTime = 0;
      }
      let bind = this.effects.find(effect => effect.kind === "rootBind" && effect.owner === target);
      if (!bind) {
        bind = { kind: "rootBind", owner: target, x: target.x, y: target.y, radius: 42, color: ability.color || source.data.color, life: target.root, maxLife: target.root };
        this.effects.push(bind);
      }
      bind.life = target.root;
      bind.maxLife = Math.max(bind.maxLife, target.root);
      if (newlyRooted) {
        this.texts.push({ x: center.x, y: center.y - 42, text: "¡ATRAPADO! 10%", color: bind.color, life: 0.7, maxLife: 0.7, critical: true });
      }
    }
    if (this.isPlayerTeamActor(source)) {
      this.damageDone += remaining;
      this.recordTeamDamage(source, remaining);
    }
    const color = ability.color || source.data.color;
    this.texts.push({ x: center.x, y: center.y - 24, text: `${Math.round(remaining)}`, color, life: 0.8, maxLife: 0.8 });
    if (critical || remaining >= CRITICAL_DAMAGE_THRESHOLD) {
      this.texts.push({ x: center.x, y: center.y - 48, text: "¡CRÍTICO!", color: "#fff2a1", life: 0.62, maxLife: 0.62, critical: true });
    }
    this.effects.push({
      kind: "impact", sprite: "impact", size: 128, spriteOpacity: 1,
      x: center.x, y: center.y, color, vfx: ability.vfx, vfxSize: 76,
      life: 0.32, maxLife: 0.32
    });
    for (let index = 0; index < 6; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 100 + Math.random() * 210;
      this.effects.push({
        kind: "spark", x: center.x, y: center.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 4, color, life: 0.28 + Math.random() * 0.18,
        maxLife: 0.46
      });
    }
    if (ability.heal) this.healActor(source, ability.heal);
    if (target.hp <= 0) this.handleDeath(target, source);
    return true;
  }

  getWeatherDamageMultiplier(type) {
    if (this.weather.kind === "sun") {
      if (type === "fire") return 1.5;
      if (type === "water") return 0.5;
    }
    if (this.weather.kind === "rain") {
      if (type === "water") return 1.5;
      if (type === "electric") return 1.2;
      if (type === "fire") return 0.5;
    }
    if (this.weather.kind === "sand" && ["rock", "ground", "steel"].includes(type)) return 1.3;
    return 1;
  }

  applyInstructionEffects(target, source, ability) {
    const effects = ability.statusEffects || ability.instructionEffects || [];
    if (effects.includes("poison") && ability.poisonDuration) {
      target.statusEffects.poison = {
        timer: ability.poisonDuration,
        damagePerSecond: ability.poisonDamage || 3,
        source
      };
    }
    if (effects.includes("burn") && ability.burnDuration) {
      target.statusEffects.burn = {
        timer: ability.burnDuration,
        damagePerSecond: (ability.burnDamage || 4) / Math.max(ability.burnTick || 0.5, 0.1),
        source
      };
    }
    if (effects.includes("weaken")) {
      target.statusEffects.weakened = { timer: 4, damageTaken: ability.weaken || 1.25, source };
    }
    if (effects.includes("slow")) target.slow = Math.max(target.slow, ability.slow || 1.8);
    if (effects.includes("stun")) target.stun = Math.max(target.stun, ability.stun || 0.65);
    if (effects.includes("freeze")) target.stun = Math.max(target.stun, ability.freeze || 1.3);
    if (effects.includes("root")) target.root = Math.max(target.root, ability.root || 1.2);
    if (effects.includes("heal") && ability.heal) {
      this.healActor(source, ability.heal);
    }
  }

  handleDeath(actor, source) {
    if (!actor?.alive) return;
    actor.alive = false;
    actor.dashCombo = null;
    actor.deathTimer = actor.dummy ? 1.3 : 1.1;
    actor.anim = "faint";
    actor.animTime = 0;
    const center = bodyCenter(actor);
    this.cameraShake = Math.min(20, this.cameraShake + 10);
    this.screenFlash = Math.max(this.screenFlash, 0.28);
    this.effects.push({ kind: "impact", sprite: "impact", size: 188, x: center.x, y: center.y, color: "#fff2a1", life: 0.48, maxLife: 0.48 });
    this.texts.push({ x: center.x, y: center.y - 52, text: "¡KO!", color: "#fff2a1", life: 0.9, maxLife: 0.9, critical: true });
    this.onSound("ko");
    if (source) source.kills += 1;
    if (this.isPlayerTeamActor(source) && !this.isPlayerTeamActor(actor) && !actor.dummy) {
      this.kills += 1;
      const stats = source.teamState?.pokemonStats.get(source.species);
      if (stats) stats.kos += 1;
    }
    if (actor.teamState) {
      const team = actor.teamState;
      team.defeated.add(actor.teamIndex);
      const remaining = this.getRemainingTeamMembers(team);
      if (team.isPlayer) {
        if (this.islandMode) {
          if (!remaining.length) {
            this.islandSpectating = false;
            this.islandSpectateTarget = null;
            this.finishTeamMatch(false, "Tu equipo ha caído en la Isla de Hoopa");
          } else {
            if (actor === this.player) {
              this.islandSpectating = true;
              this.islandSpectateTarget = this.islandCompanions.find(companion => companion.alive) || null;
              this.keys.clear();
              this.onToast("Has caído. Ahora solo puedes observar a tus compañeros.");
            } else if (this.islandSpectateTarget === actor) {
              this.islandSpectateTarget = this.islandCompanions.find(companion => companion.alive) || null;
            }
            this.onHud(this.getHudState());
          }
        } else if (this.roundMatch && this.towerFloor === 20) {
          this.finishRound(false);
        } else if (!remaining.length) {
          if (this.roundMatch) this.finishRound(false);
          else this.finishTeamMatch(false);
        } else {
          this.teamSelectionPending = true;
          this.pendingTeamState = team;
          this.keys.clear();
          this.onHud(this.getHudState());
        }
      } else if (team.remotePlayer && remaining.length) {
        this.teamSelectionPending = true;
        this.pendingTeamState = team;
        this.remoteKeys.clear();
        this.onHud(this.getHudState());
      } else if (!remaining.length) {
        if (this.opponentTeams.every(opponent => this.getRemainingTeamMembers(opponent).length === 0)) {
          if (this.roundMatch) this.finishRound(true);
          else this.finishTeamMatch(true);
        }
      } else {
        const nextMember = this.towerEncounter
          ? remaining.find(({ index }) => index > team.activeIndex) || remaining[0]
          : remaining[Math.floor(Math.random() * remaining.length)];
        this.activateTeamMember(team, nextMember.index);
      }
      return;
    }
    if (this.mode === "portGuard") {
      if (actor === this.player) this.finishPortGuard(false);
      else if (this.bots.every(bot => !bot.alive)) this.finishPortGuard(true);
      return;
    }
    if (this.islandMode && actor.islandBoss) {
      for (const summon of this.bots) {
        if (!summon.islandBossSummon || !summon.alive) continue;
        summon.alive = false;
        summon.deathTimer = 0;
        summon.islandBossHidden = true;
      }
    }
    if (this.islandMode && this.bots.every(bot => !bot.alive)) this.finishIslandWave();
    if (this.roundMatch) {
      if (actor === this.player) {
        this.finishRound(false);
      }
      return;
    }
  }

  getPlace(actor) {
    return this.rankCombatants().indexOf(actor) + 1;
  }

  rankCombatants() {
    return this.combatants.slice().sort((a, b) =>
      Number(b.alive) - Number(a.alive) ||
      b.kills - a.kills ||
      b.hp / b.maxHp - a.hp / a.maxHp
    );
  }

  updateDeaths(dt) {
    for (const actor of this.combatants) {
      if (actor.alive || actor.deathTimer > 0) continue;
      if (actor.dummy) {
        actor.alive = true;
        actor.hp = actor.maxHp;
        actor.x = actor.spawn.x;
        actor.y = actor.spawn.y;
        actor.anim = "idle";
        continue;
      }
      if (actor !== this.player && this.mode === "brawl") {
        actor.respawnPending = true;
      }
    }
  }

  checkBrawlEnd() {
    if (!this.roundMatch || this.roundPhase || this.finished) return;
    const living = this.combatants.filter(actor => actor.alive);
    if (living.length <= 1) {
      this.finishRound(living[0] === this.player, living[0]);
      return;
    }
    if (this.roundElapsed >= 180) {
      const winner = this.rankCombatants()[0];
      this.finishRound(winner === this.player, winner);
    }
  }

  updateProjectiles(dt) {
    for (const shot of this.projectiles) {
      shot.age += dt;
      if (shot.age < 0) continue;
      shot.hitTargets ||= new Set();
      if (!shot.owner.alive) {
        shot.dead = true;
        continue;
      }
      if (shot.orbit) {
        this.updateOrbitProjectile(shot, dt);
        if (this.roundPhase) break;
        continue;
      }
      if (shot.homingTarget?.alive && shot.homing > 0) {
        const targetCenter = bodyCenter(shot.homingTarget);
        const desired = normalized(targetCenter.x - shot.x, targetCenter.y - shot.y);
        const speed = Math.hypot(shot.vx, shot.vy);
        const currentAngle = Math.atan2(shot.vy, shot.vx);
        const targetAngle = Math.atan2(desired.y, desired.x);
        const difference = Math.atan2(Math.sin(targetAngle - currentAngle), Math.cos(targetAngle - currentAngle));
        const angle = currentAngle + clamp(difference, -shot.homing * dt, shot.homing * dt);
        shot.vx = Math.cos(angle) * speed;
        shot.vy = Math.sin(angle) * speed;
      }
      const speed = Math.hypot(shot.vx, shot.vy);
      shot.ttl -= dt;
      if (shot.returning) {
        const ownerCenter = bodyCenter(shot.owner);
        const toOwner = normalized(ownerCenter.x - shot.x, ownerCenter.y - shot.y);
        const travel = Math.min(speed * dt, distance(shot, ownerCenter));
        const end = { x: shot.x + toOwner.x * travel, y: shot.y + toOwner.y * travel };
        const steps = Math.max(1, Math.ceil(travel / 8));
        for (let step = 1; step <= steps; step += 1) {
          const progress = step / steps;
          const sample = {
            x: shot.x + (end.x - shot.x) * progress,
            y: shot.y + (end.y - shot.y) * progress
          };
          const target = this.enemiesOf(shot.owner).find(enemy =>
            !shot.hitTargets.has(enemy) && distance(sample, bodyCenter(enemy)) <= shot.radius + actorHitRadius(enemy)
          );
          if (!target) continue;
          shot.hitTargets.add(target);
          this.hit(target, shot.owner, shot.damage, toOwner, 175, shot);
          break;
        }
        shot.x = end.x;
        shot.y = end.y;
        if (distance(shot, ownerCenter) <= 8 || shot.ttl <= 0) shot.dead = true;
        if (this.roundPhase) break;
        continue;
      }
      const start = { x: shot.x, y: shot.y };
      const direction = normalized(shot.vx, shot.vy);
      const remainingRange = Math.max(0, shot.range - shot.travelled);
      const stepDistance = Math.min(speed * dt, remainingRange);
      const end = {
        x: shot.x + direction.x * stepDistance,
        y: shot.y + direction.y * stepDistance
      };
      const steps = Math.max(1, Math.ceil(distance(start, end) / 8));
      let collisionPoint = end;
      let blockedByWall = false;
      let projectileStopped = false;
      let bounced = false;
      const enemies = this.enemiesOf(shot.owner);
      for (let step = 1; step <= steps; step += 1) {
        const progress = step / steps;
        const sample = {
          x: start.x + (end.x - start.x) * progress,
          y: start.y + (end.y - start.y) * progress
        };
        if (this.collides(sample.x, sample.y, shot.collisionRadius || 6)) {
          collisionPoint = sample;
          blockedByWall = true;
          break;
        }
        const hitTarget = enemies.find(enemy =>
          !shot.hitTargets.has(enemy) && distance(sample, bodyCenter(enemy)) <= shot.radius + actorHitRadius(enemy)
        );
        if (!hitTarget) continue;
        collisionPoint = sample;
        shot.hitTargets.add(hitTarget);
        this.hit(hitTarget, shot.owner, shot.damage, direction, 175, shot);
        if (shot.projectileImage) {
          this.effects.push({
            kind: "projectileImage", projectileImage: shot.projectileImage,
            x: collisionPoint.x, y: collisionPoint.y, angle: Math.atan2(shot.vy, shot.vx) + Math.PI / 2,
            size: 82, life: 0.5, maxLife: 0.5
          });
        }
        if (this.roundPhase) break;
        if (shot.bounceRemaining > 0) {
          shot.bounceRemaining -= 1;
          const nextTarget = this.enemiesOf(shot.owner)
            .filter(enemy => !shot.hitTargets.has(enemy) && !this.blocked(hitTarget, enemy))
            .sort((a, b) => distance(hitTarget, a) - distance(hitTarget, b))[0];
          if (nextTarget) {
            const nextCenter = bodyCenter(nextTarget);
            const nextDirection = normalized(nextCenter.x - sample.x, nextCenter.y - sample.y);
            shot.vx = nextDirection.x * speed;
            shot.vy = nextDirection.y * speed;
            shot.homingTarget = nextTarget;
            shot.travelled = 0;
            shot.ttl = Math.max(shot.ttl, (shot.range || remainingRange) / speed + 0.3);
            bounced = true;
          } else {
            shot.dead = true;
          }
          projectileStopped = true;
          break;
        }
        if (shot.returnToOwner) {
          shot.returning = true;
          shot.ttl = Math.max(shot.ttl, (shot.range || remainingRange) / speed + 0.3);
          projectileStopped = true;
          break;
        }
        if (!shot.pierce) {
          shot.dead = true;
          projectileStopped = true;
          break;
        }
      }
      if (!blockedByWall && !projectileStopped) collisionPoint = end;
      shot.x = collisionPoint.x;
      shot.y = collisionPoint.y;
      shot.travelled += distance(start, collisionPoint);
      if (shot.trail) {
        shot.trail.push(start);
        if (shot.trail.length > 14) shot.trail.shift();
      }
      if (this.roundPhase) break;
      if (bounced) continue;
      if (shot.returning) continue;
      if (projectileStopped) continue;
      if (shot.ttl <= 0 || blockedByWall || shot.travelled >= shot.range) {
        if (shot.returnToOwner) {
          shot.returning = true;
          shot.ttl = Math.max(0.1, shot.range / speed + 0.3);
        } else {
          shot.dead = true;
          this.effects.push({
            kind: "impact", sprite: "impact", size: 104, x: shot.x, y: shot.y,
            color: shot.color, vfx: shot.vfx, vfxSize: 64, life: 0.18, maxLife: 0.18
          });
        }
      }
    }
    if (!this.roundPhase) this.projectiles = this.projectiles.filter(shot => !shot.dead);
  }

  updateOrbitProjectile(shot, dt) {
    shot.ttl -= dt;
    if (shot.ttl <= 0) {
      shot.dead = true;
      return;
    }
    const ownerCenter = bodyCenter(shot.owner);
    const angle = shot.age * 2.8 + Math.PI * 2 * shot.orbitIndex / Math.max(1, shot.orbitCount);
    shot.x = ownerCenter.x + Math.cos(angle) * shot.orbitRadius;
    shot.y = ownerCenter.y + Math.sin(angle) * shot.orbitRadius;
    shot.orbitHits ||= new Map();
    for (const enemy of this.enemiesOf(shot.owner)) {
      if ((shot.orbitHits.get(enemy) || 0) > shot.age ||
          distance(shot, bodyCenter(enemy)) > shot.radius + actorHitRadius(enemy)) continue;
      shot.orbitHits.set(enemy, shot.age + 0.55);
      this.hit(enemy, shot.owner, shot.damage, normalized(enemy.x - shot.owner.x, enemy.y - shot.owner.y), 110, shot);
    }
  }

  updateAreas(dt) {
    for (const effect of this.effects) {
      if (effect.kind !== "area" || !effect.owner) continue;
      if (effect.mine) {
        const triggeredBy = this.enemiesOf(effect.owner).find(enemy =>
          hitboxDistance(effect, enemy) <= effect.radius + actorHitRadius(enemy) && !this.blocked(effect, enemy)
        );
        if (!triggeredBy) continue;
        effect.mine = false;
        effect.life = Math.min(effect.life, 0.18);
        const damage = effect.damage;
        this.effects.push({
          kind: "specialBurst", x: effect.x, y: effect.y, radius: effect.radius,
          color: effect.color, vfx: effect.vfx, vfxSize: effect.vfxSize,
          life: 0.38, maxLife: 0.38
        });
        for (const enemy of this.enemiesOf(effect.owner)) {
          if (hitboxDistance(effect, enemy) > effect.radius + actorHitRadius(enemy) ||
              this.blocked(effect, enemy)) continue;
          const enemyCenter = bodyCenter(enemy);
          this.hit(enemy, effect.owner, damage, normalized(enemyCenter.x - effect.x, enemyCenter.y - effect.y), 220, effect);
        }
        continue;
      }
      if (effect.pull) {
        for (const enemy of this.enemiesOf(effect.owner)) {
          const d = hitboxDistance(effect, enemy);
          if (d >= effect.radius || d < 1 || this.blocked(effect, enemy)) continue;
          const enemyCenter = bodyCenter(enemy);
          const pull = normalized(effect.x - enemyCenter.x, effect.y - enemyCenter.y);
          this.applyMovement(enemy, pull.x * effect.pull * dt, pull.y * effect.pull * dt);
        }
      }
      effect.tickTimer -= dt;
      if (effect.tickTimer <= 0 && effect.tick > 0) {
        effect.tickTimer = effect.tick;
        for (const enemy of this.enemiesOf(effect.owner)) {
          if (hitboxDistance(effect, enemy) < effect.radius + actorHitRadius(enemy)) {
            const enemyCenter = bodyCenter(enemy);
            this.hit(enemy, effect.owner, effect.damage, normalized(enemyCenter.x - effect.x, enemyCenter.y - effect.y), 90, effect);
          }
        }
      }
    }
  }

  updateEffects(dt) {
    for (const effect of this.effects) {
      effect.life -= dt;
      if (effect.kind === "rootBind" && effect.owner?.alive) {
        const center = bodyCenter(effect.owner);
        effect.x = center.x;
        effect.y = center.y;
      }
      if (effect.kind === "specialAura" && effect.owner?.alive) {
        const center = bodyCenter(effect.owner);
        effect.x = center.x;
        effect.y = center.y;
      }
      if (effect.kind === "spark") {
        effect.x += effect.vx * dt;
        effect.y += effect.vy * dt;
        effect.vx *= Math.exp(-dt * 4);
        effect.vy = effect.vy * Math.exp(-dt * 4) + 60 * dt;
      }
    }
    for (const text of this.texts) {
      text.life -= dt;
      text.y -= 28 * dt;
    }
    this.effects = this.effects.filter(effect => effect.life > 0);
    this.texts = this.texts.filter(text => text.life > 0);
  }

  blocked(a, b) {
    const start = combatPoint(a);
    const end = combatPoint(b);
    const steps = Math.ceil(distance(start, end) / 18);
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      if (this.collides(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t, 3)) return true;
    }
    return false;
  }

  get camera() {
    const width = this.canvasWidth || 1280;
    const height = this.canvasHeight || 720;
    const focus = this.cameraPosition || { x: this.player?.x || this.world.width / 2, y: this.player?.y || this.world.height / 2 };
    const zoom = Math.max(width / WORLD.width, height / WORLD.height) * CAMERA_ZOOM_MULTIPLIER;
    const visibleWidth = width / zoom;
    const visibleHeight = height / zoom;
    return {
      x: clamp(focus.x - visibleWidth / 2, 0, Math.max(0, this.world.width - visibleWidth)),
      y: clamp(focus.y - visibleHeight / 2, 0, Math.max(0, this.world.height - visibleHeight)),
      zoom,
      offsetX: Math.max(0, (width - this.world.width * zoom) / 2),
      offsetY: Math.max(0, (height - this.world.height * zoom) / 2)
    };
  }

  updateCamera(dt) {
    if (!this.player || !this.cameraPosition) return;
    if (this.islandMode && this.islandSpectating && !this.islandSpectateTarget?.alive) {
      this.islandSpectateTarget = this.islandCompanions.find(actor => actor.alive) || null;
    }
    const focus = this.islandSpectating && this.islandSpectateTarget
      ? this.islandSpectateTarget
      : this.player;
    const follow = 1 - Math.exp(-dt * 16);
    this.cameraPosition.x += (focus.x - this.cameraPosition.x) * follow;
    this.cameraPosition.y += (focus.y - this.cameraPosition.y) * follow;
  }

  setViewport(width, height) {
    this.canvasWidth = width;
    this.canvasHeight = height;
  }

  getHudState() {
    const opponentTeamRemaining = this.opponentTeams.reduce(
      (total, team) => total + this.getRemainingTeamMembers(team).length, 0
    );
    const islandBoss = this.islandMode ? this.bots.find(actor => actor.islandBoss) : null;
    const towerBoss = this.towerEncounter
      ? this.bots.find(actor => actor.boss && actor.alive)
      : null;
    const activeTowerTeam = this.towerEncounter
      ? this.opponentTeams.find(team => team.activeIndex >= 0 && team.activeIndex < team.members.length)
      : null;
    const activeTowerOpponent = activeTowerTeam?.members[activeTowerTeam.activeIndex];
    return {
      hp: Math.max(0, this.player.hp), maxHp: this.player.maxHp, shield: this.player.shield,
      pokemon: this.player.data, species: this.player.species, cooldowns: [...this.player.cooldowns],
      playerBuffTimer: this.player.battleBuff?.timer || 0,
      basicCooldown: this.player.basicCooldown,
      dashCharges: this.player.dashCharges, dashRecharge: [...this.player.dashRecharge],
      time: this.roundMatch ? this.roundElapsed : this.elapsed,
      kills: this.kills, damage: Math.round(this.damageDone),
      enemies: this.bots.filter(bot => bot.alive).length,
      teamMode: this.teamMode,
      playerTeamRemaining: this.playerTeam ? this.getRemainingTeamMembers(this.playerTeam).length : 0,
      islandCompanionsRemaining: this.islandCompanions.filter(actor => actor.alive).length,
      islandSpectating: this.islandSpectating,
      boss: islandBoss ? {
        hp: Math.max(0, islandBoss.hp),
        maxHp: islandBoss.maxHp,
        enraged: Boolean(islandBoss.islandBossEnraged),
        name: islandBoss.islandBossEnraged ? "HOOPA DESATADO" : "HOOPA"
      } : null,
      towerBoss: towerBoss ? {
        hp: Math.max(0, towerBoss.hp),
        maxHp: towerBoss.maxHp,
        name: towerBoss.bossName || towerBoss.data.name,
        secondPhase: Boolean(towerBoss.secondPhaseTriggered)
      } : null,
      towerOpponent: activeTowerOpponent ? {
        species: activeTowerOpponent.species,
        name: activeTowerOpponent.data.name,
        index: activeTowerTeam.activeIndex,
        count: activeTowerTeam.members.length,
        boss: Boolean(activeTowerOpponent.boss)
      } : null,
      specialCinematic: Boolean(this.islandBossSpecialCinematic),
      bossVictoryCinematic: Boolean(this.islandBossVictoryCinematic),
      opponentTeamRemaining: this.islandMode
        ? this.bots.filter(bot => bot.alive).length
        : opponentTeamRemaining,
      teamSelectionPending: this.teamSelectionPending && Boolean(this.pendingTeamState?.isPlayer),
      teamSelectionOptions: this.teamSelectionPending && this.pendingTeamState?.isPlayer
        ? this.getRemainingTeamMembers(this.pendingTeamState).map(({ member }) => ({
          species: member.species,
          name: member.data.name,
          types: member.data.types || [member.data.type],
          hp: Math.round(member.data.hp * (member.statMultiplier || 1))
        }))
        : [],
      round: this.islandMode ? this.islandWave : this.roundMatch ? this.roundNumber : 0,
      roundsTotal: this.islandMode ? 5 : this.roundMatch ? this.roundMatchMaxRounds : 0,
      islandWave: this.islandMode ? this.islandWave : 0,
      playerRoundWins: this.roundWins.player,
      opponentRoundWins: this.roundWins.opponents,
      roundPhase: this.roundPhase,
      roundPhaseTimer: this.roundPhaseTimer,
      lastRoundWinner: this.lastRoundWinner,
      online: this.online,
      remoteChoicePending: this.teamSelectionPending && Boolean(this.pendingTeamState?.remotePlayer)
    };
  }
}

export { WORLD, OBSTACLES, obstaclesForArena, clamp, distance };
