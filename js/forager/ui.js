import { BIOMES, BUILDINGS, RECIPES, RESOURCE, SPECIES, STARTER_OPTIONS, xpForNextLevel } from "./data.js";
import { drawMap, getPortrait } from "./renderer.js";
import { listSaves, readSettings, writeSettings } from "./storage.js";
import { biomeAt } from "./world.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const safe = value => String(value).replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

export class GameUI {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.engine = null;
    try {
      this.settings = readSettings();
    } catch (error) {
      console.error("No se pudieron cargar las preferencias.", error);
      this.settings = { volume: 0.35, uiScale: "normal", resolution: "auto", fullscreen: false, controls: { up: "w", down: "s", left: "a", right: "d", interact: "e" } };
      window.setTimeout(() => this.showError(error), 0);
    }
    this.panel = null;
    this.toastId = 0;
    this.starter = STARTER_OPTIONS[0];
    this.pendingDeleteId = null;
    this.bindingDirection = null;
    this.settingsOpen = false;
    this.touchDirection = null;
    this.bindStaticControls();
    this.applySettings();
    this.refreshTitle();
  }

  attachEngine(engine) {
    this.engine = engine;
    engine.setSettings(this.settings);
    this.bindGameControls();
  }

  bindStaticControls() {
    $("#new-game").addEventListener("click", () => this.openNewGame());
    $("#continue-game").addEventListener("click", () => this.continueGame());
    $("#select-game").addEventListener("click", () => this.openSavePicker());
    $("#title-settings").addEventListener("click", () => this.openSettings());
    $("#title-credits").addEventListener("click", () => this.openCredits());
    $("#exit-game").addEventListener("click", () => this.exitGame());
    $("#modal-backdrop").addEventListener("click", event => {
      if (event.target === $("#modal-backdrop")) this.closeModal();
    });
    $("#modal").addEventListener("click", event => this.handleModalClick(event));
    $("#modal").addEventListener("submit", event => this.handleModalSubmit(event));
    $("#modal").addEventListener("input", event => this.handleSettingsChange(event));
    $("#modal").addEventListener("change", event => this.handleSettingsChange(event));
    $("#modal").addEventListener("click", event => {
      const starter = event.target.closest("[data-starter]");
      if (!starter) return;
      this.starter = starter.dataset.starter;
      $$("[data-starter]", $("#modal")).forEach(option => option.classList.toggle("selected", option === starter));
    });
    window.addEventListener("keydown", event => {
      if (!this.bindingDirection) return;
      if (["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      event.preventDefault();
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      this.settings.controls[this.bindingDirection] = key;
      this.bindingDirection = null;
      this.persistSettings();
      this.openSettings();
    });
    $("#panel-backdrop").addEventListener("click", () => this.closePanel());
    $("#game-panel").addEventListener("click", event => this.handlePanelClick(event));
    $("#game-panel").addEventListener("change", event => this.handlePanelChange(event));
    $("#game-screen").addEventListener("click", event => {
      const panelButton = event.target.closest("[data-panel]");
      if (panelButton) this.openPanel(panelButton.dataset.panel);
      const toolButton = event.target.closest("[data-tool]");
      if (toolButton && this.engine) this.engine.selectTool(toolButton.dataset.tool);
    });
    $("#save-button").addEventListener("click", () => this.engine?.save(true));
    $("#pause-button").addEventListener("click", () => this.openPanel("pause"));
    document.addEventListener("pointerup", () => this.releaseTouch());
    document.addEventListener("pointercancel", () => this.releaseTouch());
    $$(".touch-controls button").forEach(button => {
      button.addEventListener("pointerdown", event => {
        event.preventDefault();
        this.touchDirection = button.dataset.move;
        this.engine?.setDirection(this.touchDirection, true);
      });
      button.addEventListener("pointerleave", () => this.releaseTouch());
      button.addEventListener("pointercancel", () => this.releaseTouch());
    });
  }

  bindGameControls() {
    $("#game-panel").addEventListener("input", event => {
      if (event.target.matches("[data-setting]")) this.handleSettingsChange(event);
    });
  }

  refreshTitle() {
    try {
      const saves = listSaves();
      const latest = saves[0];
      $("#continue-game").disabled = !latest;
      $("#continue-name").textContent = latest ? `${latest.name} · nivel ${latest.data?.player?.level || 1}` : "No hay partida guardada";
    } catch (error) {
      $("#continue-game").disabled = true;
      $("#continue-name").textContent = "Error al leer las partidas";
      this.showModal(`<h2 id="modal-title">No se pudo leer el guardado</h2><p>${safe(error.message)}</p><div class="modal-actions"><button class="action-button primary" data-modal-action="close">Cerrar</button></div>`);
    }
  }

  openNewGame() {
    this.starter = STARTER_OPTIONS[0];
    const options = STARTER_OPTIONS.map(key => {
      const species = SPECIES[key];
      return `<button type="button" class="starter-option ${key === this.starter ? "selected" : ""}" data-starter="${key}">
        <img src="assets/forager/pokemon/${species.portrait}" alt="${safe(species.name)}">
        <b>${safe(species.name)}</b><span>${safe(species.type)}</span>
      </button>`;
    }).join("");
    this.showModal(`<h2 id="modal-title">Una nueva aventura</h2>
      <p>Elige tu nombre, tu aspecto y al primer Pokémon que te acompañará.</p>
      <form id="create-save">
        <label class="form-label" for="save-name">Nombre de la partida</label>
        <input id="save-name" class="form-field" name="name" maxlength="18" minlength="1" autocomplete="off" placeholder="Aventura de ..." required>
        <label class="form-label" for="save-outfit">Aventurero</label>
        <select id="save-outfit" class="form-field" name="outfit">
          <option value="explorer">Explorador/a</option>
          <option value="ranger">Guardián/a del bosque</option>
          <option value="researcher">Investigador/a</option>
        </select>
        <label class="form-label">Elige a tu compañero</label>
        <div class="starter-choice">${options}</div>
        <div class="modal-actions"><button type="button" class="action-button" data-modal-action="close">Cancelar</button><button class="action-button primary" type="submit">Comenzar aventura</button></div>
      </form>`);
    $("#save-name").focus();
  }

  handleModalSubmit(event) {
    if (event.target.id !== "create-save") return;
    event.preventDefault();
    const form = new FormData(event.target);
    const name = String(form.get("name") || "").trim();
    if (!name) {
      $("#save-name").focus();
      return;
    }
    this.closeModal();
    this.callbacks.onNewGame({ name: name.slice(0, 18), outfit: form.get("outfit"), starter: this.starter });
  }

  continueGame() {
    try {
      const save = listSaves()[0];
      if (save) this.loadSave(save.id);
    } catch (error) {
      this.showError(error);
    }
  }

  openSavePicker() {
    try {
      const saves = listSaves();
      if (!saves.length) {
        this.showModal(`<h2 id="modal-title">Aún no hay partidas</h2><p>Crea una nueva aventura y se guardará automáticamente en este navegador.</p><div class="modal-actions"><button class="action-button" data-modal-action="close">Cerrar</button><button class="action-button primary" data-modal-action="new-game">Crear partida</button></div>`);
        return;
      }
      const cards = saves.map(save => {
        const level = save.data?.player?.level || 1;
        const count = save.data?.pokemon?.length || 0;
        const day = save.data?.day || 1;
        const updated = new Date(save.updatedAt).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" });
        return `<div class="save-card"><div class="save-details"><b>${safe(save.name)}</b><small>Nivel ${level} · Día ${day} · ${count} Pokémon</small><small>Guardada: ${safe(updated)}</small></div>
          <div class="save-card-actions"><button class="tiny-action" data-save-action="load" data-save-id="${safe(save.id)}">Abrir</button><button class="tiny-action save-delete" data-save-action="delete" data-save-id="${safe(save.id)}">Eliminar</button></div></div>`;
      }).join("");
      this.showModal(`<h2 id="modal-title">Seleccionar partida</h2><p>El progreso se guarda de forma independiente para cada aventura.</p><div class="save-grid">${cards}</div><div class="modal-actions"><button class="action-button" data-modal-action="close">Cerrar</button><button class="action-button primary" data-modal-action="new-game">Nueva partida</button></div>`);
    } catch (error) {
      this.showError(error);
    }
  }

  loadSave(id) {
    this.closeModal();
    this.callbacks.onLoadSave(id);
  }

  handleModalClick(event) {
    const saveButton = event.target.closest("[data-save-action]");
    if (saveButton) {
      const { saveAction, saveId } = saveButton.dataset;
      if (saveAction === "load") this.loadSave(saveId);
      if (saveAction === "delete") this.confirmDelete(saveId);
      return;
    }
    const bindButton = event.target.closest("[data-bind]");
    if (bindButton) {
      this.bindingDirection = bindButton.dataset.bind;
      bindButton.textContent = "Pulsa una tecla…";
      return;
    }
    const action = event.target.closest("[data-modal-action]")?.dataset.modalAction;
    if (!action) return;
    if (action === "close") this.closeModal();
    if (action === "new-game") this.openNewGame();
    if (action === "settings") this.openSettings();
    if (action === "credits") this.openCredits();
    if (action === "saves") this.openSavePicker();
    if (action === "exit") this.exitGame();
    if (action === "confirm-delete" && this.pendingDeleteId) this.deleteSave(this.pendingDeleteId);
    if (action === "toggle-fullscreen") this.toggleFullscreen();
    if (action === "resume") {
      this.closeModal();
      this.closePanel();
    }
    if (action === "return-title") this.returnToTitle();
  }

  confirmDelete(id) {
    this.pendingDeleteId = id;
    let save;
    try {
      save = listSaves().find(item => item.id === id);
    } catch (error) {
      this.showError(error);
      return;
    }
    this.showModal(`<h2 id="modal-title">Eliminar partida</h2><p>Se eliminará de este navegador la aventura <b>${safe(save?.name || "seleccionada")}</b>. Esta acción no se puede deshacer.</p>
      <div class="modal-actions"><button class="action-button" data-modal-action="saves">Cancelar</button><button class="action-button danger" data-modal-action="confirm-delete">Eliminar</button></div>`);
  }

  deleteSave(id) {
    try {
      const { deleteSave } = this.callbacks.storage;
      deleteSave(id);
      this.pendingDeleteId = null;
      this.openSavePicker();
      this.refreshTitle();
      this.toast("Partida eliminada.");
    } catch (error) {
      this.showError(error);
    }
  }

  openCredits() {
    this.showModal(`<h2 id="modal-title">Créditos</h2>
      <p>Pokémon Forager es un proyecto de fan gratuito y sin fines comerciales. Pokémon pertenece a Nintendo, Creatures y GAME FREAK; este proyecto no está afiliado ni respaldado por sus titulares.</p>
      <div class="credit-list">
        <a href="https://sprites.pmdcollab.org/" target="_blank" rel="noopener noreferrer">Sprites animados: PMD Sprite Repository / SpriteCollab</a>
        <a href="https://github.com/PMDCollab/SpriteCollab/blob/master/LICENSE.md" target="_blank" rel="noopener noreferrer">Licencia de recursos: Creative Commons CC BY-NC 4.0</a>
        <a href="https://github.com/PMDCollab/SpriteCollab/blob/master/credit_names.txt" target="_blank" rel="noopener noreferrer">Registro de artistas y créditos de SpriteCollab</a>
        <a href="assets/forager/ATTRIBUTION.txt" target="_blank" rel="noopener">Atribución por Pokémon y fuentes exactas</a>
      </div>
      <div class="credit-note">Los sprites animados y retratos están en <code>assets/forager/</code>; los créditos por recurso se indican en el archivo de atribución. No se utilizan sprites provisionales para representar Pokémon.</div>
      <div class="modal-actions"><button class="action-button" data-modal-action="close">Cerrar</button></div>`);
  }

  openSettings() {
    this.settingsOpen = !$("#game-screen").classList.contains("hidden");
    if (this.settingsOpen) this.engine?.setPaused(true);
    this.showModal(this.settingsMarkup());
  }

  settingsMarkup() {
    const settings = this.settings;
    const binds = [
      ["up", "Arriba"], ["down", "Abajo"], ["left", "Izquierda"], ["right", "Derecha"], ["interact", "Interactuar"]
    ];
    const controls = binds.map(([key, label]) => `<div class="setting-row"><span>${label}</span><button type="button" class="action-button" data-bind="${key}">${safe(settings.controls[key])}</button></div>`).join("");
    return `<h2 id="modal-title">Ajustes</h2><p>Los cambios se aplican al instante y se guardan en este navegador.</p>
      <form class="settings-form" id="settings-form">
        <label class="setting-row"><span>Volumen de efectos</span><input data-setting="volume" type="range" min="0" max="1" step=".05" value="${settings.volume}"></label>
        <label class="setting-row"><span>Resolución del lienzo</span><select data-setting="resolution"><option value="low" ${settings.resolution === "low" ? "selected" : ""}>Baja · rendimiento</option><option value="auto" ${!settings.resolution || settings.resolution === "auto" ? "selected" : ""}>Adaptativa</option><option value="high" ${settings.resolution === "high" ? "selected" : ""}>Alta · nítida</option></select></label>
        <label class="setting-row"><span>Escala de interfaz</span><select data-setting="uiScale"><option value="small" ${settings.uiScale === "small" ? "selected" : ""}>Compacta</option><option value="normal" ${settings.uiScale === "normal" ? "selected" : ""}>Normal</option><option value="large" ${settings.uiScale === "large" ? "selected" : ""}>Grande</option></select></label>
        <div class="setting-row"><span>Pantalla completa</span><button class="action-button" type="button" data-modal-action="toggle-fullscreen">${document.fullscreenElement ? "Salir de pantalla completa" : "Activar pantalla completa"}</button></div>
        <div class="section-label">Controles</div>${controls}
      </form>
      <div class="modal-actions"><button class="action-button" data-modal-action="close">Cerrar</button></div>`;
  }

  handleSettingsChange(event) {
    const target = event.target.closest("[data-setting]");
    if (!target) return;
    const key = target.dataset.setting;
    this.settings[key] = key === "volume" ? Number(target.value) : target.value;
    this.persistSettings();
  }

  persistSettings() {
    try {
      writeSettings(this.settings);
      this.applySettings();
      this.engine?.setSettings(this.settings);
      this.callbacks.onSettingsChanged(this.settings);
    } catch (error) {
      console.error("No se pudieron guardar las preferencias.", error);
      this.showError(error);
    }
  }

  applySettings() {
    const scale = this.settings.uiScale === "small" ? ".92" : this.settings.uiScale === "large" ? "1.08" : "1";
    document.documentElement.style.setProperty("--ui-scale", scale);
    document.documentElement.dataset.uiScale = this.settings.uiScale;
    this.callbacks.onVolume?.(this.settings.volume);
  }

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      this.settings.fullscreen = Boolean(document.fullscreenElement);
      this.persistSettings();
      this.openSettings();
    } catch (error) {
      this.showModal(`<h2 id="modal-title">Pantalla completa no disponible</h2><p>${safe(error.message || "El navegador no permitió activar la pantalla completa.")}</p><div class="modal-actions"><button class="action-button" data-modal-action="close">Cerrar</button></div>`);
    }
  }

  exitGame() {
    try {
      window.close();
    } catch (error) {
      console.info("El navegador no permite cerrar una pestaña abierta manualmente.", error);
    }
    this.showModal(`<h2 id="modal-title">Hasta pronto</h2><p>El navegador no puede cerrar una pestaña abierta directamente. Tu partida está guardada; ya puedes cerrar esta pestaña.</p><div class="modal-actions"><button class="action-button primary" data-modal-action="close">Volver</button></div>`);
  }

  showGame() {
    this.closeModal();
    $("#title-screen").classList.add("hidden");
    $("#game-screen").classList.remove("hidden");
  }

  showTitle() {
    this.closePanel();
    $("#game-screen").classList.add("hidden");
    $("#title-screen").classList.remove("hidden");
    this.refreshTitle();
  }

  returnToTitle() {
    this.closeModal();
    this.closePanel();
    this.callbacks.onReturnToTitle();
  }

  showModal(content) {
    const modal = $("#modal");
    modal.innerHTML = content;
    $("#modal-backdrop").classList.remove("hidden");
  }

  closeModal() {
    $("#modal-backdrop").classList.add("hidden");
    $("#modal").replaceChildren();
    this.bindingDirection = null;
    if (this.settingsOpen && !this.panel && this.engine) this.engine.setPaused(false);
    this.settingsOpen = false;
  }

  showError(error) {
    console.error(error);
    this.showModal(`<h2 id="modal-title">No se pudo completar la acción</h2><p>${safe(error.message || "Error desconocido.")}</p><div class="modal-actions"><button class="action-button primary" data-modal-action="close">Cerrar</button></div>`);
  }

  openPanel(panel) {
    if (!this.engine?.state) return;
    this.panel = panel;
    this.engine.setPaused(true);
    $("#panel-backdrop").classList.remove("hidden");
    $("#game-panel").classList.remove("hidden");
    this.renderPanel();
  }

  closePanel() {
    $("#panel-backdrop").classList.add("hidden");
    $("#game-panel").classList.add("hidden");
    this.panel = null;
    this.engine?.setPaused(false);
  }

  renderPanel() {
    const panel = $("#game-panel");
    if (!this.engine || !this.panel) return;
    const state = this.engine.state;
    const titles = {
      inventory: ["Mochila", "Materiales, objetos y espacio de almacenamiento"],
      pokemon: ["Equipo Pokémon", "Cada compañero tiene una habilidad que cambia tu forma de jugar."],
      map: ["Mapa de las islas", "Las zonas sombreadas requieren nivel y puentes."],
      crafting: ["Taller de fabricación", "Fabrica objetos, herramientas y puentes con tus recursos."],
      building: ["Construcción", "Elige un edificio y colócalo en un claro cercano."],
      journal: ["Diario de exploración", "Tu progreso, descubrimientos y próximos objetivos."],
      pause: ["Partida en pausa", "El tiempo se detiene mientras revisas tu aventura."]
    };
    const [title, subtitle] = titles[this.panel] || titles.inventory;
    panel.innerHTML = `<div class="panel-heading"><div><h2>${title}</h2><p>${subtitle}</p></div><button class="panel-close" data-action="panel-close" aria-label="Cerrar">×</button></div><div class="panel-body">${this.panelContent()}</div>`;
    if (this.panel === "map") {
      const canvas = $("#island-map", panel);
      if (canvas) drawMap(canvas.getContext("2d"), canvas, state, state.world);
    }
  }

  panelContent() {
    const state = this.engine.state;
    if (this.panel === "inventory") return this.inventoryContent(state);
    if (this.panel === "pokemon") return this.pokemonContent(state);
    if (this.panel === "map") return this.mapContent(state);
    if (this.panel === "crafting") return this.craftingContent(state);
    if (this.panel === "building") return this.buildingContent(state);
    if (this.panel === "journal") return this.journalContent(state);
    if (this.panel === "pause") return this.pauseContent(state);
    return "";
  }

  inventoryContent(state) {
    const items = Object.entries(RESOURCE).map(([id, resource]) => `<div class="item-card">
      <div class="item-icon">${resource.icon}</div><div class="item-details"><b>${safe(resource.name)}</b><small>${this.resourceHint(id)}</small></div><span class="item-count">${state.resources[id] || 0}</span></div>`).join("");
    const capacity = state.resources.capacity || 180;
    const used = Object.entries(state.resources).reduce((sum, [key, count]) => key === "capacity" ? sum : sum + count, 0);
    return `<div class="item-grid">${items}</div><div class="section-label">Inventario · ${used} / ${capacity}</div>
      <p class="credit-note">Pulsa <kbd>5</kbd> para usar una Poción. Las bayas, minerales, herramientas y Poké Balls se guardan automáticamente.</p>
      <div class="modal-actions"><button class="action-button primary" data-action="use-potion" ${state.resources.potion ? "" : "disabled"}>Usar Poción (${state.resources.potion})</button></div>`;
  }

  resourceHint(id) {
    return ({
      wood: "Árboles y madera flotante", stone: "Rocas de las islas", ore: "Vetas minerales",
      herb: "Hierba alta", berries: "Arbustos y granjas", crystal: "Cuevas y guardianes",
      pokeball: "Captura Pokémon debilitados", potion: "Restaura 45 de salud", plank: "Madera preparada", bridge: "Islas desbloqueadas"
    })[id] || "";
  }

  pokemonContent(state) {
    if (!state.pokemon.length) return `<div class="empty-state"><strong>Tu equipo está vacío.</strong>Explora y usa una Poké Ball cuando encuentres un Pokémon debilitado.</div>`;
    const buildingOptions = state.world.buildings.map(building => `<option value="${safe(building.id)}">${safe(building.name)} · ${safe(building.kind)}</option>`).join("");
    const cards = state.pokemon.map(pokemon => {
      const species = SPECIES[pokemon.key];
      const isCompanion = pokemon.id === state.activePokemonId;
      const evolution = species.evolutions?.find(item => pokemon.level >= item.level && SPECIES[item.id]);
      const portrait = getPortrait(pokemon.key);
      const image = portrait ? `<img src="assets/forager/pokemon/${species.portrait}" alt="${safe(species.name)}">` : "";
      const assigned = pokemon.assignment === "companion" ? "Te acompaña" : `Trabaja en ${safe(state.world.buildings.find(building => building.id === pokemon.assignment)?.name || "estructura")}`;
      const actions = `<div class="pokemon-actions"><button class="tiny-action" data-action="${isCompanion ? "companion-info" : "set-companion"}" data-id="${safe(pokemon.id)}">${isCompanion ? "Acompañante" : "Acompañar"}</button>
        ${evolution ? `<button class="tiny-action" data-action="evolve" data-id="${safe(pokemon.id)}">Evolucionar</button>` : ""}</div>`;
      const workers = state.world.buildings.length ? `<label class="form-label">Asignar trabajo</label><select class="form-field" data-action="assign-pokemon" data-id="${safe(pokemon.id)}"><option value="companion" ${pokemon.assignment === "companion" ? "selected" : ""}>Explorar contigo</option>${buildingOptions}</select>` : "";
      return `<div class="pokemon-card ${isCompanion ? "active-companion" : ""}">${image}<div class="pokemon-details"><b>${safe(species.name)} <span class="pokemon-stats">Nv. ${pokemon.level} · ${safe(species.type)}</span></b><small>${assigned}</small><small class="pokemon-role">${safe(species.role)}</small><small>♥ ${Math.ceil(pokemon.hp)} / ${pokemon.maxHp} · ${safe(species.ability)}</small>${workers}</div>${actions}</div>`;
    }).join("");
    return `<div class="pokemon-grid">${cards}</div><div class="section-label">${state.pokemon.length} / 24 Pokémon · ${state.pokemon.filter(pokemon => pokemon.assignment === "companion").length} compañeros</div>`;
  }

  mapContent(state) {
    const visited = state.progress.visitedBiomes;
    const biomes = Object.entries(BIOMES).map(([id, biome]) => {
      const discovered = visited.includes(id);
      const unlocked = state.progress.unlockedBiomes.includes(id);
      return `<div class="item-card"><span class="legend-dot ${unlocked ? "" : "resource"}"></span><div class="item-details"><b>${discovered ? safe(biome.name) : "Isla sin descubrir"}</b><small>${unlocked ? safe(biome.island) : `Nivel ${biome.level} · Puentes: ${({ beach: 1, mountain: 2, cave: 3, special: 4 }[id] || 0)}`}</small></div></div>`;
    }).join("");
    return `<canvas class="map-canvas" id="island-map" aria-label="Mapa del archipiélago"></canvas>
      <div class="map-legend"><span><i class="legend-dot"></i>Jugador / islas</span><span><i class="legend-dot resource"></i>Recursos</span><span><i class="legend-dot building"></i>Construcciones</span></div>
      <div class="section-label">Archipiélago · ${visited.length} / ${Object.keys(BIOMES).length} islas</div><div class="item-grid">${biomes}</div>`;
  }

  craftingContent(state) {
    const cards = RECIPES.map(recipe => {
      const missing = this.engine.hasResourceCost(recipe.cost);
      const locked = state.player.level < recipe.unlock;
      const alreadyImproved = recipe.tool && state.tools[recipe.tool] >= recipe.level;
      const cost = Object.entries(recipe.cost).map(([item, amount]) => `<span class="${state.resources[item] < amount ? "missing" : ""}">${amount} ${safe(RESOURCE[item].name)}</span>`).join("");
      const result = recipe.output ? `Produce ${Object.entries(recipe.output).map(([item, amount]) => `${amount} ${RESOURCE[item].name}`).join(", ")}` : `${recipe.tool === "axe" ? "Hacha" : "Pico"} nivel ${recipe.level}`;
      const disabled = missing.length || locked || alreadyImproved;
      const label = locked ? `Nivel ${recipe.unlock}` : alreadyImproved ? "Fabricado" : "Fabricar";
      return `<div class="recipe-card"><div class="item-icon">${recipe.icon}</div><div class="recipe-details"><b>${safe(recipe.name)}</b><small>${safe(recipe.description)}</small><div class="cost-line">${cost}</div><small>${safe(result)}</small></div><button class="card-button" data-action="craft" data-id="${safe(recipe.id)}" ${disabled ? "disabled" : ""}>${label}</button></div>`;
    }).join("");
    return `<div class="recipe-grid">${cards}</div>`;
  }

  buildingContent(state) {
    const cards = BUILDINGS.map(building => {
      const missing = this.engine.hasResourceCost(building.cost);
      const cost = Object.entries(building.cost).map(([item, amount]) => `<span class="${state.resources[item] < amount ? "missing" : ""}">${amount} ${safe(RESOURCE[item].name)}</span>`).join("");
      return `<div class="building-card"><div class="item-icon">${building.icon}</div><div class="building-details"><b>${safe(building.name)}</b><small>${safe(building.description)}</small><div class="cost-line">${cost}</div><small>${safe(building.effect)}</small></div><button class="card-button" data-action="build" data-id="${safe(building.id)}" ${missing.length ? "disabled" : ""}>Colocar</button></div>`;
    }).join("");
    const homes = state.world.buildings.length ? `<div class="section-label">Construcciones · ${state.world.buildings.length}</div><div class="item-grid">${state.world.buildings.map(building => `<div class="item-card"><div class="item-icon">${BUILDINGS.find(item => item.id === building.kind)?.icon || "⌂"}</div><div class="item-details"><b>${safe(building.name)}</b><small>${building.workerPokemonId ? `Pokémon trabajador: ${safe(SPECIES[state.pokemon.find(pokemon => pokemon.id === building.workerPokemonId)?.key]?.name || "equipo")}` : safe(building.effect)}</small></div></div>`).join("")}</div>` : "";
    return `<div class="building-grid">${cards}</div>${homes}<p class="credit-note">Las granjas producen bayas al comenzar cada día. Asigna un Pokémon en el menú Equipo para automatizar el taller.</p>`;
  }

  journalContent(state) {
    const metrics = [
      ["Recursos recolectados", state.progress.collectedNodes],
      ["Pokémon capturados", state.progress.captured],
      ["Objetos fabricados", state.progress.crafted],
      ["Estructuras construidas", state.progress.structures],
      ["Guardianes derrotados", state.progress.bossesDefeated],
      ["Días explorados", state.day]
    ];
    const biomeId = Object.entries(BIOMES).find(([id]) => BIOMES[id].name === $("#biome-label").textContent)?.[0] || "forest";
    const biome = BIOMES[biomeId];
    const boss = state.world.defeatedBosses.includes(biomeId)
      ? `<p class="credit-note">Has liberado esta isla de su guardián.</p>`
      : `<p class="credit-note">El guardián de esta isla es <b>${safe(biome.boss)}</b>. Prepárate y desafíalo cuando estés listo.</p>
        <button class="action-button primary" data-action="challenge-boss" ${state.player.level < biome.level || state.day < 2 ? "disabled" : ""}>Desafiar al guardián</button>`;
    const goals = [
      state.progress.collectedNodes < 5 ? `Recolecta ${5 - state.progress.collectedNodes} recurso(s) más` : "Recolecta materiales para fabricar y construir",
      state.progress.captured < 1 ? "Debilita un Pokémon y captúralo con una Poké Ball" : "Entrena y evoluciona a tus compañeros",
      state.progress.structures < 1 ? "Construye una cabaña o una granja de bayas" : "Asigna Pokémon para automatizar la producción",
      state.progress.bridges < 1 ? `Sube al nivel 3 y fabrica un puente (${state.progress.bridges}/1)` : `Explora las islas: ${state.progress.visitedBiomes.length}/${Object.keys(BIOMES).length}`
    ];
    return `<div class="section-label">Objetivos</div><div class="item-grid">${goals.map((goal, index) => `<div class="item-card"><span class="item-count">0${index + 1}</span><div class="item-details"><b>${safe(goal)}</b><small>${index < 2 ? "Exploración y colección" : "Progresión de la isla"}</small></div></div>`).join("")}</div>
      <div class="section-label">Guardián de ${safe(biome.name)}</div>${boss}
      <div class="section-label">Registro de aventura</div><div class="item-grid">${metrics.map(([label, count]) => `<div class="item-card"><div class="item-details"><b>${safe(label)}</b></div><span class="item-count">${count}</span></div>`).join("")}</div>
      <div class="section-label">Islas descubiertas</div><div class="map-legend">${state.progress.visitedBiomes.map(id => `<span><i class="legend-dot"></i>${safe(BIOMES[id].name)}</span>`).join("")}</div>`;
  }

  pauseContent(state) {
    return `<div class="item-grid"><div class="item-card"><div class="item-details"><b>${safe(state.name)}</b><small>Nivel ${state.player.level} · Día ${state.day} · ${state.pokemon.length} Pokémon</small></div></div><div class="item-card"><div class="item-details"><b>Guardado automático</b><small>Cada 12 segundos y al cambiar de pantalla.</small></div></div></div>
      <div class="modal-actions"><button class="action-button" data-action="settings">Ajustes</button><button class="action-button" data-action="save">Guardar ahora</button><button class="action-button primary" data-action="return-title">Volver al menú</button></div>
      <p class="credit-note">WASD o flechas · <kbd>E</kbd> recolectar/capturar · <kbd>ESPACIO</kbd> atacar · <kbd>1</kbd>–<kbd>4</kbd> herramientas · <kbd>Esc</kbd> pausa</p>`;
  }

  handlePanelClick(event) {
    const button = event.target.closest("[data-action]");
    if (!button || !this.engine) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    if (action === "panel-close") this.closePanel();
    if (action === "use-potion") {
      if (!this.engine.state.resources.potion) return;
      this.engine.state.resources.potion--;
      this.engine.state.player.hp = Math.min(this.engine.state.player.maxHp, this.engine.state.player.hp + 45);
      this.toast("Has usado una Poción.", "good");
      this.engine.hooks?.sound?.("collect");
      this.updateHud(this.engine.state);
      this.renderPanel();
    }
    if (action === "craft") this.engine.craft(id);
    if (action === "build") {
      this.engine.startBuilding(id);
      if (this.engine.state.placement) this.closePanel();
    }
    if (action === "set-companion") this.engine.setCompanion(id);
    if (action === "evolve") this.engine.evolve(id);
    if (action === "challenge-boss") {
      this.engine.challengeBoss();
      this.renderPanel();
    }
    if (action === "settings") {
      this.closePanel();
      this.openSettings();
    }
    if (action === "save") this.engine.save(true);
    if (action === "return-title") this.returnToTitle();
  }

  handlePanelChange(event) {
    const select = event.target.closest('[data-action="assign-pokemon"]');
    if (select) {
      this.engine.assignPokemon(select.dataset.id, select.value);
      return;
    }
    if (event.target.matches("[data-setting]")) this.handleSettingsChange(event);
  }

  updateHud(state) {
    if (!state) return;
    $("#hud-name").textContent = state.name;
    $("#player-avatar").textContent = state.name.trim().charAt(0).toUpperCase() || "A";
    $("#hud-level").textContent = state.player.level;
    const previous = state.player.level > 1 ? xpForNextLevel(state.player.level - 1) : 0;
    $("#hud-xp").style.width = `${Math.max(0, Math.min(100, (state.player.xp - previous) / (xpForNextLevel(state.player.level) - previous) * 100))}%`;
    $("#health-value").textContent = `${Math.ceil(state.player.hp)} / ${state.player.maxHp}`;
    $("#health-bar").style.width = `${Math.max(0, state.player.hp / state.player.maxHp * 100)}%`;
    $("#stamina-value").textContent = `${Math.ceil(state.player.stamina)} / ${state.player.maxStamina}`;
    $("#stamina-bar").style.width = `${Math.max(0, state.player.stamina / state.player.maxStamina * 100)}%`;
    for (const id of ["wood", "stone", "berries"]) $(`#hud-${id}`).textContent = state.resources[id] || 0;
    const day = Math.max(1, Math.floor(state.gameSeconds / 180) + 1);
    $("#day-label").textContent = `Día ${day}`;
    const phase = ((state.gameSeconds % 180) / 180);
    const minuteOfDay = (8 * 60 + Math.floor(phase * 1440)) % 1440;
    $("#clock-label").textContent = `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`;
    const hour = Math.floor(minuteOfDay / 60);
    $("#weather-icon").textContent = hour >= 19 || hour < 6 ? "☾" : "☀";
    const actualBiome = biomeAt(state.player.x, state.player.y);
    const currentBiome = state.progress.unlockedBiomes.includes(actualBiome) ? actualBiome : "forest";
    $("#biome-label").textContent = BIOMES[currentBiome].name;
    $("#island-label").textContent = BIOMES[currentBiome].island;
    const companion = state.pokemon.find(pokemon => pokemon.id === state.activePokemonId);
    const companionImg = $("#companion-img");
    const companionSpecies = companion && SPECIES[companion.key];
    if (companionSpecies) {
      companionImg.src = `assets/forager/pokemon/${companionSpecies.portrait}`;
      companionImg.alt = companionSpecies.name;
      $("#companion-name").textContent = `${companionSpecies.name} · Nv. ${companion.level}`;
      $("#companion-role").textContent = companionSpecies.role;
      $("#companion-img").classList.remove("hidden");
    } else {
      companionImg.removeAttribute("src");
      companionImg.alt = "";
      $("#companion-name").textContent = "Sin acompañante";
      $("#companion-role").textContent = "Abre Equipo Pokémon";
    }
    $$(".quick-slot").forEach(slot => slot.classList.toggle("selected", slot.dataset.tool === state.selectedTool));
    const prompt = this.engine.getInteractionLabel();
    const promptEl = $("#interaction-prompt");
    promptEl.classList.toggle("hidden", !prompt && !state.placement);
    if (state.placement) promptEl.innerHTML = `<kbd>ESC</kbd><span>Haz clic en el mundo para colocar ${safe(BUILDINGS.find(item => item.id === state.placement)?.name || "edificio")}</span>`;
    else if (prompt) promptEl.innerHTML = `<kbd>${safe(this.settings.controls.interact || "e").toUpperCase()}</kbd><span>${safe(prompt)}</span>`;
  }

  toast(message, tone = "") {
    const stack = $("#toast-stack");
    const element = document.createElement("div");
    element.className = `toast ${tone}`;
    element.textContent = message;
    stack.append(element);
    const id = ++this.toastId;
    window.setTimeout(() => {
      element.remove();
      this.toastId = Math.max(0, this.toastId - 1);
    }, 2900 + id % 4 * 90);
  }

  onSaved() {
    $("#save-indicator").textContent = `Guardado · ${new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`;
    this.refreshTitle();
  }

  onLevelUp(level) {
    const notice = $("#level-up");
    notice.innerHTML = `¡NIVEL ${level}!<small>Tu aventura continúa</small>`;
    notice.classList.remove("hidden");
    notice.style.animation = "none";
    void notice.offsetWidth;
    notice.style.animation = "";
  }

  onStart(state) {
    this.showGame();
    this.updateHud(state);
    $("#save-indicator").textContent = "Guardado automático activo";
  }

  onPlacement() {
    this.closePanel();
  }

  releaseTouch() {
    if (!this.touchDirection) return;
    this.engine?.setDirection(this.touchDirection, false);
    this.touchDirection = null;
  }

  openErrorMessage(message) {
    this.showModal(`<h2 id="modal-title">No se pudo abrir la partida</h2><p>${safe(message)}</p><div class="modal-actions"><button class="action-button primary" data-modal-action="close">Cerrar</button></div>`);
  }
}
