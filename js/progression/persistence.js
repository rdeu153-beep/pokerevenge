const BASE_STORAGE_KEY = "pokerevenge.progression.v1";
const TOWER_TEST_MODE = ["localhost", "127.0.0.1"].includes(globalThis.location?.hostname) &&
  new URLSearchParams(globalThis.location?.search || "").get("towerTest") === "1";
const STORAGE_KEY = TOWER_TEST_MODE ? `${BASE_STORAGE_KEY}.tower-test` : BASE_STORAGE_KEY;
const BACKUP_KEY = `${STORAGE_KEY}.backup`;
const SCHEMA_VERSIONS = new Set([1, 2, 3]);

export function isTowerTestMode() {
  return TOWER_TEST_MODE;
}

function isSnapshot(value) {
  return value && typeof value === "object" &&
    SCHEMA_VERSIONS.has(value.schemaVersion) &&
    value.profile && typeof value.profile === "object" &&
    typeof value.profile.id === "string" &&
    value.profile.wallet && Number.isInteger(value.profile.wallet.balance) &&
    value.profile.ranked && Number.isInteger(value.profile.ranked.elo) &&
    value.profile.collection && value.profile.collection.unlocked &&
    typeof value.profile.collection.unlocked === "object";
}

function parseSnapshot(raw, source) {
  let value;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    throw new Error(`El guardado ${source} no contiene JSON válido.`, { cause: error });
  }
  if (!isSnapshot(value)) throw new Error(`El guardado ${source} tiene un formato no compatible.`);
  return value;
}

export async function loadProgressionSnapshot() {
  if (!TOWER_TEST_MODE && globalThis.pokerevengeStorage) return globalThis.pokerevengeStorage.load();
  if (!globalThis.localStorage) throw new Error("No hay un almacenamiento local disponible para el progreso.");

  const primary = localStorage.getItem(STORAGE_KEY);
  const backup = localStorage.getItem(BACKUP_KEY);
  if (primary === null && backup === null) return null;

  if (primary !== null) {
    try {
      return parseSnapshot(primary, "principal");
    } catch (primaryError) {
      if (backup === null) throw primaryError;
      try {
        const recovered = parseSnapshot(backup, "de respaldo");
        localStorage.setItem(STORAGE_KEY, JSON.stringify(recovered));
        return recovered;
      } catch (backupError) {
        throw new Error("El guardado principal y su copia de respaldo están dañados.", { cause: backupError });
      }
    }
  }

  const recovered = parseSnapshot(backup, "de respaldo");
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recovered));
  return recovered;
}

export async function saveProgressionSnapshot(snapshot) {
  if (!isSnapshot(snapshot)) throw new Error("Se rechazó un perfil de progreso con formato incorrecto.");
  if (!TOWER_TEST_MODE && globalThis.pokerevengeStorage) return globalThis.pokerevengeStorage.save(snapshot);
  if (!globalThis.localStorage) throw new Error("No hay un almacenamiento local disponible para el progreso.");

  const serialized = JSON.stringify(snapshot);
  const current = localStorage.getItem(STORAGE_KEY);
  if (current !== null) {
    let currentIsValid = true;
    try {
      parseSnapshot(current, "principal");
    } catch {
      currentIsValid = false;
    }
    if (currentIsValid) localStorage.setItem(BACKUP_KEY, current);
  }
  localStorage.setItem(STORAGE_KEY, serialized);
}
