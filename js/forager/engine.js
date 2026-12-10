import {
  BIOMES, BUILDINGS, RECIPES, RESOURCE, RESOURCE_NODES, SPECIES,
  levelForXp, xpForNextLevel
} from "./data.js";
import { createWorld, isBlocked, nearestNode, randomFrom, restoreWorld, biomeAt } from "./world.js";
import { drawWorld, loadSpeciesAssets } from "./renderer.js";
import { makeId, saveGame } from "./storage.js";

const DAY_SECONDS = 180;
const ATTACK_COOLDOWN_SCALE = 1.3;
const PLAYER_RADIUS = 9;
const TYPE_ADVANTAGE = {
  Fuego: { Planta: 1.7, Agua: .7 },
  Agua: { Fuego: 1.7, Roca: 1.2 },
  Eléctrico: { Agua: 1.8, Roca: .8 },
  Planta: { Agua: 1.6, Fuego: .7 },
  Roca: { Fuego: 1.4, Eléctrico: 1.2 },
  Fantasma: { Psíquico: 1.5, Normal: .8 },
  Psíquico: { Fantasma: .8 }
};

function freshState(name, outfit, starter, seed) {
  const companion = {
    id: makeId(),
    key: starter,
    level: 1,
    xp: 0,
    hp: SPECIES[starter].maxHp,
    maxHp: SPECIES[starter].maxHp,
    assignment: "companion",
    capturedAt: Date.now()
  };
  return {
    schemaVersion: 1,
    name,
    outfit,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    player: { x: 0, y: 0, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, facing: "down", level: 1, xp: 0 },
    resources: { wood: 12, stone: 8, ore: 3, herb: 5, berries: 14, crystal: 0, pokeball: 4, potion: 2, plank: 6, bridge: 0 },
    pokemon: [companion],
    activePokemonId: companion.id,
    tools: { axe: 0, pickaxe: 0 },
    progress: {
      bridges: 0,
      unlockedBiomes: ["forest", "meadow"],
      visitedBiomes: ["forest"],
      collectedNodes: 0,
      captured: 0,
      crafted: 0,
      structures: 0,
      bossesDefeated: 0,
      bossesSeen: [],
      totalXp: 0,
      deaths: 0
    },
    gameSeconds: 0,
    day: 1,
    selectedTool: "hand",
    world: createWorld(seed),
    wild: [],
    randomSeed: seed,
    placement: null
  };
}

function normalizeState(data, save) {
  if (!data || data.schemaVersion !== 1 || !data.player || !Array.isArray(data.pokemon) || !data.resources) {
    throw new Error("La partida guardada no tiene un formato válido.");
  }
  const player = { hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, x: 0, y: 0, facing: "down", level: 1, xp: 0, ...data.player };
  const progress = {
    bridges: 0, unlockedBiomes: ["forest", "meadow"], visitedBiomes: ["forest"], collectedNodes: 0,
    captured: 0, crafted: 0, structures: 0, bossesDefeated: 0, bossesSeen: [], totalXp: 0, deaths: 0,
    ...data.progress
  };
  return {
    ...data,
    name: save.name,
    outfit: data.outfit || "explorer",
    player,
    resources: { wood: 0, stone: 0, ore: 0, herb: 0, berries: 0, crystal: 0, pokeball: 0, potion: 0, plank: 0, bridge: 0, ...data.resources },
    pokemon: data.pokemon.filter(pokemon => SPECIES[pokemon.key]).map(pokemon => ({
      ...pokemon, hp: pokemon.hp ?? pokemon.maxHp ?? SPECIES[pokemon.key].maxHp,
      maxHp: pokemon.maxHp ?? SPECIES[pokemon.key].maxHp, assignment: pokemon.assignment || "companion"
    })),
    activePokemonId: data.activePokemonId,
    tools: { axe: 0, pickaxe: 0, ...data.tools },
    progress,
    gameSeconds: Number.isFinite(data.gameSeconds) ? data.gameSeconds : 0,
    day: Number.isFinite(data.day) ? data.day : 1,
    selectedTool: data.selectedTool || "hand",
    world: restoreWorld(data.world, data.randomSeed),
    wild: Array.isArray(data.wild) ? data.wild.filter(wild => SPECIES[wild.species]) : [],
    randomSeed: data.randomSeed || save.seed,
    placement: null
  };
}

function makeWild(key, x, y, random, boss = false, bossName = "") {
  const species = SPECIES[key];
  const level = boss ? 9 : 1 + Math.floor(random() * 3);
  const maxHp = boss ? 230 + level * 10 : species.maxHp + level * 4;
  return {
    id: makeId(), species: key, x, y, level,
    hp: maxHp, maxHp, boss, name: bossName || species.name,
    bossBiome: null, aggro: false, moving: false, nextStep: 1 + random() * 3, nextAttack: .8,
    phase: random() * 100, status: null, hitFlash: 0
  };
}

function typeDamage(attacker, defender) {
  const attackType = (attacker || "Normal").split(" / ")[0];
  const defenderType = (defender || "Normal").split(" / ")[0];
  return TYPE_ADVANTAGE[attackType]?.[defenderType] || 1;
}

export class GameEngine {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false });
    if (!this.context) throw new Error("Este navegador no puede crear el lienzo del juego.");
    this.hooks = hooks;
    this.state = null;
    this.record = null;
    this.settings = null;
    this.keys = new Set();
    this.pointer = null;
    this.visuals = { tick: 0, effects: [], flash: 0 };
    this.elapsed = 0;
    this.wildSpawnTimer = 4;
    this.interactionTimer = 0;
    this.autosaveTimer = 0;
    this.autoAttackTimer = 1.2 * ATTACK_COOLDOWN_SCALE;
    this.attackCooldown = 0;
    this.damageTimer = 0;
    this.toastGateTimer = 0;
    this.lastBiome = null;
    this.previousTime = 0;
    this.animationFrame = 0;
    this.isRunning = false;
    this.paused = false;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("resize", () => this.render());
    window.addEventListener("pagehide", () => this.save(false));
    loadSpeciesAssets();
  }

  setSettings(settings) {
    this.settings = settings;
  }

  challengeBoss() {
    const biomeId = biomeAt(this.state.player.x, this.state.player.y);
    const biome = BIOMES[biomeId];
    if (this.state.player.level < biome.level || this.state.day < 2) {
      this.hooks.toast(`Necesitas nivel ${biome.level} y esperar hasta el día 2.`, "warn");
      return;
    }
    if (this.state.world.defeatedBosses.includes(biomeId)) {
      this.hooks.toast("Ya has liberado esta isla.", "good");
      return;
    }
    if (this.state.wild.some(wild => wild.boss)) {
      this.hooks.toast("Primero derrota al guardián que ya está en la isla.", "warn");
      return;
    }
    const speciesByBiome = { forest: "bulbasaur", meadow: "charmander", beach: "squirtle", mountain: "geodude", cave: "gastly", special: "abra" };
    const angle = Math.random() * Math.PI * 2;
    const boss = makeWild(speciesByBiome[biomeId], this.state.player.x + Math.cos(angle) * 172, this.state.player.y + Math.sin(angle) * 172, Math.random, true, biome.boss);
    boss.bossBiome = biomeId;
    this.state.wild.push(boss);
    if (!this.state.progress.bossesSeen.includes(biomeId)) this.state.progress.bossesSeen.push(biomeId);
    this.hooks.toast(`¡${biome.boss} te desafía!`, "warn");
    this.hooks.sound("attack");
  }

  start(saveRecord, options) {
    this.record = saveRecord;
    this.state = options
      ? freshState(options.name, options.outfit, options.starter, options.seed)
      : normalizeState(saveRecord.data, saveRecord);
    this.state.player.level = levelForXp(this.state.player.xp);
    this.state.day = Math.max(1, Math.floor(this.state.gameSeconds / DAY_SECONDS) + 1);
    this.lastBiome = biomeAt(this.state.player.x, this.state.player.y);
    this.isRunning = true;
    this.previousTime = performance.now();
    this.keys.clear();
    this.render();
    this.hooks.onStart(this.state);
    if (options) this.save(false);
    this.animationFrame = requestAnimationFrame(time => this.frame(time));
    this.autosaveTimer = 0;
  }

  stop() {
    this.isRunning = false;
    cancelAnimationFrame(this.animationFrame);
    this.keys.clear();
  }

  frame(time) {
    if (!this.isRunning) return;
    const dt = Math.min(.05, Math.max(0, (time - this.previousTime) / 1000));
    this.previousTime = time;
    this.elapsed += dt;
    this.visuals.tick += dt * 60;
    if (!this.paused) this.update(dt);
    this.render();
    this.animationFrame = requestAnimationFrame(next => this.frame(next));
  }

  update(dt) {
    if (!this.state) return;
    const state = this.state;
    state.gameSeconds += dt;
    state.player.stamina = Math.min(state.player.maxStamina, state.player.stamina + dt * (this.companion?.key === "pikachu" ? 11 : 7));
    for (const node of state.world.nodes) {
      if (node.hp <= 0 && node.respawnAt > 0 && state.gameSeconds >= node.respawnAt) {
        node.hp = node.maxHp;
        node.respawnAt = 0;
      }
    }
    if (state.player.hp < state.player.maxHp && !state.wild.some(wild => wild.aggro)) {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + dt * .38);
    }

    this.updateMovement(dt);
    this.updateWild(dt);
    this.updateStatus(dt);
    this.updateProduction();
    this.updateBiome();
    this.wildSpawnTimer -= dt;
    if (this.wildSpawnTimer <= 0) {
      this.spawnWild();
      this.wildSpawnTimer = 13 + Math.random() * 9;
    }
    this.autosaveTimer += dt;
    this.interactionTimer += dt;
    this.damageTimer = Math.max(0, this.damageTimer - dt);
    this.autoAttackTimer = Math.max(0, this.autoAttackTimer - dt);
    this.toastGateTimer = Math.max(0, this.toastGateTimer - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.autosaveTimer >= 12) {
      this.autosaveTimer = 0;
      this.save(false);
    }
    this.hooks.onHud(this.state);
  }

  updateMovement(dt) {
    const up = this.isHeld("up");
    const down = this.isHeld("down");
    const left = this.isHeld("left");
    const right = this.isHeld("right");
    const dx = (right ? 1 : 0) - (left ? 1 : 0);
    const dy = (down ? 1 : 0) - (up ? 1 : 0);
    if (!dx && !dy) {
      this.state.player.moving = false;
      return;
    }
    const magnitude = Math.hypot(dx, dy);
    const speed = 138 * (this.state.player.stamina < 5 ? .68 : 1);
    const stepX = dx / magnitude * speed * dt;
    const stepY = dy / magnitude * speed * dt;
    const player = this.state.player;
    const nextX = player.x + stepX;
    const nextY = player.y + stepY;
    let blocked = null;
    if (!isBlocked(this.state.world, nextX, player.y, PLAYER_RADIUS, this.state)) player.x = nextX;
    else blocked = isBlocked(this.state.world, nextX, player.y, PLAYER_RADIUS, this.state);
    if (!isBlocked(this.state.world, player.x, nextY, PLAYER_RADIUS, this.state)) player.y = nextY;
    else blocked = blocked || isBlocked(this.state.world, player.x, nextY, PLAYER_RADIUS, this.state);
    if (blocked === "gate" && this.toastGateTimer <= 0) {
      this.toastGateTimer = 1.5;
      const region = biomeAt(nextX, nextY);
      this.hooks.toast(`Isla bloqueada: nivel ${BIOMES[region].level} y ${this.state.progress.bridges + 1} ${this.state.progress.bridges === 0 ? "puente" : "puentes"} necesarios.`, "warn");
    }
    player.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
    player.moving = true;
    if (this.state.companion) {
      const companion = this.state.companion;
      companion.hp = Math.min(companion.maxHp, companion.hp + dt * .4);
    }
  }

  isHeld(direction) {
    const configured = this.settings?.controls?.[direction];
    return this.keys.has(direction) || (configured && this.keys.has(configured.toLowerCase()));
  }

  updateWild(dt) {
    const player = this.state.player;
    for (const wild of this.state.wild) {
      wild.phase += dt * 60;
      if (wild.status && wild.status.until > this.elapsed) {
        wild.status.timer += dt;
        if (wild.status.timer >= 1) {
          wild.status.timer = 0;
          wild.hp = Math.max(0, wild.hp - wild.status.damage);
          this.addEffect("hit", wild.x, wild.y - 20);
        }
      } else {
        wild.status = null;
      }
      if (wild.hp <= 0) {
        this.defeatWild(wild);
        continue;
      }
      const distance = Math.hypot(player.x - wild.x, player.y - wild.y);
      if (wild.boss) wild.aggro = true;
      if (!wild.aggro) {
        wild.nextStep -= dt;
        wild.moving = wild.nextStep > .7 && wild.nextStep < 2;
        if (wild.nextStep <= 0) {
          const angle = Math.random() * Math.PI * 2;
          wild.x += Math.cos(angle) * 27;
          wild.y += Math.sin(angle) * 27;
          wild.nextStep = 3 + Math.random() * 3;
        }
        continue;
      }
      if (distance > (wild.boss ? 250 : 170)) {
        if (!wild.boss) wild.aggro = false;
        continue;
      }
      if (distance > 47) {
        const speed = wild.boss ? 47 : 40;
        const x = wild.x + ((player.x - wild.x) / distance) * speed * dt;
        const y = wild.y + ((player.y - wild.y) / distance) * speed * dt;
        if (!isBlocked(this.state.world, x, y, 7, this.state)) {
          wild.x = x;
          wild.y = y;
        }
        wild.moving = true;
      } else {
        wild.moving = false;
        wild.nextAttack -= dt;
        if (wild.nextAttack <= 0) {
          wild.nextAttack = wild.boss ? 1.35 : 2.2;
          this.hurtPlayer(wild.boss ? 15 : 7 + wild.level, wild);
        }
      }
    }
    this.state.wild = this.state.wild.filter(wild => wild.hp > 0);
  }

  updateStatus(dt) {
    if (!this.state.companion) return;
    if (this.autoAttackTimer > 0) return;
    const target = this.state.wild
      .filter(wild => wild.aggro && Math.hypot(wild.x - this.state.player.x, wild.y - this.state.player.y) < (wild.boss ? 150 : 115))
      .sort((a, b) => distanceTo(this.state.player, a) - distanceTo(this.state.player, b))[0];
    if (!target) return;
    const partner = this.state.companion;
    const species = SPECIES[partner.key];
    const defender = SPECIES[target.species];
    const multiplier = typeDamage(species.type, defender.type);
    const damage = Math.max(1, Math.round((species.attack + partner.level * 1.5) * multiplier));
    target.hp -= damage;
    target.hitFlash = .2;
    this.addEffect("spark", target.x, target.y - 9);
    this.autoAttackTimer = 1.15 * ATTACK_COOLDOWN_SCALE;
    this.gainPokemonXp(partner, 2);
    this.hooks.sound("attack");
    if (species.type.startsWith("Fuego") && Math.random() < .28) {
      target.status = { type: "burn", until: this.elapsed + 4, timer: 0, damage: 3 };
      this.hooks.toast(`${species.name} ha aplicado quemadura.`, "good");
    } else if (multiplier > 1) {
      this.hooks.toast(`¡Ataque supereficaz! ×${multiplier.toFixed(1)}`, "good");
    }
  }

  updateProduction() {
    const day = Math.floor(this.state.gameSeconds / DAY_SECONDS) + 1;
    if (day <= this.state.day) return;
    this.state.day = day;
    const buildings = this.state.world.buildings;
    for (const building of buildings) {
      const worker = this.state.pokemon.find(pokemon => pokemon.id === building.workerPokemonId);
      if (building.kind === "farm") {
        const bonus = worker && ["bulbasaur", "ivysaur", "venusaur", "squirtle", "wartortle", "blastoise"].includes(worker.key) ? 5 : 0;
        this.addItem("berries", 4 + bonus, false);
      }
      if (building.kind === "workshop" && worker) {
        this.addItem("plank", 2, false);
        if (worker.key === "charmander" || worker.key === "charmeleon" || worker.key === "charizard") this.addItem("ore", 1, false);
      }
      if (building.kind === "pokecenter") {
        for (const pokemon of this.state.pokemon) pokemon.hp = pokemon.maxHp;
        this.state.player.hp = this.state.player.maxHp;
      }
    }
    if (buildings.some(building => building.kind === "pokecenter")) this.hooks.toast(`Día ${day}: el Centro Pokémon ha curado al equipo.`, "good");
    else this.hooks.toast(`Día ${day}. Tu refugio sigue creciendo.`, "good");
    this.unlockBiomes();
  }

  updateBiome() {
    const biomeId = biomeAt(this.state.player.x, this.state.player.y);
    if (!this.state.progress.unlockedBiomes.includes(biomeId)) return;
    if (this.lastBiome !== biomeId) {
      this.lastBiome = biomeId;
      const biome = BIOMES[biomeId];
      if (!this.state.progress.visitedBiomes.includes(biomeId)) {
        this.state.progress.visitedBiomes.push(biomeId);
        this.hooks.toast(`Descubriste ${biome.name}.`, "good");
        this.awardXp(18);
        this.spawnWild(true);
        this.maybeSpawnBoss(biomeId);
      }
    }
  }

  unlockBiomes() {
    const bridgeRequirements = { beach: 1, mountain: 2, cave: 3, special: 4 };
    for (const [id, biome] of Object.entries(BIOMES)) {
      if (this.state.player.level < biome.level || this.state.progress.bridges < (bridgeRequirements[id] || 0)) continue;
      if (!this.state.progress.unlockedBiomes.includes(id)) {
        this.state.progress.unlockedBiomes.push(id);
        this.hooks.toast(`¡Se abrió el camino a ${biome.island}!`, "good");
      }
    }
  }

  maybeSpawnBoss(biomeId) {
    const biome = BIOMES[biomeId];
    if (this.state.day < 2 || this.state.world.defeatedBosses.includes(biomeId) ||
      this.state.progress.bossesSeen.includes(biomeId)) return;
    this.state.progress.bossesSeen.push(biomeId);
    const speciesByBiome = { forest: "bulbasaur", meadow: "charmander", beach: "squirtle", mountain: "geodude", cave: "gastly", special: "abra" };
    const angle = Math.random() * Math.PI * 2;
    const distance = 172;
    const boss = makeWild(speciesByBiome[biomeId], this.state.player.x + Math.cos(angle) * distance, this.state.player.y + Math.sin(angle) * distance, Math.random, true, biome.boss);
    boss.bossBiome = biomeId;
    this.state.wild.push(boss);
    this.hooks.toast(`¡${biome.boss} ha aparecido!`, "warn");
  }

  spawnWild(nearby = false) {
    if (!this.state || this.state.wild.filter(wild => !wild.boss).length >= 5) return;
    const biomeId = biomeAt(this.state.player.x, this.state.player.y);
    if (!this.state.progress.unlockedBiomes.includes(biomeId)) return;
    const candidates = BIOMES[biomeId].wild.filter(key => SPECIES[key]);
    if (!candidates.length) return;
    const seed = (this.state.randomSeed + Math.floor(this.elapsed * 41) + this.state.wild.length * 971) >>> 0;
    const random = randomFrom(seed);
    const weighted = candidates.map(key => {
      const rarity = SPECIES[key].rarity;
      const base = { Común: 5, "Poco común": 3, Raro: 1.5, Épico: .5 }[rarity] || 1;
      return { key, weight: this.companion?.key === "abra" && (rarity === "Raro" || rarity === "Épico") ? base * 2.4 : base };
    });
    const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
    let roll = random() * totalWeight;
    let key = weighted[0].key;
    for (const item of weighted) {
      roll -= item.weight;
      if (roll <= 0) {
        key = item.key;
        break;
      }
    }
    const angle = random() * Math.PI * 2;
    const distance = nearby ? 205 : 260 + random() * 140;
    let x = this.state.player.x + Math.cos(angle) * distance;
    let y = this.state.player.y + Math.sin(angle) * distance;
    if (biomeAt(x, y) !== biomeId) {
      x = this.state.player.x + Math.cos(angle) * 85;
      y = this.state.player.y + Math.sin(angle) * 85;
    }
    this.state.wild.push(makeWild(key, x, y, random));
  }

  hurtPlayer(amount, attacker) {
    if (this.damageTimer > 0) return;
    const defender = this.state.companion ? SPECIES[this.state.companion.key] : { type: "Normal" };
    const attackerSpecies = SPECIES[attacker.species];
    let damage = Math.round(amount * typeDamage(attackerSpecies.type, defender.type));
    if (this.state.pokemon.some(pokemon => pokemon.key === "blastoise")) damage = Math.ceil(damage * .8);
    this.state.player.hp = Math.max(0, this.state.player.hp - damage);
    this.state.player.stamina = Math.max(0, this.state.player.stamina - 4);
    this.damageTimer = .65;
    this.visuals.flash = .18;
    this.addEffect("hit", this.state.player.x, this.state.player.y - 19);
    this.hooks.toast(`${attacker.name} te ha golpeado (-${damage} HP).`, "warn");
    this.hooks.sound("hurt");
    if (this.state.player.hp <= 0) this.respawn();
  }

  respawn() {
    const loss = Math.ceil(Object.entries(this.state.resources).reduce((sum, [key, amount]) => key === "capacity" ? sum : sum + amount, 0) * .06);
    let remaining = loss;
    for (const key of ["berries", "wood", "stone", "herb", "ore"]) {
      const removed = Math.min(this.state.resources[key], remaining);
      this.state.resources[key] -= removed;
      remaining -= removed;
      if (!remaining) break;
    }
    this.state.player.x = 0;
    this.state.player.y = 0;
    this.state.player.hp = this.state.player.maxHp;
    this.state.player.stamina = this.state.player.maxStamina;
    for (const pokemon of this.state.pokemon) pokemon.hp = pokemon.maxHp;
    this.state.progress.deaths++;
    this.lastBiome = "forest";
    this.hooks.toast("Te has recuperado en tu refugio. El equipo está a salvo.", "warn");
  }

  interact() {
    if (!this.state) return;
    const target = this.getInteractionTarget(84);
    if (!target) {
      this.hooks.toast("No hay nada cerca con lo que interactuar.");
      return;
    }
    if (target.kind === "node") this.hitNode(target.item);
    else if (target.kind === "wild") this.capture(target.item);
    else if (target.kind === "building") this.useBuilding(target.item);
  }

  getInteractionTarget(maxDistance) {
    const player = this.state.player;
    const candidates = [];
    const node = nearestNode(this.state.world, player.x, player.y, maxDistance);
    if (node) candidates.push({ kind: "node", item: node.node, distance: node.distance });
    for (const wild of this.state.wild) {
      const distance = Math.hypot(wild.x - player.x, wild.y - player.y);
      if (distance < maxDistance) candidates.push({ kind: "wild", item: wild, distance });
    }
    for (const building of this.state.world.buildings) {
      const distance = Math.hypot(building.x - player.x, building.y - player.y);
      if (distance < maxDistance) candidates.push({ kind: "building", item: building, distance });
    }
    candidates.sort((a, b) => a.distance - b.distance);
    return candidates[0] || null;
  }

  hitNode(node) {
    const definition = RESOURCE_NODES[node.kind];
    const tool = this.state.selectedTool;
    const partner = this.state.companion;
    let power = 1 + (this.state.tools[tool] || 0);
    if (definition.tool !== "hand" && tool !== definition.tool && tool !== "hand") {
      this.hooks.toast(`Usa ${definition.tool === "axe" ? "el hacha" : "el pico"} para ${definition.name.toLowerCase()}.`, "warn");
      return;
    }
    if ((definition.tool === "axe" || definition.tool === "pickaxe") && tool === "hand") {
      this.hooks.toast(`Selecciona ${definition.tool === "axe" ? "el hacha" : "el pico"} para recoger este recurso.`, "warn");
      return;
    }
    const geodudeMining = partner?.key === "geodude" && ["rock", "ore"].includes(node.kind);
    if (this.state.player.stamina < 2 && !geodudeMining) {
      this.hooks.toast("Necesitas un momento para recuperar energía.", "warn");
      return;
    }
    if (!geodudeMining) this.state.player.stamina -= 2;
    if ((node.kind === "rock" || node.kind === "ore") && partner?.key === "geodude") power += 1;
    if (node.kind === "ore" && partner?.key === "charmander") power += 1;
    if ((node.kind === "grass" || node.kind === "bush") && partner && ["bulbasaur", "ivysaur", "venusaur"].includes(partner.key)) power += 1;
    node.hp = Math.max(0, node.hp - power);
    this.addEffect("hit", node.x, node.y - 15);
    if (node.hp > 0) return;
    const range = definition.amount;
    const seed = (this.state.randomSeed + Math.floor(this.elapsed * 7919) + this.state.progress.collectedNodes * 919) >>> 0;
    const random = randomFrom(seed);
    let amount = range[0] + Math.floor(random() * (range[1] - range[0] + 1));
    if (partner?.key === "bulbasaur" && (node.kind === "grass" || node.kind === "bush")) amount *= 2;
    if (partner?.key === "geodude" && ["rock", "ore"].includes(node.kind)) amount += 1;
    if (partner?.key === "eevee") amount += 1;
    if (partner?.key === "oddish" && node.kind === "grass" && random() < .35) amount++;
    if (partner?.key === "meowth" && random() < .3) amount++;
    this.addItem(definition.drop, amount);
    this.gainPokemonXp(partner, definition.xp);
    this.awardXp(definition.xp);
    this.state.progress.collectedNodes++;
    node.respawnAt = this.state.gameSeconds + 120;
    this.hooks.sound("collect");
    this.addEffect("xp", node.x, node.y - 18, `+${definition.xp} EXP`);
    this.hooks.toast(`+${amount} ${RESOURCE[definition.drop].name}`, "good");
  }

  capture(wild) {
    if (wild.boss) {
      this.hooks.toast("Los guardianes no se capturan: enfréntate a ellos para liberar la isla.", "warn");
      return;
    }
    if (this.state.resources.pokeball < 1) {
      this.hooks.toast("No tienes Poké Balls. Fabrica algunas en el menú de crafteo.", "warn");
      return;
    }
    if (wild.hp > wild.maxHp * .48) {
      this.hooks.toast("Debilítalo un poco más antes de lanzarle una Poké Ball.", "warn");
      return;
    }
    if (this.state.pokemon.length >= 24) {
      this.hooks.toast("Tu equipo está lleno. Libera espacio en la Pokédex.", "warn");
      return;
    }
    this.state.resources.pokeball--;
    const species = SPECIES[wild.species];
    const healthFactor = 1 - wild.hp / wild.maxHp;
    const rarityFactor = { Común: .89, "Poco común": .73, Raro: .6, Épico: .48 }[species.rarity] || .7;
    const chance = Math.min(.98, rarityFactor + healthFactor * .3);
    const random = randomFrom((this.state.randomSeed + Math.floor(this.elapsed * 5000) + species.id * 81) >>> 0);
    if (random() > chance) {
      this.addEffect("capture", wild.x, wild.y);
      wild.aggro = true;
      this.hooks.toast(`${species.name} se ha escapado de la Poké Ball.`, "warn");
      return;
    }
    const pokemon = {
      id: makeId(), key: wild.species, level: Math.max(1, this.state.player.level - 1), xp: 0,
      hp: species.maxHp, maxHp: species.maxHp, assignment: "companion", capturedAt: Date.now()
    };
    this.state.pokemon.push(pokemon);
    this.state.progress.captured++;
    this.state.wild = this.state.wild.filter(item => item.id !== wild.id);
    this.addEffect("capture", wild.x, wild.y);
    this.awardXp(25);
    if (!this.state.activePokemonId) this.state.activePokemonId = pokemon.id;
    this.hooks.toast(`¡${species.name} se unió a tu equipo!`, "good");
    this.hooks.sound("capture");
    this.hooks.onCapture(pokemon);
  }

  attack() {
    if (this.attackCooldown > 0) return;
    this.attackCooldown = .28 * ATTACK_COOLDOWN_SCALE;
    const player = this.state.player;
    const wild = this.state.wild
      .filter(item => Math.hypot(item.x - player.x, item.y - player.y) < 100)
      .sort((a, b) => distanceTo(player, a) - distanceTo(player, b))[0];
    if (wild) {
      wild.aggro = true;
      const species = this.state.companion ? SPECIES[this.state.companion.key] : null;
      const multiplier = species ? typeDamage(species.type, SPECIES[wild.species].type) : 1;
      const damage = Math.max(2, Math.round((9 + player.level * 2 + (this.state.tools[this.state.selectedTool] || 0) * 4) * multiplier));
      wild.hp = Math.max(0, wild.hp - damage);
      wild.hitFlash = .2;
      this.addEffect("hit", wild.x, wild.y - 13);
      if (species?.type.startsWith("Fuego") && Math.random() < .16) {
        wild.status = { type: "burn", until: this.elapsed + 4, timer: 0, damage: 2 };
      }
      if (multiplier > 1) this.hooks.toast(`¡Supereficaz! ${damage} de daño.`, "good");
      else this.hooks.toast(`Golpe: ${damage} de daño.`, "good");
      this.hooks.sound("attack");
      return;
    }
    const node = nearestNode(this.state.world, player.x, player.y, 74);
    if (node) this.hitNode(node.node);
    else this.addEffect("spark", player.x, player.y - 18);
  }

  useBuilding(building) {
    if (building.kind === "house") {
      this.state.player.hp = this.state.player.maxHp;
      this.state.player.stamina = this.state.player.maxStamina;
      this.state.pokemon.forEach(pokemon => pokemon.hp = pokemon.maxHp);
      this.hooks.toast("Has descansado. Todo tu equipo está al máximo.", "good");
    } else if (building.kind === "pokecenter") {
      this.state.pokemon.forEach(pokemon => pokemon.hp = pokemon.maxHp);
      this.state.player.hp = this.state.player.maxHp;
      this.hooks.toast("¡Tu equipo ha recuperado toda su salud!", "good");
    } else if (building.kind === "farm") {
      this.addItem("berries", 2);
      this.hooks.toast("Recogiste bayas maduras de la granja.", "good");
    } else {
      this.hooks.toast(`${building.name}: ${building.effect}`, "good");
    }
  }

  placeBuilding(worldX, worldY) {
    const buildingDef = BUILDINGS.find(building => building.id === this.state.placement);
    if (!buildingDef) return;
    if (Math.hypot(worldX - this.state.player.x, worldY - this.state.player.y) > 260) {
      this.hooks.toast("Coloca la estructura cerca de ti.", "warn");
      return;
    }
    if (this.state.world.buildings.some(building => Math.hypot(worldX - building.x, worldY - building.y) < 62)) {
      this.hooks.toast("Deja más espacio entre las estructuras.", "warn");
      return;
    }
    if (this.state.world.nodes.some(node => node.hp > 0 && Math.hypot(worldX - node.x, worldY - node.y) < 38)) {
      this.hooks.toast("El terreno está ocupado. Busca un claro.", "warn");
      return;
    }
    if (this.hasResourceCost(buildingDef.cost).length) {
      this.state.placement = null;
      this.hooks.toast("Te faltan materiales para construir.", "warn");
      return;
    }
    this.spendCost(buildingDef.cost);
    const building = { id: makeId(), kind: buildingDef.id, name: buildingDef.name, effect: buildingDef.effect, x: Math.round(worldX / 16) * 16, y: Math.round(worldY / 16) * 16 };
    this.state.world.buildings.push(building);
    this.state.progress.structures++;
    this.state.placement = null;
    if (building.kind === "storage") this.state.resources.capacity = (this.state.resources.capacity || 180) + 160;
    this.awardXp(20);
    this.hooks.sound("build");
    this.hooks.toast(`${building.name} construida.`, "good");
    this.hooks.onHud(this.state);
  }

  craft(recipeId) {
    const recipe = RECIPES.find(item => item.id === recipeId);
    if (!recipe) return;
    if (this.state.player.level < recipe.unlock) {
      this.hooks.toast(`Desbloquea esta receta al nivel ${recipe.unlock}.`, "warn");
      return;
    }
    if (recipe.tool && this.state.tools[recipe.tool] >= recipe.level) {
      this.hooks.toast("Ya tienes esta mejora.", "warn");
      return;
    }
    const missing = this.hasResourceCost(recipe.cost);
    if (missing.length) {
      this.hooks.toast(`Te falta: ${missing.join(", ")}.`, "warn");
      return;
    }
    this.spendCost(recipe.cost);
    if (recipe.tool) this.state.tools[recipe.tool] = recipe.level;
    for (const [item, amount] of Object.entries(recipe.output || {})) this.addItem(item, amount, false);
    if (recipe.id === "bridge") {
      this.state.progress.bridges++;
      this.unlockBiomes();
      const next = Object.entries(BIOMES).find(([id]) => !this.state.progress.unlockedBiomes.includes(id));
      this.hooks.toast(next ? `Puente construido. El camino a ${BIOMES[next[0]].island} está abierto.` : "Puente construido.", "good");
    } else {
      this.hooks.toast(`${recipe.name} fabricado.`, "good");
    }
    this.hooks.sound("collect");
    this.state.progress.crafted++;
    this.awardXp(7);
    this.hooks.onHud(this.state);
    this.hooks.onPanelRefresh();
  }

  startBuilding(buildingId) {
    const building = BUILDINGS.find(item => item.id === buildingId);
    if (!building) return;
    const missing = this.hasResourceCost(building.cost);
    if (missing.length) {
      this.hooks.toast(`Te falta: ${missing.join(", ")}.`, "warn");
      return;
    }
    this.state.placement = buildingId;
    this.hooks.toast(`Haz clic en un claro cercano para colocar ${building.name.toLowerCase()}.`);
    this.hooks.onPlacement();
  }

  assignPokemon(pokemonId, buildingId) {
    const pokemon = this.state.pokemon.find(item => item.id === pokemonId);
    if (!pokemon) return;
    const building = this.state.world.buildings.find(item => item.id === buildingId);
    if (!building) {
      const previousBuilding = this.state.world.buildings.find(item => item.workerPokemonId === pokemon.id);
      if (previousBuilding) delete previousBuilding.workerPokemonId;
      pokemon.assignment = "companion";
      if (this.state.activePokemonId === pokemon.id || !this.state.activePokemonId) this.state.activePokemonId = this.state.pokemon.find(item => item.id !== pokemon.id && item.assignment === "companion")?.id || pokemon.id;
      this.hooks.toast(`${SPECIES[pokemon.key].name} vuelve a acompañarte.`, "good");
    } else {
      if (this.state.pokemon.some(item => item.id !== pokemon.id && item.assignment === buildingId)) {
        this.hooks.toast("Ya hay un Pokémon trabajando en esta estructura.", "warn");
        return;
      }
      const previousBuilding = this.state.world.buildings.find(item => item.workerPokemonId === pokemon.id);
      if (previousBuilding) delete previousBuilding.workerPokemonId;
      if (pokemon.id === this.state.activePokemonId) {
        const next = this.state.pokemon.find(item => item.id !== pokemon.id && item.assignment === "companion");
        if (next) this.state.activePokemonId = next.id;
        else this.state.activePokemonId = null;
      }
      pokemon.assignment = buildingId;
      building.workerPokemonId = pokemon.id;
      this.hooks.toast(`${SPECIES[pokemon.key].name} trabajará en ${building.name}.`, "good");
    }
    this.hooks.onHud(this.state);
    this.hooks.onPanelRefresh();
  }

  setCompanion(pokemonId) {
    const pokemon = this.state.pokemon.find(item => item.id === pokemonId);
    if (!pokemon) return;
    const previous = this.state.pokemon.find(item => item.id === this.state.activePokemonId);
    if (previous) previous.assignment = "companion";
    if (pokemon.assignment !== "companion") {
      const building = this.state.world.buildings.find(item => item.id === pokemon.assignment);
      if (building) delete building.workerPokemonId;
    }
    pokemon.assignment = "companion";
    this.state.activePokemonId = pokemon.id;
    this.hooks.toast(`${SPECIES[pokemon.key].name} te acompaña ahora.`, "good");
    this.hooks.onHud(this.state);
    this.hooks.onPanelRefresh();
  }

  evolve(pokemonId) {
    const pokemon = this.state.pokemon.find(item => item.id === pokemonId);
    if (!pokemon) return;
    const species = SPECIES[pokemon.key];
    const evolution = species.evolutions?.find(item => pokemon.level >= item.level && SPECIES[item.id]);
    if (!evolution) {
      this.hooks.toast(`${species.name} todavía no puede evolucionar.`, "warn");
      return;
    }
    const nextSpecies = SPECIES[evolution.id];
    const oldName = species.name;
    pokemon.key = evolution.id;
    pokemon.maxHp = nextSpecies.maxHp + Math.max(0, pokemon.level - 1) * 3;
    pokemon.hp = pokemon.maxHp;
    this.visuals.flash = .72;
    this.hooks.toast(`¡${oldName} evolucionó a ${nextSpecies.name}!`, "good");
    this.hooks.sound("evolve");
    this.hooks.onEvolution(pokemon, nextSpecies);
    this.hooks.onHud(this.state);
    this.hooks.onPanelRefresh();
  }

  addItem(item, amount, notify = true) {
    if (!RESOURCE[item] || amount <= 0) return 0;
    const capacity = this.state.resources.capacity || 180;
    const used = Object.entries(this.state.resources).reduce((sum, [key, count]) => key === "capacity" ? sum : sum + count, 0);
    const added = Math.max(0, Math.min(Math.floor(amount), capacity - used));
    this.state.resources[item] = (this.state.resources[item] || 0) + added;
    if (added < amount && notify) this.hooks.toast("Mochila llena: construye un almacén para ampliar su capacidad.", "warn");
    if (notify) this.hooks.onHud(this.state);
    return added;
  }

  hasResourceCost(cost) {
    return Object.entries(cost).filter(([item, amount]) => (this.state.resources[item] || 0) < amount)
      .map(([item]) => RESOURCE[item]?.name || item);
  }

  spendCost(cost) {
    for (const [item, amount] of Object.entries(cost)) this.state.resources[item] -= amount;
  }

  awardXp(amount) {
    const player = this.state.player;
    player.xp += amount;
    this.state.progress.totalXp += amount;
    const level = levelForXp(player.xp);
    if (level > player.level) {
      player.level = level;
      player.maxHp += 8;
      player.maxStamina += 5;
      player.hp = player.maxHp;
      player.stamina = player.maxStamina;
      this.unlockBiomes();
      this.hooks.onLevelUp(level);
      this.hooks.toast(`¡Nivel ${level}! Aumentaron tu salud y energía.`, "good");
      this.hooks.sound("level");
    }
    this.hooks.onHud(this.state);
  }

  gainPokemonXp(pokemon, amount) {
    if (!pokemon) return;
    pokemon.xp = (pokemon.xp || 0) + amount;
    const level = Math.max(1, Math.floor(Math.sqrt(pokemon.xp / 24)) + 1);
    if (level > pokemon.level) {
      pokemon.level = level;
      const species = SPECIES[pokemon.key];
      pokemon.maxHp += 5;
      pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 10);
      this.hooks.toast(`${species.name} subió al nivel ${level}.`, "good");
      const evolution = species.evolutions?.find(item => item.level <= level && SPECIES[item.id]);
      if (evolution) this.hooks.onEvolutionReady(pokemon, SPECIES[evolution.id]);
    }
  }

  defeatWild(wild) {
    if (wild.boss) {
      const biome = wild.bossBiome || biomeAt(wild.x, wild.y);
      this.state.world.defeatedBosses.push(biome);
      this.state.progress.bossesDefeated++;
      this.addItem("crystal", 6, false);
      this.addItem("ore", 10, false);
      this.awardXp(120);
      this.visuals.flash = .65;
      this.hooks.toast(`¡Jefe derrotado! Recompensa: 6 cristales y 10 minerales.`, "good");
      this.state.wild = this.state.wild.filter(item => item.id !== wild.id);
      return;
    }
    this.addItem(SPECIES[wild.species].drop, 2, false);
    this.awardXp(18 + wild.level * 2);
    this.gainPokemonXp(this.state.companion, 14);
    this.addEffect("xp", wild.x, wild.y, "+ EXP");
    this.hooks.toast(`${SPECIES[wild.species].name} se retiró.`, "good");
    this.state.wild = this.state.wild.filter(item => item.id !== wild.id);
  }

  addEffect(kind, x, y, text) {
    this.visuals.effects.push({ kind, x, y, text, at: performance.now(), duration: kind === "xp" ? 1150 : 360 });
  }

  get companion() {
    return this.state?.pokemon.find(pokemon => pokemon.id === this.state.activePokemonId) || null;
  }

  getInteractionLabel() {
    const target = this.getInteractionTarget(84);
    if (!target) return "";
    if (target.kind === "node") return `${RESOURCE_NODES[target.item.kind].name} · ${this.state.selectedTool === RESOURCE_NODES[target.item.kind].tool ? "Recolectar" : "Cambiar herramienta"}`;
    if (target.kind === "wild") return target.item.boss ? "Guardián · atacar con ESPACIO" : target.item.hp < target.item.maxHp * .48 ? "Pokémon debilitado · lanzar Poké Ball" : "Pokémon salvaje · debilítalo con ESPACIO";
    return `${target.item.name} · interactuar`;
  }

  render() {
    if (!this.state) return;
    this.state.clock = (this.state.gameSeconds % DAY_SECONDS) / DAY_SECONDS;
    this.camera = drawWorld(this.context, this.canvas, this.state, this.state.world, this.visuals, this.elapsed, this.settings?.resolution);
  }

  save(notify = true) {
    if (!this.state || !this.record) return;
    try {
      this.record = saveGame({ ...this.record, data: this.state, name: this.state.name });
      if (notify) this.hooks.toast("Partida guardada.", "good");
      this.hooks.onSaved();
    } catch (error) {
      console.error("No se pudo guardar la partida.", error);
      this.hooks.toast(`Error al guardar: ${error.message}`, "warn");
    }
  }

  handlePointerDown(event) {
    if (event.button !== 0 || !this.state || !this.state.placement) return;
    const rect = this.canvas.getBoundingClientRect();
    const worldX = this.camera.x + (event.clientX - rect.left);
    const worldY = this.camera.y + (event.clientY - rect.top);
    this.placeBuilding(worldX, worldY);
  }

  handleKeyDown(event) {
    if (!this.state || !this.isRunning) return;
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
    const key = event.key.toLowerCase();
    if (key === "s" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      this.save(true);
      return;
    }
    if (this.paused) {
      if (key === "escape") this.hooks.onPause();
      return;
    }
    if (key === "escape" && this.state.placement) {
      this.state.placement = null;
      this.hooks.toast("Colocación cancelada.");
      return;
    }
    const directions = { arrowup: "up", arrowdown: "down", arrowleft: "left", arrowright: "right" };
    if (directions[key]) {
      event.preventDefault();
      this.keys.add(directions[key]);
      return;
    }
    if (["w", "a", "s", "d", " "].includes(key)) event.preventDefault();
    const isNew = !this.keys.has(key);
    this.keys.add(key);
    if (!isNew) return;
    if (key === "escape") {
      this.hooks.onPause();
    } else if (key === (this.settings?.controls?.interact || "e").toLowerCase()) {
      this.interact();
    } else if (key === " " || key === "f") {
      this.attack();
    } else if (key === "i") this.hooks.onPanel("inventory");
    else if (key === "p") this.hooks.onPanel("pokemon");
    else if (key === "m") this.hooks.onPanel("map");
    else if (key === "c") this.hooks.onPanel("crafting");
    else if (key === "b") this.hooks.onPanel("building");
    else if (key === "j") this.hooks.onPanel("journal");
    else if (key === "1") this.selectTool("hand");
    else if (key === "2") this.selectTool("axe");
    else if (key === "3") this.selectTool("pickaxe");
    else if (key === "4") this.selectTool("net");
    else if (key === "5" && this.state.resources.potion) {
      this.state.resources.potion--;
      this.state.player.hp = Math.min(this.state.player.maxHp, this.state.player.hp + 45);
      this.hooks.toast("Has usado una Poción.", "good");
    }
  }

  handleKeyUp(event) {
    this.keys.delete(event.key.toLowerCase());
    if (event.key.startsWith("Arrow")) {
      const direction = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[event.key];
      if (direction) this.keys.delete(direction);
    }
  }

  selectTool(tool) {
    if (!["hand", "axe", "pickaxe", "net"].includes(tool)) return;
    this.state.selectedTool = tool;
    this.hooks.onTool(tool);
    this.hooks.onHud(this.state);
  }

  setDirection(direction, pressed) {
    if (pressed) this.keys.add(direction);
    else this.keys.delete(direction);
  }

  setPaused(paused) {
    this.paused = paused;
    this.keys.clear();
    if (paused && this.state) this.state.player.moving = false;
  }

  dispose() {
    this.stop();
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
  }
}

function distanceTo(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export { xpForNextLevel };
