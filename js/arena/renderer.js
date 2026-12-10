import { getAnimation, getArenaImage, getAttackVfx, getSprite, getSpriteGeometry, loadPokemonAssets } from "./assets.js?v=hoopa-cinematic-9";
import { bodyCenter, clamp, MAPS_WITHOUT_INTERNAL_COLLISIONS, OBSTACLES, WORLD } from "./combat.js?v=hoopa-cinematic-23";

const PROJECTILE_VISUAL_SCALE = 3;
const PROJECTILE_EFFECT_SCALE = 1.5;
const IMPACTRUENO_HEIGHT = 82 * 2;
const IMPACTRUENO_TRAIL_HEIGHT = 82 * PROJECTILE_EFFECT_SCALE;
const ARENA_MAP_IMAGE_KEYS = {
  ruins: "island",
  beach: "beach",
  cave: "cave",
  volcano: "volcano",
  forest: "forest",
  hoopaIsland: "hoopaIsland",
  chestRoom: "treasureRoom"
};
const pendingSpriteLoads = new Set();
const failedSpriteLoads = new Set();
const spriteLoadAttempts = new Map();
const spriteLoadRetryTimers = new Map();

function drawCoverImage(ctx, image, x, y, width, height) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
  ctx.restore();
}

const animationBodyHeight = animation => {
  const heights = (animation.frameBounds || [])
    .map(row => row.find(Boolean))
    .filter(Boolean)
    .map(bounds => bounds.bottom - bounds.top)
    .sort((a, b) => a - b);
  if (!heights.length) return animation.height;
  const middle = Math.floor(heights.length / 2);
  return heights.length % 2 ? heights[middle] : (heights[middle - 1] + heights[middle]) / 2;
};

function drawElectricGfx(ctx, size, phase, opacity = 1) {
  const flicker = 0.8 + Math.sin(phase * 28) * 0.2;
  ctx.save();
  ctx.globalAlpha = 0.2 * flicker * opacity;
  ctx.shadowColor = "#ffe65c";
  ctx.shadowBlur = size * 0.16;
  ctx.fillStyle = "#ffd42a";
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.23, size * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawElectricTrail(ctx, shot, size) {
  if (!shot.trail?.length) return;
  const points = [...shot.trail, { x: shot.x, y: shot.y }];
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "#ffe65c";
  ctx.shadowBlur = size * 0.12;
  for (let index = 0; index < points.length - 1; index += 1) {
    const strength = (index + 1) / (points.length - 1);
    ctx.beginPath();
    ctx.moveTo(points[index].x, points[index].y);
    ctx.lineTo(points[index + 1].x, points[index + 1].y);
    ctx.globalAlpha = 0.08 + strength * 0.34;
    ctx.strokeStyle = "#ffbd25";
    ctx.lineWidth = size * (0.04 + strength * 0.08);
    ctx.stroke();
    ctx.globalAlpha = 0.12 + strength * 0.34;
    ctx.strokeStyle = "#fff6a1";
    ctx.lineWidth = size * (0.012 + strength * 0.035);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawVfxFrame(ctx, image, x, y, size, angle, opacity) {
  const aspect = image.naturalWidth / image.naturalHeight;
  const width = aspect >= 1 ? size : size * aspect;
  const height = aspect >= 1 ? size / aspect : size;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  ctx.globalAlpha = clamp(opacity, 0, 1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
}

export class ArenaRenderer {
  constructor(canvas, combat, { isScreenShakeDisabled = () => false } = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.combat = combat;
    this.isScreenShakeDisabled = isScreenShakeDisabled;
    this.frame = 0;
    this.islandBossAwakeningStartedAt = 0;
    this.ambientPixels = Array.from({ length: 30 }, (_, index) => ({
      x: (index * 317 + 73) % WORLD.width,
      y: (index * 193 + 51) % WORLD.height,
      size: index % 4 === 0 ? 3 : 2,
      speed: 0.12 + (index % 5) * 0.035,
      phase: index * 1.7
    }));
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.round(rect.width * ratio));
    this.canvas.height = Math.max(1, Math.round(rect.height * ratio));
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.context.imageSmoothingEnabled = false;
    this.width = rect.width;
    this.height = rect.height;
    this.combat.setViewport(this.width, this.height);
  }

  render() {
    const ctx = this.context;
    if (!this.width || !this.height || !this.combat.player) return;
    if (!this.combat.paused) this.frame += 1;
    const camera = this.combat.camera;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.save();
    const shake = this.combat.paused || this.isScreenShakeDisabled() ? 0 : this.combat.cameraShake;
    const shakeX = shake ? (Math.random() * 2 - 1) * shake : 0;
    const shakeY = shake ? (Math.random() * 2 - 1) * shake : 0;
    const arena = this.combat.arena;
    ctx.fillStyle = arena.ground;
    ctx.fillRect(0, 0, this.width, this.height);
    const sideBackground = this.combat.chestRoomEncounter
      ? getArenaImage("treasureRoom")
      : this.combat.arenaKey === "ruins"
      ? getArenaImage("sky")
      : this.combat.arenaKey === "tower"
      ? getArenaImage(this.combat.towerFloor % 2 === 1 ? "towerFloorPurple" : "towerFloorBlue")
      : getArenaImage(ARENA_MAP_IMAGE_KEYS[this.combat.arenaKey]);
    if (sideBackground?.complete && sideBackground.naturalWidth) {
      drawCoverImage(ctx, sideBackground, 0, 0, this.width, this.height);
      if (this.combat.arenaKey !== "ruins") {
        ctx.fillStyle = "rgba(9,15,25,.2)";
        ctx.fillRect(0, 0, this.width, this.height);
      }
    }
    ctx.translate(camera.offsetX + shakeX, camera.offsetY + shakeY);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);
    this.drawGround(ctx);
    this.drawAmbientPixels(ctx);
    this.drawActors(ctx);
    this.drawProjectiles(ctx);
    this.drawEffects(ctx);
    this.drawDamage(ctx);
    ctx.restore();
    if (this.combat.screenFlash > 0) {
      ctx.save();
      ctx.globalAlpha = this.combat.screenFlash;
      ctx.fillStyle = "#fff7d1";
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }
    this.drawAim(ctx);
    if (this.combat.islandBossAwakening) {
      if (!this.islandBossAwakeningStartedAt) this.islandBossAwakeningStartedAt = performance.now();
      this.drawIslandBossAwakening(ctx, this.islandBossAwakeningStartedAt);
    } else {
      this.islandBossAwakeningStartedAt = 0;
    }
    if (this.combat.islandBossSpecialCinematic) this.drawIslandBossSpecialCinematic(ctx);
    if (this.combat.islandBossVictoryCinematic) this.drawIslandBossVictoryCinematic(ctx);
  }

  drawIslandBossAwakening(ctx, startedAt) {
    const boss = this.combat.bots.find(actor => actor.islandBoss);
    if (!boss) return;
    const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);
    const reveal = clamp(elapsed / 0.62, 0, 1);
    const easedReveal = 1 - (1 - reveal) ** 3;
    const centerX = this.width / 2;
    const centerY = this.height * 0.39;
    const glowRadius = Math.min(this.height * 0.47, 330);

    ctx.save();
    ctx.fillStyle = "rgba(8, 6, 25, .79)";
    ctx.fillRect(0, 0, this.width, this.height);
    const glow = ctx.createRadialGradient(centerX, centerY, 8, centerX, centerY, glowRadius);
    glow.addColorStop(0, "rgba(207, 123, 255, .36)");
    glow.addColorStop(0.52, "rgba(108, 65, 196, .2)");
    glow.addColorStop(1, "rgba(15, 9, 44, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.translate(centerX, centerY + Math.sin(elapsed * 2.2) * 5);
    ctx.rotate(elapsed * 0.3);
    ctx.strokeStyle = "rgba(231, 173, 255, .82)";
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 8, 3, 10]);
    ctx.beginPath();
    ctx.ellipse(0, 0, glowRadius * 0.66, glowRadius * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-elapsed * 0.85);
    ctx.strokeStyle = "rgba(255, 219, 147, .8)";
    ctx.setLineDash([3, 12]);
    ctx.beginPath();
    ctx.ellipse(0, 0, glowRadius * 0.48, glowRadius * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let index = 0; index < 10; index += 1) {
      const angle = elapsed * (index % 2 ? -0.75 : 0.62) + index * Math.PI / 5;
      const radius = glowRadius * (0.36 + index % 3 * 0.09);
      ctx.globalAlpha = 0.58 + Math.sin(elapsed * 4 + index) * 0.28;
      ctx.fillStyle = index % 2 ? "#ffe7a4" : "#f1b6ff";
      ctx.fillRect(Math.cos(angle) * radius - 2, Math.sin(angle) * radius - 2, 4, 4);
    }
    ctx.restore();

    const sprite = getSprite(boss.species);
    const animation = getAnimation(boss.species, "idle");
    const image = sprite?.idle;
    if (animation && image?.complete && image.naturalWidth >= animation.width &&
        image.naturalHeight >= animation.height) {
      const direction = Math.min(boss.facing, Math.max(0, Math.floor(image.naturalHeight / animation.height) - 1));
      const frame = this.animationFrame(animation, elapsed * 1.15, direction);
      const frameIndex = Math.floor(frame.x / animation.width);
      const bounds = animation.frameBounds?.[direction]?.[frameIndex];
      const sourceX = frame.x + (bounds?.left || 0);
      const sourceY = frame.y + (bounds?.top || 0);
      const sourceWidth = bounds ? bounds.right - bounds.left : animation.width;
      const sourceHeight = bounds ? bounds.bottom - bounds.top : animation.height;
      const height = Math.min(this.height * 0.42, 300) * (0.84 + easedReveal * 0.16);
      const width = height * sourceWidth / sourceHeight;
      ctx.save();
      ctx.translate(centerX, centerY + Math.sin(elapsed * 2.2) * 5);
      ctx.rotate(Math.sin(elapsed * 1.3) * 0.025);
      ctx.globalAlpha = clamp(elapsed / 0.2, 0, 1);
      ctx.globalCompositeOperation = "screen";
      ctx.shadowColor = "#e7a4ff";
      ctx.shadowBlur = height * 0.09;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        image, sourceX, sourceY, sourceWidth, sourceHeight,
        -width / 2, -height / 2, width, height
      );
      ctx.restore();
    }

    ctx.globalAlpha = clamp(1 - elapsed / 0.2, 0, 1) * 0.7;
    ctx.fillStyle = "#fff3ff";
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }

  drawIslandBossSpecialCinematic(ctx) {
    const cinematic = this.combat.islandBossSpecialCinematic;
    if (!cinematic) return;
    const elapsed = Math.max(0, (performance.now() - cinematic.startedAt) / 1000);
    const {
      actor, animationName, animationDuration, preludeDuration = 0, title
    } = cinematic;
    const transformation = actor.islandBossEnraged && animationName === "special0";
    const inPrelude = transformation && elapsed < preludeDuration;
    const actionElapsed = Math.max(0, elapsed - preludeDuration);
    const progress = clamp(elapsed / cinematic.duration, 0, 1);
    const release = transformation ? clamp(actionElapsed / 0.82, 0, 1) : 1;
    const centerX = this.width / 2;
    const centerY = this.height * 0.46;
    const displayHeight = Math.min(this.height * 0.52, 380);
    const stageTitle = inPrelude ? "EL SELLO SE QUIEBRA" : title;
    const glowColor = transformation
      ? inPrelude ? "#c474ff" : "#ff9c4c"
      : "#df9cff";
    const spriteSpecies = inPrelude ? "hoopa" : actor.species;
    const spriteAnimation = inPrelude ? "idle" : animationName;
    const spriteTime = inPrelude
      ? elapsed * 1.15
      : Math.min(actionElapsed, Math.max(0, animationDuration - 1 / 60));
    const spriteHeight = inPrelude ? displayHeight * 0.72 : displayHeight;
    const spriteAlpha = inPrelude ? clamp(elapsed / 0.18, 0, 1) : clamp(actionElapsed / 0.12, 0, 1);

    ctx.save();
    ctx.fillStyle = transformation ? "rgba(14, 5, 19, .9)" : "rgba(5, 7, 23, .86)";
    ctx.fillRect(0, 0, this.width, this.height);
    const glow = ctx.createRadialGradient(centerX, centerY, 8, centerX, centerY, displayHeight * 1.2);
    glow.addColorStop(0, transformation
      ? inPrelude ? "rgba(185, 92, 255, .4)" : "rgba(255, 116, 65, .48)"
      : "rgba(195, 91, 255, .36)");
    glow.addColorStop(0.55, transformation ? "rgba(112, 31, 75, .2)" : "rgba(91, 45, 154, .16)");
    glow.addColorStop(1, "rgba(20, 12, 49, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(elapsed * (inPrelude ? 0.72 : 0.38));
    ctx.globalAlpha = transformation ? 0.82 - release * 0.22 : 0.78;
    ctx.strokeStyle = transformation ? glowColor : "#df9cff";
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8, 3, 8]);
    ctx.beginPath();
    const ringScale = inPrelude ? 0.82 - progress * 0.12 : transformation ? 0.7 + release * 0.58 : 1;
    ctx.ellipse(0, 0, displayHeight * 0.48 * ringScale, displayHeight * 0.31 * ringScale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([4, 12]);
    ctx.rotate(-elapsed * 1.1);
    ctx.strokeStyle = transformation ? "#ffd078" : "#fff0a8";
    ctx.beginPath();
    ctx.ellipse(0, 0, displayHeight * 0.36 * ringScale, displayHeight * 0.52 * ringScale, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let index = 0; index < 12; index += 1) {
      const angle = elapsed * (index % 2 ? -0.8 : 0.65) + index * Math.PI / 6;
      const innerRadius = displayHeight * (inPrelude ? 0.3 : 0.36);
      const outerRadius = displayHeight * (inPrelude ? 0.46 : 0.5 + release * 0.38);
      ctx.globalAlpha = transformation ? 0.42 + release * 0.32 : 0.42;
      ctx.strokeStyle = index % 2 ? "#fff0a8" : glowColor;
      ctx.lineWidth = index % 3 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * innerRadius, Math.sin(angle) * innerRadius);
      ctx.lineTo(Math.cos(angle) * outerRadius, Math.sin(angle) * outerRadius);
      ctx.stroke();
      ctx.save();
      const radius = outerRadius;
      ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
      ctx.rotate(angle);
      ctx.fillStyle = index % 2 ? "#fff0a8" : glowColor;
      ctx.globalAlpha = 0.62 + Math.sin(elapsed * 5 + index) * 0.25;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }
    ctx.restore();

    this.drawCinematicSprite(
      ctx, spriteSpecies, spriteAnimation, spriteTime, actor.facing,
      centerX, centerY, spriteHeight, glowColor, spriteAlpha
    );

    const flash = transformation && !inPrelude ? clamp(1 - actionElapsed / 0.2, 0, 1) : 0;
    if (flash > 0) {
      ctx.globalAlpha = flash * 0.72;
      ctx.fillStyle = "#fff1d2";
      ctx.fillRect(0, 0, this.width, this.height);
    }

    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.shadowColor = transformation ? "#ff5a48" : "#bb65ed";
    ctx.shadowBlur = 22;
    ctx.fillStyle = transformation ? "#ffe6b0" : "#fff0ff";
    ctx.font = "800 16px Pixelify Sans, Consolas, monospace";
    ctx.fillText(stageTitle, centerX, centerY + displayHeight * 0.57);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#e9cfff";
    ctx.font = "700 8px Pixelify Sans, Consolas, monospace";
    const subtitle = inPrelude
      ? "LA ENERGÍA SE ACUMULA"
      : transformation ? "FORMA DESATADA · SPECIAL 0" : "ANIMACIÓN ESPECIAL · PMD";
    ctx.fillText(subtitle, centerX, centerY + displayHeight * 0.57 + 24);
    ctx.fillStyle = "rgba(255,255,255,.2)";
    ctx.fillRect(0, this.height - 4, this.width, 4);
    ctx.fillStyle = transformation ? "#ffba60" : "#dc8bff";
    ctx.fillRect(0, this.height - 4, this.width * progress, 4);
    ctx.restore();
  }

  drawCinematicSprite(ctx, species, animationName, time, facing, centerX, centerY, height, glowColor, opacity) {
    const animation = getAnimation(species, animationName);
    const image = getSprite(species)?.[animationName];
    if (!animation || !image?.complete || image.naturalWidth < animation.width ||
        image.naturalHeight < animation.height) return;
    const direction = Math.min(facing, Math.max(0, Math.floor(image.naturalHeight / animation.height) - 1));
    const frame = this.animationFrame(animation, time, direction);
    frame.x = Math.min(frame.x, (Math.floor(image.naturalWidth / animation.width) - 1) * animation.width);
    const frameIndex = Math.floor(frame.x / animation.width);
    const bounds = animation.frameBounds?.[direction]?.[frameIndex];
    const sourceX = frame.x + (bounds?.left || 0);
    const sourceY = frame.y + (bounds?.top || 0);
    const sourceWidth = bounds ? bounds.right - bounds.left : animation.width;
    const sourceHeight = bounds ? bounds.bottom - bounds.top : animation.height;
    const width = height * sourceWidth / sourceHeight;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = "screen";
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = height * 0.09;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      image, sourceX, sourceY, sourceWidth, sourceHeight,
      centerX - width / 2, centerY - height / 2, width, height
    );
    ctx.restore();
  }

  drawIslandBossVictoryCinematic(ctx) {
    const cinematic = this.combat.islandBossVictoryCinematic;
    if (!cinematic) return;
    const { actor, startedAt, duration } = cinematic;
    const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);
    const centerX = this.width / 2;
    const centerY = this.height * 0.41;
    const displayHeight = Math.min(this.height * 0.48, 350);
    const impactDuration = 0.42;
    const fallProgress = clamp((elapsed - impactDuration) / 0.72, 0, 1);
    const fadeProgress = clamp((elapsed - 1.05) / 2.8, 0, 1);
    const sprites = getSprite(actor.species);
    const hasAnimation = name => getAnimation(actor.species, name) &&
      sprites?.[name]?.complete && sprites[name].naturalWidth > 0;
    const animationName = elapsed < impactDuration && hasAnimation("hurt")
      ? "hurt"
      : hasAnimation("sleep") ? "sleep"
        : hasAnimation("hurt") ? "hurt" : "idle";
    const animationTime = animationName === "hurt"
      ? Math.min(elapsed, impactDuration)
      : Math.max(0, elapsed - impactDuration);
    const spriteOpacity = 1 - fadeProgress * 0.62;

    ctx.save();
    ctx.fillStyle = "rgba(8, 5, 23, .92)";
    ctx.fillRect(0, 0, this.width, this.height);
    const glow = ctx.createRadialGradient(centerX, centerY, 8, centerX, centerY, displayHeight * 1.55);
    glow.addColorStop(0, "rgba(171, 107, 255, .34)");
    glow.addColorStop(0.52, "rgba(87, 47, 150, .2)");
    glow.addColorStop(1, "rgba(18, 12, 42, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.translate(centerX, centerY + fallProgress * displayHeight * 0.12);
    ctx.rotate(-fallProgress * 0.16);
    const impactFlash = clamp(1 - elapsed / 0.24, 0, 1);
    for (let index = 0; index < 3; index += 1) {
      const ringProgress = (elapsed * 0.42 + index / 3) % 1;
      ctx.globalAlpha = (1 - ringProgress) * 0.58;
      ctx.strokeStyle = index % 2 ? "#f5cf7a" : "#c89aff";
      ctx.lineWidth = Math.max(1, 3 * (1 - ringProgress));
      ctx.beginPath();
      ctx.ellipse(
        0, displayHeight * 0.19,
        displayHeight * (0.25 + ringProgress * 0.62),
        displayHeight * (0.1 + ringProgress * 0.2),
        0, 0, Math.PI * 2
      );
      ctx.stroke();
    }
    for (let index = 0; index < 16; index += 1) {
      const angle = index * Math.PI / 8 + elapsed * (index % 2 ? 0.22 : -0.17);
      const radius = displayHeight * (0.43 + (index % 4) * 0.09 + Math.min(elapsed, 2.5) * 0.035);
      ctx.globalAlpha = (0.5 + Math.sin(elapsed * 3 + index) * 0.22) * spriteOpacity;
      ctx.fillStyle = index % 3 ? "#d6a5ff" : "#ffe7a0";
      ctx.save();
      ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
      ctx.rotate(angle + elapsed);
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(centerX, centerY + fallProgress * displayHeight * 0.12);
    ctx.rotate(-fallProgress * 0.16);
    this.drawCinematicSprite(
      ctx, actor.species, animationName, animationTime, actor.facing,
      0, 0,
      displayHeight * (1 - fallProgress * 0.08), "#c89aff", spriteOpacity
    );
    ctx.restore();

    if (impactFlash > 0) {
      ctx.globalAlpha = impactFlash * 0.55;
      ctx.fillStyle = "#fff1d2";
      ctx.fillRect(0, 0, this.width, this.height);
    }

    const titleAlpha = clamp((elapsed - 0.62) / 0.38, 0, 1);
    ctx.globalAlpha = titleAlpha;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.shadowColor = "#b66cff";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "#fff0c1";
    ctx.font = `800 ${Math.min(16, this.width * 0.044)}px Pixelify Sans, Consolas, monospace`;
    ctx.fillText("¡HAS DERROTADO A HOOPA!", centerX, centerY + displayHeight * 0.57);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ead8ff";
    ctx.font = "700 8px Pixelify Sans, Consolas, monospace";
    ctx.fillText("LA ISLA ESTÁ A SALVO · SELLO RESTAURADO", centerX, centerY + displayHeight * 0.57 + 24);
    ctx.fillStyle = "rgba(255,255,255,.2)";
    ctx.fillRect(0, this.height - 4, this.width, 4);
    ctx.fillStyle = "#c89aff";
    ctx.fillRect(0, this.height - 4, this.width * clamp(elapsed / duration, 0, 1), 4);
    ctx.restore();
  }

  drawAmbientPixels(ctx) {
    const world = this.combat.world;
    const scaleX = world.width / WORLD.width;
    const scaleY = world.height / WORLD.height;
    const palette = {
      forest: "#d8e995",
      volcano: "#ffc078",
      cave: "#a9e8dc",
      beach: "#fff0a5",
      ruins: "#e1d8a4",
      hoopaIsland: "#d5f69b"
    };
    ctx.fillStyle = palette[this.combat.arenaKey];
    for (const pixel of this.ambientPixels) {
      const x = (pixel.x * scaleX + this.frame * pixel.speed) % world.width;
      const y = pixel.y * scaleY + Math.sin(this.frame * 0.025 + pixel.phase) * 6 * scaleY;
      ctx.globalAlpha = 0.2 + (Math.sin(this.frame * 0.04 + pixel.phase) + 1) * 0.2;
      ctx.fillRect(x, y, pixel.size * scaleX, pixel.size * scaleY);
    }
    ctx.globalAlpha = 1;
  }

  drawGround(ctx) {
    const arena = this.combat.arena;
    const world = this.combat.world;
    ctx.fillStyle = arena.ground;
    ctx.fillRect(0, 0, world.width, world.height);
    if (this.combat.arenaKey === "ruins") {
      const sky = getArenaImage("sky");
      if (sky?.complete && sky.naturalWidth) this.drawWorldImage(ctx, sky);
    }
    const mapImage = this.combat.chestRoomEncounter
      ? getArenaImage("treasureRoom")
      : this.combat.arenaKey === "tower"
      ? getArenaImage(this.combat.towerFloor % 2 === 1 ? "towerFloorPurple" : "towerFloorBlue")
      : getArenaImage(ARENA_MAP_IMAGE_KEYS[this.combat.arenaKey]);
    if (mapImage?.complete && mapImage.naturalWidth) {
      this.drawWorldImage(ctx, mapImage);
      return;
    }
    const tile = 32;
    for (let y = 0; y < world.height; y += tile) {
      for (let x = 0; x < world.width; x += tile) {
        const seed = ((x * 17 + y * 31 + (x * y) % 97) % 13);
        if (seed === 1 || seed === 6) {
          ctx.globalAlpha = seed === 1 ? 0.12 : 0.07;
          ctx.fillStyle = seed === 1 ? arena.light : arena.dark;
          ctx.fillRect(x + (seed % 4) * 4, y + (seed % 3) * 5, 5 + seed % 4, 3);
        }
      }
    }
    ctx.globalAlpha = 1;
    this.drawBiomeDecorations(ctx);
    ctx.fillStyle = arena.dark;
    ctx.fillRect(0, 0, world.width, 22);
    ctx.fillRect(0, world.height - 22, world.width, 22);
    ctx.fillRect(0, 0, 22, world.height);
    ctx.fillRect(world.width - 22, 0, 22, world.height);
    ctx.strokeStyle = `${arena.accent}55`;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 12]);
    ctx.strokeRect(42, 42, world.width - 84, world.height - 84);
    ctx.setLineDash([]);
    this.drawObstacles(ctx);
    ctx.fillStyle = `${arena.accent}22`;
    ctx.beginPath();
    ctx.arc(world.width / 2, world.height / 2, 84, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `${arena.accent}55`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.width / 2, world.height / 2, 84, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawWorldImage(ctx, image) {
    const world = this.combat.world;
    drawCoverImage(ctx, image, 0, 0, world.width, world.height);
  }

  drawBiomeDecorations(ctx) {
    const key = this.combat.arenaKey;
    if (key === "volcano") {
      ctx.lineCap = "square";
      for (const [x, y, length] of [[530, 420, 42], [1450, 505, 56], [1040, 835, 48], [320, 820, 35]]) {
        ctx.strokeStyle = "rgba(228,105,66,.42)";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + length * 0.45, y + 9);
        ctx.lineTo(x + length, y - 6);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,195,91,.62)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (key === "beach") {
      for (const [x, y, rx, ry] of [[510, 420, 45, 17], [1460, 485, 58, 20], [1080, 820, 50, 16], [340, 820, 39, 13]]) {
        ctx.fillStyle = "rgba(117,197,196,.24)";
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(218,236,205,.36)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y, rx * 0.68, ry * 0.42, -0.15, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (key === "cave") {
      for (const [x, y, size] of [[515, 455, 13], [1470, 445, 18], [1090, 820, 12], [350, 825, 16]]) {
        ctx.fillStyle = "rgba(111,204,194,.62)";
        ctx.beginPath();
        ctx.moveTo(x, y - size);
        ctx.lineTo(x + size * 0.52, y + size * 0.45);
        ctx.lineTo(x, y + size);
        ctx.lineTo(x - size * 0.52, y + size * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(220,255,219,.58)";
        ctx.fillRect(x - 2, y - size * 0.55, 3, size * 0.64);
      }
    } else if (key === "ruins") {
      ctx.strokeStyle = "rgba(222,212,162,.15)";
      ctx.lineWidth = 2;
      for (const [x, y] of [[510, 430], [1440, 440], [1080, 820], [350, 820]]) {
        ctx.strokeRect(x - 26, y - 20, 52, 40);
        ctx.strokeRect(x - 18, y - 12, 36, 24);
      }
    } else {
      ctx.fillStyle = "rgba(187,218,122,.34)";
      for (const [x, y] of [[515, 448], [1450, 460], [1090, 820], [345, 825], [1670, 690]]) {
        ctx.fillRect(x, y, 3, 10);
        ctx.fillRect(x + 5, y - 3, 3, 13);
        ctx.fillRect(x + 10, y + 1, 3, 8);
      }
    }
  }

  drawObstacles(ctx) {
    if (MAPS_WITHOUT_INTERNAL_COLLISIONS.has(this.combat.arenaKey)) return;
    const arena = this.combat.arena;
    for (const [index, obstacle] of OBSTACLES.entries()) {
      const x = obstacle.x - obstacle.w / 2;
      const y = obstacle.y - obstacle.h / 2;
      const leafy = obstacle.kind === "tree" && !["volcano", "cave", "ruins"].includes(this.combat.arenaKey);
      ctx.fillStyle = "rgba(14,22,18,.28)";
      ctx.fillRect(x + 6, y + 9, obstacle.w, obstacle.h);
      if (leafy) {
        ctx.fillStyle = "#5c4938";
        ctx.fillRect(obstacle.x - 12, obstacle.y - 4, 24, obstacle.h * 0.62);
        ctx.fillStyle = arena.obstacle;
        ctx.fillRect(x + 3, y + 3, obstacle.w - 6, obstacle.h - 6);
        ctx.fillStyle = index % 2 ? arena.light : arena.accent;
        ctx.globalAlpha = 0.65;
        ctx.fillRect(x + 14, y + 10, obstacle.w * 0.38, 9);
        ctx.fillRect(x + obstacle.w * 0.52, y + obstacle.h * 0.55, obstacle.w * 0.27, 8);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = arena.obstacle;
        ctx.fillRect(x, y + 8, obstacle.w, obstacle.h - 8);
        ctx.fillStyle = arena.light;
        ctx.fillRect(x + 8, y + 7, obstacle.w - 16, 8);
        ctx.fillStyle = `${arena.accent}88`;
        ctx.fillRect(x + 17, y + 20, Math.max(5, obstacle.w * 0.16), 5);
      }
      ctx.strokeStyle = "rgba(15,27,21,.48)";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, obstacle.w, obstacle.h);
    }
  }

  drawActors(ctx) {
    const actors = this.combat.combatants.slice().sort((a, b) => a.y - b.y);
    for (const actor of actors) this.drawActor(ctx, actor);
  }

  drawActor(ctx, actor) {
    if (actor.islandBossHidden) return;
    if (!actor.alive && actor.deathTimer <= 0.65) return;
    const isPlayer = actor.id === "player";
    if (!getAnimation(actor.species, "idle")
      && !pendingSpriteLoads.has(actor.species)
      && !failedSpriteLoads.has(actor.species)) {
      this.requestSpriteLoad(actor);
    }
    if (!actor.spriteGeometryReady) {
      const geometry = getSpriteGeometry(actor.species, actor.spriteWidth);
      if (geometry) {
        actor.spriteHeight = geometry.bodyHeight;
        actor.spriteGeometryReady = true;
      }
    }
    const sprite = getSprite(actor.species);
    const moving = actor.moving;
    const introAnimation = actor.species === "pikachu" && actor.anim === "shock" ? "shock" : null;
    const comboAnimation = actor.species === "pikachu" && actor.dashCombo ? "double" : null;
    const hoopaAnimation = actor.islandBoss && actor.species === "hoopa_unbound"
      ? actor.anim === "hurt"
        ? "hurt"
        : actor.enrageAnimationTimer > 0
          ? "special0"
          : actor.islandBossAnimationTimer > 0
            ? actor.islandBossAnimation
            : actor.anim === "dash"
              ? "hop"
              : actor.anim === "double"
                ? "double"
                : actor.anim === "attack" ? "swing" : null
      : null;
    const roundAnimation = hoopaAnimation ||
      (actor.enrageAnimationTimer > 0
        ? "swing"
        : ["sleep", "swing", "deepbreath", "pose"].includes(actor.anim) ? actor.anim : null);
    const actionName = introAnimation || comboAnimation || roundAnimation ||
      (actor.anim === "attack" || actor.anim === "shoot" ? actor.anim : null);
    const actionAnimation = actionName ? getAnimation(actor.species, actionName) : null;
    const actionImage = actionName ? sprite?.[actionName] : null;
    const actionTime = actionName === "double" && actor.dashCombo
      ? actor.dashCombo.animationTime
      : actor.animTime;
    const useActionAnimation = Boolean(
      actionAnimation && actionImage?.complete && actionImage.naturalWidth &&
      actionAnimation.width <= actionImage.naturalWidth &&
      actionAnimation.height <= actionImage.naturalHeight
    );
    const preferredAnimation = useActionAnimation ? actionName : moving ? "walk" : "idle";
    const animationNames = [...new Set([preferredAnimation, moving ? "walk" : "idle", "idle", "walk"])];
    const renderable = animationNames
      .map(name => ({ animation: getAnimation(actor.species, name), image: sprite?.[name] }))
      .find(({ animation, image }) =>
        animation && image?.complete && image.naturalWidth >= animation.width &&
        image.naturalHeight >= animation.height
      );
    const animation = renderable?.animation;
    const image = renderable?.image;
    const frameDirection = animation
      ? Math.min(actor.facing, Math.floor(image.naturalHeight / animation.height) - 1)
      : 0;
    const frame = animation
      ? this.animationFrame(animation, actionTime, frameDirection)
      : null;
    if (frame) {
      frame.x = Math.min(
        frame.x,
        (Math.floor(image.naturalWidth / animation.width) - 1) * animation.width
      );
    }
    const visualScale = actor.islandBossEnraged
      ? (actor.islandBossScale || 2) / 2
      : actor.islandBossEntranceTimer > 0
        ? 0.28 + (1 - actor.islandBossEntranceTimer / 0.9) * 0.72
        : 1;
    const size = actor.spriteWidth * visualScale;
    const spriteHeight = actor.spriteHeight * visualScale;
    ctx.fillStyle = "rgba(15,25,18,.42)";
    ctx.fillRect(Math.round(actor.x - size * 0.24), Math.round(actor.y - 4), size * 0.48, 5);
    ctx.fillRect(Math.round(actor.x - size * 0.17), Math.round(actor.y - 6), size * 0.34, 2);
    if (actor.spectral) {
      ctx.save();
      ctx.translate(actor.x, actor.y - spriteHeight * 0.42);
      ctx.globalAlpha = 0.24 + Math.sin(this.frame * 0.09) * 0.07;
      ctx.fillStyle = "#6d1bc1";
      ctx.shadowColor = "#b34cff";
      ctx.shadowBlur = size * 0.42;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.45, spriteHeight * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = "#db9cff";
      for (let index = 0; index < 4; index += 1) {
        const angle = this.frame * 0.035 + index * Math.PI / 2;
        const radius = size * (0.42 + (index % 2) * 0.12);
        ctx.fillRect(Math.cos(angle) * radius - 2, Math.sin(angle) * spriteHeight * 0.44 - 2, 4, 4);
      }
      ctx.restore();
    }
    if (actor.islandBoss) {
      const pulse = 0.9 + Math.sin(this.frame * 0.11) * 0.1;
      const auraColor = actor.islandBossEnraged ? "#ff4f57" : "#b84cff";
      ctx.save();
      ctx.translate(actor.x, actor.y - spriteHeight * 0.48);
      ctx.globalAlpha = 0.32 + Math.sin(this.frame * 0.08) * 0.06;
      ctx.fillStyle = auraColor;
      ctx.shadowColor = actor.islandBossEnraged ? "#ffb04a" : "#e195ff";
      ctx.shadowBlur = size * 0.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.43 * pulse, spriteHeight * 0.48 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = actor.islandBossEnraged ? "#ffc56e" : "#e6a4ff";
      ctx.lineWidth = Math.max(2, size * 0.025);
      ctx.setLineDash([size * 0.08, size * 0.055]);
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.56, spriteHeight * 0.53, this.frame * 0.008, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let index = 0; index < 4; index += 1) {
        const angle = this.frame * 0.035 + index * Math.PI / 2;
        ctx.fillStyle = index % 2 ? "#fff0a8" : "#f1c0ff";
        ctx.fillRect(
          Math.cos(angle) * size * 0.55 - 3,
          Math.sin(angle) * spriteHeight * 0.48 - 3,
          6,
          6
        );
      }
      ctx.restore();
      if (actor.islandBossBurstTimer > 0) {
        const burstDuration = actor.islandBossEnraged ? 1.2 : 0.9;
        const progress = 1 - actor.islandBossBurstTimer / burstDuration;
        ctx.save();
        ctx.translate(actor.x, actor.y - spriteHeight * 0.36);
        for (let index = 0; index < 3; index += 1) {
          const ringProgress = Math.min(1, progress + index * 0.18);
          ctx.globalAlpha = Math.max(0, 1 - ringProgress);
          ctx.strokeStyle = actor.islandBossEnraged
            ? index % 2 ? "#ffd678" : "#ff4f57"
            : index % 2 ? "#f5d3ff" : "#b84cff";
          ctx.lineWidth = Math.max(2, size * 0.026 * (1 - ringProgress * 0.35));
          ctx.beginPath();
          ctx.ellipse(
            0, 0,
            size * (0.28 + ringProgress * 1.1),
            spriteHeight * (0.22 + ringProgress * 0.72),
            this.frame * 0.012 + index * 0.24,
            0, Math.PI * 2
          );
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    if (image?.complete && image.naturalWidth && frame &&
        frame.x + animation.width <= image.naturalWidth && frame.y + animation.height <= image.naturalHeight) {
      const frameIndex = Math.floor(frame.x / animation.width);
      const bounds = animation.frameBounds?.[frameDirection]?.[frameIndex] || {
        left: 0, top: 0, right: animation.width, bottom: animation.height
      };
      const scale = spriteHeight / animationBodyHeight(animation);
      const width = animation.width * scale;
      const height = animation.height * scale;
      ctx.save();
      if (actor.spectral) ctx.filter = "brightness(.58) saturate(1.65) hue-rotate(235deg)";
      if (actor.hitFlash > 0) ctx.globalAlpha = 0.55 + Math.sin(this.frame) * 0.35;
      ctx.drawImage(
        image, frame.x, frame.y, animation.width, animation.height,
        actor.x - width / 2, actor.y - bounds.bottom * scale, width, height
      );
      ctx.restore();
    } else {
      ctx.fillStyle = "#fff";
      ctx.font = "bold 8px 'Pixelify Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(failedSpriteLoads.has(actor.species) ? "Error de sprite" : "Cargando…", actor.x, actor.y - 38);
    }

    if (actor.shield > 0) {
      ctx.strokeStyle = `${actor.data.color}bb`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const center = bodyCenter(actor);
      ctx.arc(center.x, center.y, size * 0.48 + Math.sin(this.frame * 0.16) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    const barWidth = isPlayer ? 86 : actor.islandBoss ? Math.max(120, size * 0.9) : 76;
    const barY = actor.y - spriteHeight - 14;
    ctx.fillStyle = "rgba(12,18,14,.82)";
    ctx.fillRect(actor.x - barWidth / 2, barY, barWidth, 9);
    ctx.fillStyle = actor.hp / actor.maxHp > 0.35 ? "#a8d875" : "#ee7968";
    ctx.fillRect(actor.x - barWidth / 2 + 1, barY + 1, (barWidth - 2) * Math.max(0, actor.hp / actor.maxHp), 7);
    if (isPlayer || actor.dummy || actor.islandBoss || actor.hp < actor.maxHp) {
      ctx.fillStyle = "rgba(14,20,17,.75)";
      ctx.font = "bold 9px 'Pixelify Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isPlayer ? "TÚ" : actor.dummy ? "DUMMY" : actor.data.name.toUpperCase(), actor.x, barY - 5);
    }
  }

  requestSpriteLoad(actor) {
    const key = actor.species;
    if (pendingSpriteLoads.has(key) || spriteLoadRetryTimers.has(key)) return;
    pendingSpriteLoads.add(key);
    loadPokemonAssets(key).then(() => {
      pendingSpriteLoads.delete(key);
      failedSpriteLoads.delete(key);
      spriteLoadAttempts.delete(key);
    }).catch(error => {
      pendingSpriteLoads.delete(key);
      const attempts = (spriteLoadAttempts.get(key) || 0) + 1;
      spriteLoadAttempts.set(key, attempts);
      if (attempts < 2) {
        const timer = window.setTimeout(() => {
          spriteLoadRetryTimers.delete(key);
          if (getAnimation(key, "idle")) return;
          this.requestSpriteLoad(actor);
        }, 350);
        spriteLoadRetryTimers.set(key, timer);
        return;
      }
      failedSpriteLoads.add(key);
      console.error(`No se pudieron cargar los sprites de ${actor.data.name} tras dos intentos.`, error);
    });
  }

  animationFrame(animation, time, direction = 0) {
    const durations = animation.durations;
    const total = durations.reduce((sum, duration) => sum + duration, 0);
    let remaining = Math.floor(time * 60) % total;
    let index = 0;
    while (index < durations.length - 1 && remaining >= durations[index]) {
      remaining -= durations[index];
      index += 1;
    }
    return { x: index * animation.width, y: direction * animation.height };
  }

  drawProjectiles(ctx) {
    for (const shot of this.combat.projectiles) {
      if (shot.age < 0) continue;
      const projectileScale = shot.owner?.species === "pikachu" ? 1 : 2;
      const bossProjectile = Boolean(shot.owner?.islandBoss);
      if (shot.projectileImage) {
        const projectileImage = getArenaImage(shot.projectileImage);
        if (projectileImage?.complete && projectileImage.naturalWidth) {
          const angle = Math.atan2(shot.vy, shot.vx);
          const height = IMPACTRUENO_HEIGHT * projectileScale;
          const width = height * projectileImage.naturalWidth / projectileImage.naturalHeight;
          drawElectricTrail(ctx, shot, IMPACTRUENO_TRAIL_HEIGHT);
          ctx.save();
          ctx.translate(shot.x, shot.y);
          ctx.rotate(angle + Math.PI / 2);
          drawElectricGfx(ctx, height, shot.age);
          ctx.globalAlpha = 1;
          ctx.drawImage(projectileImage, -width / 2, -height / 2, width, height);
          ctx.restore();
        }
        continue;
      }
      const frames = getAttackVfx(shot.vfx);
      if (frames?.length) {
        const frame = frames[Math.floor(shot.age * 12) % frames.length];
        const angle = Math.atan2(shot.vy, shot.vx);
        const size = bossProjectile
          ? clamp((shot.visualRadius || 8) * 7.5, 80, 112)
          : clamp((shot.visualRadius || 8) * 4.5, 32, 84) * projectileScale;
        if (bossProjectile && shot.trail?.length > 1) {
          ctx.save();
          ctx.globalAlpha = 0.62;
          ctx.strokeStyle = shot.color;
          ctx.shadowColor = shot.color;
          ctx.shadowBlur = size * 0.32;
          ctx.lineWidth = size * 0.12;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(shot.trail[0].x, shot.trail[0].y);
          for (const point of shot.trail.slice(1)) ctx.lineTo(point.x, point.y);
          ctx.lineTo(shot.x, shot.y);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.shadowColor = shot.color;
        ctx.shadowBlur = bossProjectile ? size * 0.38 : 0;
        drawVfxFrame(ctx, frame, shot.x, shot.y, size, angle, bossProjectile ? 1 : 0.9);
        ctx.restore();
        continue;
      }
      if (shot.effect === "coin") {
        const angle = Math.atan2(shot.vy, shot.vx);
        const opacity = clamp(shot.age * 5, 0, 1);
        ctx.save();
        ctx.translate(shot.x, shot.y);
        ctx.rotate(angle + Math.sin(shot.age * 20) * 0.35);
        ctx.scale(PROJECTILE_VISUAL_SCALE * projectileScale, PROJECTILE_VISUAL_SCALE * projectileScale);
        ctx.globalAlpha = opacity;
        ctx.strokeStyle = `${shot.color}99`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(-8, 0);
        ctx.stroke();
        ctx.fillStyle = "#8b5a28";
        ctx.fillRect(-10, -10, 20, 20);
        ctx.fillStyle = shot.color;
        ctx.fillRect(-9, -10, 19, 20);
        ctx.fillStyle = "#fff6b8";
        ctx.fillRect(-4, -6, 8, 12);
        ctx.fillRect(-1, -8, 3, 16);
        ctx.restore();
        continue;
      }
      if (shot.effect === "ceruledgeRain") {
        const angle = Math.atan2(shot.vy, shot.vx);
        const opacity = clamp(shot.age * 4, 0, 1);
        ctx.save();
        ctx.translate(shot.x, shot.y);
        ctx.rotate(angle + Math.PI / 2);
        ctx.globalAlpha = opacity;
        ctx.shadowColor = shot.color;
        ctx.shadowBlur = 18;
        ctx.fillStyle = shot.color;
        ctx.fillRect(-3, -26, 6, 52);
        ctx.fillStyle = "#f7d9ff";
        ctx.fillRect(-1, -24, 2, 44);
        ctx.beginPath();
        ctx.moveTo(-9, -19);
        ctx.lineTo(0, -31);
        ctx.lineTo(9, -19);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = opacity * 0.42;
        ctx.strokeStyle = shot.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 24);
        ctx.lineTo(0, 66);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const direction = Math.atan2(shot.vy, shot.vx);
      const effectSize = shot.visualRadius || 8;
      ctx.save();
      ctx.translate(shot.x, shot.y);
      ctx.rotate(direction);
      ctx.scale(PROJECTILE_VISUAL_SCALE * projectileScale, PROJECTILE_VISUAL_SCALE * projectileScale);
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = `${shot.color}55`;
      ctx.fillRect(-effectSize * 2, -effectSize * 0.55, effectSize * 2, effectSize * 1.1);
      ctx.fillStyle = shot.color;
      ctx.fillRect(-effectSize / 2, -effectSize / 2, effectSize, effectSize);
      ctx.fillStyle = "#fff6b8";
      ctx.fillRect(-effectSize * 0.2, -effectSize * 0.2, effectSize * 0.4, effectSize * 0.4);
      ctx.restore();
    }
  }

  drawEffects(ctx) {
    for (const effect of this.combat.effects) {
      const progress = 1 - effect.life / effect.maxLife;
      ctx.save();
      if (effect.kind === "lightningStrike") {
        const image = getArenaImage(effect.sprite);
        if (image?.complete && image.naturalWidth) {
          const frameWidth = image.naturalWidth / 3;
          const frame = Math.min(2, Math.floor(progress * 3));
          const size = effect.size;
          const fall = clamp(progress * 2, 0, 1);
          const flicker = 0.78 + Math.sin(progress * 72) * 0.22;
          ctx.globalAlpha = flicker * (1 - progress * 0.35);
          ctx.shadowColor = effect.color;
          ctx.shadowBlur = 18;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(
            image,
            frame * frameWidth, 0, frameWidth, image.naturalHeight,
            Math.round(effect.x - size / 2), Math.round(effect.y - size + (1 - fall) * 18), size, size
          );
        }
      } else if (effect.kind === "projectileImage") {
        const image = getArenaImage(effect.projectileImage);
        if (image?.complete && image.naturalWidth) {
          const height = effect.size * PROJECTILE_EFFECT_SCALE;
          const width = height * image.naturalWidth / image.naturalHeight;
          ctx.translate(effect.x, effect.y);
          ctx.rotate(effect.angle);
          const opacity = effect.life / effect.maxLife;
          drawElectricGfx(ctx, height, progress, opacity);
          ctx.globalAlpha = opacity;
          ctx.drawImage(image, -width / 2, -height / 2, width, height);
        }
      } else if (effect.kind === "slash") {
        ctx.translate(effect.x, effect.y);
        ctx.rotate(effect.angle);
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 7;
        ctx.globalAlpha = effect.life / effect.maxLife;
        ctx.beginPath();
        ctx.arc(0, 0, 38 + progress * 24, -0.9, 0.9);
        ctx.stroke();
      } else if (effect.kind === "beam") {
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = effect.width;
        ctx.globalAlpha = effect.life / effect.maxLife;
        ctx.beginPath();
        ctx.moveTo(effect.x, effect.y);
        ctx.lineTo(effect.x + effect.aim.x * effect.length, effect.y + effect.aim.y * effect.length);
        ctx.stroke();
      } else if (effect.kind === "wave" || effect.kind === "target" || effect.kind === "area" || effect.kind === "shield" || effect.kind === "blink") {
        const maxRadius = effect.radius || 34;
        const radius = effect.kind === "wave" ? 30 + progress * maxRadius : maxRadius * (0.55 + progress * 0.45);
        ctx.globalAlpha = effect.kind === "area" || effect.kind === "shield" ? 0.16 : (effect.life / effect.maxLife) * 0.7;
        ctx.fillStyle = effect.color;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = effect.life / effect.maxLife;
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = effect.kind === "wave" ? 5 : 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        if (effect.specialKind === "rootGarden" || effect.specialKind === "shadowVortex") {
          ctx.globalAlpha = effect.life / effect.maxLife;
          ctx.lineWidth = effect.specialKind === "rootGarden" ? 4 : 3;
          ctx.setLineDash(effect.specialKind === "rootGarden" ? [8, 9] : [3, 8]);
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, radius * (0.72 + Math.sin(this.frame * 0.12) * 0.06), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (effect.specialKind === "rootGarden") {
            for (let index = 0; index < 12; index += 1) {
              const angle = index * Math.PI / 6 + this.frame * 0.006;
              ctx.fillRect(effect.x + Math.cos(angle) * radius - 3, effect.y + Math.sin(angle) * radius - 7, 7, 14);
            }
          } else {
            ctx.beginPath();
            ctx.arc(effect.x, effect.y, radius * 0.42, -progress * Math.PI * 3, Math.PI * 1.4 - progress * Math.PI * 3);
            ctx.stroke();
          }
        } else if (effect.specialKind === "rayoTelegraph") {
          ctx.globalAlpha = effect.life / effect.maxLife;
          ctx.strokeStyle = "#fff7b0";
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, radius * (0.78 + Math.sin(this.frame * 0.18) * 0.08), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(effect.x, effect.y - radius * 0.9);
          ctx.lineTo(effect.x, effect.y + radius * 0.9);
          ctx.moveTo(effect.x - radius * 0.45, effect.y);
          ctx.lineTo(effect.x + radius * 0.45, effect.y);
          ctx.stroke();
        } else if (effect.specialKind === "tidalGuard") {
          ctx.globalAlpha = effect.life / effect.maxLife * 0.7;
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, radius * 0.76, 0, Math.PI * 2);
          ctx.stroke();
        } else if (effect.specialKind === "fireMeteor") {
          ctx.globalAlpha = effect.life / effect.maxLife * 0.55;
          ctx.fillStyle = "#ffd45c";
          for (let index = 0; index < 10; index += 1) {
            const angle = index * Math.PI / 5 + progress * 0.6;
            ctx.fillRect(effect.x + Math.cos(angle) * radius - 4, effect.y + Math.sin(angle) * radius - 4, 8, 8);
          }
        } else if (effect.specialKind === "ceruledgeFury") {
          ctx.globalAlpha = effect.life / effect.maxLife * 0.72;
          ctx.strokeStyle = "#f4cfff";
          ctx.lineWidth = 3;
          ctx.setLineDash([14, 7]);
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, radius * (0.74 + Math.sin(this.frame * 0.15) * 0.08), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          for (let index = 0; index < 8; index += 1) {
            const angle = index * Math.PI / 4 + this.frame * 0.025;
            const inner = radius * 0.18;
            const outer = radius * (0.72 + (index % 2) * 0.12);
            ctx.globalAlpha = 0.38 + (index % 3) * 0.12;
            ctx.strokeStyle = index % 2 ? "#fff1bd" : effect.color;
            ctx.lineWidth = index % 3 === 0 ? 5 : 2;
            ctx.beginPath();
            ctx.moveTo(effect.x + Math.cos(angle) * inner, effect.y + Math.sin(angle) * inner);
            ctx.lineTo(effect.x + Math.cos(angle) * outer, effect.y + Math.sin(angle) * outer);
            ctx.stroke();
          }
        }
      } else if (effect.kind === "rootBind") {
        ctx.translate(effect.x, effect.y);
        ctx.globalAlpha = clamp(effect.life / effect.maxLife, 0, 1);
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 5;
        for (let index = 0; index < 4; index += 1) {
          const angle = index * Math.PI / 2 + this.frame * 0.035;
          ctx.save();
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.arc(0, 0, effect.radius, -0.5, 1.1);
          ctx.stroke();
          ctx.fillStyle = "#d9f19a";
          ctx.fillRect(effect.radius - 4, -4, 9, 9);
          ctx.restore();
        }
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, effect.radius * 0.73, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (effect.kind === "specialAura") {
        const pulse = 1 + Math.sin(this.frame * 0.16) * 0.08;
        ctx.globalAlpha = 0.68 * effect.life / effect.maxLife;
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 7]);
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius * 0.72, this.frame * 0.025, Math.PI * 2 + this.frame * 0.025);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#fff6c1";
        for (let index = 0; index < 8; index += 1) {
          const angle = index * Math.PI / 4 + this.frame * 0.018;
          const x = effect.x + Math.cos(angle) * effect.radius * pulse;
          const y = effect.y + Math.sin(angle) * effect.radius * pulse;
          ctx.fillRect(Math.round(x - 3), Math.round(y - 3), 6, 6);
        }
      } else if (effect.kind === "timeStop") {
        const radius = effect.radius * (0.35 + progress * 0.65);
        ctx.globalAlpha = effect.life / effect.maxLife;
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, radius * 0.74, -progress * 2, Math.PI * 2 - progress * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let index = 0; index < 12; index += 1) {
          const angle = index * Math.PI / 6 + this.frame * 0.004;
          const inner = radius * 0.83;
          ctx.fillRect(effect.x + Math.cos(angle) * inner - 3, effect.y + Math.sin(angle) * inner - 3, 6, 6);
        }
      } else if (effect.kind === "specialBurst") {
        ctx.globalAlpha = effect.life / effect.maxLife;
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 4;
        for (let index = 0; index < 3; index += 1) {
          const size = effect.radius * (0.45 + progress * 0.95) * (1 - index * 0.16);
          ctx.save();
          ctx.translate(effect.x, effect.y);
          ctx.rotate(Math.PI / 4 + index * 0.18);
          ctx.strokeRect(-size / 2, -size / 2, size, size);
          ctx.restore();
        }
      } else if (effect.kind === "spark") {
        ctx.globalAlpha = effect.life / effect.maxLife;
        ctx.fillStyle = effect.color;
        ctx.fillRect(Math.round(effect.x - effect.size / 2), Math.round(effect.y - effect.size / 2), effect.size, effect.size);
      } else if (effect.kind === "dashTrail") {
        ctx.translate(effect.x, effect.y);
        ctx.rotate(effect.angle);
        ctx.globalAlpha = effect.life / effect.maxLife;
        ctx.fillStyle = effect.color;
        ctx.fillRect(-effect.size * 1.7, -3, effect.size * 1.7, 6);
        ctx.fillStyle = "#fff8d8";
        ctx.fillRect(-effect.size * 1.25, -1, effect.size * 1.25, 2);
        ctx.fillStyle = effect.color;
        ctx.fillRect(-effect.size * 1.1, -8, effect.size * 0.55, 3);
        ctx.fillRect(-effect.size * 0.9, 5, effect.size * 0.45, 3);
      } else if (effect.kind === "impact" || effect.kind === "dash") {
        ctx.globalAlpha = effect.life / effect.maxLife;
        ctx.fillStyle = effect.color;
        ctx.fillRect(effect.x - 5, effect.y - 5, 10, 10);
        ctx.fillStyle = "#fff5c8";
        ctx.fillRect(effect.x - 2, effect.y - 2, 4, 4);
      }
      ctx.restore();
      this.drawEffectVfx(ctx, effect, progress);
    }
  }

  drawEffectVfx(ctx, effect, progress) {
    const frames = getAttackVfx(effect.vfx);
    if (!frames?.length) return;
    const frame = frames[Math.min(frames.length - 1, Math.floor(progress * frames.length))];
    const opacity = clamp(effect.life / effect.maxLife, 0, 1) * 0.9;
    if (effect.kind === "beam") {
      const spacing = effect.vfxSize || 52;
      const count = Math.ceil(effect.length / spacing);
      const angle = Math.atan2(effect.aim.y, effect.aim.x);
      for (let index = 0; index < count; index += 1) {
        const distance = (index * spacing + progress * spacing * 2) % effect.length;
        drawVfxFrame(
          ctx, frame,
          effect.x + effect.aim.x * distance,
          effect.y + effect.aim.y * distance,
          spacing, angle, opacity
        );
      }
      return;
    }
    const angle = Number.isFinite(effect.angle)
      ? effect.angle
      : effect.aim ? Math.atan2(effect.aim.y, effect.aim.x) : 0;
    const offset = effect.kind === "slash" ? (effect.vfxSize || 72) * 0.32 : 0;
    const pulse = 0.82 + Math.sin(progress * Math.PI) * 0.26;
    const size = clamp(effect.vfxSize || effect.size || effect.radius * 1.15 || 64, 32, 220) * pulse;
    drawVfxFrame(
      ctx, frame,
      effect.x + Math.cos(angle) * offset,
      effect.y + Math.sin(angle) * offset,
      size, angle, opacity
    );
  }

  drawDamage(ctx) {
    for (const text of this.combat.texts) {
      const progress = 1 - text.life / text.maxLife;
      const scale = text.critical ? 1.25 + Math.sin(progress * Math.PI) * 0.12 : 1 + (1 - progress) * 0.28;
      ctx.save();
      ctx.globalAlpha = clamp(text.life / text.maxLife, 0, 1);
      ctx.translate(text.x, text.y);
      ctx.scale(scale, scale);
      ctx.font = text.critical ? "bold 17px 'Pixelify Sans', sans-serif" : "bold 16px 'Pixelify Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#231c39";
      ctx.strokeText(text.text, 0, 0);
      ctx.fillStyle = text.color;
      ctx.fillText(text.text, 0, 0);
      ctx.restore();
    }
  }

  drawAim(ctx) {
    const mouse = this.combat.mouse;
    const autoTarget = this.combat.player ? this.combat.aimTarget(this.combat.player) : null;
    const camera = this.combat.camera;
    const targetCenter = autoTarget ? bodyCenter(autoTarget) : null;
    const aimX = this.combat.mouse.hasPosition
      ? mouse.x
      : targetCenter
        ? camera.offsetX + (targetCenter.x - camera.x) * camera.zoom
        : mouse.x;
    const aimY = this.combat.mouse.hasPosition
      ? mouse.y
      : targetCenter
        ? camera.offsetY + (targetCenter.y - camera.y) * camera.zoom
        : mouse.y;
    const selectedAbility = Number.isInteger(this.combat.selectedAbility)
      ? this.combat.player?.data.moves[this.combat.selectedAbility]
      : null;
    const radius = selectedAbility ? 14 : autoTarget ? 10 : 7;
    ctx.strokeStyle = selectedAbility?.color || (autoTarget ? "#fff2a1" : "rgba(244,247,226,.7)");
    ctx.lineWidth = selectedAbility || autoTarget ? 2 : 1;
    ctx.beginPath();
    ctx.arc(aimX, aimY, radius, 0, Math.PI * 2);
    ctx.moveTo(aimX - radius - 5, aimY);
    ctx.lineTo(aimX - 4, aimY);
    ctx.moveTo(aimX + 4, aimY);
    ctx.lineTo(aimX + radius + 5, aimY);
    ctx.moveTo(aimX, aimY - radius - 5);
    ctx.lineTo(aimX, aimY - 4);
    ctx.moveTo(aimX, aimY + 4);
    ctx.lineTo(aimX, aimY + radius + 5);
    ctx.stroke();
    if (selectedAbility) {
      ctx.fillStyle = selectedAbility.color;
      ctx.font = "bold 9px 'Pixelify Sans', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(selectedAbility.name.toUpperCase(), aimX + radius + 10, aimY - radius - 6);
    } else if (autoTarget) {
      ctx.fillStyle = "#fff2a1";
      ctx.font = "bold 8px 'Pixelify Sans', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("AUTO", aimX + radius + 8, aimY - radius - 4);
    }
  }

}
