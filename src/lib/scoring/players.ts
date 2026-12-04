import { podiumPoints } from "./league";
import { DAME, KNIGHT_CATEGORIES, KOENIG, LAEUFER, TURM, WEEKLY, knightTiers, tierPoints } from "./rules";
import {
  DEFAULT_RULES,
  type KnightCategory,
  type LeagueRanks,
  type Piece,
  type PlayerStats,
  type Score,
  type ScoreLine,
  type ScoringRules,
} from "./types";

const n = (v: number | null | undefined) => (typeof v === "number" ? v : 0);

export const PIECE_LABELS: Record<Piece, string> = {
  turm: "Turm",
  laeufer: "Läufer",
  springer: "Springer",
  dame: "Dame",
  koenig: "König",
};

export { KNIGHT_CATEGORIES } from "./rules";

/** Schwelle der erreichten Stufe für die Beschriftung (sonst die erste Stufe) */
function reached(value: number, tiers: readonly { from: number; points: number }[]): number {
  const hit = [...tiers].filter((t) => value >= t.from).sort((a, b) => b.points - a.points)[0];
  return (hit ?? tiers[0]).from;
}

function score(lines: ScoreLine[]): Score {
  const kept = lines.filter((l) => l.points !== 0);
  return { points: kept.reduce((s, l) => s + l.points, 0), lines: kept };
}

/** Team der Woche +2, Spieler der Woche +3 (ersetzt die +2). */
export function weeklyBonus(stats: PlayerStats): ScoreLine[] {
  if (stats.playerOfWeek) return [{ label: "Spieler der Woche", points: WEEKLY.player }];
  if (stats.teamOfWeek) return [{ label: "Team der Woche", points: WEEKLY.team }];
  return [];
}

export function koenigLines(stats: PlayerStats, ranks: LeagueRanks): ScoreLine[] {
  const goals = n(stats.goals);
  return [
    { label: goals === 1 ? "1 Tor" : `${goals} Tore`, points: goals * KOENIG.perGoal },
    { label: "Doppelpack", points: goals === KOENIG.brace.goals ? KOENIG.brace.points : 0 },
    { label: "Dreierpack", points: goals >= KOENIG.hattrick.goals ? KOENIG.hattrick.points : 0 },
    { label: "Ligaweit meiste Tore", points: ranks.goals === 1 ? KOENIG.leagueMostGoals : 0 },
  ];
}

export function dameLines(stats: PlayerStats, ranks: LeagueRanks): ScoreLine[] {
  const goals = n(stats.goals);
  const assists = n(stats.assists);
  return [
    { label: goals === 1 ? "1 Tor" : `${goals} Tore`, points: goals * DAME.perGoal },
    { label: assists === 1 ? "1 Assist" : `${assists} Assists`, points: assists * DAME.perAssist },
    { label: "Tor und Assist", points: goals > 0 && assists > 0 ? DAME.goalAndAssist : 0 },
    { label: "Ligaweit meiste Scorerpunkte", points: ranks.scorerPoints === 1 ? DAME.leagueMostScorerPoints : 0 },
  ];
}

export function turmLines(stats: PlayerStats, ranks: LeagueRanks): ScoreLine[] {
  const saves = n(stats.saves);
  return [
    // Nur wenn die Gegentore wirklich eingetragen sind (fehlender Wert ≠ zu Null)
    { label: "Zu Null", points: stats.goalsConcededOnPitch === 0 ? TURM.cleanSheet : 0 },
    { label: "Elfmeter gehalten", points: n(stats.penaltiesSaved) * TURM.perPenaltySaved },
    { label: `${reached(saves, TURM.saves)}+ Paraden`, points: tierPoints(saves, TURM.saves) },
    { label: "Ligaweit meiste verhinderte Tore", points: ranks.goalsPrevented === 1 ? TURM.leagueMostGoalsPrevented : 0 },
  ];
}

export function laeuferLines(stats: PlayerStats, ranks: LeagueRanks): ScoreLine[] {
  const km = n(stats.distanceKm);
  return [
    { label: `${reached(km, LAEUFER.km)}+ km`, points: tierPoints(km, LAEUFER.km) },
    { label: `Laufleistung Platz ${ranks.distanceKm}`, points: podiumPoints(ranks.distanceKm) },
    { label: "Ligaweit meiste Sprints", points: ranks.sprints === 1 ? LAEUFER.leagueMostSprints : 0 },
  ];
}

export function springerLines(
  stats: PlayerStats,
  ranks: LeagueRanks,
  category: KnightCategory,
  rules: ScoringRules,
): ScoreLine[] {
  const c = KNIGHT_CATEGORIES[category];
  // Wer die Einsatzzeit verfehlt, wertet nicht (Bonus für Team/Spieler der Woche bleibt)
  if (stats.minutesPlayed != null && stats.minutesPlayed < rules.springerMinMinutes) return [];
  const value = n(stats[c.stat] as number | null | undefined);
  const threshold = tierPoints(value, knightTiers(c));
  return [
    { label: `${c.label} ab ${reached(value, knightTiers(c))}${c.unit ? " " + c.unit : ""}`, points: threshold },
    { label: `${c.label} Platz ${ranks[category]}`, points: podiumPoints(ranks[category]) },
  ];
}

export interface PlayerScoreInput {
  piece: Piece;
  stats: PlayerStats;
  ranks?: LeagueRanks;
  /** Nur für den Springer: die geloste Kategorie des Spieltags */
  knightCategory?: KnightCategory | null;
  rules?: ScoringRules;
}

/** Punkte eines gesetzten Spielers inkl. Bonus für Team/Spieler der Woche. */
export function playerScore({ piece, stats, ranks = {}, knightCategory, rules = DEFAULT_RULES }: PlayerScoreInput): Score {
  // Ohne Einsatz: 0 Punkte
  if (stats.minutesPlayed === 0) return { points: 0, lines: [{ label: "Nicht eingesetzt", points: 0 }] };

  // Turm: ab 2 Gegentoren auf dem Platz 0 Punkte, auch kein Bonus
  if (piece === "turm" && n(stats.goalsConcededOnPitch) >= TURM.zeroFromConceded) {
    return { points: 0, lines: [{ label: `${stats.goalsConcededOnPitch} Gegentore`, points: 0 }] };
  }

  let lines: ScoreLine[];
  switch (piece) {
    case "koenig":
      lines = koenigLines(stats, ranks);
      break;
    case "dame":
      lines = dameLines(stats, ranks);
      break;
    case "turm":
      lines = turmLines(stats, ranks);
      break;
    case "laeufer":
      lines = laeuferLines(stats, ranks);
      break;
    case "springer":
      if (!knightCategory) throw new Error("Springer ohne geloste Kategorie");
      lines = springerLines(stats, ranks, knightCategory, rules);
      break;
  }
  return score([...lines, ...weeklyBonus(stats)]);
}
