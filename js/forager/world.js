import { BIOMES, RESOURCE_NODES } from "./data.js";

export const WORLD_LIMIT = 1420;
export const TILE_SIZE = 32;

export function randomFrom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function biomeAt(x, y) {
  if (y < -550) return "mountain";
  if (x > 550) return "beach";
  if (x < -550) return "cave";
  if (y > 550) return "special";
  return Math.abs(x) + Math.abs(y) < 225 ? "forest" : "meadow";
}

function nodeRegion(biome, random) {
  if (biome === "mountain") return { x: random() * 900 - 450, y: -640 - random() * 640 };
  if (biome === "beach") return { x: 640 + random() * 640, y: random() * 900 - 450 };
  if (biome === "cave") return { x: -640 - random() * 640, y: random() * 900 - 450 };
  if (biome === "special") return { x: random() * 900 - 450, y: 640 + random() * 640 };
  return { x: random() * 960 - 480, y: random() * 960 - 480 };
}

function makeNode(random, biome, id, centerOnly = false) {
  const contents = BIOMES[biome].resources;
  const kind = contents[Math.floor(random() * contents.length)];
  const definition = RESOURCE_NODES[kind];
  const point = centerOnly
    ? { x: random() * 760 - 380, y: random() * 760 - 380 }
    : nodeRegion(biome, random);
  return {
    id: `${id}`,
    x: Math.round(point.x / 16) * 16,
    y: Math.round(point.y / 16) * 16,
    kind,
    hp: definition.hp,
    maxHp: definition.hp,
    respawnAt: 0,
    sway: random() * Math.PI * 2
  };
}

export function createWorld(seed) {
  const random = randomFrom(seed || 12345);
  const nodes = [];
  let id = 0;
  for (let i = 0; i < 80; i++) nodes.push(makeNode(random, i < 54 ? "forest" : "meadow", id++, true));
  for (const biome of ["beach", "mountain", "cave", "special"]) {
    for (let i = 0; i < 32; i++) nodes.push(makeNode(random, biome, id++));
  }
  return { seed: seed || 12345, nodes, buildings: [], defeatedBosses: [] };
}

export function restoreWorld(world, seed) {
  if (!world || !Array.isArray(world.nodes)) return createWorld(seed);
  const fresh = createWorld(seed || world.seed);
  const validNodes = world.nodes.filter(node =>
    node && typeof node.id === "string" && Number.isFinite(node.x) && Number.isFinite(node.y) &&
    RESOURCE_NODES[node.kind] && Number.isFinite(node.hp) && Number.isFinite(node.maxHp)
  );
  fresh.nodes = validNodes.map(node => ({ ...node }));
  fresh.buildings = Array.isArray(world.buildings) ? world.buildings.filter(building =>
    building && typeof building.id === "string" && Number.isFinite(building.x) && Number.isFinite(building.y)
  ).map(building => ({ ...building })) : [];
  fresh.defeatedBosses = Array.isArray(world.defeatedBosses) ? world.defeatedBosses.filter(id => typeof id === "string") : [];
  return fresh;
}

export function nearestNode(world, x, y, maxDistance = Infinity) {
  let nearest = null;
  let distance = maxDistance;
  for (const node of world.nodes) {
    if (node.hp <= 0) continue;
    const current = Math.hypot(node.x - x, node.y - y);
    if (current < distance) {
      nearest = node;
      distance = current;
    }
  }
  return nearest ? { node: nearest, distance } : null;
}

export function isBlocked(world, x, y, radius, state) {
  if (Math.abs(x) > WORLD_LIMIT || Math.abs(y) > WORLD_LIMIT) return "water";
  const biome = biomeAt(x, y);
  const opened = new Set(state.progress?.unlockedBiomes || ["forest", "meadow"]);
  const level = state.player?.level ?? state.level ?? 1;
  const unlockCount = state.progress?.bridges || 0;
  const bridgeRequirement = { beach: 1, mountain: 2, cave: 3, special: 4 }[biome] || 0;
  if (!opened.has(biome) && (level < BIOMES[biome].level || unlockCount < bridgeRequirement)) return "gate";

  for (const node of world.nodes) {
    if (node.hp <= 0 || !["tree", "rock", "ore", "crystal"].includes(node.kind)) continue;
    const obstacleRadius = node.kind === "tree" ? 15 : 12;
    if (Math.hypot(node.x - x, node.y - y) < radius + obstacleRadius) return "node";
  }
  for (const building of world.buildings) {
    if (Math.hypot(building.x - x, building.y - y) < radius + 24) return "building";
  }
  return null;
}

export function getTileDecoration(seed, tileX, tileY) {
  const random = randomFrom((seed ^ Math.imul(tileX, 73856093) ^ Math.imul(tileY, 19349663)) >>> 0);
  return { a: random(), b: random(), c: random() };
}
