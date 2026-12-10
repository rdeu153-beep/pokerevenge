import { POKEMON } from "./data.js?v=hoopa-cinematic-3";
import { getPokemonEffectiveStats } from "../progression/service.js?v=hoopa-cinematic-5";
import {
  createCombatPokemon,
  getDefaultMoveIdsAtLevel,
  getMoveIdsUnlockedAtLevel
} from "../progression/moves.js?v=hoopa-cinematic-3";

const TEAM_SIZE = 3;

function validateSpeciesKeys(speciesKeys) {
  if (!Array.isArray(speciesKeys) || speciesKeys.length !== TEAM_SIZE ||
      new Set(speciesKeys).size !== TEAM_SIZE || speciesKeys.some(key => !POKEMON[key])) {
    throw new Error("El equipo online debe contener tres Pokémon válidos y distintos.");
  }
}

function createMember(species, level, potential, equippedMoveIds) {
  if (!Number.isInteger(level) || level < 1 || level > 15) {
    throw new Error(`El nivel online de ${species} no es válido.`);
  }
  if (!Number.isFinite(potential) || potential < 0.2 || potential > 1) {
    throw new Error(`El potencial online de ${species} no es válido.`);
  }
  if (!Array.isArray(equippedMoveIds) || equippedMoveIds.length !== 4 ||
      equippedMoveIds.some(moveId => moveId !== null && typeof moveId !== "string")) {
    throw new Error(`La build online de ${species} no es válida.`);
  }

  const record = {
    level,
    potential,
    unlockedMoveIds: getMoveIdsUnlockedAtLevel(species, level),
    equippedMoveIds: [...equippedMoveIds]
  };
  const data = createCombatPokemon(species, record);
  return {
    species,
    data,
    statMultiplier: getPokemonEffectiveStats(species, potential).multiplier,
    level,
    potential,
    equippedMoveIds: [...equippedMoveIds]
  };
}

export function serializeOnlineTeam(speciesKeys, unlockedRecords) {
  validateSpeciesKeys(speciesKeys);
  return speciesKeys.map(species => {
    const record = unlockedRecords?.[species];
    if (!record) throw new Error(`No tienes desbloqueado a ${POKEMON[species].name}.`);
    createMember(species, record.level, record.potential, record.equippedMoveIds);
    return {
      species,
      level: record.level,
      potential: record.potential,
      equippedMoveIds: [...record.equippedMoveIds]
    };
  });
}

export function hydrateOnlineTeam(team) {
  if (Array.isArray(team) && team.every(species => typeof species === "string")) {
    validateSpeciesKeys(team);
    return team.map(species => {
      const equippedMoveIds = getDefaultMoveIdsAtLevel(species, 1);
      return {
        species,
        data: createCombatPokemon(species, {
          level: 1,
          unlockedMoveIds: getMoveIdsUnlockedAtLevel(species, 1),
          equippedMoveIds
        }),
        statMultiplier: 1,
        level: 1,
        potential: 1,
        equippedMoveIds
      };
    });
  }

  if (!Array.isArray(team)) {
    throw new Error("El equipo online recibido no es válido.");
  }
  const speciesKeys = team.map(member => member?.species);
  validateSpeciesKeys(speciesKeys);
  return team.map(member => createMember(
    member.species,
    member.level,
    member.potential,
    member.equippedMoveIds
  ));
}

export function createOnlineTeam(speciesKeys, unlockedRecords) {
  return hydrateOnlineTeam(serializeOnlineTeam(speciesKeys, unlockedRecords));
}
