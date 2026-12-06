const SAVE_KEY = "pokemon-forager:saves:v1";
const SETTINGS_KEY = "pokemon-forager:settings:v1";

function readJson(key, fallback) {
  const raw = localStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.error(`No se pudo leer el almacenamiento "${key}".`, error);
    throw new Error("Los datos guardados están dañados. Descarga o elimina la partida para continuar.");
  }
}

function readSaveStore() {
  const store = readJson(SAVE_KEY, { version: 1, saves: [] });
  if (!store || store.version !== 1 || !Array.isArray(store.saves) ||
      store.saves.some(save => !save || typeof save.id !== "string" || typeof save.name !== "string")) {
    throw new Error("El formato de las partidas no es compatible con esta versión.");
  }
  return store;
}

export function listSaves() {
  return readSaveStore().saves.slice().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getSave(id) {
  return readSaveStore().saves.find(save => save.id === id) || null;
}

export function createSave(save) {
  const store = readSaveStore();
  store.saves.push(save);
  localStorage.setItem(SAVE_KEY, JSON.stringify(store));
  return save;
}

export function saveGame(save) {
  const store = readSaveStore();
  const index = store.saves.findIndex(item => item.id === save.id);
  if (index < 0) throw new Error("No se encontró la partida que se iba a guardar.");
  store.saves[index] = { ...save, updatedAt: Date.now() };
  localStorage.setItem(SAVE_KEY, JSON.stringify(store));
  return store.saves[index];
}

export function deleteSave(id) {
  const store = readSaveStore();
  const next = store.saves.filter(save => save.id !== id);
  if (next.length === store.saves.length) return false;
  store.saves = next;
  localStorage.setItem(SAVE_KEY, JSON.stringify(store));
  return true;
}

export function readSettings() {
  const saved = readJson(SETTINGS_KEY, {});
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    throw new Error("El formato de las preferencias no es válido.");
  }
  const defaultControls = { up: "w", down: "s", left: "a", right: "d", interact: "e" };
  const controls = Object.fromEntries(Object.entries(defaultControls).map(([key, fallback]) => {
    const value = saved.controls?.[key];
    return [key, typeof value === "string" && value.length > 0 && value.length <= 16 ? value : fallback];
  }));
  return {
    volume: Number.isFinite(saved.volume) ? Math.min(1, Math.max(0, saved.volume)) : 0.35,
    uiScale: ["small", "normal", "large"].includes(saved.uiScale) ? saved.uiScale : "normal",
    resolution: ["low", "auto", "high"].includes(saved.resolution) ? saved.resolution : "auto",
    fullscreen: Boolean(saved.fullscreen),
    controls
  };
}

export function writeSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
