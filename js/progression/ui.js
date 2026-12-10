import { MODES, POKEMON, POKEMON_KEYS } from "../arena/data.js?v=hoopa-cinematic-3";
import { CHESTS, getPokemonRarity, RARITIES } from "./catalog.js?v=hoopa-cinematic-3";
import { getRankForElo, getRankProgress, getRankedBotTuning, getRankedOpponentElo, RANKS } from "./ranks.js?v=pages-release-1";
import { getPokemonEffectiveStats, CREATOR_CODES, STARTER_CHOICE_KEYS } from "./service.js?v=hoopa-cinematic-5";
import { getMoveOptions, MOVE_TYPE_COLORS } from "./moves.js?v=hoopa-cinematic-3";
import { ASSETS as TRAINER_ASSETS } from "../../assets/trainer-editor/js/data/sprites.js?v=trainer-assets-4";
import { pDefaults as getTrainerDefaults } from "../../assets/trainer-editor/js/core/state.js?v=trainer-profile-1";
import { createPainter as createTrainerPainter } from "../../assets/trainer-editor/js/core/renderer.js?v=trainer-assets-5";
import { GameGuideAssistant } from "./assistant.js?v=local-guide-13";

const $ = selector => document.querySelector(selector);
const TRAINER_SKIN_APPEARANCE_FIELDS = [
  "body", "head", "eyes", "hair", "hat", "top", "bottom", "shoes", "outfit", "full",
  "skin", "hairColor", "iris", "eyeWhite", "topPrimary", "topAccent", "bottomPrimary",
  "shoeColor", "outfitPrimary", "outfitAccent", "outfitThird", "hatPrimary", "hatAccent"
];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function iconMarkup(name, className = "") {
  return `<svg class="${className}" aria-hidden="true"><use href="assets/ui/pixel-icons.svg#${name}"></use></svg>`;
}

function coinMarkup(amount) {
  return `<span class="currency-value">${iconMarkup("coin", "coin-icon")}<span>${escapeHtml(amount)}</span></span>`;
}

function rankMarkup(rank, className = "") {
  return iconMarkup(`rank-${rank.id}`, `rank-symbol ${className}`);
}

function getWinRate(ranked) {
  return ranked.games ? Math.round((ranked.wins / ranked.games) * 100) : 0;
}

function getRankById(id) {
  return RANKS.find(rank => rank.id === id) || getRankForElo(100);
}

const MOVE_CATEGORIES = [
  { id: "all", label: "TODOS" },
  { id: "projectile", label: "PROYECTILES" },
  { id: "melee", label: "CUERPO A CUERPO" },
  { id: "ranged", label: "RAYOS" },
  { id: "control", label: "CONTROL / ÁREA" },
  { id: "support", label: "APOYO" },
  { id: "custom", label: "ESPECIALES" }
];

const MOVE_AILMENT_NAMES = {
  paralysis: "parálisis",
  sleep: "sueño",
  freeze: "congelación",
  poison: "envenenamiento",
  burn: "quemadura",
  confusion: "confusión",
  infatuation: "enamoramiento",
  trap: "atrapamiento"
};

const MOVE_STAT_NAMES = {
  attack: "ataque",
  defense: "defensa",
  "special-attack": "ataque especial",
  "special-defense": "defensa especial",
  speed: "velocidad",
  accuracy: "precisión",
  evasion: "evasión"
};

function normalizeMoveSearch(value) {
  return String(value).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

const CHEST_ROOM_COLLISION_MASK_URL = new URL(
  "../../assets/ui/treasure-room-collision-mask.png?v=treasure-room-mask-1",
  import.meta.url
);
const CHEST_ROOM_CHEST_COLLISIONS = Object.freeze([
  { left: 0.225, right: 0.315, top: 0.29, bottom: 0.395 },
  { left: 0.685, right: 0.775, top: 0.29, bottom: 0.395 },
  { left: 0.225, right: 0.315, top: 0.59, bottom: 0.70 },
  { left: 0.685, right: 0.775, top: 0.59, bottom: 0.70 }
]);
const RANKED_ROOM_COLLISION_MASK_URL = new URL(
  "../../assets/ui/ranked-room-collision-mask.png?v=ranked-room-1",
  import.meta.url
);
const POKEDEX_ROOM_WIDTH = 1365;
const POKEDEX_ROOM_HEIGHT = 768;
const POKEDEX_ROOM_COLLISION_MASK_URL = new URL(
  "../../assets/ui/pokedex-center-hitboxes.png?v=pokedex-room-3",
  import.meta.url
);

function loadPokedexRoomCollisionMask() {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const { naturalWidth: width, naturalHeight: height } = image;
        if (width !== POKEDEX_ROOM_WIDTH || height !== POKEDEX_ROOM_HEIGHT) {
          throw new Error(`La guía de colisiones del Centro debe medir ${POKEDEX_ROOM_WIDTH}x${POKEDEX_ROOM_HEIGHT}; mide ${width}x${height}.`);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("No se pudo preparar la guía de colisiones del Centro.");
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, width, height).data;
        const stride = width + 1;
        const summedArea = new Uint32Array(stride * (height + 1));
        for (let y = 0; y < height; y += 1) {
          let rowTotal = 0;
          const pixelRow = y * width * 4;
          const sumRow = (y + 1) * stride;
          const previousSumRow = y * stride;
          for (let x = 0; x < width; x += 1) {
            const pixelIndex = pixelRow + x * 4;
            const red = pixels[pixelIndex];
            const green = pixels[pixelIndex + 1];
            const blue = pixels[pixelIndex + 2];
            const isMarked = green >= 180 && green - red >= 100 && green - blue >= 100;
            rowTotal += isMarked ? 1 : 0;
            summedArea[sumRow + x + 1] = summedArea[previousSumRow + x + 1] + rowTotal;
          }
        }
        resolve({ width, height, stride, summedArea });
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => reject(new Error("No se pudo cargar la guía de colisiones del Centro Pokédex."));
    image.src = POKEDEX_ROOM_COLLISION_MASK_URL.href;
  });
}

function loadChestRoomCollisionMask() {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const { naturalWidth: width, naturalHeight: height } = image;
        if (width !== 1152 || height !== 768) {
          throw new Error(`La máscara de colisiones debe medir 1152x768; mide ${width}x${height}.`);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("No se pudo preparar la máscara de colisiones de la sala.");
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, width, height).data;
        const stride = width + 1;
        const summedArea = new Uint32Array(stride * (height + 1));
        for (let y = 0; y < height; y += 1) {
          let rowTotal = 0;
          const pixelRow = y * width * 4;
          const sumRow = (y + 1) * stride;
          const previousSumRow = y * stride;
          for (let x = 0; x < width; x += 1) {
            rowTotal += pixels[pixelRow + x * 4 + 3] > 0 ? 1 : 0;
            summedArea[sumRow + x + 1] = summedArea[previousSumRow + x + 1] + rowTotal;
          }
        }
        resolve({
          width,
          height,
          stride,
          summedArea,
          collisionAreas: CHEST_ROOM_CHEST_COLLISIONS
        });
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => reject(new Error("No se pudo cargar la máscara exacta de colisiones de la sala."));
    image.src = CHEST_ROOM_COLLISION_MASK_URL.href;
  });
}

function loadRankedRoomCollisionMask() {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const { naturalWidth: width, naturalHeight: height } = image;
        if (width !== 840 || height !== 768) {
          throw new Error(`La máscara Ranked debe medir 840x768; mide ${width}x${height}.`);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("No se pudo preparar la máscara de colisiones Ranked.");
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, width, height).data;
        const stride = width + 1;
        const summedArea = new Uint32Array(stride * (height + 1));
        for (let y = 0; y < height; y += 1) {
          let rowTotal = 0;
          const pixelRow = y * width * 4;
          const sumRow = (y + 1) * stride;
          const previousSumRow = y * stride;
          for (let x = 0; x < width; x += 1) {
            rowTotal += pixels[pixelRow + x * 4 + 3] > 0 ? 1 : 0;
            summedArea[sumRow + x + 1] = summedArea[previousSumRow + x + 1] + rowTotal;
          }
        }
        resolve({ width, height, stride, summedArea });
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => reject(new Error("No se pudo cargar la máscara de colisiones Ranked."));
    image.src = RANKED_ROOM_COLLISION_MASK_URL.href;
  });
}

function getMoveEffectSummary(option) {
  if (option.effect?.summary) return option.effect.summary;
  const effect = option.effect || {};
  const withAdaptation = summary => option.adaptationSummary
    ? `${summary} ${option.adaptationSummary}`
    : summary;
  const summaries = [];
  if (effect.ailment && effect.ailment !== "none") {
    const ailment = MOVE_AILMENT_NAMES[effect.ailment] || effect.ailment;
    summaries.push(`Puede causar ${ailment}${effect.ailmentChance ? ` (${effect.ailmentChance}%)` : ""}.`);
  }
  if (effect.healing) summaries.push(`Recuperación indicada en la fuente: ${effect.healing}%.`);
  if (effect.drain) summaries.push(`Drena el ${effect.drain}% del daño infligido.`);
  if (Array.isArray(effect.statChanges) && effect.statChanges.length) {
    const changes = effect.statChanges.map(change => {
      const statId = typeof change.stat === "string" ? change.stat : change.stat?.name;
      const stat = MOVE_STAT_NAMES[statId] || statId || "estadística";
      const amount = Number(change.change);
      return `${stat} ${amount > 0 ? "+" : ""}${amount}`;
    });
    summaries.push(`Cambios de estadísticas: ${changes.join(", ")}.`);
  }
  if (summaries.length) return withAdaptation(summaries.join(" "));
  if (option.damageClass === "status") return withAdaptation("Movimiento de apoyo; no tiene potencia de daño directa.");
  if (option.power === null) return withAdaptation("La fuente no especifica una potencia fija para este movimiento.");
  return withAdaptation("Ataque directo. PokéRevenge adapta su ejecución al sistema de combate.");
}

const UI_PREFERENCES_KEY = "pokerevenge.ui.preferences.v1";

function defaultUiPreferences() {
  return {
    reducedMotion: Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches),
    disableScreenShake: false,
    soundVolume: 72
  };
}

function loadUiPreferences() {
  const raw = globalThis.localStorage.getItem(UI_PREFERENCES_KEY);
  if (raw === null) return defaultUiPreferences();
  try {
    const stored = JSON.parse(raw);
    const defaults = defaultUiPreferences();
    return {
      reducedMotion: typeof stored.reducedMotion === "boolean" ? stored.reducedMotion : defaults.reducedMotion,
      disableScreenShake: typeof stored.disableScreenShake === "boolean" ? stored.disableScreenShake : defaults.disableScreenShake,
      soundVolume: Number.isFinite(stored.soundVolume) ? Math.min(100, Math.max(0, stored.soundVolume)) : defaults.soundVolume
    };
  } catch (error) {
    console.warn("Los ajustes visuales guardados no se pudieron leer; se usarán los valores predeterminados.", error);
    return defaultUiPreferences();
  }
}

export class ProgressionUI {
  constructor({
    service,
    onSelectPokemon,
    onStartRanked,
    onStartOnline,
    onStartBoat = () => {},
    onOpenTower = () => {},
    onOpenChestTowerEvent = () => {},
    onEnterTowerGate = () => {},
    drawSprite,
    drawWorldSprite = () => {},
    loadPokemonAssets,
    onRefreshSelection,
    onOpenPractice = () => {},
    onExitPractice = () => {},
    onLoading = (_message, action) => action(),
    onSoundVolumeChange = () => {},
    onPlaySound = () => {},
    onMenuStateChange = () => {},
    onboardingVoiceAudio = null
  }) {
    this.service = service;
    this.onSelectPokemon = onSelectPokemon;
    this.onStartRanked = onStartRanked;
    this.onStartOnline = onStartOnline;
    this.onStartBoat = onStartBoat;
    this.onOpenTower = onOpenTower;
    this.onOpenChestTowerEvent = onOpenChestTowerEvent;
    this.onEnterTowerGate = onEnterTowerGate;
    this.drawSprite = drawSprite;
    this.drawWorldSprite = drawWorldSprite;
    this.trainerWorldSprite = null;
    this.loadPokemonAssets = loadPokemonAssets;
    this.onRefreshSelection = onRefreshSelection;
    this.onOpenPractice = onOpenPractice;
    this.onExitPractice = onExitPractice;
    this.onLoading = onLoading;
    this.onSoundVolumeChange = onSoundVolumeChange;
    this.onPlaySound = onPlaySound;
    this.onMenuStateChange = onMenuStateChange;
    this.welcomeTrainerSkin = null;
    this.trainerSkinSaveTimer = null;
    this.onboardingSlide = 0;
    this.onboardingPage = "intro";
    this.onboardingGuideStep = 0;
    this.onboardingTyping = false;
    this.onboardingTypingTimer = null;
    this.onboardingVoiceAudio = onboardingVoiceAudio;
    this.onboardingGuideSlides = [
      {
        kicker: "EXPLORA LA CIUDAD",
        title: "Este es el menú principal",
        message: "Este es el menú principal. El mapa muestra las salas disponibles: elige un edificio para entrar. En el Centro de Práctica puedes moverte con WASD o las flechas y pulsar E para interactuar."
      },
      {
        kicker: "FORMA TU ESCUADRÓN",
        title: "Tú eliges cómo luchar",
        message: "Los combates son 3 contra 3: eliges un Pokémon y dos compañeros. Cada vez que cae uno, aparece el siguiente de tu equipo. La partida termina cuando los tres han caído."
      },
      {
        kicker: "EXPLORA A TU RITMO",
        title: "Cada sala tiene su propósito",
        message: "Visita la Pokédex, los cofres, el circuito Ranked y el Centro de Práctica. Lemi te explicará cada sala cuando entres. Pulsa ESC para volver atrás."
      },
      {
        kicker: "TU PRIMER EQUIPO",
        title: "¡Ahora escogerás 3 Pokémon!",
        message: "Ahora escogerás 3 Pokémon que te acompañarán al principio. Elige a tus favoritos para formar tu primer equipo."
      }
    ];
    this.helper = new GameGuideAssistant({ service });
    this.onboardingSlides = [
      {
        kicker: "BIENVENIDO, ENTRENADOR",
        title: "Hola, te hemos estado esperando.",
        message: "Soy el profesor Azul. Esta región acaba de abrir sus puertas, y tú serás quien emprenda la aventura. Habrá ciudades que explorar, Pokémon por descubrir y entrenadores dispuestos a medirte en combate.",
        portrait: "idle",
        box: "blue"
      },
      {
        kicker: "UN MUNDO POR DESCUBRIR",
        title: "Explora. Encuentra. Progresa.",
        message: "En la Ciudad de las Cascadas podrás recorrer el mapa, entrar al Centro de Práctica y visitar la Pokédex, los cofres y las salas ranked. Cada edificio guarda una oportunidad. Mira el entorno con atención.",
        portrait: "talk",
        box: "violet"
      },
      {
        kicker: "FORMA TU EQUIPO",
        title: "Cada Pokémon cuenta una historia.",
        message: "Colecciona Pokémon, mejora sus movimientos y combina sus habilidades para crear un equipo con identidad propia. Tus decisiones importan: un equipo equilibrado puede darte ventaja frente a rivales inesperados.",
        portrait: "think",
        box: "red"
      },
      {
        kicker: "ANTES DE CONTINUAR",
        title: "Primero, crea tu entrenador.",
        message: "Ahora es tu turno. En la siguiente pantalla podrás elegir el pelo, el rostro, los ojos, la ropa y los accesorios de tu entrenador. No hay una apariencia correcta: construye la versión que quieres llevar por esta región.",
        portrait: "happy",
        box: "violet"
      }
    ];
    window.addEventListener("message", event => {
      if (event.data?.type !== "psd:avatar" || !event.data.avatar) return;
      const iframe = $("#welcome-trainer-skin");
      if (
        event.origin !== window.location.origin ||
        !iframe ||
        event.source !== iframe.contentWindow ||
        event.data.profile !== `welcome-${this.service.profile.id}`
      ) return;
      this.welcomeTrainerSkin = { ...event.data.avatar };
      const trainerError = $("#onboarding-trainer-error");
      if (trainerError) trainerError.hidden = true;
      if (this.service.needsProfileSetup) return;
      window.clearTimeout(this.trainerSkinSaveTimer);
      this.trainerSkinSaveTimer = window.setTimeout(() => {
        const trainerSkin = { ...this.welcomeTrainerSkin };
        this.service.commit(() => {
          this.service.profile.trainerSkin = trainerSkin;
        }).catch(error => {
          console.error("No se pudo guardar la apariencia del entrenador.", error);
          this.showAlert("No se pudo guardar la apariencia del entrenador.", true);
        });
      }, 250);
    });
    this.currentPage = "home";
    this.collectionSearch = "";
    this.lastChestResult = null;
    this.chestRevealComplete = false;
    this.chestRevealSkipped = false;
    this.chestOpeningInProgress = false;
    this.chestRouletteItems = null;
    this.chestSpinAnimationFrame = 0;
    this.chestRevealAnimationFrame = 0;
    this.pendingChestId = null;
    this.chestPlayer = { x: 0.5, y: 0.78 };
    this.chestFacing = 0;
    this.chestCamera = { x: 0, y: 0, zoom: 1.24, initialized: false };
    this.chestHeldKeys = new Set();
    this.chestMoveTarget = null;
    this.chestMovementFrame = 0;
    this.chestMovementLastFrame = 0;
    this.chestRoomCollisionMask = null;
    this.chestRoomCollisionMaskPromise = null;
    this.chestRoomCollisionMaskError = null;
    this.chestNearbyId = null;
    this.chestGateTransitionStarted = false;
    this.rankedPlayer = { x: 0.5, y: 0.43 };
    this.rankedFacing = 0;
    this.rankedCamera = { x: 0, y: 0, zoom: 1.24, initialized: false };
    this.rankedHeldKeys = new Set();
    this.rankedMoveTarget = null;
    this.rankedMovementFrame = 0;
    this.rankedMovementLastFrame = 0;
    this.rankedRoomCollisionMask = null;
    this.rankedRoomCollisionMaskPromise = null;
    this.rankedRoomCollisionMaskError = null;
    this.rankedNearbyOption = null;
    this.pokedexTerminalOpen = false;
    this.pokedexHologramPokemon = null;
    this.pokedexStatsStage = "summary";
    this.pokedexStatsPokemon = null;
    this.pokedexRoomPlayer = { x: 0.5, y: 0.78 };
    this.pokedexRoomFacing = 0;
    this.pokedexRoomCamera = { x: 0, y: 0, zoom: 1, initialized: false };
    this.pokedexRoomHeldKeys = new Set();
    this.pokedexRoomCollisionMask = null;
    this.pokedexRoomCollisionMaskPromise = null;
    this.pokedexRoomCollisionMaskError = null;
    this.pokedexRoomMoveTarget = null;
    this.pokedexRoomMovementFrame = 0;
    this.pokedexRoomMovementLastFrame = 0;
    this.pokedexNearbyOption = null;
    this.chestOperationIds = new Map();
    this.upgradeOperationIds = new Map();
    this.levelUpgradeOperationIds = new Map();
    this.chestRevealNeedsFocus = false;
    this.chestConfirmDialog = $("#chest-confirm-dialog");
    this.chestConfirmDialog.addEventListener("click", event => {
      if (event.target === this.chestConfirmDialog) {
        this.chestConfirmDialog.close();
        return;
      }
      this.handleClick(event);
    });
    this.chestConfirmDialog.addEventListener("cancel", event => {
      event.preventDefault();
      this.chestConfirmDialog.close();
    });
    this.chestConfirmDialog.addEventListener("close", () => {
      this.pendingChestId = null;
    });
    document.addEventListener("keydown", event => this.handleChestWorldKeyDown(event));
    document.addEventListener("keyup", event => this.handleChestWorldKeyUp(event));
    document.addEventListener("keydown", event => this.handleRankedRoomKeyDown(event));
    document.addEventListener("keyup", event => this.handleRankedRoomKeyUp(event));
    document.addEventListener("keydown", event => this.handlePokedexRoomKeyDown(event));
    document.addEventListener("keyup", event => this.handlePokedexRoomKeyUp(event));
    document.addEventListener("keydown", event => this.handleProgressionKeyDown(event));
    window.addEventListener("blur", () => this.chestHeldKeys.clear());
    window.addEventListener("blur", () => this.rankedHeldKeys.clear());
    window.addEventListener("blur", () => this.pokedexRoomHeldKeys.clear());
    this.collectionVisibleLimit = 60;
    this.preferences = loadUiPreferences();
    this.lastNonZeroSoundVolume = this.preferences.soundVolume || 72;
    this.onSoundVolumeChange(this.preferences.soundVolume / 100);
    this.chestRevealPortal = document.createElement("div");
    this.chestRevealPortal.className = "chest-reveal-portal";
    this.chestRevealPortal.hidden = true;
    this.chestRevealPortal.addEventListener("click", event => this.handleClick(event));
    this.chestRevealPortal.addEventListener("keydown", event => {
      if (!this.lastChestResult) return;
      if (event.key === "Escape") {
        event.preventDefault();
        if (this.chestRevealComplete) this.dismissChestReveal();
        else this.finishChestRoulette(true);
        return;
      }
      if (event.key !== "Tab") return;
      const buttons = [...this.chestRevealPortal.querySelectorAll("button:not(:disabled):not([hidden])")];
      if (!buttons.length) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    document.body.append(this.chestRevealPortal);
    this.contextMenu = document.createElement("div");
    this.contextMenu.className = "pokemon-context-menu";
    this.contextMenu.hidden = true;
    document.body.append(this.contextMenu);
    this.upgradeDialog = $("#pokemon-upgrade-dialog");
    this.upgradeDialog.addEventListener("submit", event => this.handleUpgradeSubmit(event));
    this.upgradeDialog.addEventListener("click", event => {
      if (event.target.closest('[data-action="close-upgrade"]')) this.upgradeDialog.close();
    });
    this.movesDialog = $("#pokemon-moves-dialog");
    this.movesDialog.addEventListener("click", event => {
      if (event.target.closest('[data-action="close-moves"]') || event.target === this.movesDialog) {
        this.movesDialog.close();
        return;
      }
      this.handleMoveBuildClick(event);
    });
    this.movesDialog.addEventListener("input", event => {
      if (event.target.id !== "move-build-search" || !this.moveBuildState) return;
      this.moveBuildState.search = event.target.value;
      this.applyMoveBuildFilters();
    });
    this.movesDialog.addEventListener("pointerover", event => this.previewMoveFromEvent(event));
    this.movesDialog.addEventListener("focusin", event => this.previewMoveFromEvent(event));
    this.movesDialog.addEventListener("close", () => { this.moveBuildState = null; });
    this.moveBuildState = null;
    this.alertTimer = 0;
    $("#welcome-form").addEventListener("submit", event => this.handleWelcomeSubmit(event));
    $("#welcome-starter-fieldset").addEventListener("change", () => this.updateStarterChoices());
    $("#welcome-dialog").addEventListener("cancel", event => event.preventDefault());
    $("#onboarding-dialog").addEventListener("cancel", event => event.preventDefault());
    $("#onboarding-next").addEventListener("click", () => this.advanceOnboarding());
    $("#onboarding-back").addEventListener("click", () => this.backOnboarding());
    document.querySelectorAll("[data-onboarding-slide]").forEach(button => {
      button.addEventListener("click", () => this.showOnboardingSlide(Number(button.dataset.onboardingSlide)));
    });
    $("#progression-quicknav").hidden = false;
    $("#progression-back").addEventListener("click", () => {
      if (this.currentPage === "home") this.close();
      else if ($("#setup-screen").classList.contains("practice-world-active")) this.close();
      else this.open("home");
    });
    $("#progression-page-select").addEventListener("change", event => this.open(event.target.value));
    document.querySelectorAll("[data-progress-page]").forEach(button => {
      button.addEventListener("click", () => this.open(button.dataset.progressPage));
    });
    $("#progression-content").addEventListener("click", event => {
      const pageButton = event.target.closest("[data-progress-page]");
      if (pageButton) {
        this.open(pageButton.dataset.progressPage);
        return;
      }
      if (this.handleChestWorldPointer(event)) return;
      if (this.handleRankedRoomPointer(event)) return;
      if (this.handlePokedexRoomPointer(event)) return;
      if (event.target instanceof Element && event.target.matches(".ranked-room-info-dialog")) {
        event.target.close();
        return;
      }
      if (event.target instanceof Element && event.target.matches(".pokedex-room-info-dialog")) {
        event.target.close();
        return;
      }
      this.handleClick(event);
    });
    $("#progression-content").addEventListener("submit", event => this.handleSubmit(event));
    $("#progression-content").addEventListener("input", event => this.handlePreferenceInput(event));
    $("#progression-content").addEventListener("change", event => this.handlePreferenceChange(event));
    $("#progression-content").addEventListener("contextmenu", event => this.openPokemonContextMenu(event));
    this.contextMenu.addEventListener("click", event => this.handleClick(event));
    document.addEventListener("click", event => {
      if (!this.contextMenu.contains(event.target)) this.contextMenu.hidden = true;
    });
    document.addEventListener("fullscreenchange", () => {
      if (this.currentPage === "settings") this.render();
    });
    this.applyPreferences();
    this.open("home");
    if (service.needsProfileSetup || !service.profile.onboardingCompleted ||
        new URLSearchParams(location.search).has("onboarding")) this.openWelcome();
  }

  open(page = "profile") {
    if (!["home", "profile", "ranked", "collection", "chests", "settings"].includes(page)) {
      throw new Error(`Sección de progreso desconocida: ${page}`);
    }
    const previousPage = this.currentPage;
    const returningToHome = page === "home" && $("#setup-screen").classList.contains("practice-world-active");
    if (returningToHome) this.onExitPractice();
    const practiceWorldActive = page !== "home" && $("#setup-screen").classList.contains("practice-world-active");
    $("#setup-screen").scrollTop = 0;
    this.currentPage = page;
    const explorationRoomActive = page === "chests" || page === "ranked" || page === "collection";
    $("#setup-screen").classList.toggle("exploration-room-active", explorationRoomActive);
    if (page === "chests" && previousPage !== "chests") {
      this.chestPlayer = { x: 0.5, y: 0.78 };
      this.chestMoveTarget = null;
      this.chestFacing = 0;
      this.chestCamera = { x: 0, y: 0, zoom: 1.24, initialized: false };
      this.chestGateTransitionStarted = false;
    }
    if (page === "ranked" && previousPage !== "ranked") {
      this.rankedPlayer = { x: 0.5, y: 0.43 };
      this.rankedMoveTarget = null;
      this.rankedFacing = 0;
      this.rankedCamera = { x: 0, y: 0, zoom: 1.24, initialized: false };
    }
    if (page === "collection" && previousPage !== "collection") {
      this.pokedexTerminalOpen = false;
      const ownedPokemon = Object.keys(this.service.profile.collection.unlocked).filter(key => POKEMON[key]);
      if (!ownedPokemon.includes(this.pokedexHologramPokemon)) {
        this.pokedexHologramPokemon = ownedPokemon.includes(this.service.profile.collection.selected)
          ? this.service.profile.collection.selected
          : ownedPokemon[0] || null;
      }
      if (!ownedPokemon.length) {
        this.pokedexHologramPokemon = null;
        console.error("No hay Pokémon registrados para mostrar en la cápsula holográfica.");
      }
      this.pokedexRoomPlayer = { x: 0.5, y: 0.78 };
      this.pokedexRoomMoveTarget = null;
      this.pokedexRoomFacing = 0;
      this.pokedexRoomCamera = { x: 0, y: 0, zoom: 1, initialized: false };
    } else if (page !== "collection") {
      this.pokedexTerminalOpen = false;
    }
    $("#setup-screen").classList.toggle("on-main-menu", page === "home");
    $("#progression-screen").classList.toggle("is-home", page === "home");
    this.onMenuStateChange(page === "home");
    $("#progression-quicknav").hidden = true;
    $(".setup-layout").classList.toggle("hidden", !practiceWorldActive);
    $("#progression-screen").hidden = false;
    this.render();
    if (page === "chests") {
      $("#progression-content [data-action='exit-chest-room']")?.focus({ preventScroll: true });
      this.ensureChestRoomCollisionMask();
      this.startChestWorldMovement();
    } else {
      this.stopChestWorldMovement();
    }
    if (page === "ranked") {
      $("#progression-content [data-action='exit-ranked-room']")?.focus({ preventScroll: true });
      this.ensureRankedRoomCollisionMask();
      this.startRankedRoomMovement();
    } else {
      this.stopRankedRoomMovement();
    }
    if (page === "collection") {
      $("#progression-content [data-action='exit-pokedex-room']")?.focus({ preventScroll: true });
      this.ensurePokedexRoomCollisionMask();
      this.startPokedexRoomMovement();
    } else {
      this.stopPokedexRoomMovement();
    }
    const tower = this.service.profile.tower || {};
    const towerHoopaDefeated = tower.hoopaDefeated === true ||
      Number(this.service.profile.hoopaIsland?.bossDefeats) >= 3;
    const guideContext = page === "chests" && towerHoopaDefeated
      ? tower.gengarDefeated && !tower.unlocked
        ? "tower-gate-open"
        : !tower.gengarDefeated ? "tower-awakening" : "chests"
      : practiceWorldActive && page === "ranked" ? "practice-ranked" : page;
    this.helper.setContext(guideContext);
    if (page === "chests" && towerHoopaDefeated && !tower.gengarDefeated) {
      this.onOpenChestTowerEvent();
    }
  }

  close() {
    this.stopChestWorldMovement();
    this.stopRankedRoomMovement();
    this.stopPokedexRoomMovement();
    this.pokedexTerminalOpen = false;
    this.onMenuStateChange(false);
    this.helper.setContext(null);
    $("#progression-screen").hidden = true;
    $("#setup-screen").classList.remove("on-main-menu");
    $("#setup-screen").classList.remove("exploration-room-active");
    $("#setup-screen").scrollTop = 0;
    $("#progression-quicknav").hidden = false;
    $(".setup-layout").classList.remove("hidden");
    if ($("#setup-screen").classList.contains("practice-world-active")) {
      $("#practice-world-status").textContent = "Muévete con WASD o las flechas. Acércate a una sala y pulsa E.";
    }
    this.clearAlert();
  }

  handleProgressionKeyDown(event) {
    if (event.code !== "Escape" || $("#progression-screen").hidden
      || !["profile", "settings"].includes(this.currentPage)
      || document.querySelector("dialog[open]")) return;
    event.preventDefault();
    event.stopPropagation();
    this.open("home");
  }

  drawTrainerSkin(canvas, skin) {
    const design = { ...getTrainerDefaults(), ...skin };
    const source = document.createElement("canvas");
    source.width = 48;
    source.height = 48;
    const render = () => {
      painter.paint(source, design, 0, 0, "idle");
      canvas.width = 128;
      canvas.height = 128;
      const context = canvas.getContext("2d");
      context.clearRect(0, 0, 128, 128);
      context.imageSmoothingEnabled = false;
      context.drawImage(source, 16, 16, 96, 96);
    };
    const painter = createTrainerPainter({
      assets: TRAINER_ASSETS,
      state: { p: design },
      onAssetLoad: render
    });
    render();
  }

  drawTrainerWorldSprite(canvas, motion, direction, timestamp) {
    const design = { ...getTrainerDefaults(), ...this.service.profile.trainerSkin };
    const key = JSON.stringify(design);
    if (!this.trainerWorldSprite || this.trainerWorldSprite.key !== key) {
      const source = document.createElement("canvas");
      source.width = 48;
      source.height = 48;
      const renderer = { key, design, source, painter: null, bounds: new Map() };
      renderer.painter = createTrainerPainter({
        assets: TRAINER_ASSETS,
        state: { p: design },
        onAssetLoad: () => {
          renderer.bounds.clear();
          this.drawTrainerWorldSprite(canvas, motion, direction, timestamp);
        }
      });
      this.trainerWorldSprite = renderer;
    }

    const renderer = this.trainerWorldSprite;
    const animation = motion === "walk" ? "walk" : "idle";
    const frame = animation === "walk" ? Math.floor(timestamp / 140) % 3 : 0;
    renderer.painter.paint(renderer.source, renderer.design, direction, frame, animation, true);

    const width = canvas.clientWidth || canvas.width;
    const height = canvas.clientHeight || canvas.height;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const backingWidth = Math.max(1, Math.round(width * ratio));
    const backingHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth;
      canvas.height = backingHeight;
    }

    const context = canvas.getContext("2d");
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, width, height);
    const poseKey = `${direction}:${frame}:${animation}`;
    let bounds = renderer.bounds.get(poseKey);
    if (!bounds) {
      const pixels = renderer.source.getContext("2d").getImageData(0, 0, 48, 48).data;
      let left = 48;
      let top = 48;
      let right = -1;
      let bottom = -1;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 48; x++) {
          if (pixels[(y * 48 + x) * 4 + 3] === 0) continue;
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.max(right, x);
          bottom = Math.max(bottom, y);
        }
      }
      if (right < left || bottom < top) return;
      bounds = { left, top, width: right - left + 1, height: bottom - top + 1 };
      renderer.bounds.set(poseKey, bounds);
    }

    const scale = Math.min(width * 1.08 / bounds.width, height * 0.72 / bounds.height);
    const drawWidth = bounds.width * scale;
    const drawHeight = bounds.height * scale;
    context.drawImage(
      renderer.source,
      bounds.left, bounds.top, bounds.width, bounds.height,
      (width - drawWidth) / 2, height * 0.79 - drawHeight, drawWidth, drawHeight
    );
  }

  openWelcome() {
    const starterFieldset = $("#welcome-starter-fieldset");
    const usernameInput = $("#welcome-username");
    const trainerIframe = $("#welcome-trainer-skin");
    const trainerProfileKey = `psh-trainer-profile-welcome-${this.service.profile.id}`;
    this.welcomeTrainerSkin = this.service.profile.trainerSkin
      ? { ...getTrainerDefaults(), ...this.service.profile.trainerSkin }
      : getTrainerDefaults();
    if (this.service.profile.trainerSkin && !localStorage.getItem(trainerProfileKey)) {
      localStorage.setItem(trainerProfileKey, JSON.stringify({ p: this.service.profile.trainerSkin }));
    }
    trainerIframe.src = `assets/trainer-editor/?profile=welcome-${encodeURIComponent(this.service.profile.id)}&v=8`;
    const account = globalThis.pokerevengeAccountSync;
    starterFieldset.hidden = !this.service.canChooseStarter;
    $("#welcome-copy").textContent = this.service.canChooseStarter
      ? "Elige tres Pokémon para tu equipo inicial y el nombre de entrenador."
      : "Antes de comenzar, elige tu nombre de entrenador.";
    usernameInput.value = account?.isAuthenticated
      ? account.username
      : this.service.profile.username;
    usernameInput.readOnly = Boolean(account?.isAuthenticated);
    $("#welcome-account-button").textContent = account?.isAuthenticated
      ? `Cuenta conectada: ${account.username}`
      : "¿Ya tienes una cuenta? Inicia sesión";
    $("#welcome-account-button").hidden = Boolean(account?.isAuthenticated);
    if (this.service.canChooseStarter) {
      const starterGrid = starterFieldset.querySelector(".starter-choice-grid");
      starterGrid.innerHTML = STARTER_CHOICE_KEYS.map(key => `<label class="starter-choice">
        <input type="checkbox" name="starter" value="${key}"${["bulbasaur", "pikachu", "charmander"].includes(key) ? " checked" : ""}>
        <span class="starter-choice-card"><canvas width="48" height="48" data-pokemon="${key}" aria-hidden="true"></canvas><strong>${escapeHtml(POKEMON[key].name)}</strong></span>
      </label>`).join("");
      this.updateStarterChoices();
    }
    starterFieldset.querySelectorAll("canvas[data-pokemon]").forEach(canvas => {
      this.drawSprite(canvas, canvas.dataset.pokemon);
    });
    this.onboardingSlide = 0;
    this.onboardingPage = "intro";
    this.showOnboardingSlide(0);
    const onboardingDialog = $("#onboarding-dialog");
    if (!onboardingDialog.open) onboardingDialog.showModal();
  }

  readWelcomeTrainerSkin() {
    const key = `psh-trainer-profile-welcome-${this.service.profile.id}`;
    const saved = localStorage.getItem(key);
    if (!saved) return { ...getTrainerDefaults(), ...(this.welcomeTrainerSkin || {}) };

    const stored = JSON.parse(saved);
    const design = stored && typeof stored === "object" ? (stored.p ?? stored) : null;
    if (!design || typeof design !== "object" || Array.isArray(design)) {
      throw new Error("El diseño guardado del entrenador no tiene un formato válido.");
    }
    return { ...getTrainerDefaults(), ...design };
  }

  isWelcomeTrainerSkinCustomized(skin) {
    const defaults = getTrainerDefaults();
    return TRAINER_SKIN_APPEARANCE_FIELDS.some(field => skin[field] !== defaults[field]);
  }

  playOnboardingSound() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const context = this.onboardingAudioContext || (this.onboardingAudioContext = new AudioContextClass());
      if (context.state === "suspended") context.resume();
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(620, now);
      oscillator.frequency.exponentialRampToValueAtTime(820, now + 0.055);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.1);
    } catch {
      // El sonido nunca debe impedir que avance la introducción.
    }
  }

  startOnboardingVoiceSound() {
    const audio = this.onboardingVoiceAudio
      || (this.onboardingVoiceAudio = new Audio("assets/onboarding/professor-talking.mp3"));
    audio.pause();
    if (audio.readyState > 0 && audio.currentTime > 0) audio.currentTime = 0;
    audio.volume = 0.3;
    audio.loop = true;
    const playRequest = audio.play();
    if (playRequest) {
      playRequest.catch(error => {
        if (error.name !== "NotAllowedError") {
          console.warn("No se pudo reproducir la voz del profesor durante la introducción.", error);
        }
      });
    }
  }

  stopOnboardingVoiceSound() {
    if (!this.onboardingVoiceAudio) return;
    this.onboardingVoiceAudio.pause();
    if (this.onboardingVoiceAudio.readyState > 0) this.onboardingVoiceAudio.currentTime = 0;
  }

  cancelOnboardingTyping() {
    if (this.onboardingTypingTimer !== null) {
      window.clearTimeout(this.onboardingTypingTimer);
      this.onboardingTypingTimer = null;
    }
    this.stopOnboardingVoiceSound();
    this.onboardingTyping = false;
    $("#onboarding-title").setAttribute("aria-busy", "false");
    $("#onboarding-message").setAttribute("aria-busy", "false");
  }

  startOnboardingTyping(slide) {
    this.cancelOnboardingTyping();
    const segments = [
      { element: $("#onboarding-title"), text: slide.title, characters: Array.from(slide.title) },
      { element: $("#onboarding-message"), text: slide.message, characters: Array.from(slide.message) }
    ];
    segments.forEach(({ element, text }) => {
      element.textContent = "";
      element.setAttribute("aria-label", text);
      element.setAttribute("aria-busy", "true");
    });

    this.onboardingTyping = true;
    this.startOnboardingVoiceSound();
    let segmentIndex = 0;
    let characterIndex = 0;
    const typeNextCharacter = () => {
      while (
        segmentIndex < segments.length
        && characterIndex >= segments[segmentIndex].characters.length
      ) {
        segmentIndex += 1;
        characterIndex = 0;
      }

      if (segmentIndex >= segments.length) {
        this.onboardingTyping = false;
        this.onboardingTypingTimer = null;
        this.stopOnboardingVoiceSound();
        segments.forEach(({ element }) => element.setAttribute("aria-busy", "false"));
        return;
      }

      const segment = segments[segmentIndex];
      segment.element.textContent += segment.characters[characterIndex];
      characterIndex += 1;
      if (
        segmentIndex === segments.length - 1
        && characterIndex === segment.characters.length
      ) {
        this.onboardingTyping = false;
        this.onboardingTypingTimer = null;
        this.stopOnboardingVoiceSound();
        segments.forEach(({ element }) => element.setAttribute("aria-busy", "false"));
        return;
      }

      this.onboardingTypingTimer = window.setTimeout(typeNextCharacter, 60000 / (500 * 5));
    };

    typeNextCharacter();
  }

  completeOnboardingTyping() {
    this.cancelOnboardingTyping();
    const slide = this.onboardingSlides[this.onboardingSlide];
    $("#onboarding-title").textContent = slide.title;
    $("#onboarding-message").textContent = slide.message;
  }

  showOnboardingSlide(index) {
    this.onboardingSlide = Math.max(0, Math.min(this.onboardingSlides.length - 1, index));
    const slide = this.onboardingSlides[this.onboardingSlide];
    $("#onboarding-kicker").textContent = slide.kicker;
    this.startOnboardingTyping(slide);
    const professor = $("#onboarding-professor");
    if (professor) {
      professor.classList.remove("is-changing");
      void professor.offsetWidth;
      professor.src = `assets/onboarding/professor-${slide.portrait}.png`;
      professor.classList.add("is-changing");
    }
    this.playOnboardingSound();
    const dialogue = $(".onboarding-dialogue");
    if (dialogue) {
      dialogue.classList.toggle("dialogue-violet", slide.box === "violet");
      dialogue.classList.toggle("dialogue-red", slide.box === "red");
    }
    $("#onboarding-step-number").textContent = String(this.onboardingSlide + 1).padStart(2, "0");
    document.querySelectorAll("[data-onboarding-slide]").forEach((button, buttonIndex) => {
      button.classList.toggle("is-active", buttonIndex === this.onboardingSlide);
    });
    $("#onboarding-step-total").textContent = "04";
    if (this.onboardingPage === "intro") {
      $("#onboarding-back").hidden = this.onboardingSlide === 0;
    }
  }

  showOnboardingTrainer() {
    this.playOnboardingSound();
    this.onboardingPage = "trainer";
    $("#onboarding-intro").classList.remove("is-active");
    $("#onboarding-guide").classList.remove("is-active");
    $("#onboarding-trainer").classList.add("is-active");
    $("#onboarding-step-number").textContent = "05";
    $("#onboarding-step-total").textContent = "09";
    $("#onboarding-back").hidden = false;
    $("#onboarding-next span").textContent = "GUARDAR Y CONTINUAR";
  }

  showOnboardingGuide() {
    this.playOnboardingSound();
    this.onboardingPage = "guide";
    this.onboardingGuideStep = 0;
    $("#onboarding-trainer").classList.remove("is-active");
    $("#onboarding-guide").classList.add("is-active");
    this.renderOnboardingGuide();
    $("#onboarding-back").hidden = false;
    $("#onboarding-next span").textContent = "SIGUIENTE";
  }

  renderOnboardingGuide() {
    const slide = this.onboardingGuideSlides[this.onboardingGuideStep];
    $("#onboarding-guide-kicker").textContent = slide.kicker;
    $("#onboarding-guide-title").textContent = slide.title;
    $("#onboarding-guide-message").textContent = slide.message;
    $("#onboarding-step-number").textContent = String(6 + this.onboardingGuideStep).padStart(2, "0");
    $("#onboarding-step-total").textContent = "09";
    document.querySelectorAll("[data-guide-step]").forEach((dot, index) => {
      dot.classList.toggle("is-active", index === this.onboardingGuideStep);
    });
    $("#onboarding-next span").textContent = this.onboardingGuideStep === this.onboardingGuideSlides.length - 1
      ? "EMPEZAR AVENTURA"
      : "SIGUIENTE";
  }

  async advanceOnboarding() {
    if (this.onboardingPage === "intro") {
      if (this.onboardingTyping) {
        this.completeOnboardingTyping();
        return;
      }
      if (this.onboardingSlide < this.onboardingSlides.length - 1) {
        this.showOnboardingSlide(this.onboardingSlide + 1);
        $("#onboarding-back").hidden = this.onboardingSlide === 0;
        return;
      }
      this.showOnboardingTrainer();
      return;
    }
    if (this.onboardingPage === "guide") {
      if (this.onboardingGuideStep < this.onboardingGuideSlides.length - 1) {
        this.onboardingGuideStep += 1;
        this.renderOnboardingGuide();
        return;
      }
      $("#onboarding-dialog").close();
      this.showWelcomeDialog();
      return;
    }
    const trainerError = $("#onboarding-trainer-error");
    let trainerSkin;
    try {
      trainerSkin = this.readWelcomeTrainerSkin();
    } catch (error) {
      console.error("No se pudo leer el diseño del entrenador.", error);
      trainerError.textContent = "No se pudo cargar tu diseño. Recarga la página e inténtalo otra vez.";
      trainerError.hidden = false;
      return;
    }
    if (!this.isWelcomeTrainerSkinCustomized(trainerSkin)) {
      trainerError.textContent = "Personaliza al menos un rasgo del entrenador antes de continuar.";
      trainerError.hidden = false;
      return;
    }
    this.welcomeTrainerSkin = trainerSkin;
    trainerError.hidden = true;
    if (!this.service.needsProfileSetup) {
      window.clearTimeout(this.trainerSkinSaveTimer);
      try {
        await this.service.commit(() => {
          this.service.profile.trainerSkin = trainerSkin;
          this.service.profile.onboardingCompleted = true;
        });
        this.helper.setAvailable(true);
        $("#onboarding-dialog").close();
      } catch (error) {
        console.error("No se pudo guardar la finalización del onboarding.", error);
        trainerError.textContent = "No se pudo guardar el progreso. Comprueba tu conexión e inténtalo otra vez.";
        trainerError.hidden = false;
      }
      return;
    }
    this.showOnboardingGuide();
  }

  backOnboarding() {
    if (this.onboardingPage === "guide") {
      if (this.onboardingGuideStep > 0) {
        this.onboardingGuideStep -= 1;
        this.renderOnboardingGuide();
        return;
      }
      this.onboardingPage = "trainer";
      $("#onboarding-guide").classList.remove("is-active");
      $("#onboarding-trainer").classList.add("is-active");
      $("#onboarding-step-number").textContent = "05";
      $("#onboarding-next span").textContent = "GUARDAR Y CONTINUAR";
      return;
    }
    if (this.onboardingPage === "trainer") {
      this.onboardingPage = "intro";
      $("#onboarding-trainer").classList.remove("is-active");
      $("#onboarding-intro").classList.add("is-active");
      $("#onboarding-back").hidden = this.onboardingSlide === 0;
      $("#onboarding-next span").textContent = "SIGUIENTE";
      this.showOnboardingSlide(this.onboardingSlide);
      return;
    }
    if (this.onboardingSlide > 0) {
      this.showOnboardingSlide(this.onboardingSlide - 1);
      $("#onboarding-back").hidden = this.onboardingSlide === 0;
    }
  }

  showWelcomeDialog() {
    const dialog = $("#welcome-dialog");
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $("#welcome-username").focus({ preventScroll: true });
  }

  updateStarterChoices() {
    const fieldset = $("#welcome-starter-fieldset");
    const selected = fieldset.querySelectorAll('input[name="starter"]:checked').length;
    $("#starter-choice-count").textContent = `Seleccionados: ${selected}/3`;
    fieldset.querySelectorAll('input[name="starter"]').forEach(input => {
      input.disabled = selected >= 3 && !input.checked;
    });
  }

  showAlert(message, isError = false) {
    const alert = $("#progression-alert");
    alert.textContent = message;
    alert.classList.toggle("is-error", isError);
    alert.hidden = false;
    clearTimeout(this.alertTimer);
    this.alertTimer = window.setTimeout(() => {
      alert.hidden = true;
      alert.textContent = "";
    }, isError ? 7000 : 3800);
  }

  clearAlert() {
    clearTimeout(this.alertTimer);
    const alert = $("#progression-alert");
    alert.hidden = true;
    alert.textContent = "";
  }

  startChestWorldMovement() {
    this.chestHeldKeys.clear();
    this.chestMovementLastFrame = 0;
    this.chestGateTransitionStarted = false;
    if (!this.chestMovementFrame) {
      this.chestMovementFrame = window.requestAnimationFrame(timestamp => this.updateChestWorldMovement(timestamp));
    }
  }

  stopChestWorldMovement() {
    if (this.chestMovementFrame) window.cancelAnimationFrame(this.chestMovementFrame);
    this.chestMovementFrame = 0;
    this.chestMovementLastFrame = 0;
    this.chestHeldKeys.clear();
    this.chestMoveTarget = null;
    this.chestNearbyId = null;
    document.querySelectorAll(".treasure-chest-hitbox.is-near").forEach(button => button.classList.remove("is-near"));
  }

  handleChestWorldKeyDown(event) {
    if (this.currentPage !== "chests" || $("#progression-screen").hidden
      || this.chestConfirmDialog.open || !this.chestRevealPortal.hidden) return;
    const towerEventOverlay = $("#tower-screen.chest-room-event:not([hidden])");
    if (towerEventOverlay) {
      if (event.code === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        $("#tower-back").click();
      }
      return;
    }
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;

    if (event.code === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.open("home");
      return;
    }
    if (event.code === "Enter" && event.target instanceof Element
      && event.target.closest("button, a, input, select, textarea, summary, [contenteditable='true']")) return;
    if (event.code === "KeyE" || event.code === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat && this.chestNearbyId) this.openChestConfirmation(this.chestNearbyId);
      return;
    }
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) {
      event.preventDefault();
      event.stopPropagation();
      this.chestMoveTarget = null;
      this.chestHeldKeys.add(event.code);
    }
  }

  handleChestWorldKeyUp(event) {
    this.chestHeldKeys.delete(event.code);
  }

  handleRankedRoomKeyDown(event) {
    if (this.currentPage !== "ranked" || $("#progression-screen").hidden
      || $("#progression-content .ranked-room-info-dialog")?.open) return;
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (event.code === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.open("home");
      return;
    }
    if (event.code === "Enter" && event.target instanceof Element
      && event.target.closest("button, a, input, select, textarea, summary, [contenteditable='true']")) return;
    if (event.code === "KeyE" || event.code === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat && this.rankedNearbyOption) this.rankedNearbyOption.click();
      return;
    }
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) {
      event.preventDefault();
      event.stopPropagation();
      this.rankedMoveTarget = null;
      this.rankedHeldKeys.add(event.code);
    }
  }

  handleRankedRoomKeyUp(event) {
    this.rankedHeldKeys.delete(event.code);
  }

  handlePokedexRoomKeyDown(event) {
    if (this.currentPage !== "collection" || $("#progression-screen").hidden
      || $("#progression-content .pokedex-room-info-dialog")?.open) return;
    if (event.code === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (this.pokedexTerminalOpen) this.closePokedexTerminal();
      else this.open("home");
      return;
    }
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (event.code === "Enter" && event.target instanceof Element
      && event.target.closest("button, a, input, select, textarea, summary, [contenteditable='true']")) return;
    if (event.code === "KeyE" || event.code === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat && !this.pokedexTerminalOpen) this.pokedexNearbyOption?.click();
      return;
    }
    if (this.pokedexTerminalOpen) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) {
      event.preventDefault();
      event.stopPropagation();
      this.pokedexRoomMoveTarget = null;
      this.pokedexRoomHeldKeys.add(event.code);
    }
  }

  handlePokedexRoomKeyUp(event) {
    this.pokedexRoomHeldKeys.delete(event.code);
  }

  ensureChestRoomCollisionMask() {
    if (this.chestRoomCollisionMask || this.chestRoomCollisionMaskPromise || this.chestRoomCollisionMaskError) return;
    this.chestRoomCollisionMaskPromise = loadChestRoomCollisionMask()
      .then(mask => {
        this.chestRoomCollisionMask = mask;
      })
      .catch(error => {
        this.chestRoomCollisionMaskError = error;
        console.error("No se pudo preparar la máscara exacta de colisiones de la sala.", error);
        const prompt = $("#treasure-room-prompt");
        if (prompt) prompt.textContent = "No se pudieron cargar las colisiones de la sala. Recarga para volver a intentarlo.";
      });
  }

  ensureRankedRoomCollisionMask() {
    if (this.rankedRoomCollisionMask || this.rankedRoomCollisionMaskPromise || this.rankedRoomCollisionMaskError) return;
    this.rankedRoomCollisionMaskPromise = loadRankedRoomCollisionMask()
      .then(mask => {
        this.rankedRoomCollisionMask = mask;
      })
      .catch(error => {
        this.rankedRoomCollisionMaskError = error;
        console.error("No se pudo preparar la máscara exacta de colisiones Ranked.", error);
        const prompt = $("#ranked-room-prompt");
        if (prompt) prompt.textContent = "No se pudieron cargar las colisiones Ranked. Recarga para volver a intentarlo.";
      });
  }

  ensurePokedexRoomCollisionMask() {
    if (this.pokedexRoomCollisionMask || this.pokedexRoomCollisionMaskPromise || this.pokedexRoomCollisionMaskError) return;
    this.pokedexRoomCollisionMaskPromise = loadPokedexRoomCollisionMask()
      .then(mask => {
        this.pokedexRoomCollisionMask = mask;
      })
      .catch(error => {
        this.pokedexRoomCollisionMaskError = error;
        console.error("No se pudo preparar la máscara exacta de colisiones del Centro Pokédex.", error);
        const prompt = $("#pokedex-room-prompt");
        if (prompt) prompt.textContent = "No se pudieron cargar las colisiones del Centro. Recarga para volver a intentarlo.";
      });
  }

  handleChestWorldPointer(event) {
    if (this.currentPage !== "chests" || this.chestConfirmDialog.open || !this.chestRevealPortal.hidden) return false;
    const scene = event.target.closest(".treasure-room-scene");
    if (!scene || event.target.closest("[data-chest]")) return false;
    const map = scene.querySelector(".treasure-room-map");
    const bounds = map?.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return false;
    this.chestMoveTarget = {
      x: Math.max(0.04, Math.min(0.96, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0.08, Math.min(0.9, (event.clientY - bounds.top) / bounds.height))
    };
    return true;
  }

  handleRankedRoomPointer(event) {
    if (this.currentPage !== "ranked" || $("#progression-content .ranked-room-info-dialog")?.open) return false;
    const scene = event.target.closest(".ranked-room-scene");
    if (!scene || event.target.closest(".ranked-room-interactable")) return false;
    const map = scene.querySelector(".ranked-room-map");
    const bounds = map?.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return false;
    this.rankedMoveTarget = {
      x: Math.max(0.04, Math.min(0.96, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0.04, Math.min(0.96, (event.clientY - bounds.top) / bounds.height))
    };
    return true;
  }

  handlePokedexRoomPointer(event) {
    if (this.currentPage !== "collection" || this.pokedexTerminalOpen
      || $("#progression-content .pokedex-room-info-dialog")?.open) return false;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest(".pokedex-room-interactable, .pokedex-center-hud, .pokedex-room-terminal, button, a")) return false;
    const scene = target.closest(".pokedex-room-scene");
    if (!scene) return false;
    const map = scene.querySelector(".pokedex-room-map");
    const bounds = map?.getBoundingClientRect();
    if (!bounds?.width || !bounds.height) return false;
    this.pokedexRoomMoveTarget = {
      x: Math.max(0.06, Math.min(0.94, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0.12, Math.min(0.96, (event.clientY - bounds.top) / bounds.height))
    };
    return true;
  }

  isRoomPositionWalkable(mask, x, y, radiusX, radiusYTop, radiusYBottom = radiusYTop) {
    if (!mask || x < radiusX || x > 1 - radiusX ||
        y < radiusYTop || y > 1 - radiusYBottom) return false;
    const left = Math.max(0, Math.floor((x - radiusX) * mask.width));
    const right = Math.min(mask.width, Math.ceil((x + radiusX) * mask.width));
    const top = Math.max(0, Math.floor((y - radiusYTop) * mask.height));
    const bottom = Math.min(mask.height, Math.ceil((y + radiusYBottom) * mask.height));
    const { stride, summedArea } = mask;
    const collisionCount = summedArea[bottom * stride + right]
      - summedArea[top * stride + right]
      - summedArea[bottom * stride + left]
      + summedArea[top * stride + left];
    if (collisionCount > 0) return false;
    return !(mask.collisionAreas || []).some(area =>
      x + radiusX > area.left && x - radiusX < area.right &&
      y + radiusYBottom > area.top && y - radiusYTop < area.bottom
    );
  }

  isChestRoomGateRevealed() {
    const tower = this.service.profile.tower || {};
    return (tower.hoopaDefeated || Number(this.service.profile.hoopaIsland?.bossDefeats) >= 3)
      && !tower.completed;
  }

  isChestRoomGateReady() {
    const tower = this.service.profile.tower || {};
    return this.isChestRoomGateRevealed() && tower.gengarDefeated === true;
  }

  isChestRoomGateTouchPosition(x, y, radiusX, radiusYTop, radiusYBottom) {
    const insideGateWidth = x - radiusX >= 0.445 && x + radiusX <= 0.555;
    const touchesGateWall = y - radiusYTop <= 0.215 && y + radiusYBottom >= 0.16;
    return this.isChestRoomGateReady() && insideGateWidth && touchesGateWall;
  }

  async animateChestTowerGateApproach() {
    const scene = $("#progression-content .treasure-room-scene");
    const map = scene?.querySelector(".treasure-room-map");
    const player = map?.querySelector(".treasure-room-player");
    if (!scene || !map || !player) {
      throw new Error("No se encontró la sala de cofres para iniciar la animación de entrada.");
    }
    this.stopChestWorldMovement();
    const reducedMotion = this.preferences.reducedMotion ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reducedMotion ? 250 : 1450;
    const targetZoom = Math.max(this.chestCamera.zoom, 1.34);
    const maxCameraY = Math.max(0, (map.offsetHeight * targetZoom - scene.clientHeight) / 2);
    const targetCameraY = Math.max(-maxCameraY, Math.min(maxCameraY,
      (0.5 - 0.2) * map.offsetHeight * targetZoom));
    map.classList.add("is-entering-tower");
    map.style.transition = `transform ${duration}ms ease-in-out`;
    map.style.setProperty("--camera-zoom", targetZoom.toFixed(3));
    map.style.setProperty("--camera-x", "0px");
    map.style.setProperty("--camera-y", `${targetCameraY.toFixed(1)}px`);
    player.style.transition = `left ${duration}ms ease-in-out, top ${duration}ms ease-in-out`;
    player.classList.add("is-moving");
    const companions = [...map.querySelectorAll(".treasure-room-party-member")];
    companions.forEach((companion, index) => {
      companion.style.transition = `left ${duration}ms ease-in-out, top ${duration}ms ease-in-out`;
      companion.style.left = index === 0 ? "46%" : "54%";
      companion.style.top = "19%";
      companion.classList.add("is-approaching-gate");
    });
    await new Promise(resolve => {
      requestAnimationFrame(() => {
        player.style.left = "50%";
        player.style.top = "18%";
        window.setTimeout(resolve, duration + 80);
      });
    });
    player.classList.remove("is-moving");
    return this.onEnterTowerGate();
  }

  updateChestWorldMovement(timestamp) {
    if (this.currentPage !== "chests" || $("#progression-screen").hidden) {
      this.stopChestWorldMovement();
      return;
    }
    const scene = $("#progression-content .treasure-room-scene");
    const map = scene?.querySelector(".treasure-room-map");
    const player = scene?.querySelector(".treasure-room-player");
    if (!scene || !map || !player) {
      this.chestMovementFrame = window.requestAnimationFrame(time => this.updateChestWorldMovement(time));
      return;
    }
    if (!this.chestRoomCollisionMask) {
      const prompt = $("#treasure-room-prompt");
      const message = this.chestRoomCollisionMaskError
        ? "No se pudieron cargar las colisiones de la sala. Recarga para volver a intentarlo."
        : "Cargando colisiones de la sala...";
      if (prompt && prompt.textContent !== message) prompt.textContent = message;
      this.chestMovementFrame = window.requestAnimationFrame(time => this.updateChestWorldMovement(time));
      return;
    }

    const viewportBounds = scene.getBoundingClientRect();
    const bounds = map.getBoundingClientRect();
    const playerBounds = player.getBoundingClientRect();
    const delta = this.chestMovementLastFrame
      ? Math.min((timestamp - this.chestMovementLastFrame) / 1000, 0.05)
      : 0;
    this.chestMovementLastFrame = timestamp;
    const chestTowerOverlayOpen = Boolean($("#tower-screen.chest-room-event:not([hidden])"));
    const blocked = this.chestConfirmDialog.open || !this.chestRevealPortal.hidden || chestTowerOverlayOpen;
    if (blocked) {
      this.chestHeldKeys.clear();
      this.chestMoveTarget = null;
    }

    let dx = Number(this.chestHeldKeys.has("ArrowRight") || this.chestHeldKeys.has("KeyD"))
      - Number(this.chestHeldKeys.has("ArrowLeft") || this.chestHeldKeys.has("KeyA"));
    let dy = Number(this.chestHeldKeys.has("ArrowDown") || this.chestHeldKeys.has("KeyS"))
      - Number(this.chestHeldKeys.has("ArrowUp") || this.chestHeldKeys.has("KeyW"));
    let moving = false;
    let towerGateTouched = false;
    if (!blocked && (dx || dy)) {
      const length = Math.hypot(dx, dy);
      dx /= length;
      dy /= length;
    } else if (!blocked && this.chestMoveTarget) {
      dx = (this.chestMoveTarget.x - this.chestPlayer.x) * bounds.width;
      dy = (this.chestMoveTarget.y - this.chestPlayer.y) * bounds.height;
      const distance = Math.hypot(dx, dy);
      if (distance <= 8) {
        this.chestMoveTarget = null;
        dx = 0;
        dy = 0;
      } else {
        dx /= distance;
        dy /= distance;
      }
    }
    if (!blocked && (dx || dy)) {
      this.chestFacing = ((Math.round((Math.PI / 2 - Math.atan2(dy, dx)) / (Math.PI / 4)) % 8) + 8) % 8;
      const speed = 190 * delta;
      const radiusX = playerBounds.width / (2 * bounds.width);
      const previousX = this.chestPlayer.x;
      const previousY = this.chestPlayer.y;
      const anchorY = bounds.top + previousY * bounds.height;
      const radiusYTop = Math.max(0, (anchorY - playerBounds.top) / bounds.height);
      const radiusYBottom = Math.max(0, (playerBounds.bottom - anchorY) / bounds.height);
      const nextX = previousX + dx * speed / bounds.width;
      const nextY = previousY + dy * speed / bounds.height;
      let blockedX = false;
      let blockedY = false;
      if (dx) {
        if (this.isRoomPositionWalkable(this.chestRoomCollisionMask, nextX, previousY, radiusX, radiusYTop, radiusYBottom)) {
          this.chestPlayer.x = nextX;
        } else {
          blockedX = true;
          towerGateTouched = this.isChestRoomGateTouchPosition(nextX, previousY, radiusX, radiusYTop, radiusYBottom);
        }
      }
      if (dy) {
        if (this.isRoomPositionWalkable(this.chestRoomCollisionMask, this.chestPlayer.x, nextY, radiusX, radiusYTop, radiusYBottom)) {
          this.chestPlayer.y = nextY;
        } else {
          blockedY = true;
          towerGateTouched = towerGateTouched ||
            this.isChestRoomGateTouchPosition(this.chestPlayer.x, nextY, radiusX, radiusYTop, radiusYBottom);
        }
      }
      moving = this.chestPlayer.x !== previousX || this.chestPlayer.y !== previousY;
      if (this.chestMoveTarget && !moving && (blockedX || blockedY)) this.chestMoveTarget = null;
    }

    player.style.left = `${this.chestPlayer.x * 100}%`;
    player.style.top = `${this.chestPlayer.y * 100}%`;
    player.classList.toggle("is-moving", moving);
    this.drawTrainerWorldSprite(player, moving ? "walk" : "idle", this.chestFacing, timestamp);

    const targetZoom = Math.min(1.36, Math.max(1.18, 1.34 - viewportBounds.width / 10000));
    const zoomEase = this.chestCamera.initialized ? 1 - Math.exp(-delta * 7) : 1;
    this.chestCamera.zoom += (targetZoom - this.chestCamera.zoom) * zoomEase;
    const maxCameraX = Math.max(0, (map.offsetWidth * this.chestCamera.zoom - viewportBounds.width) / 2);
    const maxCameraY = Math.max(0, (map.offsetHeight * this.chestCamera.zoom - viewportBounds.height) / 2);
    const targetCameraX = Math.max(-maxCameraX, Math.min(maxCameraX,
      (0.5 - this.chestPlayer.x) * map.offsetWidth * this.chestCamera.zoom));
    const targetCameraY = Math.max(-maxCameraY, Math.min(maxCameraY,
      (0.5 - this.chestPlayer.y) * map.offsetHeight * this.chestCamera.zoom));
    this.chestCamera.x += (targetCameraX - this.chestCamera.x) * zoomEase;
    this.chestCamera.y += (targetCameraY - this.chestCamera.y) * zoomEase;
    this.chestCamera.initialized = true;
    map.style.setProperty("--camera-zoom", this.chestCamera.zoom.toFixed(3));
    map.style.setProperty("--camera-x", `${this.chestCamera.x.toFixed(1)}px`);
    map.style.setProperty("--camera-y", `${this.chestCamera.y.toFixed(1)}px`);

    const updatedBounds = map.getBoundingClientRect();
    const updatedPlayerBounds = player.getBoundingClientRect();
    const playerX = updatedPlayerBounds.left + updatedPlayerBounds.width / 2;
    const playerY = updatedPlayerBounds.top + updatedPlayerBounds.height / 2;
    const reach = Math.min(updatedBounds.width, updatedBounds.height) * 0.22;
    let nearestChest = null;
    let nearestDistance = reach;
    const chestButtons = [...scene.querySelectorAll(".treasure-chest-hitbox")];
    for (const button of chestButtons) {
      const chestBounds = button.getBoundingClientRect();
      const distance = Math.hypot(
        playerX - (chestBounds.left + chestBounds.width / 2),
        playerY - (chestBounds.top + chestBounds.height / 2)
      );
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestChest = button;
      }
    }
    for (const button of chestButtons) button.classList.toggle("is-near", button === nearestChest);
    this.chestNearbyId = nearestChest?.dataset.chest || null;
    const prompt = $("#treasure-room-prompt");
    const towerGateNear = this.isChestRoomGateRevealed() &&
      Math.abs(this.chestPlayer.x - 0.5) <= 0.07 && this.chestPlayer.y <= 0.28;
    const towerGateReady = towerGateNear && this.isChestRoomGateReady();
    const promptText = towerGateNear
      ? towerGateReady
        ? "La compuerta está abierta · toca la pared invisible para entrar a la Torre."
        : "La compuerta tiembla · derrota a los 15 Pokémon espectrales para cruzar."
      : nearestChest
        ? `Pulsa E para abrir ${CHESTS.find(chest => chest.id === this.chestNearbyId)?.name || "el cofre"}.`
        : "WASD / flechas para moverte · clic en el suelo para caminar.";
    if (prompt && prompt.textContent !== promptText) prompt.textContent = promptText;

    if (towerGateTouched && !this.chestGateTransitionStarted) {
      this.chestGateTransitionStarted = true;
      this.animateChestTowerGateApproach().catch(error => {
        console.error("No se pudo completar la entrada a la Torre.", error);
        this.chestGateTransitionStarted = false;
        map.classList.remove("is-entering-tower");
        map.style.transition = "";
        player.style.transition = "";
        map.querySelectorAll(".treasure-room-party-member").forEach((companion, index) => {
          companion.style.transition = "";
          companion.style.left = index === 0 ? "43%" : "57%";
          companion.style.top = "75%";
          companion.classList.remove("is-approaching-gate");
        });
        this.showAlert(error.message || "No se pudo entrar a la Torre. Inténtalo otra vez.", true);
        this.startChestWorldMovement();
      });
      return;
    }

    this.chestMovementFrame = window.requestAnimationFrame(time => this.updateChestWorldMovement(time));
  }

  startRankedRoomMovement() {
    this.rankedHeldKeys.clear();
    this.rankedMovementLastFrame = 0;
    if (!this.rankedMovementFrame) {
      this.rankedMovementFrame = window.requestAnimationFrame(timestamp => this.updateRankedRoomMovement(timestamp));
    }
  }

  stopRankedRoomMovement() {
    if (this.rankedMovementFrame) window.cancelAnimationFrame(this.rankedMovementFrame);
    this.rankedMovementFrame = 0;
    this.rankedMovementLastFrame = 0;
    this.rankedHeldKeys.clear();
    this.rankedMoveTarget = null;
    this.rankedNearbyOption = null;
    document.querySelectorAll(".ranked-room-interactable.is-near").forEach(button => button.classList.remove("is-near"));
  }

  updateRankedRoomMovement(timestamp) {
    if (this.currentPage !== "ranked" || $("#progression-screen").hidden) {
      this.stopRankedRoomMovement();
      return;
    }
    const scene = $("#progression-content .ranked-room-scene");
    const map = scene?.querySelector(".ranked-room-map");
    const player = scene?.querySelector(".ranked-room-player");
    if (!scene || !map || !player) {
      this.rankedMovementFrame = window.requestAnimationFrame(time => this.updateRankedRoomMovement(time));
      return;
    }
    if (!this.rankedRoomCollisionMask) {
      const prompt = $("#ranked-room-prompt");
      const message = this.rankedRoomCollisionMaskError
        ? "No se pudieron cargar las colisiones Ranked. Recarga para volver a intentarlo."
        : "Cargando colisiones de la sala Ranked...";
      if (prompt && prompt.textContent !== message) prompt.textContent = message;
      this.rankedMovementFrame = window.requestAnimationFrame(time => this.updateRankedRoomMovement(time));
      return;
    }

    const viewportBounds = scene.getBoundingClientRect();
    const bounds = map.getBoundingClientRect();
    const delta = this.rankedMovementLastFrame
      ? Math.min((timestamp - this.rankedMovementLastFrame) / 1000, 0.05)
      : 0;
    this.rankedMovementLastFrame = timestamp;
    const blocked = Boolean($("#progression-content .ranked-room-info-dialog")?.open);
    if (blocked) {
      this.rankedHeldKeys.clear();
      this.rankedMoveTarget = null;
    }

    let dx = Number(this.rankedHeldKeys.has("ArrowRight") || this.rankedHeldKeys.has("KeyD"))
      - Number(this.rankedHeldKeys.has("ArrowLeft") || this.rankedHeldKeys.has("KeyA"));
    let dy = Number(this.rankedHeldKeys.has("ArrowDown") || this.rankedHeldKeys.has("KeyS"))
      - Number(this.rankedHeldKeys.has("ArrowUp") || this.rankedHeldKeys.has("KeyW"));
    let moving = false;
    if (!blocked && (dx || dy)) {
      const length = Math.hypot(dx, dy);
      dx /= length;
      dy /= length;
    } else if (!blocked && this.rankedMoveTarget) {
      dx = (this.rankedMoveTarget.x - this.rankedPlayer.x) * bounds.width;
      dy = (this.rankedMoveTarget.y - this.rankedPlayer.y) * bounds.height;
      const distance = Math.hypot(dx, dy);
      if (distance <= 8) {
        this.rankedMoveTarget = null;
        dx = 0;
        dy = 0;
      } else {
        dx /= distance;
        dy /= distance;
      }
    }
    if (!blocked && (dx || dy)) {
      this.rankedFacing = ((Math.round((Math.PI / 2 - Math.atan2(dy, dx)) / (Math.PI / 4)) % 8) + 8) % 8;
      const speed = 190 * delta;
      const playerBounds = player.getBoundingClientRect();
      const radiusX = playerBounds.width / (2 * bounds.width);
      const radiusY = playerBounds.height / (2 * bounds.height);
      const previousX = this.rankedPlayer.x;
      const previousY = this.rankedPlayer.y;
      const nextX = previousX + dx * speed / bounds.width;
      const nextY = previousY + dy * speed / bounds.height;
      let blockedX = false;
      let blockedY = false;
      if (dx) {
        if (this.isRoomPositionWalkable(this.rankedRoomCollisionMask, nextX, previousY, radiusX, radiusY)) {
          this.rankedPlayer.x = nextX;
        } else {
          blockedX = true;
        }
      }
      if (dy) {
        if (this.isRoomPositionWalkable(this.rankedRoomCollisionMask, this.rankedPlayer.x, nextY, radiusX, radiusY)) {
          this.rankedPlayer.y = nextY;
        } else {
          blockedY = true;
        }
      }
      moving = this.rankedPlayer.x !== previousX || this.rankedPlayer.y !== previousY;
      if (this.rankedMoveTarget && !moving && (blockedX || blockedY)) this.rankedMoveTarget = null;
    }

    player.style.left = `${this.rankedPlayer.x * 100}%`;
    player.style.top = `${this.rankedPlayer.y * 100}%`;
    player.classList.toggle("is-moving", moving);
    this.drawTrainerWorldSprite(player, moving ? "walk" : "idle", this.rankedFacing, timestamp);

    const targetZoom = Math.min(1.36, Math.max(1.18, 1.34 - viewportBounds.width / 10000));
    const zoomEase = this.rankedCamera.initialized ? 1 - Math.exp(-delta * 7) : 1;
    this.rankedCamera.zoom += (targetZoom - this.rankedCamera.zoom) * zoomEase;
    const cameraInsetX = map.offsetWidth * this.rankedCamera.zoom * 0.05;
    const cameraInsetY = map.offsetHeight * this.rankedCamera.zoom * 0.05;
    const maxCameraX = Math.max(0,
      (map.offsetWidth * this.rankedCamera.zoom - viewportBounds.width) / 2 - cameraInsetX);
    const maxCameraY = Math.max(0,
      (map.offsetHeight * this.rankedCamera.zoom - viewportBounds.height) / 2 - cameraInsetY);
    const targetCameraX = Math.max(-maxCameraX, Math.min(maxCameraX,
      (0.5 - this.rankedPlayer.x) * map.offsetWidth * this.rankedCamera.zoom));
    const targetCameraY = Math.max(-maxCameraY, Math.min(maxCameraY,
      (0.5 - this.rankedPlayer.y) * map.offsetHeight * this.rankedCamera.zoom));
    this.rankedCamera.x += (targetCameraX - this.rankedCamera.x) * zoomEase;
    this.rankedCamera.y += (targetCameraY - this.rankedCamera.y) * zoomEase;
    this.rankedCamera.initialized = true;
    map.style.setProperty("--camera-zoom", this.rankedCamera.zoom.toFixed(3));
    map.style.setProperty("--camera-x", `${this.rankedCamera.x.toFixed(1)}px`);
    map.style.setProperty("--camera-y", `${this.rankedCamera.y.toFixed(1)}px`);

    const updatedBounds = map.getBoundingClientRect();
    const playerX = updatedBounds.left + this.rankedPlayer.x * updatedBounds.width;
    const playerY = updatedBounds.top + this.rankedPlayer.y * updatedBounds.height;
    const reach = Math.min(updatedBounds.width, updatedBounds.height) * 0.15;
    let nearestOption = null;
    let nearestDistance = reach;
    const interactables = [...scene.querySelectorAll(".ranked-room-interactable")];
    for (const button of interactables) {
      const buttonBounds = button.getBoundingClientRect();
      const distance = Math.hypot(
        playerX - (buttonBounds.left + buttonBounds.width / 2),
        playerY - (buttonBounds.top + buttonBounds.height / 2)
      );
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestOption = button;
      }
    }
    for (const button of interactables) button.classList.toggle("is-near", button === nearestOption);
    this.rankedNearbyOption = nearestOption;
    const prompt = $("#ranked-room-prompt");
    const promptText = nearestOption
      ? `Pulsa E para ${nearestOption.dataset.interactionLabel || "interactuar"}.`
      : "WASD / flechas para moverte · clic en el suelo para caminar.";
    if (prompt && prompt.textContent !== promptText) prompt.textContent = promptText;

    this.rankedMovementFrame = window.requestAnimationFrame(time => this.updateRankedRoomMovement(time));
  }

  startPokedexRoomMovement() {
    this.pokedexRoomHeldKeys.clear();
    this.pokedexRoomMovementLastFrame = 0;
    if (!this.pokedexRoomMovementFrame) {
      this.pokedexRoomMovementFrame = window.requestAnimationFrame(timestamp => this.updatePokedexRoomMovement(timestamp));
    }
  }

  stopPokedexRoomMovement() {
    if (this.pokedexRoomMovementFrame) window.cancelAnimationFrame(this.pokedexRoomMovementFrame);
    this.pokedexRoomMovementFrame = 0;
    this.pokedexRoomMovementLastFrame = 0;
    this.pokedexRoomHeldKeys.clear();
    this.pokedexRoomMoveTarget = null;
    this.pokedexNearbyOption = null;
    document.querySelectorAll(".pokedex-room-interactable.is-near").forEach(button => button.classList.remove("is-near"));
  }

  updatePokedexRoomMovement(timestamp) {
    if (this.currentPage !== "collection" || $("#progression-screen").hidden) {
      this.stopPokedexRoomMovement();
      return;
    }
    const scene = $("#progression-content .pokedex-room-scene");
    const map = scene?.querySelector(".pokedex-room-map");
    const player = scene?.querySelector(".pokedex-room-player");
    if (!scene || !map || !player) {
      this.pokedexRoomMovementFrame = window.requestAnimationFrame(time => this.updatePokedexRoomMovement(time));
      return;
    }
    if (!this.pokedexRoomCollisionMask) {
      const prompt = $("#pokedex-room-prompt");
      const message = this.pokedexRoomCollisionMaskError
        ? "No se pudieron cargar las colisiones del Centro. Recarga para volver a intentarlo."
        : "Cargando colisiones del Centro Pokédex...";
      if (prompt && prompt.textContent !== message) prompt.textContent = message;
      this.pokedexRoomHeldKeys.clear();
      this.pokedexRoomMoveTarget = null;
      this.pokedexRoomMovementFrame = window.requestAnimationFrame(time => this.updatePokedexRoomMovement(time));
      return;
    }

    const viewportBounds = scene.getBoundingClientRect();
    const bounds = map.getBoundingClientRect();
    const delta = this.pokedexRoomMovementLastFrame
      ? Math.min((timestamp - this.pokedexRoomMovementLastFrame) / 1000, 0.05)
      : 0;
    this.pokedexRoomMovementLastFrame = timestamp;
    const infoDialogOpen = Boolean($("#progression-content .pokedex-room-info-dialog")?.open);
    const blocked = this.pokedexTerminalOpen || infoDialogOpen;
    if (blocked) {
      this.pokedexRoomHeldKeys.clear();
      this.pokedexRoomMoveTarget = null;
    }

    let dx = Number(this.pokedexRoomHeldKeys.has("ArrowRight") || this.pokedexRoomHeldKeys.has("KeyD"))
      - Number(this.pokedexRoomHeldKeys.has("ArrowLeft") || this.pokedexRoomHeldKeys.has("KeyA"));
    let dy = Number(this.pokedexRoomHeldKeys.has("ArrowDown") || this.pokedexRoomHeldKeys.has("KeyS"))
      - Number(this.pokedexRoomHeldKeys.has("ArrowUp") || this.pokedexRoomHeldKeys.has("KeyW"));
    let moving = false;
    if (!blocked && (dx || dy)) {
      const length = Math.hypot(dx, dy);
      dx /= length;
      dy /= length;
    } else if (!blocked && this.pokedexRoomMoveTarget) {
      dx = (this.pokedexRoomMoveTarget.x - this.pokedexRoomPlayer.x) * bounds.width;
      dy = (this.pokedexRoomMoveTarget.y - this.pokedexRoomPlayer.y) * bounds.height;
      const distance = Math.hypot(dx, dy);
      if (distance <= 8) {
        this.pokedexRoomMoveTarget = null;
        dx = 0;
        dy = 0;
      } else {
        dx /= distance;
        dy /= distance;
      }
    }
    if (!blocked && (dx || dy)) {
      this.pokedexRoomFacing = ((Math.round((Math.PI / 2 - Math.atan2(dy, dx)) / (Math.PI / 4)) % 8) + 8) % 8;
      const speed = 180 * delta;
      const radiusX = 22 / POKEDEX_ROOM_WIDTH;
      const radiusY = 18 / POKEDEX_ROOM_HEIGHT;
      const previousX = this.pokedexRoomPlayer.x;
      const previousY = this.pokedexRoomPlayer.y;
      const nextX = previousX + dx * speed / bounds.width;
      const nextY = previousY + dy * speed / bounds.height;
      let blockedX = false;
      let blockedY = false;
      if (dx) {
        if (this.isRoomPositionWalkable(this.pokedexRoomCollisionMask, nextX, previousY, radiusX, radiusY)) {
          this.pokedexRoomPlayer.x = nextX;
        } else {
          blockedX = true;
        }
      }
      if (dy) {
        if (this.isRoomPositionWalkable(this.pokedexRoomCollisionMask, this.pokedexRoomPlayer.x, nextY, radiusX, radiusY)) {
          this.pokedexRoomPlayer.y = nextY;
        } else {
          blockedY = true;
        }
      }
      moving = this.pokedexRoomPlayer.x !== previousX || this.pokedexRoomPlayer.y !== previousY;
      if (this.pokedexRoomMoveTarget && !moving && (blockedX || blockedY)) this.pokedexRoomMoveTarget = null;
    }

    player.style.left = `${this.pokedexRoomPlayer.x * 100}%`;
    player.style.top = `${this.pokedexRoomPlayer.y * 100}%`;
    player.classList.toggle("is-moving", moving);
    this.drawTrainerWorldSprite(player, moving ? "walk" : "idle", this.pokedexRoomFacing, timestamp);

    const zoom = 1;
    const zoomEase = this.pokedexRoomCamera.initialized ? 1 - Math.exp(-delta * 7) : 1;
    this.pokedexRoomCamera.zoom += (zoom - this.pokedexRoomCamera.zoom) * zoomEase;
    const maxCameraX = Math.max(0, (map.offsetWidth * this.pokedexRoomCamera.zoom - viewportBounds.width) / 2);
    const maxCameraY = Math.max(0, (map.offsetHeight * this.pokedexRoomCamera.zoom - viewportBounds.height) / 2);
    const targetCameraX = Math.max(-maxCameraX, Math.min(maxCameraX,
      (0.5 - this.pokedexRoomPlayer.x) * map.offsetWidth * this.pokedexRoomCamera.zoom));
    const targetCameraY = Math.max(-maxCameraY, Math.min(maxCameraY,
      (0.5 - this.pokedexRoomPlayer.y) * map.offsetHeight * this.pokedexRoomCamera.zoom));
    this.pokedexRoomCamera.x += (targetCameraX - this.pokedexRoomCamera.x) * zoomEase;
    this.pokedexRoomCamera.y += (targetCameraY - this.pokedexRoomCamera.y) * zoomEase;
    this.pokedexRoomCamera.initialized = true;
    map.style.setProperty("--camera-zoom", this.pokedexRoomCamera.zoom.toFixed(3));
    map.style.setProperty("--camera-x", `${this.pokedexRoomCamera.x.toFixed(1)}px`);
    map.style.setProperty("--camera-y", `${this.pokedexRoomCamera.y.toFixed(1)}px`);

    const updatedBounds = map.getBoundingClientRect();
    const playerX = updatedBounds.left + this.pokedexRoomPlayer.x * updatedBounds.width;
    const playerY = updatedBounds.top + this.pokedexRoomPlayer.y * updatedBounds.height;
    const reach = Math.min(updatedBounds.width, updatedBounds.height) * 0.15;
    let nearestOption = null;
    let nearestDistance = reach;
    const interactables = [...scene.querySelectorAll(".pokedex-room-interactable")];
    for (const button of interactables) {
      const buttonBounds = button.getBoundingClientRect();
      const distance = Math.hypot(
        playerX - (buttonBounds.left + buttonBounds.width / 2),
        playerY - (buttonBounds.top + buttonBounds.height / 2)
      );
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestOption = button;
      }
    }
    for (const button of interactables) button.classList.toggle("is-near", button === nearestOption);
    this.pokedexNearbyOption = nearestOption;
    const prompt = $("#pokedex-room-prompt");
    const promptText = blocked
      ? this.pokedexTerminalOpen
        ? "Terminal abierto · pulsa Esc para volver a la sala."
        : "Ficha abierta · pulsa Esc para volver a la sala."
      : nearestOption
        ? `Pulsa E para ${nearestOption.dataset.interactionLabel || "interactuar"}.`
        : "WASD / flechas para moverte · clic en el suelo para caminar.";
    if (prompt && prompt.textContent !== promptText) prompt.textContent = promptText;

    this.pokedexRoomMovementFrame = window.requestAnimationFrame(time => this.updatePokedexRoomMovement(time));
  }

  async runAction(action, message = "Guardando tu progreso...") {
    try {
      await this.onLoading(message, action);
    } catch (error) {
      console.error("No se pudo completar la acción de progreso.", error);
      this.showAlert(error.message || "No se pudo guardar el cambio. Inténtalo de nuevo.", true);
    }
  }

  openChestConfirmation(chestId) {
    if (this.chestOpeningInProgress || this.lastChestResult) return;
    const chest = CHESTS.find(item => item.id === chestId);
    if (!chest) {
      this.showAlert("No se encontró el cofre seleccionado.", true);
      return;
    }

    const balance = this.service.profile.wallet.balance;
    const unlimitedOpening = this.service.profile.unlimitedChestOpenings;
    const freeOpening = unlimitedOpening || this.service.profile.freeChestOpenings > 0;
    const missing = Math.max(0, chest.price - balance);
    const canAfford = freeOpening || missing === 0;
    const odds = Object.entries(chest.odds)
      .filter(([, chance]) => chance > 0)
      .map(([rarity, chance]) => `<span style="--rarity-color:${RARITIES[rarity].color}"><i></i>${escapeHtml(RARITIES[rarity].name)}<b>${chance}%</b></span>`)
      .join("");

    this.pendingChestId = chest.id;
    $("#chest-confirm-title").textContent = chest.name;
    $("#chest-confirm-copy").textContent = unlimitedOpening
      ? "¿Quieres abrir este cofre gratis? Tienes aperturas ilimitadas y no gastarás monedas."
      : freeOpening
      ? "¿Quieres usar una apertura gratuita para abrir este cofre? No gastarás monedas."
      : `¿Quieres gastar ${chest.price.toLocaleString("es-ES")} monedas para abrir este cofre? La compra no se puede deshacer.`;
    $("#chest-confirm-price").innerHTML = freeOpening ? "GRATIS" : coinMarkup(chest.price);
    $("#chest-confirm-balance").innerHTML = coinMarkup(balance);
    $("#chest-confirm-odds").innerHTML = odds;
    $("#chest-confirm-status").textContent = unlimitedOpening
      ? "Aperturas ilimitadas activas para este perfil."
      : freeOpening
      ? `Tienes ${this.service.profile.freeChestOpenings} aperturas gratuitas disponibles.`
      : canAfford
      ? "Tienes monedas suficientes para abrirlo."
      : `Te faltan ${missing.toLocaleString("es-ES")} monedas.`;
    $("#chest-confirm-status").classList.toggle("is-insufficient", !canAfford);

    const confirmButton = $("#chest-confirm-submit");
    confirmButton.disabled = !canAfford;
    confirmButton.textContent = freeOpening
      ? "ABRIR GRATIS"
      : canAfford
      ? "CONFIRMAR Y ABRIR"
      : "MONEDAS INSUFICIENTES";

    if (!this.chestConfirmDialog.open) this.chestConfirmDialog.showModal();
  }

  async openChest(chestId, button) {
    if (this.chestOpeningInProgress || this.lastChestResult) return;
    this.chestOpeningInProgress = true;
    button.disabled = true;
    await this.runAction(async () => {
      if (!this.chestOperationIds.has(chestId)) {
        this.chestOperationIds.set(chestId, this.makeOperationId());
      }
      const operationId = this.chestOperationIds.get(chestId);
      this.chestRevealSkipped = false;
      this.lastChestResult = await this.service.openChest(chestId, operationId);
      this.chestRouletteItems = this.createChestRouletteItems(this.lastChestResult.pokemon);
      this.chestRevealComplete = this.preferences.reducedMotion
        || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.chestRevealNeedsFocus = true;
      this.chestOperationIds.delete(chestId);
      this.render();
    }, "Abriendo tu cofre...");
    if (!this.lastChestResult) this.chestOpeningInProgress = false;
    if (button.isConnected) button.disabled = false;
  }

  async handleClick(event) {
    const pageButton = event.target.closest("[data-progress-page]");
    if (pageButton) {
      this.open(pageButton.dataset.progressPage);
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, pokemon, chest, type } = button.dataset;
    if (action === "open-tower-portal") {
      this.onOpenTower();
      return;
    }
    if (action === "exit-ranked-room") {
      this.open("home");
      return;
    }
    if (action === "exit-pokedex-room") {
      this.open("home");
      return;
    }
    if (action === "open-pokedex-terminal") {
      this.openPokedexTerminal();
      return;
    }
    if (action === "open-pokedex-stats") {
      this.openPokedexStats();
      return;
    }
    if (action === "open-pokedex-selector") {
      this.openPokedexStats("pokemon");
      return;
    }
    if (action === "open-pokemon-research") {
      this.openPokemonResearch(pokemon);
      return;
    }
    if (action === "open-pokedex-type") {
      if (!type) {
        this.showAlert("No se pudo identificar el tipo de Pokémon.", true);
        return;
      }
      this.collectionSearch = type;
      this.collectionVisibleLimit = 60;
      this.pokedexTerminalOpen = true;
      this.render();
      this.openPokedexTerminal();
      return;
    }
    if (action === "open-profile-page") {
      this.open("profile");
      return;
    }
    if (action === "close-pokedex-terminal") {
      this.closePokedexTerminal();
      return;
    }
    if (action === "close-pokedex-room-info") {
      button.closest(".pokedex-room-info-dialog")?.close();
      return;
    }
    if (action === "pokedex-stats-next") {
      this.pokedexStatsStage = "pokemon";
      this.renderPokedexStatsDialog();
      return;
    }
    if (action === "pokedex-stats-back") {
      this.pokedexStatsStage = button.dataset.statsStage || "summary";
      this.renderPokedexStatsDialog();
      return;
    }
    if (action === "select-hologram-pokemon") {
      this.selectHologramPokemon(pokemon);
      return;
    }
    if (action === "pokedex-room-info") {
      this.openPokedexRoomInfo(button.dataset.roomOption);
      return;
    }
    if (action === "ranked-room-info") {
      this.openRankedRoomInfo(button.dataset.rankedOption);
      return;
    }
    if (action === "close-ranked-room-info") {
      button.closest(".ranked-room-info-dialog")?.close();
      return;
    }
    if (action === "confirm-chest" || action === "open-chest") {
      this.openChestConfirmation(chest);
      return;
    }
    if (action === "exit-chest-room") {
      this.open("home");
      return;
    }
    if (action === "cancel-chest-confirm") {
      this.chestConfirmDialog.close();
      return;
    }
    if (action === "confirm-open-chest") {
      if (this.chestOpeningInProgress || this.lastChestResult) return;
      const chestId = this.pendingChestId;
      const selectedChest = CHESTS.find(item => item.id === chestId);
      if (!selectedChest) {
        this.chestConfirmDialog.close();
        this.showAlert("No se encontró el cofre seleccionado.", true);
        return;
      }
      if (!this.service.profile.unlimitedChestOpenings
        && this.service.profile.freeChestOpenings <= 0
        && this.service.profile.wallet.balance < selectedChest.price) {
        this.openChestConfirmation(chestId);
        return;
      }
      this.chestConfirmDialog.close();
      await this.openChest(chestId, button);
      return;
    }
    if (action === "toggle-sound") {
      const soundVolume = this.preferences.soundVolume === 0 ? this.lastNonZeroSoundVolume : 0;
      this.updateSoundVolume(soundVolume);
      const saved = this.persistPreferences();
      this.render();
      if (saved)       this.showAlert(soundVolume === 0 ? "Audio silenciado." : "Audio activado.");
      return;
    }
    if (action === "load-more-collection") {
      this.collectionVisibleLimit += 60;
      this.render();
      return;
    }
    if (action === "open-online") {
      this.onStartOnline();
      return;
    }
    if (action === "open-boat") {
      this.onStartBoat();
      return;
    }
    if (action === "close-upgrade") {
      this.upgradeDialog.close();
      return;
    }
    if (action === "edit-moves") {
      this.openMoveBuildDialog(pokemon);
      return;
    }
    if (action === "start-ranked") {
      $("#progression-content .ranked-room-info-dialog")?.close();
    }
    if (action === "skip-chest-animation") {
      this.finishChestRoulette(true);
      return;
    }
    if (action === "dismiss-chest-reveal") {
      this.dismissChestReveal();
      return;
    }
    button.disabled = true;
    await this.runAction(async () => {
      if (action === "select-pokemon") {
        await this.service.selectPokemon(pokemon);
        await this.onSelectPokemon(pokemon);
        this.render();
        this.showAlert(`${POKEMON[pokemon].name} seleccionado para tus combates.`);
      } else if (action === "favorite-pokemon") {
        await this.service.setFavorite(pokemon, !this.service.profile.collection.favorites.includes(pokemon));
        this.render();
      } else if (action === "set-avatar") {
        await this.service.setAvatar(pokemon);
        this.render();
      } else if (action === "upgrade-pokemon") {
        this.openUpgradeDialog(pokemon);
      } else if (action === "upgrade-pokemon-level") {
        if (!this.levelUpgradeOperationIds.has(pokemon)) {
          this.levelUpgradeOperationIds.set(pokemon, this.makeOperationId());
        }
        const operationId = this.levelUpgradeOperationIds.get(pokemon);
        const upgrade = await this.service.upgradePokemonLevel(pokemon, operationId);
        this.levelUpgradeOperationIds.delete(pokemon);
        this.render();
        const options = getMoveOptions(pokemon, this.service.profile.collection.unlocked[pokemon]);
        const names = upgrade.newlyUnlocked
          .map(id => options.find(option => option.id === id)?.name)
          .filter(Boolean);
        const unlockedCopy = names.length
          ? ` Nuevos movimientos: ${names.slice(0, 3).join(", ")}${names.length > 3 ? ` y ${names.length - 3} más` : ""}.`
          : "";
        this.showAlert(`${POKEMON[pokemon].name} ha alcanzado el nivel ${upgrade.level}.${unlockedCopy}`);
      } else if (action === "start-ranked") {
        await this.onStartRanked();
      } else if (action === "open-practice") {
        this.close();
        this.onOpenPractice();
      } else if (action === "toggle-reduced-motion") {
        const nextPreferences = { ...this.preferences, reducedMotion: !this.preferences.reducedMotion };
        this.preferences = nextPreferences;
        const saved = this.persistPreferences();
        this.applyPreferences();
        this.render();
        if (saved) this.showAlert(this.preferences.reducedMotion ? "Animaciones reducidas activadas." : "Animaciones completas activadas.");
      } else if (action === "toggle-screen-shake") {
        this.preferences = { ...this.preferences, disableScreenShake: !this.preferences.disableScreenShake };
        const saved = this.persistPreferences();
        this.render();
        if (saved) this.showAlert(this.preferences.disableScreenShake ? "Sacudidas de pantalla desactivadas." : "Sacudidas de pantalla activadas.");
      } else if (action === "toggle-fullscreen") {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
        this.render();
      }
    }, action === "open-chest" ? "Guardando y preparando el cofre..." : "Guardando tu progreso...");
    if (button.isConnected) button.disabled = false;
  }

  applyPreferences() {
    document.body.classList.toggle("reduce-motion", this.preferences.reducedMotion);
  }

  handlePreferenceInput(event) {
    if (event.target.matches("[data-collection-search]")) {
      const value = event.target.value;
      const cursorPosition = event.target.selectionStart;
      this.collectionSearch = value;
      this.collectionVisibleLimit = 60;
      this.render();
      const search = $("#progression-content [data-collection-search]");
      if (search) {
        search.focus({ preventScroll: true });
        if (cursorPosition !== null) search.setSelectionRange(cursorPosition, cursorPosition);
      }
      return;
    }
    if (event.target.id !== "game-sound-volume") return;
    const volume = Number(event.target.value);
    if (!Number.isFinite(volume)) return;
    this.updateSoundVolume(Math.min(100, Math.max(0, volume)));
    const output = $("#game-sound-volume-value");
    if (output) output.value = `${this.preferences.soundVolume}%`;
    const toggle = $("#game-sound-toggle");
    if (toggle) {
      toggle.textContent = this.preferences.soundVolume === 0 ? "ACTIVAR AUDIO" : "SILENCIAR AUDIO";
      toggle.setAttribute("aria-pressed", String(this.preferences.soundVolume > 0));
    }
  }

  handlePreferenceChange(event) {
    if (event.target.id === "game-sound-volume") this.persistPreferences();
  }

  updateSoundVolume(volume) {
    this.preferences = { ...this.preferences, soundVolume: volume };
    if (volume > 0) this.lastNonZeroSoundVolume = volume;
    this.onSoundVolumeChange(volume / 100);
  }

  persistPreferences() {
    try {
      globalThis.localStorage.setItem(UI_PREFERENCES_KEY, JSON.stringify(this.preferences));
      return true;
    } catch (error) {
      console.error("No se pudieron guardar los ajustes de interfaz.", error);
      this.showAlert("No se pudieron guardar los ajustes en este dispositivo.", true);
      return false;
    }
  }

  makeOperationId() {
    return globalThis.crypto && typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `ui-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }

  openPokemonContextMenu(event) {
    const card = event.target.closest(".collection-card[data-pokemon]");
    if (!card) return;
    event.preventDefault();
    const pokemonKey = card.dataset.pokemon;
    const record = this.service.profile.collection.unlocked[pokemonKey];
    if (!record) {
      this.showAlert("Ese Pokémon aún está bloqueado. Consigue un cofre para desbloquearlo.", true);
      return;
    }
    const pokemon = POKEMON[pokemonKey];
    const cost = this.service.getUpgradeCost(pokemonKey);
    this.contextMenu.innerHTML = `<b>${escapeHtml(pokemon.name)}</b>
      <button type="button" data-action="select-pokemon" data-pokemon="${pokemonKey}">ELEGIR PARA COMBATE</button>
      <button type="button" data-action="favorite-pokemon" data-pokemon="${pokemonKey}">${this.service.profile.collection.favorites.includes(pokemonKey) ? "QUITAR DE FAVORITOS" : "AÑADIR A FAVORITOS"}</button>
      <button type="button" data-action="set-avatar" data-pokemon="${pokemonKey}">USAR COMO AVATAR</button>
      <button type="button" data-action="upgrade-pokemon" data-pokemon="${pokemonKey}" ${cost === null ? "disabled" : ""}>${cost === null ? "POTENCIAL MÁXIMO" : `MEJORAR · ${coinMarkup(cost)}`}</button>`;
    this.contextMenu.hidden = false;
    const left = Math.min(event.clientX, window.innerWidth - 235);
    const top = Math.min(event.clientY, window.innerHeight - 190);
    this.contextMenu.style.left = `${Math.max(8, left)}px`;
    this.contextMenu.style.top = `${Math.max(8, top)}px`;
  }

  async handleSubmit(event) {
    if (event.target.id === "creator-code-form") {
      event.preventDefault();
      const form = event.target;
      const input = form.elements.creatorCode;
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      await this.runAction(async () => {
        const reward = await this.service.redeemCreatorCode(input.value);
        this.render();
        this.showAlert(reward.towerCeruledgeReset
          ? "Código canjeado: el progreso se reinició y la planta 19 quedó preparada para Ceruledge."
          : reward.towerCeruledgeLevel19
          ? "Código canjeado: estás de nuevo en la planta 19, preparado para Ceruledge."
          : reward.towerCeruledgeReady
          ? "Código canjeado: la compuerta está abierta y la planta 19 despejada. Sube las escaleras para enfrentarte a Ceruledge."
          : reward.unlimitedChestOpenings
          ? "Código canjeado: ahora puedes abrir cofres gratis ilimitadamente."
          : reward.unlimitedHoopaIslandAttempts
          ? "Código canjeado: ahora tienes intentos ilimitados para la Isla de Hoopa."
          : reward.pokemonKeys
          ? `Código canjeado: Eternatus y Lunala desbloqueados y maxeados (nivel ${reward.level}, potencial ${Math.round(reward.potential * 100)}%, ${reward.upgrades} mejoras).`
          : reward.freeChestOpenings
          ? `Código canjeado: ${reward.freeChestOpenings} aperturas gratis para cualquier cofre.`
          : reward.rank
          ? `Código canjeado: rango ${RANKS.find(rank => rank.id === reward.rank)?.name || "Élite"} · ${reward.elo} ELO.`
          : "Código canjeado correctamente.");
      }, "Canjeando código de creador...");
      if (submit.isConnected) submit.disabled = false;
      return;
    }
    if (event.target.id !== "username-form") return;
    event.preventDefault();
    const input = event.target.elements.username;
    await this.runAction(async () => {
      await this.service.setUsername(input.value);
      this.render();
      this.showAlert("Nombre de entrenador guardado en este perfil local.");
    }, "Guardando el nombre...");
  }

  async handleWelcomeSubmit(event) {
    if (event.target.id !== "welcome-form") return;
    event.preventDefault();
    const form = event.target;
    const input = form.elements.username;
    const starterPokemonKeys = this.service.canChooseStarter
      ? [...form.querySelectorAll('input[name="starter"]:checked')].map(control => control.value)
      : [];
    const error = $("#welcome-error");
    const submit = form.querySelector('[type="submit"]');
    error.hidden = true;
    if (this.service.canChooseStarter && starterPokemonKeys.length !== 3) {
      error.textContent = "Selecciona exactamente tres Pokémon para tu equipo inicial.";
      error.hidden = false;
      form.querySelector('input[name="starter"]:not(:checked)')?.focus();
      return;
    }
    submit.disabled = true;
    try {
      const trainerSkin = this.readWelcomeTrainerSkin();
      if (!this.isWelcomeTrainerSkinCustomized(trainerSkin)) {
        const trainerError = $("#onboarding-trainer-error");
        trainerError.textContent = "Personaliza al menos un rasgo del entrenador antes de comenzar.";
        trainerError.hidden = false;
        $("#welcome-dialog").close();
        this.showOnboardingTrainer();
        const onboardingDialog = $("#onboarding-dialog");
        if (!onboardingDialog.open) onboardingDialog.showModal();
        return;
      }
      this.welcomeTrainerSkin = trainerSkin;
      await this.onLoading("Guardando tu perfil...", () => this.service.createProfile(
        input.value,
        starterPokemonKeys,
        trainerSkin
      ));
      this.helper.setAvailable(true);
      await this.onSelectPokemon(this.service.profile.collection.selected);
      this.open("home");
      $("#welcome-dialog").close();
      $("#progression-content .world-map-point-practice").focus();
    } catch (saveError) {
      console.error("No se pudo crear el perfil de entrenador.", saveError);
      error.textContent = saveError.message || "No se pudo guardar el perfil. Inténtalo otra vez.";
      error.hidden = false;
      input.focus();
    } finally {
      submit.disabled = false;
    }
  }

  openUpgradeDialog(pokemonKey) {
    const record = this.service.profile.collection.unlocked[pokemonKey];
    if (!record) throw new Error("Desbloquea el Pokémon antes de mejorarlo.");
    const cost = this.service.getUpgradeCost(pokemonKey);
    if (cost === null) {
      this.showAlert(`${POKEMON[pokemonKey].name} ya alcanzó su potencial máximo.`);
      return;
    }
    const nextPotential = Math.min(1, Math.round((record.potential + 0.1) * 10) / 10);
    const before = getPokemonEffectiveStats(pokemonKey, record.potential);
    const after = getPokemonEffectiveStats(pokemonKey, nextPotential);
    $("#upgrade-dialog-content").innerHTML = `<form id="upgrade-confirmation-form" class="dialog-card upgrade-dialog-content" data-pokemon="${pokemonKey}">
      <header class="upgrade-dialog-heading"><div><small class="dialog-kicker">MEJORA DE POTENCIAL</small><h2 id="upgrade-dialog-title">Haz crecer a tu Pokémon</h2></div><button class="upgrade-close" type="button" data-action="close-upgrade" aria-label="Cerrar">×</button></header>
      <div class="upgrade-pokemon"><canvas width="96" height="96" data-pokemon="${pokemonKey}" aria-label="${escapeHtml(POKEMON[pokemonKey].name)}"></canvas><div><h3>${escapeHtml(POKEMON[pokemonKey].name)}</h3><p>El aumento se aplicará a sus estadísticas de combate y quedará guardado en tu colección.</p></div></div>
      <div class="upgrade-potential"><div class="upgrade-potential-line"><span>ACTUAL · ${Math.round(record.potential * 100)}%</span><b>DESPUÉS · ${Math.round(nextPotential * 100)}%</b></div><div class="upgrade-potential-track"><i style="width:${Math.round(nextPotential * 100)}%"></i></div></div>
      <div class="upgrade-stat-deltas">
        <div><small>VIDA</small><strong>${before.hp} <span>→</span> ${after.hp}</strong></div>
        <div><small>VELOCIDAD</small><strong>${before.speed} <span>→</span> ${after.speed}</strong></div>
        <div><small>ATAQUE</small><strong>${before.attack} <span>→</span> ${after.attack}</strong></div>
      </div>
      <p class="upgrade-price">COSTE · ${coinMarkup(cost)} MONEDAS</p>
      <p id="upgrade-error" class="dialog-error" role="alert" hidden></p>
      <div class="upgrade-dialog-actions"><button class="secondary-button" type="button" data-action="close-upgrade">AHORA NO</button><button class="progress-action" type="submit">CONFIRMAR MEJORA</button></div>
    </form>`;
    const canvas = $("#upgrade-dialog-content canvas[data-pokemon]");
    this.drawSprite(canvas, pokemonKey);
    this.upgradeDialog.showModal();
    this.upgradeDialog.querySelector("#upgrade-confirmation-form button[type='submit']").focus();
  }

  openMoveBuildDialog(pokemonKey) {
    const record = this.service.profile.collection.unlocked[pokemonKey];
    if (!record) throw new Error("Desbloquea ese Pokémon antes de editar sus movimientos.");
    const moveIds = [...record.equippedMoveIds];
    const firstEmptySlot = moveIds.findIndex(id => id === null);
    const activeSlot = firstEmptySlot === -1 ? 0 : firstEmptySlot;
    this.moveBuildState = {
      pokemonKey,
      moveIds,
      activeSlot,
      selectedMoveId: moveIds[activeSlot],
      categoryFilter: "all",
      typeFilter: "all",
      search: "",
      saving: false,
      error: ""
    };
    this.renderMoveBuildDialog();
    this.movesDialog.showModal();
    this.movesDialog.querySelector('[data-action="select-move-slot"][aria-pressed="true"]')?.focus();
  }

  renderMoveBuildDialog() {
    const state = this.moveBuildState;
    if (!state) return;
    const pokemon = POKEMON[state.pokemonKey];
    const record = this.service.profile.collection.unlocked[state.pokemonKey];
    const options = getMoveOptions(state.pokemonKey, record);
    const equippedCount = state.moveIds.filter(Boolean).length;
    const slotNames = ["ATAQUE 1", "ATAQUE 2", "ATAQUE 3", "ATAQUE Q"];
    const slots = state.moveIds.map((moveId, index) => {
      const option = options.find(move => move.id === moveId);
      return `<article class="move-build-slot${state.activeSlot === index ? " is-active" : ""}${option ? "" : " is-empty"}">
        <button type="button" class="move-build-slot-main" data-action="select-move-slot" data-slot="${index}" aria-pressed="${state.activeSlot === index}" aria-label="${slotNames[index]}${option ? `: ${escapeHtml(option.name)}` : ": añadir movimiento"}">
          <span class="move-slot-topline"><span class="move-slot-key">${index === 3 ? "Q" : index + 1}</span><small>${slotNames[index]}</small></span>
          <strong>${option ? escapeHtml(option.name) : "AÑADIR MOVIMIENTO"}</strong>
          <span class="move-slot-meta">${option ? `${escapeHtml(option.type)} · ${escapeHtml(option.category)}` : "Hueco disponible"}</span>
        </button>
        ${option ? `<button type="button" class="move-slot-remove" data-action="remove-move" data-slot="${index}" aria-label="Retirar ${escapeHtml(option.name)} del hueco ${slotNames[index]}" ${state.saving ? "disabled" : ""}>RETIRAR</button>` : ""}
      </article>`;
    }).join("");
    const types = [...new Map(options.filter(option => option.typeKey).map(option => [option.typeKey, option.type])).entries()]
      .sort((a, b) => a[1].localeCompare(b[1], "es"));
    const categoryButtons = MOVE_CATEGORIES.map(category => `
      <button type="button" class="move-filter${state.categoryFilter === category.id ? " is-active" : ""}" data-action="filter-move-category" data-category="${category.id}" aria-pressed="${state.categoryFilter === category.id}">${category.label}</button>`).join("");
    const typeButtons = `<button type="button" class="move-type-filter${state.typeFilter === "all" ? " is-active" : ""}" data-action="filter-move-type" data-type="all" aria-pressed="${state.typeFilter === "all"}">TODOS</button>`
      + types.map(([typeKey, typeName]) => `<button type="button" class="move-type-filter${state.typeFilter === typeKey ? " is-active" : ""}" data-action="filter-move-type" data-type="${escapeHtml(typeKey)}" style="--move-type-color:${MOVE_TYPE_COLORS[typeKey] || "#93a0a9"}" aria-pressed="${state.typeFilter === typeKey}">${escapeHtml(typeName)}</button>`).join("");
    const cards = options.map(option => {
      const equippedAt = state.moveIds.indexOf(option.id);
      const isSelected = state.selectedMoveId === option.id;
      const power = option.power === null
        ? option.damageClass === "status" ? "— POT" : "POT. VARIABLE"
        : `${option.power} POT`;
      const searchText = normalizeMoveSearch(`${option.name} ${option.type} ${option.category} ${option.unlockLevel}`);
      const typeColor = MOVE_TYPE_COLORS[option.typeKey] || "#93a0a9";
      return `<button type="button" class="move-option-card${option.unlocked ? "" : " is-locked"}${isSelected ? " is-selected" : ""}${equippedAt >= 0 ? " is-equipped" : ""}" data-action="preview-move" data-move-id="${escapeHtml(option.id)}" data-category="${escapeHtml(option.categoryKey || "custom")}" data-type="${escapeHtml(option.typeKey || "")}" data-search="${escapeHtml(searchText)}" aria-pressed="${isSelected}" style="--move-type-color:${typeColor}">
        <span class="move-option-top"><span class="move-type-tag">${escapeHtml(option.type)}</span><span class="move-power">${power}</span></span>
        <strong>${escapeHtml(option.name)}</strong>
        <span class="move-option-meta">${escapeHtml(option.category)}${equippedAt >= 0 ? ` · HUECO ${equippedAt === 3 ? "Q" : equippedAt + 1}` : ""}</span>
        <span class="move-option-lock">${option.unlocked ? "DESBLOQUEADO" : `BLOQUEADO · NIVEL ${option.unlockLevel}`}</span>
      </button>`;
    }).join("");

    $("#pokemon-moves-dialog-content").innerHTML = `<section class="dialog-card move-build-dialog-content" aria-labelledby="moves-dialog-title">
      <header class="move-build-heading">
        <div class="move-build-title-group"><canvas width="58" height="58" data-pokemon="${escapeHtml(state.pokemonKey)}" aria-hidden="true"></canvas><div><small class="dialog-kicker">TALLER DE MOVIMIENTOS · NIVEL ${record.level}/15</small><h2 id="moves-dialog-title">${escapeHtml(pokemon.name)}</h2><p>Elige hasta cuatro movimientos del pool base; se excluyen las MT opcionales.</p></div></div>
        <button class="upgrade-close" type="button" data-action="close-moves" aria-label="Cerrar editor">×</button>
      </header>
      <section class="move-build-loadout" aria-label="Movimientos equipados">
        <div class="move-section-heading"><b>BUILD ACTUAL</b><span>${equippedCount}/4 EQUIPADOS</span></div>
        <div class="move-build-slots">${slots}</div>
      </section>
      <section class="move-picker-layout" aria-label="Selector de movimientos">
        <div class="move-picker-panel">
          <div class="move-section-heading"><b>CATÁLOGO</b><span>${options.length} MOVIMIENTOS</span></div>
          <label class="move-build-search"><span aria-hidden="true">⌕</span><input id="move-build-search" type="search" value="${escapeHtml(state.search)}" autocomplete="off" placeholder="Buscar movimiento" aria-label="Buscar movimiento"></label>
          <div class="move-filter-row" role="group" aria-label="Filtrar por categoría">${categoryButtons}</div>
          <div class="move-type-row" role="group" aria-label="Filtrar por tipo">${typeButtons}</div>
          <div class="move-option-grid" role="group" aria-label="Movimientos disponibles">${cards}</div>
          <p id="move-build-empty" class="move-build-empty" hidden>No hay movimientos con estos filtros.</p>
        </div>
        <aside id="move-build-details" class="move-build-details" aria-live="polite"></aside>
      </section>
      <p class="move-build-status${state.error ? " is-error" : ""}" role="${state.error ? "alert" : "status"}">${state.error ? escapeHtml(state.error) : state.saving ? "Guardando cambios…" : "Los cambios se guardan al equipar o retirar un movimiento."}</p>
    </section>`;
    this.drawSprite($("#pokemon-moves-dialog-content canvas[data-pokemon]"), state.pokemonKey);
    this.renderMoveBuildDetails();
    this.applyMoveBuildFilters();
  }

  renderMoveBuildDetails() {
    const state = this.moveBuildState;
    if (!state) return;
    const details = $("#move-build-details");
    const option = getMoveOptions(state.pokemonKey, this.service.profile.collection.unlocked[state.pokemonKey])
      .find(move => move.id === state.selectedMoveId);
    if (!option) {
      details.innerHTML = `<div class="move-details-empty"><span>✦</span><b>SELECCIONA UN MOVIMIENTO</b><p>Elige un hueco y explora el catálogo. Puedes retirar movimientos cuando quieras.</p></div>`;
      return;
    }
    const equippedAt = state.moveIds.indexOf(option.id);
    const canEquip = option.unlocked && equippedAt === -1 && !state.saving;
    const powerText = option.power === null
      ? option.damageClass === "status" ? "No aplica" : "No especificada por la fuente"
      : `${option.power}`;
    const accuracyText = option.accuracy === null ? "No especificada por la fuente" : `${option.accuracy}%`;
    const typeColor = MOVE_TYPE_COLORS[option.typeKey] || "#93a0a9";
    details.innerHTML = `<div class="move-details-card" style="--move-type-color:${typeColor}">
      <span class="move-details-type">${escapeHtml(option.type)}</span>
      <h3>${escapeHtml(option.name)}</h3>
      <p class="move-details-category">${escapeHtml(option.category)}${option.official ? " · POTENCIA USUM" : option.id.startsWith("pool:") ? " · POOL DE LA LISTA" : " · ESPECIAL POKÉREVENGE"}</p>
      <div class="move-details-stats"><div><small>POTENCIA</small><b>${powerText}</b></div><div><small>PRECISIÓN</small><b>${accuracyText}</b></div></div>
      <div class="move-details-effect"><small>EFECTO / DETALLE</small><p>${escapeHtml(getMoveEffectSummary(option))}</p></div>
      <p class="move-details-unlock">${option.unlocked ? "DESBLOQUEADO" : `SE DESBLOQUEA AL NIVEL ${option.unlockLevel}`}</p>
      ${equippedAt >= 0
        ? `<button type="button" class="move-equip-button is-equipped" disabled>YA EQUIPADO · HUECO ${equippedAt === 3 ? "Q" : equippedAt + 1}</button>`
        : `<button type="button" class="move-equip-button" data-action="equip-move" data-move-id="${escapeHtml(option.id)}" ${canEquip ? "" : "disabled"}>${option.unlocked ? "EQUIPAR EN HUECO " + (state.activeSlot === 3 ? "Q" : state.activeSlot + 1) : `BLOQUEADO · NIVEL ${option.unlockLevel}`}</button>`}
    </div>`;
  }

  applyMoveBuildFilters() {
    const state = this.moveBuildState;
    if (!state) return;
    const query = normalizeMoveSearch(state.search);
    let visibleCount = 0;
    this.movesDialog.querySelectorAll(".move-option-card").forEach(card => {
      const matchesCategory = state.categoryFilter === "all" || card.dataset.category === state.categoryFilter;
      const matchesType = state.typeFilter === "all" || card.dataset.type === state.typeFilter;
      const matchesSearch = !query || card.dataset.search.includes(query);
      card.hidden = !(matchesCategory && matchesType && matchesSearch);
      if (!card.hidden) visibleCount += 1;
    });
    const empty = $("#move-build-empty");
    if (empty) empty.hidden = visibleCount > 0;
  }

  previewMoveFromEvent(event) {
    const card = event.target.closest(".move-option-card[data-move-id]");
    if (card && this.movesDialog.contains(card)) this.previewMove(card.dataset.moveId);
  }

  previewMove(moveId) {
    const state = this.moveBuildState;
    if (!state || state.selectedMoveId === moveId) return;
    state.selectedMoveId = moveId;
    this.movesDialog.querySelectorAll(".move-option-card").forEach(card => {
      const selected = card.dataset.moveId === moveId;
      card.classList.toggle("is-selected", selected);
      card.setAttribute("aria-pressed", String(selected));
    });
    this.renderMoveBuildDetails();
  }

  async handleMoveBuildClick(event) {
    const button = event.target.closest("[data-action]");
    if (!button || !this.movesDialog.contains(button)) return;
    const state = this.moveBuildState;
    if (!state) return;
    const { action } = button.dataset;
    if (action === "select-move-slot") {
      state.activeSlot = Number(button.dataset.slot);
      state.selectedMoveId = state.moveIds[state.activeSlot];
      this.renderMoveBuildDialog();
      this.movesDialog.querySelector(`[data-action="select-move-slot"][data-slot="${state.activeSlot}"]`)?.focus();
      return;
    }
    if (action === "filter-move-category") {
      state.categoryFilter = button.dataset.category;
      this.movesDialog.querySelectorAll("[data-action='filter-move-category']").forEach(filter => {
        const active = filter.dataset.category === state.categoryFilter;
        filter.classList.toggle("is-active", active);
        filter.setAttribute("aria-pressed", String(active));
      });
      this.applyMoveBuildFilters();
      return;
    }
    if (action === "filter-move-type") {
      state.typeFilter = button.dataset.type;
      this.movesDialog.querySelectorAll("[data-action='filter-move-type']").forEach(filter => {
        const active = filter.dataset.type === state.typeFilter;
        filter.classList.toggle("is-active", active);
        filter.setAttribute("aria-pressed", String(active));
      });
      this.applyMoveBuildFilters();
      return;
    }
    if (action === "preview-move") {
      this.previewMove(button.dataset.moveId);
      return;
    }
    if (action === "close-moves" || state.saving) return;
    if (action === "remove-move") {
      const slot = Number(button.dataset.slot);
      if (state.moveIds[slot] === null) return;
      const nextBuild = [...state.moveIds];
      nextBuild[slot] = null;
      state.activeSlot = slot;
      await this.saveMoveBuild(nextBuild, null);
      return;
    }
    if (action !== "equip-move") return;
    const moveId = button.dataset.moveId;
    const options = getMoveOptions(state.pokemonKey, this.service.profile.collection.unlocked[state.pokemonKey]);
    const option = options.find(move => move.id === moveId);
    if (!option?.unlocked) return;
    const alreadyEquipped = state.moveIds.indexOf(moveId);
    if (alreadyEquipped >= 0) {
      state.activeSlot = alreadyEquipped;
      this.renderMoveBuildDialog();
      return;
    }
    const nextBuild = [...state.moveIds];
    nextBuild[state.activeSlot] = moveId;
    await this.saveMoveBuild(nextBuild, moveId);
  }

  async saveMoveBuild(nextBuild, selectedMoveId) {
    const state = this.moveBuildState;
    if (!state || state.saving) return;
    state.saving = true;
    state.error = "";
    this.renderMoveBuildDialog();
    try {
      const savedBuild = await this.onLoading(
        "Guardando los movimientos...",
        () => this.service.setPokemonBuild(state.pokemonKey, nextBuild)
      );
      if (this.moveBuildState !== state) return;
      state.moveIds = Array.isArray(savedBuild) ? savedBuild : [...nextBuild];
      state.selectedMoveId = selectedMoveId;
      state.error = "";
      this.showAlert(`Build de ${POKEMON[state.pokemonKey].name} guardada.`);
    } catch (error) {
      console.error("No se pudo guardar la build del Pokémon.", error);
      if (this.moveBuildState === state) state.error = error.message || "No se pudo guardar la build. Inténtalo otra vez.";
    } finally {
      state.saving = false;
      if (this.moveBuildState === state && this.movesDialog.open) {
        this.renderMoveBuildDialog();
        this.movesDialog.querySelector(`[data-action="select-move-slot"][data-slot="${state.activeSlot}"]`)?.focus();
      }
    }
  }

  async handleUpgradeSubmit(event) {
    if (event.target.id !== "upgrade-confirmation-form") return;
    event.preventDefault();
    const form = event.target;
    const pokemonKey = form.dataset.pokemon;
    const error = form.querySelector("#upgrade-error");
    error.hidden = true;
    if (!this.upgradeOperationIds.has(pokemonKey)) this.upgradeOperationIds.set(pokemonKey, this.makeOperationId());
    const operationId = this.upgradeOperationIds.get(pokemonKey);
    try {
      const upgrade = await this.onLoading(
        "Aplicando la mejora...",
        () => this.service.upgradePokemon(pokemonKey, operationId)
      );
      this.upgradeOperationIds.delete(pokemonKey);
      this.upgradeDialog.close();
      this.render();
      this.showAlert(`${POKEMON[pokemonKey].name}: potencial ${Math.round(upgrade.previousPotential * 100)}% → ${Math.round(upgrade.potential * 100)}%.`);
    } catch (saveError) {
      console.error("No se pudo mejorar el potencial del Pokémon.", saveError);
      error.textContent = saveError.message || "No se pudo guardar la mejora. Inténtalo otra vez.";
      error.hidden = false;
    }
  }

  render() {
    this.contextMenu.hidden = true;
    const profile = this.service.profile;
    const currentRank = getRankForElo(profile.ranked.elo);
    $("#setup-screen").classList.toggle("on-main-menu", this.currentPage === "home");
    $("#progression-screen").classList.toggle("is-home", this.currentPage === "home");
    $("#quick-profile-summary").innerHTML = `${escapeHtml(profile.username || "Entrenador")} · ${rankMarkup(currentRank, "inline-rank-symbol")} ${currentRank.name} · ${coinMarkup(profile.wallet.balance)}`;
    $("#progression-title").textContent = {
      home: "MENÚ PRINCIPAL",
      profile: "PERFIL",
      ranked: "MODO RANKED",
      collection: "CENTRO POKÉDEX",
      chests: "COFRES",
      settings: "AJUSTES"
    }[this.currentPage];
    $("#progression-page-select").value = this.currentPage;
    $("#progression-back").hidden = this.currentPage === "home";
    $("#progression-back").textContent = $("#setup-screen").classList.contains("practice-world-active")
      ? "← VOLVER AL EDIFICIO"
      : "← MENÚ PRINCIPAL";
    $("#progression-subtitle").innerHTML = `Nv. ${profile.level} · ${rankMarkup(currentRank, "inline-rank-symbol")} ${currentRank.name} · ${profile.ranked.elo} ELO · ${coinMarkup(profile.wallet.balance)}`;
    const renderer = {
      home: () => this.renderHome(),
      profile: () => this.renderProfile(),
      ranked: () => this.renderRanked(),
      collection: () => this.renderCollection(),
      chests: () => this.renderChests(),
      settings: () => this.renderSettings()
    }[this.currentPage];
    const progressionContent = $("#progression-content");
    progressionContent.innerHTML = renderer();
    const birdFlock = progressionContent.querySelector(".world-bird-flock");
    if (birdFlock) {
      const chooseFlightDirection = () => {
        birdFlock.style.animationDirection = Math.random() < 0.5 ? "normal" : "reverse";
      };
      chooseFlightDirection();
      birdFlock.addEventListener("animationiteration", event => {
        if (event.target === birdFlock) chooseFlightDirection();
      });
    }
    const chestReveal = progressionContent.querySelector(".chest-reveal-scene");
    this.chestRevealPortal.replaceChildren();
    this.chestRevealPortal.hidden = !chestReveal;
    if (chestReveal) this.chestRevealPortal.append(chestReveal);
    const avatar = $("#profile-avatar");
    if (avatar) {
      if (profile.trainerSkin) this.drawTrainerSkin(avatar, profile.trainerSkin);
      else this.drawSprite(avatar, profile.avatar);
    }
    document.querySelectorAll("#progression-content canvas[data-pokemon], .chest-reveal-portal canvas[data-pokemon]").forEach(canvas => {
      this.drawSprite(canvas, canvas.dataset.pokemon);
    });
    if (chestReveal) this.startChestRevealAnimation();
    else {
      this.stopChestRevealAnimation();
      this.stopChestSpinAnimation();
    }
    if (this.chestRevealNeedsFocus) {
      const focusTarget = this.chestRevealPortal.hidden
        ? null
        : this.chestRevealPortal.querySelector(this.chestRevealComplete
          ? ".chest-reveal-continue"
          : ".chest-gacha-skip");
      focusTarget?.focus({ preventScroll: true });
      this.chestRevealNeedsFocus = false;
    }
    this.onRefreshSelection();
  }

  dismissChestReveal() {
    if (!this.lastChestResult) return;
    const chestId = this.lastChestResult.chestId;
    this.lastChestResult = null;
    this.chestRevealComplete = false;
    this.chestRevealSkipped = false;
    this.chestOpeningInProgress = false;
    this.chestRouletteItems = null;
    this.chestRevealNeedsFocus = false;
    this.render();
    $("#progression-content [data-action='confirm-chest'][data-chest='" + chestId + "']")?.focus({ preventScroll: true });
  }

  createChestRouletteItems(winnerKey) {
    const fillerKeys = POKEMON_KEYS.filter(key => key !== winnerKey);
    const winnerIndex = 34;
    const itemCount = 40;
    return Array.from({ length: itemCount }, (_, index) => {
      const pokemon = index === winnerIndex
        ? winnerKey
        : fillerKeys[Math.floor(Math.random() * fillerKeys.length)];
      return { pokemon, rarity: getPokemonRarity(pokemon), winner: index === winnerIndex };
    });
  }

  startChestRevealAnimation() {
    this.stopChestRevealAnimation();
    if (this.chestRevealPortal.hidden) return;
    if (this.chestRevealComplete) this.alignChestRouletteWinner();
    if (!this.preferences.reducedMotion
      && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.startChestSpinAnimation();
    }
    if (this.preferences.reducedMotion
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const drawFrame = timestamp => {
      const canvas = this.chestRevealPortal.querySelector(".chest-gacha-winner-sprite");
      if (!canvas || this.chestRevealPortal.hidden) {
        this.chestRevealAnimationFrame = 0;
        return;
      }
      this.drawWorldSprite(canvas, canvas.dataset.pokemon, "idle", 0, timestamp);
      this.chestRevealAnimationFrame = window.requestAnimationFrame(drawFrame);
    };
    this.chestRevealAnimationFrame = window.requestAnimationFrame(drawFrame);
  }

  startChestSpinAnimation() {
    this.stopChestSpinAnimation();
    if (this.chestRevealComplete || this.chestRevealPortal.hidden) return;
    const viewport = this.chestRevealPortal.querySelector(".chest-gacha-reel");
    const track = this.chestRevealPortal.querySelector(".chest-gacha-track");
    const winner = this.chestRevealPortal.querySelector("[data-gacha-winner='true']");
    if (!viewport || !track || !winner) {
      this.finishChestRoulette(false);
      return;
    }

    track.style.transform = "translate3d(0, 0, 0)";
    const viewportBounds = viewport.getBoundingClientRect();
    const winnerBounds = winner.getBoundingClientRect();
    const targetDistance = Math.max(0,
      winnerBounds.left + winnerBounds.width / 2 - (viewportBounds.left + viewportBounds.width / 2));
    const cards = track.querySelectorAll(".chest-gacha-card");
    const firstCard = cards[0]?.getBoundingClientRect();
    const secondCard = cards[1]?.getBoundingClientRect();
    const cardPitch = firstCard && secondCard ? secondCard.left - firstCard.left : 90;
    const acceleration = 0.72;
    const cruise = 3.65;
    const deceleration = 2.45;
    const duration = acceleration + cruise + deceleration;
    const peakSpeed = targetDistance / (acceleration / 2 + cruise + deceleration / 2);
    const startedAt = performance.now();
    let lastTick = -1;

    this.onPlaySound("gachaStart");
    const animate = timestamp => {
      if (this.chestRevealPortal.hidden || this.chestRevealComplete) {
        this.chestSpinAnimationFrame = 0;
        return;
      }
      const elapsed = Math.min(duration, (timestamp - startedAt) / 1000);
      let distance;
      if (elapsed < acceleration) {
        distance = peakSpeed * elapsed * elapsed / (2 * acceleration);
      } else if (elapsed < acceleration + cruise) {
        distance = peakSpeed * (acceleration / 2 + elapsed - acceleration);
      } else {
        const brakingTime = elapsed - acceleration - cruise;
        distance = peakSpeed * (acceleration / 2 + cruise + brakingTime - brakingTime * brakingTime / (2 * deceleration));
      }
      distance = Math.min(targetDistance, distance);
      track.style.transform = `translate3d(${-distance}px, 0, 0)`;

      const tick = Math.floor(distance / cardPitch);
      if (tick > lastTick) {
        this.onPlaySound("gachaTick");
        lastTick = tick;
      }
      if (elapsed < duration) {
        this.chestSpinAnimationFrame = window.requestAnimationFrame(animate);
      } else {
        track.style.transform = `translate3d(${-targetDistance}px, 0, 0)`;
        this.finishChestRoulette(false);
      }
    };
    this.chestSpinAnimationFrame = window.requestAnimationFrame(animate);
  }

  finishChestRoulette(skipped) {
    if (!this.lastChestResult || this.chestRevealComplete) return;
    this.chestRevealComplete = true;
    this.stopChestSpinAnimation();
    const scene = this.chestRevealPortal.querySelector(".chest-gacha-screen");
    if (!scene) return;
    this.chestRevealSkipped = skipped;
    scene.classList.add("is-revealed");
    scene.classList.toggle("is-skipped", skipped);
    scene.querySelector(".chest-gacha-result").hidden = false;
    const winnerSprite = scene.querySelector(".chest-gacha-winner-sprite");
    if (winnerSprite) {
      this.drawSprite(winnerSprite, winnerSprite.dataset.pokemon);
      if (!skipped && this.loadPokemonAssets) {
        this.loadPokemonAssets(winnerSprite.dataset.pokemon).catch(error => {
          console.error(`No se pudieron cargar las animaciones de ${POKEMON[winnerSprite.dataset.pokemon].name} para la revelación.`, error);
        });
      }
    }
    scene.querySelector(".chest-gacha-skip").hidden = true;
    scene.querySelector(".chest-reveal-continue").hidden = false;
    scene.querySelector(".chest-gacha-title").textContent = "¡POKÉMON OBTENIDO!";
    scene.querySelector(".chest-gacha-heading p").textContent = this.lastChestResult.duplicate
      ? "Un hallazgo repetido, convertido en monedas para tu aventura."
      : "¡Un nuevo compañero se une a tu aventura!";
    scene.querySelector(".chest-gacha-status").textContent = skipped
      ? "Ruleta omitida · resultado ya asegurado."
      : "¡La ruleta se ha detenido!";
    scene.querySelector(".chest-gacha-status").classList.add("is-result");
    if (!skipped) {
      this.onPlaySound(["epic", "legendary"].includes(this.lastChestResult.rarity)
        ? "gachaRare"
        : "gachaStop");
    } else {
      this.onPlaySound("gachaStop");
    }
    this.alignChestRouletteWinner();
    window.requestAnimationFrame(() => {
      if (!this.lastChestResult || !this.chestRevealComplete || this.chestRevealPortal.hidden) return;
      window.requestAnimationFrame(() => {
        if (this.lastChestResult && this.chestRevealComplete && !this.chestRevealPortal.hidden) {
          this.alignChestRouletteWinner();
        }
      });
    });
    scene.querySelector(".chest-reveal-continue").focus({ preventScroll: true });
  }

  alignChestRouletteWinner() {
    const track = this.chestRevealPortal.querySelector(".chest-gacha-track");
    const viewport = this.chestRevealPortal.querySelector(".chest-gacha-reel");
    const winner = this.chestRevealPortal.querySelector("[data-gacha-winner='true']");
    if (!track || !viewport || !winner) return;
    track.style.transform = "translate3d(0, 0, 0)";
    const viewportBounds = viewport.getBoundingClientRect();
    const winnerBounds = winner.getBoundingClientRect();
    const distance = Math.max(0,
      winnerBounds.left + winnerBounds.width / 2 - (viewportBounds.left + viewportBounds.width / 2));
    track.style.transform = `translate3d(${-distance}px, 0, 0)`;
  }

  stopChestSpinAnimation() {
    if (this.chestSpinAnimationFrame) window.cancelAnimationFrame(this.chestSpinAnimationFrame);
    this.chestSpinAnimationFrame = 0;
  }

  stopChestRevealAnimation() {
    if (this.chestRevealAnimationFrame) window.cancelAnimationFrame(this.chestRevealAnimationFrame);
    this.chestRevealAnimationFrame = 0;
  }

  renderHome() {
    const profile = this.service.profile;
    const rank = getRankForElo(profile.ranked.elo);
    const eliteRankIndex = RANKS.findIndex(item => item.id === "elite");
    const hasEliteRank = eliteRankIndex >= 0 && RANKS.indexOf(rank) >= eliteRankIndex;
    const boatGuardDefeated = profile.story?.boatGuardDefeated === true;
    const canBoardBoat = hasEliteRank && boatGuardDefeated;
    const boatSign = canBoardBoat ? "PASE CONCEDIDO" : hasEliteRank ? "RETO 1 VS 1" : "ACCESO RESTRINGIDO";
    const boatHint = canBoardBoat
      ? "Embarca hacia la Isla de Hoopa"
      : hasEliteRank
        ? "Derrota a Squirtle para embarcar"
        : "La guardia exige rango Élite";
    const username = profile.username || "Entrenador";
    const coinBalance = new Intl.NumberFormat("es-ES").format(profile.wallet.balance);
    return `<section class="pixel-home pixel-explorer-home" aria-label="Mapa explorable de PokéRevenge">
      <section class="world-map world-hub-map" aria-label="Ciudad de las Cascadas: selecciona un edificio para entrar">
        <div class="world-map-scene">
          <img class="world-map-art" src="assets/ui/cascade-town-map.png" alt="Ciudad costera pixel-art con estadio, centro Pokémon, salas de servicio y muelle" fetchpriority="high">
          <div class="world-atmosphere" aria-hidden="true">
            <span class="world-pixel-cloud world-pixel-cloud-west"></span>
            <span class="world-pixel-cloud world-pixel-cloud-east"></span>
            <span class="world-pixel-cloud world-pixel-cloud-southwest"></span>
            <span class="world-pixel-cloud world-pixel-cloud-southeast"></span>
            <div class="world-bird-flock" aria-hidden="true">
              <i class="world-bird-sprite world-bird-one"></i>
              <i class="world-bird-sprite world-bird-two"></i>
              <i class="world-bird-sprite world-bird-three"></i>
            </div>
            <i class="world-leaf-particle world-leaf-west"></i>
            <i class="world-leaf-particle world-leaf-east"></i>
            <i class="world-leaf-particle world-leaf-south"></i>
            <i class="world-map-sparkle world-sparkle-one"></i>
            <i class="world-map-sparkle world-sparkle-two"></i>
            <i class="world-map-sparkle world-sparkle-three"></i>
          </div>
          <button class="world-map-point world-map-point-ranked" type="button" data-progress-page="ranked" aria-label="Abrir Liga Ranked">
            <span class="world-map-tooltip"><small>ESTADIO CENTRAL · COMPETITIVO</small><strong>Liga Ranked</strong><em>Combate y escala por ELO</em></span>
          </button>
          <button class="world-map-point world-map-point-practice" type="button" data-action="open-practice" aria-label="Entrar al Centro de Práctica">
            <span class="world-map-tooltip"><small>CENTRO DE ENTRENAMIENTO</small><strong>Práctica</strong><em>Prepara tu equipo y combate</em></span>
          </button>
          <button class="world-map-point world-map-point-pokemon" type="button" data-progress-page="collection" aria-label="Abrir la colección Pokémon">
            <span class="world-map-tooltip"><small>CENTRO POKÉMON</small><strong>Pokédex y equipo</strong><em>Gestiona tu colección y mejoras</em></span>
          </button>
          <button class="world-map-point world-map-point-chests" type="button" data-progress-page="chests" aria-label="Abrir Cofres">
            <span class="world-map-tooltip"><small>CASA DEL TESORO</small><strong>Cofres</strong><em>Descubre tus recompensas</em></span>
          </button>
          <button class="world-map-point world-map-point-settings" type="button" data-progress-page="settings" aria-label="Abrir Ajustes">
            <span class="world-map-tooltip"><small>TALLER DEL ENTRENADOR</small><strong>Ajustes</strong><em>Personaliza tu experiencia</em></span>
          </button>
          <button class="world-map-point world-map-point-profile" type="button" data-progress-page="profile" aria-label="Abrir Perfil">
            <span class="world-map-tooltip"><small>PUERTA DE LA CIUDAD</small><strong>Perfil</strong><em>Consulta tu historia y progreso</em></span>
          </button>
          <button class="world-map-point world-map-point-online" type="button" data-action="open-online" aria-label="Consultar el estado del Centro Online">
            <span class="world-map-online-sign" aria-hidden="true">
              <i class="world-online-beacon"></i>
              <span><small>FUENTE CENTRAL</small><strong>ONLINE CERRADO</strong></span>
            </span>
            <span class="world-map-tooltip"><small>FUENTE CENTRAL</small><strong>Online en mantenimiento</strong><em>Consulta el aviso del servicio</em></span>
          </button>
          <button class="world-map-point world-map-point-boat" type="button" data-action="open-boat" aria-label="Hablar con la guardia del puerto y consultar el acceso al barco">
            <span class="world-map-boat-sign" aria-hidden="true"><small>PUERTO</small><strong>${boatSign}</strong></span>
            <span class="world-map-tooltip"><small>PUERTO</small><strong>El barco</strong><em>${boatHint}</em></span>
          </button>
        </div>

        <header class="world-hud" aria-label="Estado del entrenador">
          <div class="world-brand">
            <img src="assets/ui/pokerevenge-logo.png" alt="PokéRevenge">
            <span><small>HUB DEL ENTRENADOR</small><strong>CIUDAD DE LAS CASCADAS</strong></span>
          </div>
          <nav class="world-status-strip" aria-label="Progreso actual">
            <button class="world-stat world-player-chip" type="button" data-progress-page="profile" aria-label="Abrir perfil de ${escapeHtml(username)}, nivel ${profile.level}">
              <span class="world-stat-icon world-stat-trainer" aria-hidden="true">✦</span>
              <span class="world-stat-copy"><small>ENTRENADOR</small><strong>${escapeHtml(username)}</strong><em>NIVEL ${profile.level}</em></span>
            </button>
            <button class="world-stat world-rank-chip" type="button" data-progress-page="ranked" aria-label="Abrir Liga Ranked, ${escapeHtml(rank.name)}, ${profile.ranked.elo} ELO">
              <span class="world-stat-icon world-stat-rank" aria-hidden="true">★</span>
              <span class="world-stat-copy"><small>LIGA ACTUAL</small><strong>${escapeHtml(rank.name)}</strong><em>${profile.ranked.elo} ELO</em></span>
            </button>
            <button class="world-stat world-wallet-chip" type="button" data-progress-page="chests" aria-label="Abrir Cofres, ${coinBalance} monedas">
              <svg class="world-stat-icon world-stat-coins" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><circle cx="16" cy="16" r="10" fill="#e6b94f" stroke="#fff0a3" stroke-width="2"></circle><path d="M16 9v14m4-10c-.6-1.5-2-2-4-2s-4 1-4 2.5 1.4 2.2 4 2.5 4 1 4 2.5-1.5 2.5-4 2.5-3.7-.7-4.2-2" fill="none" stroke="#765321" stroke-linecap="round" stroke-width="1.7"></path></svg>
              <span class="world-stat-copy"><small>MONEDAS</small><strong>${coinBalance}</strong><em>RECOMPENSAS</em></span>
            </button>
          </nav>
          <nav class="world-community-actions" aria-label="Comunidad y novedades">
            <a class="community-action community-action-kofi" href="https://ko-fi.com/pokerevenge" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">♥</span> APOYA EL JUEGO</a>
            <a class="community-action community-action-discord" href="https://discord.gg/SttE6DNxNk" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">◉</span> DISCORD</a>
            <button class="community-action community-action-news" type="button" data-action="open-news"><span aria-hidden="true">✦</span> NOVEDADES</button>
          </nav>
        </header>

        <footer class="world-footer">
          <span class="world-explore-hint"><i aria-hidden="true"></i> SELECCIONA UN EDIFICIO PARA EXPLORAR</span>
          <span class="world-save-status"><i aria-hidden="true"></i> PROGRESO GUARDADO EN ESTE DISPOSITIVO</span>
        </footer>
      </section>
    </section>`;
  }

  renderProfile() {
    const profile = this.service.profile;
    const ranked = profile.ranked;
    const { rank, next, progress, eloToNext } = getRankProgress(ranked.elo);
    const xpTarget = 120 + profile.level * 80;
    const xpProgress = Math.min(100, (profile.experience / xpTarget) * 100);
    const favorites = profile.collection.favorites;
    const history = ranked.history.slice(0, 8);
    const accountLinked = Boolean(globalThis.pokerevengeAccountSync?.isAuthenticated);
    const nameChangeCopy = profile.usernameChangeCount >= 1
      ? "Cambiar el nombre cuesta 500 monedas."
      : "El primer cambio es gratis; el segundo costará 500 monedas.";
    const nameChangeButton = profile.usernameChangeCount >= 1
      ? "CAMBIAR NOMBRE · 500 MONEDAS"
      : "CAMBIAR NOMBRE · GRATIS";
    return `<div class="pixel-page pixel-profile-page">
      <section class="pixel-trainer-banner">
        <div class="pixel-trainer-portrait"><canvas id="profile-avatar" width="128" height="128" data-pokemon="${profile.avatar}" aria-label="Avatar de ${escapeHtml(profile.username)}"></canvas><span>NV. ${profile.level}</span></div>
        <div class="pixel-trainer-heading">
          <small class="pixel-page-eyebrow">DIARIO DEL ENTRENADOR · DESDE ${new Date(profile.createdAt).toLocaleDateString("es-ES")}</small>
          <h3>${escapeHtml(profile.username || "Entrenador sin nombre")}</h3>
          <div class="pixel-experience-line"><span>EXPERIENCIA</span><b>${profile.experience} / ${xpTarget} EXP</b></div>
          <div class="pixel-experience-track"><i style="width:${xpProgress}%"></i></div>
        </div>
        <div class="pixel-trainer-purse"><small>MONEDAS</small><strong>${coinMarkup(profile.wallet.balance)}</strong></div>
      </section>

      <div class="pixel-profile-columns">
        <section class="pixel-name-station">
          <small class="pixel-page-eyebrow">IDENTIFICACIÓN</small>
          <h3>${accountLinked ? "Cuenta vinculada" : "Nombre de entrenador"}</h3>
          ${accountLinked
            ? `<p>Tu perfil está conectado como <b>${escapeHtml(globalThis.pokerevengeAccountSync.username)}</b>. Tu progreso se sincroniza con esa cuenta.</p>`
            : `<p>3–15 caracteres. ${nameChangeCopy}</p>
              <form id="username-form" class="username-form">
                <label for="username-input">TU NOMBRE</label>
                <div><input id="username-input" name="username" minlength="3" maxlength="15" required value="${escapeHtml(profile.username)}" placeholder="Ej. Entrenador" autocomplete="nickname"><button class="progress-action" type="submit">${profile.username ? nameChangeButton : "GUARDAR NOMBRE"}</button></div>
              </form>`}
        </section>
        <section class="pixel-league-record" style="--rank-color:${rank.color}">
          <div class="pixel-league-emblem">${rankMarkup(rank)}</div>
          <div class="pixel-league-copy"><small class="pixel-page-eyebrow">RANGO EN LA LIGA</small><h3>${rank.name}</h3><strong>${ranked.elo} <small>ELO</small></strong></div>
          <div class="pixel-league-track"><i style="width:${Math.round(progress * 100)}%"></i></div>
          <small class="pixel-league-next">${next ? `${eloToNext} ELO PARA ${next.name.toUpperCase()}` : "HAS ALCANZADO EL RANGO MÁXIMO"}</small>
        </section>
      </div>

      <section class="pixel-stats-section" aria-label="Estadísticas del entrenador">
        <header class="pixel-section-heading"><span class="pixel-section-stamp">01</span><div><small>REGISTRO DE BATALLAS</small><h3>TUS ESTADÍSTICAS</h3></div></header>
        <div class="pixel-stat-grid">
          ${this.statCard(ranked.wins, "VICTORIAS RANKED")}
          ${this.statCard(ranked.losses, "DERROTAS RANKED")}
          ${this.statCard(`${getWinRate(ranked)}%`, "TASA DE VICTORIA")}
          ${this.statCard(ranked.peakElo, "MEJOR ELO")}
          ${this.statCard(getRankById(ranked.highestRankId).name, "MEJOR RANGO")}
          ${this.statCard(ranked.bestStreak, "MEJOR RACHA")}
          ${this.statCard(profile.unranked.games, "PARTIDAS NORMALES")}
          ${this.statCard(profile.unranked.wins, "VICTORIAS NORMALES")}
          ${this.statCard(profile.unranked.losses, "DERROTAS NORMALES")}
        </div>
      </section>

      <div class="pixel-profile-columns">
        <section class="pixel-favorites-shelf">
          <header class="pixel-section-heading"><span class="pixel-section-stamp">02</span><div><small>POKÉMON FAVORITOS</small><h3>EL EQUIPO DEL CORAZÓN</h3></div><button class="pixel-text-link" data-progress-page="collection" type="button">ABRIR POKÉDEX →</button></header>
          <div class="pixel-favorite-line">${favorites.slice(0, 8).map(key => `<div class="pixel-favorite-entry"><canvas width="56" height="56" data-pokemon="${key}"></canvas><span>${POKEMON[key].name}</span></div>`).join("") || '<p class="empty-progress">Aún no tienes favoritos. Marca una estrella en tu Pokédex.</p>'}</div>
        </section>
        <section class="pixel-history-book">
          <header class="pixel-section-heading"><span class="pixel-section-stamp">03</span><div><small>ACTIVIDAD RECIENTE</small><h3>ÚLTIMOS COMBATES</h3></div><button class="pixel-text-link" data-progress-page="ranked" type="button">VER RANKED →</button></header>
          ${this.renderHistory(history)}
        </section>
      </div>
    </div>`;
  }

  statCard(value, label) {
    return `<div class="pixel-stat-tile"><b>${escapeHtml(value)}</b><small>${label}</small></div>`;
  }

  renderHistory(history) {
    if (!history.length) return '<p class="empty-progress pixel-empty-note">Todavía no hay partidas ranked. ¡Tu historial empieza en la próxima!</p>';
    return `<div class="pixel-history-list" role="list">${history.map(item => {
      const pokemon = POKEMON[item.pokemon];
      const rank = getRankById(item.rankAfter);
      const result = item.result === "win" ? "VICTORIA" : item.result === "loss" ? "DERROTA" : "EMPATE";
      const sign = item.eloChange > 0 ? "+" : "";
      return `<div class="pixel-history-row ${item.result}" role="listitem"><span class="pixel-history-result">${result}</span><span class="pixel-history-pokemon">${pokemon ? pokemon.name : "Pokémon"}</span><time>${new Date(item.date).toLocaleDateString("es-ES")}</time><b>${sign}${item.eloChange} ELO</b><small>${rank.name}</small></div>`;
    }).join("")}</div>`;
  }

  openRankedRoomInfo(option) {
    const profile = this.service.profile;
    const ranked = profile.ranked;
    const rank = getRankForElo(ranked.elo);
    const highestRank = getRankById(ranked.highestRankId);
    const { next, progress, eloToNext } = getRankProgress(ranked.elo);
    const contents = {
      board: {
        title: "TABLÓN RANKED",
        html: this.renderRankedDetails()
      },
      trophyLeft: {
        title: "VITRINA DE TEMPORADA",
        html: `<div class="ranked-room-trophy-grid">
          <article><small>MEJOR RANGO</small>${rankMarkup(highestRank, "ranked-room-trophy-mark")}<strong>${escapeHtml(highestRank.name)}</strong><span>Mejor marca: ${ranked.peakElo} ELO</span></article>
          <article><small>RANGO ACTUAL</small>${rankMarkup(rank, "ranked-room-trophy-mark")}<strong>${escapeHtml(rank.name)}</strong><span>${ranked.elo} ELO · ${ranked.games} combates</span></article>
        </div>`
      },
      trophyRight: {
        title: "CRÓNICA DE COMBATES",
        html: `<section class="pixel-history-book ranked-room-history"><header class="pixel-section-heading"><span class="pixel-section-stamp">01</span><div><small>REGISTRO COMPETITIVO</small><h3>PARTIDAS RECIENTES</h3></div></header>${this.renderHistory(ranked.history.slice(0, 8))}</section>`
      },
      rankLeft: {
        title: "INSIGNIAS Y ASCENSOS",
        html: `<div class="ranked-room-rank-list">${RANKS.map(item => `<article class="${item.id === rank.id ? "is-current" : ""}${item.id === ranked.highestRankId ? " is-earned" : ""}" style="--rank-color:${item.color}">${rankMarkup(item, "ranked-room-rank-mark")}<span><strong>${escapeHtml(item.name)}</strong><small>${item.minElo}–${item.maxElo} ELO · ascenso ${coinMarkup(item.promotionCoins)}</small></span></article>`).join("")}</div>`
      },
      rankRight: {
        title: "REGISTRO DEL CIRCUITO",
        html: `<div class="ranked-room-record">
          <div class="pixel-stat-grid">${this.statCard(ranked.games, "PARTIDAS")}${this.statCard(ranked.wins, "VICTORIAS")}${this.statCard(ranked.losses, "DERROTAS")}${this.statCard(`${getWinRate(ranked)}%`, "VICTORIAS")}${this.statCard(ranked.currentStreak > 0 ? `+${ranked.currentStreak}` : ranked.currentStreak, "RACHA")}${this.statCard(ranked.peakElo, "MEJOR ELO")}</div>
          <section class="ranked-room-current-rank" style="--rank-color:${rank.color}">${rankMarkup(rank, "ranked-room-rank-mark")}<div><small>PROGRESO DE ASCENSO</small><strong>${next ? `${eloToNext} ELO para ${escapeHtml(next.name)}` : "RANGO MÁXIMO"}</strong><i><b style="width:${Math.round(progress * 100)}%"></b></i></div></section>
          <p>Ranked usa equipos de tres. Tras cada KO eliges al siguiente Pokémon; la partida termina cuando cae todo el equipo. Las partidas normales no afectan a estas estadísticas.</p>
        </div>`
      }
    };
    const content = contents[option];
    if (!content) {
      console.error(`No existe la opción Ranked solicitada: ${option}`);
      this.showAlert("No se encontró esa opción del salón Ranked.", true);
      return;
    }
    const dialog = $("#progression-content .ranked-room-info-dialog");
    const title = dialog?.querySelector("#ranked-room-dialog-title");
    const body = dialog?.querySelector(".ranked-room-info-content");
    if (!dialog || !title || !body) {
      console.error("No se encontró el panel informativo de la sala Ranked.");
      this.showAlert("No se pudo abrir la información Ranked.", true);
      return;
    }
    title.textContent = content.title;
    body.innerHTML = content.html;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("[data-action='close-ranked-room-info']")?.focus({ preventScroll: true });
  }

  renderRanked() {
    const profile = this.service.profile;
    const rank = getRankForElo(profile.ranked.elo);
    const interactions = [
      ["board", "ranked-room-board", "Consultar el tablón ranked", "consultar el tablón ranked", "TABLÓN"],
      ["trophyLeft", "ranked-room-trophy-left", "Consultar la vitrina de temporada", "consultar los trofeos de temporada", "TROFEOS"],
      ["trophyRight", "ranked-room-trophy-right", "Consultar las partidas recientes", "consultar las partidas recientes", "HISTORIAL"],
      ["rankLeft", "ranked-room-rank-left", "Consultar las insignias y recompensas de ascenso", "consultar insignias y recompensas", "INSIGNIAS"],
      ["rankRight", "ranked-room-rank-right", "Consultar las estadísticas Ranked", "consultar tus estadísticas Ranked", "REGISTRO"]
    ].map(([option, className, ariaLabel, interactionLabel, label]) => `<button type="button" class="ranked-room-interactable ${className}" data-action="ranked-room-info" data-ranked-option="${option}" data-interaction-label="${interactionLabel}" aria-label="${ariaLabel}"><span>${label}</span></button>`).join("");
    return `<div class="pixel-page treasure-room-world ranked-room-world">
      <header class="treasure-room-hud ranked-room-hud">
        <button type="button" class="treasure-room-exit" data-action="exit-ranked-room" aria-label="Volver al hub">← HUB</button>
        <div class="treasure-room-title"><small>CIRCUITO COMPETITIVO</small><h2>SALA RANKED</h2></div>
        <div class="ranked-room-score" style="--rank-color:${rank.color}">${rankMarkup(rank, "ranked-room-rank-mark")}<span><small>${escapeHtml(rank.name.toUpperCase())}</small><strong>${profile.ranked.elo} ELO</strong></span></div>
      </header>
      <section class="treasure-room-scene ranked-room-scene" aria-label="Sala Ranked explorable. Camina hasta cada objeto para consultar sus opciones o iniciar un combate.">
        <div class="treasure-room-map ranked-room-map">
          <img class="treasure-room-art ranked-room-art" src="assets/ui/ranked-room-map.png?v=ranked-room-1" alt="Salón de competición pixel-art con tablero de rangos, vitrinas de trofeos e insignias de liga" fetchpriority="high">
          <div class="treasure-room-atmosphere" aria-hidden="true"><i></i><i></i><i></i></div>
          ${interactions}
          <button type="button" class="ranked-room-interactable ranked-room-match" data-action="start-ranked" data-interaction-label="iniciar un combate Ranked" aria-label="Iniciar un combate Ranked"><span>COMBATIR</span></button>
          <canvas class="treasure-room-player ranked-room-player" width="128" height="128" role="img" aria-label="${escapeHtml(profile.username || "Entrenador")} explorando la sala Ranked"></canvas>
        </div>
      </section>
      <p id="ranked-room-prompt" class="treasure-room-prompt ranked-room-prompt" role="status" aria-live="polite">WASD / flechas para moverte · clic en el suelo para caminar.</p>
      <footer class="treasure-room-controls ranked-room-controls"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> MOVER</span><span><kbd>E</kbd> INTERACTUAR</span><span><kbd>ESC</kbd> VOLVER AL HUB</span></footer>
      <dialog class="ranked-room-info-dialog" aria-labelledby="ranked-room-dialog-title">
        <div class="ranked-room-dialog-shell"><header><div><small>ARCHIVO DEL CIRCUITO</small><h2 id="ranked-room-dialog-title"></h2></div><button type="button" data-action="close-ranked-room-info" aria-label="Cerrar información">×</button></header><div class="ranked-room-info-content"></div></div>
      </dialog>
    </div>`;
  }

  renderRankedDetails() {
    const profile = this.service.profile;
    const ranked = profile.ranked;
    const { rank, next, progress, eloToNext } = getRankProgress(ranked.elo);
    const tuning = getRankedBotTuning(ranked.elo);
    const stats = [
      ["Precisión", Math.round(tuning.aim * 100)],
      ["Reacción", Math.round((1 - tuning.reaction) * 100)],
      ["Agresividad", Math.round(tuning.aggression * 100)],
      ["Esquiva", Math.round(tuning.dodgeChance * 100)],
      ["Velocidad", Math.round(tuning.speedMultiplier * 100)],
      ["Daño", Math.round(tuning.damage * 100)]
    ];
    return `<div class="pixel-page pixel-ranked-page">
      <section class="pixel-ranked-banner" style="--rank-color:${rank.color}">
        <div class="pixel-ranked-emblem">${rankMarkup(rank)}</div>
        <div class="pixel-ranked-copy"><small class="pixel-page-eyebrow">CIRCUITO COMPETITIVO · TEMPORADA LOCAL</small><h3>${rank.name}</h3><p>${next ? `${eloToNext} puntos para ascender a ${next.name}.` : "Has alcanzado el rango más alto."}</p></div>
        <div class="pixel-ranked-score"><span>MARCADOR ELO</span><strong>${ranked.elo}</strong><small>MEJOR ${ranked.peakElo}</small></div>
        <div class="pixel-ranked-progress">
          <div class="pixel-league-track"><i style="width:${Math.round(progress * 100)}%"></i></div>
          <small>${rank.minElo} ${rank.name.toUpperCase()} <span>→</span> ${next ? `${next.minElo} ${next.name.toUpperCase()}` : "RANGO MÁXIMO"}</small>
        </div>
        <button class="progress-action ranked-start pixel-find-match" type="button" data-action="start-ranked"><span>BUSCAR COMBATE RANKED</span><b aria-hidden="true">→</b></button>
      </section>

      <div class="pixel-ranked-columns">
        <section class="pixel-rival-lab">
          <header class="pixel-section-heading"><span class="pixel-section-stamp">01</span><div><small>INFORME DE ENTRENAMIENTO</small><h3>EL RIVAL DE HOY</h3></div></header>
          <p>La IA ajusta precisión, reacción, persecución y evasión a tu rango; no obtiene vida infinita.</p>
          <div class="pixel-ai-stats">${stats.map(([label, value]) => `<div class="pixel-ai-stat"><span>${label}</span><i><b style="width:${Math.min(100, value)}%"></b></i><strong>${value}%</strong></div>`).join("")}</div>
          <div class="pixel-opponent-note"><span>ELO RIVAL ESTIMADO</span><b>${getRankedOpponentElo(ranked.elo)}</b></div>
          <p class="pixel-ranked-rules">Ranked usa equipos de tres. Tras cada KO eliges al siguiente Pokémon; la partida termina cuando cae todo el equipo. Las partidas normales no afectan a estas estadísticas.</p>
        </section>

        <section class="pixel-ladder-board">
          <header class="pixel-section-heading"><span class="pixel-section-stamp">02</span><div><small>CAMINO A LA CIMA</small><h3>RANGOS DE LIGA</h3></div></header>
          <div class="pixel-ladder-list">${RANKS.map(item => `<div class="pixel-ladder-row${item.id === rank.id ? " is-current" : ""}${item.id === ranked.highestRankId ? " is-earned" : ""}" style="--rank-color:${item.color}">
            ${rankMarkup(item, "pixel-ladder-icon")}<span><strong>${item.name}</strong><small>${item.minElo}–${item.maxElo} ELO</small></span><b>${coinMarkup(item.promotionCoins)}</b>
          </div>`).join("")}</div>
          <small class="pixel-ladder-footnote">Cada ascenso concede monedas una sola vez. Tu temporada se guarda en este perfil.</small>
        </section>
      </div>

      <section class="pixel-stats-section" aria-label="Resultados Ranked">
        <header class="pixel-section-heading"><span class="pixel-section-stamp">03</span><div><small>REGISTRO COMPETITIVO</small><h3>RESULTADOS</h3></div></header>
        <div class="pixel-stat-grid">
          ${this.statCard(ranked.games, "PARTIDAS")}
          ${this.statCard(ranked.wins, "VICTORIAS")}
          ${this.statCard(ranked.losses, "DERROTAS")}
          ${this.statCard(`${getWinRate(ranked)}%`, "TASA DE VICTORIA")}
          ${this.statCard(ranked.currentStreak > 0 ? `+${ranked.currentStreak}` : ranked.currentStreak, "RACHA ACTUAL")}
          ${this.statCard(ranked.peakElo, "MEJOR ELO")}
        </div>
      </section>
      <section class="pixel-history-book">
        <header class="pixel-section-heading"><span class="pixel-section-stamp">04</span><div><small>CRÓNICA DEL CIRCUITO</small><h3>PARTIDAS RECIENTES</h3></div></header>
        ${this.renderHistory(ranked.history.slice(0, 12))}
      </section>
    </div>`;
  }

  openPokedexTerminal() {
    const terminal = $("#progression-content .pokedex-room-terminal");
    if (!terminal) {
      this.showAlert("No se pudo abrir la terminal de la Pokédex. Vuelve a entrar en el centro.", true);
      return;
    }
    $("#progression-content .pokedex-room-info-dialog")?.close();
    this.pokedexTerminalOpen = true;
    terminal.hidden = false;
    terminal.querySelector("[data-collection-search]")?.focus({ preventScroll: true });
  }

  closePokedexTerminal() {
    this.pokedexTerminalOpen = false;
    const terminal = $("#progression-content .pokedex-room-terminal");
    if (terminal) terminal.hidden = true;
    $("#progression-content [data-action='open-pokedex-terminal']")?.focus({ preventScroll: true });
  }

  openPokedexRoomInfo(option) {
    if (option === "stats") {
      this.openPokedexStats();
      return;
    }
    const profile = this.service.profile;
    const ownedKeys = POKEMON_KEYS.filter(key => profile.collection.unlocked[key] && POKEMON[key]);
    const unlockedCount = ownedKeys.length;
    const missingCount = Math.max(0, POKEMON_KEYS.length - unlockedCount);
    const selectedKey = this.pokedexHologramPokemon && profile.collection.unlocked[this.pokedexHologramPokemon]
      ? this.pokedexHologramPokemon
      : profile.collection.selected;
    const selectedPokemon = POKEMON[selectedKey];
    const selectedRecord = profile.collection.unlocked[selectedKey];
    const selectedStats = selectedRecord ? getPokemonEffectiveStats(selectedKey, selectedRecord.potential) : null;
    const dialog = $("#progression-content .pokedex-room-info-dialog");
    if (!dialog) {
      this.showAlert("No se encontró la ficha de esta zona.", true);
      return;
    }
    const showPanel = (eyebrow, title, description, body, actions = "") => {
      dialog.classList.remove("is-stats-screen");
      dialog.classList.add("is-room-panel");
      dialog.innerHTML = `<div class="pokedex-room-info-card pokedex-room-panel">
        <header class="pokedex-room-panel-heading"><small>${eyebrow}</small><h2 id="pokedex-room-info-heading">${title}</h2><p>${description}</p></header>
        <div class="pokedex-room-panel-body">${body}</div>
        <footer class="pokedex-room-panel-actions">${actions}<button type="button" data-action="close-pokedex-room-info">VOLVER</button></footer>
      </div>`;
      dialog.querySelectorAll("canvas[data-pokemon]").forEach(canvas => {
        this.drawSprite(canvas, canvas.dataset.pokemon);
      });
      if (!dialog.open) dialog.showModal();
    };
    const statsAction = '<button type="button" data-action="open-pokedex-stats">VER ESTADÍSTICAS</button>';
    const selectorAction = '<button type="button" data-action="open-pokedex-selector">ELEGIR POKÉMON</button>';

    if (option === "progress") {
      const progressPercent = unlockedCount / POKEMON_KEYS.length * 100;
      showPanel(
        "REGISTRO DE ESPECIES",
        "PROGRESO DE LA POKÉDEX",
        "Tu colección actual y lo que falta por descubrir.",
        `<div class="pokedex-progress-summary"><div><strong>${unlockedCount}</strong><span>POKÉMON QUE TIENES</span></div><div><strong>${missingCount}</strong><span>POKÉMON QUE FALTAN</span></div></div>
        <div class="pokedex-panel-progress"><div><span>COMPLETADA</span><strong>${progressPercent.toFixed(1)}%</strong></div><i><b style="width:${progressPercent}%"></b></i></div>`,
        '<button type="button" data-action="open-pokedex-terminal">ABRIR POKÉDEX</button>'
      );
      return;
    }

    if (option === "research") {
      const moveOptions = selectedRecord ? getMoveOptions(selectedKey, selectedRecord) : [];
      const equippedMoves = selectedRecord
        ? selectedRecord.equippedMoveIds
          .map(moveId => moveOptions.find(move => move.id === moveId)?.name)
          .filter(Boolean)
        : [];
      const types = selectedPokemon?.types || (selectedPokemon?.type ? [selectedPokemon.type] : []);
      const body = selectedPokemon && selectedRecord && selectedStats
        ? `<div class="pokedex-research-card"><canvas width="96" height="96" data-pokemon="${escapeHtml(selectedKey)}" aria-label="${escapeHtml(selectedPokemon.name)}"></canvas>
            <div class="pokedex-research-details"><h3>${escapeHtml(selectedPokemon.name)}</h3><p>N.º ${String(selectedPokemon.id).padStart(3, "0")} · ${escapeHtml(types.join(" / "))}</p><p>${escapeHtml(selectedPokemon.role || "Pokémon registrado")}</p></div></div>
          <div class="pokedex-research-stats"><span>NIVEL <b>${selectedRecord.level}/15</b></span><span>VIDA <b>${selectedStats.hp}</b></span><span>VELOCIDAD <b>${selectedStats.speed}</b></span><span>ATAQUE <b>${selectedStats.attack}</b></span><span>POTENCIAL <b>${Math.round(selectedRecord.potential * 100)}%</b></span><span>COMBATES <b>${selectedRecord.stats.matches}</b></span></div>
          <div class="pokedex-research-moves"><small>MOVIMIENTOS EQUIPADOS</small><p>${equippedMoves.length ? equippedMoves.map(escapeHtml).join(" · ") : "Sin movimientos equipados"}</p></div>`
        : '<p class="pokedex-panel-empty">Aún no tienes Pokémon registrados. Abre la Pokédex para consultar tu colección.</p>';
      showPanel(
        "ANÁLISIS DE COMBATE",
        "MESA DE INVESTIGACIÓN",
        selectedPokemon ? `Datos de ${escapeHtml(selectedPokemon.name)}, el Pokémon de la cúpula.` : "Información de los Pokémon de tu colección.",
        body,
        selectedPokemon && selectedRecord
          ? `<button type="button" data-action="open-pokemon-research" data-pokemon="${escapeHtml(selectedKey)}">FICHA COMPLETA</button>${selectedKey === this.pokedexHologramPokemon ? "" : `<button type="button" data-action="select-hologram-pokemon" data-pokemon="${escapeHtml(selectedKey)}">MOSTRAR EN CÚPULA</button>`}`
          : '<button type="button" data-action="open-pokedex-terminal">ABRIR POKÉDEX</button>'
      );
      return;
    }

    if (/^display_[1-4]$/.test(option)) {
      const displayIndex = Number(option.slice(-1)) - 1;
      const pokemonKey = ownedKeys[displayIndex];
      const pokemon = pokemonKey ? POKEMON[pokemonKey] : null;
      const record = pokemonKey ? profile.collection.unlocked[pokemonKey] : null;
      const stats = record ? getPokemonEffectiveStats(pokemonKey, record.potential) : null;
      const body = pokemon && record && stats
        ? `<div class="pokedex-research-card"><canvas width="96" height="96" data-pokemon="${escapeHtml(pokemonKey)}" aria-label="${escapeHtml(pokemon.name)}"></canvas><div class="pokedex-research-details"><h3>${escapeHtml(pokemon.name)}</h3><p>N.º ${String(pokemon.id).padStart(3, "0")} · ${escapeHtml((pokemon.types || [pokemon.type]).join(" / "))}</p><p>NIVEL ${record.level} · ${escapeHtml(RARITIES[record.rarity]?.name || "REGISTRADO")}</p></div></div>
          <div class="pokedex-research-stats"><span>VIDA <b>${stats.hp}</b></span><span>VELOCIDAD <b>${stats.speed}</b></span><span>ATAQUE <b>${stats.attack}</b></span><span>VICTORIAS <b>${record.stats.wins}</b></span></div>`
        : '<p class="pokedex-panel-empty">Esta vitrina espera a tu próximo Pokémon. Consigue especies nuevas abriendo cofres.</p>';
      showPanel(
        "VITRINA DE LA COLECCIÓN",
        `VITRINA ${displayIndex + 1}`,
        pokemon ? "Consulta la ficha y coloca esta especie en la cúpula holográfica." : "Tu colección aún no tiene una especie para esta vitrina.",
        body,
        pokemonKey
          ? `<button type="button" data-action="select-hologram-pokemon" data-pokemon="${escapeHtml(pokemonKey)}">${pokemonKey === this.pokedexHologramPokemon ? "YA ESTÁ EN LA CÚPULA" : "MOSTRAR EN CÚPULA"}</button><button type="button" data-action="open-pokemon-research" data-pokemon="${escapeHtml(pokemonKey)}">INVESTIGAR</button>`
          : '<button type="button" data-action="open-pokedex-terminal">VER POKÉDEX</button>'
      );
      return;
    }

    if (option === "capsule") {
      const body = selectedPokemon
        ? `<div class="pokedex-research-card"><canvas width="96" height="96" data-pokemon="${escapeHtml(selectedKey)}" aria-label="${escapeHtml(selectedPokemon.name)}"></canvas><div class="pokedex-research-details"><h3>${escapeHtml(selectedPokemon.name)}</h3><p>Pokémon que se muestra actualmente en la cúpula.</p></div></div>`
        : '<p class="pokedex-panel-empty">Elige un Pokémon de tu colección para mostrarlo en la cúpula.</p>';
      showPanel("PROYECCIÓN HOLOGRÁFICA", "CÁPSULA CENTRAL", "La selección solo cambia la exhibición, no tu equipo activo.", body, selectorAction);
      return;
    }

    if (option === "news") {
      const latestKey = [...ownedKeys].sort((a, b) =>
        Date.parse(profile.collection.unlocked[b].unlockedAt) - Date.parse(profile.collection.unlocked[a].unlockedAt)
      )[0];
      const latestPokemon = latestKey ? POKEMON[latestKey] : null;
      const latestDate = latestKey ? new Date(profile.collection.unlocked[latestKey].unlockedAt) : null;
      const dateLabel = latestDate && Number.isFinite(latestDate.getTime())
        ? latestDate.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })
        : "Sin registros recientes";
      const body = latestPokemon
        ? `<article class="pokedex-news-entry"><small>ÚLTIMO REGISTRO · ${escapeHtml(dateLabel)}</small><h3>Nuevo Pokémon en la colección</h3><p><strong>${escapeHtml(latestPokemon.name)}</strong> está en tu Pokédex. Ya tienes ${unlockedCount} especies y te faltan ${missingCount}.</p></article>`
        : '<p class="pokedex-panel-empty">Cuando registres Pokémon, aquí aparecerá la actividad más reciente de tu colección.</p>';
      showPanel("ACTIVIDAD DE TU COLECCIÓN", "PANTALLA DE INFORMACIÓN", "Avisos basados en tu progreso guardado.", body, statsAction);
      return;
    }

    if (option === "library") {
      const typeCounts = new Map();
      ownedKeys.forEach(key => {
        (POKEMON[key].types || [POKEMON[key].type]).filter(Boolean).forEach(type => {
          typeCounts.set(type, (typeCounts.get(type) || 0) + 1);
        });
      });
      const types = [...typeCounts.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"));
      const body = types.length
        ? `<div class="pokedex-library-types">${types.map(([typeName, count]) => `<button type="button" data-action="open-pokedex-type" data-type="${escapeHtml(typeName)}"><span>${escapeHtml(typeName)}</span><strong>${count}</strong><small>VER ESPECIES</small></button>`).join("")}</div>`
        : '<p class="pokedex-panel-empty">Aún no tienes especies registradas para organizar por tipo.</p>';
      showPanel("ARCHIVO DE TIPOS", "BIBLIOTECA POKÉMON", "Explora los tipos presentes en tu colección. Selecciona uno para filtrar la Pokédex.", body, '<button type="button" data-action="open-pokedex-terminal">TODAS LAS ESPECIES</button>');
      return;
    }

    if (option === "rest") {
      const wins = profile.ranked.wins + profile.unranked.wins;
      const losses = profile.ranked.losses + profile.unranked.losses;
      const body = `<div class="pokedex-progress-summary"><div><strong>${profile.level}</strong><span>NIVEL DE ENTRENADOR</span></div><div><strong>${wins}</strong><span>VICTORIAS TOTALES</span></div><div><strong>${losses}</strong><span>DERROTAS TOTALES</span></div></div>
        <p class="pokedex-panel-copy">${escapeHtml(profile.username || "Entrenador")}, aquí puedes tomarte un respiro. Tu progreso está guardado.</p>`;
      showPanel("ESTADO DEL ENTRENADOR", "ZONA DE DESCANSO", "Consulta tu progreso o vuelve a recorrer el centro.", body, '<button type="button" data-action="open-profile-page">ABRIR PERFIL</button>');
      return;
    }

    this.showAlert("Esta zona todavía no tiene una ficha disponible.", true);
  }

  openPokemonResearch(pokemonKey) {
    if (!this.service.profile.collection.unlocked[pokemonKey] || !POKEMON[pokemonKey]) {
      this.showAlert("Ese Pokémon no está en tu colección.", true);
      return;
    }
    this.pokedexStatsPokemon = pokemonKey;
    this.pokedexStatsStage = "detail";
    const dialog = $("#progression-content .pokedex-room-info-dialog");
    if (!dialog) {
      this.showAlert("No se pudo abrir la ficha de investigación.", true);
      return;
    }
    dialog.classList.remove("is-room-panel");
    dialog.classList.add("is-stats-screen");
    this.renderPokedexStatsDialog();
    if (!dialog.open) dialog.showModal();
  }

  openPokedexStats(stage = "summary") {
    const dialog = $("#progression-content .pokedex-room-info-dialog");
    if (!dialog) {
      this.showAlert("No se pudo abrir la pantalla de estadísticas de la Pokédex.", true);
      return;
    }
    this.pokedexStatsStage = stage;
    dialog.classList.remove("is-room-panel");
    dialog.classList.add("is-stats-screen");
    this.renderPokedexStatsDialog();
    if (!dialog.open) dialog.showModal();
  }

  renderPokedexStatsDialog() {
    const dialog = $("#progression-content .pokedex-room-info-dialog");
    if (!dialog) return;
    const profile = this.service.profile;
    const records = Object.entries(profile.collection.unlocked)
      .filter(([key, record]) => POKEMON[key] && record);
    const totals = records.reduce((sum, [, record]) => {
      sum.matches += record.stats.matches;
      sum.wins += record.stats.wins;
      sum.losses += record.stats.losses;
      sum.kos += record.stats.kos;
      return sum;
    }, { matches: 0, wins: 0, losses: 0, kos: 0 });
    const registeredPercent = records.length / POKEMON_KEYS.length * 100;
    const selectedKey = this.pokedexStatsPokemon;
    const selectedRecord = selectedKey ? profile.collection.unlocked[selectedKey] : null;
    const selectedData = selectedKey ? POKEMON[selectedKey] : null;
    const effectiveStats = selectedRecord ? getPokemonEffectiveStats(selectedKey, selectedRecord.potential) : null;
    const moveOptions = selectedRecord ? getMoveOptions(selectedKey, selectedRecord) : [];
    const selectedMoveCount = moveOptions.filter(move => move.unlocked).length;
    const stage = this.pokedexStatsStage;
    let content;

    if (stage === "pokemon") {
      content = `<header class="pokedex-stats-heading"><small>CENTRO POKÉDEX · ESTADÍSTICAS</small><h2 id="pokedex-room-info-heading">ELIGE UN POKÉMON</h2><p>Selecciona uno de los ${records.length} Pokémon que tienes. Tu elección aparecerá en la cúpula holográfica.</p></header>
        <div class="pokedex-owned-grid">${records.map(([key, record]) => `<button type="button" class="pokedex-owned-choice${key === this.pokedexHologramPokemon ? " is-in-capsule" : ""}" data-action="select-hologram-pokemon" data-pokemon="${escapeHtml(key)}" aria-label="Ver estadísticas de ${escapeHtml(POKEMON[key].name)}${key === this.pokedexHologramPokemon ? ", actualmente en la cúpula" : ""}">
          <canvas width="64" height="64" data-pokemon="${escapeHtml(key)}" aria-hidden="true"></canvas><span>${escapeHtml(POKEMON[key].name)}</span><small>NIVEL ${record.level}${key === this.pokedexHologramPokemon ? " · EN CÚPULA" : ""}</small>
        </button>`).join("") || '<p class="pokedex-stats-empty">Aún no tienes Pokémon registrados para consultar.</p>'}</div>
        <footer class="pokedex-stats-actions"><button type="button" data-action="pokedex-stats-back" data-stats-stage="summary">← RESUMEN</button><button type="button" data-action="close-pokedex-room-info">CERRAR</button></footer>`;
    } else if (stage === "detail" && selectedData && selectedRecord && effectiveStats) {
      content = `<header class="pokedex-stats-heading"><small>FICHA DE COMBATE · ${escapeHtml(String(selectedRecord.rarity).toUpperCase())}</small><h2 id="pokedex-room-info-heading">${escapeHtml(selectedData.name)}</h2><p>${escapeHtml((selectedData.types || [selectedData.type]).join(" / "))} · Nivel ${selectedRecord.level}/15 · Potencial ${Math.round(selectedRecord.potential * 100)}%</p></header>
        <div class="pokedex-pokemon-detail">
          <div class="pokedex-pokemon-detail-art"><canvas width="112" height="112" data-pokemon="${escapeHtml(selectedKey)}" aria-label="${escapeHtml(selectedData.name)}"></canvas><strong>N.º ${String(selectedData.id).padStart(3, "0")}</strong></div>
          <div class="pokedex-pokemon-detail-content">
            <section class="pokedex-stat-grid" aria-label="Estadísticas de combate"><div><small>VIDA</small><strong>${effectiveStats.hp}</strong></div><div><small>VELOCIDAD</small><strong>${effectiveStats.speed}</strong></div><div><small>ATAQUE</small><strong>${effectiveStats.attack}</strong></div><div><small>MOVIMIENTOS</small><strong>${selectedMoveCount}/${moveOptions.length}</strong></div></section>
            <section class="pokedex-record-grid" aria-label="Historial de combate"><div><small>COMBATES</small><strong>${selectedRecord.stats.matches}</strong></div><div><small>VICTORIAS</small><strong>${selectedRecord.stats.wins}</strong></div><div><small>DERROTAS</small><strong>${selectedRecord.stats.losses}</strong></div><div><small>KOs</small><strong>${selectedRecord.stats.kos}</strong></div><div><small>DAÑO TOTAL</small><strong>${selectedRecord.stats.damage}</strong></div></section>
          </div>
        </div>
        <footer class="pokedex-stats-actions"><button type="button" data-action="pokedex-stats-back" data-stats-stage="pokemon">← ELEGIR OTRO</button><button type="button" data-action="close-pokedex-room-info">CERRAR</button></footer>`;
    } else {
      content = `<header class="pokedex-stats-heading"><small>CENTRO POKÉDEX</small><h2 id="pokedex-room-info-heading">ESTADÍSTICAS DE LA POKÉDEX</h2><p>Progreso real de tu colección y resultados de combate guardados.</p></header>
        <div class="pokedex-dex-progress"><div><strong>${records.length} <small>/ ${POKEMON_KEYS.length}</small></strong><span>POKÉMON QUE TIENES · ${Math.max(0, POKEMON_KEYS.length - records.length)} QUE TE FALTAN</span></div><i><b style="width:${registeredPercent}%"></b></i><small>${registeredPercent.toFixed(1)}% DE LA POKÉDEX COMPLETADA</small></div>
        <section class="pokedex-record-grid pokedex-total-record" aria-label="Estadísticas totales de tu colección"><div><small>COMBATES</small><strong>${totals.matches}</strong></div><div><small>VICTORIAS</small><strong>${totals.wins}</strong></div><div><small>DERROTAS</small><strong>${totals.losses}</strong></div><div><small>KOs</small><strong>${totals.kos}</strong></div></section>
        <footer class="pokedex-stats-actions"><button type="button" data-action="pokedex-stats-next">SIGUIENTE · VER POKÉMON</button><button type="button" data-action="close-pokedex-room-info">CERRAR</button></footer>`;
    }

    dialog.innerHTML = `<div class="pokedex-room-info-card pokedex-stats-screen">${content}</div>`;
    dialog.querySelectorAll("canvas[data-pokemon]").forEach(canvas => {
      this.drawSprite(canvas, canvas.dataset.pokemon);
    });
  }

  selectHologramPokemon(pokemonKey) {
    const record = this.service.profile.collection.unlocked[pokemonKey];
    if (!record || !POKEMON[pokemonKey]) {
      this.showAlert("Ese Pokémon no está en tu colección.", true);
      return;
    }
    this.pokedexHologramPokemon = pokemonKey;
    this.pokedexStatsPokemon = pokemonKey;
    this.pokedexStatsStage = "detail";
    const hologram = $("#progression-content .pokedex-room-hologram");
    if (hologram) {
      hologram.setAttribute("aria-label", `${POKEMON[pokemonKey].name} en la cápsula holográfica`);
      let canvas = hologram.querySelector("canvas");
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.width = 128;
        canvas.height = 128;
        hologram.append(canvas);
      }
      canvas.dataset.pokemon = pokemonKey;
      this.drawSprite(canvas, pokemonKey);
    }
    const dialog = $("#progression-content .pokedex-room-info-dialog");
    dialog?.classList.remove("is-room-panel");
    dialog?.classList.add("is-stats-screen");
    this.renderPokedexStatsDialog();
  }

  renderCollection() {
    const profile = this.service.profile;
    const interactions = [
      { option: "progress", label: "consultar el progreso de la Pokédex", left: 18.4, top: 7.4, width: 16.4, height: 13.2 },
      { option: "news", label: "leer las novedades", left: 66.1, top: 7.4, width: 16.3, height: 13.2 },
      { option: "capsule", label: "ver el Pokémon de la cápsula holográfica", left: 39, top: 13.3, width: 22.2, height: 38 },
      { option: "display_1", label: "examinar la primera vitrina", left: 14.1, top: 25.1, width: 5.7, height: 17 },
      { option: "display_2", label: "examinar la segunda vitrina", left: 19.9, top: 25.1, width: 5.7, height: 17 },
      { option: "display_3", label: "examinar la tercera vitrina", left: 25.8, top: 25.1, width: 5.7, height: 17 },
      { option: "display_4", label: "examinar la cuarta vitrina", left: 31.6, top: 25.1, width: 5.7, height: 17 },
      { option: "research", label: "consultar la mesa de investigación", left: 65.9, top: 25.4, width: 17.2, height: 16.7 },
      { option: "stats", label: "consultar las estadísticas de la Pokédex", left: 65.3, top: 44.5, width: 20.7, height: 18.5 },
      { option: "library", label: "consultar la biblioteca", left: 70.8, top: 70.4, width: 18.3, height: 17.2 },
      { option: "rest", label: "visitar la zona de descanso", left: 10.5, top: 70.3, width: 16.5, height: 17.4 }
    ];
    const interactableMarkup = interactions.map(item => `<button type="button" class="pokedex-room-interactable" data-action="pokedex-room-info" data-room-option="${item.option}" data-interaction-label="${item.label}" aria-label="${item.label}" style="left:${item.left}%;top:${item.top}%;width:${item.width}%;height:${item.height}%"><span>${item.label}</span></button>`).join("");
    const selectedPokemon = POKEMON[profile.collection.selected];
    const hologramPokemon = this.pokedexHologramPokemon
      && profile.collection.unlocked[this.pokedexHologramPokemon]
      ? this.pokedexHologramPokemon
      : null;
    const hologramPokemonName = hologramPokemon ? POKEMON[hologramPokemon].name : null;
    return `<div class="pixel-page treasure-room-world pokedex-center-world" data-pokemon="${escapeHtml(profile.collection.selected)}">
      <header class="treasure-room-hud pokedex-center-hud">
        <button type="button" class="treasure-room-exit" data-action="exit-pokedex-room">← HUB</button>
        <div class="pokedex-center-title"><small>POKÉREVENGE</small><strong>CENTRO POKÉDEX</strong></div>
        <div class="pokedex-center-profile"><span>${escapeHtml(profile.username || "Entrenador")}</span><strong>${escapeHtml(selectedPokemon?.name || "Pokémon")}</strong></div>
      </header>
      <section class="treasure-room-scene pokedex-room-scene" aria-label="Sala explorable del Centro Pokédex">
        <div class="treasure-room-map pokedex-room-map">
          <img class="treasure-room-art pokedex-room-art" src="assets/ui/pokedex-center-room-reference.png?v=pokedex-room-3" alt="Imagen del Centro Pokémon usada como escenario explorable">
          ${interactableMarkup}
          <div class="pokedex-room-hologram" aria-label="${hologramPokemonName ? `${escapeHtml(hologramPokemonName)} en la cápsula holográfica` : "Cápsula holográfica vacía"}">${hologramPokemon ? `<canvas width="128" height="128" data-pokemon="${escapeHtml(hologramPokemon)}"></canvas>` : ""}</div>
          <button type="button" class="pokedex-room-interactable pokedex-room-terminal-hitbox" data-action="open-pokedex-terminal" data-interaction-label="abrir la terminal de la Pokédex y equipos" aria-label="Terminal: abrir la Pokédex y equipos" style="left:19%;top:44.7%;width:16%;height:18%"><span>TERMINAL · POKÉDEX Y EQUIPOS</span></button>
          <canvas class="treasure-room-player pokedex-room-player" width="128" height="128" role="img" aria-label="${escapeHtml(profile.username || "Entrenador")} explorando el Centro Pokédex"></canvas>
        </div>
      </section>
      <p id="pokedex-room-prompt" class="pokedex-room-prompt" role="status" aria-live="polite">WASD / flechas para moverte · clic en el suelo para caminar.</p>
      <footer class="pokedex-room-controls" aria-hidden="true"><span><kbd>WASD</kbd> / <kbd>↑↓←→</kbd> Mover</span><span><kbd>E</kbd> Interactuar</span><span><kbd>ESC</kbd> Volver</span></footer>
      <section class="pokedex-room-terminal" ${this.pokedexTerminalOpen ? "" : "hidden"} aria-label="Pokédex y equipos">
        <header class="pokedex-room-terminal-bar"><strong>TERMINAL CENTRAL · POKÉDEX Y EQUIPOS</strong><button type="button" class="pokedex-room-terminal-close" data-action="close-pokedex-terminal">← VOLVER A LA SALA</button></header>
        ${this.renderPokedexCollection()}
      </section>
      <dialog class="pokedex-room-info-dialog" aria-labelledby="pokedex-room-info-heading">
        <div class="pokedex-room-info-card"><small>CENTRO POKÉDEX</small><h2 id="pokedex-room-info-heading" data-pokedex-room-info-title></h2><p data-pokedex-room-info-body></p><button type="button" data-action="close-pokedex-room-info">ENTENDIDO</button></div>
      </dialog>
    </div>`;
  }

  renderPokedexCollection() {
    const profile = this.service.profile;
    const unlockedCount = Object.keys(profile.collection.unlocked).length;
    const query = normalizeMoveSearch(this.collectionSearch);
    const numericIdQuery = /^\d+$/.test(query) ? String(Number(query)) : null;
    const filteredKeys = POKEMON_KEYS.filter(key => {
      const pokemon = POKEMON[key];
      if (numericIdQuery !== null) return String(pokemon.id) === numericIdQuery;
      const searchText = normalizeMoveSearch(
        `${pokemon.name} ${key} ${pokemon.id} ${String(pokemon.id).padStart(3, "0")} ${(pokemon.types || [pokemon.type]).join(" ")}`
      );
      return searchText.includes(query);
    });
    const visibleKeys = filteredKeys.slice(0, this.collectionVisibleLimit);
    return `<div class="pixel-page pixel-collection-page">
      <header class="pixel-dex-intro">
        <div><small class="pixel-page-eyebrow">ARCHIVO DE CAMPO · REGIÓN ABIERTA</small><h3>Pokédex</h3><p>Elige a tus compañeros, revisa sus datos y prepara sus movimientos.</p></div>
        <div class="pixel-dex-progress"><strong>${unlockedCount}<small> / ${POKEMON_KEYS.length}</small></strong><span>REGISTRADOS</span><i><b style="width:${Math.round(unlockedCount / POKEMON_KEYS.length * 100)}%"></b></i></div>
      </header>
      <div class="pixel-dex-search-row">
        <label class="pixel-dex-search"><span>BUSCAR POR NOMBRE, TIPO O NÚMERO</span><input type="search" data-collection-search value="${escapeHtml(this.collectionSearch)}" autocomplete="off" placeholder="Ej. Pikachu, fuego o 25" aria-label="Buscar Pokémon por nombre, tipo o número"></label>
        <small class="pixel-dex-result-count" role="status" aria-live="polite">${filteredKeys.length ? `${visibleKeys.length} / ${filteredKeys.length} POKÉMON` : "0 RESULTADOS"}</small>
      </div>
      ${visibleKeys.length ? `<div class="pixel-dex-grid">${visibleKeys.map(key => {
        const pokemon = POKEMON[key];
        const record = profile.collection.unlocked[key];
        const rarityId = record ? record.rarity : getPokemonRarity(key);
        const rarity = RARITIES[rarityId];
        const selected = profile.collection.selected === key;
        const favorite = profile.collection.favorites.includes(key);
        const effective = record ? getPokemonEffectiveStats(key, record.potential) : null;
        const cost = record ? this.service.getUpgradeCost(key) : null;
        const levelCost = record ? this.service.getLevelUpgradeCost(key) : null;
        const moveOptions = record ? getMoveOptions(key, record) : [];
        const moveCount = moveOptions.filter(move => move.unlocked).length;
        const speciesMoveCount = moveOptions.length;
        return `<article class="pixel-dex-entry${record ? " is-unlocked" : " is-locked"}${selected ? " is-selected" : ""}" data-pokemon="${key}" style="--rarity-color:${rarity.color}">
          <div class="pixel-dex-art"><canvas width="96" height="96" data-pokemon="${key}"></canvas>${record ? "" : `<span class="pixel-lock-mark" aria-label="Bloqueado">${iconMarkup("lock")}</span>`}<button type="button" class="favorite-toggle pixel-favorite-toggle" data-action="favorite-pokemon" data-pokemon="${key}" aria-label="${favorite ? "Quitar de favoritos" : "Añadir a favoritos"}" ${record ? "" : "disabled"}>${favorite ? "★" : "☆"}</button><span class="pixel-dex-number">N.º ${key}</span></div>
          <div class="pixel-dex-heading"><div><h4>${pokemon.name}</h4><small>${rarity.name}</small></div>${selected ? '<span class="pixel-active-tag">ACTIVO</span>' : ""}</div>
          ${record ? `<div class="pixel-pokemon-stats"><span>NIVEL <b>${record.level}/15</b></span><span>ATAQUES <b>${moveCount}/${speciesMoveCount}</b></span><span>POTENCIAL <b>${Math.round(record.potential * 100)}%</b></span><span>VIDA <b>${effective.hp}</b></span><span>VELOCIDAD <b>${effective.speed}</b></span><span>PUÑO <b>${effective.attack}</b></span></div>
            <small class="pixel-match-record">${record.stats.matches} combates · ${record.stats.wins} victorias · ${record.stats.kos} KOs</small>
            <div class="pixel-dex-actions">
              <button type="button" class="collection-select" data-action="select-pokemon" data-pokemon="${key}">${selected ? "EN TU EQUIPO" : "ELEGIR PARA COMBATE"}</button>
              <button type="button" class="collection-moves" data-action="edit-moves" data-pokemon="${key}">MOVIMIENTOS · ${record.equippedMoveIds.filter(Boolean).length}/4</button>
              <button type="button" class="collection-level" data-action="upgrade-pokemon-level" data-pokemon="${key}" ${levelCost === null ? "disabled" : ""}>${levelCost === null ? "NIVEL MÁXIMO" : `SUBIR NIVEL · ${coinMarkup(levelCost)}`}</button>
              <button type="button" class="collection-upgrade" data-action="upgrade-pokemon" data-pokemon="${key}" ${cost === null ? "disabled" : ""}>${cost === null ? "POTENCIAL MÁXIMO" : `MEJORAR · ${coinMarkup(cost)}`}</button>
              ${profile.avatar === key ? '<small class="avatar-current">AVATAR ACTUAL</small>' : `<button type="button" class="avatar-button" data-action="set-avatar" data-pokemon="${key}">USAR COMO AVATAR</button>`}
            </div>`
            : '<small class="pixel-locked-copy">ENCUÉNTRALO EN UN COFRE</small>'}
        </article>`;
      }).join("")}</div>` : `<p class="pixel-dex-empty" role="status">No se encontraron Pokémon con esa búsqueda.</p>`}
      ${visibleKeys.length < filteredKeys.length ? `<button type="button" class="progress-action pixel-load-more collection-load-more" data-action="load-more-collection">CARGAR MÁS · ${Math.min(60, filteredKeys.length - visibleKeys.length)} DE ${filteredKeys.length - visibleKeys.length} RESULTADOS</button>` : ""}
    </div>`;
  }

  renderChests() {
    const profile = this.service.profile;
    const tower = profile.tower || {};
    const hoopaDefeated = tower.hoopaDefeated === true ||
      Number(profile.hoopaIsland?.bossDefeats) >= 3;
    const towerGateOpen = hoopaDefeated && tower.gengarDefeated && !tower.completed;
    const towerParty = towerGateOpen && Array.isArray(tower.team) && tower.team.length === 3
      ? tower.team.slice(1)
      : [];
    const gateCompanions = towerParty.map((key, index) =>
      `<canvas class="treasure-room-party-member treasure-room-party-member-${index + 1}" width="96" height="96" data-pokemon="${escapeHtml(key)}" aria-hidden="true"></canvas>`
    ).join("");
    const result = this.lastChestResult;
    const resultPokemon = result ? POKEMON[result.pokemon] : null;
    const resultTypes = resultPokemon ? resultPokemon.types || [resultPokemon.type] : [];
    const history = profile.chests.history.slice(0, 8).map(item =>
      `<div><span class="rarity-dot" style="--rarity-color:${RARITIES[item.rarity].color}"></span><b>${POKEMON[item.pokemon].name}</b><small>${RARITIES[item.rarity].name}${item.duplicate ? ` · +${item.compensation} monedas` : " · nuevo"}${item.freeOpening ? " · gratis" : ""}</small><time>${new Date(item.date).toLocaleDateString("es-ES")}</time></div>`
    ).join("");
    const selectedChest = result ? CHESTS.find(chest => chest.id === result.chestId) : null;
    const rouletteItems = this.chestRouletteItems || [];
    const rouletteMarkup = rouletteItems.map(item => `<div class="chest-gacha-card${item.winner ? " is-winner" : ""}" data-rarity="${item.rarity}"${item.winner ? ' data-gacha-winner="true"' : ""} style="--rarity-color:${RARITIES[item.rarity].color}">
      <canvas width="64" height="64" data-pokemon="${escapeHtml(item.pokemon)}"></canvas>
      <b>${escapeHtml(POKEMON[item.pokemon].name)}</b><small>${escapeHtml(RARITIES[item.rarity].name)}</small>
    </div>`).join("");
    const resultMarkup = result ? `<section class="chest-reveal-scene chest-gacha-screen rarity-${result.rarity}${this.chestRevealComplete ? " is-revealed" : ""}${this.chestRevealSkipped ? " is-skipped" : ""}" data-chest="${result.chestId}" style="--rarity-color:${RARITIES[result.rarity].color}" role="dialog" aria-modal="true" aria-labelledby="chest-gacha-title" aria-describedby="chest-gacha-status">
      <header class="chest-gacha-heading">
        <small>${escapeHtml(selectedChest.name.toUpperCase())} · RESULTADO SELLADO</small>
        <h2 id="chest-gacha-title" class="chest-gacha-title">${this.chestRevealComplete ? "¡POKÉMON OBTENIDO!" : "RULETA DE PREMIOS"}</h2>
        <p>La recompensa ya está asegurada. ¡Mira cómo se detiene la ruleta!</p>
      </header>
      <div class="chest-gacha-chest" aria-hidden="true">
        <span class="chest-gacha-chest-glow"></span>
        <span class="chest-gacha-chest-body"><i></i></span>
        <span class="chest-gacha-chest-lid"></span>
      </div>
      <div class="chest-gacha-reel" role="img" aria-label="Ruleta visual de Pokémon. El premio se ha determinado antes de iniciar la animación.">
        <div class="chest-gacha-track">${rouletteMarkup}</div>
        <span class="chest-gacha-marker" aria-hidden="true"><i></i></span>
      </div>
      <p id="chest-gacha-status" class="chest-gacha-status" role="status" aria-live="polite">${this.chestRevealComplete ? "¡La ruleta se ha detenido!" : "Girando · el resultado no puede cambiarse."}</p>
      <div class="chest-gacha-result" role="status" aria-live="polite"${this.chestRevealComplete ? "" : " hidden"}>
        <div class="chest-gacha-result-art">
          <canvas class="chest-gacha-winner-sprite" width="128" height="128" data-pokemon="${escapeHtml(result.pokemon)}"></canvas>
          <div class="chest-gacha-burst" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i><i>✧</i><i>✦</i><i>✧</i><i>✦</i><i>✧</i></div>
        </div>
        <div class="chest-gacha-result-copy">
          <span class="chest-gacha-new">${result.duplicate ? "DUPLICADO" : "✦ NUEVO ✦"}</span>
          <h3>${escapeHtml(resultPokemon.name)}</h3>
          <div class="chest-gacha-tags"><b>${escapeHtml(RARITIES[result.rarity].name)}</b>${resultTypes.map(type => `<span>${escapeHtml(type)}</span>`).join("")}</div>
          <p>${result.duplicate
            ? `Ya estaba en tu colección · recibes ${coinMarkup(result.compensation)} monedas.`
            : "Un nuevo compañero se une a tu equipo."}${result.freeOpening ? " · Apertura gratuita." : ""}</p>
        </div>
      </div>
      <div class="chest-gacha-actions">
        <button type="button" class="chest-gacha-skip" data-action="skip-chest-animation"${this.chestRevealComplete ? " hidden" : ""}>SALTAR RULETA</button>
        <button type="button" class="chest-reveal-continue" data-action="dismiss-chest-reveal"${this.chestRevealComplete ? "" : " hidden"}>CONTINUAR</button>
      </div>
    </section>` : "";
    const chestButtons = CHESTS.map(chest => {
      const oddsLabel = Object.entries(chest.odds)
        .filter(([, chance]) => chance > 0)
        .map(([rarity, chance]) => `${RARITIES[rarity].name} ${chance}%`)
        .join(", ");
      const balance = profile.wallet.balance;
      const unlimitedOpening = profile.unlimitedChestOpenings;
      const freeOpening = unlimitedOpening || profile.freeChestOpenings > 0;
      const affordability = unlimitedOpening
        ? "Aperturas gratis ilimitadas activas."
        : freeOpening
        ? `${profile.freeChestOpenings} aperturas gratis disponibles.`
        : balance >= chest.price
        ? "Tienes saldo suficiente."
        : `Te faltan ${chest.price - balance} monedas.`;
      const available = unlimitedOpening || freeOpening || balance >= chest.price;
      const priceLabel = unlimitedOpening
        ? `Aperturas ilimitadas para ${escapeHtml(chest.name)}.`
        : freeOpening
        ? `Apertura gratis disponible para ${escapeHtml(chest.name)}.`
        : `Abrir ${escapeHtml(chest.name)} por ${chest.price} monedas.`;
      return `<button type="button" class="treasure-chest-hitbox treasure-chest-${chest.id}${available ? "" : " is-unaffordable"}${freeOpening ? " has-free-opening" : ""}" data-action="confirm-chest" data-chest="${chest.id}" title="${escapeHtml(oddsLabel)}" aria-label="${priceLabel} ${escapeHtml(affordability)} Probabilidades: ${escapeHtml(oddsLabel)}.">
        <span class="treasure-chest-label"><strong>${escapeHtml(chest.name)}</strong><small>${coinMarkup(chest.price)}</small><em>${unlimitedOpening ? "GRATIS · ILIMITADOS" : freeOpening ? `GRATIS · ${profile.freeChestOpenings} RESTANTES` : available ? "E · ABRIR" : `FALTAN ${chest.price - balance}`}</em></span>
      </button>`;
    }).join("");
    return `<div class="pixel-page pixel-chest-page treasure-room-world">
      ${resultMarkup}
      <header class="treasure-room-hud">
        <button type="button" class="treasure-room-exit" data-action="exit-chest-room" aria-label="Volver al menú principal">← HUB</button>
        <div class="treasure-room-title"><small>TESOROS DE LA REGIÓN</small><h2>SALÓN DE COFRES</h2></div>
        <div class="treasure-room-ledger"><span class="pixel-treasury-balance">${coinMarkup(profile.wallet.balance)} <small>MONEDAS</small></span><div class="pixel-chest-count"><b>${profile.chests.opened}</b><span>ABIERTOS</span></div>${profile.unlimitedChestOpenings ? `<div class="pixel-chest-count pixel-free-chest-count" aria-label="Aperturas de cofres ilimitadas"><b>∞</b><span>GRATIS</span></div>` : profile.freeChestOpenings > 0 ? `<div class="pixel-chest-count pixel-free-chest-count" aria-label="${profile.freeChestOpenings} aperturas gratis"><b>${profile.freeChestOpenings}</b><span>GRATIS</span></div>` : ""}</div>
      </header>
      <section class="treasure-room-scene" aria-label="Sala del tesoro explorable. Acércate a un cofre y pulsa E, o haz clic para ver su precio y probabilidades.">
        <div class="treasure-room-map">
          <img class="treasure-room-art" src="assets/ui/treasure-room-map.png?v=chest-room-2" alt="Sala de piedra pixel-art con cuatro cofres y una alfombra roja central" fetchpriority="high">
          <div class="treasure-room-atmosphere" aria-hidden="true"><i></i><i></i><i></i></div>
          ${hoopaDefeated ? `<div class="treasure-room-tower-gate${towerGateOpen ? " is-open" : ""}" aria-hidden="true"></div>` : ""}
          ${chestButtons}
          ${gateCompanions}
          <canvas class="treasure-room-player" width="128" height="128" role="img" aria-label="${escapeHtml(profile.username || "Entrenador")} explorando la sala"></canvas>
        </div>
      </section>
      ${hoopaDefeated ? `<section class="tower-alert-entry${towerGateOpen ? " is-investigated" : ""}" aria-labelledby="tower-alert-title">
        <span class="tower-alert-sigil" aria-hidden="true">✦</span>
        <div><small>${tower.completed ? "NUEVO OBJETIVO DE HISTORIA" : tower.investigated ? "SEÑAL ESPECTRAL · ACTIVA" : "NOTIFICACIÓN URGENTE · LEMI"}</small>
          <h3 id="tower-alert-title">${tower.completed ? "La compuerta vuelve a estar en silencio" : towerGateOpen ? "La guardia ha abierto el paso" : tower.gengarDefeated ? "Las escaleras de la torre siguen abiertas" : "¡Quince espectros salen de la compuerta!"}</h3>
          <p>${tower.completed ? "La energía señala ahora hacia un lugar más allá de la torre." : towerGateOpen ? "Acércate a la puerta oscura del fondo. Tu equipo entrará contigo." : tower.gengarDefeated ? `Expedición: ${tower.highestFloor}/20 plantas superadas.` : "Elige tres Pokémon para defender el salón de cofres."}</p>
        </div>
        ${tower.gengarDefeated ? tower.unlocked
          ? `<button type="button" class="tower-alert-button" data-action="open-tower-portal">CONTINUAR EXPEDICIÓN <span aria-hidden="true">→</span></button>`
          : ""
          : `<button type="button" class="tower-alert-button" data-action="open-tower-portal">${tower.team?.length === 3 ? "DEFENDER EL SALÓN" : "ELEGIR 3 POKÉMON"} <span aria-hidden="true">→</span></button>`}
      </section>` : ""}
      <p id="treasure-room-prompt" class="treasure-room-prompt" role="status" aria-live="polite">WASD / flechas para moverte · clic en el suelo para caminar.</p>
      <footer class="treasure-room-controls"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> MOVER</span><span><kbd>E</kbd> ABRIR COFRE</span><span><kbd>ESC</kbd> VOLVER AL HUB</span></footer>
      <details class="treasure-room-history">
        <summary>HALLAZGOS <b>${profile.chests.opened}</b></summary>
        <section class="pixel-treasure-log"><header class="pixel-section-heading"><span class="pixel-section-stamp">04</span><div><small>REGISTRO DE EXPLORACIÓN</small><h3>ÚLTIMOS HALLAZGOS</h3></div></header><div class="chest-history">${history || '<p class="empty-progress">Todavía no has abierto cofres.</p>'}</div></section>
      </details>
    </div>`;
  }

  renderSettings() {
    const fullscreen = Boolean(document.fullscreenElement);
    const redeemedCreatorCodes = this.service.profile.redeemedCreatorCodes;
    const redeemedCreatorCodeCount = CREATOR_CODES.filter(code => redeemedCreatorCodes.includes(code)).length;
    const allCreatorCodesRedeemed = redeemedCreatorCodeCount === CREATOR_CODES.length;
    return `<section class="pixel-page pixel-settings-page">
      <header class="pixel-settings-intro"><span class="pixel-settings-mark">${iconMarkup("settings")}</span><div><small class="pixel-page-eyebrow">PREFERENCIAS DE JUEGO</small><h3>Prepara tu aventura</h3><p>Controles de pantalla, accesibilidad y recompensas especiales.</p></div></header>
      <div class="pixel-settings-list">
      <article class="pixel-settings-row creator-code-card">
        <span class="pixel-setting-number">01</span><div class="pixel-setting-copy"><small class="pixel-page-eyebrow">CÓDIGOS DE CREADOR</small><h3>Canjea una recompensa</h3><p>Introduce un código de creador para desbloquear la recompensa que le corresponde. Los códigos no se muestran en esta pantalla.</p></div>
        <form id="creator-code-form" class="creator-code-form">
          <label class="screen-reader-only" for="creator-code-input">Pon tu código aquí</label>
          <div class="creator-code-entry">
            <input id="creator-code-input" name="creatorCode" type="text" placeholder="Pon tu código aquí" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40" required ${allCreatorCodesRedeemed ? "disabled" : ""}>
            <button type="submit" class="progress-action" ${allCreatorCodesRedeemed ? "disabled" : ""}>${allCreatorCodesRedeemed ? "TODOS CANJEADOS" : "CANJEAR"}</button>
          </div>
          <p class="creator-code-status" role="status">${allCreatorCodesRedeemed ? "Ya canjeaste todos los códigos disponibles en este perfil." : redeemedCreatorCodeCount ? `Has canjeado ${redeemedCreatorCodeCount} de ${CREATOR_CODES.length} códigos. Puedes canjear otro.` : ""}</p>
        </form>
      </article>
      <article class="pixel-settings-row">
        <span class="pixel-setting-number">02</span><div class="pixel-setting-copy"><small class="pixel-page-eyebrow">PANTALLA</small><h3>Modo de visualización</h3><p>Entra o sal de pantalla completa sin perder el contenido del menú.</p></div>
        <button type="button" class="progress-action settings-action" data-action="toggle-fullscreen">${fullscreen ? "SALIR DE PANTALLA COMPLETA" : "ACTIVAR PANTALLA COMPLETA"}</button>
      </article>
      <article class="pixel-settings-row">
        <span class="pixel-setting-number">03</span><div class="pixel-setting-copy"><small class="pixel-page-eyebrow">ACCESIBILIDAD</small><h3>Movimiento visual</h3><p>Reduce las animaciones decorativas de menús, cofres y transiciones. No altera el combate.</p></div>
        <button type="button" class="progress-action settings-action" data-action="toggle-reduced-motion" aria-pressed="${this.preferences.reducedMotion}">${this.preferences.reducedMotion ? "ANIMACIONES REDUCIDAS · ACTIVADO" : "ANIMACIONES REDUCIDAS · DESACTIVADO"}</button>
      </article>
      <article class="pixel-settings-row">
        <span class="pixel-setting-number">04</span><div class="pixel-setting-copy"><small class="pixel-page-eyebrow">COMBATE</small><h3>Sacudidas de pantalla</h3><p>Desactiva el movimiento de cámara al recibir golpes o ejecutar impactos. No cambia el daño ni los efectos del combate.</p></div>
        <button type="button" class="progress-action settings-action" data-action="toggle-screen-shake" aria-pressed="${this.preferences.disableScreenShake}">${this.preferences.disableScreenShake ? "SACUDIDAS DE PANTALLA · DESACTIVADAS" : "SACUDIDAS DE PANTALLA · ACTIVADAS"}</button>
      </article>
      <article class="pixel-settings-row pixel-audio-settings">
        <span class="pixel-setting-number">05</span><div class="pixel-setting-copy"><small class="pixel-page-eyebrow">AUDIO</small><h3>Música y sonidos</h3><p>Ajusta la música, el ambiente natural del menú y los efectos. El audio comienza tras tu primera interacción con el juego.</p></div>
        <div class="game-volume-control">
          <label for="game-sound-volume">VOLUMEN GENERAL <output id="game-sound-volume-value" for="game-sound-volume">${this.preferences.soundVolume}%</output></label>
          <input id="game-sound-volume" type="range" min="0" max="100" step="1" value="${this.preferences.soundVolume}" aria-label="Volumen general de música, ambiente y efectos">
          <button id="game-sound-toggle" class="progress-action settings-action" type="button" data-action="toggle-sound" aria-pressed="${this.preferences.soundVolume > 0}">${this.preferences.soundVolume === 0 ? "ACTIVAR AUDIO" : "SILENCIAR AUDIO"}</button>
        </div>
      </article>
      <article class="pixel-settings-row pixel-save-row">
        <span class="pixel-setting-number">06</span><div class="pixel-setting-copy"><small class="pixel-page-eyebrow">GUARDADO LOCAL</small><h3>Tu aventura permanece aquí</h3><p>Los ajustes visuales y el progreso se guardan en este dispositivo. El modo individual no necesita conexión.</p></div>
        <span class="pixel-save-status"><i aria-hidden="true"></i> GUARDADO EN ESTE DISPOSITIVO</span>
      </article>
      </div>
    </section>`;
  }
}
