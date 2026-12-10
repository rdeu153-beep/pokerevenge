const GUIDE_MESSAGES = {
  home: {
    pose: "happy",
    message: "¡Este es el menú principal! Haz clic en los edificios para explorar: en el Centro de Práctica preparas combates, en el Centro Pokémon gestionas tu equipo, en Cofres consigues Pokémon y recompensas, y en Ranked compites por subir de rango. Pulsa ESC en una sala para salir; en el Centro de Práctica, ESC te devuelve al edificio y, otra vez, a la ciudad."
  },
  profile: {
    pose: "curious",
    message: "Este es tu perfil: consulta tu nivel, monedas, estadísticas y rango, y cambia tu nombre de entrenador. Pulsa ESC para volver al menú principal."
  },
  ranked: {
    pose: "curious",
    message: "En Ranked consulta tu liga, ELO y progreso competitivo; interactúa con el tablón para ver los desafíos. Pulsa ESC para volver al menú principal."
  },
  "practice-ranked": {
    pose: "curious",
    message: "Este es el tablón Ranked: consulta tu liga, ELO y desafíos. Pulsa ESC o «HUB» para volver al menú principal; «VOLVER AL EDIFICIO» te lleva al Centro de Práctica y, desde allí, ESC te devuelve a la ciudad."
  },
  collection: {
    pose: "happy",
    message: "Este es el Centro Pokédex: revisa tu colección, consulta información de cada Pokémon, elige tu equipo y gestiona mejoras y movimientos. Pulsa ESC para salir; si abriste un terminal, ESC lo cierra primero."
  },
  chests: {
    pose: "happy",
    message: "En la Casa del Tesoro interactúa con un cofre para ver su precio y probabilidades antes de abrirlo. Pulsa ESC para cerrar una confirmación o salir de la sala al menú principal."
  },
  "tower-awakening": {
    pose: "curious",
    message: "¡Entrenador, algo extraño está ocurriendo en la sala de cofres! La guardia necesita ayuda: elige tres Pokémon y derrota a los quince espectros que han salido de la compuerta."
  },
  "tower-gate-open": {
    pose: "curious",
    message: "¡La compuerta grande y oscura del fondo se ha abierto! Muévete con WASD o las flechas, o haz clic para caminar hasta ella. Toca la pared invisible del arco para entrar a la Torre; allí, derrota a los guardianes y sube las escaleras para avanzar."
  },
  settings: {
    pose: "curious",
    message: "Aquí puedes cambiar el sonido, las animaciones, los efectos visuales y el modo de pantalla. Pulsa ESC para volver al menú principal."
  },
  practice: {
    pose: "happy",
    message: "Este es el Centro de Práctica. Haz clic en una zona o acércate y pulsa E para entrar; muévete con WASD o las flechas. Pulsa ESC para salir del edificio y volver a la ciudad."
  },
  "practice-training": {
    pose: "happy",
    message: "Esta es la sala de entrenamiento: elige un modo y practica los controles y ataques contra los rivales de entrenamiento. Pulsa ESC para volver al Centro de Práctica; púlsalo otra vez para salir a la ciudad."
  },
  "practice-arena": {
    pose: "curious",
    message: "Aquí preparas combates 3 contra 3: elige tres Pokémon, modo, dificultad y terreno; cuando estés listo, inicia la partida. Pulsa ESC para volver al Centro de Práctica y otra vez para salir a la ciudad."
  },
  "practice-healing": {
    pose: "happy",
    message: "En esta zona del Centro Pokémon consulta tu equipo y cambia el Pokémon elegido para combatir. Pulsa ESC para volver al Centro de Práctica y otra vez para salir a la ciudad."
  },
  "practice-pc": {
    pose: "curious",
    message: "Este ordenador abre tu Pokédex: busca Pokémon disponibles, revisa sus datos y elige cuál usarás en combate. Pulsa ESC para volver al Centro de Práctica y otra vez para salir a la ciudad."
  },
  "practice-trainer": {
    pose: "happy",
    message: "En la sala de preparación ajusta la dificultad de los rivales y el terreno de combate. Pulsa ESC para volver al Centro de Práctica y otra vez para salir a la ciudad."
  },
  "ranked-preparation": {
    pose: "curious",
    message: "Prepara aquí tus tres Pokémon para la partida Ranked y comienza cuando estés listo. Pulsa VOLVER o Esc para regresar a Ranked."
  }
};

const SEEN_GUIDE_ROOM_PREFIX = "pokerevenge.guide-seen-by-room.v2.";

function readSeenRooms() {
  try {
    return new Set(Object.keys(GUIDE_MESSAGES).filter(room =>
      localStorage.getItem(`${SEEN_GUIDE_ROOM_PREFIX}${room}`) === "true"
    ));
  } catch (error) {
    console.warn("No se pudieron leer las salas ya explicadas por Lemi.", error);
    return new Set();
  }
}

export class GameGuideAssistant {
  constructor({ service }) {
    this.root = document.querySelector("#game-helper");
    this.avatar = document.querySelector("#game-helper-avatar");
    this.messageBox = document.querySelector("#game-helper-message-box");
    this.heading = document.querySelector("#game-helper-heading");
    this.message = document.querySelector("#game-helper-message");
    this.dismissButton = document.querySelector("#game-helper-dismiss");
    this.available = !service.needsProfileSetup && service.profile.onboardingCompleted;
    this.context = null;
    this.notification = null;
    this.seenRooms = readSeenRooms();
    this.dismissButton.addEventListener("click", () => {
      if (this.notification) {
        this.notification = null;
        this.root.classList.remove("is-notification");
        this.heading.textContent = "LEMI · TU GUÍA";
        const guide = GUIDE_MESSAGES[this.context];
        if (guide) {
          this.avatar.src = `assets/ui/assistant/${guide.pose}.png`;
          this.message.textContent = guide.message;
        }
      }
      this.refreshVisibility();
    });

    new MutationObserver(() => this.refreshVisibility()).observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"]
    });
  }

  setAvailable(available) {
    this.available = Boolean(available);
    this.refreshVisibility();
  }

  setContext(context) {
    this.context = context;
    const guide = GUIDE_MESSAGES[context];
    if (guide && !this.notification) {
      this.avatar.src = `assets/ui/assistant/${guide.pose}.png`;
      this.message.textContent = guide.message;
      this.messageBox.hidden = false;
    }
    this.refreshVisibility();
  }

  showNotification(message, pose = "thinking") {
    if (typeof message !== "string" || !message.trim()) {
      throw new Error("La notificación de Lemi necesita un mensaje.");
    }
    if (!["happy", "curious", "thinking", "sleeping"].includes(pose)) {
      throw new Error(`La pose de Lemi no es válida: ${pose}.`);
    }
    this.notification = message.trim();
    this.heading.textContent = "LEMI · AVISO URGENTE";
    this.avatar.src = `assets/ui/assistant/${pose}.png`;
    this.message.textContent = this.notification;
    this.messageBox.hidden = false;
    this.root.classList.add("is-notification");
    this.refreshVisibility();
  }

  refreshVisibility() {
    const menuVisible = !document.querySelector("#progression-screen").hidden;
    const practiceVisible = !document.querySelector("#practice-world").hidden
      || !document.querySelector("#practice-terminal").hidden;
    const modalOpen = Boolean(document.querySelector("dialog[open]"));
    const shouldShow = this.available && (Boolean(this.notification) ||
      Boolean(GUIDE_MESSAGES[this.context]) && !this.seenRooms.has(this.context))
      && (menuVisible || practiceVisible) && !modalOpen;
    this.root.hidden = !shouldShow;
    if (!shouldShow || this.notification) return;

    this.seenRooms.add(this.context);
    try {
      localStorage.setItem(`${SEEN_GUIDE_ROOM_PREFIX}${this.context}`, "true");
    } catch (error) {
      console.warn("No se pudo guardar que esta sala ya recibió la guía de Lemi.", error);
    }
  }
}
