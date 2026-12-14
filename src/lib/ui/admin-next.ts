import type { Phase } from "./next-step";

/** Ein Spieltag in der Zahlenzeile des Admin-Bereichs */
export interface AdminNavRow {
  number: number;
  closed: boolean;
  /** hat Züge (sonst nicht gespielt) */
  played: boolean;
  hasTheses: boolean;
}

export interface AdminNavItem {
  number: number;
  closed: boolean;
  /** abgeschlossen ohne Züge vor unserem ersten Spieltag */
  preStart: boolean;
  /** vorheriger nicht abgeschlossen und hier noch nichts eingetragen: nicht klickbar */
  locked: boolean;
}

/** Zahlenzeile 1–34: abgeschlossen, vor unserem Start, gesperrt */
export function adminNavItems(rows: AdminNavRow[]): AdminNavItem[] {
  const sorted = [...rows].sort((a, b) => a.number - b.number);
  const firstPlayed = sorted.find((r) => r.played)?.number ?? null;
  return sorted.map((r, i) => {
    const prev = sorted[i - 1];
    return {
      number: r.number,
      closed: r.closed,
      preStart: r.closed && !r.played && firstPlayed !== null && r.number < firstPlayed,
      locked: !r.closed && !r.hasTheses && !!prev && prev.number === r.number - 1 && !prev.closed,
    };
  });
}

/** Spieltag, auf dem der Admin-Bereich landet: der erste nicht abgeschlossene, sonst der letzte */
export function adminCurrent(rows: AdminNavRow[]): number | null {
  const sorted = [...rows].sort((a, b) => a.number - b.number);
  return (sorted.find((r) => !r.closed) ?? sorted.at(-1))?.number ?? null;
}

/** Stand eines Spieltags für die Karte „Als nächstes“ */
export interface AdminState {
  number: number;
  phase: Phase;
  /** vorheriger Spieltag nicht abgeschlossen (und hier noch keine Thesen) */
  lockedBy: number | null;
  theses: number;
  questionValue: string | null;
  knight: string | null;
  starter: string | null;
  thesisPicks: number;
  playerPicks: number;
  matchesTotal: number;
  matchesFinished: number;
  unresolved: number;
  /** Spieler mit fehlenden Pflichtwerten, ohne die aus nicht beendeten Spielen */
  playersMissing: number;
  leagueMissing: number;
  deadline: string | null;
}

export type AdminAction =
  | { kind: "link"; label: string; href: string }
  | { kind: "close"; force: boolean; label: string }
  | { kind: "reopen"; label: string };

export interface AdminNext {
  title: string;
  detail: string;
  action: AdminAction | null;
  checklist: { ok: boolean; text: string }[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Genau ein Hauptknopf je Phase plus kurze Checkliste der Phase */
export function adminNext(s: AdminState): AdminNext {
  const thesen = `/admin/spieltag/${s.number}/thesen`;
  const werte = `/admin/spieltag/${s.number}/werte`;
  const show = `/spieltag/${s.number}`;
  const open = s.matchesTotal - s.matchesFinished;

  if (s.lockedBy !== null) {
    return { title: "Noch gesperrt", detail: `Erst Spieltag ${s.lockedBy} abschließen, dann diesen vorbereiten.`, action: null, checklist: [] };
  }

  switch (s.phase) {
    case "vorbereitung": {
      const checklist = [
        { ok: s.theses === 12, text: `Thesen ${s.theses}/12` },
        { ok: !!s.questionValue, text: `?-Feld ${s.questionValue ?? "offen"}` },
        { ok: !!s.knight, text: `Springer ${s.knight ?? "offen"}` },
        { ok: !!s.starter, text: s.starter ? `Münzwurf: ${s.starter} beginnt` : "Münzwurf offen" },
      ];
      if (s.theses < 12) {
        return { title: "Thesen eintragen", detail: s.deadline ? `Deadline ${s.deadline}` : "Danach Räder und Münzwurf in der Show.", action: { kind: "link", label: "Thesen eintragen", href: thesen }, checklist };
      }
      return { title: "Räder und Münzwurf", detail: "Läuft als Show in der Hauptansicht, der Thesen-Draft startet danach von selbst.", action: { kind: "link", label: "Zur Show", href: show }, checklist };
    }
    case "thesen_draft":
      return { title: "Thesen-Draft läuft", detail: "In der Hauptansicht.", action: { kind: "link", label: "Zur Show", href: show }, checklist: [{ ok: s.thesisPicks >= 10, text: `Thesen-Draft ${s.thesisPicks}/10` }] };
    case "spieler_draft":
      return { title: "Spieler-Draft läuft", detail: "In der Hauptansicht.", action: { kind: "link", label: "Zur Show", href: show }, checklist: [{ ok: s.playerPicks >= 10, text: `Spieler-Draft ${s.playerPicks}/10` }] };
    case "laeuft":
    case "auswertung": {
      const checklist = [
        { ok: s.matchesTotal > 0 && open === 0, text: `Spiele beendet ${s.matchesFinished}/${s.matchesTotal}` },
        { ok: s.unresolved === 0, text: s.unresolved ? `${plural(s.unresolved, "These", "Thesen")} offen` : "Thesen aufgelöst" },
        { ok: s.playersMissing === 0, text: s.playersMissing ? `Werte fehlen bei ${plural(s.playersMissing, "Spieler", "Spielern")}` : "Spielerwerte da" },
        { ok: s.leagueMissing === 0, text: s.leagueMissing ? `${plural(s.leagueMissing, "ligaweiter Wert", "ligaweite Werte")} fehlen` : "Ligaweite Werte da" },
      ];
      const valuesDone = s.unresolved === 0 && s.playersMissing === 0 && s.leagueMissing === 0;
      if (valuesDone && s.matchesTotal > 0 && open === 0) {
        return { title: "Alles erledigt", detail: "Die Punkte werden mit dem Abschließen gewertet und für beide sichtbar.", action: { kind: "close", force: false, label: "Spieltag abschließen" }, checklist };
      }
      if (valuesDone && open > 0 && s.matchesFinished > 0) {
        return {
          title: "Nur noch Spiele offen",
          detail: `${plural(open, "Spiel", "Spiele")} noch nicht beendet, sie zählen vorerst als ausgefallen. Später über „Wieder öffnen“ nachtragen.`,
          action: { kind: "close", force: true, label: "Trotzdem abschließen" },
          checklist,
        };
      }
      return { title: s.phase === "laeuft" ? "Spiele laufen" : "Auswertung", detail: "Werte eintragen und Thesen auflösen.", action: { kind: "link", label: "Werte eintragen", href: werte }, checklist };
    }
    case "abgeschlossen":
      return {
        title: "Abgeschlossen",
        detail: open > 0 ? `${plural(open, "Spiel zählt", "Spiele zählen")} vorerst als ausgefallen. Zum Nachtragen wieder öffnen.` : "Die Punkte sind gewertet.",
        action: { kind: "reopen", label: "Wieder öffnen" },
        checklist: open > 0 ? [{ ok: false, text: `${plural(open, "Spiel", "Spiele")} noch nicht beendet` }] : [],
      };
  }
}
