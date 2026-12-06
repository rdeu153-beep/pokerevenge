export const RANKS = Object.freeze([
  { id: "principiante", name: "Principiante", minElo: 100, maxElo: 499, color: "#9da5ad", emblem: "◆", promotionCoins: 40, winCoins: 42, lossCoins: 14 },
  { id: "entrenador", name: "Entrenador", minElo: 500, maxElo: 899, color: "#70c97b", emblem: "▲", promotionCoins: 70, winCoins: 50, lossCoins: 16 },
  { id: "veterano", name: "Veterano", minElo: 900, maxElo: 1299, color: "#55b6df", emblem: "⬟", promotionCoins: 100, winCoins: 58, lossCoins: 18 },
  { id: "elite", name: "Élite", minElo: 1300, maxElo: 1699, color: "#7777ed", emblem: "✦", promotionCoins: 140, winCoins: 66, lossCoins: 20 },
  { id: "maestro", name: "Maestro", minElo: 1700, maxElo: 2099, color: "#bd71e5", emblem: "✧", promotionCoins: 190, winCoins: 74, lossCoins: 23 },
  { id: "gran-maestro", name: "Gran Maestro", minElo: 2100, maxElo: 2499, color: "#efad4b", emblem: "★", promotionCoins: 250, winCoins: 82, lossCoins: 26 },
  { id: "campeon", name: "Campeón", minElo: 2500, maxElo: 2899, color: "#ed765d", emblem: "✪", promotionCoins: 330, winCoins: 90, lossCoins: 29 },
  { id: "legendario", name: "Legendario", minElo: 2900, maxElo: 3399, color: "#ed5d75", emblem: "♛", promotionCoins: 430, winCoins: 100, lossCoins: 32 },
  { id: "leyenda-pokemon", name: "Leyenda Pokémon", minElo: 3400, maxElo: 5000, color: "#ffd15c", emblem: "♕", promotionCoins: 600, winCoins: 112, lossCoins: 36 }
]);

export const MIN_ELO = RANKS[0].minElo;
export const MAX_ELO = RANKS[RANKS.length - 1].maxElo;
export const INITIAL_ELO = 300;
export const ELO_K_FACTOR = 28;

export function getRankForElo(elo) {
  const rating = Math.max(MIN_ELO, Math.min(MAX_ELO, Math.round(elo)));
  return RANKS.find(rank => rating <= rank.maxElo) || RANKS[RANKS.length - 1];
}

export function getRankProgress(elo) {
  const rank = getRankForElo(elo);
  const index = RANKS.indexOf(rank);
  const next = RANKS[index + 1] || null;
  if (!next) return { rank, next: null, progress: 1, eloToNext: 0 };
  const range = rank.maxElo - rank.minElo + 1;
  return {
    rank,
    next,
    progress: Math.max(0, Math.min(1, (elo - rank.minElo) / range)),
    eloToNext: Math.max(0, next.minElo - elo)
  };
}

export function getRankedOpponentElo(elo) {
  const { rank } = getRankProgress(elo);
  const rankIndex = RANKS.indexOf(rank);
  return Math.max(MIN_ELO, Math.min(MAX_ELO, Math.round(elo + (rankIndex - 4) * 55)));
}

export function calculateEloChange(playerElo, opponentElo, outcome) {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  return Math.round(ELO_K_FACTOR * (outcome - expected));
}

export function getRankedBotTuning(elo) {
  const { rank, progress } = getRankProgress(elo);
  const rankIndex = RANKS.indexOf(rank);
  const skill = Math.max(0, Math.min(1, (rankIndex + progress) / RANKS.length));
  return {
    rankId: rank.id,
    rankName: rank.name,
    rankIndex,
    skill,
    reaction: 0.78 - skill * 0.40,
    aim: 0.58 + skill * 0.38,
    aggression: 0.60 + skill * 0.40,
    damage: 0.72 + skill * 0.24,
    healthMultiplier: 1 + skill * 0.15,
    speedMultiplier: 0.92 + skill * 0.16,
    dodgeChance: 0.04 + skill * 0.30,
    preferredRangeMultiplier: 1.08 - skill * 0.16,
    pursuitMultiplier: 0.96 + skill * 0.12,
    aimError: 0.16 - skill * 0.145
  };
}
