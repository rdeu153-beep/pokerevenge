import { getAnimation, getPokemonPreview, getSprite, getTowerFloorMapPath, loadAssets, loadPokemonAssets, loadPokemonPreview, loadTowerFloorMap } from "./assets.js?v=hoopa-cinematic-9";
import { ARENAS, BASIC_ATTACK_COOLDOWN, DIFFICULTIES, getAbilityCooldown, getPokemonSizeScale, MODES, POKEMON, POKEMON_KEYS } from "./data.js?v=hoopa-cinematic-6";
import { ArenaCombat, DASH_RECHARGE_TIME, ISLAND_BOSS_SUMMON_INTERVAL } from "./combat.js?v=ceruledge-best-of-three-1";
import { ArenaRenderer } from "./renderer.js?v=hoopa-cinematic-21";
import { playSound, setSoundVolume } from "./audio.js?v=chest-gacha-9";
import { setWorldAudioVolume, setWorldMenuActive } from "./world-audio.js?v=global-ui-2";
import { ProgressionService, getPokemonEffectiveStats, getRankForElo, getRankedOpponentElo, RANKS } from "../progression/service.js?v=hoopa-cinematic-10";
import { getPokemonRarity, RARITIES } from "../progression/catalog.js?v=hoopa-cinematic-3";
import { ProgressionUI } from "../progression/ui.js?v=hoopa-cinematic-14";
import {
  createCombatPokemon,
  getDefaultMoveIdsAtLevel,
  getMoveIdsUnlockedAtLevel
} from "../progression/moves.js?v=hoopa-cinematic-7";
import { OnlineRoom } from "./online.js?v=accounts-2";
import { createOnlineTeam, hydrateOnlineTeam, serializeOnlineTeam } from "./online-team.js?v=hoopa-cinematic-3";
import { AccountClient } from "./account-client.js?v=accounts-2";
import { preloadSpriteAssets as preloadTrainerSpriteAssets } from "../../assets/trainer-editor/js/data/sprites.js?v=trainer-assets-4";
import {
  buildTowerOpponentTeam,
  createTowerProgress,
  getTowerFloorReward,
  getTowerGuardian,
  isTowerBossFloor,
  TOWER_FLOOR_COUNT,
  TOWER_INVASION_COUNT,
  TOWER_REST_FLOORS
} from "./tower.js?v=ceruledge-best-of-three-1";

const $ = selector => document.querySelector(selector);
const hoopaBossTestMode = ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
  ["1", "final"].includes(new URLSearchParams(window.location.search).get("hoopaBossTest"));
const hoopaBossFinalTestMode = hoopaBossTestMode &&
  new URLSearchParams(window.location.search).get("hoopaBossTest") === "final";
const towerTestScenario = new URLSearchParams(window.location.search).get("towerTest");
const towerTestMode = ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
  ["1", "ceruledge"].includes(towerTestScenario);
const towerCeruledgeTestMode = towerTestMode && towerTestScenario === "ceruledge";
const TOWER_MYSTERY_POSITIONS = Object.freeze([
  { x: 0.29, y: 0.45 },
  { x: 0.71, y: 0.45 },
  { x: 0.5, y: 0.55 },
  { x: 0.3, y: 0.7 },
  { x: 0.7, y: 0.7 },
  { x: 0.5, y: 0.77 }
]);
const TOWER_MYSTERY_REWARDS = Object.freeze([50, 100, 250]);
const setupScreen = $("#setup-screen");
const combatScreen = $("#combat-screen");
const onlineScreen = $("#online-screen");
const towerScreen = $("#tower-screen");
const towerDialoguePanel = $("#tower-dialogue-panel");
const towerTeamPanel = $("#tower-team-panel");
const towerResultPanel = $("#tower-result-panel");
const towerTeamSlots = $("#tower-team-slots");
const towerTeamRoster = $("#tower-team-roster");
const towerTeamMessage = $("#tower-team-message");
const towerTeamStart = $("#tower-team-start");
const towerFloorTrack = $("#tower-floor-track");
const towerFloorExploration = $("#tower-floor-exploration");
const towerFloorStage = $("#tower-floor-stage");
const towerFloorArt = $("#tower-floor-art");
const towerFloorEnemies = $("#tower-floor-enemies");
const towerFloorMystery = $("#tower-floor-mystery");
const towerFloorBarrier = $("#tower-floor-barrier");
const towerFloorTrainer = $("#tower-floor-trainer");
const towerFloorStatus = $("#tower-floor-status");
const towerFloorTeamButton = $("#tower-floor-team");
const towerCombatHud = $("#tower-combat-hud");
const towerBossMeter = $("#tower-boss-meter");
const towerOpponentEntrance = $("#tower-opponent-entrance");
const towerOpponentEntranceSprite = $("#tower-opponent-entrance-sprite");
const towerOpponentEntranceCharacter = $("#tower-opponent-entrance-character");
const ceruledgeScoreboard = $("#ceruledge-duel-scoreboard");
const ceruledgeBossPortrait = $("#ceruledge-boss-portrait");
const TOWER_DIALOGUE_WPM = 450;
const TOWER_DIALOGUE_CHARACTER_DELAY_MS = 60_000 / (TOWER_DIALOGUE_WPM * 5);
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
const islandBossAnnouncement = $("#island-boss-announcement");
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
let activeTowerEncounter = null;
let pendingTowerVictory = null;
let towerFloorNumber = null;
let towerFloorOpponentTeam = [];
let towerFloorPosition = { x: 0.5, y: 0.9 };
let towerFloorMysteryPosition = { x: 0.5, y: 0.55 };
let towerFloorMysteryCollecting = false;
let towerFloorMoveTarget = null;
let towerFloorHeldKeys = new Set();
let towerFloorFacing = 0;
let towerFloorFrame = 0;
let towerFloorLastFrame = 0;
let towerFloorBattleStarting = false;
let towerFloorBarrierOpening = false;
let towerOpponentEntranceMatchId = null;
let towerOpponentEntranceTimer = 0;
let towerOpponentEntranceAnimationFrame = 0;
let towerCharacterFrameTimer = 0;
let towerCharacterFrameIndex = 0;
let ceruledgeBossPortraitTimer = 0;
let ceruledgeBossPortraitFrame = 0;
let towerDraftTeam = [];
let towerTeamSelectionMode = false;
let towerInvasionNotice = "";
let towerDialogueLines = [];
let towerDialogueIndex = 0;
let towerDialogueOnComplete = null;
let towerDialogueTypingTimer = 0;
let towerDialogueTypingActive = false;
let towerDialogueTypingText = "";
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
let failedHoopaReward = null;
let resultSaveErrorMessage = "";
let selectedAbilityIndex = null;
let animationFrame = 0;
let lastFrame = 0;
let noticeTimer = 0;
let islandBossAnnouncementTimer = 0;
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
let hoopaIslandTeam = [];
let activeHoopaRun = null;
let hoopaIslandReturnDialoguePending = null;
let boatGuardOpensIsland = false;
let boatGuardStartsChallenge = false;
let boatGuardLastActionLabel = "";
let boatGuardPokemonChoice = null;
let portGuardLossDialoguePending = false;
let portGuardVictoryDialoguePending = false;
let hoopaWaveAdvanceTimer = 0;
let touchPointerId = null;
let touchJoystickVector = { x: 0, y: 0 };
let touchAimVector = { x: 1, y: 0 };
const touchMovementKeys = new Set();
let lastOnlinePointerSent = 0;

function isTeamMode(mode = selection.mode) {
  return mode === "duel" || mode === "ranked" || mode === "online" || mode === "island";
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

function getTowerProgress() {
  const profile = progression.profile;
  return createTowerProgress(
    profile.tower,
    profile.hoopaIsland.bossDefeats >= 3 || profile.tower.hoopaDefeated
  );
}

async function saveTowerProgress(update, reward = null) {
  const next = getTowerProgress();
  update(next);
  await progression.commit(() => {
    progression.profile.tower = next;
    if (reward) {
      progression.transact(
        `tower:${progression.profile.id}:${reward.key}`,
        reward.amount,
        reward.reason,
        "tower-reward"
      );
    }
  });
  progressionUi?.render();
  renderTowerHeader();
  return next;
}

function renderTowerHeader() {
  const tower = getTowerProgress();
  const cleared = tower.gengarDefeated ? tower.highestFloor : 0;
  $("#tower-record").textContent = `20 PLANTAS · ${cleared} SUPERADAS${tower.completed ? " · COMPLETADA" : ""}`;
  towerFloorTrack.replaceChildren(...Array.from({ length: TOWER_FLOOR_COUNT }, (_, index) => {
    const floor = index + 1;
    const marker = document.createElement("i");
    marker.setAttribute("aria-label", `Planta ${floor}${isTowerBossFloor(floor) ? ", jefe" : ""}${floor <= cleared ? ", superada" : ""}`);
    marker.classList.toggle("is-cleared", floor <= cleared);
    marker.classList.toggle("is-boss", isTowerBossFloor(floor));
    return marker;
  }));
}

function showTowerPanel(panel) {
  towerDialoguePanel.hidden = panel !== towerDialoguePanel;
  towerTeamPanel.hidden = panel !== towerTeamPanel;
  towerResultPanel.hidden = panel !== towerResultPanel;
}

function showTowerDialogue(lines, onComplete) {
  stopTowerDialogueTyping();
  stopTowerCharacterAnimation();
  towerDialogueLines = lines;
  towerDialogueIndex = 0;
  towerDialogueOnComplete = onComplete;
  showTowerPanel(towerDialoguePanel);
  renderTowerDialogueLine();
}

function renderTowerDialogueLine() {
  const line = towerDialogueLines[towerDialogueIndex];
  if (!line) return;
  stopTowerCharacterAnimation();
  $("#tower-dialogue-speaker").textContent = line.speaker;
  $("#tower-dialogue-title").textContent = line.title || line.speaker;
  startTowerDialogueTyping(line.text);
  $("#tower-dialogue-next").textContent = towerDialogueIndex === towerDialogueLines.length - 1
    ? "ENTENDIDO →"
    : "CONTINUAR →";
  const portrait = $("#tower-dialogue-pokemon");
  const guidePortrait = $("#tower-dialogue-guide");
  const gateGuardPortrait = $("#tower-dialogue-gate-guard");
  const characterPortrait = $("#tower-dialogue-character");
  const isGuide = line.speaker === "LEMI, TU GUÍA";
  const isGateGuard = line.speaker === "GUARDIA DE LA TORRE";
  const hasCharacter = Boolean(line.character);
  portrait.hidden = !line.pokemon || isGuide || hasCharacter;
  guidePortrait.hidden = !isGuide;
  gateGuardPortrait.hidden = !isGateGuard;
  characterPortrait.hidden = !hasCharacter;
  towerDialoguePanel.classList.toggle("has-portrait", Boolean(line.pokemon || line.character || isGuide || isGateGuard));
  if (isGateGuard) {
    gateGuardPortrait.src = `assets/ui/tower-gate-guard/${line.guardPose || "question"}.png?v=gate-guard-1`;
  }
  if (line.pokemon) {
    portrait.dataset.pokemon = line.pokemon;
    drawDexSprite(portrait, line.pokemon);
  }
  if (line.character) {
    startTowerCharacterAnimation(characterPortrait);
  }
}

function stopTowerCharacterAnimation() {
  clearTimeout(towerCharacterFrameTimer);
  towerCharacterFrameTimer = 0;
}

function stopCeruledgeBossPortraitAnimation() {
  clearTimeout(ceruledgeBossPortraitTimer);
  ceruledgeBossPortraitTimer = 0;
}

function startCeruledgeBossPortraitAnimation() {
  stopCeruledgeBossPortraitAnimation();
  ceruledgeBossPortraitFrame = 0;
  const showNextFrame = () => {
    ceruledgeBossPortraitFrame = (ceruledgeBossPortraitFrame + 1) % 5;
    ceruledgeBossPortrait.src = `assets/ui/ceruledge-character/frame-${ceruledgeBossPortraitFrame + 1}.png`;
    ceruledgeBossPortraitTimer = window.setTimeout(showNextFrame, 230);
  };
  ceruledgeBossPortrait.src = "assets/ui/ceruledge-character/frame-1.png";
  ceruledgeBossPortraitTimer = window.setTimeout(showNextFrame, 230);
}

function startTowerCharacterAnimation(characterPortrait) {
  stopTowerCharacterAnimation();
  towerCharacterFrameIndex = 0;
  const showNextFrame = () => {
    towerCharacterFrameIndex = (towerCharacterFrameIndex + 1) % 5;
    characterPortrait.src = `assets/ui/ceruledge-character/frame-${towerCharacterFrameIndex + 1}.png`;
    towerCharacterFrameTimer = window.setTimeout(showNextFrame, 260);
  };
  characterPortrait.src = "assets/ui/ceruledge-character/frame-1.png";
  towerCharacterFrameTimer = window.setTimeout(showNextFrame, 260);
}

function stopTowerDialogueTyping() {
  clearTimeout(towerDialogueTypingTimer);
  towerDialogueTypingTimer = 0;
  towerDialogueTypingActive = false;
}

function finishTowerDialogueTyping() {
  clearTimeout(towerDialogueTypingTimer);
  towerDialogueTypingTimer = 0;
  towerDialogueTypingActive = false;
  $("#tower-dialogue-text").textContent = towerDialogueTypingText;
}

function startTowerDialogueTyping(text) {
  stopTowerDialogueTyping();
  const textElement = $("#tower-dialogue-text");
  towerDialogueTypingText = text;
  textElement.textContent = "";
  towerDialogueTypingActive = true;
  let characterIndex = 0;
  const typeNextCharacter = () => {
    if (!towerDialogueTypingActive) return;
    characterIndex += 1;
    textElement.textContent = towerDialogueTypingText.slice(0, characterIndex);
    if (characterIndex < towerDialogueTypingText.length) {
      towerDialogueTypingTimer = window.setTimeout(typeNextCharacter, TOWER_DIALOGUE_CHARACTER_DELAY_MS);
      return;
    }
    towerDialogueTypingActive = false;
  };
  towerDialogueTypingTimer = window.setTimeout(typeNextCharacter, TOWER_DIALOGUE_CHARACTER_DELAY_MS);
}

function hideTowerOpponentEntrance() {
  clearTimeout(towerOpponentEntranceTimer);
  towerOpponentEntranceTimer = 0;
  towerOpponentEntrance.hidden = true;
  towerOpponentEntrance.classList.remove("is-visible");
  towerOpponentEntrance.classList.remove("is-boss", "is-spectral");
  cancelAnimationFrame(towerOpponentEntranceAnimationFrame);
  towerOpponentEntranceAnimationFrame = 0;
  clearTimeout(towerCharacterFrameTimer);
  towerCharacterFrameTimer = 0;
}

function showTowerOpponentEntrance(state) {
  const opponent = state.towerOpponent;
  if (!activeTowerEncounter || !opponent) {
    hideTowerOpponentEntrance();
    return;
  }
  const entranceId = `${activeMatchId}:${opponent.index}:${opponent.species}`;
  if (towerOpponentEntranceMatchId === entranceId) return;
  clearTimeout(towerOpponentEntranceTimer);
  towerOpponentEntranceMatchId = entranceId;
  towerOpponentEntrance.classList.remove("is-visible");
  towerOpponentEntrance.classList.remove("is-boss", "is-spectral");
  towerOpponentEntrance.hidden = false;
  const isInvasion = activeTowerEncounter.invasion;
  const isCeruledgeBoss = Boolean(opponent.boss && activeTowerEncounter.floor === TOWER_FLOOR_COUNT);
  towerOpponentEntrance.classList.toggle("is-boss", isCeruledgeBoss);
  towerOpponentEntrance.classList.toggle("is-spectral", isInvasion || !opponent.boss);
  $("#tower-opponent-entrance-kicker").textContent = isInvasion
    ? `ESPECTRO ${opponent.index + 1} DE ${opponent.count}`
    : `PLANTA ${activeTowerEncounter.floor} · ${opponent.boss ? "GUARDIÁN" : `ESPECTRO ${opponent.index + 1} DE ${opponent.count}`}`;
  $("#tower-opponent-entrance-name").textContent = opponent.name;
  towerOpponentEntranceCharacter.hidden = !isCeruledgeBoss;
  towerOpponentEntranceSprite.hidden = isCeruledgeBoss;
  if (isCeruledgeBoss) {
    towerCharacterFrameIndex = 0;
    towerOpponentEntranceCharacter.src = "assets/ui/ceruledge-character/frame-1.png";
    clearTimeout(towerCharacterFrameTimer);
    const animateCeruledgeEntrance = () => {
      towerCharacterFrameIndex = (towerCharacterFrameIndex + 1) % 5;
      towerOpponentEntranceCharacter.src = `assets/ui/ceruledge-character/frame-${towerCharacterFrameIndex + 1}.png`;
      towerCharacterFrameTimer = window.setTimeout(animateCeruledgeEntrance, 180);
    };
    towerCharacterFrameTimer = window.setTimeout(animateCeruledgeEntrance, 180);
  } else if (towerOpponentEntranceSprite.dataset.pokemon !== opponent.species) {
    towerOpponentEntranceSprite.dataset.pokemon = opponent.species;
    loadPokemonPreview(opponent.species).then(() => {
      if (towerOpponentEntranceSprite.dataset.pokemon === opponent.species) {
        drawDexSprite(towerOpponentEntranceSprite, opponent.species);
      }
    }).catch(error => {
      console.error(`No se pudo cargar el retrato de ${opponent.name}.`, error);
    });
  }
  combat.setPaused(true);
  if (!isCeruledgeBoss) {
    cancelAnimationFrame(towerOpponentEntranceAnimationFrame);
    const animateSpectralEntrance = now => {
      if (!towerOpponentEntrance.classList.contains("is-visible")) return;
      drawAnimatedPokemonFrame(towerOpponentEntranceSprite, opponent.species, "idle", 0, now, true);
      towerOpponentEntranceAnimationFrame = requestAnimationFrame(animateSpectralEntrance);
    };
    towerOpponentEntranceAnimationFrame = requestAnimationFrame(animateSpectralEntrance);
  }
  requestAnimationFrame(() => towerOpponentEntrance.classList.add("is-visible"));
  const matchId = activeMatchId;
  towerOpponentEntranceTimer = window.setTimeout(() => {
    if (activeMatchId !== matchId || !activeTowerEncounter) return;
    hideTowerOpponentEntrance();
    clearTimeout(towerCharacterFrameTimer);
    towerCharacterFrameTimer = 0;
    combat.setPaused(false);
  }, 1250);
}

function renderTowerResult(title, copy, reward, action, label, kicker = "REGISTRO DE EXPEDICIÓN") {
  showTowerPanel(towerResultPanel);
  $("#tower-result-kicker").textContent = kicker;
  $("#tower-result-title").textContent = title;
  $("#tower-result-copy").textContent = copy;
  $("#tower-result-reward").textContent = reward || "";
  $("#tower-result-reward").hidden = !reward;
  const button = $("#tower-result-next");
  button.dataset.towerAction = action;
  button.innerHTML = `${escapeText(label)} <span>→</span>`;
  renderTowerHeader();
}

function renderTowerTeamPanel() {
  const profile = progression.profile;
  const progress = getTowerProgress();
  const locked = progress.team.length === 3 && !towerTeamSelectionMode;
  showTowerPanel(towerTeamPanel);
  towerDraftTeam = locked
    ? [...progress.team]
    : [...new Set(towerDraftTeam.filter(key => profile.collection.unlocked[key]))].slice(0, 3);
  towerTeamSlots.replaceChildren(...Array.from({ length: 3 }, (_, index) => {
    const key = towerDraftTeam[index];
    if (!key) {
      const empty = document.createElement("div");
      empty.className = "tower-team-slot is-empty";
      empty.textContent = `ESPACIO ${index + 1}`;
      return empty;
    }
    const record = profile.collection.unlocked[key];
    const slot = document.createElement("div");
    slot.className = "tower-team-slot";
    const sprite = document.createElement("canvas");
    sprite.width = 64;
    sprite.height = 64;
    sprite.dataset.pokemon = key;
    const copy = document.createElement("span");
    const name = document.createElement("b");
    name.textContent = POKEMON[key].name;
    const level = document.createElement("small");
    level.textContent = `NIVEL ${record.level}`;
    copy.append(name, level);
    slot.append(sprite, copy);
    if (!locked) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.dataset.towerRemove = key;
      remove.setAttribute("aria-label", `Quitar a ${POKEMON[key].name}`);
      remove.textContent = "×";
      slot.append(remove);
    }
    return slot;
  }));
  const owned = Object.keys(profile.collection.unlocked)
    .filter(key => POKEMON[key])
    .sort((a, b) => POKEMON[a].id - POKEMON[b].id);
  towerTeamRoster.replaceChildren(...owned.map(key => {
    const record = profile.collection.unlocked[key];
    const selected = towerDraftTeam.includes(key);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `tower-roster-card${selected ? " is-selected" : ""}`;
    button.dataset.towerPokemon = key;
    button.disabled = locked || (!selected && towerDraftTeam.length === 3);
    const sprite = document.createElement("canvas");
    sprite.width = 64;
    sprite.height = 64;
    sprite.dataset.pokemon = key;
    const copy = document.createElement("span");
    const name = document.createElement("b");
    name.textContent = POKEMON[key].name;
    const level = document.createElement("small");
    level.textContent = `NIVEL ${record.level}${selected ? " · EN EL EQUIPO" : ""}`;
    copy.append(name, level);
    button.append(sprite, copy);
    return button;
  }));
  towerTeamRoster.querySelectorAll("canvas[data-pokemon]").forEach(sprite => drawDexSprite(sprite, sprite.dataset.pokemon));
  towerTeamSlots.querySelectorAll("canvas[data-pokemon]").forEach(sprite => drawDexSprite(sprite, sprite.dataset.pokemon));
  towerTeamMessage.textContent = locked
    ? "Equipo fijado para esta planta. Puedes cambiarlo cuando la superes."
    : towerTeamSelectionMode
      ? towerDraftTeam.length === 3
        ? "Equipo listo para la siguiente planta."
        : `Elige ${3 - towerDraftTeam.length} Pokémon para la siguiente planta.`
    : towerDraftTeam.length === 3
      ? "Equipo listo · una vez dentro, no podrás cambiarlo."
      : `Elige ${3 - towerDraftTeam.length} Pokémon desbloqueados más.`;
  if (!progress.gengarDefeated) {
    $("#tower-team-title").textContent = "Defiende el salón de cofres";
    $("#tower-team-panel .tower-panel-heading p").textContent =
      `Elige tres Pokémon para enfrentarte a los ${TOWER_INVASION_COUNT} espectros que han salido de la compuerta.`;
    towerTeamStart.textContent = "FIJAR EQUIPO Y DEFENDER EL SALÓN →";
  } else {
    $("#tower-team-title").textContent = "Elige a tu equipo";
    $("#tower-team-panel .tower-panel-heading p").textContent = towerTeamSelectionMode
      ? "La planta está despejada. Cambia tu equipo para preparar el siguiente combate."
      : "Selecciona tres Pokémon desbloqueados para comenzar la expedición.";
    towerTeamStart.textContent = towerTeamSelectionMode
      ? "GUARDAR EQUIPO Y VOLVER A LAS ESCALERAS →"
      : "FIJAR EQUIPO Y CONTINUAR →";
  }
  towerTeamStart.disabled = towerDraftTeam.length !== 3;
}

function renderTowerLanding(notice = "") {
  const progress = getTowerProgress();
  towerScreen.hidden = false;
  renderTowerHeader();
  $("#tower-objective").textContent = progress.nextObjective;
  if (progress.completed) {
    renderTowerResult(
      "Ceruledge se ha retirado",
      notice || "La compuerta queda en calma. Una nueva señal apunta más allá de la torre.",
      "NUEVO OBJETIVO · Sigue la señal del Rey del Vacío",
      "replay",
      "REJUGAR DESDE LA PLANTA 1",
      "VICTORIA HISTÓRICA"
    );
    return;
  }
  if (progress.team.length !== 3) {
    towerDraftTeam = [];
    renderTowerTeamPanel();
    return;
  }
  if (!progress.gengarDefeated) {
    renderTowerResult(
      "La sala de cofres está invadida",
      notice || `Derrota a los ${TOWER_INVASION_COUNT} Pokémon espectrales que han invadido el salón de cofres.`,
      "EQUIPO FIJADO · 3 POKÉMON",
      "start-invasion",
      "DEFENDER EL SALÓN"
    );
    return;
  }
  const floor = progress.currentFloor;
  const guardian = getTowerGuardian(floor);
  const rest = TOWER_REST_FLOORS.includes(floor - 1);
  renderTowerResult(
    guardian ? `Planta ${floor} · guardián` : `Planta ${floor} de ${TOWER_FLOOR_COUNT}`,
    notice || (guardian
      ? `${guardian.name} bloquea el siguiente tramo. Prepárate para el combate de jefe.`
      : rest
      ? "Has alcanzado el santuario entre tramos. La siguiente planta ya está lista."
        : "Pokémon espectrales aleatorios custodian este piso. Las plantas aumentan en dificultad."),
    guardian ? "COMBATE DE JEFE · RECOMPENSA ESPECIAL" : `RECOMPENSA · ${getTowerFloorReward(floor)} MONEDAS`,
    "start-floor",
    guardian ? "DESAFIAR AL GUARDIÁN" : `SUBIR A LA PLANTA ${floor}`
  );
}

async function openTowerPortal() {
  await progressionStartup;
  let progress = getTowerProgress();
  if (!progress.hoopaDefeated) {
    progressionUi?.showAlert("La compuerta permanece sellada. Derrota a Hoopa Desatado en la Isla de Hoopa para abrirla.", true);
    return;
  }
  if (!progress.gengarDefeated) {
    if (progress.unlocked) {
      await saveTowerProgress(next => {
        next.unlocked = false;
        next.investigated = false;
      });
      progress = getTowerProgress();
    }
    progressionUi?.helper.setContext(null);
    towerScreen.classList.add("chest-room-event");
    towerScreen.hidden = false;
    renderTowerHeader();
    if (progress.team.length === 3) {
      towerDraftTeam = [...progress.team];
      renderTowerLanding(towerInvasionNotice);
    } else {
      towerDraftTeam = [];
      renderTowerTeamPanel();
    }
    towerInvasionNotice = "";
    return;
  }
  if (!progress.unlocked) {
    progressionUi?.showAlert("La guardia ha abierto la compuerta. Acércate a la puerta oscura del fondo para entrar.", true);
    return;
  }
  progressionUi?.close();
  setupScreen.classList.add("hidden");
  towerScreen.classList.remove("chest-room-event");
  if (progress.completed || progress.team.length !== 3) {
    towerScreen.classList.remove("is-floor-exploring");
    towerFloorExploration.hidden = true;
    towerScreen.hidden = false;
    renderTowerLanding();
    return;
  }
  await startTowerFloorExploration(progress.currentFloor);
}

async function enterTowerThroughChestGate() {
  let progress = getTowerProgress();
  if (!progress.hoopaDefeated || !progress.gengarDefeated || progress.completed) {
    throw new Error("La compuerta de la Torre no está lista para cruzarse.");
  }
  const firstEntry = !progress.unlocked;
  if (!progress.unlocked) {
    progress = await saveTowerProgress(next => {
      next.unlocked = true;
      next.investigated = true;
    });
  }
  progressionUi?.close();
  setupScreen.classList.add("hidden");
  towerScreen.classList.remove("chest-room-event", "is-floor-exploring");
  towerFloorExploration.hidden = true;
  towerScreen.hidden = false;
  if (!firstEntry) {
    await startTowerFloorExploration(progress.currentFloor, `Has vuelto a la planta ${progress.currentFloor}.`);
    return;
  }
  towerFloorPosition = { x: 0.5, y: 0.9 };
  renderTowerHeader();
  showTowerDialogue([
    {
      speaker: "GUARDIA DE LA TORRE",
      title: "Has cruzado la compuerta",
      guardPose: "question",
      text: "¡Alto! Esa puerta llevaba sellada mucho tiempo. La energía espectral procede de una torre que se alza más allá de estas escaleras."
    },
    {
      speaker: "GUARDIA DE LA TORRE",
      title: "La Torre ha reaccionado",
      guardPose: "surprised",
      text: "¡Espera! Ha aparecido un brillo misterioso en esta planta. La Torre esconde relicarios que pueden darte una recompensa."
    },
    {
      speaker: "GUARDIA DE LA TORRE",
      title: "Busca el signo de interrogación",
      guardPose: "talking",
      text: "Acércate cuando veas un ? brillante: encontrarás entre 50 y 250 monedas. Hay uno escondido en cada planta."
    },
    {
      speaker: "GUARDIA DE LA TORRE",
      title: "La Torre de los Condenados",
      guardPose: "thinking",
      text: "Ve con cuidado. Cada planta está protegida por Pokémon espectrales y la salida no se abrirá hasta derrotarlos. Ceruledge espera en la planta veinte."
    }
  ], () => {
    startTowerFloorExploration(progress.currentFloor, "Dos Pokémon espectrales protegen las escaleras superiores.")
      .catch(showTowerFloorLoadError);
  });
}

async function saveTowerTeamAndBegin() {
  const owned = progression.profile.collection.unlocked;
  const team = [...new Set(towerDraftTeam)];
  const replacingTeam = towerTeamSelectionMode;
  if (team.length !== 3 || team.some(key => !owned[key])) {
    towerTeamMessage.textContent = "Selecciona exactamente tres Pokémon desbloqueados y distintos.";
    return;
  }
  await saveTowerProgress(progress => {
    if (replacingTeam) {
      if (!progress.floorCleared && progress.currentFloor !== TOWER_FLOOR_COUNT) {
        throw new Error("Solo puedes cambiar el equipo entre plantas despejadas o en la planta 20.");
      }
    } else if (progress.team.length === 3) {
      throw new Error("El equipo de la expedición ya está fijado.");
    }
    progress.team = team;
  });
  if (replacingTeam) {
    towerTeamSelectionMode = false;
    towerDraftTeam = [...team];
    await startTowerFloorExploration(
      getTowerProgress().currentFloor,
      "Equipo actualizado. Sube las escaleras cuando estés listo."
    );
    return;
  }
  await startTowerExpeditionMatch();
}

async function startTowerExpeditionMatch() {
  const progress = getTowerProgress();
  if (progress.team.length !== 3 ||
      progress.team.some(key => !progression.profile.collection.unlocked[key])) {
    throw new Error("La expedición requiere tres Pokémon desbloqueados guardados.");
  }
  const invasion = !progress.gengarDefeated;
  const floor = invasion ? 0 : progress.currentFloor;
  if (!invasion && (!towerFloorOpponentTeam.length || towerFloorNumber !== floor)) {
    towerFloorNumber = floor;
    towerFloorOpponentTeam = buildTowerOpponentTeam({
      floor,
      count: getTowerGuardian(floor) ? 1 : 2,
      excludedSpecies: progress.previousFloorPokemon
    });
  }
  if (!invasion) await loadTowerFloorMap(floor);
  const opponentTeam = invasion
    ? buildTowerOpponentTeam({ floor, invasion: true, count: TOWER_INVASION_COUNT })
    : towerFloorOpponentTeam;
  const encounter = { invasion, floor, opponentTeam, chestRoomEncounter: invasion };
  const begin = async () => {
    towerFloorExploration.hidden = true;
    towerScreen.classList.remove("is-floor-exploring");
    activeTowerEncounter = encounter;
    towerOpponentEntranceMatchId = null;
    try {
      await beginMatch("duel", encounter);
    } catch (error) {
      activeTowerEncounter = null;
      towerFloorBattleStarting = false;
      console.error("No se pudo iniciar el combate de la torre.", error);
      if (encounter.invasion) {
        towerScreen.classList.add("chest-room-event");
        towerScreen.hidden = false;
        renderTowerLanding(`No se pudo iniciar el combate: ${error.message}`);
      } else {
        await startTowerFloorExploration(floor, `No se pudo iniciar el combate: ${error.message}`);
      }
    }
  };
  const boss = opponentTeam.find(member => member.boss);
  if (boss && !invasion) {
    if (towerCeruledgeTestMode && floor === TOWER_FLOOR_COUNT) {
      await begin();
      return;
    }
    const guardian = getTowerGuardian(floor);
    const lines = floor === 20
      ? [
          { speaker: "CERULEDGE", title: "La última planta", text: "Así que tú eres quien consiguió derrotar a Hoopa... Interesante.", pokemon: boss.species },
          { speaker: "CERULEDGE", title: "La energía espectral", text: "Los Pokémon espectrales que aparecieron estaban bajo mi control. Has superado a mis guardianes, pero no confundas eso con tener posibilidades contra mí.", pokemon: boss.species }
        ]
      : [{
          speaker: "GUARDIÁN DE LA TORRE",
          title: guardian.name,
        text: `La energía del piso se concentra en ${guardian.name}. Derrótalo para desbloquear las escaleras.`
        }];
    towerFloorExploration.hidden = true;
    towerScreen.classList.remove("is-floor-exploring");
    showTowerDialogue(lines, begin);
    return;
  }
  await begin();
}

async function renderTowerFloorEnemies(floor, enemies) {
  towerFloorEnemies.replaceChildren();
  const positions = enemies.length === 1 ? [50] : [39, 61];
  const cards = enemies.map((member, index) => {
    const card = document.createElement("div");
    card.className = `tower-floor-enemy${member.boss ? " is-boss" : ""}`;
    card.style.left = `${positions[index]}%`;
    card.style.top = member.boss ? "28%" : "29%";
    const sprite = document.createElement("canvas");
    sprite.width = 96;
    sprite.height = 96;
    sprite.dataset.pokemon = member.species;
    const label = document.createElement("span");
    label.textContent = member.boss
      ? floor === TOWER_FLOOR_COUNT ? "CERULEDGE" : "GUARDIÁN"
      : `ESPECTRO ${index + 1}/${enemies.length}`;
    card.append(sprite, label);
    return card;
  });
  towerFloorEnemies.replaceChildren(...cards);
  await Promise.all(enemies.map(member => loadPokemonPreview(member.species)));
  towerFloorEnemies.querySelectorAll("canvas[data-pokemon]")
    .forEach(sprite => drawDexSprite(sprite, sprite.dataset.pokemon));
}

function isTowerFloorPositionWalkable(x, y, cleared) {
  const radiusX = 0.027;
  const radiusY = 0.035;
  if (x < 0.065 + radiusX || x > 0.935 - radiusX || y < 0.035 + radiusY || y > 0.965 - radiusY) {
    return false;
  }
  const obstacles = [
    { left: 0.115, right: 0.215, top: 0.12, bottom: 0.28 },
    { left: 0.785, right: 0.885, top: 0.12, bottom: 0.28 },
    { left: 0.115, right: 0.225, top: 0.66, bottom: 0.84 },
    { left: 0.775, right: 0.885, top: 0.66, bottom: 0.84 },
    { left: 0.37, right: 0.445, top: 0.105, bottom: 0.22 },
    { left: 0.555, right: 0.63, top: 0.105, bottom: 0.22 },
    { left: 0.37, right: 0.445, top: 0.75, bottom: 0.87 },
    { left: 0.555, right: 0.63, top: 0.75, bottom: 0.87 }
  ];
  if (!cleared && x > 0.39 && x < 0.61 && y < 0.235) return false;
  return !obstacles.some(rect =>
    x + radiusX > rect.left && x - radiusX < rect.right &&
    y + radiusY > rect.top && y - radiusY < rect.bottom
  );
}

function renderTowerFloorTrainer(timestamp, moving) {
  towerFloorTrainer.style.left = `${towerFloorPosition.x * 100}%`;
  towerFloorTrainer.style.top = `${towerFloorPosition.y * 100}%`;
  progressionUi?.drawTrainerWorldSprite(
    towerFloorTrainer,
    moving ? "walk" : "idle",
    towerFloorFacing,
    timestamp
  );
}

async function startTowerFloorExploration(floor = getTowerProgress().currentFloor, notice = "", animateBarrier = false) {
  const progress = getTowerProgress();
  if (!progress.unlocked || !progress.gengarDefeated || progress.team.length !== 3) {
    throw new Error("La expedición de la Torre todavía no está preparada.");
  }
  if (floor !== progress.currentFloor || floor < 1 || floor > TOWER_FLOOR_COUNT) {
    throw new Error(`La planta ${floor} no coincide con el progreso guardado.`);
  }
  if (!progress.floorCleared && (towerFloorNumber !== floor || towerFloorOpponentTeam.length === 0)) {
    towerFloorNumber = floor;
    towerFloorOpponentTeam = buildTowerOpponentTeam({
      floor,
      count: getTowerGuardian(floor) ? 1 : 2,
      excludedSpecies: progress.previousFloorPokemon
    });
  }
  const enemies = progress.floorCleared ? [] : towerFloorOpponentTeam;
  await Promise.all([
    loadTowerFloorMap(floor),
    ...enemies.map(member => loadPokemonAssets(member.species))
  ]);
  towerScreen.hidden = false;
  towerScreen.classList.add("is-floor-exploring");
  towerFloorExploration.hidden = false;
  towerFloorArt.src = getTowerFloorMapPath(floor);
  $("#tower-floor-title").textContent = `PLANTA ${floor} · ${TOWER_FLOOR_COUNT}`;
  $("#tower-floor-record").textContent = `${Math.max(0, progress.highestFloor)} SUPERADAS`;
  towerFloorMysteryPosition = TOWER_MYSTERY_POSITIONS[(floor - 1) % TOWER_MYSTERY_POSITIONS.length];
  towerFloorMystery.style.left = `${towerFloorMysteryPosition.x * 100}%`;
  towerFloorMystery.style.top = `${towerFloorMysteryPosition.y * 100}%`;
  towerFloorMystery.hidden = progress.claimedMysteryFloors.includes(floor);
  towerFloorMysteryCollecting = false;
  towerFloorBarrier.hidden = false;
  towerFloorBarrier.classList.remove("is-open");
  towerFloorBarrierOpening = progress.floorCleared && animateBarrier;
  if (progress.floorCleared) {
    if (animateBarrier) {
      requestAnimationFrame(() => towerFloorBarrier.classList.add("is-open"));
      window.setTimeout(() => {
        towerFloorBarrier.hidden = true;
        towerFloorBarrierOpening = false;
      }, 650);
    } else {
      towerFloorBarrier.classList.add("is-open");
      towerFloorBarrier.hidden = true;
    }
  }
  await renderTowerFloorEnemies(floor, enemies);
  const floorStatus = notice || (progress.floorCleared
    ? "La barrera se ha disipado. Sube por las escaleras de arriba para continuar."
    : getTowerGuardian(floor)
      ? "Un guardián protege las escaleras superiores. Derrótalo para abrir el paso."
      : "Dos Pokémon espectrales esperan arriba. Derrótalos para abrir las escaleras.");
  towerFloorStatus.textContent = progress.claimedMysteryFloors.includes(floor)
    ? floorStatus
    : `${floorStatus} Algo brilla escondido en esta planta...`;
  towerFloorTeamButton.hidden =
    !progress.floorCleared && progress.currentFloor !== TOWER_FLOOR_COUNT;
  towerTeamSelectionMode = false;
  towerFloorMoveTarget = null;
  towerFloorHeldKeys.clear();
  towerFloorBattleStarting = false;
  towerFloorStage.classList.remove("is-transitioning");
  renderTowerHeader();
  towerFloorStage.focus({ preventScroll: true });
  towerFloorLastFrame = performance.now();
  cancelAnimationFrame(towerFloorFrame);
  towerFloorFrame = requestAnimationFrame(updateTowerFloorExploration);
}

function showTowerFloorLoadError(error) {
  console.error("No se pudo cargar la planta de la Torre.", error);
  towerFloorStatus.textContent = `No se pudo cargar la planta. ${error.message}`;
  towerScreen.hidden = false;
  towerScreen.classList.add("is-floor-exploring");
  towerFloorExploration.hidden = false;
}

function updateTowerFloorExploration(timestamp) {
  if (towerScreen.hidden || !towerScreen.classList.contains("is-floor-exploring")) {
    towerFloorFrame = 0;
    return;
  }
  const delta = towerFloorLastFrame
    ? Math.min((timestamp - towerFloorLastFrame) / 1000, 0.05)
    : 0;
  towerFloorLastFrame = timestamp;
  const progress = getTowerProgress();
  let dx = Number(towerFloorHeldKeys.has("ArrowRight") || towerFloorHeldKeys.has("KeyD"))
    - Number(towerFloorHeldKeys.has("ArrowLeft") || towerFloorHeldKeys.has("KeyA"));
  let dy = Number(towerFloorHeldKeys.has("ArrowDown") || towerFloorHeldKeys.has("KeyS"))
    - Number(towerFloorHeldKeys.has("ArrowUp") || towerFloorHeldKeys.has("KeyW"));
  if (!dx && !dy && towerFloorMoveTarget) {
    dx = towerFloorMoveTarget.x - towerFloorPosition.x;
    dy = towerFloorMoveTarget.y - towerFloorPosition.y;
    if (Math.hypot(dx, dy) < 0.014) {
      towerFloorMoveTarget = null;
      dx = 0;
      dy = 0;
    }
  } else if (dx || dy) {
    towerFloorMoveTarget = null;
  }
  let moving = false;
  if ((dx || dy) && !towerFloorBattleStarting) {
    const length = Math.hypot(dx, dy);
    dx = dx / length * 0.42 * delta;
    dy = dy / length * 0.42 * delta;
    const previous = { ...towerFloorPosition };
    const stairsOpen = progress.floorCleared && !towerFloorBarrierOpening;
    if (isTowerFloorPositionWalkable(towerFloorPosition.x + dx, towerFloorPosition.y, stairsOpen)) {
      towerFloorPosition.x += dx;
    }
    if (isTowerFloorPositionWalkable(towerFloorPosition.x, towerFloorPosition.y + dy, stairsOpen)) {
      towerFloorPosition.y += dy;
    }
    const movedX = towerFloorPosition.x - previous.x;
    const movedY = towerFloorPosition.y - previous.y;
    moving = Boolean(movedX || movedY);
    if (moving) towerFloorFacing = getPracticeDirectionRow(movedX, movedY);
  }
  renderTowerFloorTrainer(timestamp, moving);

  if (!progress.claimedMysteryFloors.includes(progress.currentFloor)) {
    const distance = Math.hypot(
      towerFloorPosition.x - towerFloorMysteryPosition.x,
      towerFloorPosition.y - towerFloorMysteryPosition.y
    );
    if (distance < 0.12) towerFloorMystery.hidden = false;
    if (distance < 0.055 && !towerFloorMysteryCollecting) {
      claimTowerMysteryRelic(progress.currentFloor);
    }
  }

  if (progress.floorCleared && !towerFloorBarrierOpening && towerFloorPosition.y < 0.105 &&
      Math.abs(towerFloorPosition.x - 0.5) < 0.11) {
    climbTowerFloor().catch(showTowerFloorLoadError);
  } else if (!progress.floorCleared && !towerFloorBattleStarting &&
      towerFloorOpponentTeam.some((_, index) =>
      Math.hypot(towerFloorPosition.x - (towerFloorOpponentTeam.length === 1 ? 0.5 : index === 0 ? 0.39 : 0.61),
        towerFloorPosition.y - 0.29) < 0.13
      )) {
    towerFloorBattleStarting = true;
    towerFloorHeldKeys.clear();
    towerFloorMoveTarget = null;
    startTowerExpeditionMatch().catch(error => {
      towerFloorBattleStarting = false;
      showTowerFloorLoadError(error);
    });
  }
  towerFloorFrame = requestAnimationFrame(updateTowerFloorExploration);
}

function claimTowerMysteryRelic(floor) {
  towerFloorMysteryCollecting = true;
  const amount = TOWER_MYSTERY_REWARDS[Math.floor(Math.random() * TOWER_MYSTERY_REWARDS.length)];
  saveTowerProgress(progress => {
    if (!progress.claimedMysteryFloors.includes(floor)) {
      progress.claimedMysteryFloors.push(floor);
    }
  }, {
    key: `mystery-relic-floor-${floor}`,
    amount,
    reason: `Torre de los Condenados · relicario espectral de la planta ${floor}`
  }).then(() => {
    towerFloorMystery.hidden = true;
    towerFloorStatus.textContent = `¡SORPRESA! Has encontrado un relicario espectral: +${amount} monedas.`;
    playSound("gachaRare");
  }).catch(error => {
    console.error("No se pudo guardar la recompensa del relicario espectral.", error);
    towerFloorStatus.textContent = `No se pudo guardar el relicario: ${error.message}`;
  });
}

async function climbTowerFloor() {
  if (towerFloorBattleStarting) return;
  const currentFloor = getTowerProgress().currentFloor;
  if (!getTowerProgress().floorCleared) return;
  if (currentFloor >= TOWER_FLOOR_COUNT) return;
  towerFloorBattleStarting = true;
  towerFloorHeldKeys.clear();
  towerFloorMoveTarget = null;
  towerFloorStage.classList.add("is-transitioning");
  try {
    await new Promise(resolve => window.setTimeout(resolve, 700));
    await saveTowerProgress(progress => {
      if (progress.currentFloor !== currentFloor || !progress.floorCleared) {
        throw new Error("El estado de la planta cambió antes de poder subir.");
      }
      progress.currentFloor = currentFloor + 1;
      progress.floorCleared = false;
    });
    towerFloorNumber = null;
    towerFloorOpponentTeam = [];
    towerFloorPosition = { x: 0.5, y: 0.9 };
    towerFloorFacing = 0;
    await new Promise(resolve => window.setTimeout(resolve, 450));
    const nextFloor = currentFloor + 1;
    const guardian = getTowerGuardian(nextFloor);
    await startTowerFloorExploration(currentFloor + 1,
      guardian
        ? `Has subido a la planta ${nextFloor}. ${guardian.name} te espera en lo alto.`
        : `Has subido a la planta ${nextFloor}. Dos nuevos Pokémon espectrales te esperan.`);
  } catch (error) {
    towerFloorStage.classList.remove("is-transitioning");
    towerFloorBattleStarting = false;
    throw error;
  }
}

function openTowerFloorTeamPicker() {
  const progress = getTowerProgress();
  if (towerFloorBattleStarting ||
      (!progress.floorCleared && progress.currentFloor !== TOWER_FLOOR_COUNT)) return;
  towerTeamSelectionMode = true;
  towerDraftTeam = [...progress.team];
  towerFloorHeldKeys.clear();
  towerFloorMoveTarget = null;
  cancelAnimationFrame(towerFloorFrame);
  towerFloorFrame = 0;
  towerFloorExploration.hidden = true;
  towerScreen.classList.remove("is-floor-exploring");
  towerScreen.hidden = false;
  renderTowerTeamPanel();
}

function exitTowerFloorExploration() {
  if (towerFloorBattleStarting) return;
  cancelAnimationFrame(towerFloorFrame);
  towerFloorFrame = 0;
  towerFloorHeldKeys.clear();
  towerFloorMoveTarget = null;
  towerFloorExploration.hidden = true;
  towerScreen.classList.remove("is-floor-exploring");
  towerScreen.hidden = true;
  setupScreen.classList.remove("hidden");
  progressionUi?.open("chests");
}

function handleTowerFloorKeyDown(event) {
  if (!towerScreen.classList.contains("is-floor-exploring")) return false;
  if (event.code === "Escape") {
    event.preventDefault();
    exitTowerFloorExploration();
    return true;
  }
  const movementKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"];
  if (!movementKeys.includes(event.code)) return false;
  event.preventDefault();
  towerFloorHeldKeys.add(event.code);
  return true;
}

function handleTowerFloorPointer(event) {
  if (towerFloorBattleStarting || event.button !== 0) return;
  const bounds = towerFloorStage.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  towerFloorMoveTarget = {
    x: Math.max(0.07, Math.min(0.93, (event.clientX - bounds.left) / bounds.width)),
    y: Math.max(0.04, Math.min(0.96, (event.clientY - bounds.top) / bounds.height))
  };
  towerFloorStage.focus({ preventScroll: true });
}

async function handleTowerMatchEnd(result) {
  const encounter = activeTowerEncounter;
  if (!encounter) return;
  activeTowerEncounter = null;
  clearTimeout(towerOpponentEntranceTimer);
  towerOpponentEntranceTimer = 0;
  towerOpponentEntrance.hidden = true;
  towerOpponentEntrance.classList.remove("is-visible");
  towerFloorBattleStarting = false;
  towerCombatHud.hidden = true;
  combatScreen.classList.add("hidden");
  towerScreen.classList.remove("chest-room-event", "is-floor-exploring");
  towerFloorExploration.hidden = true;
  towerScreen.hidden = true;
  combat.setPaused(true);
  if (!result.win) {
    if (encounter.chestRoomEncounter) {
      towerInvasionNotice = "Los espectros te han vencido, pero tu equipo sigue preparado. Vuelve a intentarlo.";
      setupScreen.classList.remove("hidden");
      progressionUi?.open("chests");
      return;
    }
    towerFloorPosition = { x: 0.5, y: 0.9 };
    await startTowerFloorExploration(
      encounter.floor,
      `Tu equipo ha sido derrotado en la planta ${encounter.floor}. Las escaleras siguen bloqueadas; puedes volver a intentarlo.`
    );
    return;
  }
  const floor = encounter.invasion ? 0 : encounter.floor;
  const rewardAmount = encounter.invasion ? 100 : getTowerFloorReward(floor);
  const reward = {
    key: encounter.invasion ? "gengar-reward" : `floor-${floor}-reward`,
    amount: rewardAmount,
    reason: encounter.invasion
      ? "Torre de los Condenados · Guardián de la compuerta"
      : `Torre de los Condenados · planta ${floor}`
  };
  pendingTowerVictory = { encounter, reward };
  let towerVictorySaved = false;
  try {
    const progress = await saveTowerProgress(next => {
      if (encounter.invasion) {
        next.gengarDefeated = true;
        next.unlocked = false;
        next.investigated = false;
        next.currentFloor = 1;
        next.floorCleared = false;
        next.previousFloorPokemon = [];
        next.nextObjective = "Sube las veinte plantas de la Torre y descubre quién controla la energía espectral.";
      } else {
        next.unlocked = true;
        next.investigated = true;
        next.floorCleared = true;
        next.previousFloorPokemon = encounter.opponentTeam.map(member => member.species).slice(0, 3);
        next.highestFloor = Math.max(next.highestFloor, floor);
        if ([5, 10, 15].includes(floor) && !next.defeatedGuardians.includes(floor)) {
          next.defeatedGuardians.push(floor);
        }
        if (floor === TOWER_FLOOR_COUNT) {
          next.completed = true;
          next.nextObjective = "Investiga la próxima señal de Vharzeth, el Rey del Vacío.";
        }
      }
    }, reward);
    pendingTowerVictory = null;
    towerVictorySaved = true;
    towerScreen.hidden = false;
    if (encounter.invasion) {
      setupScreen.classList.remove("hidden");
      progressionUi?.open("chests");
      progressionUi?.helper.setContext(null);
      towerScreen.classList.add("chest-room-event");
      towerScreen.hidden = false;
      showTowerDialogue([
        {
          speaker: "GENGAR ESPECTRAL",
          title: "No sabes lo que has hecho",
          text: "¡No sabes lo que has hecho! Has derrotado a mis espectros, pero la puerta solo conduce a algo mucho peor.",
          pokemon: "gastly"
        },
        {
          speaker: "GENGAR ESPECTRAL",
          title: "Te has metido en un buen lío",
          text: "La has liado. Si tienes agallas, entra por esa puerta oscura y averigua qué te espera.",
          pokemon: "gastly"
        },
        {
          speaker: "LEMI, TU GUÍA",
          title: "La compuerta está abierta",
          text: "¡La compuerta grande y oscura del fondo se ha abierto! Muévete con WASD o las flechas, o haz clic para caminar hasta ella. Toca la pared invisible del arco para entrar a la Torre; allí, derrota a los guardianes y sube las escaleras para avanzar."
        }
      ], () => {
        towerScreen.hidden = true;
        towerScreen.classList.remove("chest-room-event");
        progressionUi?.render();
        progressionUi?.helper.setContext("tower-gate-open");
      });
      return;
    }
    if (floor === TOWER_FLOOR_COUNT) {
      const finalPokemon = encounter.opponentTeam.find(member => member.boss)?.species;
      const thirdRoundVictory = result.rounds?.player === 2 && result.rounds?.opponents === 1;
      const finalDialogue = thirdRoundVictory
        ? [
            { speaker: "CERULEDGE", title: "No puede estar pasando", text: "No... esto no puede estar pasando.", pokemon: finalPokemon },
            { speaker: "CERULEDGE", title: "Lo que acabas de hacer", text: "Maldito estúpido... no sabes lo que acabas de hacer.", pokemon: finalPokemon },
            { speaker: "CERULEDGE", title: "Las cinco restantes", text: "Has despertado a las otras cinco Obedientes.", pokemon: finalPokemon },
            { speaker: "CERULEDGE", title: "La más débil", text: "Yo solo soy la más débil. La llave que sellaba a las demás acaba de romperse.", pokemon: finalPokemon },
            { speaker: "CERULEDGE", title: "La llave del Rey", text: "Cuando encuentren la salida, Vharzeth, el Rey del Vacío, volverá a reclamar este mundo.", pokemon: finalPokemon },
            { speaker: "CERULEDGE", title: "Corre", text: "Corre... porque la Torre ya no es un reto. Es una advertencia.", pokemon: finalPokemon }
          ]
        : [
            { speaker: "CERULEDGE", title: "Una rival digna", text: "Tienes algo que los demás entrenadores no tienen. Un potencial extraordinario. Podrías llegar a dominar este mundo. Incluso superar a aquellos a quienes sirvo.", pokemon: finalPokemon },
            { speaker: "CERULEDGE", title: "Las Seis Obedientes", text: "Pero no confundas esta victoria con el final. Yo soy solamente una de las Seis Obedientes.", pokemon: finalPokemon },
            { speaker: "CERULEDGE", title: "El Rey del Vacío", text: "Y todas servimos al mismo rey... Su nombre es Vharzeth, el Rey del Vacío. Cuando descubra lo que has conseguido... vendrá a por ti.", pokemon: finalPokemon }
          ];
      showTowerDialogue(finalDialogue, () => renderTowerLanding(`Ceruledge desaparece entre llamas moradas. Recibes ${rewardAmount} monedas.`));
      return;
    }
    const notice = `Planta ${floor} superada · recibes ${rewardAmount} monedas.`;
    if ([5, 10, 15].includes(floor)) {
      showTowerDialogue([{
        speaker: "GUARDIÁN DE LA TORRE",
        title: "Un sello menos",
        text: `Has derrotado al guardián. El registro de la Torre se actualiza: ${progress.highestFloor} de 20 plantas superadas.`
      }], () => startTowerFloorExploration(floor, `${notice} La barrera se ha disipado; sube las escaleras superiores.`, true)
        .catch(showTowerFloorLoadError));
    } else {
      await startTowerFloorExploration(floor, `${notice} La barrera se ha disipado; sube las escaleras superiores.`, true);
    }
  } catch (error) {
    console.error("No se pudo guardar el progreso de la Torre.", error);
    if (towerVictorySaved) {
      showTowerFloorLoadError(error);
      return;
    }
    towerScreen.classList.toggle("chest-room-event", encounter.chestRoomEncounter);
    towerScreen.hidden = false;
    renderTowerResult(
      "No se pudo guardar la victoria",
      `El combate se ganó, pero el progreso no se ha confirmado. Reintenta el guardado antes de avanzar. ${error.message}`,
      "",
      "save-retry",
      "REINTENTAR GUARDADO",
      "ERROR DE GUARDADO"
    );
  }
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
      <div class="stat-item">PUÑO<b>${stats.attack} · ${BASIC_ATTACK_COOLDOWN.toFixed(2)} s</b></div>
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
  progressionUi?.helper.setContext(`practice-${zone}`);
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
  if (practiceTerminal.dataset.zone === "ranked" && !practiceWorldActive) {
    practiceTerminal.hidden = true;
    setupScreen.classList.remove("ranked-preparation-active");
    if (!pokemonPicker.hidden) setPokemonPickerOpen(false);
    progressionUi?.open("ranked");
    return;
  }
  practiceTerminal.hidden = true;
  if (!pokemonPicker.hidden) setPokemonPickerOpen(false);
  practicePendingZone = null;
  practiceInteractionPrompt.hidden = false;
  practiceWorldStatus.textContent = "Muévete con WASD o las flechas. Acércate a una sala y pulsa E.";
  progressionUi?.helper.setContext("practice");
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
  progressionUi?.helper.setContext("practice");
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
  if (practiceWorldActive) leavePracticeWorld();
  progressionUi?.close();
  setupScreen.classList.add("ranked-preparation-active");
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
  progressionUi?.helper.setContext("ranked-preparation");
  setPokemonPickerOpen(true);
}

const progressionStartup = ProgressionService.create({ towerTestMode, towerTestCeruledge: towerCeruledgeTestMode });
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
    onStartBoat: openBoatGuard,
    onOpenTower: () => openTowerPortal().catch(error => {
      console.error("No se pudo abrir la compuerta espectral.", error);
      progressionUi?.showAlert(`No se pudo iniciar la investigación: ${error.message}`, true);
    }),
    onOpenChestTowerEvent: () => openTowerPortal().catch(error => {
      console.error("No se pudo iniciar la invasión de la sala de cofres.", error);
      progressionUi?.showAlert(`No se pudo iniciar el evento de la Torre: ${error.message}`, true);
    }),
    onEnterTowerGate: enterTowerThroughChestGate,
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
  if (towerCeruledgeTestMode) {
    startTowerExpeditionMatch().catch(error => {
      console.error("No se pudo iniciar la prueba de Ceruledge.", error);
      progressionUi?.showAlert(`No se pudo iniciar la prueba de Ceruledge: ${error.message}`, true);
    });
  } else if (towerTestMode) progressionUi.open("chests");
  else accountClient.restoreSession().then(async result => {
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
  showTowerOpponentEntrance(state);
  if (state.islandSpectating && selectedAbilityIndex !== null) setSelectedAbility(null);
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
  $("#hud-arena").textContent = ARENAS[combat?.arenaKey || selection.arena].name.toUpperCase();
  $("#hud-mode").textContent = state.online
    ? "PVP AMISTOSO · ONLINE"
    : combat.mode === "ranked"
    ? `RANKED · ${getRankForElo(progression.profile.ranked.elo).name.toUpperCase()}`
    : combat.mode === "island"
    ? "INCURSIÓN · DIFICULTAD NORMAL"
    : combat.mode === "portGuard"
    ? "DESAFÍO DEL PUERTO · NORMAL"
    : `${MODES[combat.mode].name.toUpperCase()} · ${DIFFICULTIES[selection.difficulty].name.toUpperCase()}`;
  $("#hud-hp-text").textContent = `${Math.ceil(state.hp)} / ${state.maxHp}`;
  $("#hud-hp-bar").style.width = `${Math.max(0, state.hp / state.maxHp * 100)}%`;
  $("#hud-shield-bar").style.width = `${Math.max(0, state.shield / state.maxHp * 100)}%`;
  const bossHud = $("#hoopa-boss-hud");
  bossHud.hidden = !state.boss;
  towerCombatHud.hidden = !state.towerBoss;
  if (state.towerBoss) {
    const hpPercent = Math.min(100, Math.max(0, state.towerBoss.hp / state.towerBoss.maxHp * 100));
    $("#tower-boss-name").textContent = state.towerBoss.name;
    $("#tower-boss-phase").textContent = state.towerBoss.secondPhase
      ? "SEGUNDA FASE · FURIA ESPECTRAL"
      : "GUARDIÁN ESPECTRAL";
    $("#tower-boss-health").textContent = `${Math.ceil(state.towerBoss.hp)} / ${state.towerBoss.maxHp} PS`;
    $("#tower-boss-fill").style.width = `${hpPercent}%`;
    towerBossMeter.setAttribute("aria-valuenow", String(Math.round(hpPercent)));
    towerBossMeter.setAttribute("aria-valuetext", `${Math.ceil(state.towerBoss.hp)} de ${state.towerBoss.maxHp} puntos de salud`);
  }
  combatScreen.classList.toggle("boss-active", Boolean(state.boss));
  combatScreen.classList.toggle("special-cinematic", Boolean(state.specialCinematic));
  combatScreen.classList.toggle("boss-victory-cinematic", Boolean(state.bossVictoryCinematic));
  if (state.boss) {
    const hpPercent = Math.min(100, Math.max(0, state.boss.hp / state.boss.maxHp * 100));
    const bossTrack = $("#hoopa-boss-track");
    $("#hoopa-boss-name").textContent = state.boss.name;
    $("#hoopa-boss-phase").textContent = state.boss.enraged ? "FURIA DESATADA" : "SELLO INTACTO";
    $("#hoopa-boss-hp").textContent = `${Math.ceil(state.boss.hp)} / ${state.boss.maxHp} PS`;
    $("#hoopa-boss-fill").style.width = `${hpPercent}%`;
    bossTrack.setAttribute("aria-valuenow", String(Math.round(hpPercent)));
    bossTrack.setAttribute("aria-valuetext", `${Math.ceil(state.boss.hp)} de ${state.boss.maxHp} puntos de salud`);
    bossHud.classList.toggle("enraged", state.boss.enraged);
  }
  const isCeruledgeMatch = activeTowerEncounter?.floor === TOWER_FLOOR_COUNT &&
    Boolean(state.towerBoss);
  ceruledgeScoreboard.hidden = !isCeruledgeMatch;
  combatScreen.classList.toggle("ceruledge-duel", isCeruledgeMatch);
  if (isCeruledgeMatch) {
    const playerPortrait = $("#ceruledge-player-portrait");
    playerPortrait.dataset.pokemon = state.species;
    drawDexSprite(playerPortrait, state.species);
    $("#ceruledge-player-name").textContent = state.pokemon.name;
    $("#ceruledge-player-score").textContent = state.playerRoundWins;
    $("#ceruledge-boss-score").textContent = state.opponentRoundWins;
    $("#ceruledge-round-label").textContent = `RONDA ${state.round}/${state.roundsTotal}`;
    ceruledgeScoreboard.classList.toggle("is-round-over", Boolean(state.roundPhase));
    if (!ceruledgeBossPortraitTimer) startCeruledgeBossPortraitAnimation();
  } else {
    stopCeruledgeBossPortraitAnimation();
  }
  $("#hud-kills").textContent = state.kills;
  $("#hud-enemies").textContent = combat.mode === "training"
    ? `${state.damage} de daño`
    : state.teamMode
    ? `${state.opponentTeamRemaining} Pokémon rivales disponibles`
    : `${state.enemies} ${state.enemies === 1 ? "rival en pie" : "rivales en pie"}`;
  const teamStatusText = state.islandSpectating
    ? `ESPECTANDO · COMPAÑEROS ${state.islandCompanionsRemaining}/2 · RIVALES ${state.opponentTeamRemaining}`
    : state.islandWave
      ? `TU EQUIPO ${state.playerTeamRemaining}/3 · RIVALES ${state.opponentTeamRemaining}`
      : `TÚ ${state.playerTeamRemaining}/3 · RIVAL ${state.opponentTeamRemaining}/3`;
  teamStatus.hidden = !state.teamMode;
  teamStatus.textContent = state.teamMode ? teamStatusText : "";
  teamStatus.setAttribute("aria-label", state.teamMode
    ? `Quedan ${state.playerTeamRemaining} Pokémon en tu equipo y ${state.opponentTeamRemaining} en el rival`
    : "");
  const minutes = Math.floor(state.time / 60).toString().padStart(2, "0");
  const seconds = Math.floor(state.time % 60).toString().padStart(2, "0");
  $("#hud-timer").textContent = `${minutes}:${seconds}`;
  const roundReadout = $("#hud-round");
  roundReadout.hidden = !state.round || Boolean(state.roundPhase);
  if (state.round) {
    roundReadout.textContent = state.islandWave
      ? `OLEADA ${state.islandWave}/${state.roundsTotal}`
      : `RONDA ${state.round}/${state.roundsTotal} · ${state.playerRoundWins}–${state.opponentRoundWins}`;
  }
  updateTeamSwitchPopup(state);
  if (state.remoteChoicePending && teamStatus.dataset.remoteChoicePending !== "true") {
    showNotice("Esperando que tu amigo elija su siguiente Pokémon");
  }
  teamStatus.dataset.remoteChoicePending = String(Boolean(state.remoteChoicePending));
  if (state.roundPhase) {
    roundAnnouncement.classList.remove("hidden");
    roundAnnouncement.dataset.phase = state.roundPhase;
    roundScoreline.textContent = `${state.playerRoundWins}–${state.opponentRoundWins}`;
    if (state.roundPhase === "countdown") {
      roundTitle.textContent = "";
      const count = Math.ceil(state.roundPhaseTimer);
      roundValue.textContent = count >= 4 ? "3" : count === 3 ? "2" : count === 2 ? "1" : "GO!";
    } else if (state.roundPhase === "victory") {
      const playerWon = state.lastRoundWinner === "player";
      roundTitle.textContent = playerWon ? "TU POKÉMON HA GANADO" : "CERULEDGE HA GANADO";
      roundValue.textContent = playerWon ? "¡VICTORIA!" : "¡NO TE RELAJES!";
    } else if (state.roundPhase === "intermission") {
      roundTitle.textContent = state.lastRoundWinner === "player"
        ? "CERULEDGE: IMPRESIONANTE... PERO AÚN NO HAS GANADO."
        : "CERULEDGE: LA PRÓXIMA RONDA TE VA A DESTRUIR.";
      roundValue.textContent = "PREPARANDO SIGUIENTE RONDA";
    } else {
      roundTitle.textContent = "COMBATE FINALIZADO";
      roundValue.textContent = state.playerRoundWins > state.opponentRoundWins
        ? "¡HAS DERROTADO A CERULEDGE!"
        : "CERULEDGE SE IMPONE";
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
    slot.disabled = move.empty || cooldown > 0 || specialPending || Boolean(state.roundPhase) || state.islandSpectating;
    slot.classList.toggle("selected", selected);
    slot.classList.toggle("empty-slot", Boolean(move.empty));
    if (!move.special) slot.setAttribute("aria-pressed", String(selected));
    slot.querySelector(".cooldown-mask").style.setProperty("--cooldown", `${cooldown > 0 ? cooldown / duration * 100 : 0}%`);
    slot.querySelector("small").textContent = state.roundPhase
      ? "PREPARANDO"
      : state.islandSpectating
      ? "ESPECTANDO"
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
  onIslandBossAwaken: complete => showIslandBossAwakening(complete),
  onIslandBossEnrage: showIslandBossEnrage,
  onSpecial: (ability, complete) => ability.specialKind === "ultradash"
    ? playUltraDashIntro(complete)
    : (playSound("special"), complete()),
  onSound: playSound,
  onEnd: result => {
    if (activeTowerEncounter) {
      handleTowerMatchEnd(result).catch(error => {
        console.error("No se pudo finalizar el encuentro de la Torre.", error);
        towerScreen.hidden = false;
        renderTowerResult("Error al cerrar el combate", error.message, "", "start-floor", "VOLVER A LA EXPEDICIÓN", "ERROR");
      });
      return;
    }
    if (result.mode === "island") {
      if (result.islandWaveComplete && result.islandWave < 5) {
        showNotice(`Oleada ${result.islandWave} superada. Tu equipo recupera hasta un 30% de PS.`);
        clearTimeout(hoopaWaveAdvanceTimer);
        hoopaWaveAdvanceTimer = window.setTimeout(() => {
          if (activeMatchMode === "island") combat.advanceIslandWave();
        }, 1100);
        return;
      }
      if (result.islandWaveComplete && result.islandWave === 5) {
        if (hoopaBossTestMode) {
          showResults({ ...result, islandBossTest: true }).catch(error => {
            console.error("No se pudo mostrar el resultado de la prueba de Hoopa.", error);
          });
          return;
        }
        settleHoopaIsland(result).catch(error => {
          console.error("No se pudo finalizar la incursión de Hoopa.", error);
          showResults({ ...result, islandRewardError: error.message || "No se pudo guardar la recompensa." });
        });
        return;
      }
      showResults(hoopaBossTestMode ? { ...result, islandBossTest: true } : result).catch(error => {
        console.error("No se pudo mostrar el resultado de la Isla de Hoopa.", error);
        $("#overlay-title").textContent = "No se pudo finalizar la incursión";
        $("#overlay-copy").textContent = error.message || "Recarga la partida para continuar.";
        overlay.classList.remove("hidden");
      });
      return;
    }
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
  const maintenanceDialog = $("#online-maintenance-dialog");
  if (!maintenanceDialog.open) maintenanceDialog.showModal();
}

let boatGuardLines = [];
let boatGuardLineIndex = 0;

function renderBoatGuardLine() {
  const line = boatGuardLines[boatGuardLineIndex];
  const isLastLine = boatGuardLineIndex === boatGuardLines.length - 1;
  const portrait = $("#boat-guard-portrait");
  portrait.src = line.image;
  portrait.alt = line.alt;
  $("#boat-guard-copy").textContent = line.text;
  $("#boat-guard-step").textContent = `${boatGuardLineIndex + 1} / ${boatGuardLines.length}`;
  $("#boat-guard-next").textContent = isLastLine
    ? boatGuardLastActionLabel
    : "CONTINUAR";
  if (line.effect === "explosion") triggerExplosionCue();
}

function triggerExplosionCue() {
  playSound("explosion");
  if (progressionUi?.preferences?.disableScreenShake) return;
  for (const element of [$("#arena-app"), $("#boat-guard-dialog")]) {
    element.classList.remove("is-explosion-shaking");
    void element.offsetWidth;
    element.classList.add("is-explosion-shaking");
    window.setTimeout(() => element.classList.remove("is-explosion-shaking"), 680);
  }
}

function openBoatGuard() {
  if (!progression) return;
  const currentRank = getRankForElo(progression.profile.ranked.elo);
  const eliteRankIndex = RANKS.findIndex(rank => rank.id === "elite");
  if (eliteRankIndex < 0) throw new Error("No se encontró el rango Élite para comprobar el acceso al puerto.");
  const isElite = RANKS.indexOf(currentRank) >= eliteRankIndex;
  const challengeComplete = progression.profile.story.boatGuardDefeated;
  const hasAccess = isElite && challengeComplete;
  const canChallenge = isElite && !challengeComplete;
  const guardImage = file => `assets/ui/boat-guard-${file}.png?v=guard-order-2`;
  boatGuardOpensIsland = hasAccess;
  boatGuardStartsChallenge = canChallenge;
  boatGuardLastActionLabel = hasAccess
    ? "EMBARCAR"
    : canChallenge
      ? "ELEGIR POKÉMON"
      : "VOLVER AL PUERTO";

  boatGuardLines = hasAccess
    ? [{
        image: guardImage("serious"),
        alt: "La guardia del puerto hablando con seriedad",
        text: `¡Bien hecho, ${progression.profile.username || "entrenador"}! Has demostrado que sabes combatir. Tienes permiso para pasar; el barco te llevará a la Isla de Hoopa.`
      }]
    : canChallenge
      ? [
          {
            image: guardImage("thinking"),
            alt: "La guardia del puerto preparándose para el combate",
            text: "¡Bien! Hagamos un uno contra uno antes de que pases."
          },
          {
            image: guardImage("serious"),
            alt: "La guardia del puerto lista para el duelo",
            text: "Yo usaré a Squirtle. A ver qué usas tú."
          }
        ]
    : [
        {
          image: guardImage("stop"),
          alt: "La guardia del puerto levantando la mano para detenerte",
          text: "¡ALTO! ¡No puedes pasar! El acceso al barco está restringido."
        },
        {
          image: guardImage("thinking"),
          alt: "La guardia del puerto pensando",
          text: "Hmm... Espera un momento... ¿Tú eres el entrenador que quiere subir al barco?"
        },
        {
          image: guardImage("mocking"),
          alt: "La guardia del puerto burlándose",
          text: `¡JAJAJA! Oh, vaya... ¡Pero si eres un simple ${currentRank.name.toLowerCase()}! ¿De verdad crees que alguien como tú puede subir a este barco? ¡Qué gracioso!`
        },
        {
          image: guardImage("serious"),
          alt: "La guardia del puerto hablando con seriedad",
          text: "Vuelve cuando hayas alcanzado el rango ÉLITE. Entonces hablaremos. Hasta ese momento, este barco seguirá fuera de tu alcance."
        }
      ];

  boatGuardLineIndex = 0;
  renderBoatGuardLine();
  const dialog = $("#boat-guard-dialog");
  if (!dialog.open) dialog.showModal();
}

function renderBoatGuardPokemonSelection() {
  const roster = $("#boat-guard-pokemon-roster");
  const availableKeys = POKEMON_KEYS.filter(key => progression.profile.collection.unlocked[key]);
  roster.replaceChildren();

  for (const key of availableKeys) {
    const pokemon = POKEMON[key];
    const button = document.createElement("button");
    button.type = "button";
    button.className = `boat-guard-pokemon-choice${key === boatGuardPokemonChoice ? " is-selected" : ""}`;
    button.setAttribute("aria-pressed", String(key === boatGuardPokemonChoice));

    const sprite = document.createElement("canvas");
    sprite.width = 64;
    sprite.height = 64;
    sprite.dataset.pokemon = key;
    sprite.setAttribute("aria-hidden", "true");

    const name = document.createElement("strong");
    name.textContent = pokemon.name;
    const type = document.createElement("small");
    type.textContent = (pokemon.types || [pokemon.type]).join(" / ");
    button.append(sprite, name, type);
    button.addEventListener("click", () => {
      boatGuardPokemonChoice = key;
      renderBoatGuardPokemonSelection();
    });
    roster.append(button);
  }

  $("#boat-guard-pokemon-start").disabled = !boatGuardPokemonChoice;
  $("#boat-guard-pokemon-status").textContent = boatGuardPokemonChoice
    ? `${POKEMON[boatGuardPokemonChoice].name} está listo para el duelo.`
    : "Elige un Pokémon para aceptar el reto.";
  drawDexSprite($("#boat-guard-rival-sprite"), "squirtle");
  roster.querySelectorAll("canvas[data-pokemon]").forEach(sprite => drawDexSprite(sprite, sprite.dataset.pokemon));
}

function openBoatGuardPokemonSelection() {
  boatGuardPokemonChoice = null;
  renderBoatGuardPokemonSelection();
  $("#boat-guard-pokemon-dialog").showModal();
}

function openBoatGuardLossDialogue() {
  boatGuardLines = [{
    image: "assets/ui/boat-guard-serious.png?v=guard-order-2",
    alt: "La guardia del puerto hablando con seriedad",
    text: "¡Vuelve otro día! Cuando quieras intentarlo de nuevo, aquí estaré."
  }];
  boatGuardLineIndex = 0;
  boatGuardLastActionLabel = "VOLVER A INTENTAR";
  boatGuardOpensIsland = false;
  boatGuardStartsChallenge = true;
  renderBoatGuardLine();
  const dialog = $("#boat-guard-dialog");
  if (!dialog.open) dialog.showModal();
}

function openBoatGuardVictoryDialogue() {
  boatGuardLines = [
    {
      image: "assets/ui/boat-guard-thinking.png?v=guard-order-2",
      alt: "La guardia del puerto sorprendida por la victoria",
      text: "¡Vaya, me has ganado!"
    },
    {
      image: "assets/ui/boat-guard-serious.png?v=guard-order-2",
      alt: "La guardia del puerto advirtiéndote con seriedad",
      text: "No sé qué hay en la Isla de Hoopa... Ve con mucho cuidado, ¿vale?"
    }
  ];
  boatGuardLineIndex = 0;
  boatGuardLastActionLabel = "EMBARCAR";
  boatGuardOpensIsland = true;
  boatGuardStartsChallenge = false;
  renderBoatGuardLine();
  const dialog = $("#boat-guard-dialog");
  if (!dialog.open) dialog.showModal();
}

function renderHoopaIslandSetup() {
  const state = progression.getHoopaIslandStatus();
  const bossDefeats = Math.min(3, state.bossDefeats);
  $("#hoopa-island-setup-page .hoopa-island-kicker").textContent = hoopaBossTestMode
    ? hoopaBossFinalTestMode ? "PRUEBA LOCAL · JEFE FINAL" : "PRUEBA LOCAL · JEFE"
    : bossDefeats >= 3
      ? "RETO EXTRA · MODO DESATADO TOTAL"
      : `DESAFÍO DE HOOPA · ${bossDefeats + 1}/3`;
  $("#hoopa-island-attempts").textContent = hoopaBossTestMode
    ? "PRUEBA LOCAL · SIN CONSUMIR INTENTO"
    : state.unlimitedAttempts
      ? "INTENTOS DE HOY · ILIMITADOS"
      : `INTENTOS DE HOY · ${state.attemptsRemaining}/3`;
  $("#hoopa-island-entry-count").textContent = `INCURSIONES ANTERIORES · ${state.totalEntries}`;
  const selected = $("#hoopa-island-team");
  selected.replaceChildren();
  const roleLabels = ["TU POKÉMON · LO CONTROLAS", "COMPAÑERO 1 · IA", "COMPAÑERO 2 · IA"];
  const emptyLabels = ["Elige el Pokémon que controlarás", "Elige tu primer compañero", "Elige tu segundo compañero"];
  for (let index = 0; index < 3; index += 1) {
    const slot = document.createElement("span");
    slot.className = "hoopa-team-slot";
    const role = document.createElement("small");
    role.textContent = roleLabels[index];
    const name = document.createElement("strong");
    name.textContent = hoopaIslandTeam[index]
      ? POKEMON[hoopaIslandTeam[index]].name
      : emptyLabels[index];
    slot.append(role, name);
    selected.append(slot);
  }

  const roster = $("#hoopa-island-roster");
  roster.replaceChildren();
  const available = POKEMON_KEYS.filter(key => progression.profile.collection.unlocked[key]);
  for (const key of available) {
    const pokemon = POKEMON[key];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hoopa-pokemon-choice";
    button.setAttribute("aria-pressed", String(hoopaIslandTeam.includes(key)));
    button.textContent = `${pokemon.name} · ${(pokemon.types || [pokemon.type]).join("/")}`;
    button.addEventListener("click", () => {
      if (hoopaIslandTeam.includes(key)) {
        hoopaIslandTeam = hoopaIslandTeam.filter(member => member !== key);
      } else if (hoopaIslandTeam.length < 3) {
        hoopaIslandTeam = [...hoopaIslandTeam, key];
      }
      renderHoopaIslandSetup();
    });
    roster.append(button);
  }

  const challengeDescription = hoopaBossFinalTestMode
    ? `Prueba final: Hoopa empieza desatado e invoca un Pokémon aleatorio cada ${ISLAND_BOSS_SUMMON_INTERVAL} segundos.`
    : bossDefeats === 0
    ? "Desafío 1/3: Hoopa se desatará al llegar a la mitad de sus PS."
    : bossDefeats === 1
      ? "Desafío 2/3: Hoopa vuelve con más PS y más fuerza."
      : bossDefeats === 2
      ? `Desafío final 3/3: Hoopa empieza desatado e invoca un Pokémon aleatorio cada ${ISLAND_BOSS_SUMMON_INTERVAL} segundos.`
      : `Ya venciste las tres fases; puedes repetir el modo desatado total, con invocaciones cada ${ISLAND_BOSS_SUMMON_INTERVAL} segundos.`;
  $("#hoopa-island-status").textContent = hoopaIslandTeam.length < 3
    ? `Elige primero al Pokémon que controlarás y después a tus dos compañeros. ${challengeDescription}`
    : hoopaBossTestMode
      ? "Prueba local: entrarás directamente contra Hoopa. No se guardarán intentos ni recompensas."
      : !state.unlimitedAttempts && !state.attemptsRemaining
        ? "Has agotado tus intentos de hoy. Vuelve mañana."
        : `Controlarás a ${POKEMON[hoopaIslandTeam[0]].name}. Tus compañeros lucharán por su cuenta; si caes, solo podrás observarlos. ${challengeDescription}`;
  $("#hoopa-island-launch").disabled = hoopaIslandTeam.length !== 3 ||
    (!hoopaBossTestMode && !state.unlimitedAttempts && state.attemptsRemaining === 0);
}

function openHoopaIslandIntro() {
  hoopaIslandTeam = [];
  if (hoopaBossTestMode) {
    $("#hoopa-island-intro-page .hoopa-island-warning").textContent =
      "Prueba local: irás directamente contra Hoopa, sin consumir intentos ni recibir recompensas.";
  }
  $("#hoopa-island-intro-page").hidden = false;
  $("#hoopa-island-setup-page").hidden = true;
  const dialog = $("#hoopa-island-dialog");
  if (!dialog.open) dialog.showModal();
}

function openHoopaIslandSetup() {
  $("#hoopa-island-intro-page").hidden = true;
  $("#hoopa-island-setup-page").hidden = false;
  renderHoopaIslandSetup();
}

function openHoopaIslandReturnDialogue(reward = null) {
  const bossDefeats = progression.profile.hoopaIsland.bossDefeats;
  boatGuardLines = bossDefeats === 1
    ? [
        {
          image: "assets/ui/boat-guard-serious.png?v=guard-order-2",
          alt: "La guardia del puerto felicitándote",
          text: `¡Enhorabuena, ${progression.profile.username || "entrenador"}! Has derrotado a Hoopa.`
        },
        {
          image: "assets/ui/boat-guard-thinking.png?v=guard-order-2",
          alt: "La guardia del puerto preocupada por lo que viene",
          text: "Pero esto solo es el principio: Hoopa se está haciendo más poderoso. Tendrás que derrotarlo dos veces más."
        }
      ]
    : bossDefeats === 2
      ? [
          {
            image: "assets/ui/boat-guard-serious.png?v=guard-order-2",
            alt: "La guardia del puerto felicitándote",
            text: "¡Lo has vencido por segunda vez! Solo queda un último combate."
          },
          {
            image: "assets/ui/boat-guard-thinking.png?v=guard-order-2",
            alt: "La guardia del puerto explicando el peligro",
            text: `En la última batalla alcanzará el modo desatado total e invocará un Pokémon al azar cada ${ISLAND_BOSS_SUMMON_INTERVAL} segundos para que ataque al equipo.`
          }
        ]
      : bossDefeats >= 3 && (reward?.finalVictory || !progression.profile.tower.investigated)
        ? [
            {
              image: "assets/ui/boat-guard-serious.png?v=guard-order-2",
              alt: "La guardia del puerto felicitándote por salvar la isla",
              text: `¡Enhorabuena! El puerto y la isla están a salvo gracias a ti. Tu recompensa: ${(reward?.amount ?? 5000).toLocaleString("es-ES")} monedas y +${(reward?.eloAmount ?? 0).toLocaleString("es-ES")} ELO.`
            },
            {
              image: "assets/ui/boat-guard-thinking.png?v=guard-order-2",
              alt: "La guardia costera oye un ruido desde la sala de cofres",
              text: "¡Oh! ¿Qué es ese ruido? ¡Proviene de la sala de cofres! Deberías ir a investigar.",
              effect: "explosion",
              notifyAfterContinue: true
            }
          ]
        : [{
          image: "assets/ui/boat-guard-serious.png?v=guard-order-2",
          alt: "La guardia del puerto felicitándote",
          text: "¡Lo has conseguido! Has derrotado tres veces a Hoopa, incluso en su modo desatado total. El puerto está a salvo gracias a ti."
        }];
  boatGuardLineIndex = 0;
  boatGuardLastActionLabel = "VOLVER AL PUERTO";
  boatGuardOpensIsland = false;
  renderBoatGuardLine();
  const dialog = $("#boat-guard-dialog");
  if (!dialog.open) dialog.showModal();
}

async function settleHoopaIsland(result) {
  if (!activeHoopaRun) {
    result.islandRewardError = "No se encontró la incursión activa para guardar la recompensa.";
    await showResults(result);
    return;
  }
  try {
    const reward = await progression.completeHoopaIslandRun(activeHoopaRun.runId);
    failedHoopaReward = null;
    activeHoopaRun = null;
    hoopaIslandReturnDialoguePending = reward;
    progressionUi.render();
    await showResults({
      ...result,
      islandReward: reward.amount ?? 1000,
      ...(reward.finalVictory ? { islandFinalVictory: true, islandEloReward: reward.eloAmount ?? 0 } : {})
    });
  } catch (error) {
    console.error("No se pudo guardar la recompensa de la Isla de Hoopa.", error);
    failedHoopaReward = { runId: activeHoopaRun.runId, result };
    result.islandRewardError = error.message || "Error al guardar la recompensa.";
    await showResults(result);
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

async function beginMatch(modeOverride = null, towerEncounter = null) {
  clearTimeout(islandBossAnnouncementTimer);
  islandBossAnnouncement.classList.remove("active");
  islandBossAnnouncement.hidden = true;
  islandBossAnnouncement.classList.add("hidden");
  await progressionStartup;
  if (failedResultSave || failedHoopaReward) {
    progressionUi.showAlert("Guarda el resultado pendiente antes de iniciar otra partida.", true);
    return;
  }
  if (!progression.profile.username) {
    progressionUi.openWelcome();
    return;
  }
  const matchMode = modeOverride || pendingMatchMode || selection.mode;
  const matchTeam = towerEncounter
    ? getTowerProgress().team
    : matchMode === "online"
      ? onlineTeam
      : matchMode === "island" ? hoopaIslandTeam : selection.team;
  if (!isTeamMode(matchMode) && !progression.profile.collection.unlocked[selection.pokemon]) {
    throw new Error("Selecciona un Pokémon desbloqueado antes de empezar.");
  }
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
    ...(towerEncounter ? {
      arena: towerEncounter.invasion ? "cave" : "tower",
      difficulty: towerEncounter.invasion || towerEncounter.floor < 8 ? "normal" : "hard",
      towerEncounter: true,
      towerFloor: towerEncounter.floor,
      roundMatch: towerEncounter.floor === TOWER_FLOOR_COUNT,
      chestRoomEncounter: towerEncounter.chestRoomEncounter === true
    } : {}),
    ...(matchMode === "online" ? { arena: onlineArena } : {}),
    ...(matchMode === "island" ? { arena: "hoopaIsland", difficulty: "normal" } : {}),
    ...(matchMode === "island" && hoopaBossTestMode ? { islandBossTest: true } : {}),
    ...(matchMode === "portGuard" ? { arena: "beach", difficulty: "normal", opponentPokemon: "squirtle" } : {}),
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
      } : towerEncounter ? { opponentTeam: towerEncounter.opponentTeam } : {})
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
    ...opponentKeys,
    ...(matchMode === "island" ? ["hoopa", "hoopa_unbound"] : []),
    ...(matchMode === "portGuard" ? ["squirtle"] : [])
  ])];
  await Promise.all(spriteKeys.map(loadPokemonAssets));
  let hoopaRun = null;
  if (matchMode === "island") {
    if (hoopaBossTestMode) {
      activeHoopaRun = null;
      matchConfig.islandPowerMultiplier = hoopaBossFinalTestMode ? 1.7 : 1;
      matchConfig.islandBossFinalForm = hoopaBossFinalTestMode;
    } else {
      hoopaRun = await progression.startHoopaIslandRun();
      const completedBossDefeats = Math.min(3, hoopaRun.bossDefeats);
      matchConfig.islandPowerMultiplier = [1, 1.25, 1.7][Math.min(2, completedBossDefeats)];
      matchConfig.islandBossFinalForm = completedBossDefeats >= 2;
      activeHoopaRun = hoopaRun;
    }
    clearTimeout(hoopaWaveAdvanceTimer);
    hoopaWaveAdvanceTimer = 0;
  }
  activeMatchId = matchConfig.matchId;
  hideTowerOpponentEntrance();
  towerOpponentEntranceMatchId = null;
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
  towerScreen.classList.remove("chest-room-event");
  towerScreen.hidden = true;
  combatScreen.classList.remove("hidden");
  renderer.resize();
  combat.start(matchConfig);
  if ($("#hoopa-island-dialog").open) $("#hoopa-island-dialog").close();
  playSound("start");
  overlay.classList.add("hidden");
  overlay.classList.remove("victory");
  $("#resume-button").classList.remove("hidden");
  $("#result-stats").innerHTML = "";
  lastFrame = performance.now();
  onlineSnapshotTimer = 0;
  lastOnlinePointerSent = 0;
  $("#retry-button").hidden = matchMode === "online" || matchMode === "island";
  if (towerCeruledgeTestMode && towerEncounter?.floor === TOWER_FLOOR_COUNT) {
    togglePause(true);
  }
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

function showIslandBossAnnouncement(phase, eyebrow, title, duration, onComplete = () => {}) {
  clearTimeout(islandBossAnnouncementTimer);
  const eyebrowElement = islandBossAnnouncement.querySelector("span");
  const titleElement = islandBossAnnouncement.querySelector("strong");
  eyebrowElement.textContent = eyebrow;
  titleElement.textContent = title;
  islandBossAnnouncement.dataset.phase = phase;
  islandBossAnnouncement.classList.remove("active");
  islandBossAnnouncement.hidden = true;
  islandBossAnnouncement.classList.add("hidden");
  void islandBossAnnouncement.offsetWidth;
  islandBossAnnouncement.hidden = false;
  islandBossAnnouncement.classList.remove("hidden");
  islandBossAnnouncement.classList.add("active");
  islandBossAnnouncementTimer = window.setTimeout(() => {
    islandBossAnnouncement.classList.remove("active");
    islandBossAnnouncement.hidden = true;
    islandBossAnnouncement.classList.add("hidden");
    delete islandBossAnnouncement.dataset.phase;
    eyebrowElement.textContent = "UNA ENERGÍA ANTIGUA SE LIBERA";
    titleElement.textContent = "HOOPA HA DESPERTADO";
    islandBossAnnouncementTimer = 0;
    onComplete();
  }, duration);
}

function showIslandBossAwakening(onComplete = () => {}) {
  const companionsDefeated = Boolean(combat?.islandCompanionsEliminatedByBoss);
  showIslandBossAnnouncement(
    "awakening",
    companionsDefeated ? "TUS COMPAÑEROS HAN CAÍDO" : "UNA ENERGÍA ANTIGUA SE LIBERA",
    "HOOPA HA DESPERTADO",
    3200,
    onComplete
  );
}

function showIslandBossEnrage() {
  showIslandBossAnnouncement(
    "enraged",
    "EL SELLO SE HA ROTO",
    "HOOPA DESATADO",
    4767
  );
}

function togglePause(force) {
  if (!combat || combat.finished || combat.islandBossAwakening ||
      combat.islandBossSpecialCinematic || combat.islandBossVictoryCinematic) return;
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
  const isIsland = result.mode === "island";
  const isIslandBossTest = isIsland && result.islandBossTest;
  const isIslandFinalVictory = isIsland && result.win && !isIslandBossTest &&
    (result.islandFinalVictory ||
      progression.profile.hoopaIsland.bossDefeats >= 3 && !progression.profile.tower.investigated);
  const isPortGuard = result.mode === "portGuard";
  portGuardLossDialoguePending = isPortGuard && !result.win;
  portGuardVictoryDialoguePending = false;
  let portGuardProgressError = "";
  let rankedRecord = null;
  let unrankedRecord = null;
  $("#retry-button").disabled = true;
  $("#retry-button").hidden = result.mode === "online" || isIsland || isPortGuard;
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
  } else if (isPortGuard && result.win) {
    try {
      await progression.completeBoatGuardChallenge();
      failedResultSave = null;
      resultSaveErrorMessage = "";
      portGuardVictoryDialoguePending = true;
      progressionUi.render();
    } catch (error) {
      console.error("No se pudo guardar el permiso de acceso al barco.", error);
      failedResultSave = { result, mode: "portGuard" };
      resultSaveErrorMessage = error.message || "Error al guardar el progreso de la historia.";
      portGuardProgressError = resultSaveErrorMessage;
      $("#retry-save-button").hidden = false;
    }
  } else {
    failedResultSave = null;
  }
  if (isIsland && result.islandRewardError) $("#retry-save-button").hidden = !failedHoopaReward;
  if (rankedRecord?.promotions?.length) {
    await showRankPromotion(rankedRecord);
    await showRankPromotionThanks(rankedRecord);
  }
  overlay.classList.remove("hidden");
  overlay.classList.toggle("victory", result.win);
  playSound(tied ? "ui" : result.win ? "victory" : "defeat");
  $("#overlay-eyebrow").textContent = isIsland
    ? "INCURSIÓN · ISLA DE HOOPA"
    : isPortGuard ? "PRUEBA DE ACCESO · PUERTO"
    : isRanked ? "RESULTADO RANKED" : tied ? "EMPATE" : result.win ? "VICTORIA" : "COMBATE FINALIZADO";
  $("#overlay-title").textContent = isIsland
    ? isIslandBossTest
      ? result.win ? "¡HOOPA HA SIDO DERROTADO!" : "FIN DE LA PRUEBA"
      : result.islandRewardError
      ? "Hoopa ha caído, pero falta guardar la recompensa"
      : result.win ? "¡HOOPA HA SIDO DERROTADO!" : "FIN DE LA INCURSIÓN"
    : isPortGuard
    ? portGuardProgressError
      ? "¡Has ganado, pero falta guardar el permiso!"
      : result.win ? "¡TE HAS GANADO EL PASO!" : "¡LA GUARDIA TE HA VENCIDO!"
    : isRanked
    ? tied ? "¡EMPATE RANKED!" : result.win ? "¡VICTORIA RANKED!" : "DERROTA RANKED"
    : tied ? "¡EMPATE!" : result.win ? "¡VICTORIA!" : result.reason;
  const summary = result.win ? "Buen control de espacio. ¿Una más?" : "Elige otro enfoque y vuelve a entrar.";
  const roundSummary = result.rounds
    ? ` Marcador por rondas: ${result.rounds.player}–${result.rounds.opponents}.`
    : "";
  const saveFailed = Boolean((isRanked && !rankedRecord) || (isUnranked && !unrankedRecord) ||
    portGuardProgressError ||
    (isIsland && result.islandRewardError));
  const portGuardSummary = portGuardProgressError
    ? `Has vencido a Squirtle, pero no se pudo guardar el permiso para embarcar. Reintenta el guardado. ${portGuardProgressError}`
    : result.win
      ? "¡Has vencido a Squirtle! Vuelve al puerto: la guardia quiere hablar contigo antes de embarcar."
        : "Esta vez no ha podido ser. Vuelve al puerto para hablar con la guardia; podrás intentarlo de nuevo cuando estés listo.";
  $("#overlay-copy").textContent = isPortGuard
    ? portGuardSummary
    : isIsland
    ? isIslandBossTest
      ? result.win
        ? "Combate local de prueba completado. No se consumió ningún intento ni se guardaron recompensas."
        : "La prueba local terminó. No se consumió ningún intento ni se guardaron recompensas."
      : result.islandRewardError
      ? `La victoria se completó, pero no se pudo guardar el premio: ${result.islandRewardError}`
      : result.win
        ? isIslandFinalVictory
          ? `Has superado las cuatro hordas y derrotado a Hoopa por última vez. Recompensa: ${result.islandReward ?? 0} monedas y +${result.islandEloReward ?? 0} ELO.`
          : `Has superado las cuatro hordas y derrotado a Hoopa. Recompensa: ${result.islandReward ?? 0} monedas.`
        : "Tu equipo ha caído. Esta incursión cuenta como uno de los tres intentos diarios."
    : saveFailed
    ? `La partida terminó, pero no se pudo guardar su progreso. Reintenta antes de iniciar otra partida. ${resultSaveErrorMessage}`
    : `${summary}${roundSummary}`;
  $("#setup-button").textContent = isIslandFinalVictory
    ? "HABLAR CON LA GUARDIA"
    : isIsland || isPortGuard ? "VOLVER AL PUERTO" : "CAMBIAR SELECCIÓN";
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
  $("#result-stats").innerHTML = isPortGuard
    ? `<div class="result-stat"><b>${result.win && !portGuardProgressError ? "ACCESO CONCEDIDO" : result.win ? "GUARDANDO..." : "RETO PENDIENTE"}</b><small>UNO CONTRA UNO</small></div>`
    : isIsland
    ? `${result.win && !result.islandRewardError && !isIslandBossTest ? `<div class="result-stat"><b>+${result.islandReward ?? 0}</b><small>MONEDAS</small></div>${result.islandFinalVictory ? `<div class="result-stat"><b>+${result.islandEloReward ?? 0}</b><small>ELO</small></div>` : ""}` : ""}<div class="result-stat"><b>${result.kills}</b><small>ELIMINACIONES</small></div>
      <div class="result-stat"><b>${result.damage}</b><small>DAÑO CAUSADO</small></div>
      <div class="result-stat"><b>${Math.floor(result.time)} s</b><small>EN ARENA</small></div>`
    : result.mode === "online"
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

function showRankPromotionThanks(record) {
  const promotedRanks = record.promotions
    .map(rankId => RANKS.find(rank => rank.id === rankId))
    .filter(Boolean);
  const finalRank = promotedRanks[promotedRanks.length - 1] || getRankForElo(record.eloAfter);
  const message = promotedRanks.length > 1
    ? `¡Has subido varios rangos y ahora eres ${finalRank.name}! Lo estás haciendo genial; sigue así, cada combate te acerca más a la cima.`
    : `¡Has ascendido a ${finalRank.name}! Tu esfuerzo está dando frutos; sigue así, vas por muy buen camino.`;
  const dialog = $("#ranked-congratulations-dialog");
  $("#ranked-congratulations-message").textContent = message;
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));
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
  if (failedHoopaReward) {
    showNotice("Guarda la recompensa pendiente antes de salir de esta partida.");
    return;
  }
  if (activeTowerEncounter) {
    activeTowerEncounter = null;
    towerCombatHud.hidden = true;
    towerScreen.hidden = true;
  }
  clearTimeout(hoopaWaveAdvanceTimer);
  hoopaWaveAdvanceTimer = 0;
  if (activeMatchMode === "island") activeHoopaRun = null;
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
  setupScreen.classList.remove("ranked-preparation-active");
  practiceTerminal.hidden = true;
  setupScreen.classList.remove("hidden");
  onlineScreen.classList.toggle("hidden", !returnToOnline);
  if (returnToOnline) {
    progressionUi?.close();
    $(".setup-layout").classList.add("hidden");
    $("#progression-quicknav").hidden = true;
  } else if (practiceWorldActive) {
    progressionUi?.close();
    $(".setup-layout").classList.remove("hidden");
  } else {
    progressionUi?.open("home");
  }
  activeMatchMode = null;
  pendingMatchMode = null;
  activeRankedMatch = null;
  $("#retry-button").hidden = false;
  $("#setup-button").textContent = "Cambiar selección";
  onlineCopyCode.hidden = true;
  onlineCodeInput.value = "";
  renderOnlineTeamSelection();
  setOnlineStatus("Elige crear una sala o introduce el código de tu amigo.");
  progressionUi?.render();
  scheduleSelectionPreview();
}

$("#start-match").addEventListener("click", () => {
  if (!practiceTerminal.hidden) {
    if (practiceWorldActive) closePracticeTerminal();
    else {
      practiceTerminal.hidden = true;
      setupScreen.classList.remove("ranked-preparation-active");
      progressionUi?.helper.setContext(null);
    }
  }
  beginMatch().catch(reportOnlineError);
});
towerScreen.addEventListener("click", event => {
  if (!(event.target instanceof Element)) return;
  const removeButton = event.target.closest("[data-tower-remove]");
  if (removeButton && !removeButton.disabled) {
    towerDraftTeam = towerDraftTeam.filter(key => key !== removeButton.dataset.towerRemove);
    renderTowerTeamPanel();
    return;
  }
  const pokemonButton = event.target.closest("[data-tower-pokemon]");
  if (pokemonButton && !pokemonButton.disabled) {
    const key = pokemonButton.dataset.towerPokemon;
    towerDraftTeam = towerDraftTeam.includes(key)
      ? towerDraftTeam.filter(selected => selected !== key)
      : [...towerDraftTeam, key].slice(0, 3);
    renderTowerTeamPanel();
    return;
  }
  if (event.target.closest("#tower-team-start")) {
    saveTowerTeamAndBegin().catch(error => {
      console.error("No se pudo guardar el equipo de la Torre.", error);
      towerTeamMessage.textContent = `No se pudo guardar el equipo: ${error.message}`;
    });
    return;
  }
  if (event.target.closest("#tower-floor-team")) {
    openTowerFloorTeamPicker();
    return;
  }
  if (event.target.closest("#tower-dialogue-next")) {
    if (towerDialogueTypingActive) {
      finishTowerDialogueTyping();
      return;
    }
    towerDialogueIndex += 1;
    if (towerDialogueIndex < towerDialogueLines.length) {
      renderTowerDialogueLine();
      return;
    }
    const onComplete = towerDialogueOnComplete;
    towerDialogueLines = [];
    towerDialogueOnComplete = null;
    onComplete?.();
    return;
  }
  const actionButton = event.target.closest("[data-tower-action]");
  if (!actionButton) return;
  const action = actionButton.dataset.towerAction;
  if (action === "start-floor" || action === "start-invasion") {
    startTowerExpeditionMatch().catch(error => {
      console.error("No se pudo iniciar el encuentro de la Torre.", error);
      renderTowerLanding(`No se pudo iniciar el combate: ${error.message}`);
    });
  } else if (action === "replay") {
    saveTowerProgress(progress => {
      progress.unlocked = false;
      progress.investigated = false;
      progress.gengarDefeated = false;
      progress.currentFloor = 1;
      progress.floorCleared = false;
      progress.highestFloor = 0;
      progress.previousFloorPokemon = [];
      progress.defeatedGuardians = [];
      progress.completed = false;
      progress.team = [];
      progress.nextObjective = `Derrota a los ${TOWER_INVASION_COUNT} Pokémon espectrales que han invadido el salón de cofres.`;
    }).then(() => {
      towerFloorNumber = null;
      towerFloorOpponentTeam = [];
      towerScreen.hidden = true;
      towerScreen.classList.remove("chest-room-event");
      setupScreen.classList.remove("hidden");
      progressionUi?.open("chests");
    }).catch(error => {
      console.error("No se pudo reiniciar la expedición de la Torre.", error);
      renderTowerResult("No se pudo reiniciar", error.message, "", "replay", "REINTENTAR", "ERROR");
    });
  } else if (action === "save-retry" && pendingTowerVictory) {
    activeTowerEncounter = pendingTowerVictory.encounter;
    handleTowerMatchEnd({ win: true }).catch(error => {
      console.error("No se pudo reintentar el guardado de la Torre.", error);
      renderTowerResult("No se pudo guardar la victoria", error.message, "", "save-retry", "REINTENTAR GUARDADO", "ERROR DE GUARDADO");
    });
  }
});
$("#tower-floor-exit").addEventListener("click", exitTowerFloorExploration);
towerFloorStage.addEventListener("pointerdown", handleTowerFloorPointer);
$("#tower-back").addEventListener("click", () => {
  if (towerScreen.classList.contains("chest-room-event")) {
    towerScreen.hidden = true;
    towerScreen.classList.remove("chest-room-event");
    return;
  }
  towerDialogueLines = [];
  towerDialogueIndex = 0;
  towerDialogueOnComplete = null;
  stopTowerDialogueTyping();
  towerScreen.hidden = true;
  setupScreen.classList.remove("hidden");
  progressionUi?.open("home");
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
$("#online-maintenance-close").addEventListener("click", () => $("#online-maintenance-dialog").close());
$("#news-close").addEventListener("click", () => $("#news-dialog").close());
$("#news-close-footer").addEventListener("click", () => $("#news-dialog").close());
$("#boat-guard-next").addEventListener("click", () => {
  if (boatGuardLineIndex < boatGuardLines.length - 1) {
    boatGuardLineIndex += 1;
    renderBoatGuardLine();
    return;
  }
  const notifyAboutTower = boatGuardLines[boatGuardLineIndex]?.notifyAfterContinue;
  const startsChallenge = boatGuardStartsChallenge;
  $("#boat-guard-dialog").close();
  if (notifyAboutTower) {
    progressionUi?.helper.showNotification(
      "¡Entrenador, es urgente! Ha habido una explosión en la sala de cofres. Ve allí cuanto antes; algo ha atravesado la compuerta.",
      "thinking"
    );
  }
  if (startsChallenge) {
    openBoatGuardPokemonSelection();
    return;
  }
  if (boatGuardOpensIsland) {
    boatGuardOpensIsland = false;
    openHoopaIslandIntro();
  }
});
$("#boat-guard-pokemon-cancel").addEventListener("click", () => {
  $("#boat-guard-pokemon-dialog").close();
  $("#boat-guard-dialog").showModal();
});
$("#boat-guard-pokemon-start").addEventListener("click", () => {
  if (!boatGuardPokemonChoice || !progression.profile.collection.unlocked[boatGuardPokemonChoice]) {
    renderBoatGuardPokemonSelection();
    $("#boat-guard-pokemon-status").textContent = "Elige un Pokémon desbloqueado para continuar.";
    return;
  }
  selection.pokemon = boatGuardPokemonChoice;
  boatGuardStartsChallenge = false;
  $("#boat-guard-pokemon-dialog").close();
  beginMatch("portGuard").catch(error => {
    console.error("No se pudo iniciar el duelo de la guardia del puerto.", error);
    boatGuardStartsChallenge = true;
    $("#boat-guard-pokemon-status").textContent = error.message || "No se pudo iniciar el combate.";
    $("#boat-guard-pokemon-dialog").showModal();
  });
});
$("#hoopa-island-close").addEventListener("click", () => $("#hoopa-island-dialog").close());
$("#hoopa-island-intro-next").addEventListener("click", openHoopaIslandSetup);
$("#hoopa-island-back").addEventListener("click", () => {
  $("#hoopa-island-setup-page").hidden = true;
  $("#hoopa-island-intro-page").hidden = false;
});
$("#hoopa-island-launch").addEventListener("click", () => {
  beginMatch("island").catch(error => {
    console.error("No se pudo iniciar la incursión de Hoopa.", error);
    renderHoopaIslandSetup();
    $("#hoopa-island-status").textContent = error.message || "No se pudo iniciar la incursión.";
  });
});
document.addEventListener("click", event => {
  if (!(event.target instanceof Element) || !event.target.closest("[data-action='open-news']")) return;
  const newsDialog = $("#news-dialog");
  if (!newsDialog.open) newsDialog.showModal();
});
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
$("#retry-button").addEventListener("click", () => {
  if (activeTowerEncounter) {
    activeTowerEncounter = null;
    towerScreen.hidden = false;
    startTowerExpeditionMatch().catch(error => {
      console.error("No se pudo reintentar el combate de la Torre.", error);
      renderTowerLanding(`No se pudo reiniciar el combate: ${error.message}`);
    });
    return;
  }
  beginMatch(
    activeMatchMode === "ranked" ? "ranked"
      : activeMatchMode === "online" ? "online"
        : activeMatchMode === "portGuard" ? "portGuard"
          : selection.mode
  ).catch(reportOnlineError);
});
$("#setup-button").addEventListener("click", () => {
  const showPortGuardVictoryDialogue = portGuardVictoryDialoguePending;
  portGuardVictoryDialoguePending = false;
  const showPortGuardLossDialogue = portGuardLossDialoguePending;
  portGuardLossDialoguePending = false;
  const returnDialogueReward = hoopaIslandReturnDialoguePending;
  hoopaIslandReturnDialoguePending = null;
  const towerStoryPending = progression.profile.hoopaIsland.bossDefeats >= 3 &&
    !progression.profile.tower.investigated;
  returnToSetup();
  if (showPortGuardVictoryDialogue) openBoatGuardVictoryDialogue();
  else if (showPortGuardLossDialogue) openBoatGuardLossDialogue();
  else if (returnDialogueReward || towerStoryPending) openHoopaIslandReturnDialogue(returnDialogueReward);
});
$("#retry-save-button").addEventListener("click", async () => {
  $("#retry-save-button").disabled = true;
  try {
    if (failedHoopaReward) {
      const pending = failedHoopaReward;
      const reward = await progression.completeHoopaIslandRun(pending.runId);
      const { islandRewardError, ...result } = pending.result;
      failedHoopaReward = null;
      activeHoopaRun = null;
      hoopaIslandReturnDialoguePending = reward;
      progressionUi.render();
      await showResults({
        ...result,
        islandReward: reward.amount ?? 1000,
        ...(reward.finalVictory ? { islandFinalVictory: true, islandEloReward: reward.eloAmount ?? 0 } : {})
      });
    } else if (failedResultSave) {
      await showResults(failedResultSave.result);
    }
  } catch (error) {
    console.error("No se pudo reintentar el guardado de la recompensa de Hoopa.", error);
    if (failedHoopaReward) {
      const result = {
        ...failedHoopaReward.result,
        islandRewardError: error.message || "Error al guardar la recompensa."
      };
      failedHoopaReward = { ...failedHoopaReward, result };
      await showResults(result);
    } else {
      showNotice(error.message || "No se pudo guardar el resultado.");
    }
  } finally {
    $("#retry-save-button").disabled = false;
  }
});
$("#ranked-congratulations-thanks").addEventListener("click", () => {
  $("#ranked-congratulations-dialog").close();
});
$("#ranked-congratulations-dialog").addEventListener("cancel", event => event.preventDefault());

window.addEventListener("keydown", event => {
  if ($("#ranked-congratulations-dialog").open) return;
  if (handlePracticeWorldKeyDown(event)) return;
  if (!towerScreen.hidden) {
    handleTowerFloorKeyDown(event);
    return;
  }
  if (event.code === "Escape" && !pokemonPicker.classList.contains("hidden")) {
    setPokemonPickerOpen(false);
    pokemonPickerToggle.focus();
    return;
  }
  if (event.code === "Escape" && setupScreen.classList.contains("ranked-preparation-active")) {
    event.preventDefault();
    closePracticeTerminal();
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
  if (!towerScreen.hidden) {
    if (towerScreen.classList.contains("is-floor-exploring")) towerFloorHeldKeys.delete(event.code);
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
