import type { MatchdayResult } from "@/lib/scoring/assemble";

export type TileKind = "gewertet" | "laufend" | "aktuell" | "vorstart" | "verpasst" | "zukunft";

export interface Tile {
  number: number;
  kind: TileKind;
  /** kleines Label oben rechts */
  badge: string;
  badgeColor: "bent" | "bjoern" | "amber" | "muted" | "faint";
  /** Punkte anzeigen? */
  points: { bent: number; bjoern: number; winner: "bent" | "bjoern" | null } | null;
  /** Text unten, wenn keine Punkte */
  hint: string | null;
}

const NAME = { bent: "Bent", bjoern: "Björn" } as const;

const day = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", {
    timeZone: "Europe/Berlin",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * Kacheln der Saisonübersicht. „Aktuell“ ist der erste Spieltag, dessen Deadline noch
 * nicht vorbei ist; gespielte Spieltage, die noch laufen, sind ebenfalls markiert.
 */
export function seasonTiles(results: MatchdayResult[]): Tile[] {
  const sorted = [...results].sort((a, b) => a.number - b.number);
  const upcoming = ["vorbereitung", "thesen_draft", "spieler_draft"];
  const current = sorted.find((r) => upcoming.includes(r.status))?.number ?? null;
  // Vor unserem ersten gespielten Spieltag: „vor Start“ statt „nicht gespielt“
  const firstPlayed = sorted.find((r) => r.played)?.number ?? null;

  return sorted.map((r): Tile => {
    const pts = { bent: r.bent.total, bjoern: r.bjoern.total, winner: r.winner };

    if (r.status === "abgeschlossen" && r.played) {
      return {
        number: r.number,
        kind: "gewertet",
        badge: r.winner ? `SIEG ${NAME[r.winner].toUpperCase()}` : "UNENTSCHIEDEN",
        badgeColor: r.winner ?? "muted",
        points: pts,
        hint: null,
      };
    }

    if ((r.status === "laeuft" || r.status === "auswertung") && r.played) {
      return {
        number: r.number,
        kind: "laufend",
        badge: r.status === "laeuft" ? "LÄUFT" : "AUSWERTUNG",
        badgeColor: "amber",
        // Punkte erst nach dem Abschließen
        points: null,
        hint: null,
      };
    }

    if (r.number === current) {
      let hint: string;
      if (r.status === "vorbereitung") {
        const theses = r.progress.theses ?? 0;
        hint =
          theses < 12 ? `Thesen ${theses}/12` : (r.progress.wheels ?? 0) < 2 ? "Thesen da · Räder drehen" : r.progress.prep < 4 ? "Räder gedreht · Münze werfen" : "Vorbereitet · Draft startet";
      } else if (r.status === "spieler_draft" && !r.turn && r.progress.playerPicks === 0) {
        hint = "Thesen-Draft fertig · Spieler-Draft startet";
      } else if (r.turn) {
        const thesis = r.status === "thesen_draft";
        const picks = thesis ? r.progress.thesisPicks : r.progress.playerPicks;
        hint = `${thesis ? "Thesen" : "Spieler"}-Draft ${picks}/10 · ${NAME[r.turn]} am Zug`;
      } else hint = `Drafts fertig · Anstoß ${r.deadline ? day(r.deadline) : "offen"}`;
      return {
        number: r.number,
        kind: "aktuell",
        badge: r.status === "vorbereitung" ? "ALS NÄCHSTES" : "LIVE",
        badgeColor: "amber",
        points: null,
        hint,
      };
    }

    if (!r.played && r.status !== "vorbereitung" && !upcoming.includes(r.status)) {
      if (firstPlayed === null || r.number < firstPlayed) {
        return { number: r.number, kind: "vorstart", badge: "VOR START", badgeColor: "faint", points: null, hint: "vor unserem Start" };
      }
      return { number: r.number, kind: "verpasst", badge: "", badgeColor: "faint", points: null, hint: "nicht gespielt" };
    }

    return {
      number: r.number,
      kind: "zukunft",
      badge: "",
      badgeColor: "faint",
      points: null,
      hint: r.deadline ? `ab ${day(r.deadline)}` : "noch nicht aktiv",
    };
  });
}

/** Der Spieltag für den Button „Spieltag N fortsetzen“ */
export function continueMatchday(results: MatchdayResult[]): number | null {
  const sorted = [...results].sort((a, b) => a.number - b.number);
  const running = sorted.find((r) => r.played && (r.status === "laeuft" || r.status === "auswertung"));
  const upcoming = sorted.find((r) => ["vorbereitung", "thesen_draft", "spieler_draft"].includes(r.status));
  return (running ?? upcoming)?.number ?? null;
}

/** Spieltag für die große Karte: laufender bzw. nächster, sonst der zuletzt gewertete */
export function currentCardMatchday(results: MatchdayResult[]): MatchdayResult | null {
  const n = continueMatchday(results);
  if (n !== null) return results.find((r) => r.number === n) ?? null;
  const done = results.filter((r) => r.status === "abgeschlossen" && r.played).sort((a, b) => b.number - a.number);
  return done[0] ?? null;
}
