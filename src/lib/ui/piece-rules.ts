import { KNIGHT_CATEGORIES } from "@/lib/scoring/players";
import type { KnightCategory, Piece } from "@/lib/scoring/types";

/** Schwelle wie im Regelwerk: „0,30 xG“, „33,5 km/h“, „70 %“, „10“ */
export function formatThreshold(value: number, unit: string): string {
  const n = value.toLocaleString("de-DE", { minimumFractionDigits: unit === "xG" ? 2 : 0, maximumFractionDigits: 2 });
  if (!unit) return n;
  return `${n} ${unit}`;
}

const WEEK = "Team der Woche +2, Spieler der Woche +3 (statt +2)";

/** Punkteregeln einer Figur aus docs/REGELWERK.md, Abschnitt 4 */
export function pieceRules(piece: Piece, knight: KnightCategory | null): { title: string; lines: string[] } {
  switch (piece) {
    case "koenig":
      return {
        title: "König · Torjäger",
        lines: ["+1 pro Tor", "+1 extra bei genau 2 Toren (Doppelpack)", "+2 extra ab 3 Toren (statt Doppelpack)", "+1 für die ligaweit meisten Tore", WEEK],
      };
    case "dame":
      return {
        title: "Dame · Spielmacher",
        lines: ["+1 pro Tor, +1 pro Assist", "+1 extra für Tor und Assist im selben Spiel", "+1 für die ligaweit meisten Scorerpunkte", WEEK],
      };
    case "turm":
      return {
        title: "Turm · Weiße Weste (nur Torhüter)",
        lines: [
          "+1 für ein Spiel zu Null",
          "+1 pro gehaltenem Elfmeter",
          "+1 ab 5 Paraden, +2 ab 8 Paraden",
          "+1 für die ligaweit meisten verhinderten Tore",
          WEEK,
          "Ab 2 Gegentoren, während er spielt: 0 Punkte, auch kein Bonus der Woche",
        ],
      };
    case "laeufer":
      return {
        title: "Läufer · Motor",
        lines: ["+1 ab 11 km, +2 ab 12 km", "Laufleistung ligaweit: Platz 1 +3, Platz 2 +2, Platz 3 +1", "+1 für die ligaweit meisten Sprints", WEEK],
      };
    case "springer": {
      if (!knight) return { title: "Springer · gelostes Feld", lines: ["Die Kategorie wird in der Spielvorbereitung per Rad gelost.", WEEK] };
      const c = KNIGHT_CATEGORIES[knight];
      return {
        title: `Springer · ${c.label}`,
        lines: [
          `Messwert: ${c.metric}`,
          `+1 ab ${formatThreshold(c.one, c.unit)}, +2 ab ${formatThreshold(c.two, c.unit)}`,
          "Ligaweit: Platz 1 +3, Platz 2 +2, Platz 3 +1",
          WEEK,
        ],
      };
    }
  }
}
