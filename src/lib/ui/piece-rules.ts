import { DAME, FIELD_POINTS, KNIGHT_CATEGORIES, KOENIG, LAEUFER, PODIUM, QUESTION_POINTS, SEASON_LIMIT, TURM, WEEKLY, type KnightRule, type Tier } from "@/lib/scoring/rules";
import type { KnightCategory, Piece, QuestionValue, ThesisField } from "@/lib/scoring/types";

/**
 * Alle Regeltexte werden aus src/lib/scoring/rules.ts erzeugt (dieselben Zahlen wie die
 * Punkteberechnung). Hier stehen keine eigenen Punktwerte.
 */

/** Schwelle wie im Regelwerk: „0,30 xG“, „33,5 km/h“, „70 %“, „10“ */
export function formatThreshold(value: number, unit: string): string {
  const n = value.toLocaleString("de-DE", { minimumFractionDigits: unit === "xG" ? 2 : 0, maximumFractionDigits: 2 });
  if (!unit) return n;
  return `${n} ${unit}`;
}

/** „+3“, „−3“, „0“ */
export const pts = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** „+1 ab 11 km, +2 ab 12 km“ */
export const tierText = (tiers: readonly Tier[], unit = "") => tiers.map((t) => `${pts(t.points)} ab ${formatThreshold(t.from, unit)}`).join(", ");

/** „Platz 1 +3, Platz 2 +2, Platz 3 +1“ */
export const podiumText = () => PODIUM.map((p, i) => `Platz ${i + 1} ${pts(p)}`).join(", ");

export const weeklyText = () => `Team der Woche ${pts(WEEKLY.team)}, Spieler der Woche ${pts(WEEKLY.player)} (ersetzt die ${pts(WEEKLY.team)})`;

/** Schwellen einer Springer-Kategorie: „+1 ab 4, +2 ab 7“ */
export const knightThresholds = (c: KnightRule) => `+1 ab ${formatThreshold(c.one, c.unit)}, +2 ab ${formatThreshold(c.two, c.unit)}`;

/** Springer-Feld: „Dauerfeuer · Offensivaktionen · +1 ab 4, +2 ab 7“ */
export function knightLine(k: KnightCategory | null): string {
  if (!k) return "Kategorie wird noch gelost";
  const c = KNIGHT_CATEGORIES[k];
  return `${c.label} · ${c.metric} · ${knightThresholds(c)}`;
}

export const TURM_ZERO_TEXT = `Ab ${TURM.zeroFromConceded} Gegentoren, während er spielt: 0 Punkte, auch kein Bonus der Woche`;

/** Punkteregeln einer Figur (Regelwerk 4) */
export function pieceRules(piece: Piece, knight: KnightCategory | null): { title: string; lines: string[] } {
  switch (piece) {
    case "koenig":
      return {
        title: "König · Torjäger",
        lines: [
          `${pts(KOENIG.perGoal)} pro Tor`,
          `${pts(KOENIG.brace.points)} extra bei genau ${KOENIG.brace.goals} Toren (Doppelpack)`,
          `${pts(KOENIG.hattrick.points)} extra ab ${KOENIG.hattrick.goals} Toren (statt Doppelpack)`,
          `${pts(KOENIG.leagueMostGoals)} für die ligaweit meisten Tore`,
          weeklyText(),
        ],
      };
    case "dame":
      return {
        title: "Dame · Spielmacher",
        lines: [
          `${pts(DAME.perGoal)} pro Tor, ${pts(DAME.perAssist)} pro Assist`,
          `${pts(DAME.goalAndAssist)} extra für Tor und Assist im selben Spiel`,
          `${pts(DAME.leagueMostScorerPoints)} für die ligaweit meisten Scorerpunkte`,
          weeklyText(),
        ],
      };
    case "turm":
      return {
        title: "Turm · Weiße Weste (nur Torhüter)",
        lines: [
          `${pts(TURM.cleanSheet)} für ein Spiel zu Null`,
          `${pts(TURM.perPenaltySaved)} pro gehaltenem Elfmeter`,
          tierText(TURM.saves).replace(/ab (\d+)/g, "ab $1 Paraden"),
          `${pts(TURM.leagueMostGoalsPrevented)} für die ligaweit meisten verhinderten Tore`,
          weeklyText(),
          TURM_ZERO_TEXT,
        ],
      };
    case "laeufer":
      return {
        title: "Läufer · Motor",
        lines: [tierText(LAEUFER.km, "km"), `Laufleistung ligaweit: ${podiumText()}`, `${pts(LAEUFER.leagueMostSprints)} für die ligaweit meisten Sprints`, weeklyText()],
      };
    case "springer": {
      if (!knight) return { title: "Springer · gelostes Feld", lines: ["Kategorie wird noch gelost (Rad vor dem Draft).", `Jede Kategorie: Schwellen +1/+2 und ligaweit ${podiumText()}`, weeklyText()] };
      const c = KNIGHT_CATEGORIES[knight];
      return {
        title: `Springer · ${c.label}`,
        lines: [`Messwert: ${c.metric}`, knightThresholds(c), `Ligaweit: ${podiumText()}`, weeklyText()],
      };
    }
  }
}

/** Thesenfelder mit Punkten (ohne ?-Feld) */
export const THESIS_FIELD_RULES: { field: Exclude<ThesisField, "frage">; label: string; meant: string; hit: string; miss: string }[] = (
  [
    ["plus_minus_3", "+/−3", "wahrscheinliche These"],
    ["minus_plus_3", "−/+3", "unwahrscheinliche These"],
    ["plus_1", "+1", "wahrscheinliche These"],
    ["minus_1", "−1", "unwahrscheinliche These"],
  ] as const
).map(([field, label, meant]) => ({ field, label, meant, hit: pts(FIELD_POINTS[field].hit), miss: pts(FIELD_POINTS[field].miss) }));

/** Mögliche Werte des ?-Felds in Rad-Reihenfolge */
export const QUESTION_RULES = (order: QuestionValue[], labels: Record<QuestionValue, string>) =>
  order.map((q) => ({ value: q, label: labels[q], hit: pts(QUESTION_POINTS[q].hit), miss: pts(QUESTION_POINTS[q].miss) }));

/** „Trifft ein +3 · trifft nicht ein −3“ */
export const questionExplain = (q: QuestionValue) => `Trifft ein ${pts(QUESTION_POINTS[q].hit)} · trifft nicht ein ${pts(QUESTION_POINTS[q].miss)}`;

/** Sonderregeln und festgelegte Auslegungen (Regelwerk 3–5) */
export const SPECIAL_RULES: { title: string; text: string }[] = [
  { title: "Turm und Gegentore", text: TURM_ZERO_TEXT + "." },
  { title: `${SEASON_LIMIT}er-Limit`, text: `Jeder darf einen Spieler höchstens ${SEASON_LIMIT}-mal pro Saison setzen. Das Limit gilt pro Person, jeder gedraftete Spieler zählt mit, auch ohne Einsatz.` },
  { title: "Pro Woche einmal", text: "Ein Spieler kann an einem Spieltag nur einmal vergeben werden." },
  { title: "Geteilter Platz", text: "Teilen sich mehrere einen Platz, bekommen alle dessen Punkte. Danach geht es mit dem übernächsten Platz weiter (1, 1, 3)." },
  { title: "Ligaweite Boni", text: "Verglichen wird mit allen Bundesligaspielern des Spieltags, nur bei einem Wert über 0." },
  { title: "Ohne Einsatz", text: "Wer nicht eingesetzt wurde (0 Minuten), bringt 0 Punkte. Fehlende Minuten gelten als eingesetzt." },
  { title: "Thesen werten", text: "Bent löst jede gesetzte These auf (eingetroffen oder nicht). Seine Auflösung gilt sofort." },
  { title: "Keine Obergrenze", text: "Pro Spieler gibt es keine Höchstpunktzahl. Spieltagspunkte = Thesen + Spieler, alles zählt aufs Gesamtkonto." },
];
