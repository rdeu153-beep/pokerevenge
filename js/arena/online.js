const MAX_RELAY_BYTES = 65536;
const ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;
export const WORKER_URL = ["localhost", "127.0.0.1"].includes(location.hostname)
  ? "http://127.0.0.1:8787"
  : "https://pokerevenge-pvp.pokerevenge.workers.dev";

export class OnlineRoom {
  constructor({ onMessage, onStatus }) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.socket = null;
    this.role = null;
    this.code = null;
    this.hostToken = null;
  }

  async create() {
    const response = await fetch(`${WORKER_URL}/api/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    const room = await response.json();
    if (!response.ok) throw new Error(room.error || "No se pudo crear la sala.");
    this.code = room.code;
    this.hostToken = room.hostToken;
    this.role = "host";
    await this.connect();
    return this.code;
  }

  async join(code) {
    const normalizedCode = String(code).trim().toUpperCase();
    if (!ROOM_CODE_PATTERN.test(normalizedCode)) {
      throw new Error("El código debe tener 8 caracteres.");
    }
    this.code = normalizedCode;
    this.role = "guest";
    await this.connect();
    return this.code;
  }

  connect() {
    const url = new URL(`/api/rooms/${this.code}/ws`, WORKER_URL);
    if (this.hostToken) url.searchParams.set("token", this.hostToken);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      this.socket = socket;
      let opened = false;
      const timeout = window.setTimeout(() => {
        socket.close();
        reject(new Error("La conexión con la sala tardó demasiado."));
      }, 12000);
      socket.addEventListener("open", () => {
        opened = true;
        window.clearTimeout(timeout);
        this.onStatus("connected");
        resolve();
      }, { once: true });
      socket.addEventListener("message", event => {
        if (typeof event.data !== "string" || new TextEncoder().encode(event.data).length > MAX_RELAY_BYTES) {
          socket.close(1009, "Mensaje demasiado grande.");
          this.onStatus("error", new Error("La sala recibió un mensaje demasiado grande."));
          return;
        }
        try {
          this.onMessage(JSON.parse(event.data));
        } catch (error) {
          this.onStatus("error", error);
          socket.close(1007, "Mensaje no válido.");
        }
      });
      socket.addEventListener("error", () => {
        window.clearTimeout(timeout);
        const error = new Error("No se pudo conectar con la sala online.");
        if (opened) this.onStatus("error", error);
        else reject(error);
      }, { once: true });
      socket.addEventListener("close", event => {
        window.clearTimeout(timeout);
        this.onStatus("closed", new Error(event.reason || "La conexión con tu rival se cerró."));
      });
    });
  }

  send(message) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("La conexión online no está abierta.");
    }
    const serialized = JSON.stringify(message);
    if (new TextEncoder().encode(serialized).length > MAX_RELAY_BYTES) {
      throw new Error("El mensaje supera el límite de la sala.");
    }
    this.socket.send(serialized);
  }

  close() {
    if (this.socket && this.socket.readyState < WebSocket.CLOSING) this.socket.close(1000, "Fin de la partida.");
    this.socket = null;
  }
}
