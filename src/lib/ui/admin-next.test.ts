import { describe, expect, it } from "vitest";
import { adminCurrent, adminNavItems, adminNext, type AdminState } from "./admin-next";

const row = (number: number, o: Partial<{ closed: boolean; played: boolean; hasTheses: boolean }> = {}) => ({ number, closed: false, played: false, hasTheses: false, ...o });

describe("adminNavItems", () => {
  const rows = [
    row(1, { closed: true }),
    row(2, { closed: true }),
    row(3, { closed: true, played: true, hasTheses: true }),
    row(4, { played: true, hasTheses: true }),
    row(5),
    row(6),
  ];
  const items = adminNavItems(rows);
  it("vor unserem Start", () => {
    expect(items.filter((i) => i.preStart).map((i) => i.number)).toEqual([1, 2]);
  });
  it("gesperrt, solange der vorherige offen ist", () => {
    expect(items.filter((i) => i.locked).map((i) => i.number)).toEqual([5, 6]);
  });
  it("mit eigenen Thesen nicht gesperrt, auch wenn der vorherige wieder offen ist", () => {
    expect(adminNavItems([row(4, { played: true }), row(5, { hasTheses: true })])[1].locked).toBe(false);
  });
  it("landet auf dem ersten offenen, sonst dem letzten", () => {
    expect(adminCurrent(rows)).toBe(4);
    expect(adminCurrent([row(1, { closed: true }), row(2, { closed: true })])).toBe(2);
  });
});

const base: AdminState = {
  number: 14, phase: "vorbereitung", lockedBy: null, theses: 0, questionValue: null, knight: null, starter: null,
  thesisPicks: 0, playerPicks: 0, matchesTotal: 9, matchesFinished: 0, unresolved: 0, playersMissing: 0, leagueMissing: 0, deadline: null,
};

describe("adminNext", () => {
  it("gesperrt ohne Knopf", () => {
    expect(adminNext({ ...base, lockedBy: 13 })).toMatchObject({ title: "Noch gesperrt", action: null });
  });
  it("Vorbereitung: erst Thesen, dann Show", () => {
    expect(adminNext(base).action).toEqual({ kind: "link", label: "Thesen eintragen", href: "/admin/spieltag/14/thesen" });
    expect(adminNext({ ...base, theses: 12 }).action).toMatchObject({ label: "Zur Show", href: "/spieltag/14" });
  });
  it("Drafts: Zur Show", () => {
    expect(adminNext({ ...base, phase: "thesen_draft" }).action).toMatchObject({ label: "Zur Show" });
    expect(adminNext({ ...base, phase: "spieler_draft" }).action).toMatchObject({ label: "Zur Show" });
  });
  it("Spiele laufen: Werte eintragen", () => {
    expect(adminNext({ ...base, phase: "laeuft", matchesFinished: 4, unresolved: 3 }).action).toMatchObject({ label: "Werte eintragen" });
  });
  it("alles erledigt: abschließen", () => {
    expect(adminNext({ ...base, phase: "auswertung", matchesFinished: 9 }).action).toEqual({ kind: "close", force: false, label: "Spieltag abschließen" });
  });
  it("nur Nachholspiele offen: trotzdem abschließen mit Hinweis", () => {
    const n = adminNext({ ...base, phase: "laeuft", matchesFinished: 8 });
    expect(n.action).toEqual({ kind: "close", force: true, label: "Trotzdem abschließen" });
    expect(n.detail).toContain("1 Spiel noch nicht beendet, sie zählen vorerst als ausgefallen");
  });
  it("Werte fehlen noch: kein Abschließen", () => {
    expect(adminNext({ ...base, phase: "auswertung", matchesFinished: 9, leagueMissing: 1 }).action).toMatchObject({ label: "Werte eintragen" });
  });
  it("abgeschlossen: wieder öffnen", () => {
    expect(adminNext({ ...base, phase: "abgeschlossen", matchesFinished: 9 }).action).toEqual({ kind: "reopen", label: "Wieder öffnen" });
  });
});
