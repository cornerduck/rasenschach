import type { Manager, MatchdayResult, MatchdayStatus } from "@/lib/scoring/assemble";

/** Schritte der Fortschrittsleiste eines Spieltags */
export type Phase = "vorbereitung" | "thesen_draft" | "spieler_draft" | "laeuft" | "auswertung" | "abgeschlossen";

export const PHASES: { key: Phase; label: string }[] = [
  { key: "vorbereitung", label: "Vorbereitung" },
  { key: "thesen_draft", label: "Thesen-Draft" },
  { key: "spieler_draft", label: "Spieler-Draft" },
  { key: "laeuft", label: "Spiele laufen" },
  { key: "auswertung", label: "Auswertung" },
  { key: "abgeschlossen", label: "Abgeschlossen" },
];

export const phaseIndex = (p: Phase) => PHASES.findIndex((x) => x.key === p);

/** Der Status eines Spieltags ist direkt sein Schritt in der Leiste. */
export const phaseOf = (status: MatchdayStatus): Phase => status;

export interface Viewer {
  slot: Manager | null;
  isAdmin: boolean;
  /** Ein-Gerät-Modus an diesem Spieltag */
  singleDevice: boolean;
}

export interface NextStep {
  phase: Phase;
  /** kurzer Status, z. B. „Thesen-Draft 3/10“ */
  status: string;
  /** Erklärung unter dem Status */
  detail: string;
  action: {
    label: string;
    /** Ziel: "" = Hauptansicht des Spieltags; "admin" = Admin-Seite des Spieltags; "thesen" | "vorbereitung" | "werte" = Admin-Unterseite */
    path: string;
    /** Farbe des Knopfs: eigene Farbe, die des anderen oder neutral */
    tone: Manager | "neutral";
    /** Hauptknopf (ich bin gefragt) oder nur zum Ansehen */
    primary: boolean;
  };
  /** Countdown bis zur Deadline anzeigen */
  countdown: boolean;
}

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };
const other = (m: Manager): Manager => (m === "bent" ? "bjoern" : "bent");

/** Offene Arbeit in der Auswertung */
export function evaluationTodo(r: MatchdayResult) {
  const theses = [...r.bent.theses, ...r.bjoern.theses];
  const players = [...r.bent.players, ...r.bjoern.players];
  return {
    unresolved: theses.filter((t) => t.outcome === null).length,
    unconfirmed: {
      bent: theses.filter((t) => t.outcome !== null && !t.confirmedBent).length,
      bjoern: theses.filter((t) => t.outcome !== null && !t.confirmedBjoern).length,
    },
    playersMissing: players.filter((p) => (p.missing?.length ?? 0) > 0).length,
    leagueMissing: r.missingLeagueStats.length,
  };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Status und genau ein Knopf für den nächsten Schritt, abhängig vom Stand des Spieltags
 * und davon, wer schaut. Rechte prüft weiterhin der Server; das hier ist nur die Anzeige.
 */
export function nextStep(r: MatchdayResult, v: Viewer): NextStep {
  const me = v.slot;
  const phase = phaseOf(r.status);
  const watch = (label: string, path: string): NextStep["action"] => ({ label, path, tone: "neutral", primary: false });
  const doIt = (label: string, path: string): NextStep["action"] => ({ label, path, tone: me ?? "neutral", primary: true });
  const base = { phase, countdown: false };

  // Drafts: wer ist am Zug?
  const draftTurn = (kind: "Thesen" | "Spieler", path: string, picks: number): NextStep => {
    const turn = r.turn!;
    const status = `${kind}-Draft ${picks}/10`;
    const row = r.turnPicks === 2 ? " (2 Züge)" : "";
    if (turn === me) return { ...base, countdown: true, status, detail: `Du setzt jetzt${row}.`, action: { ...doIt("Du bist am Zug", path), tone: turn } };
    if (v.isAdmin && v.singleDevice) {
      return { ...base, countdown: true, status, detail: `Ein-Gerät-Modus: du ziehst für ${NAME[turn]}${row}.`, action: { label: `${NAME[turn]} ist am Zug`, path, tone: turn, primary: true } };
    }
    return { ...base, countdown: true, status, detail: `${NAME[turn]} setzt gerade${row}.`, action: { label: `${NAME[turn]} ist am Zug`, path, tone: turn, primary: false } };
  };

  switch (r.status) {
    case "vorbereitung": {
      const theses = r.progress.theses ?? (r.progress.prep > 0 ? 12 : 0);
      const wait = (detail: string): NextStep => ({ ...base, countdown: true, status: "Vorbereitung", detail, action: watch("Bent bereitet vor", "") });
      if (theses < 12) {
        const detail = `${theses} von 12 Thesen eingetragen.`;
        return v.isAdmin ? { ...base, countdown: true, status: "Vorbereitung", detail, action: doIt("Thesen eintragen", "thesen") } : wait(`${detail} Bent bereitet den Spieltag vor.`);
      }
      if (r.progress.prep < 4) {
        return v.isAdmin
          ? { ...base, countdown: true, status: "Vorbereitung", detail: "Münzwurf und Räder fehlen noch.", action: doIt("Münzwurf und Räder", "vorbereitung") }
          : wait("Thesen sind da. Bent dreht die Räder und wirft die Münze.");
      }
      return v.isAdmin
        ? { ...base, countdown: true, status: "Vorbereitet", detail: "Alles bereit für den Thesen-Draft.", action: doIt("Thesen-Draft starten", "admin") }
        : { ...base, countdown: true, status: "Vorbereitet", detail: "Alles bereit. Bent startet den Thesen-Draft.", action: watch("Gleich geht es los", "") };
    }
    case "thesen_draft":
      return draftTurn("Thesen", "", r.progress.thesisPicks);
    case "spieler_draft":
      if (r.turn) return draftTurn("Spieler", "", r.progress.playerPicks);
      if (r.progress.playerPicks === 0) {
        return v.isAdmin
          ? { ...base, countdown: true, status: "Thesen-Draft fertig", detail: "Der Spieler-Draft kann starten.", action: doIt("Spieler-Draft starten", "admin") }
          : { ...base, countdown: true, status: "Thesen-Draft fertig", detail: "Bent startet gleich den Spieler-Draft.", action: watch("Zum Spieltag", "") };
      }
      return { ...base, countdown: true, status: "Drafts fertig", detail: "Alle Figuren stehen. Warten auf den Anstoß.", action: watch("Aufstellung ansehen", "") };
    case "laeuft":
      return { ...base, status: "Spiele laufen", detail: "Punkte erscheinen live, sobald Werte da sind.", action: watch("Zum Spieltag", "") };
    case "auswertung": {
      const t = evaluationTodo(r);
      const work = [
        t.unresolved && plural(t.unresolved, "These offen", "Thesen offen"),
        t.playersMissing && plural(t.playersMissing, "Spieler ohne Werte", "Spieler ohne Werte"),
        t.leagueMissing && `Ligaweit ${plural(t.leagueMissing, "Wert fehlt", "Werte fehlen")}`,
      ].filter(Boolean) as string[];
      const adminSlot: Manager = "bent";
      const partner = other(adminSlot);
      if (v.isAdmin) {
        if (work.length || t.unconfirmed[adminSlot]) {
          return { ...base, status: "Auswertung", detail: work.join(" · ") || "Deine Bestätigungen fehlen.", action: doIt("Werte eintragen", "werte") };
        }
        if (t.unconfirmed[partner]) {
          const detail = `${NAME[partner]} muss noch ${plural(t.unconfirmed[partner], "These", "Thesen")} bestätigen.`;
          return v.singleDevice
            ? { ...base, status: "Auswertung", detail, action: { label: `Für ${NAME[partner]} bestätigen`, path: "", tone: partner, primary: true } }
            : { ...base, status: "Auswertung", detail, action: { label: `${NAME[partner]} muss bestätigen`, path: "", tone: partner, primary: false } };
        }
        return { ...base, status: "Auswertung fertig", detail: "Alles erfasst und bestätigt.", action: doIt("Spieltag abschließen", "admin") };
      }
      if (me && t.unconfirmed[me]) {
        return { ...base, status: "Auswertung", detail: `${plural(t.unconfirmed[me], "These wartet", "Thesen warten")} auf deine Bestätigung.`, action: doIt("Thesen bestätigen", "") };
      }
      if (work.length) return { ...base, status: "Auswertung", detail: `${work.join(" · ")}. Bent trägt ein.`, action: watch("Bent trägt Werte ein", "") };
      if (me && t.unconfirmed[other(me)]) return { ...base, status: "Auswertung", detail: `${NAME[other(me)]} muss noch bestätigen.`, action: watch(`${NAME[other(me)]} muss bestätigen`, "") };
      return { ...base, status: "Auswertung fertig", detail: "Bent muss den Spieltag noch freigeben.", action: watch("Bent schließt ab", "") };
    }
    case "abgeschlossen":
      return { ...base, status: "Abgeschlossen", detail: "Der Spieltag ist gewertet.", action: watch("Ergebnis ansehen", "") };
  }
}

/** Countdown-Text, z. B. „2 T 4 Std“, „3 Std 12 Min“, „45 Min“ */
export function formatCountdown(ms: number): string {
  if (ms <= 0) return "abgelaufen";
  const min = Math.floor(ms / 60_000);
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d > 0) return `${d} T ${h} Std`;
  if (h > 0) return `${h} Std ${m} Min`;
  if (m > 0) return `${m} Min`;
  return `${Math.max(1, Math.floor(ms / 1000))} Sek`;
}

/** Schritt eines Spieltags aus dem Seitenkontext (gleiche Regeln wie matchdayStatus) */
export function phaseOfContext(c: {
  closedAt: string | null;
  deadlinePassed: boolean;
  allFinished: boolean;
  prepComplete: boolean;
  draftStarted: boolean;
  thesisPickCount: number;
}): Phase {
  if (c.closedAt) return "abgeschlossen";
  if (c.deadlinePassed) return c.allFinished ? "auswertung" : "laeuft";
  if (!c.prepComplete || !c.draftStarted) return "vorbereitung";
  if (c.thesisPickCount < 10) return "thesen_draft";
  return "spieler_draft";
}

/** Wohin führt ein Schritt der Leiste im Admin-Bereich? Vorbereitung und Auswertung haben eigene Admin-Seiten, alles andere läuft in der Hauptansicht. */
export function phaseHref(p: Phase, number: number): string {
  if (p === "vorbereitung") return `/admin/spieltag/${number}/vorbereitung`;
  if (p === "auswertung") return `/admin/spieltag/${number}/werte`;
  return `/spieltag/${number}`;
}

/** Adresse zum Knopf des nächsten Schritts */
export function stepHref(number: number, path: string): string {
  if (path === "admin") return `/admin/spieltag/${number}`;
  if (path === "thesen" || path === "vorbereitung" || path === "werte") return `/admin/spieltag/${number}/${path}`;
  return `/spieltag/${number}`;
}
