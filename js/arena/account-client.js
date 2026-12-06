import { WORKER_URL } from "./online.js?v=accounts-2";

const SESSION_KEY = "pokerevenge.account.session.v1";

export class AccountClient {
  constructor({ onStatus = () => {}, onPresenceMessage = () => {}, onPresenceStatus = () => {} } = {}) {
    this.onStatus = onStatus;
    this.onPresenceMessage = onPresenceMessage;
    this.onPresenceStatus = onPresenceStatus;
    this.token = localStorage.getItem(SESSION_KEY) || "";
    this.username = "";
    this.profileRevision = 0;
    this.pendingProfile = null;
    this.syncPromise = null;
    this.syncRetryTimer = 0;
    this.presenceSocket = null;
    this.presenceTimer = 0;
    this.presenceStopped = false;
  }

  get isAuthenticated() {
    return Boolean(this.token && this.username);
  }

  async request(path, { method = "GET", body, authenticated = true } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (authenticated && this.token) headers.Authorization = `Bearer ${this.token}`;
    const response = await fetch(`${WORKER_URL}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    let result;
    try {
      result = await response.json();
    } catch (error) {
      throw new Error(`El servicio de cuentas respondió con un formato no válido (${response.status}).`, { cause: error });
    }
    if (!response.ok) {
      const failure = new Error(result.error || `La solicitud falló (${response.status}).`);
      failure.status = response.status;
      throw failure;
    }
    return result;
  }

  acceptSession(result) {
    if (typeof result.token !== "string" || !/^[a-f0-9]{64}$/.test(result.token) ||
        typeof result.account?.username !== "string") {
      throw new Error("La respuesta de inicio de sesión no es válida.");
    }
    this.token = result.token;
    this.username = result.account.username;
    this.profileRevision = result.profileRevision || 0;
    localStorage.setItem(SESSION_KEY, this.token);
    this.presenceStopped = false;
    this.connectPresence().catch(error => this.onPresenceStatus("error", error));
    this.onStatus("authenticated");
    return result;
  }

  async register(username, password, profile = null) {
    return this.acceptSession(await this.request("/api/accounts/register", {
      method: "POST",
      authenticated: false,
      body: { username, password, profile }
    }));
  }

  async login(username, password) {
    return this.acceptSession(await this.request("/api/accounts/login", {
      method: "POST",
      authenticated: false,
      body: { username, password }
    }));
  }

  async restoreSession() {
    if (!this.token) return null;
    try {
      const result = await this.request("/api/accounts/me");
      this.username = result.account.username;
      this.profileRevision = result.profileRevision || 0;
      this.presenceStopped = false;
      this.connectPresence().catch(error => this.onPresenceStatus("error", error));
      this.onStatus("authenticated");
      return result;
    } catch (error) {
      if (error.status === 401) {
        this.clearSession();
        this.onStatus("signed-out");
        return null;
      }
      this.onStatus("offline", error);
      return null;
    }
  }

  async logout() {
    let failure = null;
    this.presenceStopped = true;
    this.closePresence();
    clearTimeout(this.syncRetryTimer);
    this.syncRetryTimer = 0;
    try {
      if (this.token) await this.request("/api/accounts/session", { method: "DELETE" });
    } catch (error) {
      failure = error;
    } finally {
      this.clearSession();
      this.onStatus("signed-out");
    }
    if (failure) throw failure;
  }

  clearSession() {
    this.token = "";
    this.username = "";
    this.profileRevision = 0;
    this.pendingProfile = null;
    clearTimeout(this.syncRetryTimer);
    this.syncRetryTimer = 0;
    localStorage.removeItem(SESSION_KEY);
  }

  syncProfile(snapshot) {
    if (!this.isAuthenticated) return;
    this.pendingProfile = structuredClone(snapshot);
    if (!this.syncPromise) {
      this.syncPromise = this.flushProfiles().finally(() => {
        this.syncPromise = null;
        if (this.pendingProfile && this.isAuthenticated && !this.syncRetryTimer) {
          this.syncRetryTimer = window.setTimeout(() => {
            this.syncRetryTimer = 0;
            this.syncProfile(this.pendingProfile);
          }, 5000);
        }
      });
    }
  }

  async flushProfiles() {
    while (this.pendingProfile && this.isAuthenticated) {
      const profile = this.pendingProfile;
      this.pendingProfile = null;
      profile.profile.username = this.username;
      try {
        const result = await this.request("/api/accounts/profile", {
          method: "PUT",
          body: { profile }
        });
        this.profileRevision = result.profileRevision;
        this.onStatus("synced");
      } catch (error) {
        this.pendingProfile = profile;
        this.onStatus("sync-error", error);
        return;
      }
    }
  }

  async getFriends() {
    return this.request("/api/friends");
  }

  async sendFriendRequest(username) {
    return this.request("/api/friends/requests", {
      method: "POST",
      body: { username }
    });
  }

  async respondToFriendRequest(requestId, action) {
    if (!/^[a-f0-9]{32}$/.test(requestId) || !["accept", "decline"].includes(action)) {
      throw new Error("La solicitud de amistad no es válida.");
    }
    return this.request(`/api/friends/requests/${requestId}/${action}`, { method: "POST", body: {} });
  }

  async connectPresence() {
    if (!this.isAuthenticated || this.presenceStopped || this.presenceSocket?.readyState < WebSocket.CLOSING) return;
    const { ticket } = await this.request("/api/presence/ticket", { method: "POST", body: {} });
    const url = new URL("/api/presence/ws", WORKER_URL);
    url.searchParams.set("ticket", ticket);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(url);
    this.presenceSocket = socket;
    socket.addEventListener("open", () => {
      this.onPresenceStatus("connected");
      this.presenceTimer = window.setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "ping" }));
      }, 30000);
    });
    socket.addEventListener("message", event => {
      try {
        this.onPresenceMessage(JSON.parse(event.data));
      } catch (error) {
        this.onPresenceStatus("error", error);
      }
    });
    socket.addEventListener("error", () => {
      this.onPresenceStatus("error", new Error("No se pudieron recibir notificaciones de amistad."));
    });
    socket.addEventListener("close", () => {
      clearInterval(this.presenceTimer);
      this.presenceTimer = 0;
      if (this.presenceSocket === socket) this.presenceSocket = null;
      if (this.presenceStopped || !this.isAuthenticated) return;
      this.onPresenceStatus("reconnecting");
      window.setTimeout(() => {
        this.connectPresence().catch(error => this.onPresenceStatus("error", error));
      }, 2500);
    });
  }

  closePresence() {
    clearInterval(this.presenceTimer);
    this.presenceTimer = 0;
    this.presenceSocket?.close(1000, "Fin de sesión.");
    this.presenceSocket = null;
  }
}
