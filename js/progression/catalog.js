import { POKEMON } from "../arena/data.js?v=hoopa-cinematic-3";
import importedPokemonDocument from "../arena/imported-pokemon.json?v=pages-release-1" with { type: "json" };
import { SPECIES as FORAGER_SPECIES } from "../forager/data.js";

export const RARITIES = Object.freeze({
  common: { id: "common", name: "Común", color: "#b8c0c8", compensation: 25 },
  uncommon: { id: "uncommon", name: "Poco común", color: "#65c878", compensation: 40 },
  rare: { id: "rare", name: "Raro", color: "#53a9ee", compensation: 70 },
  epic: { id: "epic", name: "Épico", color: "#b779f6", compensation: 120 },
  legendary: { id: "legendary", name: "Legendario", color: "#ffc94b", compensation: 220 }
});

const SPECIES_BY_RARITY = Object.freeze({
  common: [10, 11, 13, 14, 16, 17, 19, 20, 21, 22, 23, 27, 29, 30, 32, 33, 37, 39, 41, 43, 46, 48, 50, 54, 56],
  uncommon: [1, 2, 4, 7, 8, 24, 26, 28, 38, 40, 42, 44, 47, 49, 52, 55, 57, 63, 92, 133],
  rare: [3, 5, 12, 15, 18, 31, 34, 45, 51],
  epic: [6, 9, 53],
  legendary: [25]
});

export const CHESTS = Object.freeze([
  {
    id: "basic",
    name: "Cofre de entrenador",
    price: 180,
    odds: { common: 62, uncommon: 28, rare: 9, epic: 1, legendary: 0 }
  },
  {
    id: "advanced",
    name: "Cofre avanzado",
    price: 450,
    odds: { common: 25, uncommon: 40, rare: 25, epic: 8, legendary: 2 }
  },
  {
    id: "master",
    name: "Cofre maestro",
    price: 1000,
    odds: { common: 5, uncommon: 20, rare: 35, epic: 28, legendary: 12 }
  },
  {
    id: "ultra",
    name: "Cofre Ultra",
    price: 1200,
    odds: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 100 }
  }
]);

const rarityByDexId = new Map();
for (const [rarity, dexIds] of Object.entries(SPECIES_BY_RARITY)) {
  for (const dexId of dexIds) rarityByDexId.set(dexId, rarity);
}

const rarityByPokemonKey = new Map(
  Object.entries(importedPokemonDocument.species).map(([key, species]) => [key, species.rarity])
);
const FORAGER_RARITY_IDS = {
  Común: "common",
  "Poco común": "uncommon",
  Raro: "rare",
  Épico: "epic",
  Legendario: "legendary"
};

export function getPokemonRarity(pokemonKey) {
  const pokemon = POKEMON[pokemonKey];
  if (!pokemon) throw new Error(`Pokémon desconocido: ${pokemonKey}`);
  const rarity = rarityByPokemonKey.get(pokemonKey)
    || FORAGER_RARITY_IDS[FORAGER_SPECIES[pokemonKey]?.rarity]
    || rarityByDexId.get(pokemon.id);
  if (!rarity) throw new Error(`No hay rareza configurada para ${pokemon.name} (#${pokemon.id}).`);
  return rarity;
}

export function getPokemonKeysByRarity(rarity) {
  return Object.keys(POKEMON).filter(key =>
    !POKEMON[key].islandOnly && getPokemonRarity(key) === rarity
  );
}

export function rollChestRarity(chest, random = Math.random) {
  const roll = random() * 100;
  let threshold = 0;
  for (const rarity of Object.keys(RARITIES)) {
    threshold += chest.odds[rarity] || 0;
    if (roll < threshold) return rarity;
  }
  throw new Error(`Las probabilidades del cofre ${chest.id} no suman 100.`);
}
