import { describe, expect, it } from "vitest";
import type { ManagerResult, MatchdayResult, PlayerResult, ThesisResult } from "@/lib/scoring/assemble";
import { formatCountdown, nextStep, phaseHref, phaseOfContext, stepHref, type Viewer } from "./next-step";

const m = (theses: ThesisResult[] = [], players: PlayerResult[] = []): ManagerResult => ({ thesisPoints: 0, playerPoints: 0, total: 0, openTheses: 0, theses, players });
const r = (o: Partial<MatchdayResult>): MatchdayResult => ({
  matchdayId: 1, number: 12, status: "vorbereitung", deadline: "2026-12-12T14:30:00Z", bent: m(), bjoern: m(), winner: null,
  missingLeagueStats: [], unassignedScorers: 0, turn: null, turnPicks: 0, played: false,
  progress: { prep: 0, thesisPicks: 0, playerPicks: 0, theses: 0 }, ...o,
});
const th = (outcome: boolean | null, cb: boolean, cj: boolean): ThesisResult => ({
  field: "plus_1", pickNo: 1, thesisId: 1, text: "", outcome, confirmedBent: cb, confirmedBjoern: cj, sharedBent: false, sharedBjoern: false, points: null,
});
const pl = (missing: PlayerResult["missing"] = []): PlayerResult => ({ piece: "koenig", pickNo: 1, playerId: 1, stats: {}, ranks: {}, score: { points: 0, lines: [] }, missing });

const BENT: Viewer = { slot: "bent", isAdmin: true, singleDevice: false };
const BJOERN: Viewer = { slot: "bjoern", isAdmin: false, singleDevice: false };
const label = (x: MatchdayResult, v: Viewer) => nextStep(x, v).action.label;

describe("Nächster Schritt: Vorbereitung", () => {
  it("Thesen fehlen: Bent trägt ein, Björn wartet", () => {
    const x = r({ progress: { prep: 0, thesisPicks: 0, playerPicks: 0, theses: 5, wheels: 0 } });
    expect(nextStep(x, BENT).action).toMatchObject({ label: "Thesen eintragen", path: "thesen", primary: true });
    expect(nextStep(x, BJOERN).action).toMatchObject({ label: "Bent bereitet vor", path: "", primary: false });
    expect(nextStep(x, BENT).countdown).toBe(true);
  });
  it("Thesen da: beide dürfen die Räder drehen, in der Hauptansicht", () => {
    const x = r({ progress: { prep: 2, thesisPicks: 0, playerPicks: 0, theses: 12, wheels: 1 } });
    expect(nextStep(x, BENT).action).toMatchObject({ label: "Räder drehen", path: "", primary: true });
    expect(nextStep(x, BJOERN).action).toMatchObject({ label: "Räder drehen", path: "", primary: true, tone: "bjoern" });
  });
  it("Räder gedreht: beide dürfen die Münze werfen", () => {
    const x = r({ progress: { prep: 3, thesisPicks: 0, playerPicks: 0, theses: 12, wheels: 2 } });
    expect(nextStep(x, BJOERN).action).toMatchObject({ label: "Münze werfen", path: "", primary: true });
    expect(nextStep(x, BENT).action).toMatchObject({ label: "Münze werfen", path: "" });
  });
  it("ohne Profil nur zuschauen", () => {
    const x = r({ progress: { prep: 2, thesisPicks: 0, playerPicks: 0, theses: 12, wheels: 1 } });
    expect(nextStep(x, { slot: null, isAdmin: false, singleDevice: false }).action.primary).toBe(false);
  });
});

describe("Nächster Schritt: Drafts", () => {
  const draft = r({ status: "thesen_draft", turn: "bjoern", turnPicks: 2, progress: { prep: 4, thesisPicks: 1, playerPicks: 0, theses: 12 } });
  it("wer am Zug ist, bekommt den Hauptknopf", () => {
    expect(nextStep(draft, BJOERN).action).toMatchObject({ label: "Du bist am Zug", tone: "bjoern", primary: true });
    expect(nextStep(draft, BJOERN).status).toBe("Thesen-Draft 1/10");
  });
  it("der andere sieht, wer dran ist", () => {
    expect(nextStep(draft, BENT).action).toMatchObject({ label: "Björn ist am Zug", tone: "bjoern", primary: false });
  });
  it("Ein-Gerät-Modus: Admin zieht für Björn", () => {
    const s = nextStep(draft, { ...BENT, singleDevice: true });
    expect(s.action).toMatchObject({ label: "Björn ist am Zug", primary: true });
    expect(s.detail).toContain("du ziehst für Björn");
  });
  it("Spieler-Draft noch nicht gestartet bzw. fertig", () => {
    const waiting = r({ status: "spieler_draft", progress: { prep: 4, thesisPicks: 10, playerPicks: 0 } });
    expect(nextStep(waiting, BENT).action).toMatchObject({ path: "", primary: false });
    expect(nextStep(waiting, BJOERN).action.primary).toBe(false);
    const done = nextStep(r({ status: "spieler_draft", progress: { prep: 4, thesisPicks: 10, playerPicks: 10 } }), BENT);
    expect(done.status).toBe("Drafts fertig");
    expect(done.action.path).toBe("");
  });
});

describe("Nächster Schritt: Auswertung", () => {
  it("Werte oder Thesen offen: Bent trägt ein", () => {
    const x = r({ status: "auswertung", bent: m([th(null, false, false)], [pl(["goals"])]), missingLeagueStats: ["sprints"] });
    const s = nextStep(x, BENT);
    expect(s.action).toMatchObject({ label: "Werte eintragen", path: "werte", primary: true });
    expect(s.detail).toBe("1 These offen · 1 Spieler ohne Werte · Ligaweit 1 Wert fehlt");
    expect(nextStep(x, BJOERN).action).toMatchObject({ label: "Bent trägt Werte ein", primary: false });
  });
  it("Björn muss bestätigen", () => {
    const x = r({ status: "auswertung", bent: m([th(true, true, false)], [pl()]) });
    expect(nextStep(x, BENT).action).toMatchObject({ label: "Björn muss bestätigen", primary: false });
    expect(nextStep(x, BJOERN).action).toMatchObject({ label: "Thesen bestätigen", path: "", primary: true });
    expect(nextStep(x, { ...BENT, singleDevice: true }).action).toMatchObject({ label: "Für Björn bestätigen", primary: true });
  });
  it("alles fertig: Bent schließt ab", () => {
    const x = r({ status: "auswertung", bent: m([th(false, true, true)], [pl()]) });
    expect(label(x, BENT)).toBe("Spieltag abschließen");
    expect(label(x, BJOERN)).toBe("Bent schließt ab");
  });
});

describe("Countdown", () => {
  it("formatiert Tage, Stunden, Minuten", () => {
    expect(formatCountdown(((2 * 24 + 4) * 60 + 5) * 60_000)).toBe("2 T 4 Std");
    expect(formatCountdown((3 * 60 + 12) * 60_000)).toBe("3 Std 12 Min");
    expect(formatCountdown(45 * 60_000 + 10_000)).toBe("45 Min");
    expect(formatCountdown(20_000)).toBe("20 Sek");
    expect(formatCountdown(0)).toBe("abgelaufen");
  });
});

describe("Fortschrittsleiste: Schritt aus dem Seitenkontext", () => {
  const c = { closedAt: null, deadlinePassed: false, allFinished: false, prepComplete: true, draftStarted: true, thesisPickCount: 0 };
  it("Reihenfolge der Schritte", () => {
    expect(phaseOfContext({ ...c, prepComplete: false })).toBe("vorbereitung");
    expect(phaseOfContext({ ...c, draftStarted: false })).toBe("vorbereitung");
    expect(phaseOfContext(c)).toBe("thesen_draft");
    expect(phaseOfContext({ ...c, thesisPickCount: 10 })).toBe("spieler_draft");
    expect(phaseOfContext({ ...c, deadlinePassed: true })).toBe("laeuft");
    expect(phaseOfContext({ ...c, deadlinePassed: true, allFinished: true })).toBe("auswertung");
    expect(phaseOfContext({ ...c, closedAt: "2026-12-01" })).toBe("abgeschlossen");
  });
  it("Leiste im Admin-Bereich: Vorbereitung und Auswertung haben Admin-Seiten", () => {
    expect(phaseHref("vorbereitung", 12)).toBe("/admin/spieltag/12/thesen");
    expect(phaseHref("auswertung", 12)).toBe("/admin/spieltag/12/werte");
    expect(phaseHref("thesen_draft", 12)).toBe("/spieltag/12");
  });
  it("Knöpfe: Spielaktionen in die Hauptansicht, Verwaltung in den Admin-Bereich", () => {
    expect(stepHref(12, "")).toBe("/spieltag/12");
    expect(stepHref(12, "admin")).toBe("/admin/spieltag/12");
    expect(stepHref(12, "werte")).toBe("/admin/spieltag/12/werte");
  });
});
