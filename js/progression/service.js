import { POKEMON } from "../arena/data.js?v=hoopa-cinematic-3";
import { CHESTS, RARITIES, getPokemonKeysByRarity, getPokemonRarity, rollChestRarity } from "./catalog.js?v=hoopa-cinematic-3";
import { isTowerTestMode, loadProgressionSnapshot, saveProgressionSnapshot } from "./persistence.js";
import {
  getDefaultMoveIds, getMoveIdsUnlockedAtLevel, isValidMoveId, migrateMoveId
} from "./moves.js?v=hoopa-cinematic-3";
import {
  INITIAL_ELO, MAX_ELO, MIN_ELO, RANKS, calculateEloChange,
  getRankForElo, getRankProgress, getRankedBotTuning, getRankedOpponentElo
} from "./ranks.js";

const PROFILE_VERSION = 11;
const MAX_HISTORY = 200;
const MAX_WALLET = 999999999;
const MAX_POKEMON_LEVEL = 15;
const USERNAME_CHANGE_COST = 500;
const BEGINNER_WIN_ELO = 40;
const STARTER_POKEMON_KEYS = Object.freeze(["bulbasaur", "pikachu", "charmander"]);
export const STARTER_CHOICE_KEYS = Object.freeze([
  "bulbasaur", "ivysaur", "venusaur", "charmander", "charmeleon",
  "charizard", "squirtle", "wartortle", "blastoise", "caterpie",
  "metapod", "butterfree", "weedle", "kakuna", "beedrill",
  "pidgey", "pidgeotto", "pidgeot", "rattata", "pikachu"
]);
export const MEWTWO_CREATOR_CODE = "mewtwo6767";
export const REVERENCE_CREATOR_CODE = "reverence";
export const UNLIMITED_CHESTS_CREATOR_CODE = "hhhhhh";
export const RANGE67_CREATOR_CODE = "rango67";
export const HOOPA_UNLIMITED_ATTEMPTS_CREATOR_CODE = "hoopa111";
export const ETERNATUS_LUNALA_CREATOR_CODE = "eternatus89";
export const CERULEDGE_TOWER_CREATOR_CODE = "ceruledge";
export const CERULEDGE_RESET_CREATOR_CODE = "ceruledgereset";
export const CERULEDGE_LEVEL_19_CREATOR_CODE = "ceruledge2";
export const CREATOR_CODES = Object.freeze([
  MEWTWO_CREATOR_CODE,
  REVERENCE_CREATOR_CODE,
  UNLIMITED_CHESTS_CREATOR_CODE,
  RANGE67_CREATOR_CODE,
  HOOPA_UNLIMITED_ATTEMPTS_CREATOR_CODE,
  ETERNATUS_LUNALA_CREATOR_CODE,
  CERULEDGE_TOWER_CREATOR_CODE,
  CERULEDGE_RESET_CREATOR_CODE,
  CERULEDGE_LEVEL_19_CREATOR_CODE
]);
const REVERENCE_FREE_CHEST_OPENINGS = 10;
const HOOPA_ISLAND_DAILY_ATTEMPTS = 3;
const HOOPA_ISLAND_REWARD = 1000;
const HOOPA_ISLAND_FINAL_REWARD = 5000;
const HOOPA_ISLAND_FINAL_ELO_REWARD = 400;
const HOOPA_ISLAND_BOSS_DEFEATS_REQUIRED = 3;

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function makeId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") return globalThis.crypto.randomUUID();
  return `pr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function clone(value) {
  return structuredClone(value);
}

function createPokemonRecord(key, now = new Date().toISOString(), level = 1) {
  return {
    rarity: getPokemonRarity(key),
    potential: 0.2,
    upgrades: 0,
    level,
    unlockedMoveIds: getMoveIdsUnlockedAtLevel(key, level),
    equippedMoveIds: getDefaultMoveIds(key),
    unlockedAt: now,
    stats: { matches: 0, wins: 0, losses: 0, damage: 0, kos: 0 }
  };
}

function createDefaultProfile(username = "") {
  const now = new Date().toISOString();
  return {
    version: PROFILE_VERSION,
    id: makeId(),
    username,
    usernameChangeCount: 0,
    starterSelectionCompleted: false,
    onboardingCompleted: false,
    redeemedCreatorCodes: [],
    freeChestOpenings: 0,
    unlimitedChestOpenings: false,
    avatar: "bulbasaur",
    trainerSkin: null,
    createdAt: now,
    level: 1,
    experience: 0,
    wallet: {
      balance: 250,
      transactions: []
    },
    ranked: {
      elo: INITIAL_ELO,
      peakElo: INITIAL_ELO,
      highestRankId: getRankForElo(INITIAL_ELO).id,
      games: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      currentStreak: 0,
      bestStreak: 0,
      processedMatchIds: [],
      claimedRankRewards: [],
      history: []
    },
    unranked: {
      games: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      processedMatchIds: []
    },
    collection: {
      unlocked: Object.fromEntries(STARTER_POKEMON_KEYS.map(key => [key, createPokemonRecord(key, now)])),
      selected: "bulbasaur",
      favorites: ["bulbasaur"],
      upgradeHistory: [],
      levelUpgradeHistory: []
    },
    chests: { opened: 0, history: [] },
    hoopaIsland: {
      dailyDate: getLocalDateKey(),
      attemptsToday: 0,
      totalEntries: 0,
      bossDefeats: 0,
      unlimitedAttempts: false,
      activeRunId: null
    },
    tower: {
      unlocked: false,
      hoopaDefeated: false,
      investigated: false,
      gengarDefeated: false,
      currentFloor: 1,
      highestFloor: 0,
      defeatedGuardians: [],
      claimedMysteryFloors: [],
      completed: false,
      team: [],
      nextObjective: "Derrota a Hoopa Desatado para abrir la compuerta de la sala de cofres."
    },
    story: { boatGuardDefeated: false }
  };
}

function prepareCeruledgeTowerProfile(profile) {
  const team = [...STARTER_POKEMON_KEYS];
  for (const pokemonKey of team) {
    if (!profile.collection.unlocked[pokemonKey]) {
      profile.collection.unlocked[pokemonKey] = createPokemonRecord(pokemonKey);
    }
  }
  profile.hoopaIsland.bossDefeats = HOOPA_ISLAND_BOSS_DEFEATS_REQUIRED;
  profile.story.boatGuardDefeated = true;
  profile.tower.unlocked = true;
  profile.tower.hoopaDefeated = true;
  profile.tower.investigated = true;
  profile.tower.gengarDefeated = true;
  profile.tower.currentFloor = 19;
  profile.tower.floorCleared = true;
  profile.tower.highestFloor = 19;
  profile.tower.previousFloorPokemon = [];
  profile.tower.defeatedGuardians = [5, 10, 15];
  profile.tower.completed = false;
  profile.tower.team = team;
  profile.tower.nextObjective = "Sube las escaleras de la planta 19 y enfréntate a Ceruledge.";
}

function mergeProfile(stored) {
  if (!stored || typeof stored !== "object" || typeof stored.id !== "string") {
    throw new Error("El perfil guardado no es válido y no se sobrescribió.");
  }
  const storedVersion = stored.version === undefined ? 0 : stored.version;
  if (!Number.isInteger(storedVersion) || storedVersion < 0 || storedVersion > PROFILE_VERSION) {
    throw new Error(`La versión ${storedVersion} del perfil no es compatible; no se sobrescribió el guardado.`);
  }
  const profile = createDefaultProfile();
  profile.id = stored.id;
  profile.username = typeof stored.username === "string" ? stored.username : "";
  profile.usernameChangeCount = Number.isSafeInteger(stored.usernameChangeCount) && stored.usernameChangeCount >= 0
    ? stored.usernameChangeCount
    : 0;
  profile.starterSelectionCompleted = stored.starterSelectionCompleted === true;
  profile.onboardingCompleted = stored.onboardingCompleted === true;
  profile.redeemedCreatorCodes = Array.isArray(stored.redeemedCreatorCodes)
    ? [...new Set(stored.redeemedCreatorCodes
      .filter(code => typeof code === "string")
      .map(code => code.trim().toLowerCase())
      .filter(Boolean))]
    : [];
  profile.freeChestOpenings = Number.isSafeInteger(stored.freeChestOpenings) && stored.freeChestOpenings >= 0
    ? Math.min(100, stored.freeChestOpenings)
    : 0;
  profile.unlimitedChestOpenings = stored.unlimitedChestOpenings === true;
  profile.avatar = POKEMON[stored.avatar] ? stored.avatar : "bulbasaur";
  profile.trainerSkin = stored.trainerSkin && typeof stored.trainerSkin === "object"
    ? clone(stored.trainerSkin)
    : null;
  profile.createdAt = typeof stored.createdAt === "string" ? stored.createdAt : profile.createdAt;
  profile.level = Number.isInteger(stored.level) && stored.level > 0 ? stored.level : 1;
  profile.experience = Number.isFinite(stored.experience) && stored.experience >= 0 ? stored.experience : 0;
  const storedIsland = stored.hoopaIsland && typeof stored.hoopaIsland === "object"
    ? stored.hoopaIsland
    : {};
  const hasStoredBossDefeats = Number.isSafeInteger(storedIsland.bossDefeats);
  const today = getLocalDateKey();
  const sameIslandDay = storedIsland.dailyDate === today;
  profile.hoopaIsland = {
    dailyDate: today,
    attemptsToday: sameIslandDay && Number.isInteger(storedIsland.attemptsToday)
      ? Math.max(0, Math.min(HOOPA_ISLAND_DAILY_ATTEMPTS, storedIsland.attemptsToday))
      : 0,
    totalEntries: Number.isSafeInteger(storedIsland.totalEntries) && storedIsland.totalEntries >= 0
      ? storedIsland.totalEntries
      : 0,
    bossDefeats: Number.isSafeInteger(storedIsland.bossDefeats)
      ? Math.max(0, Math.min(HOOPA_ISLAND_BOSS_DEFEATS_REQUIRED, storedIsland.bossDefeats))
      : 0,
    unlimitedAttempts: storedIsland.unlimitedAttempts === true,
    activeRunId: typeof storedIsland.activeRunId === "string" ? storedIsland.activeRunId : null
  };
  profile.story = {
    boatGuardDefeated: stored.story?.boatGuardDefeated === true
  };

  if (stored.wallet && Number.isInteger(stored.wallet.balance) && stored.wallet.balance >= 0) {
    profile.wallet.balance = Math.min(MAX_WALLET, stored.wallet.balance);
    profile.wallet.transactions = Array.isArray(stored.wallet.transactions)
      ? stored.wallet.transactions.filter(item => item && typeof item.id === "string").slice(-MAX_HISTORY)
      : [];
  }
  if (!hasStoredBossDefeats) {
    profile.hoopaIsland.bossDefeats = Math.min(
      HOOPA_ISLAND_BOSS_DEFEATS_REQUIRED,
      profile.wallet.transactions.filter(item => item.type === "hoopa-island-reward").length
    );
  }
  const savedTower = stored.tower && typeof stored.tower === "object" ? stored.tower : {};
  const hoopaDefeated = profile.hoopaIsland.bossDefeats >= HOOPA_ISLAND_BOSS_DEFEATS_REQUIRED ||
    savedTower.hoopaDefeated === true;
  profile.tower = {
    unlocked: savedTower.unlocked === true && hoopaDefeated,
    hoopaDefeated,
    investigated: savedTower.investigated === true,
    gengarDefeated: savedTower.gengarDefeated === true,
    currentFloor: Number.isInteger(savedTower.currentFloor)
      ? Math.max(1, Math.min(20, savedTower.currentFloor))
      : 1,
    floorCleared: savedTower.floorCleared === true,
    highestFloor: Number.isInteger(savedTower.highestFloor)
      ? Math.max(0, Math.min(20, savedTower.highestFloor))
      : 0,
    previousFloorPokemon: Array.isArray(savedTower.previousFloorPokemon)
      ? [...new Set(savedTower.previousFloorPokemon.filter(key => POKEMON[key]))].slice(0, 3)
      : [],
    defeatedGuardians: Array.isArray(savedTower.defeatedGuardians)
      ? [...new Set(savedTower.defeatedGuardians.filter(floor => [5, 10, 15].includes(floor)))]
      : [],
    claimedMysteryFloors: Array.isArray(savedTower.claimedMysteryFloors)
      ? [...new Set(savedTower.claimedMysteryFloors.filter(floor =>
        Number.isInteger(floor) && floor >= 1 && floor <= 20))]
      : [],
    completed: savedTower.completed === true,
    team: Array.isArray(savedTower.team)
      ? [...new Set(savedTower.team.filter(key => POKEMON[key]))].slice(0, 3)
      : [],
    nextObjective: typeof savedTower.nextObjective === "string"
      ? savedTower.nextObjective.slice(0, 160)
      : hoopaDefeated
        ? "Investiga el resplandor que sale de la compuerta de la sala de cofres."
        : "Derrota a Hoopa Desatado para abrir la compuerta de la sala de cofres."
  };

  if (stored.ranked && Number.isInteger(stored.ranked.elo)) {
    const elo = Math.max(MIN_ELO, Math.min(MAX_ELO, stored.ranked.elo));
    profile.ranked = {
      ...profile.ranked,
      ...stored.ranked,
      elo,
      peakElo: Math.max(elo, Number.isInteger(stored.ranked.peakElo) ? stored.ranked.peakElo : elo),
      highestRankId: RANKS.some(rank => rank.id === stored.ranked.highestRankId)
        ? stored.ranked.highestRankId
        : getRankForElo(elo).id,
      processedMatchIds: Array.isArray(stored.ranked.processedMatchIds) ? stored.ranked.processedMatchIds.slice(-5000) : [],
      claimedRankRewards: Array.isArray(stored.ranked.claimedRankRewards) ? stored.ranked.claimedRankRewards : [],
      history: Array.isArray(stored.ranked.history) ? stored.ranked.history.slice(0, MAX_HISTORY) : []
    };
  }

  if (stored.unranked && typeof stored.unranked === "object") {
    profile.unranked = {
      games: Number.isInteger(stored.unranked.games) && stored.unranked.games >= 0 ? stored.unranked.games : 0,
      wins: Number.isInteger(stored.unranked.wins) && stored.unranked.wins >= 0 ? stored.unranked.wins : 0,
      losses: Number.isInteger(stored.unranked.losses) && stored.unranked.losses >= 0 ? stored.unranked.losses : 0,
      draws: Number.isInteger(stored.unranked.draws) && stored.unranked.draws >= 0 ? stored.unranked.draws : 0,
      processedMatchIds: Array.isArray(stored.unranked.processedMatchIds)
        ? stored.unranked.processedMatchIds.filter(id => typeof id === "string").slice(-5000)
        : []
    };
  }

  if (stored.collection && stored.collection.unlocked && typeof stored.collection.unlocked === "object") {
    const unlocked = {};
    for (const [key, record] of Object.entries(stored.collection.unlocked)) {
      if (!POKEMON[key] || POKEMON[key].islandOnly || !record || typeof record !== "object") continue;
      const upgrades = Number.isInteger(record.upgrades) && record.upgrades >= 0 ? record.upgrades : 0;
      const level = Number.isInteger(record.level)
        ? Math.max(1, Math.min(MAX_POKEMON_LEVEL, record.level))
        : Math.max(1, Math.min(MAX_POKEMON_LEVEL, 1 + upgrades));
      const defaults = createPokemonRecord(
        key,
        typeof record.unlockedAt === "string" ? record.unlockedAt : profile.createdAt,
        level
      );
      const validIds = new Set(getMoveIdsUnlockedAtLevel(key, level));
      const storedUnlockedIds = Array.isArray(record.unlockedMoveIds)
        ? record.unlockedMoveIds
          .map(id => migrateMoveId(key, id))
          .filter(id => id && validIds.has(id))
        : [];
      const unlockedMoveIds = [...new Set([...defaults.unlockedMoveIds, ...storedUnlockedIds])];
      const storedBuild = Array.isArray(record.equippedMoveIds) &&
        record.equippedMoveIds.length === 4 &&
        record.equippedMoveIds.every(id => id === null || typeof id === "string");
      const equippedMoveIds = storedBuild ? Array(4).fill(null) : defaults.equippedMoveIds;
      const usedBuildIds = new Set();
      if (storedBuild) {
        record.equippedMoveIds.forEach((id, index) => {
          if (id === null) return;
          const migratedId = migrateMoveId(key, id);
          if (migratedId && unlockedMoveIds.includes(migratedId) && !usedBuildIds.has(migratedId)) {
            equippedMoveIds[index] = migratedId;
            usedBuildIds.add(migratedId);
          }
        });
        record.equippedMoveIds.forEach((id, index) => {
          if (id === null || equippedMoveIds[index] !== null) return;
          const replacement = defaults.equippedMoveIds.find(moveId =>
            unlockedMoveIds.includes(moveId) && !usedBuildIds.has(moveId)
          );
          if (replacement) {
            equippedMoveIds[index] = replacement;
            usedBuildIds.add(replacement);
          }
        });
      }
      unlocked[key] = {
        ...defaults,
        ...record,
        rarity: getPokemonRarity(key),
        potential: Number.isFinite(record.potential) ? Math.max(0.2, Math.min(1, record.potential)) : 0.2,
        upgrades,
        level,
        unlockedMoveIds,
        equippedMoveIds,
        stats: {
          matches: Number.isInteger(record.stats && record.stats.matches) ? record.stats.matches : 0,
          wins: Number.isInteger(record.stats && record.stats.wins) ? record.stats.wins : 0,
          losses: Number.isInteger(record.stats && record.stats.losses) ? record.stats.losses : 0,
          damage: Number.isFinite(record.stats && record.stats.damage) ? record.stats.damage : 0,
          kos: Number.isInteger(record.stats && record.stats.kos) ? record.stats.kos : 0
        }
      };
    }
    if (!profile.starterSelectionCompleted) {
      for (const key of STARTER_POKEMON_KEYS) {
        if (!unlocked[key]) unlocked[key] = createPokemonRecord(key, profile.createdAt);
      }
    }
    profile.collection = {
      unlocked,
      selected: unlocked[stored.collection.selected] ? stored.collection.selected : "bulbasaur",
      favorites: Array.isArray(stored.collection.favorites)
        ? [...new Set(stored.collection.favorites.filter(key => unlocked[key]))]
        : ["bulbasaur"],
      upgradeHistory: Array.isArray(stored.collection.upgradeHistory)
        ? stored.collection.upgradeHistory.filter(item => item && typeof item.operationId === "string").slice(-5000)
        : [],
      levelUpgradeHistory: Array.isArray(stored.collection.levelUpgradeHistory)
        ? stored.collection.levelUpgradeHistory.filter(item => item && typeof item.operationId === "string").slice(-5000)
        : []
    };
    if (!profile.collection.favorites.length) profile.collection.favorites.push(profile.collection.selected);
  }

  if (stored.chests && typeof stored.chests === "object") {
    profile.chests = {
      opened: Number.isInteger(stored.chests.opened) && stored.chests.opened >= 0 ? stored.chests.opened : 0,
      history: Array.isArray(stored.chests.history) ? stored.chests.history.slice(0, MAX_HISTORY) : []
    };
  }
  profile.version = PROFILE_VERSION;
  return profile;
}

function potentialMultiplier(potential) {
  const bounded = Math.max(0.2, Math.min(1, potential));
  return 0.9 + ((bounded - 0.2) / 0.8) * 0.1;
}

export function getPokemonEffectiveStats(pokemonKey, potential = 0.2) {
  const pokemon = POKEMON[pokemonKey];
  if (!pokemon) throw new Error(`Pokémon desconocido: ${pokemonKey}`);
  const multiplier = potentialMultiplier(potential);
  return {
    hp: Math.round(pokemon.hp * multiplier),
    speed: Math.round(pokemon.speed * multiplier * 100) / 100,
    attack: Math.round(pokemon.attack * multiplier * 100) / 100,
    multiplier
  };
}

function nextExperienceThreshold(level) {
  return 120 + level * 80;
}

function normalizeUsername(value) {
  const username = String(value).trim().replace(/\s+/g, " ");
  if (!/^[\p{L}\p{N}_ -]{3,15}$/u.test(username)) {
    throw new Error("El nombre debe tener entre 3 y 15 letras, números, espacios, guiones o guiones bajos, sin símbolos especiales.");
  }
  return username;
}

export class ProgressionService {
  static async create({ random = Math.random, towerTestMode = false, towerTestCeruledge = false } = {}) {
    const snapshot = towerTestMode ? null : await loadProgressionSnapshot();
    const profile = snapshot ? mergeProfile(snapshot.profile) : createDefaultProfile(towerTestMode ? "TorrePrueba" : "");
    if (towerTestMode) {
      profile.starterSelectionCompleted = true;
      profile.onboardingCompleted = true;
      profile.hoopaIsland.bossDefeats = HOOPA_ISLAND_BOSS_DEFEATS_REQUIRED;
      profile.tower.hoopaDefeated = true;
      profile.tower.nextObjective = "Derrota a los Pokémon espectrales que han invadido el salón de cofres.";
      if (towerTestCeruledge) {
        profile.tower.unlocked = true;
        profile.tower.investigated = true;
        profile.tower.gengarDefeated = true;
        profile.tower.currentFloor = 20;
        profile.tower.highestFloor = 19;
        profile.tower.defeatedGuardians = [5, 10, 15];
        profile.tower.team = ["bulbasaur", "pikachu", "charmander"];
        profile.tower.nextObjective = "Derrota a Ceruledge en la planta 20 de la Torre.";
      }
    }
    const service = new ProgressionService(profile, {
      random,
      needsProfileSetup: !towerTestMode && (!snapshot || !profile.username)
    });
    if (snapshot && (snapshot.schemaVersion !== 3 || snapshot.profile.version !== PROFILE_VERSION)) {
      await service.persist();
    }
    return service;
  }

  constructor(profile, { random = Math.random, needsProfileSetup = !profile.username } = {}) {
    this.profile = profile;
    this.random = random;
    this.needsProfileSetup = needsProfileSetup;
    this.commitQueue = Promise.resolve();
  }

  get canChooseStarter() {
    const { profile } = this;
    return this.needsProfileSetup &&
      profile.ranked.games === 0 &&
      profile.unranked.games === 0 &&
      profile.chests.opened === 0 &&
      STARTER_POKEMON_KEYS.every(key => Boolean(profile.collection.unlocked[key])) &&
      Object.keys(profile.collection.unlocked).length === STARTER_POKEMON_KEYS.length &&
      profile.collection.selected === "bulbasaur" &&
      profile.avatar === "bulbasaur" &&
      profile.wallet.transactions.length === 0 &&
      profile.collection.upgradeHistory.length === 0 &&
      profile.collection.levelUpgradeHistory.length === 0;
  }

  async persist() {
    const snapshot = { schemaVersion: 3, profile: this.profile };
    await saveProgressionSnapshot(snapshot);
    if (!isTowerTestMode()) globalThis.pokerevengeAccountSync?.syncProfile(snapshot);
  }

  async replaceFromAccount(snapshot, username) {
    const profile = snapshot ? mergeProfile(snapshot.profile) : (
      this.profile.username ? clone(this.profile) : createDefaultProfile()
    );
    if (snapshot || profile.username) profile.username = username;
    if (snapshot && globalThis.localStorage) {
      localStorage.setItem("pokerevenge.progression.account-backup.v1", JSON.stringify({
        backedUpAt: new Date().toISOString(),
        snapshot: { schemaVersion: 3, profile: clone(this.profile) }
      }));
    }
    await saveProgressionSnapshot({ schemaVersion: 3, profile });
    this.profile = profile;
    this.needsProfileSetup = !profile.username;
    return profile;
  }

  async commit(mutator) {
    const nextCommit = this.commitQueue.then(async () => {
      const previous = clone(this.profile);
      try {
        const result = mutator();
        await this.persist();
        return result;
      } catch (error) {
        this.profile = previous;
        throw error;
      }
    });
    this.commitQueue = nextCommit.catch(() => {});
    return nextCommit;
  }

  get rankProgress() {
    return getRankProgress(this.profile.ranked.elo);
  }

  get rankedBotTuning() {
    return getRankedBotTuning(this.profile.ranked.elo);
  }

  async setUsername(value) {
    if (globalThis.pokerevengeAccountSync?.isAuthenticated) {
      throw new Error("El nombre de entrenador está vinculado al nombre de tu cuenta.");
    }
    const username = normalizeUsername(value);
    const savedUsername = await this.commit(() => {
      if (username === this.profile.username) return username;
      if (this.profile.username && this.profile.usernameChangeCount >= 1) {
        this.transact(
          `profile:rename:${this.profile.id}:${makeId()}`,
          -USERNAME_CHANGE_COST,
          "Cambio de nombre del entrenador",
          "username-change"
        );
      }
      if (this.profile.username) {
        this.profile.usernameChangeCount = Math.min(Number.MAX_SAFE_INTEGER, this.profile.usernameChangeCount + 1);
      }
      this.profile.username = username;
      return username;
    });
    this.needsProfileSetup = false;
    return savedUsername;
  }

  async createProfile(value, starterPokemonKeys = [], trainerSkin = null) {
    const username = normalizeUsername(value);
    if (globalThis.pokerevengeAccountSync?.isAuthenticated &&
        username.toLocaleLowerCase("en-US") !== globalThis.pokerevengeAccountSync.username.toLocaleLowerCase("en-US")) {
      throw new Error("El nombre de entrenador debe coincidir con el nombre de tu cuenta.");
    }
    const selectingStarters = this.canChooseStarter;
    if (selectingStarters && (
      !Array.isArray(starterPokemonKeys) ||
      starterPokemonKeys.length !== 3 ||
      new Set(starterPokemonKeys).size !== 3 ||
      starterPokemonKeys.some(key => !STARTER_CHOICE_KEYS.includes(key))
    )) {
      throw new Error("Elige tres Pokémon distintos entre las 20 opciones iniciales.");
    }
    if (!this.needsProfileSetup) throw new Error("Este perfil ya está configurado.");
    const savedUsername = await this.commit(() => {
      if (!this.needsProfileSetup || this.profile.username) {
        throw new Error("Este perfil ya está configurado.");
      }
      if (this.canChooseStarter) {
        const now = new Date().toISOString();
        const unlocked = Object.fromEntries(starterPokemonKeys.map(key => [key, createPokemonRecord(key, now)]));
        const [firstPokemon] = starterPokemonKeys;
        this.profile.collection.unlocked = unlocked;
        this.profile.collection.selected = firstPokemon;
        this.profile.collection.favorites = [firstPokemon];
        this.profile.avatar = firstPokemon;
        this.profile.starterSelectionCompleted = true;
      }
      if (trainerSkin && typeof trainerSkin === "object") {
        this.profile.trainerSkin = clone(trainerSkin);
      }
      this.profile.onboardingCompleted = true;
      this.profile.username = username;
      return username;
    });
    this.needsProfileSetup = false;
    return savedUsername;
  }

  async setAvatar(pokemonKey) {
    if (!this.profile.collection.unlocked[pokemonKey]) throw new Error("Desbloquea ese Pokémon antes de elegirlo como avatar.");
    return this.commit(() => {
      this.profile.avatar = pokemonKey;
      return pokemonKey;
    });
  }

  async selectPokemon(pokemonKey) {
    if (!this.profile.collection.unlocked[pokemonKey]) throw new Error("Ese Pokémon todavía no está desbloqueado.");
    return this.commit(() => {
      this.profile.collection.selected = pokemonKey;
      return pokemonKey;
    });
  }

  async redeemCreatorCode(value) {
    const code = String(value).trim().toLowerCase();
    if (!CREATOR_CODES.includes(code)) throw new Error("El código de creador no es válido.");
    return this.commit(() => {
      if (this.profile.redeemedCreatorCodes.includes(code)) {
        throw new Error("Este código ya se canjeó en este perfil.");
      }
      if (code === REVERENCE_CREATOR_CODE) {
        this.profile.freeChestOpenings += REVERENCE_FREE_CHEST_OPENINGS;
        this.profile.redeemedCreatorCodes.push(code);
        return { freeChestOpenings: REVERENCE_FREE_CHEST_OPENINGS };
      }
      if (code === UNLIMITED_CHESTS_CREATOR_CODE) {
        this.profile.unlimitedChestOpenings = true;
        this.profile.redeemedCreatorCodes.push(code);
        return { unlimitedChestOpenings: true };
      }
      if (code === RANGE67_CREATOR_CODE) {
        const eliteRank = RANKS.find(rank => rank.id === "elite");
        if (!eliteRank) throw new Error("No se encontró el rango Élite para canjear este código.");
        const ranked = this.profile.ranked;
        ranked.elo = Math.max(ranked.elo, eliteRank.minElo);
        ranked.peakElo = Math.max(ranked.peakElo, ranked.elo);
        ranked.highestRankId = getRankForElo(ranked.elo).id;
        this.profile.redeemedCreatorCodes.push(code);
        return { rank: ranked.highestRankId, elo: ranked.elo };
      }
      if (code === HOOPA_UNLIMITED_ATTEMPTS_CREATOR_CODE) {
        this.profile.hoopaIsland.unlimitedAttempts = true;
        this.profile.redeemedCreatorCodes.push(code);
        return { unlimitedHoopaIslandAttempts: true };
      }
      if (code === CERULEDGE_TOWER_CREATOR_CODE) {
        prepareCeruledgeTowerProfile(this.profile);
        this.profile.redeemedCreatorCodes.push(code);
        return { towerCeruledgeReady: true };
      }
      if (code === CERULEDGE_RESET_CREATOR_CODE) {
        const username = this.profile.username;
        const profileId = this.profile.id;
        const resetProfile = createDefaultProfile(username);
        resetProfile.id = profileId;
        prepareCeruledgeTowerProfile(resetProfile);
        resetProfile.redeemedCreatorCodes.push(code);
        this.profile = resetProfile;
        return { towerCeruledgeReset: true };
      }
      if (code === CERULEDGE_LEVEL_19_CREATOR_CODE) {
        prepareCeruledgeTowerProfile(this.profile);
        this.profile.redeemedCreatorCodes.push(code);
        return { towerCeruledgeLevel19: true };
      }
      if (code === ETERNATUS_LUNALA_CREATOR_CODE) {
        const pokemonKeys = ["eternatus", "lunala"];
        for (const pokemonKey of pokemonKeys) {
          const record = this.profile.collection.unlocked[pokemonKey]
            || createPokemonRecord(pokemonKey, undefined, MAX_POKEMON_LEVEL);
          record.level = MAX_POKEMON_LEVEL;
          record.potential = 1;
          record.upgrades = Math.max(record.upgrades, 8);
          record.unlockedMoveIds = [...new Set([
            ...record.unlockedMoveIds,
            ...getMoveIdsUnlockedAtLevel(pokemonKey, MAX_POKEMON_LEVEL)
          ])];
          this.profile.collection.unlocked[pokemonKey] = record;
        }
        this.profile.redeemedCreatorCodes.push(code);
        return { pokemonKeys, level: MAX_POKEMON_LEVEL, potential: 1, upgrades: 8 };
      }
      const record = this.profile.collection.unlocked.mewtwo || createPokemonRecord("mewtwo");
      record.level = MAX_POKEMON_LEVEL;
      record.potential = 1;
      record.upgrades = Math.max(record.upgrades, 8);
      record.unlockedMoveIds = [...new Set([
        ...record.unlockedMoveIds,
        ...getMoveIdsUnlockedAtLevel("mewtwo", MAX_POKEMON_LEVEL)
      ])];
      this.profile.collection.unlocked.mewtwo = record;
      this.profile.redeemedCreatorCodes.push(code);
      return { pokemonKey: "mewtwo", level: record.level, potential: record.potential };
    });
  }

  getHoopaIslandStatus() {
    const state = this.profile.hoopaIsland;
    const today = getLocalDateKey();
    const attemptsToday = state.dailyDate === today ? state.attemptsToday : 0;
    return {
      attemptsToday,
      attemptsRemaining: state.unlimitedAttempts
        ? Infinity
        : Math.max(0, HOOPA_ISLAND_DAILY_ATTEMPTS - attemptsToday),
      unlimitedAttempts: state.unlimitedAttempts,
      totalEntries: state.totalEntries,
      bossDefeats: state.bossDefeats
    };
  }

  async startHoopaIslandRun() {
    return this.commit(() => {
      const eliteRank = RANKS.find(rank => rank.id === "elite");
      if (!eliteRank) throw new Error("No se encontró el rango Élite para comprobar el acceso a la isla.");
      if (getRankForElo(this.profile.ranked.elo).minElo < eliteRank.minElo) {
        throw new Error("Necesitas alcanzar el rango Élite para entrar en la Isla de Hoopa.");
      }

      const state = this.profile.hoopaIsland;
      const today = getLocalDateKey();
      if (state.dailyDate !== today) {
        state.dailyDate = today;
        state.attemptsToday = 0;
      }
      if (!state.unlimitedAttempts && state.attemptsToday >= HOOPA_ISLAND_DAILY_ATTEMPTS) {
        throw new Error("Ya has usado tus tres intentos de hoy. Vuelve mañana.");
      }

      const entriesBefore = state.totalEntries;
      const bossDefeats = Math.min(HOOPA_ISLAND_BOSS_DEFEATS_REQUIRED, state.bossDefeats);
      const runId = makeId();
      if (!state.unlimitedAttempts) state.attemptsToday += 1;
      state.totalEntries += 1;
      state.activeRunId = runId;
      return {
        runId,
        entriesBefore,
        bossDefeats,
        attemptsRemaining: state.unlimitedAttempts
          ? Infinity
          : HOOPA_ISLAND_DAILY_ATTEMPTS - state.attemptsToday
      };
    });
  }

  async completeHoopaIslandRun(runId) {
    if (typeof runId !== "string" || !runId.trim()) throw new Error("La incursión de Hoopa no tiene un identificador válido.");
    return this.commit(() => {
      const operationId = `hoopa-island:${runId}:reward`;
      const existingTransaction = this.profile.wallet.transactions.find(item => item.id === operationId);
      if (existingTransaction) {
        return {
          duplicate: true,
          amount: existingTransaction.amount,
          balance: existingTransaction.balance,
          eloAmount: existingTransaction.eloAmount || 0,
          finalVictory: existingTransaction.finalVictory === true
        };
      }

      if (this.profile.hoopaIsland.activeRunId !== runId) {
        throw new Error("La incursión activa no coincide con esta recompensa.");
      }
      const state = this.profile.hoopaIsland;
      const finalVictory = state.bossDefeats === HOOPA_ISLAND_BOSS_DEFEATS_REQUIRED - 1;
      const coinReward = finalVictory ? HOOPA_ISLAND_FINAL_REWARD : HOOPA_ISLAND_REWARD;
      const transaction = this.transact(
        operationId,
        coinReward,
        finalVictory ? "Victoria final en la Isla de Hoopa" : "Victoria en la Isla de Hoopa",
        "hoopa-island-reward"
      );
      let eloAmount = 0;
      if (finalVictory) {
        const ranked = this.profile.ranked;
        const eloBefore = ranked.elo;
        ranked.elo = Math.min(MAX_ELO, ranked.elo + HOOPA_ISLAND_FINAL_ELO_REWARD);
        eloAmount = ranked.elo - eloBefore;
        ranked.peakElo = Math.max(ranked.peakElo, ranked.elo);
        const newRank = getRankForElo(ranked.elo);
        const highestRankIndex = RANKS.findIndex(rank => rank.id === ranked.highestRankId);
        if (RANKS.indexOf(newRank) > highestRankIndex) ranked.highestRankId = newRank.id;
      }
      const savedTransaction = this.profile.wallet.transactions.find(item => item.id === operationId);
      savedTransaction.eloAmount = eloAmount;
      savedTransaction.finalVictory = finalVictory;
      state.bossDefeats = Math.min(
        HOOPA_ISLAND_BOSS_DEFEATS_REQUIRED,
        state.bossDefeats + 1
      );
      state.activeRunId = null;
      if (finalVictory) {
        this.profile.tower.hoopaDefeated = true;
        this.profile.tower.nextObjective = "Investiga el resplandor que sale de la compuerta de la sala de cofres.";
      }
      return { ...transaction, eloAmount, finalVictory };
    });
  }

  async completeBoatGuardChallenge() {
    if (this.profile.story.boatGuardDefeated) return false;
    return this.commit(() => {
      this.profile.story.boatGuardDefeated = true;
      return true;
    });
  }

  async toggleFavorite(pokemonKey) {
    if (!this.profile.collection.unlocked[pokemonKey]) throw new Error("Solo puedes marcar como favorito un Pokémon desbloqueado.");
    return this.commit(() => {
      const favorites = this.profile.collection.favorites;
      if (favorites.includes(pokemonKey)) {
        if (favorites.length === 1) throw new Error("Debes conservar al menos un Pokémon favorito.");
        this.profile.collection.favorites = favorites.filter(key => key !== pokemonKey);
      } else {
        this.profile.collection.favorites = [...favorites, pokemonKey];
      }
      return this.profile.collection.favorites;
    });
  }

  async setFavorite(pokemonKey, favorite) {
    if (!this.profile.collection.unlocked[pokemonKey]) throw new Error("Solo puedes marcar como favorito un Pokémon desbloqueado.");
    if (typeof favorite !== "boolean") throw new Error("El estado de favorito no es válido.");
    return this.commit(() => {
      const favorites = this.profile.collection.favorites;
      if (favorite && !favorites.includes(pokemonKey)) {
        this.profile.collection.favorites = [...favorites, pokemonKey];
      } else if (!favorite && favorites.includes(pokemonKey)) {
        if (favorites.length === 1) throw new Error("Debes conservar al menos un Pokémon favorito.");
        this.profile.collection.favorites = favorites.filter(key => key !== pokemonKey);
      }
      return this.profile.collection.favorites;
    });
  }

  transact(operationId, amount, reason, type) {
    if (this.profile.wallet.transactions.some(item => item.id === operationId)) {
      return { duplicate: true, balance: this.profile.wallet.balance };
    }
    if (!Number.isInteger(amount) || amount === 0) throw new Error("La transacción debe usar una cantidad entera de monedas.");
    const previousBalance = this.profile.wallet.balance;
    const balance = Math.min(MAX_WALLET, previousBalance + amount);
    if (balance < 0) throw new Error("No tienes suficientes monedas para esta operación.");
    const appliedAmount = balance - previousBalance;
    this.profile.wallet.balance = balance;
    this.profile.wallet.transactions.unshift({
      id: operationId,
      type,
      amount: appliedAmount,
      reason,
      balance,
      date: new Date().toISOString()
    });
    this.profile.wallet.transactions = this.profile.wallet.transactions.slice(0, MAX_HISTORY);
    return { duplicate: false, amount: appliedAmount, balance };
  }

  async processRankedMatch({ matchId, result, pokemonKey, pokemonKeys, pokemonStats, damage = 0, kos = 0, opponentElo }) {
    if (typeof matchId !== "string" || !matchId.trim()) throw new Error("La partida ranked no tiene un identificador válido.");
    const teamKeys = pokemonKeys === undefined ? [pokemonKey] : pokemonKeys;
    if (!Array.isArray(teamKeys) || ![1, 3].includes(teamKeys.length) ||
        new Set(teamKeys).size !== teamKeys.length ||
        teamKeys.some(key => !this.profile.collection.unlocked[key])) {
      throw new Error("El equipo ranked debe contener Pokémon únicos de la colección.");
    }
    if (!["win", "loss", "draw"].includes(result)) throw new Error("El resultado ranked no es válido.");
    if (!Number.isFinite(damage) || damage < 0 || !Number.isInteger(kos) || kos < 0) throw new Error("Las estadísticas de la partida no son válidas.");
    const participation = pokemonStats === undefined ? [{ pokemonKey, damage, kos }] : pokemonStats;
    if (!Array.isArray(participation) || !participation.length ||
        participation.some(item => !item || !teamKeys.includes(item.pokemonKey) ||
          !Number.isFinite(item.damage) || item.damage < 0 || !Number.isInteger(item.kos) || item.kos < 0) ||
        new Set(participation.map(item => item.pokemonKey)).size !== participation.length) {
      throw new Error("Las estadísticas individuales del equipo ranked no son válidas.");
    }
    return this.commit(() => {
      const ranked = this.profile.ranked;
      if (ranked.processedMatchIds.includes(matchId)) {
        return ranked.history.find(item => item.matchId === matchId) || null;
      }
      const eloBefore = ranked.elo;
      const rankBefore = getRankForElo(eloBefore);
      const effectiveOpponentElo = Number.isInteger(opponentElo)
        ? Math.max(MIN_ELO, Math.min(MAX_ELO, opponentElo))
        : getRankedOpponentElo(eloBefore);
      const outcome = result === "win" ? 1 : result === "loss" ? 0 : 0.5;
      let eloChange = calculateEloChange(eloBefore, effectiveOpponentElo, outcome);
      if (rankBefore.id === "principiante" && result === "win") eloChange = BEGINNER_WIN_ELO;
      if (result === "win") eloChange = Math.max(1, eloChange);
      if (result === "loss") eloChange = Math.min(-1, eloChange);
      const eloAfter = Math.max(MIN_ELO, Math.min(MAX_ELO, eloBefore + eloChange));
      eloChange = eloAfter - eloBefore;

      ranked.elo = eloAfter;
      ranked.peakElo = Math.max(ranked.peakElo, eloAfter);
      ranked.games += 1;
      if (result === "win") {
        ranked.wins += 1;
        ranked.currentStreak = Math.max(0, ranked.currentStreak) + 1;
        ranked.bestStreak = Math.max(ranked.bestStreak, ranked.currentStreak);
      } else if (result === "loss") {
        ranked.losses += 1;
        ranked.currentStreak = Math.min(0, ranked.currentStreak) - 1;
      } else {
        ranked.draws += 1;
        ranked.currentStreak = 0;
      }

      const rankAfter = getRankForElo(eloAfter);
      for (const item of participation) {
        const pokemonRecord = this.profile.collection.unlocked[item.pokemonKey];
        pokemonRecord.stats.matches += 1;
        pokemonRecord.stats.damage += Math.round(item.damage);
        pokemonRecord.stats.kos += item.kos;
        if (result === "win") pokemonRecord.stats.wins += 1;
        if (result === "loss") pokemonRecord.stats.losses += 1;
      }

      let coins = result === "win" ? rankBefore.winCoins : result === "loss" ? rankBefore.lossCoins : Math.round((rankBefore.winCoins + rankBefore.lossCoins) / 2);
      coins += Math.min(20, Math.floor(eloBefore / 500) * 2);
      if (result === "win") coins += Math.min(15, Math.max(0, ranked.currentStreak - 1) * 3);
      if (ranked.games % 10 === 0) coins += 50;

      const beforeIndex = RANKS.indexOf(rankBefore);
      const afterIndex = RANKS.indexOf(rankAfter);
      const promotions = [];
      for (let index = beforeIndex + 1; index <= afterIndex; index += 1) {
        const promotedRank = RANKS[index];
        if (ranked.claimedRankRewards.includes(promotedRank.id)) continue;
        ranked.claimedRankRewards.push(promotedRank.id);
        coins += promotedRank.promotionCoins;
        promotions.push(promotedRank.id);
      }
      const transaction = this.transact(`ranked:${matchId}:reward`, coins, `Recompensa ranked · ${result}`, "ranked-reward");

      const xp = result === "win" ? 60 : result === "loss" ? 30 : 40;
      this.profile.experience += xp;
      while (this.profile.experience >= nextExperienceThreshold(this.profile.level)) {
        this.profile.experience -= nextExperienceThreshold(this.profile.level);
        this.profile.level += 1;
      }

      const history = {
        matchId,
        result,
        pokemon: pokemonKey,
        pokemonKeys: [...teamKeys],
        eloBefore,
        eloAfter,
        eloChange,
        coins: transaction.duplicate ? 0 : transaction.amount,
        opponentElo: effectiveOpponentElo,
        rankBefore: rankBefore.id,
        rankAfter: rankAfter.id,
        promotions,
        date: new Date().toISOString()
      };
      ranked.history.unshift(history);
      ranked.history = ranked.history.slice(0, MAX_HISTORY);
      ranked.processedMatchIds.push(matchId);
      ranked.processedMatchIds = ranked.processedMatchIds.slice(-5000);
      const highestRankIndex = RANKS.findIndex(rank => rank.id === ranked.highestRankId);
      if (afterIndex > highestRankIndex) ranked.highestRankId = rankAfter.id;
      return history;
    });
  }

  async processUnrankedMatch({ matchId, mode, result, pokemonKey, pokemonKeys, pokemonStats, damage = 0, kos = 0 }) {
    if (mode === "training") return null;
    if (typeof matchId !== "string" || !matchId.trim()) throw new Error("La partida no tiene un identificador válido.");
    if (mode !== "duel" && mode !== "brawl") throw new Error("El modo de partida normal no es válido.");
    const teamKeys = pokemonKeys === undefined ? [pokemonKey] : pokemonKeys;
    if (!Array.isArray(teamKeys) || ![1, 3].includes(teamKeys.length) ||
        new Set(teamKeys).size !== teamKeys.length ||
        teamKeys.some(key => !this.profile.collection.unlocked[key])) {
      throw new Error("El equipo no contiene Pokémon únicos de la colección.");
    }
    if (!["win", "loss", "draw"].includes(result)) throw new Error("El resultado de partida no es válido.");
    if (!Number.isFinite(damage) || damage < 0 || !Number.isInteger(kos) || kos < 0) throw new Error("Las estadísticas de la partida no son válidas.");
    const participation = pokemonStats === undefined ? [{ pokemonKey, damage, kos }] : pokemonStats;
    if (!Array.isArray(participation) || !participation.length ||
        participation.some(item => !item || !teamKeys.includes(item.pokemonKey) ||
          !Number.isFinite(item.damage) || item.damage < 0 || !Number.isInteger(item.kos) || item.kos < 0) ||
        new Set(participation.map(item => item.pokemonKey)).size !== participation.length) {
      throw new Error("Las estadísticas individuales del equipo no son válidas.");
    }

    return this.commit(() => {
      const unranked = this.profile.unranked;
      if (unranked.processedMatchIds.includes(matchId)) {
        return { matchId, mode, result, pokemon: pokemonKey, pokemonKeys: [...teamKeys], duplicate: true };
      }
      unranked.games += 1;
      if (result === "win") unranked.wins += 1;
      if (result === "loss") unranked.losses += 1;
      if (result === "draw") unranked.draws += 1;

      for (const item of participation) {
        const record = this.profile.collection.unlocked[item.pokemonKey];
        record.stats.matches += 1;
        record.stats.damage += Math.round(item.damage);
        record.stats.kos += item.kos;
        if (result === "win") record.stats.wins += 1;
        if (result === "loss") record.stats.losses += 1;
      }

      unranked.processedMatchIds.push(matchId);
      unranked.processedMatchIds = unranked.processedMatchIds.slice(-5000);
      return { matchId, mode, result, pokemon: pokemonKey, pokemonKeys: [...teamKeys], damage: Math.round(damage), kos };
    });
  }

  async openChest(chestId, operationId = makeId()) {
    const chest = CHESTS.find(item => item.id === chestId);
    if (!chest) throw new Error("El cofre seleccionado no existe.");
    const existing = this.profile.chests.history.find(item => item.operationId === operationId);
    if (existing) return existing;

    return this.commit(() => {
      const alreadyOpened = this.profile.chests.history.find(item => item.operationId === operationId);
      if (alreadyOpened) return alreadyOpened;
      const unlimitedOpening = this.profile.unlimitedChestOpenings;
      const freeOpening = unlimitedOpening || this.profile.freeChestOpenings > 0;
      if (!unlimitedOpening) {
        if (freeOpening) {
          this.profile.freeChestOpenings -= 1;
        } else {
          this.transact(`chest:${operationId}:purchase`, -chest.price, `Apertura · ${chest.name}`, "chest-purchase");
        }
      }
      const rarity = rollChestRarity(chest, this.random);
      const candidates = getPokemonKeysByRarity(rarity);
      if (!candidates.length) throw new Error(`No hay Pokémon disponibles en la rareza ${rarity}.`);
      const pokemonKey = candidates[Math.floor(this.random() * candidates.length)];
      const duplicate = Boolean(this.profile.collection.unlocked[pokemonKey]);
      let compensation = 0;
      if (duplicate) {
        compensation = RARITIES[rarity].compensation;
        this.transact(`chest:${operationId}:duplicate`, compensation, `Duplicado · ${POKEMON[pokemonKey].name}`, "duplicate-compensation");
      } else {
        this.profile.collection.unlocked[pokemonKey] = createPokemonRecord(pokemonKey);
      }

      this.profile.chests.opened += 1;
      const reward = {
        operationId,
        chestId,
        pokemon: pokemonKey,
        rarity,
        duplicate,
        compensation,
        freeOpening,
        date: new Date().toISOString()
      };
      this.profile.chests.history.unshift(reward);
      this.profile.chests.history = this.profile.chests.history.slice(0, MAX_HISTORY);
      return reward;
    });
  }

  getUpgradeCost(pokemonKey) {
    const record = this.profile.collection.unlocked[pokemonKey];
    if (!record) throw new Error("Desbloquea el Pokémon antes de mejorarlo.");
    if (record.potential >= 1) return null;
    return 80 + record.upgrades * 40;
  }

  getLevelUpgradeCost(pokemonKey) {
    const record = this.profile.collection.unlocked[pokemonKey];
    if (!record) throw new Error("Desbloquea el Pokémon antes de subirlo de nivel.");
    if (record.level >= MAX_POKEMON_LEVEL) return null;
    return 140 + record.level * 65;
  }

  async upgradePokemonLevel(pokemonKey, operationId = makeId()) {
    if (typeof operationId !== "string" || !operationId.trim()) throw new Error("La subida de nivel no tiene un identificador válido.");
    return this.commit(() => {
      const previousOperation = this.profile.collection.levelUpgradeHistory.find(item => item.operationId === operationId);
      if (previousOperation) return previousOperation;
      const record = this.profile.collection.unlocked[pokemonKey];
      if (!record) throw new Error("Desbloquea el Pokémon antes de subirlo de nivel.");
      const cost = this.getLevelUpgradeCost(pokemonKey);
      if (cost === null) throw new Error("Este Pokémon ya ha alcanzado el nivel máximo.");
      const previousLevel = record.level;
      const level = previousLevel + 1;
      const previouslyUnlocked = new Set(record.unlockedMoveIds);
      const newlyUnlocked = getMoveIdsUnlockedAtLevel(pokemonKey, level)
        .filter(moveId => !previouslyUnlocked.has(moveId));
      this.transact(
        `pokemon-level:${operationId}`,
        -cost,
        `Nivel ${level} · ${POKEMON[pokemonKey].name}`,
        "pokemon-level-upgrade"
      );
      record.level = level;
      record.unlockedMoveIds = [...new Set([...record.unlockedMoveIds, ...newlyUnlocked])];
      const operation = { operationId, pokemon: pokemonKey, previousLevel, level, cost, newlyUnlocked };
      this.profile.collection.levelUpgradeHistory.push(operation);
      this.profile.collection.levelUpgradeHistory = this.profile.collection.levelUpgradeHistory.slice(-5000);
      return operation;
    });
  }

  async setPokemonBuild(pokemonKey, moveIds) {
    const record = this.profile.collection.unlocked[pokemonKey];
    if (!record) throw new Error("Desbloquea ese Pokémon antes de editar sus movimientos.");
    if (!Array.isArray(moveIds) || moveIds.length !== 4) {
      throw new Error("Una build debe contener cuatro huecos de movimiento.");
    }
    const activeMoveIds = Array.from(moveIds).filter(id => id !== null);
    if (activeMoveIds.some(id => typeof id !== "string")) {
      throw new Error("Cada hueco debe contener un movimiento válido o estar vacío.");
    }
    if (new Set(activeMoveIds).size !== activeMoveIds.length) {
      throw new Error("No se puede equipar el mismo movimiento más de una vez.");
    }
    if (activeMoveIds.some(id => !isValidMoveId(pokemonKey, id) || !record.unlockedMoveIds.includes(id))) {
      throw new Error("La build incluye un movimiento bloqueado o que esta especie no puede aprender.");
    }
    return this.commit(() => {
      const current = this.profile.collection.unlocked[pokemonKey];
      current.equippedMoveIds = [...moveIds];
      return [...current.equippedMoveIds];
    });
  }

  async upgradePokemon(pokemonKey, operationId = makeId()) {
    if (typeof operationId !== "string" || !operationId.trim()) throw new Error("La mejora no tiene un identificador válido.");
    return this.commit(() => {
      const previousOperation = this.profile.collection.upgradeHistory.find(item => item.operationId === operationId);
      if (previousOperation) {
        return {
          ...previousOperation,
          statsBefore: getPokemonEffectiveStats(pokemonKey, previousOperation.previousPotential),
          statsAfter: getPokemonEffectiveStats(pokemonKey, previousOperation.potential)
        };
      }
      const record = this.profile.collection.unlocked[pokemonKey];
      if (!record) throw new Error("Desbloquea el Pokémon antes de mejorarlo.");
      const cost = this.getUpgradeCost(pokemonKey);
      if (cost === null) throw new Error("Este Pokémon ya ha alcanzado su potencial máximo.");
      const previousPotential = record.potential;
      const nextPotential = Math.min(1, Math.round((previousPotential + 0.1) * 10) / 10);
      this.transact(`upgrade:${operationId}`, -cost, `Mejora · ${POKEMON[pokemonKey].name}`, "pokemon-upgrade");
      const current = this.profile.collection.unlocked[pokemonKey];
      current.potential = nextPotential;
      current.upgrades += 1;
      const operation = {
        operationId,
        pokemon: pokemonKey,
        previousPotential,
        potential: nextPotential,
        cost
      };
      this.profile.collection.upgradeHistory.push(operation);
      this.profile.collection.upgradeHistory = this.profile.collection.upgradeHistory.slice(-5000);
      return {
        ...operation,
        statsBefore: getPokemonEffectiveStats(pokemonKey, previousPotential),
        statsAfter: getPokemonEffectiveStats(pokemonKey, nextPotential)
      };
    });
  }
}

export { CHESTS, RARITIES, RANKS, getRankForElo, getRankProgress, getRankedBotTuning, getRankedOpponentElo };
