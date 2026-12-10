import moveDocument from "./usum-moves.json?v=pages-release-1" with { type: "json" };
import learnsetDocument from "./usum-learnsets.json?v=pages-release-1" with { type: "json" };
import movePoolDocument from "./pokesurvivor-move-pools.json?v=pages-release-1" with { type: "json" };
import { POKEMON } from "../arena/data.js?v=hoopa-cinematic-6";
import importedMovePoolDocument from "./imported-move-pools.json?v=pages-release-1" with { type: "json" };

export const USUM_MOVE_SOURCE = moveDocument.source;
export const USUM_MOVES = moveDocument.moves;
export const USUM_LEARNSETS = learnsetDocument.species;
export const ROSTER_MOVE_CATALOG = [
  ...movePoolDocument.species,
  ...importedMovePoolDocument.species
];

const SLOT_KEYS = ["1", "2", "3", "Q"];
export const MOVE_TYPE_COLORS = {
  normal: "#d4c8a9",
  fire: "#f28a55",
  water: "#6dbbe6",
  electric: "#f6d84b",
  grass: "#83c66e",
  ice: "#a9dce6",
  fighting: "#d87a67",
  poison: "#b783ca",
  ground: "#c5a36d",
  flying: "#9cbce5",
  psychic: "#e4a0d4",
  bug: "#a4bf5b",
  rock: "#b39b74",
  ghost: "#9e87c6",
  dragon: "#7c83df",
  dark: "#827c80",
  steel: "#9bafbd",
  fairy: "#e6a3bd"
};
const TYPE_KEYS_BY_SPANISH_NAME = {
  Normal: "normal",
  Fuego: "fire",
  Agua: "water",
  Eléctrico: "electric",
  Planta: "grass",
  Hielo: "ice",
  Lucha: "fighting",
  Veneno: "poison",
  Tierra: "ground",
  Volador: "flying",
  Psíquico: "psychic",
  Bicho: "bug",
  Roca: "rock",
  Fantasma: "ghost",
  Dragón: "dragon",
  Siniestro: "dark",
  Acero: "steel",
  Hada: "fairy"
};
const TYPE_EFFECTS = {
  electric: "electric",
  grass: "vine",
  fire: "burn",
  water: "water",
  ghost: "shadow",
  normal: "star",
  psychic: "psychic",
  bug: "vine",
  flying: "star",
  poison: "shadow",
  ground: "impact",
  fighting: "impact",
  fairy: "psychic",
  ice: "water",
  rock: "impact",
  dragon: "star",
  dark: "shadow",
  steel: "impact"
};

function normalizeName(value) {
  return String(value).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

const OFFICIAL_MOVES_BY_NAME = new Map();
for (const move of Object.values(USUM_MOVES)) {
  for (const name of [move.nameEs, move.nameEs419]) {
    if (!name) continue;
    const normalized = normalizeName(name);
    if (!OFFICIAL_MOVES_BY_NAME.has(normalized)) OFFICIAL_MOVES_BY_NAME.set(normalized, move);
  }
}
const MOVE_POOLS_BY_DEX = new Map(movePoolDocument.species.map(species => [species.dex, species.moves]));
const MOVE_POOLS_BY_KEY = new Map(importedMovePoolDocument.species.map(species => [species.key, species.moves]));
const MOVE_CATEGORY_LABELS = {
  aura: "Aura", beam: "Rayo", blitz: "Embestida", boom: "Explosión", boomerang: "Bumerán",
  bounce: "Rebote", buff: "Mejora", chain: "Cadena", charge: "Carga", cone: "Cono",
  cross: "Cruzado", dash: "Ataque rápido", decoy: "Señuelo", guard: "Defensa",
  homing: "Teledirigido", leap: "Salto", melee: "Cuerpo a cuerpo", meteor: "Meteoro",
  mine: "Mina", nova: "Estallido", orbit: "Órbita", projectile: "Proyectil",
  punch: "Puñetazo", quake: "Terremoto", rest: "Descanso", scissor: "Corte",
  screen: "Pantalla", shove: "Empuje", spin: "Giro", storm: "Tormenta",
  stun: "Aturdimiento", trail: "Estela", tremor: "Temblor", turret: "Torreta",
  vortex: "Vórtice", wave: "Onda", weather: "Clima"
};
const CATEGORY_KINDS = {
  aura: "area", beam: "beam", blitz: "dash", boom: "area", boomerang: "projectile",
  bounce: "projectile", buff: "shield", chain: "beam", charge: "beam", cone: "beam",
  cross: "area", dash: "dash", decoy: "shield", guard: "shield", homing: "volley",
  leap: "slash", melee: "slash", meteor: "projectile", mine: "area", nova: "volley",
  orbit: "volley", projectile: "projectile", punch: "slash", quake: "wave",
  rest: "shield", scissor: "slash", screen: "shield", shove: "wave", spin: "slash",
  storm: "beam", stun: "target", trail: "area", tremor: "wave", turret: "projectile",
  vortex: "area", wave: "wave", weather: "shield"
};
const normalizeInstruction = value => String(value || "").normalize("NFD")
  .replace(/\p{Diacritic}/gu, "").toLowerCase();

function getInstructionEffects(instruction) {
  const text = normalizeInstruction(instruction);
  const effects = [];
  if (/venen/.test(text)) effects.push("poison");
  if (/quema|quemad/.test(text)) effects.push("burn");
  if (/frena|ralent/.test(text)) effects.push("slow");
  if (/aturd|paraliz/.test(text)) effects.push("stun");
  if (/congel/.test(text)) effects.push("freeze");
  if (/atrap|inmoviliz/.test(text)) effects.push("root");
  if (/cura|curas|regeneracion/.test(text)) effects.push("heal");
  if (/aparta|empuja|golpea .*fuera/.test(text)) effects.push("knockback");
  if (/arrastra/.test(text)) effects.push("pull");
  if (/debil/.test(text)) effects.push("weaken");
  if (/criticos muy a menudo/.test(text)) effects.push("highCriticalChance");
  return effects;
}

function getBuffStat(instruction) {
  const text = normalizeInstruction(instruction);
  if (text.includes("ataque especial")) return "specialAttack";
  if (text.includes("ataque")) return "attack";
  if (text.includes("velocidad")) return "speed";
  if (text.includes("defensa")) return "defense";
  if (text.includes("regeneracion")) return "regeneration";
  return null;
}
const COMBAT_KIND_LABELS = {
  projectile: "proyectil directo",
  volley: "volea",
  beam: "rayo",
  target: "ataque dirigido",
  area: "área",
  wave: "onda",
  slash: "golpe cuerpo a cuerpo",
  dash: "embestida",
  shield: "defensa"
};
function getSpeciesMovePool(pokemonKey) {
  const pokemon = POKEMON[pokemonKey];
  if (!pokemon) throw new Error(`Pokémon desconocido: ${pokemonKey}`);
  const moves = MOVE_POOLS_BY_KEY.get(pokemonKey) ||
    MOVE_POOLS_BY_DEX.get(pokemon.id) ||
    MOVE_POOLS_BY_DEX.get(pokemon.movePoolId);
  if (!moves) throw new Error(`No hay pool de movimientos para ${pokemon.name}.`);
  return moves;
}

function getPoolMoveId(pokemonKey, move) {
  return `pool:${pokemonKey}:${normalizeName(move.name)}`;
}

function getMoveByName(pokemonKey, name) {
  const normalized = normalizeName(name);
  return getSpeciesMovePool(pokemonKey).find(move =>
    move.category !== "buff" && normalizeName(move.name) === normalized
  ) || null;
}

function findOfficialMove(name) {
  return OFFICIAL_MOVES_BY_NAME.get(normalizeName(name)) || null;
}

function getCombatKind(move) {
  return CATEGORY_KINDS[move.category];
}

export function getLegacyMoveId(pokemonKey, index) {
  if (!POKEMON[pokemonKey]?.moves[index]) throw new Error(`Movimiento heredado desconocido: ${pokemonKey}/${index}.`);
  return `legacy:${pokemonKey}:${index}`;
}

export function getDefaultMoveIds(pokemonKey) {
  const moves = getSpeciesMovePool(pokemonKey).filter(move => move.category !== "buff");
  const initial = moves.find(move => move.initial) || moves[0];
  if (!initial) throw new Error(`No hay ataque inicial para ${POKEMON[pokemonKey].name}.`);
  const defaultIds = [getPoolMoveId(pokemonKey, initial)];
  if (pokemonKey === "pikachu") defaultIds.push(getLegacyMoveId("pikachu", 1));
  for (const move of moves) {
    const id = getPoolMoveId(pokemonKey, move);
    if (!defaultIds.includes(id)) defaultIds.push(id);
    if (defaultIds.length === SLOT_KEYS.length) break;
  }
  if (defaultIds.length !== SLOT_KEYS.length) {
    throw new Error(`El pool de ${POKEMON[pokemonKey].name} no tiene cuatro movimientos predeterminados.`);
  }
  return defaultIds;
}

export function getDefaultMoveIdsAtLevel(pokemonKey, level) {
  const unlocked = new Set(getMoveIdsUnlockedAtLevel(pokemonKey, level));
  return getDefaultMoveIds(pokemonKey).map(moveId => unlocked.has(moveId) ? moveId : null);
}

export function getMoveIdsUnlockedAtLevel(pokemonKey, level) {
  if (!Number.isInteger(level) || level < 1 || level > 15) {
    throw new Error("El nivel del Pokémon debe estar entre 1 y 15.");
  }
  const moves = getSpeciesMovePool(pokemonKey)
    .filter(move => move.unlockLevel <= level && move.category !== "buff")
    .map(move => getPoolMoveId(pokemonKey, move));
  if (pokemonKey === "pikachu") moves.push(getLegacyMoveId("pikachu", 1));
  return moves;
}

export function isValidMoveId(pokemonKey, moveId) {
  if (typeof moveId !== "string") return false;
  if (moveId === getLegacyMoveId("pikachu", 1)) return pokemonKey === "pikachu";
  return getSpeciesMovePool(pokemonKey).some(move =>
    move.category !== "buff" && getPoolMoveId(pokemonKey, move) === moveId
  );
}

export function migrateMoveId(pokemonKey, moveId) {
  if (isValidMoveId(pokemonKey, moveId)) return moveId;
  let oldName = null;
  if (/^\d+$/.test(String(moveId))) {
    const move = USUM_MOVES[String(moveId)];
    oldName = move?.nameEs || move?.nameEs419 || null;
  } else {
    const legacy = String(moveId).match(/^legacy:([^:]+):(\d+)$/);
    if (legacy && legacy[1] === pokemonKey) {
      oldName = POKEMON[pokemonKey]?.moves[Number(legacy[2])]?.name || null;
    }
  }
  const replacement = oldName && getMoveByName(pokemonKey, oldName);
  return replacement ? getPoolMoveId(pokemonKey, replacement) : null;
}

export function getMoveOptions(pokemonKey, record) {
  const pokemon = POKEMON[pokemonKey];
  const moves = getSpeciesMovePool(pokemonKey).filter(move => move.category !== "buff");
  const unlocked = new Set(record.unlockedMoveIds);
  const options = moves.map(move => {
    const officialMove = findOfficialMove(move.name);
    const kind = getCombatKind(move);
    if (!kind) throw new Error(`Categoría de movimiento desconocida: ${move.category}.`);
    const id = getPoolMoveId(pokemonKey, move);
    const typeKey = officialMove?.type || null;
    const visualType = typeKey || move.vfx?.palette;
    const categoryKey = kind === "projectile" || kind === "volley"
      ? "projectile"
      : kind === "slash" || kind === "dash"
        ? "melee"
        : kind === "shield"
          ? "support"
          : kind === "beam"
            ? "ranged"
            : "control";
    return {
      id,
      name: move.name,
      category: MOVE_CATEGORY_LABELS[move.category] || move.category,
      categoryKey,
      damageClass: kind === "shield" ? "status" : officialMove?.damageClass || null,
      type: officialMove?.typeEs || "Tipo no especificado",
      typeKey,
      power: kind === "shield" ? null : officialMove?.power ?? null,
      accuracy: officialMove?.accuracy ?? null,
      effect: {
        ailment: officialMove?.meta?.ailment,
        ailmentChance: officialMove?.meta?.ailmentChance,
        healing: officialMove?.meta?.healing,
        drain: officialMove?.meta?.drain,
        statChanges: officialMove?.statChanges
      },
      adaptationSummary: `${move.instruction} Categoría de origen: ${move.category}; en combate se adapta como ${COMBAT_KIND_LABELS[kind]}.${move.vfx
        ? ` Sprite de ataque ${move.vfxSource === "closest" ? "aproximado" : "de la lista"}: ${move.vfx.shape}/${move.vfx.palette}.`
        : " Usa el efecto visual estándar de su tipo."}`,
      instruction: move.instruction,
      unlockLevel: move.unlockLevel,
      unlocked: unlocked.has(id),
      official: Boolean(officialMove),
      color: MOVE_TYPE_COLORS[visualType] || pokemon.color,
      kind,
      vfx: move.vfx,
      vfxSource: move.vfxSource,
      behavior: move.category
    };
  });
  if (pokemonKey === "pikachu") {
    const move = POKEMON.pikachu.moves[1];
    options.push({
      id: getLegacyMoveId("pikachu", 1),
      name: move.name,
      category: "Especial PokéRevenge",
      categoryKey: "custom",
      damageClass: null,
      type: pokemon.type,
      typeKey: TYPE_KEYS_BY_SPANISH_NAME[pokemon.type] || null,
      power: null,
      accuracy: null,
      effect: { summary: move.specialDescription || "Movimiento propio de PokéRevenge." },
      unlockLevel: 1,
      unlocked: unlocked.has(getLegacyMoveId("pikachu", 1)),
      official: false,
      color: move.color,
      kind: move.kind
    });
  }
  return options.sort((a, b) =>
    Number(b.unlocked) - Number(a.unlocked) ||
    a.unlockLevel - b.unlockLevel ||
    a.name.localeCompare(b.name, "es")
  );
}

function getBasicAttackVfx(pokemonKey) {
  const type = POKEMON[pokemonKey]?.type;
  return { shape: "impact", palette: TYPE_KEYS_BY_SPANISH_NAME[type] || "normal" };
}

export function getAttackVfxVariants() {
  const variants = new Map();
  for (const species of ROSTER_MOVE_CATALOG) {
    for (const move of species.moves) {
      if (move.vfx) variants.set(`${move.vfx.shape}/${move.vfx.palette}`, move.vfx);
    }
  }
  for (const pokemonKey of Object.keys(POKEMON)) {
    const variant = getBasicAttackVfx(pokemonKey);
    variants.set(`${variant.shape}/${variant.palette}`, variant);
  }
  return [...variants.values()];
}

function getCombatDamage(move) {
  if (!move) return 18;
  if (move.damageClass === "status") return 0;
  if (move.power === 0) return 0;
  if (Number.isFinite(move.power) && move.power > 0) {
    return Math.min(42, Math.max(4, Math.round(move.power * 0.34)));
  }
  return move.meta?.category === "ohko" ? 28 : 18;
}

function adaptPoolMove(pokemonKey, move, slotIndex) {
  const officialMove = findOfficialMove(move.name);
  const kind = getCombatKind(move);
  const type = officialMove?.type || move.vfx?.palette || "normal";
  const color = MOVE_TYPE_COLORS[type] || POKEMON[pokemonKey].color;
  const instruction = normalizeInstruction(move.instruction);
  const instructionEffects = getInstructionEffects(move.instruction);
  const getEffect = effect => instructionEffects.includes(effect);
  const noDamage = instruction.startsWith("no hace dano");
  const statusDamage = getCombatDamage(officialMove);
  const common = {
    key: SLOT_KEYS[slotIndex],
    name: move.name,
    color,
    effect: TYPE_EFFECTS[type] || "star",
    officialMoveId: officialMove?.id,
    officialType: type,
    officialPower: officialMove?.power ?? null,
    officialAccuracy: officialMove?.accuracy ?? null,
    officialCategory: officialMove?.damageClass ?? null,
    damage: kind === "shield" || noDamage ? 0 : statusDamage,
    combatDamageSource: officialMove ? "USUM base power" : "PokéRevenge default for this move",
    vfx: move.vfx,
    vfxSource: move.vfxSource,
    behavior: move.category,
    instruction: move.instruction,
    instructionEffects,
    buffStat: move.category === "buff" ? getBuffStat(move.instruction) : null,
    officialDamageClass: officialMove?.damageClass || null,
    poisonDamage: getEffect("poison") ? 4 : 0,
    poisonDuration: getEffect("poison") ? 3 : 0,
    burnDamage: getEffect("burn") ? 5 : 0,
    burnDuration: getEffect("burn") ? 2.5 : 0,
    burnTick: getEffect("burn") ? 0.5 : 0,
    slow: getEffect("slow") ? 1.8 : 0,
    stun: getEffect("stun") ? 0.65 : 0,
    freeze: getEffect("freeze") ? 1.3 : 0,
    root: getEffect("root") ? 1.2 : 0,
    heal: getEffect("heal") ? 4 : 0,
    knockback: getEffect("knockback") ? 360 : 0,
    pull: getEffect("pull") ? 130 : 0,
    weaken: getEffect("weaken") ? 1.25 : 0,
    criticalChance: getEffect("highCriticalChance") ? 0.4 : 0
  };

  if (kind === "projectile" || kind === "volley") {
    return {
      ...common,
      kind,
      speed: 390,
      range: 430,
      radius: 14,
      pierce: /atraviesa|perfora/.test(normalizeInstruction(move.instruction)),
      bounceCount: move.category === "bounce" ? 3 : 0,
      returnToOwner: move.category === "boomerang",
      projectileCount: move.category === "cone" ? 7 : undefined,
      spread: move.category === "cone" ? 0.34 : undefined,
      orbitCount: move.category === "orbit" ? 4 : undefined,
      radial: move.category === "nova",
      ...(kind === "volley" ? {
        projectileCount: move.category === "orbit" ? 4 : move.category === "nova" ? 10 : 5,
        spread: 0.14,
        shotInterval: 0.055,
        homing: move.category === "homing" ? 3.2 : 0,
        radial: move.category === "nova",
        orbitCount: move.category === "orbit" ? 4 : 0
      } : {})
    };
  }

  if (kind === "shield") {
    return {
      ...common,
      kind,
      shield: 16,
      duration: 3.2,
      cooldown: 6.5,
      invulnerableDuration: move.category === "guard" ? 1.5 : 0,
      screenType: move.category === "screen"
        ? instruction.includes("especial") ? "special" : "physical"
        : null,
      buffDuration: move.category === "buff" ? 6 : 0,
      buffMultiplier: move.category === "buff" ? (move.name === "Danza Dragón" ? 1.45 : 1.3) : 1,
      weatherDuration: move.category === "weather" ? 8 : 0,
      sleepDuration: move.category === "rest" ? 1.8 : 0,
      healFraction: move.category === "rest"
        ? pokemonKey === "mewtwo" ? 0.2 : 0.18
        : 0,
      bypassHealingRateLimit: pokemonKey === "mewtwo" && move.category === "rest"
    };
  }

  if (kind === "dash") {
    return {
      ...common,
      kind,
      distance: 125,
      cooldown: 4.5,
      chainDashes: move.category === "blitz",
      dashes: move.category === "blitz" ? 4 : 1,
      dashInterval: 0.085,
      dashSpeed: 720,
      hitAlongPath: true,
      dashDamage: Math.max(12, getCombatDamage(officialMove)),
      dashHits: move.category === "blitz" ? 4 : 1
    };
  }

  if (kind === "slash") {
    return {
      ...common, kind,
      range: normalizeInstruction(move.instruction).includes("largo alcance") ? 190 : 104,
      angle: normalizeInstruction(move.instruction).includes("arco amplio") ? 1.85 : 1.2,
      slow: move.name === "Triturar" ? 4 : common.slow,
      weaken: move.name === "Triturar" ? 1.25 : common.weaken,
      tripleHit: move.category === "punch",
      spin: move.category === "spin",
      scissor: move.category === "scissor",
      leap: move.category === "leap"
    };
  }

  if (kind === "beam") {
    return {
      ...common, kind, range: 430, width: move.category === "charge" ? 82 : 36,
      castDelay: move.category === "charge" ? 0.72 : 0,
      cone: move.category === "cone",
      chain: move.category === "chain" ? 4 : 0,
      randomStrikes: move.category === "storm" ? 4 : 0
    };
  }

  if (kind === "target") {
    return { ...common, kind, range: 430, radius: 76, castDelay: 0.24, stun: 0.35, slow: 0.55 };
  }

  if (kind === "wave") {
    return { ...common, kind, radius: 150, duration: 0.42, slow: 0.5 };
  }

  return {
    ...common,
    kind: "area",
    radius: 118,
    duration: ["trail", "aura", "vortex"].includes(move.category) ? 2.4 : 0.42,
    slow: common.slow || 0.5,
    ticks: move.category === "spin" ? 4 : move.category === "aura" ? 5 : 1,
    mine: move.category === "mine",
    cross: move.category === "cross",
    radialRing: move.category === "tremor",
    lineWaves: move.category === "quake",
    selfCostFraction: move.category === "boom" ? 0.25 : 0
  };
}

export function createCombatPokemon(pokemonKey, record) {
  if (!POKEMON[pokemonKey] || !record) throw new Error(`No se puede preparar el combate de ${pokemonKey}.`);
  const unlocked = new Set(record.unlockedMoveIds);
  const moves = record.equippedMoveIds.map((moveId, slotIndex) => {
    if (moveId === null) {
      return {
        key: SLOT_KEYS[slotIndex],
        name: "Sin movimiento",
        color: "#68758a",
        kind: "empty",
        empty: true
      };
    }
    if (!unlocked.has(moveId) || !isValidMoveId(pokemonKey, moveId)) {
      throw new Error(`La build de ${pokemonKey} contiene un movimiento bloqueado o inválido.`);
    }
    if (moveId.startsWith("legacy:")) {
      return { ...POKEMON.pikachu.moves[1], key: SLOT_KEYS[slotIndex] };
    }
    const move = getSpeciesMovePool(pokemonKey).find(entry => getPoolMoveId(pokemonKey, entry) === moveId);
    if (!move) throw new Error(`No se encontró el movimiento ${moveId} de ${pokemonKey}.`);
    return adaptPoolMove(pokemonKey, move, slotIndex);
  });
  return { ...POKEMON[pokemonKey], moves, basicAttackVfx: getBasicAttackVfx(pokemonKey) };
}
