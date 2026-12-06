import { getAnimation, getPokemonPreview, getSprite, loadAssets, loadPokemonAssets, loadPokemonPreview } from "./assets.js?v=dynamic-sprites-1";
import { ARENAS, BASIC_ATTACK_COOLDOWN, DIFFICULTIES, getAbilityCooldown, getPokemonSizeScale, MODES, POKEMON, POKEMON_KEYS } from "./data.js?v=pages-release-1";
import { ArenaCombat, DASH_RECHARGE_TIME } from "./combat.js?v=dynamic-sprites-1";
import { ArenaRenderer } from "./renderer.js?v=dynamic-sprites-1";
import { playSound, setSoundVolume } from "./audio.js?v=chest-gacha-8";
import { setWorldAudioVolume, setWorldMenuActive } from "./world-audio.js?v=global-ui-1";
import { ProgressionService, getPokemonEffectiveStats, getRankForElo, getRankedOpponentElo, RANKS } from "../progression/service.js?v=creator-code-3";
import { getPokemonRarity, RARITIES } from "../progression/catalog.js?v=chest-room-1";
import { ProgressionUI } from "../progression/ui.js?v=progression-onboarding-once-2";
import { createCombatPokemon } from "../progression/moves.js?v=pages-release-2";
import { OnlineRoom } from "./online.js?v=accounts-2";
import { createOnlineTeam, hydrateOnlineTeam, serializeOnlineTeam } from "./online-team.js?v=online-builds-1";
import { AccountClient } from "./account-client.js?v=accounts-2";
import { preloadSpriteAssets as preloadTrainerSpriteAssets } from "../../assets/trainer-editor/js/data/sprites.js?v=trainer-assets-4";

const $ = selector => document.querySelector(selector);
const setupScreen = $("#setup-screen");
const combatScreen = $("#combat-screen");
const onlineScreen = $("#online-screen");
const canvas = $("#arena-canvas");
const roster = $("#pokemon-roster");
const detail = $("#pokemon-detail");
const pokemonPicker = $("#pokemon-picker");
const pokemonPickerToggle = $("#pokemon-picker-toggle");
const pokemonSearch = $("#pokemon-search");
const pokemonTypeFilters = $("#pokemon-type-filters");
const pokemonEmpty = $("#pokemon-empty");
const pokemonRosterMore = $("#pokemon-roster-more");
const rosterCount = $("#roster-count");
const selectedDexName = $("#dex-selected-name");
const selectedDexSprite = $("#dex-selected-sprite");
const practiceMap = $("#practice-map");
const practiceMapArt = practiceMap.querySelector(".practice-map-art");
const practiceWorld = $("#practice-world");
const practiceWorldStatus = $("#practice-world-status");
const practiceWorldExit = $("#practice-world-exit");
const practiceTerminal = $("#practice-terminal");
const practiceTerminalTitle = $("#practice-terminal-title");
const practiceTerminalMessage = $("#practice-terminal-message");
const practiceTerminalClose = $("#practice-terminal-close");
const practiceInteractionPrompt = $("#practice-interaction-prompt");
const practiceZoneButtons = [...document.querySelectorAll("[data-practice-zone]")];
const teamSelection = $("#team-selection");
const teamSelectionSlots = $("#team-selection-slots");
const teamSelectionMessage = $("#team-selection-message");
const teamSwitchOverlay = $("#team-switch-overlay");
const teamSwitchOptions = $("#team-switch-options");
const teamSwitchCopy = $("#team-switch-copy");
const teamStatus = $("#team-status");
const onlineStatus = $("#online-status");
const touchJoystick = $("#touch-joystick");
const touchJoystickKnob = $("#touch-joystick-knob");
const touchAttackButton = $("#touch-attack");
const touchDashButton = $("#touch-dash");
const touchInputAvailable = navigator.maxTouchPoints > 0 || window.matchMedia("(any-pointer: coarse)").matches;
const onlineCodeInput = $("#online-room-code");
const onlineCopyCode = $("#online-copy-code");
const onlineTeamSlots = $("#online-team-slots");
const onlineTeamMessage = $("#online-team-message");
const onlinePokemonRoster = $("#online-pokemon-roster");
const onlineArenaSelect = $("#online-arena-select");
const friendRequestsList = $("#friend-requests-list");
const outgoingFriendRequests = $("#outgoing-friend-requests");
const onlineFriendsList = $("#online-friends-list");
const friendRequestDialog = $("#friend-request-dialog");
let activeFriendRequest = null;
const friendRequestQueue = [];
const accountClient = new AccountClient({
  onStatus: handleAccountStatus,
  onPresenceMessage: handlePresenceMessage,
  onPresenceStatus: handlePresenceStatus
});
globalThis.pokerevengeAccountSync = accountClient;
const overlay = $("#combat-overlay");
const abilityBar = $("#ability-bar");
const dashCharges = $("#dash-charges");
const roundAnnouncement = $("#round-announcement");
const roundTitle = $("#round-title");
const roundValue = $("#round-value");
const roundScoreline = $("#round-scoreline");
const preview = $("#selection-preview");
const previewContext = preview.getContext("2d");
const loadingOverlay = $("#loading-overlay");
const loadingMessage = $("#loading-message");
const loadingProgress = $("#loading-progress");
const loadingProgressBar = $("#loading-progress-bar");
const loadingProgressLabel = $("#loading-progress-label");
const loadingProgressValue = $("#loading-progress-value");
const activeLoadingOperations = new Map();
let loadingOperationId = 0;
let loadingHideTimer = 0;
let loadingOverlayModal = false;
let startupAssetProgress = 0;
let startupOnboardingProgress = 0;
let startupProgressReporter = null;
let selection = { pokemon: "bulbasaur", team: [], mode: "duel", difficulty: "easy", arena: "ruins" };
let combat;
let renderer;
let progression;
let progressionUi;
let activeMatchMode = null;
let pendingMatchMode = null;
let activeRankedMatch = null;
let activeMatchId = null;
let practiceWorldActive = false;
let practicePlayerPosition = { x: 640, y: 570 };
let practicePlayerMoving = false;
let practiceFacing = 0;
let practicePath = [];
let practicePathIndex = 0;
let practicePendingZone = null;
let practiceNearbyZone = null;
let practiceHeldKeys = new Set();
let practiceMovementFrame = 0;
let practiceLastFrame = 0;
let failedResultSave = null;
let resultSaveErrorMessage = "";
let selectedAbilityIndex = null;
let animationFrame = 0;
let lastFrame = 0;
let noticeTimer = 0;
let previewFrame = 0;
let specialFrame = 0;
let specialTimer = 0;
let ultraDashIntroActor = null;
let selectedPokemonType = "all";
let visibleRosterLimit = 60;
let abilityPokemonKey = null;
let onlineRoom = null;
let onlineIntent = null;
let onlineMatchData = null;
let onlineTeam = [];
let onlineArena = "ruins";
let onlineTeamLocked = false;
let onlineSnapshotTimer = 0;
let touchPointerId = null;
let touchJoystickVector = { x: 0, y: 0 };
let touchAimVector = { x: 1, y: 0 };
const touchMovementKeys = new Set();
let lastOnlinePointerSent = 0;

function isTeamMode(mode = selection.mode) {
  return mode === "duel" || mode === "ranked" || mode === "online";
}

function reportStartupProgress() {
  const weightedProgress = startupAssetProgress * 0.85 + startupOnboardingProgress * 0.15;
  startupProgressReporter?.(6 + weightedProgress * 0.9);
}

const ONBOARDING_PRELOAD_IMAGES = [
  "assets/onboarding/lab-background.png",
  "assets/onboarding/professor-idle.png",
  "assets/onboarding/professor-talk.png",
  "assets/onboarding/professor-think.png",
  "assets/onboarding/professor-happy.png"
];
const onboardingVoiceAudio = new Audio("assets/onboarding/professor-talking.mp3");
onboardingVoiceAudio.preload = "auto";
onboardingVoiceAudio.loop = true;
onboardingVoiceAudio.volume = 0.3;

function preloadOnboardingImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      if (typeof image.decode !== "function") {
        resolve(image);
        return;
      }
      image.decode().then(() => resolve(image), reject);
    };
    image.onerror = () => reject(new Error(`No se pudo precargar el recurso visual ${url}.`));
    image.src = url;
  });
}

function waitForOnboardingVoiceAudio() {
  return new Promise((resolve, reject) => {
    const onCanPlayThrough = () => {
      cleanup();
      resolve(onboardingVoiceAudio);
    };
    const onError = () => {
      cleanup();
      reject(new Error("No se pudo precargar el audio de la introducción."));
    };
    const cleanup = () => {
      onboardingVoiceAudio.removeEventListener("canplaythrough", onCanPlayThrough);
      onboardingVoiceAudio.removeEventListener("error", onError);
    };

    if (onboardingVoiceAudio.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) {
      resolve(onboardingVoiceAudio);
      return;
    }

    onboardingVoiceAudio.addEventListener("canplaythrough", onCanPlayThrough, { once: true });
    onboardingVoiceAudio.addEventListener("error", onError, { once: true });
    onboardingVoiceAudio.load();
  });
}

function waitForTrainerEditor() {
  const iframe = $("#welcome-trainer-skin");
  if (!iframe) return Promise.reject(new Error("No se encontró el creador del entrenador."));
  const expectedUrl = new URL(iframe.getAttribute("src"), window.location.href).href;
  const isReady = () => iframe.contentDocument?.readyState === "complete"
    && iframe.contentWindow.location.href === expectedUrl;
  const waitForSprites = () => {
    const spriteAssetsReady = iframe.contentWindow.trainerEditorAssetsReady;
    if (!spriteAssetsReady || typeof spriteAssetsReady.then !== "function") {
      return Promise.reject(new Error("El creador del entrenador no confirmó la carga de sus accesorios."));
    }
    return Promise.resolve(spriteAssetsReady).then(() => iframe);
  };
  if (isReady()) return waitForSprites();

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      iframe.removeEventListener("load", onLoad);
      iframe.removeEventListener("error", onError);
    };
    const onLoad = () => {
      if (!isReady()) return;
      cleanup();
      waitForSprites().then(resolve, reject);
    };
    const onError = () => {
      cleanup();
      reject(new Error("No se pudo cargar el creador del entrenador."));
    };
    iframe.addEventListener("load", onLoad);
    iframe.addEventListener("error", onError, { once: true });
  });
}

function preloadOnboardingAssets() {
  const trainerEditorReady = waitForTrainerEditor();
  const resources = [
    ...ONBOARDING_PRELOAD_IMAGES.map(preloadOnboardingImage),
    waitForOnboardingVoiceAudio(),
    trainerEditorReady,
    trainerEditorReady.then(() => preloadTrainerSpriteAssets())
  ];
  let completedResources = 0;
  return Promise.all(resources.map(resource => resource.then(value => {
    completedResources += 1;
    startupOnboardingProgress = completedResources / resources.length * 100;
    reportStartupProgress();
    return value;
  })));
}

const onboardingAssetsReady = preloadOnboardingAssets();
const assetsReady = Promise.all([
  loadAssets(progress => {
    startupAssetProgress = progress;
    reportStartupProgress();
  }),
  onboardingAssetsReady
]);

function renderLoadingOperation(operation) {
  loadingMessage.textContent = operation.message;
  loadingOverlay.classList.toggle("is-indeterminate", operation.progress === null);
  if (operation.progress === null) {
    loadingProgress.removeAttribute("aria-valuenow");
    loadingProgress.setAttribute("aria-valuetext", "Operación en curso");
    loadingProgressLabel.textContent = "EN CURSO";
    loadingProgressValue.textContent = "";
    loadingProgressBar.style.removeProperty("width");
    return;
  }
  const progress = Math.max(0, Math.min(100, operation.progress));
  loadingProgress.setAttribute("aria-valuenow", String(Math.round(progress)));
  loadingProgress.setAttribute("aria-valuetext", `Progreso aproximado: ${Math.round(progress)} %`);
  loadingProgressLabel.textContent = "AVANCE APROXIMADO";
  loadingProgressValue.textContent = `${Math.round(progress)}%`;
  loadingProgressBar.style.width = `${progress}%`;
}

function renderLatestLoadingOperation() {
  const operation = [...activeLoadingOperations.values()].pop();
  if (operation) renderLoadingOperation(operation);
}

loadingOverlay.addEventListener("cancel", event => event.preventDefault());

function showLoadingOverlay() {
  window.clearTimeout(loadingHideTimer);
  loadingHideTimer = 0;
  loadingOverlay.classList.remove("is-leaving");
  if (!loadingOverlayModal) {
    if (loadingOverlay.open) loadingOverlay.close();
    loadingOverlay.showModal();
    loadingOverlayModal = true;
  }
  loadingOverlay.classList.add("is-visible");
  renderLatestLoadingOperation();
}

function hideLoadingOverlay() {
  if (!loadingOverlayModal) return;
  window.clearTimeout(loadingHideTimer);
  loadingOverlay.classList.remove("is-visible");
  loadingOverlay.classList.add("is-leaving");
  loadingHideTimer = window.setTimeout(() => {
    if (activeLoadingOperations.size > 0) return;
    loadingOverlay.close();
    loadingOverlayModal = false;
    loadingOverlay.classList.remove("is-leaving", "is-indeterminate");
    loadingHideTimer = 0;
  }, 240);
}

function withLoading(message, action, { onProgress } = {}) {
  const operationId = ++loadingOperationId;
  const operation = { message, timer: 0, progress: onProgress ? 0 : null };
  activeLoadingOperations.set(operationId, operation);
  const reportProgress = value => {
    operation.progress = Math.max(0, Math.min(100, value));
    const latestOperation = [...activeLoadingOperations.values()].pop();
    if (loadingOverlayModal && latestOperation === operation) {
      renderLoadingOperation(operation);
    }
  };
  onProgress?.(reportProgress);
  operation.timer = window.setTimeout(() => {
    if (!activeLoadingOperations.has(operationId)) return;
    showLoadingOverlay();
  }, 140);
  if (loadingOverlay.open) showLoadingOverlay();
  let result;
  try {
    result = action();
  } catch (error) {
    result = Promise.reject(error);
  }
  let succeeded = false;
  return Promise.resolve(result).then(value => {
    succeeded = true;
    return value;
  }).finally(() => {
    window.clearTimeout(operation.timer);
    if (succeeded && operation.progress !== null) reportProgress(100);
    activeLoadingOperations.delete(operationId);
    if (activeLoadingOperations.size === 0) {
      hideLoadingOverlay();
      return;
    }
    renderLatestLoadingOperation();
  });
}

const pokemonAnimationMetrics = new Map();

function getPokemonAnimationMetrics(key) {
  const cached = pokemonAnimationMetrics.get(key);
  if (cached) return cached;
  const idle = getAnimation(key, "idle");
  const walk = getAnimation(key, "walk") || idle;
  if (!idle || !walk) return null;
  const getVisibleMetrics = animation => {
    const frames = (animation.frameBounds || []).flat().filter(Boolean);
    if (!frames.length) {
      return {
        leftReach: animation.width / 2,
        rightReach: animation.width / 2,
        height: animation.height
      };
    }
    return {
      leftReach: Math.max(0, ...frames.map(frame =>
        (frame.centerX ?? (frame.left + frame.right) / 2) - frame.left
      )),
      rightReach: Math.max(0, ...frames.map(frame =>
        frame.right - (frame.centerX ?? (frame.left + frame.right) / 2)
      )),
      height: Math.max(...frames.map(frame => frame.bottom - frame.top))
    };
  };
  const idleMetrics = getVisibleMetrics(idle);
  const walkMetrics = getVisibleMetrics(walk);
  const metrics = {
    width: Math.max(idleMetrics.leftReach, walkMetrics.leftReach)
      + Math.max(idleMetrics.rightReach, walkMetrics.rightReach),
    height: Math.max(idleMetrics.height, walkMetrics.height)
  };
  pokemonAnimationMetrics.set(key, metrics);
  return metrics;
}

const pendingAnimatedSpriteLoads = new Set();
const animatedSpriteLoadAttempts = new Map();
const animatedSpriteLoadRetryTimers = new Map();

function requestAnimatedSpriteLoad(key) {
  if (getAnimation(key, "idle") || pendingAnimatedSpriteLoads.has(key) || animatedSpriteLoadRetryTimers.has(key)) return;
  const attempts = animatedSpriteLoadAttempts.get(key) || 0;
  if (attempts >= 2) return;
  animatedSpriteLoadAttempts.set(key, attempts + 1);
  pendingAnimatedSpriteLoads.add(key);
  loadPokemonAssets(key).catch(error => {
    if (attempts === 0) {
      const timer = window.setTimeout(() => {
        animatedSpriteLoadRetryTimers.delete(key);
        requestAnimatedSpriteLoad(key);
      }, 300);
      animatedSpriteLoadRetryTimers.set(key, timer);
      return;
    }
    console.error(`No se pudieron cargar las animaciones de ${POKEMON[key]?.name || key}.`, error);
  }).finally(() => {
    pendingAnimatedSpriteLoads.delete(key);
  });
}

function drawAnimatedPokemonFrame(canvasElement, key, animationName, direction, now, useVisibleBounds = false) {
  const sprite = getSprite(key);
  let animation = getAnimation(key, animationName);
  let animationImage = sprite?.[animationName];
  if (!animation || !animationImage?.complete || !animationImage.naturalWidth) {
    animation = getAnimation(key, "idle");
    animationImage = sprite?.idle;
  }
  if (!animationImage?.complete || !animationImage.naturalWidth || !animation) {
    requestAnimatedSpriteLoad(key);
    return;
  }

  const context = canvasElement.getContext("2d");
  const width = canvasElement.clientWidth;
  const height = canvasElement.clientHeight;
  if (!context || !width || !height) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const backingWidth = Math.max(1, Math.round(width * ratio));
  const backingHeight = Math.max(1, Math.round(height * ratio));
  if (canvasElement.width !== backingWidth || canvasElement.height !== backingHeight) {
    canvasElement.width = backingWidth;
    canvasElement.height = backingHeight;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, width, height);

  const total = animation.durations.reduce((sum, duration) => sum + duration, 0);
  let remaining = Math.floor(now / 1000 * 60) % total;
  let frame = 0;
  while (frame < animation.durations.length - 1 && remaining >= animation.durations[frame]) {
    remaining -= animation.durations[frame];
    frame += 1;
  }
  const species = POKEMON[key];
  const pokemonSizeScale = getPokemonSizeScale(species.id, species.heightMeters);
  if (useVisibleBounds) {
    const directionRow = Math.min(direction, Math.max(0, (animation.frameBounds?.length || 1) - 1));
    const sourceBounds = animation.frameBounds?.[directionRow]?.[frame] || {
      left: 0,
      top: 0,
      right: animation.width,
      bottom: animation.height,
      centerX: animation.width / 2
    };
    const metrics = getPokemonAnimationMetrics(key);
    if (!metrics) return;
    const scale = Math.min(
      Math.min(4.2, height * 0.78 / metrics.height) * pokemonSizeScale,
      width * 0.84 / metrics.width
    );
    const sourceWidth = sourceBounds.right - sourceBounds.left;
    const sourceHeight = sourceBounds.bottom - sourceBounds.top;
    const drawWidth = sourceWidth * scale;
    const drawHeight = sourceHeight * scale;
    const anchorX = sourceBounds.centerX ?? (sourceBounds.left + sourceBounds.right) / 2;
    const x = width / 2 - (anchorX - sourceBounds.left) * scale;
    const y = height * 0.79 - drawHeight;
    context.fillStyle = "rgba(34,58,39,.2)";
    context.fillRect(width / 2 - drawWidth * 0.28, height * 0.79 + 3, drawWidth * 0.56, 5);
    context.drawImage(
      animationImage,
      frame * animation.width + sourceBounds.left,
      directionRow * animation.height + sourceBounds.top,
      sourceWidth,
      sourceHeight,
      x,
      y,
      drawWidth,
      drawHeight
    );
    return;
  }

  const scale = Math.min(4.2, height * 0.78 / animation.height) * pokemonSizeScale;
  const drawWidth = animation.width * scale;
  const drawHeight = animation.height * scale;
  const x = (width - drawWidth) / 2;
  const y = height * 0.79 - drawHeight;
  context.fillStyle = "rgba(34,58,39,.2)";
  context.fillRect(width / 2 - drawWidth * 0.28, height * 0.79 + 3, drawWidth * 0.56, 5);
  context.drawImage(
    animationImage,
    frame * animation.width,
    0,
    animation.width,
    animation.height,
    x,
    y,
    drawWidth,
    drawHeight
  );
}

function renderSelectionPreview(now) {
  if (setupScreen.classList.contains("hidden")) {
    previewFrame = 0;
    return;
  }
  const animationName = practiceWorldActive && practicePlayerMoving ? "walk" : "idle";
  if (practiceWorldActive && progressionUi) {
    progressionUi.drawTrainerWorldSprite(preview, animationName, practiceFacing, now);
  } else {
    drawAnimatedPokemonFrame(preview, selection.pokemon, animationName, practiceFacing, now, practiceWorldActive);
  }
  previewFrame = requestAnimationFrame(renderSelectionPreview);
}

function scheduleSelectionPreview() {
  cancelAnimationFrame(previewFrame);
  previewContext.clearRect(0, 0, preview.clientWidth, preview.clientHeight);
  previewFrame = requestAnimationFrame(renderSelectionPreview);
}

const dexSpriteLoads = new Map();

function handleDexSpriteIntersections(entries, observer) {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    observer.unobserve(entry.target);
    requestDexSpriteLoad(entry.target.dataset.pokemon);
  }
}

const dexSpriteObserver = typeof IntersectionObserver === "function"
  ? new IntersectionObserver(handleDexSpriteIntersections, { rootMargin: "72px" })
  : null;
const rosterDexSpriteObserver = typeof IntersectionObserver === "function"
  ? new IntersectionObserver(handleDexSpriteIntersections, { root: roster, rootMargin: "72px" })
  : null;

function requestDexSpriteLoad(key, retry = 0) {
  if (!key || dexSpriteLoads.has(key)) return;
  const loading = loadPokemonPreview(key).then(() => {
    dexSpriteLoads.delete(key);
    document.querySelectorAll("canvas[data-pokemon]").forEach(canvas => {
      if (canvas.dataset.pokemon === key) drawDexSprite(canvas, key);
    });
  }).catch(error => {
    dexSpriteLoads.delete(key);
    if (retry === 0) {
      window.setTimeout(() => requestDexSpriteLoad(key, 1), 300);
      return;
    }
    console.error(`No se pudieron cargar los sprites de ${POKEMON[key].name}.`, error);
  });
  dexSpriteLoads.set(key, loading);
}

function stopObservingDexSprite(canvasElement) {
  dexSpriteObserver?.unobserve(canvasElement);
  rosterDexSpriteObserver?.unobserve(canvasElement);
}

function drawDexSprite(canvasElement, key) {
  const context = canvasElement.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, canvasElement.width, canvasElement.height);
  const preview = getPokemonPreview(key);
  if (!preview?.image.complete || !preview.image.naturalWidth || !preview.frameWidth || !preview.frameHeight) {
    if (canvasElement.closest(".chest-gacha-screen")) requestDexSpriteLoad(key);
    else if (canvasElement.isConnected) {
      const observer = canvasElement.closest("#pokemon-roster")
        ? rosterDexSpriteObserver
        : dexSpriteObserver;
      if (observer) observer.observe(canvasElement);
      else requestDexSpriteLoad(key);
    }
    return;
  }
  stopObservingDexSprite(canvasElement);

  const sourceWidth = preview.frameWidth;
  const sourceHeight = preview.frameHeight;
  const scale = Math.min(canvasElement.width * 0.78 / sourceWidth, canvasElement.height * 0.78 / sourceHeight);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  context.imageSmoothingEnabled = false;
  context.drawImage(
    preview.image,
    0, 0, sourceWidth, sourceHeight,
    (canvasElement.width - width) / 2, (canvasElement.height - height) / 2, width, height
  );
}

function drawDexSprites() {
  drawDexSprite(selectedDexSprite, selection.pokemon);
  setupScreen.querySelectorAll("canvas[data-pokemon]").forEach(sprite => drawDexSprite(sprite, sprite.dataset.pokemon));
  if (!onlineScreen.hidden) {
    onlineScreen.querySelectorAll("canvas[data-pokemon]").forEach(sprite => drawDexSprite(sprite, sprite.dataset.pokemon));
  }
}

function initializeTeamSelection() {
  if (!progression) return;
  const unlocked = progression.profile.collection.unlocked;
  const preferred = [selection.pokemon, "bulbasaur", "pikachu", "charmander", ...selection.team, ...Object.keys(unlocked)];
  selection.team = [...new Set(preferred)].filter(key => unlocked[key]).slice(0, 3);
}

function initializeOnlineTeam() {
  if (!progression) return;
  const unlocked = progression.profile.collection.unlocked;
  onlineTeam = selection.team.filter(key => unlocked[key]).slice(0, 3);
}

function renderOnlineTeamSelection() {
  if (!progression) return;
  onlineTeam = onlineTeam.filter(key => progression.profile.collection.unlocked[key]).slice(0, 3);
  onlineTeamSlots.innerHTML = Array.from({ length: 3 }, (_, index) => {
    const key = onlineTeam[index];
    return key
      ? `<button class="online-team-slot" type="button" data-online-team-remove="${key}" aria-label="Quitar a ${POKEMON[key].name} del equipo online"${onlineTeamLocked ? " disabled" : ""}><span>${index + 1}</span><b>${POKEMON[key].name}</b><i aria-hidden="true">×</i></button>`
      : `<div class="online-team-slot empty"><span>${index + 1}</span><b>Elige un Pokémon</b></div>`;
  }).join("");
  onlineTeamMessage.textContent = onlineTeam.length === 3
    ? "Equipo listo · selecciona crear o unirte a una sala."
    : `Selecciona ${3 - onlineTeam.length} Pokémon más.`;
  onlinePokemonRoster.innerHTML = Object.keys(progression.profile.collection.unlocked).map(key => {
    const pokemon = POKEMON[key];
    const selected = onlineTeam.includes(key);
    const disabled = onlineTeamLocked || (!selected && onlineTeam.length === 3);
    return `<button class="online-pokemon-choice${selected ? " selected" : ""}" type="button" data-online-pokemon="${key}" aria-pressed="${selected}"${disabled ? " disabled" : ""}><canvas width="48" height="48" data-pokemon="${key}" aria-hidden="true"></canvas><span><b>${pokemon.name}</b><small>${(pokemon.types || [pokemon.type]).join(" / ")}</small></span></button>`;
  }).join("");
  onlinePokemonRoster.querySelectorAll("canvas[data-pokemon]").forEach(sprite => drawDexSprite(sprite, sprite.dataset.pokemon));
  $("#online-create").disabled = onlineTeamLocked || onlineTeam.length !== 3;
  $("#online-join").disabled = onlineTeamLocked || onlineTeam.length !== 3;
}

function renderTeamSelection() {
  const active = isTeamMode();
  const onlineSelecting = pendingMatchMode === "online";
  teamSelection.hidden = !active;
  teamSelection.classList.toggle("hidden", !active);
  setupScreen.classList.toggle("team-mode", active);
  $("#dex-selected-label").textContent = active
    ? onlineSelecting ? "EQUIPO · PVP ONLINE" : "EQUIPO · DUELO / RANKED"
    : "POKÉMON ELEGIDO";
  $("#setup-title").innerHTML = active ? "ELIGE TU<br><em>EQUIPO</em>" : "ELIGE TU<br><em>CAMPEÓN</em>";
  $("#setup-subtitle").textContent = onlineSelecting
    ? "Elige tres Pokémon desbloqueados para tu combate amistoso online."
    : active
    ? "Tres Pokémon. Combates consecutivos hasta el último KO."
    : "Un rival al frente. Toda la arena para ti.";
  if (!active) {
    selectedDexName.textContent = POKEMON[selection.pokemon].name;
    selectedDexSprite.dataset.pokemon = selection.pokemon;
    if (progression) $("#start-match").disabled = !progression.profile.collection.unlocked[selection.pokemon];
    return;
  }
  selectedDexName.textContent = `${selection.team.length}/3 seleccionados`;
  selectedDexSprite.dataset.pokemon = selection.team[0] || selection.pokemon;
  teamSelectionSlots.innerHTML = Array.from({ length: 3 }, (_, index) => {
    const key = selection.team[index];
    if (!key) {
      return `<div class="team-selection-slot empty"><span>${index + 1}</span><b>Elige un Pokémon</b></div>`;
    }
    return `<button class="team-selection-slot" type="button" data-team-remove="${key}" aria-label="Quitar a ${POKEMON[key].name} del equipo">
      <canvas width="48" height="48" data-pokemon="${key}" aria-hidden="true"></canvas>
      <span>${index + 1}</span><b>${POKEMON[key].name}</b><i aria-hidden="true">×</i>
    </button>`;
  }).join("");
  teamSelectionMessage.textContent = selection.team.length === 3
    ? "Equipo completo · selecciona un Pokémon para quitarlo"
    : `Selecciona ${3 - selection.team.length} Pokémon más en la Pokédex`;
  teamSelectionSlots.querySelectorAll("[data-team-remove]").forEach(button => button.addEventListener("click", () => {
    selection.team = selection.team.filter(key => key !== button.dataset.teamRemove);
    renderTeamSelection();
    renderRoster();
  }));
  const startButton = $("#start-match");
  if (progression) startButton.disabled = selection.team.length !== 3;
  drawDexSprites();
}

function renderRoster() {
  const query = pokemonSearch.value.trim().toLocaleLowerCase("es");
  const filteredKeys = POKEMON_KEYS.filter(key => {
    const pokemon = POKEMON[key];
    const types = pokemon.types || [pokemon.type];
    return (selectedPokemonType === "all" || types.includes(selectedPokemonType))
      && pokemon.name.toLocaleLowerCase("es").includes(query);
  });
  const visibleKeys = filteredKeys.slice(0, visibleRosterLimit);
  roster.innerHTML = visibleKeys.map(key => {
    const pokemon = POKEMON[key];
    const types = pokemon.types || [pokemon.type];
    const unlocked = Boolean(progression?.profile.collection.unlocked[key]);
    const rarity = RARITIES[getPokemonRarity(key)];
    const selected = isTeamMode() ? selection.team.includes(key) : selection.pokemon === key;
    return `<button class="pokemon-choice${selected ? " selected" : ""}${unlocked ? "" : " roster-locked"}" data-pokemon="${key}" style="--pokemon-color:${pokemon.color};--rarity-color:${rarity.color}" aria-label="${unlocked ? isTeamMode() ? selected ? "Quitar del equipo" : "Añadir al equipo" : "Elegir" : "Bloqueado"} ${pokemon.name}" aria-pressed="${selected}">
      <canvas class="dex-sprite" width="64" height="64" data-pokemon="${key}" aria-hidden="true"></canvas>
      <span><b>${pokemon.name}</b><small>${unlocked ? isTeamMode() && selected ? `EQUIPO · ${types.join(" / ")}` : types.join(" / ") : `BLOQUEADO · ${rarity.name}`}</small></span>
    </button>`;
  }).join("");
  pokemonRosterMore.hidden = visibleKeys.length >= filteredKeys.length;
  pokemonRosterMore.textContent = `MOSTRAR MÁS · ${visibleKeys.length} / ${filteredKeys.length}`;
  const unlockedCount = progression ? Object.keys(progression.profile.collection.unlocked).length : 0;
  rosterCount.textContent = `${unlockedCount}/${POKEMON_KEYS.length}`;
  pokemonEmpty.classList.toggle("hidden", filteredKeys.length > 0);
  pokemonEmpty.hidden = filteredKeys.length > 0;
  drawDexSprites();
  renderTeamSelection();
}

async function handleRosterPokemonClick(button) {
  const key = button.dataset.pokemon;
  if (!progression?.profile.collection.unlocked[key]) {
    progressionUi?.open("chests");
    progressionUi?.showAlert("Ese Pokémon está bloqueado. Consigue monedas en ranked y ábrelo en un cofre.", true);
    return;
  }
  if (isTeamMode()) {
    const existingIndex = selection.team.indexOf(key);
    if (existingIndex >= 0) {
      selection.team.splice(existingIndex, 1);
      teamSelectionMessage.textContent = `${POKEMON[key].name} se ha quitado del equipo`;
    } else if (selection.team.length < 3) {
      selection.team.push(key);
      selection.pokemon = key;
      teamSelectionMessage.textContent = `${POKEMON[key].name} se ha añadido al equipo`;
    } else {
      teamSelectionMessage.textContent = "El equipo ya tiene tres Pokémon; quita uno para cambiarlo";
    }
    selectedDexSprite.dataset.pokemon = selection.team[0] || selection.pokemon;
    selectedDexName.textContent = `${selection.team.length}/3 seleccionados`;
    renderTeamSelection();
    renderRoster();
    renderDetail();
    drawDexSprites();
    scheduleSelectionPreview();
    return;
  }
  button.disabled = true;
  try {
    await progression.selectPokemon(key);
    selection.pokemon = key;
  } catch (error) {
    console.error("No se pudo guardar el Pokémon seleccionado.", error);
    progressionUi?.open("collection");
    progressionUi?.showAlert(`No se guardó la selección: ${error.message}`, true);
    button.disabled = false;
    return;
  }
  selectedDexName.textContent = POKEMON[selection.pokemon].name;
  pokemonSearch.value = "";
  selectedPokemonType = "all";
  visibleRosterLimit = 60;
  pokemonTypeFilters.querySelectorAll(".dex-filter").forEach(filter => {
    const selected = filter.dataset.type === "all";
    filter.classList.toggle("selected", selected);
    filter.setAttribute("aria-pressed", String(selected));
  });
  renderRoster();
  renderDetail();
  drawDexSprites();
  scheduleSelectionPreview();
  progressionUi?.render();
  setPokemonPickerOpen(false);
}

function setPokemonPickerOpen(open) {
  pokemonPicker.classList.toggle("hidden", !open);
  pokemonPicker.hidden = !open;
  pokemonPickerToggle.classList.toggle("open", open);
  pokemonPickerToggle.setAttribute("aria-expanded", String(open));
  pokemonPicker.closest(".practice-terminal-pokemon")?.classList.toggle("pokemon-picker-open", open);
  if (open) pokemonSearch.focus();
}

function installPokemonFilters() {
  const types = [...new Set(POKEMON_KEYS.flatMap(key => POKEMON[key].types || [POKEMON[key].type]))]
    .sort((a, b) => a.localeCompare(b, "es"));
  pokemonTypeFilters.innerHTML = [
    '<button class="dex-filter selected" type="button" data-type="all" aria-pressed="true">Todos</button>',
    ...types.map(type => `<button class="dex-filter" type="button" data-type="${type}" aria-pressed="false">${type}</button>`)
  ].join("");

  pokemonPickerToggle.addEventListener("click", () => {
    setPokemonPickerOpen(pokemonPicker.classList.contains("hidden"));
  });
  pokemonSearch.addEventListener("input", () => {
    visibleRosterLimit = 60;
    renderRoster();
  });
  roster.addEventListener("click", event => {
    const button = event.target.closest("button[data-pokemon]");
    if (button) handleRosterPokemonClick(button);
  });
  pokemonRosterMore.addEventListener("click", () => {
    visibleRosterLimit += 60;
    renderRoster();
    pokemonRosterMore.focus();
  });
  pokemonTypeFilters.addEventListener("click", event => {
    const button = event.target.closest("button[data-type]");
    if (!button) return;
    selectedPokemonType = button.dataset.type;
    visibleRosterLimit = 60;
    pokemonTypeFilters.querySelectorAll(".dex-filter").forEach(filter => {
      const selected = filter === button;
      filter.classList.toggle("selected", selected);
      filter.setAttribute("aria-pressed", String(selected));
    });
    renderRoster();
  });
  document.addEventListener("pointerdown", event => {
    if (!pokemonPicker.classList.contains("hidden")
      && !pokemonPicker.contains(event.target)
      && !pokemonPickerToggle.contains(event.target)) {
      setPokemonPickerOpen(false);
    }
  });
}

function renderDetail() {
  const pokemon = POKEMON[selection.pokemon];
  const combatPokemon = getSelectedPokemonData();
  const owned = progression?.profile.collection.unlocked[selection.pokemon];
  const stats = owned ? getPokemonEffectiveStats(selection.pokemon, owned.potential) : pokemon;
  const types = pokemon.types || [pokemon.type];
  detail.innerHTML = `<div class="detail-profile"><canvas class="detail-portrait" width="64" height="64" data-pokemon="${selection.pokemon}" aria-hidden="true"></canvas><div><strong>${pokemon.name}</strong><small>${types.join(" / ")}</small><small>${pokemon.role || "Combate adaptable"}</small></div></div>
    <div class="detail-stats">
      <div class="stat-item">VIDA<b>${stats.hp}</b></div>
      <div class="stat-item">VELOCIDAD<b>${Math.round(stats.speed)}</b></div>
      <div class="stat-item">PUÑO<b>${stats.attack} · ${BASIC_ATTACK_COOLDOWN.toFixed(1)} s</b></div>
    </div>
    ${owned ? `<div class="potential-note">POTENCIAL ${Math.round(owned.potential * 100)}% · ${owned.stats.matches} partidas con este Pokémon</div>` : `<div class="potential-note locked-potential">BLOQUEADO · Rareza ${RARITIES[getPokemonRarity(selection.pokemon)].name}</div>`}
    <div class="move-list">${combatPokemon.moves.map(move => {
      const cooldown = getAbilityCooldown(move);
      return `<div class="move-chip${move.special ? " special-move-chip" : ""}" style="--move-color:${move.color}"><span>${move.empty ? `${move.key} · VACÍO` : move.special ? "ESPECIAL" : `${move.key} · ${cooldown > 0 ? `${cooldown.toFixed(1)} s` : "SIN ESPERA"}`}</span><b>${move.empty ? "Añadir movimiento" : move.name}</b></div>`;
    }).join("")}</div>
    ${combatPokemon.moves.find(move => move.special) ? (() => {
      const special = combatPokemon.moves.find(move => move.special);
      return `<div class="special-description" style="--move-color:${special.color}"><b>${special.name}</b><span>${special.specialDescription || "Movimiento especial personalizado de PokéRevenge."}</span></div>`;
    })() : ""}`;
}

function installChoices(attribute, value) {
  document.querySelectorAll(`[data-${attribute}]`).forEach(button => {
    button.addEventListener("click", () => {
      selection[attribute] = button.dataset[attribute];
      document.querySelectorAll(`[data-${attribute}]`).forEach(item => item.classList.toggle("selected", item === button));
      if (attribute === "mode") {
        pendingMatchMode = null;
        onlineIntent = null;
        onlineTeamLocked = false;
        pendingMatchMode = null;
        onlineRoom?.close();
        onlineRoom = null;
        $("#online-create").disabled = false;
        $("#online-join").disabled = false;
        onlineCopyCode.hidden = true;
        $("#start-match").querySelector("span").textContent = "¡A LUCHAR!";
        renderTeamSelection();
        renderRoster();
      }
    });
    button.classList.toggle("selected", button.dataset[attribute] === value);
  });
}

const PRACTICE_MAP_WIDTH = 1365;
const PRACTICE_MAP_HEIGHT = 768;
const PRACTICE_GRID_SIZE = 16;
const PRACTICE_GRID_COLUMNS = Math.ceil(PRACTICE_MAP_WIDTH / PRACTICE_GRID_SIZE);
const PRACTICE_GRID_ROWS = Math.ceil(PRACTICE_MAP_HEIGHT / PRACTICE_GRID_SIZE);
const PRACTICE_WALK_BOUNDS = { left: 34, top: 174, right: 1330, bottom: 646 };
const PRACTICE_FLOOR_ZONES = [
  { x: 82, y: 244, width: 310, height: 154 },
  { x: 510, y: 255, width: 345, height: 202 }
];
const PRACTICE_OBSTACLES = [
  { x: 43, y: 78, width: 75, height: 132 },
  { x: 99, y: 79, width: 64, height: 102 },
  { x: 168, y: 111, width: 136, height: 100 },
  { x: 303, y: 89, width: 64, height: 119 },
  { x: 104, y: 229, width: 51, height: 130 },
  { x: 183, y: 229, width: 54, height: 130 },
  { x: 266, y: 229, width: 56, height: 130 },
  { x: 46, y: 359, width: 65, height: 102 },
  { x: 451, y: 133, width: 66, height: 76 },
  { x: 846, y: 133, width: 64, height: 76 },
  { x: 928, y: 99, width: 194, height: 112 },
  { x: 1124, y: 75, width: 147, height: 157 },
  { x: 977, y: 272, width: 212, height: 64 },
  { x: 1037, y: 332, width: 118, height: 72 },
  { x: 977, y: 405, width: 212, height: 62 },
  { x: 1186, y: 335, width: 61, height: 98 },
  { x: 1228, y: 279, width: 70, height: 127 },
  { x: 28, y: 500, width: 57, height: 100 },
  { x: 86, y: 530, width: 85, height: 98 },
  { x: 174, y: 485, width: 67, height: 144 },
  { x: 241, y: 505, width: 76, height: 122 },
  { x: 307, y: 501, width: 76, height: 115 },
  { x: 991, y: 503, width: 65, height: 112 },
  { x: 1041, y: 509, width: 75, height: 118 },
  { x: 1110, y: 533, width: 111, height: 68 },
  { x: 1228, y: 501, width: 66, height: 126 },
  { x: 1283, y: 505, width: 69, height: 111 }
];
const PRACTICE_ZONES = {
  training: {
    label: "Entrenamiento",
    title: "Sala de entrenamiento",
    message: "Elige un modo de combate. Entrenamiento conserva sus reglas y controles habituales.",
    rect: { x: 82, y: 244, width: 310, height: 154 },
    approach: { x: 408, y: 320 }
  },
  arena: {
    label: "Arena",
    title: "Arena de combate",
    message: "Comprueba tu equipo y comienza cuando estés listo.",
    rect: { x: 510, y: 255, width: 345, height: 202 },
    approach: { x: 682, y: 474 }
  },
  board: {
    label: "Ranked",
    title: "Tablón Ranked",
    rect: { x: 1124, y: 75, width: 147, height: 157 },
    approach: { x: 1105, y: 250 }
  },
  healing: {
    label: "Equipo",
    title: "Centro Pokémon",
    message: "Consulta tu equipo y sus Pokémon. El juego no tiene una acción de curación independiente.",
    rect: { x: 28, y: 474, width: 360, height: 170 },
    approach: { x: 412, y: 560 }
  },
  pc: {
    label: "Pokédex",
    title: "Ordenador Pokémon",
    message: "Explora tu colección y cambia el Pokémon seleccionado para el combate.",
    rect: { x: 40, y: 75, width: 340, height: 140 },
    approach: { x: 396, y: 218 }
  },
  trainer: {
    label: "Preparación",
    title: "Sala de preparación",
    message: "Ajusta la dificultad de los rivales y el terreno de combate.",
    rect: { x: 980, y: 474, width: 330, height: 172 },
    approach: { x: 962, y: 560 }
  }
};

let practiceWalkabilityMask = null;

function buildPracticeWalkabilityMask() {
  if (!practiceMapArt.complete || practiceMapArt.naturalWidth !== PRACTICE_MAP_WIDTH
    || practiceMapArt.naturalHeight !== PRACTICE_MAP_HEIGHT) {
    practiceWorldStatus.textContent = "No se pudo cargar el mapa del centro de práctica.";
    console.error("El mapa del centro de práctica no tiene las dimensiones esperadas.");
    return;
  }
  try {
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = PRACTICE_MAP_WIDTH;
    maskCanvas.height = PRACTICE_MAP_HEIGHT;
    const context = maskCanvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(practiceMapArt, 0, 0);
    const pixels = context.getImageData(0, 0, PRACTICE_MAP_WIDTH, PRACTICE_MAP_HEIGHT).data;
    practiceWalkabilityMask = new Uint8Array(PRACTICE_MAP_WIDTH * PRACTICE_MAP_HEIGHT);
    for (let y = PRACTICE_WALK_BOUNDS.top; y <= PRACTICE_WALK_BOUNDS.bottom; y += 1) {
      for (let x = PRACTICE_WALK_BOUNDS.left; x <= PRACTICE_WALK_BOUNDS.right; x += 1) {
        const index = (y * PRACTICE_MAP_WIDTH + x) * 4;
        const red = pixels[index];
        const green = pixels[index + 1];
        const blue = pixels[index + 2];
        const alpha = pixels[index + 3];
        const woodenFloor = red > 150 && green > 90 && blue > 35
          && red >= green * 1.01 && green >= blue * 1.05;
        const paleFloorTile = red > 205 && green > 190 && blue > 155
          && red - blue > 18;
        const designatedCarpet = PRACTICE_FLOOR_ZONES.some(zone =>
          x >= zone.x && x <= zone.x + zone.width
            && y >= zone.y && y <= zone.y + zone.height
        );
        if (alpha > 200 && (woodenFloor || paleFloorTile || designatedCarpet)) {
          practiceWalkabilityMask[y * PRACTICE_MAP_WIDTH + x] = 1;
        }
      }
    }
  } catch (error) {
    practiceWalkabilityMask = null;
    practiceWorldStatus.textContent = "No se pudo preparar el suelo transitable del mapa.";
    console.error("No se pudo construir la máscara transitable del centro de práctica.", error);
  }
}

function practiceFloorAt(x, y) {
  const pixelX = Math.round(x);
  const pixelY = Math.round(y);
  if (!practiceWalkabilityMask || pixelX < 0 || pixelX >= PRACTICE_MAP_WIDTH
    || pixelY < 0 || pixelY >= PRACTICE_MAP_HEIGHT
    || !practiceWalkabilityMask[pixelY * PRACTICE_MAP_WIDTH + pixelX]) {
    return false;
  }
  return !PRACTICE_OBSTACLES.some(rect =>
    pixelX > rect.x && pixelX < rect.x + rect.width
      && pixelY > rect.y && pixelY < rect.y + rect.height
  );
}

function practiceCanStandAt(x, y) {
  const radius = 9;
  if (x < PRACTICE_WALK_BOUNDS.left + radius || x > PRACTICE_WALK_BOUNDS.right - radius
    || y < PRACTICE_WALK_BOUNDS.top + radius || y > PRACTICE_WALK_BOUNDS.bottom - radius) {
    return false;
  }
  return practiceFloorAt(x, y)
    && practiceFloorAt(x + radius, y)
    && practiceFloorAt(x - radius, y)
    && practiceFloorAt(x, y + radius)
    && practiceFloorAt(x, y - radius);
}

function nearestPracticeCell(position) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (let row = 0; row < PRACTICE_GRID_ROWS; row += 1) {
    for (let column = 0; column < PRACTICE_GRID_COLUMNS; column += 1) {
      const point = {
        x: column * PRACTICE_GRID_SIZE + PRACTICE_GRID_SIZE / 2,
        y: row * PRACTICE_GRID_SIZE + PRACTICE_GRID_SIZE / 2
      };
      if (!practiceCanStandAt(point.x, point.y)) continue;
      const distance = Math.hypot(point.x - position.x, point.y - position.y);
      if (distance < nearestDistance) {
        nearest = { column, row };
        nearestDistance = distance;
      }
    }
  }
  return nearest;
}

function findPracticePath(destination) {
  const start = nearestPracticeCell(practicePlayerPosition);
  const end = nearestPracticeCell(destination);
  if (!start || !end) return [];

  const startId = start.row * PRACTICE_GRID_COLUMNS + start.column;
  const endId = end.row * PRACTICE_GRID_COLUMNS + end.column;
  const previous = new Int32Array(PRACTICE_GRID_COLUMNS * PRACTICE_GRID_ROWS);
  previous.fill(-2);
  previous[startId] = -1;
  const queue = new Int32Array(previous.length);
  let queueRead = 0;
  let queueWrite = 0;
  queue[queueWrite] = startId;
  queueWrite += 1;
  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  while (queueRead < queueWrite && previous[endId] === -2) {
    const currentId = queue[queueRead];
    queueRead += 1;
    const column = currentId % PRACTICE_GRID_COLUMNS;
    const row = Math.floor(currentId / PRACTICE_GRID_COLUMNS);
    for (const [deltaColumn, deltaRow] of directions) {
      const nextColumn = column + deltaColumn;
      const nextRow = row + deltaRow;
      if (nextColumn < 0 || nextColumn >= PRACTICE_GRID_COLUMNS || nextRow < 0 || nextRow >= PRACTICE_GRID_ROWS) continue;
      const nextId = nextRow * PRACTICE_GRID_COLUMNS + nextColumn;
      if (previous[nextId] !== -2) continue;
      const x = nextColumn * PRACTICE_GRID_SIZE + PRACTICE_GRID_SIZE / 2;
      const y = nextRow * PRACTICE_GRID_SIZE + PRACTICE_GRID_SIZE / 2;
      if (!practiceCanStandAt(x, y)) continue;
      previous[nextId] = currentId;
      queue[queueWrite] = nextId;
      queueWrite += 1;
    }
  }

  if (previous[endId] === -2) return [];
  const path = [];
  for (let currentId = endId; currentId !== startId; currentId = previous[currentId]) {
    path.push({
      x: (currentId % PRACTICE_GRID_COLUMNS) * PRACTICE_GRID_SIZE + PRACTICE_GRID_SIZE / 2,
      y: Math.floor(currentId / PRACTICE_GRID_COLUMNS) * PRACTICE_GRID_SIZE + PRACTICE_GRID_SIZE / 2
    });
  }
  path.reverse();
  return path;
}

function practiceDistanceToZone(position, zone) {
  const rect = PRACTICE_ZONES[zone]?.rect;
  if (!rect) return Infinity;
  const dx = Math.max(rect.x - position.x, 0, position.x - (rect.x + rect.width));
  const dy = Math.max(rect.y - position.y, 0, position.y - (rect.y + rect.height));
  return Math.hypot(dx, dy);
}

function getNearbyPracticeZone() {
  return Object.keys(PRACTICE_ZONES)
    .map(zone => ({ zone, distance: practiceDistanceToZone(practicePlayerPosition, zone) }))
    .filter(item => item.distance <= 48)
    .sort((left, right) => left.distance - right.distance)[0]?.zone || null;
}

function updatePracticePlayerPosition() {
  preview.style.left = `${practicePlayerPosition.x / PRACTICE_MAP_WIDTH * 100}%`;
  preview.style.top = `${practicePlayerPosition.y / PRACTICE_MAP_HEIGHT * 100}%`;
  const zone = practiceNearbyZone;
  practiceInteractionPrompt.hidden = !zone || !practiceTerminal.hidden;
  practiceInteractionPrompt.style.left = `${practicePlayerPosition.x / PRACTICE_MAP_WIDTH * 100}%`;
  practiceInteractionPrompt.style.top = `${practicePlayerPosition.y / PRACTICE_MAP_HEIGHT * 100}%`;
  const promptCopy = practiceInteractionPrompt.querySelector("span");
  if (zone && promptCopy) promptCopy.textContent = `Abrir ${PRACTICE_ZONES[zone].label}`;
  practiceZoneButtons.forEach(button => button.classList.toggle("is-near", button.dataset.practiceZone === zone));
}

function getPracticeDirectionRow(dx, dy) {
  // Match the eight-way row order used by combat sprites, starting with down.
  return ((Math.round((Math.PI / 2 - Math.atan2(dy, dx)) / (Math.PI / 4)) % 8) + 8) % 8;
}

function openPracticeZone(zone) {
  const location = PRACTICE_ZONES[zone];
  if (!location) return;
  practicePendingZone = null;
  practiceHeldKeys.clear();
  practiceInteractionPrompt.hidden = true;
  practiceWorldStatus.textContent = `${location.label}: ${zone === "board" ? "abriendo el tablón de desafíos..." : "pantalla abierta."}`;

  if (zone === "board") {
    if (!progressionUi) {
      practiceWorldStatus.textContent = "Ranked estará disponible cuando termine de cargar tu perfil.";
      return;
    }
    progressionUi.open("ranked");
    return;
  }

  practiceTerminal.dataset.zone = zone;
  practiceTerminalTitle.textContent = location.title;
  practiceTerminalMessage.textContent = location.message || "";
  practiceTerminal.hidden = false;
  if (zone === "training") {
    document.querySelector('[data-mode="training"]')?.click();
    document.querySelector('[data-mode="training"]')?.focus({ preventScroll: true });
  } else if (zone === "pc") {
    setPokemonPickerOpen(true);
  } else if (zone === "trainer") {
    document.querySelector(`[data-difficulty="${selection.difficulty}"]`)?.focus({ preventScroll: true });
  } else if (zone === "arena") {
    $("#start-match").focus({ preventScroll: true });
  } else {
    practiceTerminalClose.focus({ preventScroll: true });
  }
}

function closePracticeTerminal() {
  practiceTerminal.hidden = true;
  if (!pokemonPicker.hidden) setPokemonPickerOpen(false);
  practicePendingZone = null;
  practiceInteractionPrompt.hidden = false;
  practiceWorldStatus.textContent = "Muévete con WASD o las flechas. Acércate a una sala y pulsa E.";
  updatePracticePlayerPosition();
}

function setPracticeDestination(zone) {
  const location = PRACTICE_ZONES[zone];
  if (!location) return;
  practicePendingZone = zone;
  practicePath = findPracticePath(location.approach);
  practicePathIndex = 0;
  if (!practicePath.length && practiceDistanceToZone(practicePlayerPosition, zone) > 48) {
    practicePendingZone = null;
    practiceWorldStatus.textContent = `No hay un camino accesible hacia ${location.label}.`;
    return;
  }
  practiceWorldStatus.textContent = `Caminando hacia ${location.label}...`;
  if (!practicePath.length && practiceDistanceToZone(practicePlayerPosition, zone) <= 48) openPracticeZone(zone);
}

function enterPracticeWorld() {
  if (!practiceWalkabilityMask) buildPracticeWalkabilityMask();
  if (!practiceWalkabilityMask) return;
  practiceWorldActive = true;
  practiceWorld.hidden = false;
  practiceTerminal.hidden = true;
  setupScreen.classList.add("practice-world-active");
  practicePlayerPosition = { x: 682, y: 570 };
  practicePath = [];
  practicePendingZone = null;
  practiceHeldKeys.clear();
  practiceWorldStatus.textContent = "Muévete con WASD o las flechas. Acércate a una sala y pulsa E.";
  updatePracticePlayerPosition();
  scheduleSelectionPreview();
  if (!practiceMovementFrame) practiceMovementFrame = requestAnimationFrame(updatePracticeWorld);
}

function leavePracticeWorld() {
  practiceWorldActive = false;
  practiceWorld.hidden = true;
  practiceTerminal.hidden = true;
  setupScreen.classList.remove("practice-world-active");
  practicePath = [];
  practicePendingZone = null;
  practiceNearbyZone = null;
  practiceHeldKeys.clear();
  practicePlayerMoving = false;
  practiceLastFrame = 0;
  cancelAnimationFrame(practiceMovementFrame);
  practiceMovementFrame = 0;
  practiceZoneButtons.forEach(button => button.classList.remove("is-near"));
}

function updatePracticeWorld(timestamp) {
  if (!practiceWorldActive) {
    practiceMovementFrame = 0;
    return;
  }
  const delta = practiceLastFrame ? Math.min((timestamp - practiceLastFrame) / 1000, 0.05) : 0;
  practiceLastFrame = timestamp;
  const sceneVisible = !setupScreen.classList.contains("hidden")
    && practiceTerminal.hidden && $("#progression-screen").hidden;
  let moved = false;
  if (sceneVisible) {
    let dx = Number(practiceHeldKeys.has("ArrowRight") || practiceHeldKeys.has("KeyD"))
      - Number(practiceHeldKeys.has("ArrowLeft") || practiceHeldKeys.has("KeyA"));
    let dy = Number(practiceHeldKeys.has("ArrowDown") || practiceHeldKeys.has("KeyS"))
      - Number(practiceHeldKeys.has("ArrowUp") || practiceHeldKeys.has("KeyW"));
    if (dx || dy) {
      practicePath = [];
      practicePendingZone = null;
      const length = Math.hypot(dx, dy);
      dx = dx / length * 142 * delta;
      dy = dy / length * 142 * delta;
      const previousPosition = { ...practicePlayerPosition };
      if (practiceCanStandAt(practicePlayerPosition.x + dx, practicePlayerPosition.y)) {
        practicePlayerPosition.x += dx;
      }
      if (practiceCanStandAt(practicePlayerPosition.x, practicePlayerPosition.y + dy)) {
        practicePlayerPosition.y += dy;
      }
      const movedX = practicePlayerPosition.x - previousPosition.x;
      const movedY = practicePlayerPosition.y - previousPosition.y;
      moved = Boolean(movedX || movedY);
      if (moved) practiceFacing = getPracticeDirectionRow(movedX, movedY);
    } else if (practicePathIndex < practicePath.length) {
      const target = practicePath[practicePathIndex];
      const dxToTarget = target.x - practicePlayerPosition.x;
      const dyToTarget = target.y - practicePlayerPosition.y;
      const distance = Math.hypot(dxToTarget, dyToTarget);
      const step = 142 * delta;
      if (distance <= step || distance === 0) {
        practicePlayerPosition = { ...target };
        practicePathIndex += 1;
      } else {
        const ratio = step / distance;
        practicePlayerPosition.x += dxToTarget * ratio;
        practicePlayerPosition.y += dyToTarget * ratio;
        moved = true;
      }
      if (distance > 0) practiceFacing = getPracticeDirectionRow(dxToTarget, dyToTarget);
      moved = moved || distance > 0;
      if (practicePathIndex >= practicePath.length) {
        practicePath = [];
        practicePathIndex = 0;
      }
    }
    practicePlayerMoving = moved;
    const previousNearbyZone = practiceNearbyZone;
    practiceNearbyZone = getNearbyPracticeZone();
    if (practiceNearbyZone && !practicePendingZone) {
      practiceWorldStatus.textContent = `${PRACTICE_ZONES[practiceNearbyZone].label}: pulsa E para interactuar.`;
    } else if (previousNearbyZone && !practiceNearbyZone && !practicePendingZone) {
      practiceWorldStatus.textContent = "Muévete con WASD o las flechas. Acércate a una sala y pulsa E.";
    }
    updatePracticePlayerPosition();
    if (practicePendingZone && !practicePath.length
      && practiceDistanceToZone(practicePlayerPosition, practicePendingZone) <= 48) {
      openPracticeZone(practicePendingZone);
    }
  } else {
    practiceHeldKeys.clear();
    practicePlayerMoving = false;
    updatePracticePlayerPosition();
  }
  practiceMovementFrame = requestAnimationFrame(updatePracticeWorld);
}

function handlePracticeWorldKeyDown(event) {
  if (!practiceWorldActive || setupScreen.classList.contains("hidden")) return false;
  if (!$("#progression-screen").hidden) {
    if (event.code === "Escape") {
      event.preventDefault();
      progressionUi?.close();
      return true;
    }
    return false;
  }
  if (event.code === "Escape") {
    event.preventDefault();
    if (!practiceTerminal.hidden) {
      if (!pokemonPicker.hidden) {
        setPokemonPickerOpen(false);
        pokemonPickerToggle.focus();
      } else {
        closePracticeTerminal();
        practiceZoneButtons.find(button => button.dataset.practiceZone === practiceTerminal.dataset.zone)?.focus({ preventScroll: true });
      }
    } else {
      leavePracticeWorld();
      progressionUi?.open("home");
    }
    return true;
  }
  if (!practiceTerminal.hidden) return false;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) {
    event.preventDefault();
    practiceHeldKeys.add(event.code);
    return true;
  }
  if (event.code === "KeyE" || event.code === "Enter") {
    event.preventDefault();
    if (practiceNearbyZone) openPracticeZone(practiceNearbyZone);
    else practiceWorldStatus.textContent = "Acércate a una sala para interactuar.";
    return true;
  }
  return false;
}

function installPracticeMap() {
  if (practiceMapArt.complete) buildPracticeWalkabilityMask();
  else practiceMapArt.addEventListener("load", buildPracticeWalkabilityMask, { once: true });
  practiceMap.addEventListener("click", event => {
    const zoneButton = event.target.closest("[data-practice-zone]");
    if (zoneButton) setPracticeDestination(zoneButton.dataset.practiceZone);
  });
  practiceTerminalClose.addEventListener("click", closePracticeTerminal);
  practiceWorldExit.addEventListener("click", () => {
    leavePracticeWorld();
    progressionUi?.open("home");
  });
  window.addEventListener("blur", () => practiceHeldKeys.clear());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) practiceHeldKeys.clear();
  });
}

renderRoster();
renderDetail();
scheduleSelectionPreview();
installPokemonFilters();
assetsReady.catch(error => {
  console.error("No se pudieron cargar los recursos gráficos.", error);
});
installChoices("mode", selection.mode);
installChoices("difficulty", selection.difficulty);
installChoices("arena", selection.arena);
installPracticeMap();

function refreshSelectionFromProfile() {
  selection.pokemon = progression.profile.collection.selected;
  initializeTeamSelection();
  renderTeamSelection();
  renderRoster();
  renderDetail();
  drawDexSprites();
  scheduleSelectionPreview();
}

function getSelectedPokemonData() {
  const record = progression?.profile.collection.unlocked[selection.pokemon];
  return record ? createCombatPokemon(selection.pokemon, record) : POKEMON[selection.pokemon];
}

function prepareRankedTeamSelection() {
  onlineIntent = null;
  pendingMatchMode = "ranked";
  selection.mode = "duel";
  document.querySelectorAll("[data-mode]").forEach(button => {
    button.classList.toggle("selected", button.dataset.mode === selection.mode);
  });
  progressionUi?.close();
  if (!practiceWorldActive) enterPracticeWorld();
  setPokemonPickerOpen(false);
  renderTeamSelection();
  renderRoster();
  renderDetail();
  scheduleSelectionPreview();
  $("#setup-subtitle").textContent = "Ranked · elige tu equipo de tres antes de empezar.";
  $("#start-match").querySelector("span").textContent = "JUGAR RANKED";
  practiceTerminal.dataset.zone = "ranked";
  practiceTerminalTitle.textContent = "Preparación Ranked";
  practiceTerminalMessage.textContent = "Completa tu equipo de tres y empieza la partida clasificatoria.";
  practiceTerminal.hidden = false;
  setPokemonPickerOpen(true);
}

const progressionStartup = ProgressionService.create();
withLoading("Preparando tu aventura...", () => Promise.all([assetsReady, progressionStartup]), {
  onProgress: reportProgress => {
    startupProgressReporter = reportProgress;
    reportStartupProgress();
  }
}).then(([, service]) => {
  startupProgressReporter = null;
  progression = service;
  selection.pokemon = progression.profile.collection.selected;
  initializeTeamSelection();
  initializeOnlineTeam();
  renderOnlineTeamSelection();
  progressionUi = new ProgressionUI({
    service: progression,
    drawSprite: drawDexSprite,
    drawWorldSprite: (canvas, key, animationName, direction, timestamp) => {
      drawAnimatedPokemonFrame(canvas, key, animationName, direction, timestamp, true);
    },
    loadPokemonAssets,
    onboardingVoiceAudio,
    onLoading: withLoading,
    onPlaySound: playSound,
    onSoundVolumeChange: volume => {
      setSoundVolume(volume);
      setWorldAudioVolume(volume);
    },
    onMenuStateChange: setWorldMenuActive,
    onOpenPractice: enterPracticeWorld,
    onExitPractice: leavePracticeWorld,
    onSelectPokemon: async pokemonKey => {
      selection.pokemon = pokemonKey;
      selectedDexName.textContent = POKEMON[pokemonKey].name;
      selectedDexSprite.dataset.pokemon = pokemonKey;
      renderRoster();
      renderDetail();
      scheduleSelectionPreview();
    },
    onStartRanked: prepareRankedTeamSelection,
    onStartOnline: openOnlineScreen,
    onRefreshSelection: () => {
      renderDetail();
      drawDexSprites();
    }
  });
  refreshSelectionFromProfile();
  renderTeamSelection();
  $("#start-match").disabled = false;
  $("#setup-screen").inert = false;
  updateAccountUI();
  accountClient.restoreSession().then(async result => {
    if (!result) return;
    try {
      await applyAccountResult(result, Boolean(progression.profile.username));
    } catch (error) {
      console.error("No se pudo restaurar el progreso de la cuenta.", error);
      progressionUi.showAlert(`La cuenta inició sesión, pero no se pudo cargar su progreso: ${error.message}`, true);
    }
  });
}).catch(error => {
  startupProgressReporter = null;
  console.error("No se pudo preparar la partida.", error);
  $("#setup-screen").inert = false;
  const startupError = $("#progression-startup-error");
  startupError.textContent = `No se pudo preparar la partida y no se ha sobrescrito ningún dato. Revisa tu conexión y el almacenamiento local. Detalle: ${error.message}`;
  startupError.hidden = false;
  $("#start-match").disabled = true;
});

function loadHud(state) {
  if (abilityPokemonKey !== state.species) {
    setSelectedAbility(null);
    createAbilityButtons(state.pokemon, state.species);
  }
  if (state.roundPhase && selectedAbilityIndex !== null) setSelectedAbility(null);
  if (selectedAbilityIndex !== null && state.cooldowns[selectedAbilityIndex] > 0) setSelectedAbility(null);
  const portrait = $("#hud-portrait");
  portrait.dataset.pokemon = state.species;
  drawDexSprite(portrait, state.species);
  $("#hud-name").textContent = state.pokemon.name;
  $("#hud-type").textContent = (state.pokemon.types || [state.pokemon.type]).join(" / ").toUpperCase();
  combatScreen.classList.toggle("low-health", state.hp / state.maxHp <= 0.25);
  $("#hud-arena").textContent = ARENAS[combat?.online ? onlineArena : selection.arena].name.toUpperCase();
  $("#hud-mode").textContent = state.online
    ? "PVP AMISTOSO · ONLINE"
    : combat.mode === "ranked"
    ? `RANKED · ${getRankForElo(progression.profile.ranked.elo).name.toUpperCase()}`
    : `${MODES[combat.mode].name.toUpperCase()} · ${DIFFICULTIES[selection.difficulty].name.toUpperCase()}`;
  $("#hud-hp-text").textContent = `${Math.ceil(state.hp)} / ${state.maxHp}`;
  $("#hud-hp-bar").style.width = `${Math.max(0, state.hp / state.maxHp * 100)}%`;
  $("#hud-shield-bar").style.width = `${Math.max(0, state.shield / state.maxHp * 100)}%`;
  $("#hud-kills").textContent = state.kills;
  $("#hud-enemies").textContent = combat.mode === "training"
    ? `${state.damage} de daño`
    : state.teamMode
    ? `${state.opponentTeamRemaining} Pokémon rivales disponibles`
    : `${state.enemies} ${state.enemies === 1 ? "rival en pie" : "rivales en pie"}`;
  teamStatus.hidden = !state.teamMode;
  teamStatus.textContent = state.teamMode
    ? `TÚ ${state.playerTeamRemaining}/3 · RIVAL ${state.opponentTeamRemaining}/3`
    : "";
  teamStatus.setAttribute("aria-label", state.teamMode
    ? `Quedan ${state.playerTeamRemaining} Pokémon en tu equipo y ${state.opponentTeamRemaining} en el rival`
    : "");
  const minutes = Math.floor(state.time / 60).toString().padStart(2, "0");
  const seconds = Math.floor(state.time % 60).toString().padStart(2, "0");
  $("#hud-timer").textContent = `${minutes}:${seconds}`;
  const roundReadout = $("#hud-round");
  roundReadout.hidden = !state.round || Boolean(state.roundPhase);
  if (state.round) {
    roundReadout.textContent = `RONDA ${state.round}/${state.roundsTotal} · ${state.playerRoundWins}–${state.opponentRoundWins}`;
  }
  updateTeamSwitchPopup(state);
  if (state.remoteChoicePending && teamStatus.dataset.remoteChoicePending !== "true") {
    showNotice("Esperando que tu amigo elija su siguiente Pokémon");
  }
  teamStatus.dataset.remoteChoicePending = String(Boolean(state.remoteChoicePending));
  if (state.roundPhase) {
    roundAnnouncement.classList.toggle("hidden", state.roundPhase !== "countdown");
    roundAnnouncement.dataset.phase = state.roundPhase;
    roundScoreline.textContent = `${state.playerRoundWins}–${state.opponentRoundWins}`;
    if (state.roundPhase === "countdown") {
      roundTitle.textContent = "";
      const count = Math.ceil(state.roundPhaseTimer);
      roundValue.textContent = count >= 4 ? "3" : count === 3 ? "2" : count === 2 ? "1" : "GO!";
    } else {
      roundTitle.textContent = "";
      roundValue.textContent = "";
    }
    roundAnnouncement.dataset.count = roundValue.textContent;
    const message = `${state.roundPhase}:${roundTitle.textContent}:${roundValue.textContent}:${roundScoreline.textContent}`;
    if (roundAnnouncement.dataset.message !== message) {
      roundAnnouncement.dataset.message = message;
      roundAnnouncement.classList.remove("round-text-enter");
      void roundAnnouncement.offsetWidth;
      roundAnnouncement.classList.add("round-text-enter");
    }
  } else {
    roundAnnouncement.classList.add("hidden");
    roundAnnouncement.dataset.message = "";
    roundAnnouncement.classList.remove("round-text-enter");
  }
  for (const slot of abilityBar.querySelectorAll("[data-ability]")) {
    const index = Number(slot.dataset.ability);
    const move = state.pokemon.moves[index];
    const duration = getAbilityCooldown(move);
    const cooldown = state.cooldowns[index];
    const specialPending = Boolean(combat?.specialPending && move.special);
    const selected = selectedAbilityIndex === index;
    slot.disabled = move.empty || cooldown > 0 || specialPending || Boolean(state.roundPhase);
    slot.classList.toggle("selected", selected);
    slot.classList.toggle("empty-slot", Boolean(move.empty));
    if (!move.special) slot.setAttribute("aria-pressed", String(selected));
    slot.querySelector(".cooldown-mask").style.setProperty("--cooldown", `${cooldown > 0 ? cooldown / duration * 100 : 0}%`);
    slot.querySelector("small").textContent = state.roundPhase
      ? "PREPARANDO"
      : specialPending
      ? "PREPARANDO"
      : move.empty ? "SIN MOVIMIENTO"
      : cooldown > 0 ? `${cooldown.toFixed(1)} s`
      : selected ? touchInputAvailable ? "TOCA PARA USAR" : "Apunta y clic"
      : touchInputAvailable ? "TOCA PARA USAR" : "Lista";
  }
  dashCharges.innerHTML = Array.from({ length: 2 }, (_, index) => {
    if (index < state.dashCharges) return '<span class="dash-charge"><i></i></span>';
    const rechargeIndex = index - state.dashCharges;
    const recharge = state.dashRecharge[rechargeIndex] || 0;
    const progress = rechargeIndex === 0 ? Math.max(0, 1 - recharge / DASH_RECHARGE_TIME) * 100 : 0;
    return `<span class="dash-charge empty" style="--recharge:${progress}%"><i></i></span>`;
  }).join("");
}

function updateTeamSwitchPopup(state) {
  const active = state.teamSelectionPending;
  teamSwitchOverlay.classList.toggle("hidden", !active);
  if (!active) {
    teamSwitchOverlay.dataset.signature = "";
    return;
  }
  const signature = state.teamSelectionOptions.map(option => option.species).join("|");
  if (teamSwitchOverlay.dataset.signature === signature) return;
  teamSwitchOverlay.dataset.signature = signature;
  teamSwitchCopy.textContent = `Te quedan ${state.teamSelectionOptions.length} Pokémon. Elige quién continúa.`;
  teamSwitchOptions.replaceChildren(...state.teamSelectionOptions.map((option, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "team-switch-choice";
    button.setAttribute("aria-label", `Sacar a ${option.name}, ${option.types.join(" / ")}, ${option.hp} puntos de vida`);
    const sprite = document.createElement("canvas");
    sprite.width = 64;
    sprite.height = 64;
    sprite.dataset.pokemon = option.species;
    sprite.setAttribute("aria-hidden", "true");
    const info = document.createElement("span");
    info.className = "team-switch-info";
    const name = document.createElement("b");
    name.textContent = option.name;
    const types = document.createElement("small");
    types.textContent = option.types.join(" / ").toUpperCase();
    const hp = document.createElement("small");
    hp.textContent = `${option.hp} PS`;
    info.append(name, types, hp);
    const position = document.createElement("span");
    position.className = "team-switch-number";
    position.textContent = String(index + 1);
    button.append(position, sprite, info);
    button.addEventListener("click", () => {
      if (combat.online && combat.onlineRole === "guest") {
        button.disabled = true;
        teamSwitchCopy.textContent = "Confirmando el cambio con el anfitrión...";
        try {
          onlineRoom.send({ type: "team-choice", species: option.species });
        } catch (error) {
          button.disabled = false;
          reportOnlineError(error);
        }
      } else if (combat.chooseTeamPokemon(option.species)) {
        setSelectedAbility(null);
        loadHud(combat.getHudState());
      }
    });
    return button;
  }));
  teamSwitchOptions.querySelectorAll("canvas[data-pokemon]").forEach(sprite => {
    drawDexSprite(sprite, sprite.dataset.pokemon);
  });
  teamSwitchOptions.querySelector("button")?.focus();
}

function setSelectedAbility(index) {
  selectedAbilityIndex = index;
  if (combat) combat.selectedAbility = index;
}

function isTouchActivation(event) {
  return event.pointerType === "touch" ||
    (touchInputAvailable && event.pointerType !== "mouse");
}

function createAbilityButtons(pokemonData = getSelectedPokemonData(), speciesKey = selection.pokemon) {
  abilityPokemonKey = speciesKey;
  const moves = pokemonData.moves;
  abilityBar.innerHTML = `${moves.map((move, index) =>
    `<button class="ability-slot${move.special ? " ultradash-slot special-slot" : ""}${move.empty ? " empty-slot" : ""}" data-ability="${index}" style="--slot-color:${move.color}" aria-label="${move.empty ? `Hueco ${move.key} vacío` : move.special ? `Activar especial ${move.name}: ${move.specialDescription}` : `${touchInputAvailable ? "Usar" : "Seleccionar"} ${move.name}`}${move.dashes ? `, ${move.dashes} dashes automáticos` : ""}, tecla ${move.key}"${move.special ? "" : ' aria-pressed="false"'}${move.empty ? " disabled" : ""} title="${move.empty ? "Equipa un movimiento desde Editar movimientos" : move.dashes ? `${move.dashes} dashes teledirigidos. ` : move.special ? move.specialDescription : touchInputAvailable ? `Toca una vez para usar ${move.name}` : `Selecciona y haz clic en la arena para usar ${move.name}`}">
      <span class="cooldown-mask"></span>${move.special ? '<span class="special-ribbon">ESPECIAL</span>' : ""}<span class="slot-key">${move.key}</span><b>${move.empty ? "Vacío" : move.name}</b><small>${move.empty ? "SIN MOVIMIENTO" : move.special ? "LISTO" : "Lista"}</small>
    </button>`
  ).join("")}`;
  abilityBar.querySelectorAll("[data-ability]").forEach(button => button.addEventListener("click", event => {
    if (!combat) return;
    const index = Number(button.dataset.ability);
    const move = combat.player.data.moves[index];
    if (move.empty) return;
    if (!move.special && isTouchActivation(event)) {
      setSelectedAbility(null);
      if (combat.online && combat.onlineRole === "guest") sendOnlineInput({ kind: "ability", index });
      else combat.useAbility(combat.player, index);
      loadHud(combat.getHudState());
      return;
    }
    if (move.special) {
      setSelectedAbility(null);
      if (combat.online && combat.onlineRole === "guest") sendOnlineInput({ kind: "ability", index });
      else combat.useAbility(combat.player, index);
      loadHud(combat.getHudState());
    } else if (selectedAbilityIndex === index) {
      setSelectedAbility(null);
      showNotice("Selección cancelada");
    } else {
      setSelectedAbility(index);
      showNotice(`Seleccionada: ${combat.player.data.moves[index].name} · clic en la arena`);
    }
    loadHud(combat.getHudState());
  }));
}

combat = new ArenaCombat({
  onHud: loadHud,
  onToast: showNotice,
  onSpecial: (ability, complete) => ability.specialKind === "ultradash"
    ? playUltraDashIntro(complete)
    : (playSound("special"), complete()),
  onSound: playSound,
  onEnd: result => {
    if (combat.online && combat.onlineRole === "host" && onlineRoom) {
      try {
        onlineRoom.send({ type: "match-end", result });
      } catch (error) {
        setOnlineStatus(`La partida terminó, pero no se pudo enviar el resultado: ${error.message}`, true);
      }
    }
    showResults(result).catch(error => {
      console.error("No se pudo mostrar el resultado de combate.", error);
      $("#overlay-eyebrow").textContent = "ERROR";
      $("#overlay-title").textContent = "No se pudo finalizar la pantalla de resultados";
      $("#overlay-copy").textContent = error.message || "Recarga la partida para continuar.";
      overlay.classList.remove("hidden");
    });
  }
});
renderer = new ArenaRenderer(canvas, combat, {
  isScreenShakeDisabled: () => progressionUi?.preferences.disableScreenShake === true
});

function stopSpecialAnimation() {
  cancelAnimationFrame(specialFrame);
  specialFrame = 0;
  clearTimeout(specialTimer);
  specialTimer = 0;
  if (ultraDashIntroActor) {
    ultraDashIntroActor.anim = "idle";
    ultraDashIntroActor.animTime = 0;
    ultraDashIntroActor = null;
  }
}

function playUltraDashIntro(complete) {
  stopSpecialAnimation();
  playSound("charge");
  loadHud(combat.getHudState());
  const actor = combat.player;
  if (!actor?.alive) {
    complete();
    return;
  }
  actor.anim = "shock";
  actor.animTime = 0;
  ultraDashIntroActor = actor;
  const started = performance.now();
  const duration = 450;
  let completed = false;
  const finish = () => {
    if (completed) return;
    completed = true;
    cancelAnimationFrame(specialFrame);
    specialFrame = 0;
    clearTimeout(specialTimer);
    specialTimer = 0;
    ultraDashIntroActor = null;
    actor.anim = "double";
    actor.animTime = 0;
    playSound("special");
    complete();
  };
  const animate = now => {
    if (completed) return;
    actor.animTime = Math.min(duration, now - started) / 1000;
    if (now - started >= duration) finish();
    else specialFrame = requestAnimationFrame(animate);
  };
  specialFrame = requestAnimationFrame(animate);
  specialTimer = window.setTimeout(finish, duration);
}

function setOnlineStatus(message, isError = false) {
  onlineStatus.textContent = message;
  onlineStatus.classList.toggle("is-error", isError);
}

function updateAccountUI() {
  const signedIn = accountClient.isAuthenticated;
  const accountButton = $("#account-button");
  accountButton.textContent = signedIn ? `CUENTA · ${accountClient.username}` : "VINCULAR CUENTA";
  accountButton.dataset.state = accountSyncState || "idle";
  accountButton.setAttribute("aria-label", signedIn
    ? `Cuenta conectada: ${accountClient.username}. Abrir opciones de cuenta`
    : "Iniciar sesión o crear una cuenta");
  $("#online-account-name").textContent = signedIn
    ? `CONECTADO · ${accountClient.username}`
    : "SIN CUENTA";
  $("#account-mode-toggle").hidden = signedIn;
  $("#account-logout").hidden = !signedIn;
  $("#account-form").hidden = signedIn;
  $("#account-dialog-copy").textContent = signedIn
    ? `Sesión iniciada como ${accountClient.username}. Tu nombre de entrenador y progreso están vinculados a esta cuenta.`
    : "Guarda tu progreso en la nube y accede desde otros dispositivos.";
  $("#welcome-account-button").hidden = signedIn;
  if (!signedIn) {
    $("#friend-status").textContent = "Inicia sesión para añadir amigos y ver tus solicitudes.";
    onlineFriendsList.replaceChildren();
    friendRequestsList.replaceChildren();
    outgoingFriendRequests.replaceChildren();
    $("#friend-requests-count").textContent = "0";
  }
}

let accountSyncState = "idle";
let accountMode = "login";

function handleAccountStatus(status, error) {
  const previousStatus = accountSyncState;
  accountSyncState = status;
  updateAccountUI();
  if (status === "sync-error" && previousStatus !== "sync-error") {
    console.error("No se pudo sincronizar el progreso de la cuenta.", error);
    progressionUi?.showAlert(`El progreso sigue guardado en este dispositivo, pero no se sincronizó: ${error.message}`, true);
  } else if (status === "offline" && error) {
    console.warn("La sesión de cuenta no pudo comprobarse.", error);
  }
}

function handlePresenceStatus(status, error) {
  if (status === "error") {
    console.error("No se pudieron mantener las notificaciones de amistad.", error);
    $("#friend-status").textContent = `Notificaciones en tiempo real desconectadas: ${error.message}`;
  } else if (status === "connected" && accountClient.isAuthenticated &&
      $("#friend-status").textContent === "Inicia sesión para añadir amigos y ver tus solicitudes.") {
    $("#friend-status").textContent = "Conectado · recibirás solicitudes de amistad al instante.";
  }
}

function renderSocialList(container, entries, kind) {
  container.replaceChildren();
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "social-empty";
    empty.textContent = kind === "friends"
      ? "Todavía no tienes amigos añadidos."
      : kind === "incoming" ? "No tienes solicitudes pendientes." : "No has enviado solicitudes pendientes.";
    container.append(empty);
    return;
  }
  for (const entry of entries) {
    const row = document.createElement("div");
    row.className = "social-entry";
    const name = document.createElement("b");
    name.textContent = entry.username;
    row.append(name);
    if (kind === "friends") {
      const state = document.createElement("small");
      state.textContent = "AMIGO";
      row.append(state);
    } else if (kind === "incoming") {
      const actions = document.createElement("span");
      actions.className = "social-entry-actions";
      for (const [action, label] of [["accept", "ACEPTAR"], ["decline", "RECHAZAR"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.friendRequestAction = action;
        button.dataset.requestId = entry.id;
        button.textContent = label;
        actions.append(button);
      }
      row.append(actions);
    } else {
      const state = document.createElement("small");
      state.textContent = "PENDIENTE";
      row.append(state);
    }
    container.append(row);
  }
}

async function refreshFriendLists() {
  if (!accountClient.isAuthenticated) {
    updateAccountUI();
    return;
  }
  const data = await accountClient.getFriends();
  renderSocialList(onlineFriendsList, data.friends, "friends");
  renderSocialList(friendRequestsList, data.incoming, "incoming");
  renderSocialList(outgoingFriendRequests, data.outgoing, "outgoing");
  $("#friend-requests-count").textContent = String(data.incoming.length);
}

function showNextFriendRequest() {
  if (friendRequestDialog.open || !friendRequestQueue.length) return;
  activeFriendRequest = friendRequestQueue[0];
  $("#friend-request-copy").textContent = `${activeFriendRequest.username} quiere añadirte como amigo.`;
  friendRequestDialog.showModal();
}

function handlePresenceMessage(message) {
  if (message.type === "friend-request" &&
      typeof message.username === "string" &&
      /^[a-f0-9]{32}$/.test(message.requestId || "")) {
    friendRequestQueue.push({ requestId: message.requestId, username: message.username });
    refreshFriendLists().catch(error => {
      console.error("No se pudieron actualizar las solicitudes de amistad.", error);
      $("#friend-status").textContent = error.message;
    });
    showNextFriendRequest();
  } else if (message.type === "friend-request-accepted" && typeof message.username === "string") {
    $("#friend-status").textContent = `${message.username} aceptó tu solicitud de amistad.`;
    refreshFriendLists().catch(error => {
      console.error("No se pudo actualizar la lista de amigos.", error);
      $("#friend-status").textContent = error.message;
    });
  }
}

async function respondToFriendPopup(action) {
  if (!activeFriendRequest) return;
  const request = activeFriendRequest;
  $("#friend-request-accept").disabled = true;
  $("#friend-request-decline").disabled = true;
  try {
    await accountClient.respondToFriendRequest(request.requestId, action);
    friendRequestQueue.shift();
    activeFriendRequest = null;
    friendRequestDialog.close();
    await refreshFriendLists();
    window.setTimeout(showNextFriendRequest, 0);
  } catch (error) {
    console.error("No se pudo responder a la solicitud de amistad.", error);
    $("#friend-status").textContent = error.message;
  } finally {
    $("#friend-request-accept").disabled = false;
    $("#friend-request-decline").disabled = false;
  }
}

function selectOnlineTab(tab) {
  const friends = tab === "friends";
  $("#online-room-view").hidden = friends;
  $("#online-room-view").classList.toggle("hidden", friends);
  $("#online-friends-view").hidden = !friends;
  $("#online-friends-view").classList.toggle("hidden", !friends);
  document.querySelectorAll("[data-online-tab]").forEach(button => {
    const selected = button.dataset.onlineTab === tab;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  if (friends && accountClient.isAuthenticated) {
    refreshFriendLists().catch(error => {
      console.error("No se pudieron cargar las amistades.", error);
      $("#friend-status").textContent = error.message;
    });
  }
}

function showAccountDialog(mode = "login") {
  const dialog = $("#account-dialog");
  const form = $("#account-form");
  if (accountClient.isAuthenticated) {
    updateAccountUI();
  } else {
    accountMode = mode;
    dialog.dataset.mode = mode;
    form.hidden = false;
    $("#account-logout").hidden = true;
    $("#account-mode-toggle").hidden = false;
    $("#account-dialog-title").textContent = mode === "register" ? "CREAR CUENTA" : "INICIAR SESIÓN";
    $("#account-submit").innerHTML = mode === "register" ? "CREAR CUENTA <span>→</span>" : "INICIAR SESIÓN <span>→</span>";
    $("#account-password").autocomplete = mode === "register" ? "new-password" : "current-password";
    $("#account-password-hint").textContent = mode === "register"
      ? "Mínimo 8 caracteres. No se solicita correo."
      : "Escribe la contraseña de tu cuenta.";
    $("#account-mode-toggle").textContent = mode === "register"
      ? "¿Ya tienes cuenta? Inicia sesión"
      : "¿No tienes cuenta? Crear cuenta";
    $("#account-username").value = progression?.profile.username || "";
    $("#account-password").value = "";
    $("#account-error").hidden = true;
  }
  if (!dialog.open) dialog.showModal();
  (accountClient.isAuthenticated ? $("#account-logout") : $("#account-username")).focus();
}

async function applyAccountResult(result, hadLocalProfile = false) {
  if (!progression) throw new Error("El perfil local todavía no está preparado.");
  const profile = await progression.replaceFromAccount(result.profile, result.account.username);
  if (!result.profile && hadLocalProfile) {
    accountClient.syncProfile({ schemaVersion: 3, profile });
  }
  if (progression.needsProfileSetup || !profile.onboardingCompleted) {
    progressionUi.openWelcome();
  } else {
    $("#onboarding-dialog").open && $("#onboarding-dialog").close();
    $("#welcome-dialog").open && $("#welcome-dialog").close();
    selection.pokemon = profile.collection.selected;
    initializeTeamSelection();
    initializeOnlineTeam();
    refreshSelectionFromProfile();
    renderOnlineTeamSelection();
    renderTeamSelection();
    progressionUi.render();
  }
  updateAccountUI();
  if (accountClient.isAuthenticated && !onlineScreen.classList.contains("hidden")) {
    refreshFriendLists().catch(error => {
      console.error("No se pudieron cargar las amistades.", error);
      $("#friend-status").textContent = error.message;
    });
  }
}

function openOnlineScreen() {
  if (!progression) return;
  progressionUi?.close();
  onlineRoom?.close();
  onlineRoom = null;
  pendingMatchMode = null;
  setupScreen.classList.remove("hidden");
  $(".setup-layout").classList.add("hidden");
  $("#progression-quicknav").hidden = true;
  onlineScreen.classList.remove("hidden");
  onlineIntent = null;
  onlineMatchData = null;
  onlineTeamLocked = false;
  onlineArenaSelect.value = onlineArena;
  onlineCodeInput.value = "";
  onlineCopyCode.hidden = true;
  $("#online-create").disabled = onlineTeam.length !== 3;
  $("#online-join").disabled = onlineTeam.length !== 3;
  onlineArenaSelect.disabled = false;
  renderOnlineTeamSelection();
  setOnlineStatus("Elige crear una sala o introduce el código de tu amigo.");
  updateAccountUI();
  selectOnlineTab("room");
  if (accountClient.isAuthenticated) {
    refreshFriendLists().catch(error => {
      console.error("No se pudieron cargar las amistades.", error);
      $("#friend-status").textContent = error.message;
    });
  }
}

function returnToMenuFromOnline() {
  onlineRoom?.close();
  onlineRoom = null;
  onlineIntent = null;
  onlineMatchData = null;
  onlineTeamLocked = false;
  $("#online-create").disabled = false;
  $("#online-join").disabled = false;
  onlineArenaSelect.disabled = false;
  onlineCopyCode.hidden = true;
  onlineCodeInput.value = "";
  onlineScreen.classList.add("hidden");
  progressionUi?.open("home");
  setOnlineStatus("Elige crear una sala o introduce el código de tu amigo.");
}

function reportOnlineError(error) {
  console.error("Error en el PvP online.", error);
  setOnlineStatus(error.message || "No se pudo completar la conexión online.", true);
}

function showOnlineDisconnect(message) {
  combat?.setPaused(true);
  overlay.classList.remove("hidden", "victory");
  $("#overlay-eyebrow").textContent = "CONEXIÓN PERDIDA";
  $("#overlay-title").textContent = "Se cerró la sala online";
  $("#overlay-copy").textContent = message;
  $("#result-stats").replaceChildren();
  $("#resume-button").classList.add("hidden");
  $("#retry-button").classList.add("hidden");
  $("#setup-button").classList.remove("hidden");
  $("#setup-button").disabled = false;
}

async function handleOnlineMessage(message) {
  if (message.type === "joined") {
    setOnlineStatus(message.role === "host"
      ? "Sala creada. Comparte el código y espera a tu amigo."
      : "Conectado a la sala. Preparando el combate...");
    return;
  }
  if (message.type === "peer-joined") {
    setOnlineStatus("Tu amigo se ha conectado. Preparando el combate...");
    return;
  }
  if (message.type === "peer-left") {
    setOnlineStatus("Tu amigo se desconectó de la sala.", true);
    if (combat?.online && !combat.finished && combat.onlineRole === "host") {
      combat.finishTeamMatch(true, "Tu rival se desconectó");
    } else if (combat?.online && combat.onlineRole === "guest" && overlay.classList.contains("hidden")) {
      showOnlineDisconnect("El anfitrión se desconectó. Vuelve al menú para crear otra sala.");
    } else if (setupScreen.classList.contains("hidden") === false) {
      onlineRoom?.close();
      onlineRoom = null;
      onlineTeamLocked = false;
      onlineArenaSelect.disabled = false;
      $("#online-create").disabled = false;
      $("#online-join").disabled = false;
      renderOnlineTeamSelection();
    }
    return;
  }
  if (message.type === "ready" && message.from === "guest" &&
      onlineRoom?.role === "host" && !onlineMatchData) {
    let opponentTeam;
    try {
      opponentTeam = hydrateOnlineTeam(message.team);
    } catch (error) {
      setOnlineStatus(error.message || "El invitado envió un equipo no válido.", true);
      onlineRoom.close();
      return;
    }
    onlineMatchData = {
      role: "host",
      opponentTeam,
      arena: onlineArena
    };
    await beginMatch("online");
    onlineRoom.send({
      type: "match-start",
      team: serializeOnlineTeam(onlineTeam, progression.profile.collection.unlocked),
      arena: onlineArena
    });
    setOnlineStatus("¡Partida iniciada! Controlas el combate en tu navegador.");
    return;
  }
  if (message.type === "match-start" && message.from === "host" &&
      onlineRoom?.role === "guest" && !onlineMatchData) {
    let opponentTeam;
    try {
      opponentTeam = hydrateOnlineTeam(message.team);
    } catch (error) {
      setOnlineStatus(error.message || "El anfitrión envió un equipo no válido.", true);
      onlineRoom.close();
      return;
    }
    if (!ARENAS[message.arena]) {
      setOnlineStatus("El anfitrión envió una configuración no válida.", true);
      onlineRoom.close();
      return;
    }
    onlineMatchData = {
      role: "guest",
      opponentTeam,
      arena: message.arena
    };
    onlineArena = message.arena;
    onlineArenaSelect.value = onlineArena;
    await beginMatch("online");
    setOnlineStatus("¡Partida iniciada! Controles enviados al anfitrión.");
    return;
  }
  if (message.type === "input" && message.from === "guest" && combat?.online &&
      combat.onlineRole === "host") {
    combat.applyOnlineInput(message.input);
    return;
  }
  if (message.type === "team-choice" && message.from === "guest" && combat?.online &&
      combat.onlineRole === "host") {
    combat.chooseOnlineTeamPokemon(message.species);
    return;
  }
  if (message.type === "snapshot" && message.from === "host" && combat?.online &&
      combat.onlineRole === "guest") {
    combat.applyOnlineSnapshot(message.state);
    return;
  }
  if (message.type === "match-end" && message.from === "host" && combat?.online &&
      combat.onlineRole === "guest" && message.result) {
    const hostResult = message.result;
    await showResults({
      ...hostResult,
      mode: "online",
      win: !hostResult.win,
      place: null,
      reason: hostResult.win ? "Tu amigo ganó la partida" : "¡Victoria por equipos!"
    });
  }
}

function sendOnlineInput(input) {
  if (!combat?.online || combat.onlineRole !== "guest" || !onlineRoom) return false;
  try {
    const aimPoint = combat.mouse.hasPosition
      ? combat.screenToWorld(combat.mouse.x, combat.mouse.y)
      : null;
    onlineRoom.send({
      type: "input",
      input: aimPoint ? { ...input, aimPoint } : input
    });
    return true;
  } catch (error) {
    reportOnlineError(error);
    return false;
  }
}

function sendCombatKey(code, down) {
  if (!combat) return;
  if (combat.online && combat.onlineRole === "guest") {
    sendOnlineInput({ kind: "key", code, down });
  } else if (down) {
    combat.handleKeyDown({ code });
  } else {
    combat.handleKeyUp({ code });
  }
}

function updateTouchJoystick(event) {
  const rect = touchJoystick.getBoundingClientRect();
  const radius = rect.width * 0.34;
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const dx = Math.max(-radius, Math.min(radius, event.clientX - centerX));
  const dy = Math.max(-radius, Math.min(radius, event.clientY - centerY));
  const x = dx / radius;
  const y = dy / radius;
  const magnitude = Math.hypot(x, y);
  touchJoystickKnob.style.setProperty("--stick-x", `${dx}px`);
  touchJoystickKnob.style.setProperty("--stick-y", `${dy}px`);
  touchJoystickVector = { x, y };
  if (magnitude > 0.3) touchAimVector = { x: x / magnitude, y: y / magnitude };

  const nextKeys = new Set();
  if (x < -0.3) nextKeys.add("KeyA");
  if (x > 0.3) nextKeys.add("KeyD");
  if (y < -0.3) nextKeys.add("KeyW");
  if (y > 0.3) nextKeys.add("KeyS");
  for (const code of touchMovementKeys) {
    if (!nextKeys.has(code)) sendCombatKey(code, false);
  }
  for (const code of nextKeys) {
    if (!touchMovementKeys.has(code)) sendCombatKey(code, true);
  }
  touchMovementKeys.clear();
  for (const code of nextKeys) touchMovementKeys.add(code);
}

function releaseTouchJoystick() {
  if (touchPointerId !== null && touchJoystick.hasPointerCapture(touchPointerId)) {
    touchJoystick.releasePointerCapture(touchPointerId);
  }
  touchPointerId = null;
  touchJoystick.classList.remove("is-active");
  touchJoystickKnob.style.setProperty("--stick-x", "0px");
  touchJoystickKnob.style.setProperty("--stick-y", "0px");
  touchJoystickVector = { x: 0, y: 0 };
  for (const code of touchMovementKeys) sendCombatKey(code, false);
  touchMovementKeys.clear();
}

function performTouchAttack() {
  if (!combat || combat.paused || combat.finished || combat.roundPhase || combat.teamSelectionPending) return;
  if (combat.online && combat.onlineRole === "guest") sendOnlineInput({ kind: "attack" });
  else combat.attack();
}

function performTouchDash() {
  if (!combat || combat.paused || combat.finished || combat.roundPhase || combat.teamSelectionPending) return;
  if (!combat.mouse.hasPosition) {
    const rect = canvas.getBoundingClientRect();
    combat.setMouse(
      rect.width / 2 + touchAimVector.x * 120,
      rect.height / 2 + touchAimVector.y * 120
    );
  }
  sendCombatKey("Space", true);
  sendCombatKey("Space", false);
}

async function startOnlineLobby() {
  if (!onlineIntent || !progression) return;
  if (onlineTeam.length !== 3 || new Set(onlineTeam).size !== 3 ||
      onlineTeam.some(species => !progression.profile.collection.unlocked[species])) {
    setOnlineStatus("Selecciona tres Pokémon desbloqueados antes de continuar.", true);
    return;
  }
  try {
    serializeOnlineTeam(onlineTeam, progression.profile.collection.unlocked);
  } catch (error) {
    setOnlineStatus(error.message || "No se pudo preparar la build del equipo online.", true);
    return;
  }
  if (!progression.profile.username) {
    progressionUi.openWelcome();
    return;
  }
  onlineRoom = new OnlineRoom({
    onMessage: message => { handleOnlineMessage(message).catch(reportOnlineError); },
    onStatus: (status, error) => {
      if (status === "error") reportOnlineError(error);
    }
  });
  try {
    const role = onlineIntent.role;
    $("#online-create").disabled = true;
    $("#online-join").disabled = true;
    if (role === "host") {
      const code = await onlineRoom.create();
      onlineTeamLocked = true;
      onlineArenaSelect.disabled = true;
      onlineCodeInput.value = code;
      onlineCopyCode.hidden = false;
      renderOnlineTeamSelection();
      setOnlineStatus(`Sala ${code} creada. Copia el código y espera a tu amigo.`);
    } else {
      await onlineRoom.join(onlineIntent.code);
      onlineRoom.send({
        type: "ready",
        team: serializeOnlineTeam(onlineTeam, progression.profile.collection.unlocked)
      });
      onlineTeamLocked = true;
      onlineArenaSelect.disabled = true;
      renderOnlineTeamSelection();
      setOnlineStatus("Conectado. Esperando a que el anfitrión inicie la partida...");
    }
  } catch (error) {
    onlineRoom?.close();
    onlineRoom = null;
    onlineTeamLocked = false;
    onlineArenaSelect.disabled = false;
    $("#online-create").disabled = false;
    $("#online-join").disabled = false;
    renderOnlineTeamSelection();
    reportOnlineError(error);
  }
}

async function beginMatch(modeOverride = null) {
  await progressionStartup;
  if (failedResultSave) {
    progressionUi.showAlert("Guarda el resultado pendiente antes de iniciar otra partida.", true);
    return;
  }
  if (!progression.profile.username) {
    progressionUi.openWelcome();
    return;
  }
  const matchMode = modeOverride || pendingMatchMode || selection.mode;
  if (!isTeamMode(matchMode) && !progression.profile.collection.unlocked[selection.pokemon]) {
    throw new Error("Selecciona un Pokémon desbloqueado antes de empezar.");
  }
  const matchTeam = matchMode === "online" ? onlineTeam : selection.team;
  if (isTeamMode(matchMode) &&
      (matchTeam.length !== 3 || new Set(matchTeam).size !== 3 ||
        matchTeam.some(key => !progression.profile.collection.unlocked[key]))) {
    progressionUi.showAlert("Elige tres Pokémon desbloqueados y distintos para tu equipo.", true);
    return;
  }
  if (matchMode === "online" && !onlineMatchData) {
    await startOnlineLobby();
    return;
  }
  const onlinePlayerTeam = matchMode === "online"
    ? createOnlineTeam(onlineTeam, progression.profile.collection.unlocked)
    : null;
  await assetsReady;
  cancelAnimationFrame(animationFrame);
  cancelAnimationFrame(previewFrame);
  stopSpecialAnimation();
  previewFrame = 0;
  setSelectedAbility(null);
  selection.pokemon = selection.pokemon || "pikachu";
  activeMatchMode = matchMode;
  pendingMatchMode = null;
  activeRankedMatch = null;
  const leadPokemon = isTeamMode(matchMode) ? matchTeam[0] : selection.pokemon;
  const pokemonRecord = progression.profile.collection.unlocked[leadPokemon];
  const effectiveStats = getPokemonEffectiveStats(leadPokemon, pokemonRecord.potential);
  const matchConfig = {
    ...selection,
    ...(matchMode === "online" ? { arena: onlineArena } : {}),
    mode: matchMode === "online" ? "duel" : matchMode,
    pokemon: leadPokemon,
    playerStatMultiplier: matchMode === "online" ? 1 : effectiveStats.multiplier,
    pokemonData: matchMode === "online"
      ? onlinePlayerTeam[0].data
      : createCombatPokemon(leadPokemon, pokemonRecord),
    ...(isTeamMode(matchMode) ? {
      pokemonTeam: matchMode === "online" ? onlinePlayerTeam : matchTeam.map(species => {
        const record = progression.profile.collection.unlocked[species];
        return {
          species,
          data: createCombatPokemon(species, record),
          statMultiplier: getPokemonEffectiveStats(species, record.potential).multiplier
        };
      }),
      ...(matchMode === "online" ? {
        online: true,
        onlineRole: onlineMatchData.role,
        opponentTeam: onlineMatchData.opponentTeam
      } : {})
    } : {}),
    matchId: globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID()
      : `match-${Date.now()}-${Math.random().toString(36).slice(2)}`
  };
  const opponentKeys = (matchConfig.opponentTeam || []).map(member =>
    typeof member === "string" ? member : member.species
  );
  const spriteKeys = [...new Set([
    leadPokemon,
    ...(matchConfig.pokemonTeam || []).map(member => member.species),
    ...opponentKeys
  ])];
  await Promise.all(spriteKeys.map(loadPokemonAssets));
  activeMatchId = matchConfig.matchId;
  if (matchMode === "ranked") {
    const opponentElo = getRankedOpponentElo(progression.profile.ranked.elo);
    activeRankedMatch = { matchId: activeMatchId, opponentElo };
    matchConfig.rankedOpponentElo = opponentElo;
    matchConfig.rankedDifficulty = progression.rankedBotTuning;
  }
  abilityPokemonKey = null;
  createAbilityButtons(matchConfig.pokemonData, leadPokemon);
  progressionUi?.close();
  onlineScreen.classList.add("hidden");
  setupScreen.classList.add("hidden");
  combatScreen.classList.remove("hidden");
  renderer.resize();
  combat.start(matchConfig);
  playSound("start");
  overlay.classList.add("hidden");
  overlay.classList.remove("victory");
  $("#resume-button").classList.remove("hidden");
  $("#result-stats").innerHTML = "";
  lastFrame = performance.now();
  onlineSnapshotTimer = 0;
  lastOnlinePointerSent = 0;
  $("#retry-button").hidden = matchMode === "online";
  animationFrame = requestAnimationFrame(tick);
}

function tick(now) {
  const dt = Math.max(0, Math.min((now - lastFrame) / 1000, 0.04));
  lastFrame = now;
  if (!combat.online || combat.onlineRole === "host") combat.update(dt);
  else {
    combat.updateOnlinePresentation(dt, now);
    if (combat.mouse.hasPosition && now - lastOnlinePointerSent >= 120) {
      lastOnlinePointerSent = now;
      const point = combat.screenToWorld(combat.mouse.x, combat.mouse.y);
      sendOnlineInput({ kind: "pointer", x: point.x, y: point.y });
    }
  }
  renderer.render();
  if (combat.online && combat.onlineRole === "host" && onlineRoom && !combat.finished) {
    onlineSnapshotTimer += dt;
    if (onlineSnapshotTimer >= 0.05) {
      onlineSnapshotTimer = 0;
      try {
        onlineRoom.send({ type: "snapshot", state: combat.getOnlineSnapshot() });
      } catch (error) {
        reportOnlineError(error);
      }
    }
  }
  animationFrame = requestAnimationFrame(tick);
}

function showNotice(message) {
  const notice = $("#combat-notice");
  notice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ""; }, 1500);
}

function togglePause(force) {
  if (!combat || combat.finished) return;
  if (combat.online) {
    showNotice("La pausa no está disponible en PvP online");
    return;
  }
  if (combat.teamSelectionPending) return;
  if (combat.specialPending) return;
  const paused = force ?? !combat.paused;
  if (paused) releaseTouchJoystick();
  combat.setPaused(paused);
  if (paused) stopSpecialAnimation();
  playSound("ui");
  overlay.classList.remove("victory");
  overlay.classList.toggle("hidden", !paused);
  $("#overlay-eyebrow").textContent = "PAUSA";
  $("#overlay-title").textContent = "Combate pausado";
  $("#overlay-copy").textContent = "Respira. El combate espera.";
  $("#resume-button").classList.remove("hidden");
  $("#retry-button").classList.remove("hidden");
  $("#setup-button").classList.remove("hidden");
  $("#result-stats").innerHTML = "";
}

async function showResults(result) {
  releaseTouchJoystick();
  combat.setPaused(true);
  overlay.classList.add("hidden");
  overlay.classList.remove("victory");
  $("#rank-promotion-overlay").classList.add("hidden");
  $("#rank-promotion-overlay").replaceChildren();
  stopSpecialAnimation();
  const tied = Boolean(result.rounds && result.rounds.player === result.rounds.opponents);
  const isRanked = result.mode === "ranked" && activeRankedMatch;
  const isUnranked = !isRanked && (result.mode === "duel" || result.mode === "brawl");
  let rankedRecord = null;
  let unrankedRecord = null;
  $("#retry-button").disabled = true;
  $("#retry-button").hidden = result.mode === "online";
  $("#setup-button").disabled = true;
  $("#retry-save-button").hidden = true;
  if (isRanked) {
    try {
      rankedRecord = await progression.processRankedMatch({
        matchId: activeRankedMatch.matchId,
        result: tied ? "draw" : result.win ? "win" : "loss",
        pokemonKey: result.pokemonKey || selection.pokemon,
        pokemonKeys: result.pokemonKeys,
        pokemonStats: result.pokemonStats,
        damage: result.damage,
        kos: result.kills,
        opponentElo: activeRankedMatch.opponentElo
      });
      failedResultSave = null;
      progressionUi.render();
      resultSaveErrorMessage = "";
    } catch (error) {
      console.error("No se pudo guardar el resultado ranked.", error);
      failedResultSave = { result, mode: "ranked" };
      resultSaveErrorMessage = error.message || "Error de escritura del perfil.";
      $("#retry-save-button").hidden = false;
    }
  } else if (isUnranked) {
    try {
      unrankedRecord = await progression.processUnrankedMatch({
        matchId: result.matchId || activeMatchId,
        mode: result.mode,
        result: tied ? "draw" : result.win ? "win" : "loss",
        pokemonKey: result.pokemonKey || selection.pokemon,
        pokemonKeys: result.pokemonKeys,
        pokemonStats: result.pokemonStats,
        damage: result.damage,
        kos: result.kills
      });
      failedResultSave = null;
      progressionUi.render();
      resultSaveErrorMessage = "";
    } catch (error) {
      console.error("No se pudieron guardar las estadísticas de la partida normal.", error);
      failedResultSave = { result, mode: "unranked" };
      resultSaveErrorMessage = error.message || "Error de escritura del perfil.";
      $("#retry-save-button").hidden = false;
    }
  } else {
    failedResultSave = null;
  }
  if (rankedRecord?.promotions?.length) await showRankPromotion(rankedRecord);
  overlay.classList.remove("hidden");
  overlay.classList.toggle("victory", result.win);
  playSound(tied ? "ui" : result.win ? "victory" : "defeat");
  $("#overlay-eyebrow").textContent = isRanked ? "RESULTADO RANKED" : tied ? "EMPATE" : result.win ? "VICTORIA" : "COMBATE FINALIZADO";
  $("#overlay-title").textContent = isRanked
    ? tied ? "¡EMPATE RANKED!" : result.win ? "¡VICTORIA RANKED!" : "DERROTA RANKED"
    : tied ? "¡EMPATE!" : result.win ? "¡VICTORIA!" : result.reason;
  const summary = result.win ? "Buen control de espacio. ¿Una más?" : "Elige otro enfoque y vuelve a entrar.";
  const roundSummary = result.rounds
    ? ` Marcador por rondas: ${result.rounds.player}–${result.rounds.opponents}.`
    : "";
  const saveFailed = Boolean((isRanked && !rankedRecord) || (isUnranked && !unrankedRecord));
  $("#overlay-copy").textContent = saveFailed
    ? `La partida terminó, pero no se pudo guardar su progreso. Reintenta antes de iniciar otra partida. ${resultSaveErrorMessage}`
    : `${summary}${roundSummary}`;
  $("#resume-button").classList.add("hidden");
  const hasPlace = result.mode === "brawl" && result.place && !tied;
  $("#result-stats").classList.toggle("ranked", Boolean(hasPlace));
  const place = hasPlace
    ? `<div class="result-stat"><b>${result.place}.º</b><small>PUESTO</small></div>`
    : "";
  const rankedSummary = rankedRecord ? renderRankedResult(rankedRecord) : "";
  const rankedError = saveFailed
    ? `<div class="ranked-save-error" role="alert">ERROR DE GUARDADO<br><small>${escapeText(resultSaveErrorMessage)}</small></div>`
    : "";
  $("#result-stats").innerHTML = result.mode === "online"
    ? '<div class="unranked-save-note">PVP AMISTOSO · SIN CAMBIOS DE ELO NI PROGRESO</div>'
    : `${rankedSummary}${rankedError}${place}${unrankedRecord ? `<div class="unranked-save-note">ESTADÍSTICAS DE COLECCIÓN GUARDADAS · SIN CAMBIOS DE ELO</div>` : ""}<div class="result-stat"><b>${result.kills}</b><small>ELIMINACIONES</small></div>
      <div class="result-stat"><b>${result.damage}</b><small>DAÑO CAUSADO</small></div>
      <div class="result-stat"><b>${Math.floor(result.time)} s</b><small>EN ARENA</small></div>`;
  $(".result-card").classList.toggle("ranked-results", Boolean(isRanked));
  $("#retry-button").disabled = saveFailed;
  $("#setup-button").disabled = saveFailed;
}

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[character]);
}

function coinMarkup(amount) {
  return `<span class="currency-value"><svg class="coin-icon" aria-hidden="true"><use href="assets/ui/pixel-icons.svg#coin"></use></svg><span>${escapeText(amount)}</span></span>`;
}

function rankMarkup(rank, className = "") {
  return `<svg class="rank-symbol ${className}" aria-hidden="true"><use href="assets/ui/pixel-icons.svg#rank-${rank.id}"></use></svg>`;
}

async function showRankPromotion(record) {
  const promotedRanks = record.promotions
    .map(rankId => RANKS.find(rank => rank.id === rankId))
    .filter(Boolean);
  const finalRank = promotedRanks[promotedRanks.length - 1] || getRankForElo(record.eloAfter);
  const previousRank = RANKS.find(rank => rank.id === record.rankBefore) || getRankForElo(record.eloBefore);
  const rankTrail = [previousRank.name, ...promotedRanks.map(rank => rank.name)].join(" → ");
  const promotionOverlay = $("#rank-promotion-overlay");
  promotionOverlay.innerHTML = `<section class="rank-promotion-card" style="--rank-color:${finalRank.color}">
    <small class="rank-promotion-kicker">CLASIFICACIÓN RANKED</small>
    <h2>${promotedRanks.length > 1 ? "¡ASCENSO MÚLTIPLE!" : "¡HAS ASCENDIDO!"}</h2>
    <div class="rank-promotion-badge">${rankMarkup(finalRank, "rank-promotion-symbol")}<i></i><i></i><i></i></div>
    <span class="rank-promotion-trail">${escapeText(rankTrail)}</span>
    <strong class="rank-promotion-name">${escapeText(finalRank.name)}</strong>
    <span class="rank-promotion-caption">NUEVO RANGO</span>
  </section>`;
  promotionOverlay.style.setProperty("--rank-color", finalRank.color);
  promotionOverlay.classList.remove("hidden");
  const reducedMotion = Boolean(progressionUi?.preferences.reducedMotion);
  await new Promise(resolve => window.setTimeout(resolve, reducedMotion ? 850 : 1850));
  promotionOverlay.classList.add("hidden");
  promotionOverlay.replaceChildren();
}

function renderRankedResult(record) {
  const finalRank = getRankForElo(record.eloAfter);
  const sign = record.eloChange > 0 ? "+" : "";
  const promotion = record.promotions.length
    ? `<div class="rank-promotion-banner"><span>${rankMarkup(finalRank)}</span><b>¡ASCENSO A ${finalRank.name.toUpperCase()}!</b></div>`
    : "";
  return `<div class="ranked-result-card${record.promotions.length ? " promoted" : ""}" style="--rank-color:${finalRank.color}">
    <div><small>ELO ANTERIOR</small><b>${record.eloBefore}</b></div>
    <div><small>CAMBIO</small><b>${sign}${record.eloChange}</b></div>
    <div><small>ELO FINAL</small><b>${record.eloAfter}</b></div>
    <div><small>MONEDAS</small><b>${coinMarkup(record.coins)}</b></div>
    <div class="result-rank-progress"><span>${finalRank.name} · ${record.eloAfter} ELO</span><i><em style="width:${Math.round(progression.rankProgress.progress * 100)}%"></em></i></div>
    ${promotion}
  </div>`;
}

function returnToSetup() {
  if (failedResultSave) {
    progressionUi.showAlert("Guarda el resultado pendiente antes de salir de esta partida.", true);
    return;
  }
  const returnToOnline = activeMatchMode === "online";
  releaseTouchJoystick();
  cancelAnimationFrame(animationFrame);
  onlineRoom?.close();
  onlineRoom = null;
  onlineIntent = null;
  onlineMatchData = null;
  onlineTeamLocked = false;
  onlineSnapshotTimer = 0;
  $("#online-create").disabled = false;
  $("#online-join").disabled = false;
  onlineArenaSelect.disabled = false;
  stopSpecialAnimation();
  combat.setPaused(true);
  combatScreen.classList.add("hidden");
  setupScreen.scrollTop = 0;
  setupScreen.classList.remove("hidden");
  onlineScreen.classList.toggle("hidden", !returnToOnline);
  if (returnToOnline) {
    progressionUi?.close();
    $(".setup-layout").classList.add("hidden");
    $("#progression-quicknav").hidden = true;
  } else {
    $(".setup-layout").classList.remove("hidden");
  }
  activeMatchMode = null;
  pendingMatchMode = null;
  activeRankedMatch = null;
  $("#retry-button").hidden = false;
  onlineCopyCode.hidden = true;
  onlineCodeInput.value = "";
  renderOnlineTeamSelection();
  setOnlineStatus("Elige crear una sala o introduce el código de tu amigo.");
  progressionUi?.render();
  scheduleSelectionPreview();
}

$("#start-match").addEventListener("click", () => {
  if (practiceWorldActive && !practiceTerminal.hidden) closePracticeTerminal();
  beginMatch().catch(reportOnlineError);
});
$("#online-create").addEventListener("click", () => {
  onlineIntent = { role: "host" };
  startOnlineLobby();
});
$("#online-join").addEventListener("click", () => {
  const code = onlineCodeInput.value.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
    setOnlineStatus("Introduce el código de 8 caracteres que te compartió tu amigo.", true);
    onlineCodeInput.focus();
    return;
  }
  onlineIntent = { role: "guest", code };
  startOnlineLobby();
});
$("#online-back-to-menu").addEventListener("click", returnToMenuFromOnline);
$("#account-button").addEventListener("click", () => showAccountDialog());
$("#welcome-account-button").addEventListener("click", () => showAccountDialog("login"));
$("#account-close").addEventListener("click", () => $("#account-dialog").close());
$("#account-mode-toggle").addEventListener("click", () => {
  showAccountDialog(accountMode === "register" ? "login" : "register");
});
$("#account-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.target;
  const submit = $("#account-submit");
  const username = form.elements.username.value;
  const password = form.elements.password.value;
  const register = accountMode === "register";
  const hadLocalProfile = Boolean(progression?.profile.username);
  const profile = register && hadLocalProfile
    ? { schemaVersion: 3, profile: structuredClone(progression.profile) }
    : null;
  submit.disabled = true;
  $("#account-error").hidden = true;
  try {
    const result = register
      ? await accountClient.register(username, password, profile)
      : await accountClient.login(username, password);
    $("#account-password").value = "";
    $("#account-dialog").close();
    await applyAccountResult(result, hadLocalProfile);
    if (accountClient.isAuthenticated) {
      refreshFriendLists().catch(error => {
        console.error("No se pudieron cargar las amistades.", error);
        $("#friend-status").textContent = error.message;
      });
    }
  } catch (error) {
    console.error(register ? "No se pudo crear la cuenta." : "No se pudo iniciar sesión.", error);
    $("#account-error").textContent = error.message || "No se pudo completar la operación.";
    $("#account-error").hidden = false;
  } finally {
    submit.disabled = false;
  }
});
$("#account-logout").addEventListener("click", async () => {
  const logoutButton = $("#account-logout");
  logoutButton.disabled = true;
  try {
    await accountClient.logout();
    progressionUi?.showAlert("Sesión cerrada en este dispositivo.");
  } catch (error) {
    console.error("No se pudo revocar la sesión en el servidor.", error);
    progressionUi?.showAlert(`Sesión cerrada en este dispositivo, pero no se pudo revocar en el servidor: ${error.message}`, true);
  } finally {
    logoutButton.disabled = false;
    $("#account-dialog").close();
    updateAccountUI();
  }
});
document.querySelectorAll("[data-online-tab]").forEach(button => {
  button.addEventListener("click", () => selectOnlineTab(button.dataset.onlineTab));
});
$("#friend-add-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!accountClient.isAuthenticated) {
    showAccountDialog("login");
    return;
  }
  const form = event.target;
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  $("#friend-status").classList.remove("is-error");
  try {
    const result = await accountClient.sendFriendRequest(form.elements.username.value);
    form.reset();
    $("#friend-status").textContent = `Solicitud enviada a ${result.username}.`;
    await refreshFriendLists();
  } catch (error) {
    console.error("No se pudo enviar la solicitud de amistad.", error);
    $("#friend-status").textContent = error.message;
    $("#friend-status").classList.add("is-error");
  } finally {
    submit.disabled = false;
  }
});
friendRequestsList.addEventListener("click", event => {
  const button = event.target.closest("[data-friend-request-action]");
  if (!button) return;
  accountClient.respondToFriendRequest(button.dataset.requestId, button.dataset.friendRequestAction)
    .then(refreshFriendLists)
    .catch(error => {
      console.error("No se pudo responder a la solicitud de amistad.", error);
      $("#friend-status").textContent = error.message;
      $("#friend-status").classList.add("is-error");
    });
});
$("#friend-request-accept").addEventListener("click", () => respondToFriendPopup("accept"));
$("#friend-request-decline").addEventListener("click", () => respondToFriendPopup("decline"));
friendRequestDialog.addEventListener("cancel", event => event.preventDefault());
onlineArenaSelect.addEventListener("change", () => {
  if (ARENAS[onlineArenaSelect.value]) onlineArena = onlineArenaSelect.value;
});
onlinePokemonRoster.addEventListener("click", event => {
  const button = event.target.closest("[data-online-pokemon]");
  if (!button || onlineTeamLocked) return;
  const species = button.dataset.onlinePokemon;
  const index = onlineTeam.indexOf(species);
  if (index >= 0) onlineTeam.splice(index, 1);
  else if (onlineTeam.length < 3) onlineTeam.push(species);
  else return;
  renderOnlineTeamSelection();
});
onlineTeamSlots.addEventListener("click", event => {
  const button = event.target.closest("[data-online-team-remove]");
  if (!button || onlineTeamLocked) return;
  onlineTeam = onlineTeam.filter(species => species !== button.dataset.onlineTeamRemove);
  renderOnlineTeamSelection();
});
onlineCodeInput.addEventListener("input", () => {
  onlineCodeInput.value = onlineCodeInput.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "").slice(0, 8);
});
onlineCopyCode.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(onlineCodeInput.value);
    setOnlineStatus(`Código ${onlineCodeInput.value} copiado. Envíalo a tu amigo.`);
  } catch (error) {
    reportOnlineError(new Error(`No se pudo copiar automáticamente. Código: ${onlineCodeInput.value}. ${error.message}`));
  }
});
$("#pause-button").addEventListener("click", () => togglePause());
$("#resume-button").addEventListener("click", () => togglePause(false));
$("#retry-button").addEventListener("click", () => beginMatch(
  activeMatchMode === "ranked" ? "ranked" : activeMatchMode === "online" ? "online" : selection.mode
).catch(reportOnlineError));
$("#setup-button").addEventListener("click", returnToSetup);
$("#retry-save-button").addEventListener("click", async () => {
  if (!failedResultSave) return;
  $("#retry-save-button").disabled = true;
  await showResults(failedResultSave.result);
  $("#retry-save-button").disabled = false;
});

window.addEventListener("keydown", event => {
  if (handlePracticeWorldKeyDown(event)) return;
  if (event.code === "Escape" && !pokemonPicker.classList.contains("hidden")) {
    setPokemonPickerOpen(false);
    pokemonPickerToggle.focus();
    return;
  }
  if (!setupScreen.classList.contains("hidden")) return;
  const prevent = ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code);
  if (prevent) event.preventDefault();
  if (event.repeat) return;
  if (combat?.specialPending) return;
  if (combat?.teamSelectionPending) return;
  if (event.code === "Escape") {
    if (selectedAbilityIndex !== null) {
      setSelectedAbility(null);
      loadHud(combat.getHudState());
    } else {
      togglePause();
    }
    return;
  }
  if (combat?.paused || combat?.roundPhase) return;
  if (["Digit1", "Digit2", "Digit3", "KeyQ"].includes(event.code)) setSelectedAbility(null);
  if (combat?.online && combat.onlineRole === "guest") {
    sendOnlineInput({ kind: "key", code: event.code, down: true });
    return;
  }
  combat.handleKeyDown(event);
});
window.addEventListener("keyup", event => {
  if (practiceWorldActive && !setupScreen.classList.contains("hidden")) {
    practiceHeldKeys.delete(event.code);
    return;
  }
  if (combat?.online && combat.onlineRole === "guest") {
    sendOnlineInput({ kind: "key", code: event.code, down: false });
    return;
  }
  if (!combat) return;
  combat.handleKeyUp(event);
});
touchJoystick.addEventListener("pointerdown", event => {
  if (touchPointerId !== null || event.button !== 0 || !combat) return;
  event.preventDefault();
  touchPointerId = event.pointerId;
  touchJoystick.setPointerCapture(event.pointerId);
  touchJoystick.classList.add("is-active");
  updateTouchJoystick(event);
});
touchJoystick.addEventListener("pointermove", event => {
  if (event.pointerId === touchPointerId) {
    event.preventDefault();
    updateTouchJoystick(event);
  }
});
touchJoystick.addEventListener("pointerup", event => {
  if (event.pointerId === touchPointerId) releaseTouchJoystick();
});
touchJoystick.addEventListener("pointercancel", event => {
  if (event.pointerId === touchPointerId) releaseTouchJoystick();
});
touchJoystick.addEventListener("lostpointercapture", event => {
  if (event.pointerId === touchPointerId) releaseTouchJoystick();
});
touchAttackButton.addEventListener("click", event => {
  event.preventDefault();
  event.stopPropagation();
  performTouchAttack();
});
touchDashButton.addEventListener("click", event => {
  event.preventDefault();
  event.stopPropagation();
  performTouchDash();
});
canvas.addEventListener("pointermove", event => {
  const rect = canvas.getBoundingClientRect();
  combat.setMouse(event.clientX - rect.left, event.clientY - rect.top);
});
canvas.addEventListener("pointerdown", event => {
  if (event.button === 2) {
    setSelectedAbility(null);
    loadHud(combat.getHudState());
    return;
  }
  if (event.button !== 0 || combat.paused || combat.roundPhase || combat.teamSelectionPending) return;
  combat.setMouse(event.clientX - canvas.getBoundingClientRect().left, event.clientY - canvas.getBoundingClientRect().top);
  if (selectedAbilityIndex !== null) {
    const index = selectedAbilityIndex;
    setSelectedAbility(null);
    const point = combat.screenToWorld(combat.mouse.x, combat.mouse.y);
    if (combat.online && combat.onlineRole === "guest") {
      sendOnlineInput({ kind: "ability", index });
    } else {
      combat.useAbility(combat.player, index, null, point);
    }
    loadHud(combat.getHudState());
  } else {
    if (combat.online && combat.onlineRole === "guest") sendOnlineInput({ kind: "attack" });
    else combat.attack();
  }
});
canvas.addEventListener("contextmenu", event => event.preventDefault());
window.addEventListener("blur", () => {
  releaseTouchJoystick();
  if (combat && !combat.finished && !setupScreen.classList.contains("hidden")) return;
  if (combat?.online) {
    if (combat.onlineRole === "guest") {
      for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
        sendOnlineInput({ kind: "key", code, down: false });
      }
    }
    return;
  }
  if (combat && !combat.finished && !combat.paused) togglePause(true);
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) releaseTouchJoystick();
  if (document.hidden && combat && !combat.finished && !combat.paused) togglePause(true);
});

window.addEventListener("online", () => {
  if (accountClient.pendingProfile && accountClient.isAuthenticated) {
    accountClient.syncProfile(accountClient.pendingProfile);
  }
});
