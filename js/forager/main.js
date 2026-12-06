import { GameEngine } from "./engine.js";
import { Soundscape } from "./audio.js";
import { createSave, deleteSave, getSave, makeId } from "./storage.js";
import { GameUI } from "./ui.js";

const canvas = document.getElementById("world");
const sound = new Soundscape();
let activeSaveId = null;
let engine;

const ui = new GameUI({
  storage: { deleteSave },
  onNewGame(options) {
    try {
      const seed = Math.floor(Math.random() * 0xffffffff);
      const save = {
        id: makeId(),
        name: options.name,
        seed,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        data: null
      };
      createSave(save);
      activeSaveId = save.id;
      engine.stop();
      engine.start(save, { ...options, seed });
    } catch (error) {
      console.error("No se pudo crear la partida.", error);
      ui.openErrorMessage(error.message);
    }
  },
  onLoadSave(id) {
    try {
      const save = getSave(id);
      if (!save) throw new Error("La partida seleccionada ya no existe.");
      activeSaveId = save.id;
      engine.stop();
      engine.start(save);
    } catch (error) {
      console.error("No se pudo cargar la partida.", error);
      ui.openErrorMessage(error.message);
    }
  },
  onReturnToTitle() {
    engine.save(false);
    engine.stop();
    activeSaveId = null;
    ui.showTitle();
  },
  onSettingsChanged(settings) {
    engine.setSettings(settings);
  },
  onVolume(volume) {
    sound.setVolume(volume);
  }
});

engine = new GameEngine(canvas, {
  toast: (message, tone) => ui.toast(message, tone),
  sound: name => sound.play(name),
  onStart: state => ui.onStart(state),
  onHud: state => ui.updateHud(state),
  onPanel: panel => {
    if (ui.panel === panel) ui.closePanel();
    else ui.openPanel(panel);
  },
  onPause: () => {
    if (ui.panel) ui.closePanel();
    else ui.openPanel("pause");
  },
  onTool: () => {},
  onSaved: () => ui.onSaved(),
  onLevelUp: level => ui.onLevelUp(level),
  onCapture: () => ui.renderPanel(),
  onEvolution: () => sound.play("evolve"),
  onEvolutionReady: (pokemon, species) => ui.toast(`${species.name}: ya puede evolucionar desde Equipo Pokémon.`, "good"),
  onPanelRefresh: () => ui.renderPanel(),
  onPlacement: () => ui.onPlacement()
});

ui.attachEngine(engine);

window.addEventListener("pagehide", () => {
  if (activeSaveId) engine.save(false);
});
