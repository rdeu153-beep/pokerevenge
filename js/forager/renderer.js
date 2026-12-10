import { BIOMES, RESOURCE_NODES, SPECIES } from "./data.js";
import { TILE_SIZE, WORLD_LIMIT, biomeAt, getTileDecoration } from "./world.js";

const spriteSheets = new Map();
const walkSheets = new Map();
const animations = new Map();
const portraits = new Map();
const NODE_COLORS = {
  tree: ["#604b38", "#6e8f54", "#496e48"],
  driftwood: ["#967654", "#c5a475", "#826748"],
  rock: ["#6e7773", "#aab2a7", "#59625f"],
  ore: ["#59645e", "#8d9c80", "#d3b87c"],
  crystal: ["#53626c", "#94c3b4", "#cad7bf"],
  bush: ["#4c7049", "#83a65a", "#d77d79"],
  grass: ["#5d884f", "#9dbc70", "#c6cb83"]
};

const AVATAR_COLORS = {
  explorer: { coat: "#d8b274", pants: "#536e5d", hat: "#bd9b65" },
  ranger: { coat: "#8db981", pants: "#485f58", hat: "#748e6b" },
  researcher: { coat: "#8eabd1", pants: "#586275", hat: "#687f9b" }
};

export function spriteUrl(species) {
  return `assets/forager/pokemon/${species.portrait}`;
}

export function loadSpeciesAssets() {
  for (const [key, species] of Object.entries(SPECIES)) {
    if (spriteSheets.has(key)) continue;
    const sheet = new Image();
    sheet.src = `assets/forager/sprites/${String(species.id).padStart(4, "0")}-Idle-Anim.png`;
    sheet.onerror = () => {
      spriteSheets.delete(key);
      console.error(`No se pudo cargar el sprite animado de ${species.name}.`);
    };
    spriteSheets.set(key, sheet);
    const walk = new Image();
    walk.src = `assets/forager/sprites/${String(species.id).padStart(4, "0")}-Walk-Anim.png`;
    walk.onerror = () => {
      walkSheets.delete(key);
      console.error(`No se pudo cargar la animación al caminar de ${species.name}.`);
    };
    walkSheets.set(key, walk);
    const portrait = new Image();
    portrait.src = spriteUrl(species);
    portrait.onerror = () => {
      portraits.delete(key);
      console.error(`No se pudo cargar el retrato de ${species.name}.`);
    };
    portraits.set(key, portrait);
    loadAnimationData(key, species);
  }
}

async function loadAnimationData(key, species) {
  const file = String(species.id).padStart(4, "0");
  try {
    const response = await fetch(`assets/forager/sprites/${file}-AnimData.xml`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const document = new DOMParser().parseFromString(await response.text(), "application/xml");
    if (document.querySelector("parsererror")) throw new Error("XML de animación no válido.");
    const result = {};
    for (const animation of Array.from(document.querySelectorAll("AnimData > Anims > Anim"))) {
      const name = animation.querySelector("Name")?.textContent;
      if (name !== "Idle" && name !== "Walk") continue;
      const durations = Array.from(animation.querySelectorAll("Durations > Duration"))
        .map(duration => Number(duration.textContent))
        .filter(duration => Number.isFinite(duration) && duration > 0);
      result[name.toLowerCase()] = {
        row: Number(animation.querySelector("Index")?.textContent || 0),
        frameWidth: Number(animation.querySelector("FrameWidth")?.textContent || 40),
        frameHeight: Number(animation.querySelector("FrameHeight")?.textContent || 40),
        durations
      };
    }
    if (!result.idle || !result.walk) throw new Error("Faltan datos de reposo o movimiento.");
    animations.set(key, result);
  } catch (error) {
    console.error(`No se pudieron leer las animaciones de ${species.name}.`, error);
  }
}

export function getPortrait(key) {
  const image = portraits.get(key);
  return image && image.complete && image.naturalWidth ? image : null;
}

export function resizeCanvas(canvas, context, resolution = "auto") {
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  const deviceRatio = window.devicePixelRatio || 1;
  const ratio = resolution === "low" ? 1 : resolution === "high" ? Math.min(deviceRatio, 2) : Math.min(deviceRatio, 1.5);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.imageSmoothingEnabled = false;
  return { width, height, ratio };
}

function drawTile(context, x, y, tileX, tileY, biomeId, seed) {
  const definition = BIOMES[biomeId];
  const size = TILE_SIZE;
  const variation = getTileDecoration(seed, tileX, tileY);
  const shade = Math.floor(variation.a * 4);
  const base = definition.color;
  context.fillStyle = base;
  context.fillRect(x, y, size + 1, size + 1);
  context.fillStyle = shade % 2 ? "rgba(224,226,169,.045)" : "rgba(12,35,27,.06)";
  context.fillRect(x + Math.floor(variation.b * 22), y + Math.floor(variation.c * 22), 6, 4);

  if (biomeId === "beach") {
    context.fillStyle = `rgba(222,207,149,${.06 + variation.b * .08})`;
    context.fillRect(x + 4 + variation.a * 10, y + 9 + variation.c * 12, 9, 2);
    return;
  }
  if (biomeId === "mountain" || biomeId === "cave") {
    context.fillStyle = `rgba(25,34,32,${.08 + variation.c * .09})`;
    context.fillRect(x + 4 + variation.b * 12, y + 6 + variation.a * 12, 4, 4);
    context.fillStyle = "rgba(224,220,186,.07)";
    context.fillRect(x + 17 + variation.c * 8, y + 20 + variation.b * 6, 7, 2);
    return;
  }
  if (variation.a > .71) {
    context.fillStyle = "rgba(210,223,148,.22)";
    context.fillRect(x + 8 + variation.b * 15, y + 8 + variation.c * 16, 2, 2);
    context.fillRect(x + 2 + variation.c * 24, y + 14 + variation.a * 9, 2, 2);
  }
  if (biomeId === "special" && variation.c > .73) {
    context.fillStyle = "rgba(230,215,145,.2)";
    context.fillRect(x + 9 + variation.b * 12, y + 21, 2, 2);
  }
}

function drawNode(context, node, screenX, screenY, tick, selected) {
  const [shadow, light, dark] = NODE_COLORS[node.kind] || NODE_COLORS.rock;
  const pulse = selected ? 1 + Math.sin(tick * .1) * .09 : 1;
  context.save();
  context.translate(screenX, screenY);
  context.scale(pulse, pulse);
  context.fillStyle = "rgba(18,34,23,.3)";
  context.fillRect(-13, 9, 27, 5);
  context.fillStyle = shadow;
  if (node.kind === "tree") {
    context.fillRect(-3, -1, 7, 18);
    context.fillStyle = dark;
    context.fillRect(-15, -20, 30, 21);
    context.fillStyle = light;
    context.fillRect(-11, -25, 23, 16);
    context.fillRect(-19, -14, 11, 12);
    context.fillRect(7, -13, 12, 13);
    context.fillStyle = shadow;
    context.fillRect(-10, -11, 6, 3);
    context.fillRect(6, -19, 3, 5);
  } else if (node.kind === "rock" || node.kind === "ore" || node.kind === "crystal") {
    context.fillRect(-12, -9, 24, 18);
    context.fillRect(-8, -14, 17, 7);
    context.fillStyle = light;
    context.fillRect(-7, -10, 7, 4);
    context.fillRect(3, -5, 6, 3);
    context.fillStyle = dark;
    context.fillRect(-4, 3, 14, 4);
    if (node.kind === "ore" || node.kind === "crystal") {
      context.fillStyle = node.kind === "ore" ? "#d9c078" : "#b8d9cf";
      context.fillRect(2, -11, 4, 5);
      context.fillRect(-5, -4, 3, 4);
    }
  } else if (node.kind === "bush") {
    context.fillRect(-13, -5, 26, 13);
    context.fillStyle = light;
    context.fillRect(-10, -11, 19, 10);
    context.fillStyle = "#d77d79";
    context.fillRect(-7, -5, 4, 4);
    context.fillRect(4, -9, 4, 4);
  } else if (node.kind === "grass") {
    context.fillStyle = light;
    context.fillRect(-7, 0, 3, 12);
    context.fillRect(0, -5, 3, 16);
    context.fillRect(7, 2, 3, 10);
    context.fillStyle = dark;
    context.fillRect(-12, 8, 24, 3);
  } else {
    context.fillRect(-13, 3, 26, 7);
    context.fillStyle = light;
    context.fillRect(-6, -2, 15, 5);
  }
  if (node.hp > 0 && node.hp < node.maxHp) {
    const progress = node.hp / node.maxHp;
    context.fillStyle = "rgba(13,20,16,.65)";
    context.fillRect(-13, -31, 26, 4);
    context.fillStyle = "#e7c77f";
    context.fillRect(-12, -30, Math.max(1, 24 * progress), 2);
  }
  context.restore();
}

function drawBuilding(context, building, x, y) {
  context.save();
  context.translate(x, y);
  context.fillStyle = "rgba(13,28,20,.35)";
  context.fillRect(-25, 15, 52, 9);
  if (building.kind === "farm") {
    context.fillStyle = "#694f39";
    context.fillRect(-22, -2, 44, 21);
    context.fillStyle = "#95754b";
    for (let row = 0; row < 3; row++) {
      context.fillRect(-18, row * 6 + 1, 36, 2);
      for (let col = 0; col < 5; col++) {
        context.fillStyle = (row + col) % 2 ? "#82a45c" : "#aec77b";
        context.fillRect(-15 + col * 7, row * 6 - 1, 3, 4);
      }
    }
  } else if (building.kind === "pokecenter") {
    context.fillStyle = "#e5ddc1";
    context.fillRect(-21, -22, 42, 42);
    context.fillStyle = "#bc7469";
    context.fillRect(-25, -25, 50, 10);
    context.fillRect(-3, -10, 7, 10);
    context.fillRect(-8, -5, 17, 5);
    context.fillStyle = "#506a58";
    context.fillRect(-6, 9, 12, 11);
  } else if (building.kind === "lookout") {
    context.fillStyle = "#79664b";
    context.fillRect(-4, -19, 8, 39);
    context.fillRect(-13, -22, 26, 7);
    context.fillStyle = "#bdc77d";
    context.fillRect(-12, -29, 24, 7);
  } else if (building.kind === "workshop") {
    context.fillStyle = "#796d54";
    context.fillRect(-21, -14, 42, 34);
    context.fillStyle = "#b38361";
    context.fillRect(-24, -19, 48, 9);
    context.fillStyle = "#e4a66f";
    context.fillRect(-5, 5, 11, 9);
    context.fillStyle = "#604d3b";
    context.fillRect(10, -28, 8, 16);
    context.fillStyle = "#ded0ad";
    context.fillRect(11, -34, 6, 5);
  } else {
    context.fillStyle = building.kind === "storage" ? "#927752" : "#c2a77a";
    context.fillRect(-20, -12, 40, 32);
    context.fillStyle = building.kind === "storage" ? "#b09362" : "#829265";
    context.fillRect(-24, -19, 48, 9);
    context.fillStyle = "#576b4d";
    context.fillRect(-6, 8, 12, 12);
    context.fillRect(-15, -5, 5, 5);
    context.fillRect(10, -5, 5, 5);
  }
  context.fillStyle = "rgba(239,239,210,.67)";
  context.font = "8px 'Pixelify Sans', monospace";
  context.textAlign = "center";
  context.fillText(building.name, 0, 31);
  context.restore();
}

function drawPlayer(context, player, x, y, tick, outfit) {
  const colors = AVATAR_COLORS[outfit] || AVATAR_COLORS.explorer;
  const walk = player.moving ? Math.sin(tick * .35) : Math.sin(tick * .09) * .3;
  const step = player.moving ? Math.round(walk * 2) : 0;
  context.save();
  context.translate(Math.round(x), Math.round(y));
  context.fillStyle = "rgba(17,30,22,.35)";
  context.fillRect(-11, 10, 22, 6);
  context.fillStyle = "#3e4c3e";
  context.fillRect(-7, 5 + step, 6, 8);
  context.fillRect(2, 5 - step, 6, 8);
  context.fillStyle = colors.pants;
  context.fillRect(-8, 1, 16, 8);
  context.fillStyle = colors.coat;
  context.fillRect(-9, -9, 18, 12);
  context.fillRect(-12, -7, 4, 9);
  context.fillRect(8, -7, 4, 9);
  context.fillStyle = "#d3a27c";
  context.fillRect(-6, -20, 13, 12);
  context.fillStyle = "#5b4839";
  context.fillRect(-6, -22, 14, 5);
  context.fillStyle = colors.hat;
  context.fillRect(-10, -25, 20, 5);
  context.fillRect(-6, -29, 13, 5);
  context.fillStyle = "#302e28";
  const facing = player.facing || "down";
  if (facing === "left") context.fillRect(-5, -16, 2, 2);
  else if (facing === "right") context.fillRect(4, -16, 2, 2);
  else {
    context.fillRect(-3, -16, 2, 2);
    context.fillRect(4, -16, 2, 2);
  }
  context.restore();
}

function drawPokemon(context, key, x, y, tick, size, moving = false) {
  const species = SPECIES[key];
  const image = moving ? walkSheets.get(key) : spriteSheets.get(key);
  const animation = animations.get(key)?.[moving ? "walk" : "idle"];
  const portrait = getPortrait(key);
  const hover = Math.sin(tick * .07 + species.id) * 1.5;
  context.fillStyle = "rgba(17,30,22,.3)";
  context.fillRect(Math.round(x - size * .29), Math.round(y + size * .24), Math.round(size * .58), 4);
  if (image?.complete && image.naturalWidth && animation) {
    const frameWidth = animation.frameWidth;
    const frameHeight = animation.frameHeight;
    const durations = animation.durations.length ? animation.durations : [8];
    const totalDuration = durations.reduce((sum, duration) => sum + duration, 0);
    let remaining = Math.floor(tick) % totalDuration;
    let frame = 0;
    while (frame < durations.length - 1 && remaining >= durations[frame]) {
      remaining -= durations[frame];
      frame++;
    }
    const sourceX = frame * frameWidth;
    const sourceY = animation.row * frameHeight;
    if (sourceX + frameWidth <= image.naturalWidth && sourceY + frameHeight <= image.naturalHeight) {
      const targetHeight = size * (frameHeight / frameWidth);
      context.drawImage(image, sourceX, sourceY, frameWidth, frameHeight, Math.round(x - size / 2), Math.round(y - targetHeight + hover), size, targetHeight);
    } else {
      drawPortrait(context, portrait, species, x, y, size, hover);
    }
  } else if (portrait) {
    drawPortrait(context, portrait, species, x, y, size, hover);
  } else {
    context.save();
    context.fillStyle = "rgba(17,24,21,.75)";
    context.font = "8px 'Pixelify Sans', monospace";
    context.textAlign = "center";
    context.fillText(species.name, x, y - size * .45);
    context.restore();
  }
}

function drawPortrait(context, image, species, x, y, size, hover) {
  if (!image) return;
  const imageSize = Math.round(size * .8);
  context.drawImage(image, Math.round(x - imageSize / 2), Math.round(y - imageSize + hover), imageSize, imageSize);
}

function drawWild(context, wild, x, y, tick) {
  drawPokemon(context, wild.species, x, y, tick + wild.phase, wild.boss ? 62 : 42, wild.moving);
  if (wild.boss || wild.hp < wild.maxHp) {
    const width = wild.boss ? 42 : 30;
    const progress = Math.max(0, wild.hp / wild.maxHp);
    context.fillStyle = "rgba(12,18,14,.72)";
    context.fillRect(x - width / 2, y - (wild.boss ? 54 : 39), width, 5);
    context.fillStyle = wild.boss ? "#e78b70" : "#e2b77b";
    context.fillRect(x - width / 2 + 1, y - (wild.boss ? 53 : 38), (width - 2) * progress, 3);
    if (wild.boss) {
      context.fillStyle = "#f3d9a1";
      context.font = "7px 'Pixelify Sans', monospace";
      context.textAlign = "center";
      context.fillText(wild.name, x, y - 59);
    }
  }
}

export function drawWorld(context, canvas, state, world, visuals, elapsed, resolution) {
  const { width, height } = resizeCanvas(canvas, context, resolution);
  const camera = {
    x: Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, state.player.x - width / 2)),
    y: Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, state.player.y - height / 2))
  };
  const centerTileX = Math.floor(camera.x / TILE_SIZE);
  const centerTileY = Math.floor(camera.y / TILE_SIZE);
  const columns = Math.ceil(width / TILE_SIZE) + 2;
  const rows = Math.ceil(height / TILE_SIZE) + 2;
  for (let row = -1; row < rows; row++) {
    for (let col = -1; col < columns; col++) {
      const tileX = centerTileX + col;
      const tileY = centerTileY + row;
      const x = tileX * TILE_SIZE - camera.x;
      const y = tileY * TILE_SIZE - camera.y;
      const worldX = tileX * TILE_SIZE + TILE_SIZE / 2;
      const worldY = tileY * TILE_SIZE + TILE_SIZE / 2;
      if (Math.abs(worldX) > WORLD_LIMIT || Math.abs(worldY) > WORLD_LIMIT) {
        const water = Math.sin(tileX * 1.7 + elapsed * .001) * 2;
        context.fillStyle = "#365f61";
        context.fillRect(x, y, TILE_SIZE + 1, TILE_SIZE + 1);
        context.fillStyle = "rgba(170,208,184,.12)";
        context.fillRect(x + 5 + water, y + 11, 12, 2);
      } else {
        drawTile(context, x, y, tileX, tileY, biomeAt(worldX, worldY), world.seed);
      }
    }
  }

  const selected = nearestNodeForView(world, state.player.x, state.player.y);
  for (const node of world.nodes) {
    if (node.hp <= 0 || node.x < camera.x - 42 || node.x > camera.x + width + 42 || node.y < camera.y - 42 || node.y > camera.y + height + 42) continue;
    drawNode(context, node, node.x - camera.x, node.y - camera.y, visuals.tick, selected?.id === node.id);
  }
  for (const building of world.buildings) drawBuilding(context, building, building.x - camera.x, building.y - camera.y);

  const actors = [];
  for (const wild of state.wild) actors.push({ kind: "wild", y: wild.y, item: wild });
  if (state.companion) {
    const offset = state.player.facing === "left" ? 27 : state.player.facing === "right" ? -27 : 22;
    actors.push({ kind: "companion", y: state.player.y + 13, x: state.player.x + offset, item: state.companion });
  }
  actors.push({ kind: "player", y: state.player.y + 12, item: state.player });
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) {
    if (actor.kind === "player") {
      drawPlayer(context, actor.item, state.player.x - camera.x, state.player.y - camera.y, visuals.tick, state.outfit);
    } else if (actor.kind === "companion") {
      drawPokemon(context, actor.item.key, actor.x - camera.x, actor.y - camera.y, visuals.tick, 33, state.player.moving);
    } else {
      drawWild(context, actor.item, actor.item.x - camera.x, actor.item.y - camera.y, visuals.tick);
    }
  }

  for (const effect of visuals.effects) {
    const progress = Math.max(0, 1 - (performance.now() - effect.at) / effect.duration);
    if (progress <= 0) continue;
    const x = effect.x - camera.x;
    const y = effect.y - camera.y;
    context.save();
    context.globalAlpha = progress;
    if (effect.kind === "hit" || effect.kind === "spark") {
      context.strokeStyle = effect.kind === "hit" ? "#f5e1a3" : "#c8e8d2";
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x - 10 * progress, y + 5);
      context.lineTo(x + 10 * progress, y - 10 * progress);
      context.stroke();
    } else if (effect.kind === "capture") {
      context.strokeStyle = "#f1d889";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y - 8, 14 * (1 - progress) + 5, 0, Math.PI * 2);
      context.stroke();
    } else if (effect.kind === "xp") {
      context.fillStyle = "#e6e9a1";
      context.font = "9px 'Pixelify Sans', monospace";
      context.textAlign = "center";
      context.fillText(effect.text || "+ EXP", x, y - 21 - (1 - progress) * 14);
    }
    context.restore();
  }
  visuals.effects = visuals.effects.filter(effect => performance.now() - effect.at < effect.duration);

  const darkness = getDarkness(state.clock);
  if (darkness > 0) {
    context.fillStyle = `rgba(16, 27, 54, ${darkness})`;
    context.fillRect(0, 0, width, height);
    const radius = Math.max(width, height) * .6;
    const glow = context.createRadialGradient(width / 2, height / 2, radius * .12, width / 2, height / 2, radius);
    glow.addColorStop(0, `rgba(0,0,0,0)`);
    glow.addColorStop(1, `rgba(5,12,25,${darkness * .7})`);
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
  }
  if (visuals.flash > 0) {
    context.fillStyle = `rgba(249,231,173,${visuals.flash})`;
    context.fillRect(0, 0, width, height);
    visuals.flash *= .86;
    if (visuals.flash < .015) visuals.flash = 0;
  }
  return { camera, width, height };
}

function getDarkness(clock) {
  const hour = (8 + ((clock % 1) + 1) % 1 * 24) % 24;
  if (hour >= 21 || hour < 5) return .38;
  if (hour >= 19) return .38 * ((hour - 19) / 2);
  if (hour >= 5 && hour < 7) return .38 * ((7 - hour) / 2);
  return 0;
}

function nearestNodeForView(world, x, y) {
  let best = null;
  let distance = 130;
  for (const node of world.nodes) {
    if (node.hp <= 0) continue;
    const next = Math.hypot(node.x - x, node.y - y);
    if (next < distance) {
      distance = next;
      best = node;
    }
  }
  return best;
}

export function drawMap(context, canvas, state, world) {
  const width = 380;
  const height = 265;
  canvas.width = width;
  canvas.height = height;
  context.imageSmoothingEnabled = false;
  context.fillStyle = "#263c32";
  context.fillRect(0, 0, width, height);
  const scaleX = width / (WORLD_LIMIT * 2);
  const scaleY = height / (WORLD_LIMIT * 2);
  for (let y = -WORLD_LIMIT; y < WORLD_LIMIT; y += 24) {
    for (let x = -WORLD_LIMIT; x < WORLD_LIMIT; x += 24) {
      const biome = biomeAt(x + 12, y + 12);
      const color = BIOMES[biome].color;
      const open = state.progress.unlockedBiomes.includes(biome) ||
        (state.player.level >= BIOMES[biome].level && state.progress.bridges >= ({ beach: 1, mountain: 2, cave: 3, special: 4 }[biome] || 0));
      context.globalAlpha = open ? 1 : .35;
      context.fillStyle = color;
      context.fillRect(Math.floor((x + WORLD_LIMIT) * scaleX), Math.floor((y + WORLD_LIMIT) * scaleY), 4, 3);
    }
  }
  context.globalAlpha = .8;
  for (const node of world.nodes) {
    if (node.hp <= 0) continue;
    context.fillStyle = "#d4ad72";
    context.fillRect(Math.round((node.x + WORLD_LIMIT) * scaleX), Math.round((node.y + WORLD_LIMIT) * scaleY), 2, 2);
  }
  for (const building of world.buildings) {
    context.fillStyle = "#e0d49e";
    context.fillRect(Math.round((building.x + WORLD_LIMIT) * scaleX) - 1, Math.round((building.y + WORLD_LIMIT) * scaleY) - 1, 4, 4);
  }
  for (const wild of state.wild) {
    context.fillStyle = wild.boss ? "#e8836c" : "#ded6a1";
    context.fillRect(Math.round((wild.x + WORLD_LIMIT) * scaleX) - 1, Math.round((wild.y + WORLD_LIMIT) * scaleY) - 1, 3, 3);
  }
  context.globalAlpha = 1;
  context.fillStyle = "#f7e394";
  context.fillRect(Math.round((state.player.x + WORLD_LIMIT) * scaleX) - 2, Math.round((state.player.y + WORLD_LIMIT) * scaleY) - 2, 5, 5);
}
