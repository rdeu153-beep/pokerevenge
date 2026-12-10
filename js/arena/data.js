import importedPokemonDocument from "./imported-pokemon.json?v=pages-release-2" with { type: "json" };

export const COOLDOWN_INCREASE_SCALE = 1.3;
export const ABILITY_COOLDOWN_SCALE = 0.92 * COOLDOWN_INCREASE_SCALE;
export const BASIC_ATTACK_COOLDOWN = 0.4 * COOLDOWN_INCREASE_SCALE;
const getAttackCooldown = () => BASIC_ATTACK_COOLDOWN;
export const getAbilityCooldown = ability =>
  !ability || ability.empty
    ? 0
    : ability.special || ability.kind === "buff"
    ? ability.cooldown * ABILITY_COOLDOWN_SCALE
    : ability.damage > 0
      ? getAttackCooldown(ability)
      : ability.kind === "dash" || ability.kind === "blink" || ability.kind === "shield"
        ? ability.cooldown * ABILITY_COOLDOWN_SCALE
        : 0.3 * COOLDOWN_INCREASE_SCALE;

const POKEMON_HEIGHTS_METERS = {
  1: 0.7, 2: 1.0, 3: 2.0, 4: 0.6, 5: 1.1, 6: 1.7, 7: 0.5, 8: 1.0, 9: 1.6,
  10: 0.3, 11: 0.7, 12: 1.1, 13: 0.3, 14: 0.6, 15: 1.0, 16: 0.3, 17: 1.1,
  18: 1.5, 19: 0.3, 20: 0.7, 21: 0.3, 22: 1.2, 23: 2.0, 24: 3.5, 25: 0.4,
  26: 0.8, 27: 0.6, 28: 1.0, 29: 0.4, 30: 0.8, 31: 1.3, 32: 0.5, 33: 0.9,
  34: 1.4, 35: 0.6, 36: 1.3, 37: 0.6, 38: 1.1, 39: 0.5, 40: 1.0, 41: 0.8,
  42: 1.6, 43: 0.5, 44: 0.8, 45: 1.2, 46: 0.3, 47: 1.0, 48: 1.0, 49: 1.0,
  50: 0.2, 52: 0.4, 63: 0.9, 74: 0.4, 75: 1.0, 92: 1.3, 133: 0.3
};
export const getPokemonSizeScale = (id, heightMeters) => {
  const scale = Math.max(0.82, Math.min(1.3, 1 + Math.log((heightMeters || POKEMON_HEIGHTS_METERS[id] || 0.7) / 0.7) * 0.16));
  return id === 150 ? scale * 0.9 : scale;
};

export const POKEMON = {
  pikachu: {
    id: 25, name: "Pikachu", type: "Eléctrico", color: "#f6d84b",
    hp: 240, speed: 145, attack: 11, radius: 17,
    role: "Velocista · presión y control",
    moves: [
      { key: "1", name: "Impactrueno", kind: "projectile", damage: 18, cooldown: 1.35, speed: 700, color: "#ffe65c", effect: "shock", projectileImage: "impactrueno" },
      { key: "2", name: "ULTRADASH", special: true, specialKind: "ultradash", specialDescription: "20 dashes teledirigidos que persiguen al rival y rematan con un impacto electrizante.", kind: "dash", damage: 120, cooldown: 14.5, distance: 120, dashSpeed: 1480, dashInterval: 0.055, knockback: 270, dashes: 20, color: "#fff2a1" },
      { key: "3", name: "Rayo", kind: "target", damage: 10, cooldown: 6.2, attackCooldown: 0.3, range: 680, radius: 42, castDelay: 0.4, slow: 1.8, color: "#f8db4e", effect: "rayo" },
      { key: "Q", name: "Trueno", kind: "target", damage: 35, cooldown: 11, range: 520, radius: 72, castDelay: 0.3, stun: 0.45, color: "#ffea66" }
    ]
  },
  bulbasaur: {
    id: 1, name: "Bulbasaur", type: "Planta", color: "#83c66e",
    hp: 280, speed: 132, attack: 12, radius: 19,
    role: "Control · aguante y zona",
    moves: [
      { key: "1", name: "Látigo cepa", kind: "projectile", damage: 20, cooldown: 1.5, speed: 350, color: "#8ce17a", effect: "vine" },
      { key: "2", name: "PRISIÓN DE RAÍCES", special: true, specialKind: "rootGarden", specialDescription: "Una trampa de raíces ralentiza al rival diez veces y cura a Bulbasaur mientras lo mantiene dentro.", kind: "area", damage: 7, cooldown: 15, range: 440, radius: 142, duration: 3.2, tick: 0.48, slow: 1.5, root: 0.56, heal: 2, color: "#a9e76f" },
      { key: "3", name: "Semilla drenadora", kind: "projectile", damage: 14, cooldown: 7.3, speed: 310, radius: 18, heal: 4, color: "#81ca69", effect: "vine" },
      { key: "Q", name: "Rayo solar", kind: "beam", damage: 38, cooldown: 11.5, range: 440, width: 52, color: "#c5f78b" }
    ]
  },
  charmander: {
    id: 4, name: "Charmander", type: "Fuego", color: "#f28a55",
    hp: 230, speed: 140, attack: 13, radius: 17,
    role: "Agresor · ráfagas explosivas",
    moves: [
      { key: "1", name: "Ascuas", kind: "projectile", damage: 17, cooldown: 1.15, speed: 380, color: "#ff9858", effect: "burn" },
      { key: "2", name: "COMETA ÍGNEO", special: true, specialKind: "fireMeteor", specialDescription: "Persigue al objetivo durante la carga y lo atrapa en una explosión de fuego.", kind: "target", damage: 44, cooldown: 15.5, range: 490, radius: 118, castDelay: 0.48, burnDamage: 7, burnDuration: 2.4, burnTick: 0.4, root: 0.5, color: "#ff713f" },
      { key: "3", name: "Llamarada", kind: "beam", damage: 26, cooldown: 6.5, range: 390, width: 36, color: "#ff713f" },
      { key: "Q", name: "Giro fuego", kind: "wave", damage: 20, cooldown: 10, radius: 154, slow: 0.45, color: "#fa7948" }
    ]
  },
  squirtle: {
    id: 7, name: "Squirtle", type: "Agua", color: "#6dbbe6",
    hp: 310, speed: 128, attack: 12, radius: 19,
    role: "Defensor · castiga los errores",
    moves: [
      { key: "1", name: "Pistola agua", kind: "projectile", damage: 18, cooldown: 1.3, speed: 340, color: "#7edcff", effect: "water" },
      { key: "2", name: "TSUNAMI GUARDIÁN", special: true, specialKind: "tidalGuard", specialDescription: "Una ola circular empuja a los rivales y envuelve a Squirtle en un escudo.", kind: "wave", damage: 26, cooldown: 15, radius: 205, shield: 42, duration: 3.2, knockback: 470, color: "#73d9ff" },
      { key: "3", name: "Refugio rodante", kind: "dash", damage: 0, cooldown: 7, distance: 145, color: "#63b9ed" },
      { key: "Q", name: "Hidrobomba", kind: "projectile", damage: 39, cooldown: 10.5, speed: 280, radius: 58, color: "#54a9ff", effect: "water" }
    ]
  },
  gastly: {
    id: 92, name: "Gastly", type: "Fantasma", color: "#bd8be8",
    hp: 210, speed: 140, attack: 10, radius: 18,
    role: "Hostigador · alcance y engaño",
    moves: [
      { key: "1", name: "Bola sombra", kind: "projectile", damage: 20, cooldown: 1.5, speed: 320, color: "#c48aff", effect: "shadow" },
      { key: "2", name: "VÓRTICE UMBRÍO", special: true, specialKind: "shadowVortex", specialDescription: "Un remolino espectral atrae, inmoviliza por pulsos y desgasta a los rivales.", kind: "area", damage: 10, cooldown: 15, range: 460, radius: 148, duration: 2.4, tick: 0.48, slow: 1.4, root: 0.52, pull: 115, color: "#ad7bea" },
      { key: "3", name: "Sombra vil", kind: "dash", damage: 19, cooldown: 4.2, distance: 200, color: "#b989f0" },
      { key: "Q", name: "Comesueños", kind: "target", damage: 34, cooldown: 11, range: 420, radius: 88, heal: 8, color: "#d8a4ff" }
    ]
  },
  eevee: {
    id: 133, name: "Eevee", type: "Normal", color: "#d7a977",
    hp: 260, speed: 136, attack: 12, radius: 18,
    role: "Equilibrado · movilidad adaptable",
    moves: [
      { key: "1", name: "Ataque rápido", kind: "projectile", damage: 16, cooldown: 1.15, speed: 400, color: "#f5d6a0", effect: "star" },
      { key: "2", name: "EVOLUCIÓN ESTELAR", special: true, specialKind: "starEvolution", specialDescription: "Eevee recupera algo de vida y gana escudo, velocidad y fuerza durante unos segundos.", kind: "shield", shield: 28, duration: 4.5, cooldown: 15, speedMultiplier: 1.3, damageMultiplier: 1.25, healPerSecond: 1.5, color: "#ffe29a" },
      { key: "3", name: "Ojitos tiernos", kind: "target", damage: 8, cooldown: 6.5, range: 300, radius: 104, slow: 2.5, color: "#ffc4d8" },
      { key: "Q", name: "Última baza", kind: "area", damage: 30, cooldown: 10.5, radius: 125, color: "#ffdb9c" }
    ]
  },
  meowth: {
    id: 52, name: "Meowth", type: "Normal", color: "#efce91",
    hp: 230, speed: 145, attack: 14, radius: 17,
    role: "Duelista · rápidos intercambios",
    moves: [
      { key: "1", name: "Arañazo", kind: "slash", damage: 23, cooldown: 2.1, range: 100, angle: 1.3, color: "#f6d8a5" },
      { key: "2", name: "JACKPOT", special: true, specialKind: "coinBarrage", specialDescription: "Una ráfaga de monedas teledirigidas rebota hacia el objetivo y llena la pantalla de chispas.", kind: "volley", damage: 8, cooldown: 15, range: 560, projectileCount: 7, speed: 500, radius: 17, color: "#ffd85f" },
      { key: "3", name: "Mordisco", kind: "target", damage: 18, cooldown: 5.8, range: 235, radius: 86, stun: 0.6, color: "#dbbb8d" },
      { key: "Q", name: "Bate de oro", kind: "wave", damage: 32, cooldown: 10, radius: 154, color: "#ffdc75" }
    ]
  },
  abra: {
    id: 63, name: "Abra", type: "Psíquico", color: "#e4bd70",
    hp: 210, speed: 132, attack: 11, radius: 17,
    role: "Táctico · teletransporte y precisión",
    moves: [
      { key: "1", name: "Confusión", kind: "projectile", damage: 19, cooldown: 1.4, speed: 310, color: "#edbdff", effect: "psychic" },
      { key: "2", name: "DOMINIO PSÍQUICO", special: true, specialKind: "psychicTime", specialDescription: "Abra detiene a los rivales cercanos con una onda psíquica y los deja aturdidos.", kind: "timeStop", damage: 27, cooldown: 15.5, radius: 220, stun: 1, slow: 1.4, color: "#e8a9ff" },
      { key: "3", name: "Lluvia astral", kind: "volley", damage: 7.5, projectileCount: 6, speed: 405, radius: 14, spread: 0.13, shotInterval: 0.055, homing: 3.2, effect: "star", color: "#efc9ff" },
      { key: "Q", name: "Psicorrayo", kind: "beam", damage: 36, cooldown: 10.5, range: 470, width: 34, stun: 0.35, color: "#e8a9ff" }
    ]
  }
};

const MOVE_DEFAULTS = {
  projectile: { speed: 350 },
  volley: { projectileCount: 5, speed: 390, radius: 14, spread: 0.14 },
  beam: { range: 420, width: 38 },
  target: { range: 420, radius: 78 },
  area: { radius: 118 },
  wave: { radius: 150 },
  slash: { range: 98, angle: 1.2 },
  dash: { distance: 160 },
  blink: { distance: 180 },
  shield: { shield: 28, duration: 3.5 }
};

const EXTRA_ROSTER = [
  [2, "ivysaur", "Ivysaur", ["Planta", "Veneno"], "#79bd65", 275, 130, 12, 19, "Control · raíces y drenaje", [
    ["Látigo cepa", "projectile", 18, 1.45, "#83d56c", { effect: "vine", speed: 360 }],
    ["Jardín de semillas", "area", 30, 14.5, "#a8dd69", { radius: 142, duration: 1.8, slow: 0.8, specialDescription: "Ivysaur cubre una zona de semillas que ralentizan y desgastan a los rivales." }],
    ["Bomba germen", "projectile", 22, 6.8, "#82c95b", { radius: 21, effect: "vine" }],
    ["Rayo solar", "beam", 38, 10.8, "#c8ed83", { range: 460, width: 42 }]
  ]],
  [3, "venusaur", "Venusaur", ["Planta", "Veneno"], "#6da85c", 310, 120, 14, 23, "Tanque · control de zona", [
    ["Látigo cepa", "projectile", 20, 1.55, "#78cd68", { effect: "vine", speed: 330 }],
    ["Danza pétalo", "wave", 36, 15, "#e789b7", { radius: 196, slow: 0.5, specialDescription: "Venusaur gira y libera una corona de pétalos que golpea a su alrededor." }],
    ["Bomba lodo", "projectile", 25, 7.2, "#aa8f68", { radius: 24, slow: 0.45 }],
    ["Rayo solar", "beam", 42, 11.2, "#d0ee82", { range: 470, width: 48 }]
  ]],
  [5, "charmeleon", "Charmeleon", ["Fuego"], "#e87d50", 245, 139, 13, 18, "Agresor · fuego a distancia", [
    ["Ascuas", "projectile", 18, 1.25, "#ff9958", { effect: "burn", speed: 390 }],
    ["Colmillo ígneo", "dash", 34, 14.2, "#ff743f", { distance: 185, specialDescription: "Charmeleon se lanza envuelto en llamas y castiga a quien se cruce." }],
    ["Giro fuego", "wave", 24, 6.8, "#f57845", { radius: 148, slow: 0.35 }],
    ["Lanzallamas", "beam", 39, 10.5, "#ff633f", { range: 440, width: 40 }]
  ]],
  [6, "charizard", "Charizard", ["Fuego", "Volador"], "#ec8955", 285, 139, 14, 22, "Asaltante · vuelo y ráfagas", [
    ["Ascuas", "projectile", 19, 1.3, "#ff9d59", { effect: "burn", speed: 420 }],
    ["Llamarada", "target", 40, 15.2, "#ff7044", { range: 470, radius: 112, castDelay: 0.38, specialDescription: "Charizard marca al rival y lo envuelve en una llamarada concentrada." }],
    ["Tajo aéreo", "slash", 24, 6.6, "#e8d8a4", { range: 120, angle: 1.15 }],
    ["Lanzallamas", "beam", 42, 10.8, "#ff6241", { range: 460, width: 42 }]
  ]],
  [8, "wartortle", "Wartortle", ["Agua"], "#66aee0", 295, 126, 12, 20, "Defensor · agua y resistencia", [
    ["Pistola agua", "projectile", 18, 1.4, "#78d7ff", { effect: "water", speed: 360 }],
    ["Caparazón torrencial", "shield", 0, 14.8, "#63bde8", { shield: 54, duration: 4, specialDescription: "Wartortle se protege con su caparazón y resiste el siguiente intercambio." }],
    ["Hidropulso", "target", 25, 6.8, "#69c9f4", { range: 390, radius: 86, slow: 0.6 }],
    ["Hidrobomba", "projectile", 40, 10.8, "#4ba7f2", { speed: 310, radius: 34, effect: "water" }]
  ]],
  [9, "blastoise", "Blastoise", ["Agua"], "#568dc7", 310, 119, 14, 23, "Artillería · presión y aguante", [
    ["Pistola agua", "projectile", 20, 1.45, "#70cfff", { effect: "water", speed: 350 }],
    ["Cañones gemelos", "volley", 34, 15, "#64bce9", { projectileCount: 8, spread: 0.2, speed: 390, specialDescription: "Blastoise dispara una salva concentrada desde sus dos cañones." }],
    ["Giro rápido", "wave", 25, 6.6, "#81d7f0", { radius: 160, knockback: 180 }],
    ["Hidrobomba", "projectile", 43, 11, "#4099ee", { speed: 300, radius: 38, effect: "water" }]
  ]],
  [10, "caterpie", "Caterpie", ["Bicho"], "#7dbf4a", 220, 135, 10, 16, "Hostigador · movilidad y seda", [
    ["Disparo seda", "projectile", 15, 1.15, "#d8d69a", { speed: 400, slow: 0.35 }],
    ["Red pegajosa", "target", 28, 13.5, "#d4d092", { range: 390, radius: 104, slow: 1.5, root: 0.4, specialDescription: "Caterpie atrapa al rival en una red que reduce su movilidad." }],
    ["Placaje", "dash", 18, 5.8, "#91c85a", { distance: 135 }],
    ["Picotazo", "slash", 30, 9.5, "#d8be79", { range: 110, angle: 1.25 }]
  ]],
  [11, "metapod", "Metapod", ["Bicho"], "#7aaa47", 310, 108, 10, 20, "Defensor · caparazón y contraataque", [
    ["Placaje", "dash", 16, 1.7, "#91bd59", { distance: 105 }],
    ["Endurecer", "shield", 0, 14.5, "#b2cb73", { shield: 64, duration: 4.5, specialDescription: "Metapod refuerza su caparazón para aguantar una ráfaga de ataques." }],
    ["Disparo seda", "projectile", 16, 6.8, "#d5d29a", { speed: 320, slow: 0.45 }],
    ["Golpe caparazón", "wave", 32, 10, "#9dbd5c", { radius: 142, knockback: 190 }]
  ]],
  [12, "butterfree", "Butterfree", ["Bicho", "Volador"], "#a58bd4", 245, 144, 11, 18, "Aéreo · precisión y control", [
    ["Psicorrayo", "projectile", 17, 1.35, "#d59cff", { effect: "psychic", speed: 370 }],
    ["Polvo somnífero", "area", 28, 14.2, "#b99be0", { radius: 146, duration: 1.5, slow: 1.2, specialDescription: "Butterfree dispersa un polvo que adormece y ralentiza a los rivales." }],
    ["Tornado", "wave", 23, 6.8, "#c6e5e5", { radius: 158, knockback: 200 }],
    ["Vendaval", "beam", 38, 10.4, "#a9d8e6", { range: 440, width: 44 }]
  ]],
  [13, "weedle", "Weedle", ["Bicho", "Veneno"], "#bd9b55", 220, 140, 11, 16, "Hostigador · veneno y embestidas", [
    ["Picotazo venenoso", "projectile", 16, 1.25, "#ae83c5", { effect: "ghost", speed: 390 }],
    ["Pin misil", "volley", 30, 13.8, "#d7ac62", { projectileCount: 6, speed: 400, effect: "star", specialDescription: "Weedle lanza una ráfaga de púas teledirigidas." }],
    ["Placaje", "dash", 20, 5.8, "#c6a45c", { distance: 150 }],
    ["Doble picotazo", "slash", 31, 9.6, "#c18ed0", { range: 112, angle: 1.25 }]
  ]],
  [14, "kakuna", "Kakuna", ["Bicho", "Veneno"], "#c5ad48", 305, 108, 10, 20, "Defensor · endurecimiento y toxinas", [
    ["Picotazo", "projectile", 15, 1.5, "#cab455", { speed: 330, effect: "star" }],
    ["Caparazón tóxico", "shield", 0, 14.4, "#b2bc55", { shield: 60, duration: 4.2, specialDescription: "Kakuna endurece su caparazón y disuade al rival de acercarse." }],
    ["Red venenosa", "target", 23, 6.8, "#9d80be", { range: 360, radius: 100, slow: 0.9 }],
    ["Picotazo doble", "slash", 30, 9.5, "#cbb65c", { range: 108, angle: 1.25 }]
  ]],
  [15, "beedrill", "Beedrill", ["Bicho", "Veneno"], "#d2a832", 245, 150, 14, 18, "Velocista · ataques punzantes", [
    ["Doble picotazo", "slash", 21, 1.3, "#e1c455", { range: 112, angle: 1.2 }],
    ["Aguijón en espiral", "dash", 36, 14.2, "#c9a13a", { distance: 210, specialDescription: "Beedrill se abalanza con sus aguijones en una carga veloz." }],
    ["Pin misil", "volley", 25, 6.8, "#d8c65c", { projectileCount: 5, speed: 420, effect: "star" }],
    ["Taladradora", "dash", 38, 10.2, "#dfb83a", { distance: 180 }]
  ]],
  [16, "pidgey", "Pidgey", ["Normal", "Volador"], "#b88b55", 225, 146, 11, 16, "Explorador · picados y ráfagas", [
    ["Ataque ala", "slash", 18, 1.25, "#d9c99b", { range: 105, angle: 1.3 }],
    ["Tornado", "wave", 30, 13.8, "#c6dce1", { radius: 158, knockback: 220, specialDescription: "Pidgey bate las alas y crea una corriente que aparta a los rivales." }],
    ["Ataque rápido", "projectile", 18, 6.2, "#e8d7a8", { speed: 420, effect: "star" }],
    ["Tajo aéreo", "beam", 35, 9.8, "#d5e5e8", { range: 405, width: 38 }]
  ]],
  [17, "pidgeotto", "Pidgeotto", ["Normal", "Volador"], "#ad7545", 250, 146, 12, 19, "Aéreo · hostigamiento y alcance", [
    ["Ataque ala", "slash", 20, 1.3, "#d8c396", { range: 112, angle: 1.25 }],
    ["Vendaval", "target", 34, 14.5, "#b5dce7", { range: 450, radius: 108, castDelay: 0.3, specialDescription: "Pidgeotto convoca un vendaval que golpea el punto marcado." }],
    ["Ataque rápido", "projectile", 20, 6.3, "#f0d998", { speed: 440, effect: "star" }],
    ["Pájaro osado", "dash", 39, 10.5, "#c68f54", { distance: 195 }]
  ]],
  [18, "pidgeot", "Pidgeot", ["Normal", "Volador"], "#b88754", 275, 151, 14, 21, "Velocista · picado y control aéreo", [
    ["Ataque ala", "slash", 22, 1.35, "#e0cba0", { range: 120, angle: 1.3 }],
    ["Vendaval", "beam", 38, 14.8, "#b6e1ef", { range: 470, width: 46, specialDescription: "Pidgeot libera una corriente de viento que barre toda la línea." }],
    ["Ataque rápido", "projectile", 21, 6.4, "#f3d996", { speed: 460, effect: "star" }],
    ["Pájaro osado", "dash", 43, 10.8, "#c88d50", { distance: 220 }]
  ]],
  [19, "rattata", "Rattata", ["Normal"], "#a98469", 220, 151, 12, 16, "Velocista · presión cuerpo a cuerpo", [
    ["Ataque rápido", "dash", 17, 1.1, "#e6ce9d", { distance: 105 }],
    ["Hipercolmillo", "slash", 34, 13.8, "#dfc18d", { range: 128, angle: 1.2, specialDescription: "Rattata se lanza a morder con fuerza y empuja al rival." }],
    ["Mordisco", "slash", 22, 5.8, "#c9a580", { range: 105, angle: 1.25 }],
    ["Derribo", "dash", 35, 9.5, "#d3b88a", { distance: 175 }]
  ]],
  [20, "raticate", "Raticate", ["Normal"], "#aa7959", 265, 145, 14, 20, "Duelista · mordiscos contundentes", [
    ["Mordisco", "slash", 22, 1.4, "#c49b78", { range: 112, angle: 1.2 }],
    ["Hipercolmillo", "dash", 39, 14, "#d8ba87", { distance: 185, specialDescription: "Raticate carga con sus incisivos y derriba al objetivo." }],
    ["Ataque rápido", "projectile", 20, 6.2, "#e7d0a6", { speed: 420, effect: "star" }],
    ["Derribo", "wave", 35, 10, "#c89d77", { radius: 155, knockback: 220 }]
  ]],
  [21, "spearow", "Spearow", ["Normal", "Volador"], "#a98772", 225, 150, 12, 17, "Hostigador · picotazos veloces", [
    ["Picotazo", "slash", 19, 1.15, "#d9c9b0", { range: 105, angle: 1.2 }],
    ["Perforador", "dash", 35, 13.8, "#b89a7b", { distance: 190, specialDescription: "Spearow atraviesa el campo en una embestida perforadora." }],
    ["Ataque rápido", "projectile", 19, 6, "#e4d6bd", { speed: 430, effect: "star" }],
    ["Ataque furia", "volley", 34, 9.8, "#d4b28f", { projectileCount: 7, spread: 0.12, speed: 410 }]
  ]],
  [22, "fearow", "Fearow", ["Normal", "Volador"], "#a88967", 265, 145, 14, 20, "Asaltante · alcance y picado", [
    ["Picotazo", "slash", 22, 1.3, "#ded0b6", { range: 118, angle: 1.2 }],
    ["Perforador", "dash", 40, 14.5, "#b69a75", { distance: 210, specialDescription: "Fearow se lanza en picado y atraviesa al rival con su pico." }],
    ["Ataque ala", "wave", 24, 6.6, "#d7e5df", { radius: 155, knockback: 190 }],
    ["Ataque furia", "volley", 38, 10.2, "#c7a781", { projectileCount: 8, spread: 0.11, speed: 430 }]
  ]],
  [23, "ekans", "Ekans", ["Veneno"], "#9364a6", 235, 137, 12, 18, "Control · veneno y constricción", [
    ["Ácido", "projectile", 17, 1.3, "#b882d0", { speed: 360, effect: "ghost", slow: 0.25 }],
    ["Constricción", "target", 31, 14, "#9567ad", { range: 400, radius: 100, root: 0.6, specialDescription: "Ekans se enrosca alrededor del rival y lo inmoviliza brevemente." }],
    ["Cola veneno", "slash", 21, 6.3, "#ae79c4", { range: 115, angle: 1.3 }],
    ["Bomba lodo", "projectile", 37, 10.2, "#9972aa", { speed: 300, radius: 30, slow: 0.5 }]
  ]],
  [24, "arbok", "Arbok", ["Veneno"], "#9360a5", 275, 132, 14, 21, "Tanque · toxinas y control", [
    ["Cola veneno", "slash", 22, 1.4, "#b582c9", { range: 122, angle: 1.25 }],
    ["Mirada intimidante", "wave", 28, 14.2, "#a16db7", { radius: 185, slow: 1.1, specialDescription: "Arbok intimida a los enemigos cercanos y reduce su velocidad." }],
    ["Ácido", "projectile", 23, 6.8, "#c091d3", { speed: 350, effect: "ghost" }],
    ["Bomba lodo", "target", 40, 10.8, "#9165a5", { range: 430, radius: 94, castDelay: 0.25 }]
  ]],
  [26, "raichu", "Raichu", ["Eléctrico"], "#dc9b3b", 255, 151, 14, 19, "Velocista · descargas y movilidad", [
    ["Impactrueno", "projectile", 20, 1.2, "#ffe052", { speed: 410, effect: "shock" }],
    ["Rayo", "beam", 39, 14.5, "#ffdf43", { range: 460, width: 44, specialDescription: "Raichu descarga un rayo que atraviesa a los rivales en línea." }],
    ["Ataque rápido", "dash", 22, 5.8, "#f0d58a", { distance: 155 }],
    ["Trueno", "target", 42, 10.5, "#fff074", { range: 470, radius: 108, castDelay: 0.32 }]
  ]],
  [27, "sandshrew", "Sandshrew", ["Tierra"], "#c49558", 270, 125, 12, 19, "Defensor · tierra y contraataques", [
    ["Excavar", "dash", 18, 1.45, "#cda76d", { distance: 125 }],
    ["Tormenta arena", "area", 31, 14.2, "#d4b16f", { radius: 150, duration: 1.4, slow: 0.8, specialDescription: "Sandshrew levanta una tormenta que entorpece a los rivales de la zona." }],
    ["Garra", "slash", 22, 6.1, "#d7b674", { range: 108, angle: 1.3 }],
    ["Terremoto", "wave", 38, 10.4, "#c49b5c", { radius: 185, knockback: 200 }]
  ]],
  [28, "sandslash", "Sandslash", ["Tierra"], "#c78e48", 295, 132, 14, 21, "Duelista · garras y embestidas", [
    ["Garra", "slash", 23, 1.35, "#e0b768", { range: 114, angle: 1.25 }],
    ["Excavar", "dash", 38, 14.5, "#b9874c", { distance: 205, specialDescription: "Sandslash desaparece bajo tierra y emerge en una embestida." }],
    ["Disparo lodo", "projectile", 24, 6.5, "#bd9663", { speed: 320, slow: 0.4 }],
    ["Terremoto", "wave", 42, 10.8, "#c89a55", { radius: 190, knockback: 240 }]
  ]],
  [29, "nidoran_f", "Nidoran♀", ["Veneno"], "#8a9db7", 235, 137, 11, 17, "Hostigador · púas y veneno", [
    ["Picotazo venenoso", "projectile", 16, 1.3, "#a886c6", { speed: 380, effect: "ghost" }],
    ["Doble patada", "volley", 30, 13.8, "#a8b7cc", { projectileCount: 6, speed: 385, effect: "star", specialDescription: "Nidoran♀ encadena una ráfaga de patadas contra el rival." }],
    ["Ataque rápido", "dash", 20, 6, "#d0dbe7", { distance: 145 }],
    ["Picotazo", "slash", 33, 9.8, "#9a84b5", { range: 116, angle: 1.2 }]
  ]],
  [30, "nidorina", "Nidorina", ["Veneno"], "#8297b6", 270, 132, 12, 20, "Defensora · púas y presión cercana", [
    ["Picotazo venenoso", "projectile", 18, 1.4, "#ab8bcc", { speed: 360, effect: "ghost" }],
    ["Tóxico", "target", 32, 14.2, "#8d70ad", { range: 410, radius: 104, slow: 1, specialDescription: "Nidorina envenena al rival y lo debilita durante el avance." }],
    ["Doble patada", "slash", 23, 6.4, "#a9b5c9", { range: 112, angle: 1.2 }],
    ["Bomba lodo", "projectile", 38, 10.4, "#9673ad", { speed: 300, radius: 30 }]
  ]],
  [31, "nidoqueen", "Nidoqueen", ["Veneno", "Tierra"], "#687eb3", 305, 126, 14, 22, "Tanque · fuerza y control del terreno", [
    ["Puño tierra", "wave", 21, 1.55, "#be9a69", { radius: 118 }],
    ["Terremoto", "wave", 40, 15, "#c59b5e", { radius: 205, knockback: 240, specialDescription: "Nidoqueen golpea el suelo y provoca un terremoto de gran alcance." }],
    ["Cola veneno", "slash", 24, 6.5, "#a67bc2", { range: 122, angle: 1.25 }],
    ["Bomba lodo", "target", 42, 10.8, "#9b7cb0", { range: 450, radius: 100, castDelay: 0.28 }]
  ]],
  [32, "nidoran_m", "Nidoran♂", ["Veneno"], "#6984a9", 230, 141, 12, 17, "Duelista · embestida y veneno", [
    ["Picotazo venenoso", "projectile", 17, 1.25, "#a789c7", { speed: 390, effect: "ghost" }],
    ["Cornada", "dash", 34, 13.8, "#7996b8", { distance: 190, specialDescription: "Nidoran♂ carga con su cuerno y empuja al rival." }],
    ["Doble patada", "slash", 22, 6, "#9cafc8", { range: 110, angle: 1.2 }],
    ["Bomba lodo", "projectile", 37, 10, "#9374ad", { speed: 310, radius: 29 }]
  ]],
  [33, "nidorino", "Nidorino", ["Veneno"], "#6d83a4", 265, 139, 13, 20, "Asaltante · cargas y púas", [
    ["Picotazo venenoso", "projectile", 19, 1.35, "#a887c6", { speed: 380, effect: "ghost" }],
    ["Megacuerno", "dash", 39, 14.2, "#7188ab", { distance: 205, specialDescription: "Nidorino embiste con su cuerno para atravesar la línea enemiga." }],
    ["Doble patada", "volley", 25, 6.4, "#a8b8cd", { projectileCount: 5, speed: 390, effect: "star" }],
    ["Bomba lodo", "target", 40, 10.5, "#9272ac", { range: 430, radius: 96, castDelay: 0.25 }]
  ]],
  [34, "nidoking", "Nidoking", ["Veneno", "Tierra"], "#7965a6", 300, 137, 15, 22, "Asaltante · fuerza y alcance", [
    ["Megacuerno", "dash", 23, 1.65, "#8f78b6", { distance: 135 }],
    ["Terremoto", "wave", 42, 15, "#c79c60", { radius: 198, knockback: 240, specialDescription: "Nidoking sacude la arena y derriba a los rivales cercanos." }],
    ["Cola veneno", "slash", 26, 6.5, "#a37abe", { range: 124, angle: 1.25 }],
    ["Rayo", "beam", 40, 10.8, "#ffdf5b", { range: 445, width: 40 }]
  ]],
  [37, "vulpix", "Vulpix", ["Fuego"], "#d98754", 230, 143, 11, 17, "Táctico · llamas y fintas", [
    ["Ascuas", "projectile", 17, 1.25, "#ff9b5c", { speed: 390, effect: "burn" }],
    ["Fuego fatuo", "target", 30, 13.8, "#f27b63", { range: 420, radius: 98, slow: 1, specialDescription: "Vulpix rodea al rival con llamas fatuas que dificultan su avance." }],
    ["Ataque rápido", "dash", 19, 6, "#e5bd91", { distance: 145 }],
    ["Lanzallamas", "beam", 37, 10.2, "#ff6846", { range: 430, width: 38 }]
  ]],
  [38, "ninetales", "Ninetales", ["Fuego"], "#d7aa69", 270, 143, 13, 20, "Táctico · fuego elegante y preciso", [
    ["Ascuas", "projectile", 19, 1.35, "#ff9a59", { speed: 400, effect: "burn" }],
    ["Fuego fatuo", "area", 35, 14.8, "#f18b6e", { radius: 158, duration: 1.5, slow: 1, specialDescription: "Ninetales crea un anillo de fuego fatuo que mantiene a raya a los rivales." }],
    ["Cola férrea", "slash", 23, 6.2, "#dbc397", { range: 120, angle: 1.25 }],
    ["Llamarada", "target", 43, 10.8, "#ff7047", { range: 465, radius: 108, castDelay: 0.32 }]
  ]],
  [39, "jigglypuff", "Jigglypuff", ["Normal", "Hada"], "#e89cb9", 250, 125, 11, 18, "Control · canto y resistencia", [
    ["Destructor", "wave", 17, 1.5, "#edb6c8", { radius: 105 }],
    ["Canto", "area", 30, 14.5, "#d8a5da", { radius: 150, duration: 1.5, slow: 1.4, specialDescription: "Jigglypuff canta y adormece a los rivales que quedan dentro de la zona." }],
    ["Beso dulce", "target", 18, 6.8, "#f0a8c9", { range: 350, radius: 98, slow: 0.8 }],
    ["Fuerza lunar", "target", 38, 10.5, "#d1a5e5", { range: 430, radius: 100, castDelay: 0.3 }]
  ]],
  [40, "wigglytuff", "Wigglytuff", ["Normal", "Hada"], "#e79ab8", 295, 119, 13, 21, "Defensor · canto y golpes de zona", [
    ["Destructor", "wave", 20, 1.6, "#e9b9c9", { radius: 118 }],
    ["Canto arrullador", "area", 36, 15, "#d7a4da", { radius: 170, duration: 1.6, slow: 1.5, specialDescription: "Wigglytuff llena el área con una melodía que ralentiza a sus oponentes." }],
    ["Doble bofetón", "volley", 24, 6.5, "#edb6c8", { projectileCount: 5, speed: 370, effect: "star" }],
    ["Fuerza lunar", "target", 42, 10.8, "#cda2e5", { range: 440, radius: 110, castDelay: 0.3 }]
  ]],
  [41, "zubat", "Zubat", ["Veneno", "Volador"], "#718bb0", 220, 150, 11, 17, "Velocista · vuelo y drenaje", [
    ["Ataque ala", "slash", 18, 1.2, "#a4c5d3", { range: 110, angle: 1.25 }],
    ["Chupavidas", "dash", 31, 13.8, "#9d6cb1", { distance: 180, heal: 6, specialDescription: "Zubat se abalanza para drenar energía y recuperar parte de su vida." }],
    ["Supersónico", "target", 20, 6.2, "#b29bd4", { range: 390, radius: 95, slow: 0.8 }],
    ["Colmillo veneno", "slash", 34, 9.8, "#a475b4", { range: 122, angle: 1.15 }]
  ]],
  [42, "golbat", "Golbat", ["Veneno", "Volador"], "#697da6", 275, 141, 14, 21, "Hostigador · alcance y drenaje", [
    ["Mordisco", "slash", 22, 1.35, "#a28bb0", { range: 116, angle: 1.2 }],
    ["Chupavidas", "dash", 38, 14.5, "#a05f9e", { distance: 195, heal: 9, specialDescription: "Golbat carga con sus colmillos y drena vida del objetivo." }],
    ["Supersónico", "wave", 25, 6.5, "#b8a6d4", { radius: 158, slow: 0.8 }],
    ["Colmillo veneno", "target", 40, 10.5, "#9f6daf", { range: 430, radius: 92, castDelay: 0.2 }]
  ]],
  [43, "oddish", "Oddish", ["Planta", "Veneno"], "#6383c1", 235, 126, 11, 17, "Control · semillas y esporas", [
    ["Absorber", "projectile", 17, 1.35, "#75c987", { speed: 330, heal: 3, effect: "vine" }],
    ["Polvo veneno", "area", 30, 14, "#9b83c2", { radius: 145, duration: 1.4, slow: 1, specialDescription: "Oddish esparce esporas venenosas que ralentizan a los rivales." }],
    ["Hoja afilada", "volley", 22, 6.4, "#88cb6e", { projectileCount: 5, speed: 390, effect: "vine" }],
    ["Bomba germen", "projectile", 37, 10.2, "#85c45f", { speed: 310, radius: 28, effect: "vine" }]
  ]],
  [44, "gloom", "Gloom", ["Planta", "Veneno"], "#6e8f74", 265, 120, 12, 19, "Control · esporas y zona", [
    ["Absorber", "projectile", 18, 1.45, "#79c783", { speed: 320, heal: 4, effect: "vine" }],
    ["Polvo somnífero", "area", 34, 14.6, "#b294cd", { radius: 150, duration: 1.5, slow: 1.2, specialDescription: "Gloom cubre el campo con un polvo que entorpece a sus rivales." }],
    ["Ácido", "projectile", 23, 6.6, "#a279bd", { speed: 330, effect: "ghost" }],
    ["Bomba lodo", "target", 39, 10.5, "#9675a7", { range: 430, radius: 98, castDelay: 0.25 }]
  ]],
  [45, "vileplume", "Vileplume", ["Planta", "Veneno"], "#d27d9d", 295, 117, 14, 22, "Tanque · esporas y flores", [
    ["Hoja afilada", "volley", 20, 1.5, "#83c66d", { projectileCount: 4, speed: 360, effect: "vine" }],
    ["Petalodanza", "wave", 40, 15, "#e88eb4", { radius: 195, slow: 0.45, specialDescription: "Vileplume desata una danza de pétalos que cubre una amplia zona." }],
    ["Polvo veneno", "target", 24, 6.8, "#a17cbb", { range: 390, radius: 112, slow: 0.8 }],
    ["Rayo solar", "beam", 43, 10.8, "#c6e77b", { range: 465, width: 46 }]
  ]],
  [46, "paras", "Paras", ["Bicho", "Planta"], "#d48649", 230, 124, 11, 17, "Hostigador · esporas y drenaje", [
    ["Garra", "slash", 19, 1.3, "#e3ae72", { range: 108, angle: 1.2 }],
    ["Espora paralizadora", "target", 29, 13.8, "#9e87c3", { range: 390, radius: 102, slow: 1.2, specialDescription: "Paras lanza esporas que frenan a su objetivo y le abren una ventana de ataque." }],
    ["Absorber", "projectile", 20, 6.4, "#7bc982", { speed: 330, heal: 4, effect: "vine" }],
    ["Tijera X", "slash", 36, 9.8, "#d99b59", { range: 128, angle: 1.1 }]
  ]],
  [47, "parasect", "Parasect", ["Bicho", "Planta"], "#c57849", 285, 112, 13, 21, "Defensor · esporas y zarpazos", [
    ["Garra", "slash", 22, 1.5, "#dca36e", { range: 116, angle: 1.2 }],
    ["Espora somnífera", "area", 35, 14.8, "#9f82bb", { radius: 154, duration: 1.5, slow: 1.2, specialDescription: "Parasect libera una nube de esporas que vuelve lento el terreno." }],
    ["Absorber", "projectile", 23, 6.7, "#7cc783", { speed: 310, heal: 5, effect: "vine" }],
    ["Tijera X", "slash", 40, 10.4, "#d48c4e", { range: 135, angle: 1.08 }]
  ]],
  [48, "venonat", "Venonat", ["Bicho", "Veneno"], "#8e76ae", 240, 128, 11, 18, "Táctico · polvos y proyectiles", [
    ["Psicorrayo", "projectile", 17, 1.35, "#d4a0ed", { speed: 350, effect: "psychic" }],
    ["Polvo veneno", "area", 30, 14, "#a385c2", { radius: 145, duration: 1.4, slow: 1, specialDescription: "Venonat extiende polvo venenoso para frenar a todos los que se acerquen." }],
    ["Doble rayo", "volley", 23, 6.5, "#bd8cc8", { projectileCount: 5, speed: 390, effect: "ghost" }],
    ["Psicorrayo", "beam", 37, 10.3, "#ce9ce8", { range: 430, width: 38 }]
  ]],
  [49, "venomoth", "Venomoth", ["Bicho", "Veneno"], "#987db9", 260, 145, 12, 19, "Aéreo · polvos y ráfagas", [
    ["Psicorrayo", "projectile", 19, 1.3, "#d8a1f0", { speed: 390, effect: "psychic" }],
    ["Polvo paralizador", "area", 34, 14.5, "#a286c4", { radius: 155, duration: 1.5, slow: 1.4, specialDescription: "Venomoth bate las alas y cubre la zona con polvo paralizador." }],
    ["Doble rayo", "volley", 25, 6.5, "#bb8ac5", { projectileCount: 6, speed: 420, effect: "ghost" }],
    ["Psicorrayo", "beam", 40, 10.5, "#d39bec", { range: 450, width: 42 }]
  ]],
  [50, "diglett", "Diglett", ["Tierra"], "#b78557", 215, 142, 11, 16, "Velocista · ataques subterráneos", [
    ["Excavar", "dash", 16, 1.2, "#c49b6a", { distance: 115 }],
    ["Fisura", "target", 31, 13.8, "#9e815e", { range: 410, radius: 102, castDelay: 0.3, specialDescription: "Diglett abre una fisura bajo el rival y lo hace tambalear." }],
    ["Disparo lodo", "projectile", 20, 6, "#b18d68", { speed: 330, slow: 0.3 }],
    ["Excavar", "dash", 35, 9.6, "#c29b6d", { distance: 185 }]
  ]],
  [51, "dugtrio", "Dugtrio", ["Tierra"], "#aa7f55", 250, 150, 13, 19, "Velocista · emboscadas y control", [
    ["Excavar", "dash", 20, 1.3, "#c29868", { distance: 135 }],
    ["Terremoto", "wave", 37, 14.5, "#c49a5e", { radius: 188, knockback: 220, specialDescription: "Dugtrio emerge con fuerza y sacude el suelo alrededor." }],
    ["Disparo lodo", "volley", 22, 6.3, "#b18d68", { projectileCount: 5, speed: 390, slow: 0.3 }],
    ["Fisura", "target", 40, 10.3, "#9c7d5a", { range: 440, radius: 108, castDelay: 0.28 }]
  ]],
  [53, "persian", "Persian", ["Normal"], "#dfc9aa", 255, 151, 14, 19, "Duelista · fintas y golpes precisos", [
    ["Garra", "slash", 22, 1.25, "#e6dbcb", { range: 112, angle: 1.15 }],
    ["Día de pago", "volley", 33, 14, "#f2cb66", { projectileCount: 7, speed: 420, effect: "star", specialDescription: "Persian arroja una lluvia de monedas hacia el rival." }],
    ["Ataque rápido", "dash", 22, 5.8, "#e8d9c2", { distance: 160 }],
    ["Hipercolmillo", "slash", 38, 10, "#d2b88e", { range: 128, angle: 1.15 }]
  ]],
  [54, "psyduck", "Psyduck", ["Agua"], "#e5c852", 245, 125, 11, 18, "Táctico · agua y confusión", [
    ["Pistola agua", "projectile", 17, 1.35, "#7edcff", { speed: 350, effect: "water" }],
    ["Confusión", "area", 30, 14.2, "#e8b3ff", { radius: 150, duration: 1.3, slow: 0.8, specialDescription: "Psyduck libera una onda psíquica que desorienta y frena a los rivales." }],
    ["Confusión", "projectile", 21, 6.3, "#e5b7f4", { speed: 340, effect: "psychic" }],
    ["Hidrobomba", "projectile", 39, 10.5, "#55a9f4", { speed: 300, radius: 32, effect: "water" }]
  ]],
  [55, "golduck", "Golduck", ["Agua"], "#5f9fd2", 275, 135, 13, 20, "Duelista · agua y precisión psíquica", [
    ["Pistola agua", "projectile", 19, 1.35, "#7edcff", { speed: 380, effect: "water" }],
    ["Psicorrayo", "beam", 37, 14.5, "#e2b0f5", { range: 455, width: 42, specialDescription: "Golduck concentra su energía para lanzar un rayo psíquico penetrante." }],
    ["Aqua jet", "dash", 22, 6, "#60bce9", { distance: 165 }],
    ["Hidrobomba", "projectile", 42, 10.8, "#4d9eea", { speed: 305, radius: 35, effect: "water" }]
  ]],
  [56, "mankey", "Mankey", ["Lucha"], "#d3c5a0", 235, 149, 13, 17, "Duelista · presión y combos", [
    ["Golpe karate", "slash", 21, 1.2, "#e4d4ae", { range: 108, angle: 1.15 }],
    ["A bocajarro", "dash", 36, 14, "#d8c198", { distance: 190, specialDescription: "Mankey carga contra el enemigo y conecta un golpe a corta distancia." }],
    ["Golpe bajo", "dash", 22, 5.8, "#baa889", { distance: 145 }],
    ["Demolición", "wave", 38, 10, "#d3bd96", { radius: 160, knockback: 230 }]
  ]],
  [57, "primeape", "Primeape", ["Lucha"], "#c9b895", 275, 147, 15, 20, "Asaltante · combos y golpes potentes", [
    ["Golpe karate", "slash", 24, 1.3, "#e1d0aa", { range: 116, angle: 1.15 }],
    ["Puño furia", "volley", 38, 14.5, "#d7c299", { projectileCount: 8, spread: 0.1, speed: 420, specialDescription: "Primeape encadena una ráfaga furiosa de puñetazos." }],
    ["Golpe bajo", "dash", 24, 6, "#b9a688", { distance: 155 }],
    ["Demolición", "wave", 42, 10.5, "#cfb58d", { radius: 172, knockback: 250 }]
  ]]
];

for (const [id, key, name, types, color, hp, speed, attack, radius, role, moveData] of EXTRA_ROSTER) {
  POKEMON[key] = {
    id, name, type: types[0], types, color, hp, speed, attack, radius, role, pmdcollab: true,
    moves: moveData.map(([moveName, kind, damage, cooldown, moveColor, options = {}], index) => {
      const { specialDescription, ...properties } = options;
      return {
        key: ["1", "2", "3", "Q"][index], name: moveName, kind, damage, cooldown, color: moveColor,
        ...(MOVE_DEFAULTS[kind] || {}), ...properties,
        ...(index === 1 ? { special: true, specialDescription } : {})
      };
    })
  };
}

for (const [key, species] of Object.entries(importedPokemonDocument.species)) {
  if (POKEMON[key]) throw new Error(`El Pokémon importado ${key} ya existe en el roster.`);
  POKEMON[key] = species;
}

POKEMON.gengar = {
  ...POKEMON.gastly,
  id: 94,
  movePoolId: 92,
  name: "Gengar",
  type: "Fantasma",
  types: ["Fantasma", "Veneno"],
  role: "Jefe de la invasión de Cofres",
  pmdcollab: true,
  islandOnly: true,
  spriteRoot: "assets/pmdcollab/0094/0001",
  moves: POKEMON.gastly.moves.map(move => ({ ...move }))
};

POKEMON.hoopa = {
  ...POKEMON.gastly,
  id: 720,
  name: "Hoopa",
  type: "Psíquico",
  color: "#b783e8",
  hp: 620,
  speed: 118,
  attack: 18,
  radius: 25,
  role: "Jefe de la Isla de Hoopa",
  pmdcollab: true,
  islandOnly: true,
  spriteAnimations: [],
  moves: POKEMON.gastly.moves.map(move => ({ ...move }))
};
POKEMON.hoopa_unbound = {
  ...POKEMON.hoopa,
  spriteRoot: "assets/pmdcollab/0720/0001",
  spriteAnimations: ["Sleep", "Swing", "Hurt", "Double", "Hop", "Rotate", "Special0", "Special1", "Special2"]
};

const TYPE_PALETTE = {
  Eléctrico: "electric",
  Planta: "grass",
  Fuego: "fire",
  Agua: "water",
  Fantasma: "ghost",
  Normal: "normal",
  Psíquico: "psychic",
  Bicho: "bug",
  Volador: "flying",
  Veneno: "poison",
  Tierra: "ground",
  Lucha: "fighting",
  Hada: "fairy"
};
const EFFECT_PALETTE = {
  shock: "electric",
  rayo: "electric",
  vine: "grass",
  burn: "fire",
  water: "water",
  shadow: "ghost",
  ghost: "ghost",
  star: "normal",
  psychic: "psychic"
};
const MOVE_PALETTE_RULES = [
  [/rayo solar|petalodanza|danza petalo|hoja|semilla|germen|latigo cepa|absorber|absorb|dren|raiz|jardin de semillas/, "grass"],
  [/fuego fatuo/, "ghost"],
  [/psic|confusion|dominio psiquico|ojo mental/, "psychic"],
  [/hidro|pistola agua|hidropulso|aqua|tsunami|ola|burbuja/, "water"],
  [/ascua|fuego|llama|flama|lanzallamas|colmillo igneo|giro fuego/, "fire"],
  [/impactrueno|trueno|chispa|descarga|\brayo\b/, "electric"],
  [/tierra|terremoto|excavar|fisura|tormenta arena|disparo lodo/, "ground"],
  [/veneno|toxico|acido|lodo|espora|polvo venenoso|polvo veneno|bomba lodo/, "poison"],
  [/volador|aereo|vendaval|tornado|viento|pajaro osado|ataque ala/, "flying"],
  [/karate|punetazo|puño|patada|demolicion|bocajarro/, "fighting"],
  [/picotazo|pin misil|tijera x|red pegajosa|seda/, "bug"],
  [/canto|arrullador|nota|sonico|supersonico|fuerza lunar/, "fairy"],
  [/sombra|umbrio|comesuenos|fuego fatuo/, "ghost"]
];
const MOVE_SHAPE_RULES = [
  [/rayo solar|cometa igneo|cometa/, "comet"],
  [/impactrueno|trueno|chispa|descarga|\brayo\b/, "bolt"],
  [/ascua|fuego|llama|flama|lanzallamas|giro fuego|fuego fatuo/, "fire"],
  [/semilla|germen|absorber|absorb|dren|raiz|jardin de semillas/, "seed"],
  [/hoja|latigo|petalo|danza petalo|petalodanza|cepa/, "leaf"],
  [/hidro|pistola agua|hidropulso|aqua|tsunami|burbuja/, "bubble"],
  [/excavar|fisura|terremoto|disparo lodo|tormenta arena/, "rock"],
  [/veneno|toxico|acido|lodo|espora|polvo/, "blob"],
  [/sombra|umbrio|comesuenos/, "shadow"],
  [/psic|confusion|fuerza lunar/, "psiwave"],
  [/colmillo|mordisco|hipercolmillo/, "jaws"],
  [/garra|tajo|aranazo|tijera|cuchillada/, "claw"],
  [/puño|punetazo|golpe|patada|karate|demolicion|bofeton/, "fist"],
  [/red|seda|telarana/, "web"],
  [/ala|aereo|vendaval|tornado|viento|pajaro/, "wind"],
  [/canto|arrullador|nota|sonico|supersonico/, "note"]
];
const TYPE_SHAPE = {
  electric: "bolt",
  grass: "leaf",
  fire: "fire",
  water: "bubble",
  ghost: "shadow",
  normal: "star",
  psychic: "psiwave",
  bug: "needle",
  flying: "feather",
  poison: "blob",
  ground: "rock",
  fighting: "fist",
  fairy: "heart"
};
const KIND_SHAPE = {
  projectile: "ball",
  volley: "star",
  beam: "arrow",
  target: "prism",
  area: "mist",
  wave: "ring",
  slash: "claw",
  dash: "streak",
  blink: "spiral",
  shield: "ring",
  timeStop: "psiwave"
};
const normalizeMoveName = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const SHARED_MOVE_BEHAVIORS = new Map([
  ["rayo", { kind: "beam", properties: { width: 40 }, remove: ["radius", "castDelay"] }],
  ["llamarada", { kind: "beam", properties: { width: 38 }, remove: ["radius", "castDelay"] }],
  ["ataque rapido", { kind: "dash", properties: { distance: 160 }, remove: ["speed", "radius", "effect"] }],
  ["mordisco", { kind: "slash", properties: { range: 112, angle: 1.2 }, remove: ["radius", "castDelay"] }],
  ["confusion", { kind: "projectile", properties: { speed: 340, radius: 14 }, remove: ["duration"] }],
  ["psicorrayo", { kind: "beam", properties: { width: 38 }, remove: ["speed", "radius", "effect", "castDelay"] }],
  ["bomba lodo", { kind: "projectile", properties: { speed: 320, radius: 28 }, remove: ["castDelay"] }],
  ["tajo aereo", { kind: "slash", properties: { range: 120, angle: 1.2 }, remove: ["width", "radius", "castDelay"] }],
  ["picotazo", { kind: "slash", properties: { range: 110, angle: 1.2 }, remove: ["speed", "radius", "effect"] }],
  ["vendaval", { kind: "beam", properties: { width: 42 }, remove: ["radius", "castDelay"] }],
  ["ataque ala", { kind: "slash", properties: { range: 112, angle: 1.2 }, remove: ["radius"] }],
  ["hipercolmillo", { kind: "slash", properties: { range: 128, angle: 1.2 }, remove: ["distance"] }],
  ["derribo", { kind: "dash", properties: { distance: 175 }, remove: ["radius"] }],
  ["disparo lodo", { kind: "projectile", properties: { speed: 330, radius: 20 }, remove: ["projectileCount", "spread"] }],
  ["doble patada", { kind: "slash", properties: { range: 112, angle: 1.2 }, remove: ["projectileCount", "speed", "effect", "spread"] }],
  ["fuego fatuo", { kind: "target", properties: { range: 420, radius: 98 }, remove: ["duration"] }],
  ["supersonico", { kind: "wave", properties: { radius: 158, slow: 0.8 }, remove: ["range"] }],
  ["colmillo veneno", { kind: "slash", properties: { range: 122, angle: 1.15 }, remove: ["radius", "castDelay"] }],
  ["polvo veneno", { kind: "area", properties: { radius: 145, duration: 1.4 }, remove: ["castDelay"] }]
]);
function getMoveVfx(pokemon, move) {
  const name = normalizeMoveName(move.name);
  const palette = MOVE_PALETTE_RULES.find(([pattern]) => pattern.test(name))?.[1]
    || EFFECT_PALETTE[move.effect]
    || TYPE_PALETTE[pokemon.type]
    || "normal";
  const shape = MOVE_SHAPE_RULES.find(([pattern]) => pattern.test(name))?.[1]
    || KIND_SHAPE[move.kind]
    || TYPE_SHAPE[palette]
    || "ball";
  return { shape, palette };
}
for (const pokemon of Object.values(POKEMON)) {
  for (const move of pokemon.moves) {
    const sharedBehavior = SHARED_MOVE_BEHAVIORS.get(normalizeMoveName(move.name));
    if (sharedBehavior) {
      move.kind = sharedBehavior.kind;
      for (const property of sharedBehavior.remove) delete move[property];
      Object.assign(move, sharedBehavior.properties);
    }
    if (move.kind === "projectile" || move.kind === "volley" || move.specialKind === "coinBarrage") {
      move.vfx ||= getMoveVfx(pokemon, move);
    }
  }
}

export const MODES = {
  duel: { name: "Duelo", description: "Un rival. Sin distracciones.", bots: 1 },
  portGuard: { name: "Desafío del puerto", description: "Un Pokémon contra un Pokémon.", bots: 1 },
  training: { name: "Entrenamiento", description: "Dummy persistente y daño registrado.", bots: 1 },
  brawl: { name: "Todos contra todos", description: "Cuatro rivales. Sobrevive y escala.", bots: 4 },
  ranked: { name: "Ranked", description: "Duelo competitivo contra un rival ajustado a tu rango.", bots: 1 },
  island: { name: "Isla de Hoopa", description: "Supera cuatro hordas y derrota a Hoopa.", bots: 2 }
};

export const DIFFICULTIES = {
  easy: { name: "Fácil", reaction: 0.78, aim: 0.62, aggression: 0.6, damage: 0.62, dodgeChance: 0.24 },
  normal: { name: "Normal", reaction: 0.46, aim: 0.82, aggression: 0.92, damage: 0.9, dodgeChance: 0.31 },
  hard: { name: "Difícil", reaction: 0.28, aim: 0.94, aggression: 1.08, damage: 1.04, dodgeChance: 0.36 }
};

export const ARENAS = {
  forest: { name: "Bosque", ground: "#527748", light: "#749a58", dark: "#37583e", accent: "#b4ca77", obstacle: "#31563d" },
  volcano: { name: "Volcán", ground: "#714a40", light: "#a66b50", dark: "#482f38", accent: "#f09b55", obstacle: "#45363b" },
  cave: { name: "Cueva", ground: "#515e68", light: "#71838a", dark: "#39444f", accent: "#86d0bf", obstacle: "#333e48" },
  tower: { name: "Torre de los Condenados", ground: "#27213c", light: "#59466f", dark: "#171426", accent: "#bd8fff", obstacle: "#39304d" },
  beach: { name: "Playa", ground: "#b29b63", light: "#d0bc7e", dark: "#8d7950", accent: "#9bd5dc", obstacle: "#766649" },
  ruins: { name: "Ruinas", ground: "#767458", light: "#a09b70", dark: "#525545", accent: "#d3ca8a", obstacle: "#4b5046" },
  hoopaIsland: { name: "Isla de Hoopa", ground: "#6ea743", light: "#9dd467", dark: "#38783c", accent: "#d1f58a", obstacle: "#285c35" }
};

export const POKEMON_KEYS = Object.keys(POKEMON)
  .filter(key => !POKEMON[key].islandOnly)
  .sort((a, b) => POKEMON[a].id - POKEMON[b].id);
