import { POKEMON, POKEMON_KEYS } from "./data.js?v=hoopa-cinematic-6";
import {
  createCombatPokemon,
  getDefaultMoveIdsAtLevel,
  getMoveIdsUnlockedAtLevel
} from "../progression/moves.js?v=hoopa-cinematic-7";

export const TOWER_FLOOR_COUNT = 20;
export const TOWER_INVASION_COUNT = 15;
export const TOWER_REST_FLOORS = Object.freeze([4, 9, 14, 19]);

const GUARDIANS = {
  5: { species: "venusaur", name: "Venusaur, Custodio del Umbral" },
  10: { species: "charizard", name: "Charizard, Guardián de las Tumbas" },
  15: { species: "blastoise", name: "Blastoise, Vigía del Abismo" },
  20: { species: "ceruledge", name: "Ceruledge, una de las Seis Obedientes" }
};

export function createTowerProgress(saved = {}, hoopaDefeated = false) {
  const floor = Number.isInteger(saved.currentFloor)
    ? Math.max(1, Math.min(TOWER_FLOOR_COUNT, saved.currentFloor))
    : 1;
  return {
    unlocked: saved.unlocked === true && hoopaDefeated,
    hoopaDefeated: hoopaDefeated || saved.hoopaDefeated === true,
    investigated: saved.investigated === true,
    gengarDefeated: saved.gengarDefeated === true,
    currentFloor: floor,
    floorCleared: saved.floorCleared === true,
    highestFloor: Number.isInteger(saved.highestFloor)
      ? Math.max(0, Math.min(TOWER_FLOOR_COUNT, saved.highestFloor))
      : 0,
    previousFloorPokemon: Array.isArray(saved.previousFloorPokemon)
      ? [...new Set(saved.previousFloorPokemon.filter(key => POKEMON[key]))].slice(0, 3)
      : [],
    defeatedGuardians: Array.isArray(saved.defeatedGuardians)
      ? [...new Set(saved.defeatedGuardians.filter(level => [5, 10, 15].includes(level)))]
      : [],
    claimedMysteryFloors: Array.isArray(saved.claimedMysteryFloors)
      ? [...new Set(saved.claimedMysteryFloors.filter(floor =>
        Number.isInteger(floor) && floor >= 1 && floor <= TOWER_FLOOR_COUNT))]
      : [],
    completed: saved.completed === true,
    team: Array.isArray(saved.team)
      ? [...new Set(saved.team.filter(key => POKEMON[key]))].slice(0, 3)
      : [],
    nextObjective: typeof saved.nextObjective === "string"
      ? saved.nextObjective.slice(0, 160)
      : "Investiga el resplandor que sale de la compuerta de la sala de cofres."
  };
}

export function getTowerGuardian(floor) {
  const guardian = GUARDIANS[floor];
  if (!guardian) return null;
  if (!POKEMON[guardian.species]) {
    throw new Error(`Falta el Pokémon guardián ${guardian.species} en los datos de combate.`);
  }
  return guardian;
}

export function isTowerBossFloor(floor) {
  return Boolean(getTowerGuardian(floor));
}

export function getTowerFloorReward(floor) {
  if (floor === 20) return 500;
  if (isTowerBossFloor(floor)) return 120;
  return 30 + Math.floor(floor / 4) * 10;
}

export function buildTowerOpponentTeam({
  floor = 0,
  invasion = false,
  count = 3,
  excludedSpecies = []
} = {}) {
  const guardian = invasion
    ? { species: "gengar", name: "Gengar Espectral" }
    : getTowerGuardian(floor);
  const teamSize = Number.isInteger(count) ? Math.max(1, Math.min(20, count)) : 3;
  const excluded = new Set(Array.isArray(excludedSpecies) ? excludedSpecies : []);
  const isGhost = key => (POKEMON[key].types || [POKEMON[key].type])
    .some(type => ["ghost", "fantasma"].includes(String(type).toLowerCase()));
  const ghostOnly = invasion || !guardian;
  const available = POKEMON_KEYS.filter(key =>
    key !== guardian?.species && !excluded.has(key) && (!ghostOnly || isGhost(key))
  );
  const randomMembersNeeded = teamSize - Number(Boolean(guardian));
  if (available.length < randomMembersNeeded) {
    throw new Error(`No hay suficientes Pokémon espectrales distintos para la planta ${floor}.`);
  }
  const guardianLast = invasion && teamSize > 3;
  const species = guardian && !guardianLast ? [guardian.species] : [];
  while (species.length < teamSize - Number(Boolean(guardian))) {
    const index = Math.floor(Math.random() * available.length);
    species.push(available.splice(index, 1)[0]);
  }
  if (guardianLast) species.push(guardian.species);
  const challengeLevel = invasion ? 1 : floor;
  const gauntlet = invasion && teamSize > 3;
  const hpScale = gauntlet ? 0.62 : 1 + challengeLevel * 0.035;
  const attackScale = gauntlet ? 0.68 : 1 + challengeLevel * 0.014;
  return species.map((key, index) => {
    const isBoss = Boolean(guardian) && index === (guardianLast ? teamSize - 1 : 0);
    const bossScale = isBoss ? (floor === 20 ? 2.15 : 1.45) : 1;
    const level = Math.min(15, 1 + Math.floor(challengeLevel / 2));
    const data = createCombatPokemon(key, {
      level,
      unlockedMoveIds: getMoveIdsUnlockedAtLevel(key, level),
      equippedMoveIds: getDefaultMoveIdsAtLevel(key, level)
    });
    if (isBoss && invasion) data.name = guardian.name;
    if (isBoss && floor === 20) {
      data.moves = [
        {
          key: "2", name: "LLUVIA DE LLAVES", special: true,
          specialKind: "ceruledgeRain", kind: "volley", damage: 11,
          cooldown: 6.5, range: 620, projectileCount: 16, speed: 480,
          radius: 18, color: "#bd67ff", effect: "ceruledgeRain"
        },
        {
          key: "3", name: "FURIA ESPECTRAL", special: true,
          specialKind: "ceruledgeFury", kind: "area", damage: 14,
          cooldown: 9.5, range: 460, radius: 190, duration: 2.7,
          tick: 0.42, slow: 1.8, pull: 110, color: "#b55aff"
        },
        ...data.moves.slice(0, 2)
      ];
    }
    data.hp = Math.round(data.hp * hpScale * bossScale);
    data.attack = Math.round(data.attack * attackScale * (isBoss ? (floor === 20 ? 1.32 : 1.18) : 1));
    data.moves = data.moves.map(move => ({
      ...move,
      damage: Math.round(move.damage * attackScale * (isBoss ? (floor === 20 ? 1.28 : 1.16) : 1))
    }));
    return {
      species: key,
      data,
      statMultiplier: 1,
      spectral: true,
      boss: isBoss,
      bossName: isBoss ? guardian.name : null,
      secondPhase: isBoss && floor === 20
    };
  });
}
