import { POKEMON } from "./data.js?v=hoopa-cinematic-6";

const assets = new Map();
const animations = new Map();
const pokemonAssetsLoading = new Map();
const previews = new Map();
const previewLoads = new Map();
const attackVfx = new Map();
const attackVfxLoads = new Map();
let attackVfxManifestPromise;
const arenaImages = new Map();
const arenaPixels = new Map();
const arenaImageLoads = new Map();
const ASSET_LOAD_TIMEOUT_MS = 10000;
const IMAGE_LOAD_TIMEOUT_MS = 30000;

async function fetchAsset(url) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), ASSET_LOAD_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new Error(`Se agotó el tiempo de espera al cargar ${url}.`);
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function getAnimationImagePath(id, pmdRoot, animationName) {
  if (pmdRoot) return `${pmdRoot}${animationName}-Anim.png`;
  const normalizedName = animationName.toLowerCase();
  if (normalizedName === "idle" || normalizedName === "walk") {
    return `assets/forager/sprites/${id}-${animationName}-Anim.png`;
  }
  const suffix = normalizedName === "attack" || normalizedName === "shoot" ? "" : "-Anim";
  return `assets/attack-sprites/${id}-${animationName}${suffix}.png`;
}

const ARENA_ART = {
  sky: "assets/arena/sky.png",
  island: "assets/arena/arena-map.png",
  impactrueno: "assets/arena/impactrueno.png",
  rayo: "assets/arena/rayo.png",
  beach: "assets/arena/beach.png",
  cave: "assets/arena/cave-map.png",
  volcano: "assets/arena/volcano-map.png",
  forest: "assets/arena/forest-map.png",
  hoopaIsland: "assets/ui/hoopa-island-map.png",
  treasureRoom: "assets/ui/treasure-room-map.png?v=tower-hall-1",
  hoopaIslandCollision: "assets/ui/hoopa-island-collision-reference.png"
};
const TOWER_FLOOR_ART = {
  purple: "assets/ui/tower-floor-purple.png?v=tower-floor-art-1",
  blue: "assets/ui/tower-floor-blue.png?v=tower-floor-art-1"
};
const towerFloorImageKey = floor => floor % 2 === 1 ? "towerFloorPurple" : "towerFloorBlue";
const towerFloorImagePath = floor => floor % 2 === 1 ? TOWER_FLOOR_ART.purple : TOWER_FLOOR_ART.blue;
const ROUND_ANIMATION_FILES = {
  sleep: "Sleep",
  swing: "Swing",
  deepbreath: "DeepBreath",
  pose: "Pose",
  hurt: "Hurt",
  faint: "Faint",
  double: "Double",
  hop: "Hop",
  rotate: "Rotate",
  special0: "Special0",
  special1: "Special1",
  special2: "Special2"
};
export function loadAssets(onProgress = () => {}) {
  const pendingAnimations = [];
  const pendingArenaImages = [];
  const animationWeight = 4;
  const initialPokemon = ["bulbasaur", "pikachu", "charmander"];
  const baseTaskWeight = Object.keys(ARENA_ART).length + initialPokemon.length * animationWeight;
  const totalTaskWeight = baseTaskWeight;
  let completedTasks = 0;
  const reportProgress = () => {
    onProgress(completedTasks / totalTaskWeight * 100);
  };
  const completeTask = weight => {
    completedTasks += weight;
    reportProgress();
  };
  onProgress(0);

  for (const [key, file] of Object.entries(ARENA_ART)) {
    const image = new Image();
    image.src = file;
    arenaImages.set(key, image);
    pendingArenaImages.push(waitForImage(image).then(() => completeTask(1)));
  }

  for (const key of initialPokemon) {
    pendingAnimations.push(loadPokemonAssets(key).then(() => completeTask(animationWeight)));
  }
  return Promise.all([
    ...pendingAnimations,
    ...pendingArenaImages
  ]);
}

export function getTowerFloorMapPath(floor) {
  if (!Number.isInteger(floor) || floor < 1 || floor > 20) {
    throw new Error(`Planta de Torre no válida: ${floor}.`);
  }
  return towerFloorImagePath(floor);
}

export function loadTowerFloorMap(floor) {
  const imageKey = towerFloorImageKey(floor);
  const imagePath = getTowerFloorMapPath(floor);
  const existing = arenaImages.get(imageKey);
  if (existing?.complete && existing.naturalWidth) return Promise.resolve(existing);
  if (arenaImageLoads.has(imageKey)) return arenaImageLoads.get(imageKey);

  const image = existing?.complete ? new Image() : existing || new Image();
  arenaImages.set(imageKey, image);
  image.src = imagePath;
  const loading = waitForImage(image)
    .then(() => image)
    .catch(error => {
      if (arenaImages.get(imageKey) === image) arenaImages.delete(imageKey);
      throw error;
    })
    .finally(() => arenaImageLoads.delete(imageKey));
  arenaImageLoads.set(imageKey, loading);
  return loading;
}

export function loadPokemonAssets(key) {
  const existing = pokemonAssetsLoading.get(key);
  if (existing) return existing;
  const species = POKEMON[key];
  if (!species) throw new Error(`Pokémon desconocido: ${key}`);
  const id = String(species.id).padStart(4, "0");
  const pmdRoot = species.spriteRoot
    ? `${species.spriteRoot}/`
    : species.pmdcollab ? `assets/pmdcollab/${id}/` : null;
  const optionalAnimationImages = Object.fromEntries(Object.entries(ROUND_ANIMATION_FILES)
    .filter(([name, file]) =>
      !["sleep", "swing", "deepbreath", "pose"].includes(name) &&
      (pmdRoot
        ? (!species.spriteAnimations || species.spriteAnimations.includes(file))
        : species.spriteAnimations?.includes(file))
    )
    .map(([name]) => [name, new Image()]));
  const item = {
    idle: new Image(),
    walk: new Image(),
    attack: new Image(),
    shoot: new Image(),
    sleep: new Image(),
    swing: new Image(),
    deepbreath: new Image(),
    pose: new Image(),
    ...optionalAnimationImages,
    ...(key === "pikachu" ? { shock: new Image(), double: new Image() } : {}),
    portrait: new Image()
  };
  if (key === "pikachu") {
    item.shock.src = `assets/attack-sprites/${id}-Shock-Anim.png`;
    item.double.src = `assets/attack-sprites/${id}-Double-Anim.png`;
  }
  if (!species.pmdcollab) item.portrait.src = `assets/forager/pokemon/${id}.png`;
  assets.set(key, item);
  const loading = loadAnimation(key, id, pmdRoot, species).catch(error => {
    pokemonAssetsLoading.delete(key);
    assets.delete(key);
    animations.delete(key);
    throw error;
  });
  pokemonAssetsLoading.set(key, loading);
  return loading;
}

export function loadPokemonPreview(key) {
  if (previews.has(key)) return Promise.resolve(previews.get(key));
  if (previewLoads.has(key)) return previewLoads.get(key);
  const species = POKEMON[key];
  if (!species) throw new Error(`Pokémon desconocido: ${key}`);
  const id = String(species.id).padStart(4, "0");
  const pmdRoot = species.spriteRoot
    ? `${species.spriteRoot}/`
    : species.pmdcollab ? `assets/pmdcollab/${id}/` : null;
  const preview = { image: new Image(), frameWidth: 0, frameHeight: 0 };
  const loading = fetchAsset(pmdRoot
    ? `${pmdRoot}AnimData.xml`
    : `assets/forager/sprites/${id}-AnimData.xml`)
    .then(async response => {
      if (!response.ok) throw new Error(`No se pudo leer AnimData.xml de ${species.name} (HTTP ${response.status}).`);
      const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
      if (xml.querySelector("parsererror")) throw new Error(`XML de animación no válido para ${species.name}.`);
      const definitions = [...xml.querySelectorAll("AnimData > Anims > Anim")];
      let idle = definitions.find(node => node.querySelector("Name")?.textContent?.trim().toLowerCase() === "idle");
      const visited = new Set();
      while (idle && !idle.querySelector("FrameWidth") && !visited.has(idle)) {
        visited.add(idle);
        const copyOf = idle.querySelector("CopyOf")?.textContent?.trim().toLowerCase();
        idle = definitions.find(node => node.querySelector("Name")?.textContent?.trim().toLowerCase() === copyOf);
      }
      preview.frameWidth = Number(idle?.querySelector("FrameWidth")?.textContent);
      preview.frameHeight = Number(idle?.querySelector("FrameHeight")?.textContent);
      const idleName = idle?.querySelector("Name")?.textContent?.trim();
      if (!preview.frameWidth || !preview.frameHeight || !idleName) {
        throw new Error(`${species.name} no tiene un fotograma idle válido.`);
      }
      preview.image.src = getAnimationImagePath(id, pmdRoot, pmdRoot ? idleName : "Idle");
      await waitForImage(preview.image);
      previews.set(key, preview);
      previewLoads.delete(key);
      return preview;
    })
    .catch(error => {
      previewLoads.delete(key);
      throw error;
    });
  previewLoads.set(key, loading);
  return loading;
}

export function getPokemonPreview(key) {
  return previews.get(key);
}

async function loadAttackVfx(variant, key) {
  attackVfxManifestPromise ||= fetchAsset("assets/projectile-vfx/manifest.json")
    .then(async response => {
      if (!response.ok) throw new Error(`No se pudo leer el índice de sprites de ataque (HTTP ${response.status}).`);
      return response.json();
    });
  const manifest = await attackVfxManifestPromise;
  const frameCount = manifest.shapes?.[variant.shape]?.[variant.palette];
  if (!Number.isInteger(frameCount) || frameCount < 1) {
    throw new Error(`No hay sprites para el efecto ${variant.shape}/${variant.palette}.`);
  }
  const frames = Array.from({ length: frameCount }, (_, index) => {
    const image = new Image();
    image.src = `assets/projectile-vfx/${variant.shape}/${variant.palette}/frame-${String(index + 1).padStart(2, "0")}.png`;
    return image;
  });
  await Promise.all(frames.map(waitForImage));
  attackVfx.set(key, frames);
}

function waitForImage(image) {
  if (image.complete) {
    return image.naturalWidth
      ? Promise.resolve()
      : Promise.reject(new Error(`No se pudo cargar la imagen ${image.src}.`));
  }
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error(`Se agotó el tiempo de espera al cargar ${image.src}.`));
    }, IMAGE_LOAD_TIMEOUT_MS);
    const cleanup = () => {
      window.clearTimeout(timeout);
      image.removeEventListener("load", onLoad);
      image.removeEventListener("error", onError);
    };
    const onLoad = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error(`No se pudo cargar la imagen ${image.src}.`));
    };
    image.addEventListener("load", onLoad, { once: true });
    image.addEventListener("error", onError, { once: true });
  });
}

function getFrameBounds(image, animation) {
  if (!image.complete || !image.naturalWidth || !animation.width || !animation.height) return [];
  const columns = Math.floor(image.naturalWidth / animation.width);
  const rows = Math.floor(image.naturalHeight / animation.height);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => {
      let left = animation.width;
      let top = animation.height;
      let right = -1;
      let bottom = -1;
      let alphaWeight = 0;
      let weightedCenterX = 0;
      const startX = column * animation.width;
      const startY = row * animation.height;
      for (let y = 0; y < animation.height; y += 1) {
        for (let x = 0; x < animation.width; x += 1) {
          const pixel = ((startY + y) * canvas.width + startX + x) * 4;
          const alpha = pixels[pixel + 3];
          if (alpha <= 16) continue;
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.max(right, x + 1);
          bottom = Math.max(bottom, y + 1);
          alphaWeight += alpha;
          weightedCenterX += (x + .5) * alpha;
        }
      }
      return right < 0 ? null : {
        left,
        top,
        right,
        bottom,
        centerX: weightedCenterX / alphaWeight
      };
    })
  );
}

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function getSpriteGeometry(key, width) {
  const idle = animations.get(key)?.idle;
  if (!idle?.width || !idle.frameBounds?.length) return null;
  const scale = width / idle.width;
  const bodyBounds = idle.frameBounds
    .map(row => row.find(Boolean))
    .filter(Boolean);
  if (!bodyBounds.length) return null;
  return {
    scale,
    bodyHeight: median(bodyBounds.map(bounds => bounds.bottom - bounds.top)) * scale
  };
}

async function loadAnimation(key, id, pmdRoot, species) {
  const response = await fetchAsset(pmdRoot
    ? `${pmdRoot}AnimData.xml`
    : `assets/forager/sprites/${id}-AnimData.xml`);
  if (!response.ok) throw new Error(`No se pudo leer AnimData.xml de ${species.name} (HTTP ${response.status}).`);
  const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
  if (xml.querySelector("parsererror")) throw new Error(`XML de animación no válido para ${species.name}.`);
  const definitions = new Map();
  for (const node of xml.querySelectorAll("AnimData > Anims > Anim")) {
    const fileName = node.querySelector("Name")?.textContent?.trim();
    const name = fileName?.toLowerCase();
    if (!name) continue;
    const durations = [...node.querySelectorAll("Durations > Duration")]
      .map(value => Number(value.textContent))
      .filter(duration => Number.isFinite(duration) && duration > 0);
    definitions.set(name, {
      fileName,
      copyOf: node.querySelector("CopyOf")?.textContent?.trim().toLowerCase(),
      width: Number(node.querySelector("FrameWidth")?.textContent),
      height: Number(node.querySelector("FrameHeight")?.textContent),
      durations
    });
  }
  const resolve = (name, visited = new Set()) => {
    if (visited.has(name)) return null;
    visited.add(name);
    const definition = definitions.get(name);
    if (!definition) return null;
    if (definition.copyOf) return resolve(definition.copyOf, visited);
    if (!definition.width || !definition.height) return null;
    return {
      fileName: definition.fileName,
      width: definition.width,
      height: definition.height,
      durations: definition.durations.length ? definition.durations : [8]
    };
  };
  const sprite = assets.get(key);
  const optionalNames = Object.entries(ROUND_ANIMATION_FILES)
    .filter(([name, file]) =>
      definitions.has(name) &&
      (pmdRoot ? (!species.spriteAnimations || species.spriteAnimations.includes(file)) : species.spriteAnimations?.includes(file))
    )
    .map(([name]) => name);
  const names = [
    "idle", "walk", "attack", "shoot",
    ...optionalNames,
    ...(key === "pikachu" ? ["shock", "double"] : [])
  ];
  const requiredNames = new Set(["idle", "walk"]);
  const resolvedAnimations = new Map();
  for (const name of names) {
    const animation = resolve(name) || (name === "shoot" ? resolve("charge") : null);
    if (!animation) {
      if (requiredNames.has(name)) throw new Error(`${species.name} no tiene una animación ${name} válida.`);
      continue;
    }
    resolvedAnimations.set(name, animation);
    if (!(key === "pikachu" && ["shock", "double"].includes(name))) {
      const imageName = pmdRoot
        ? animation.fileName
        : ROUND_ANIMATION_FILES[name] || `${name[0].toUpperCase()}${name.slice(1)}`;
      sprite[name].src = getAnimationImagePath(id, pmdRoot, imageName);
    }
  }
  await Promise.all([...requiredNames].map(name => waitForImage(sprite[name])));
  const result = {};
  for (const [name, animation] of resolvedAnimations) {
    if (requiredNames.has(name) && sprite[name].naturalWidth) {
      result[name] = {
        ...animation,
        frameBounds: getFrameBounds(sprite[name], animation)
      };
    }
  }
  animations.set(key, result);

  const optionalLoads = [...resolvedAnimations]
    .filter(([name]) => !requiredNames.has(name))
    .map(([name, animation]) => waitForImage(sprite[name]).then(() => {
      if (!sprite[name].naturalWidth) return;
      animations.set(key, {
        ...animations.get(key),
        [name]: {
          ...animation,
          frameBounds: getFrameBounds(sprite[name], animation)
        }
      });
    }).catch(error => {
      console.warn(`No se pudo cargar la animación opcional ${name} de ${species.name}.`, error);
    }));
  void Promise.all(optionalLoads);
}

export function getSprite(key) {
  return assets.get(key);
}

export function getAnimation(key, name) {
  return animations.get(key)?.[name];
}

export function getAttackVfx(variant) {
  if (!variant) return undefined;
  const key = `${variant.shape}/${variant.palette}`;
  if (attackVfx.has(key)) return attackVfx.get(key);
  if (!attackVfxLoads.has(key)) {
    const loading = loadAttackVfx(variant, key).catch(error => {
      console.error(`No se pudo cargar el efecto de ataque ${key}.`, error);
    });
    attackVfxLoads.set(key, loading);
  }
  return undefined;
}

export function getArenaImage(key) {
  return arenaImages.get(key);
}

function getArenaPixels(arenaKey) {
  const imageKey = arenaKey === "ruins"
    ? "island"
    : arenaKey === "hoopaIsland" ? "hoopaIslandCollision" : arenaKey;
  const image = arenaImages.get(imageKey);
  if (!image?.complete || !image.naturalWidth) return null;
  const cached = arenaPixels.get(arenaKey);
  if (cached?.image === image) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error(`No se pudo crear el contexto de colisiones del mapa ${arenaKey}.`);
  context.drawImage(image, 0, 0);
  const pixels = {
    image,
    width: canvas.width,
    height: canvas.height,
    data: context.getImageData(0, 0, canvas.width, canvas.height).data
  };
  arenaPixels.set(arenaKey, pixels);
  return pixels;
}

function isArenaHazard(arenaKey, red, green, blue, alpha) {
  if (alpha < 160) return true;
  if (arenaKey === "hoopaIsland") return red >= 180 && red > green * 1.35 && red > blue * 1.2;
  if (arenaKey === "volcano") return red >= 190 && red > green * 1.35 && red > blue * 1.5;
  if (arenaKey === "cave") return blue >= 150 && green >= 90 && blue > red * 1.2;
  if (arenaKey === "beach" || arenaKey === "forest") {
    return blue >= 155 && blue > red * 1.15 && blue >= green * 1.02;
  }
  return false;
}

function isWalkableArenaPixel(arenaKey, red, green, blue) {
  if (arenaKey === "hoopaIsland") {
    const grass = green >= 70 && green >= red * 1.08 && green >= blue * 0.88;
    const sand = red >= 185 && green >= 145 && blue >= 100 &&
      red - green >= 10 && green - blue >= 18;
    return grass || sand;
  }
  if (arenaKey === "ruins") {
    const grass = green > 65 && green >= red * 1.04 && green >= blue * 0.9;
    const stone = red >= 140 && green >= 125 && blue >= 115 &&
      red >= green - 18 && green >= blue - 22 && red - blue <= 90;
    const stoneShadow = Math.min(red, green, blue) >= 110 &&
      Math.max(red, green, blue) - Math.min(red, green, blue) <= 30;
    const arenaMarking = red >= 160 && red >= green * 1.35 && red >= blue * 1.2 && green >= 100;
    return grass || stone || stoneShadow || arenaMarking;
  }
  if (arenaKey === "beach") {
    const sand = red >= 185 && green >= 145 && blue >= 100 &&
      red - green >= 10 && green - blue >= 18;
    const grass = green >= 60 && green >= red * 1.25 && green >= blue * 0.85;
    return sand || grass;
  }
  if (arenaKey === "cave") {
    return red >= 35 && green >= 35 && blue >= 70 && blue <= 150 &&
      red + green + blue >= 205 && blue - red <= 85;
  }
  if (arenaKey === "volcano") {
    return red >= 60 && red <= 185 && green >= 25 && blue >= 35 &&
      red - green <= 120 && red - blue <= 120;
  }
  if (arenaKey === "forest") {
    const grass = green >= 70 && green >= red * 0.9 && green >= blue * 0.75;
    const dirt = red >= 175 && green >= 140 && blue >= 65 &&
      red - green >= 10 && green - blue >= 15;
    return grass || dirt;
  }
  return false;
}

export function isArenaSurfaceAt(arenaKey, x, y) {
  const map = getArenaPixels(arenaKey);
  if (!map) return null;

  const pixelX = Math.floor(x);
  const pixelY = Math.floor(y);
  if (pixelX < 0 || pixelY < 0 || pixelX >= map.width || pixelY >= map.height) return false;

  const centerIndex = (pixelY * map.width + pixelX) * 4;
  const centerRed = map.data[centerIndex];
  const centerGreen = map.data[centerIndex + 1];
  const centerBlue = map.data[centerIndex + 2];
  const centerAlpha = map.data[centerIndex + 3];
  if (isArenaHazard(arenaKey, centerRed, centerGreen, centerBlue, centerAlpha)) return false;
  if (arenaKey === "hoopaIsland") {
    return isWalkableArenaPixel(arenaKey, centerRed, centerGreen, centerBlue);
  }

  for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      const sampleX = pixelX + offsetX;
      const sampleY = pixelY + offsetY;
      if (sampleX < 0 || sampleY < 0 || sampleX >= map.width || sampleY >= map.height) continue;
      const index = (sampleY * map.width + sampleX) * 4;
      const red = map.data[index];
      const green = map.data[index + 1];
      const blue = map.data[index + 2];
      const alpha = map.data[index + 3];
      if (!isArenaHazard(arenaKey, red, green, blue, alpha) &&
          isWalkableArenaPixel(arenaKey, red, green, blue)) return true;
    }
  }
  return false;
}
