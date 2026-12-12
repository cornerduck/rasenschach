import { describe, expect, it } from "vitest";
import { pickCurrent, pickDefault, type CurrentRow } from "./current";

const row = (number: number, o: Partial<CurrentRow> = {}): CurrentRow => ({ number, closed: false, played: false, kickoffs: [number * 1000], allFinished: false, ...o });

describe("pickCurrent", () => {
  it("nimmt den laufenden, gespielten Spieltag", () => {
    expect(pickCurrent([row(1, { closed: true, played: true }), row(2, { played: true }), row(3)], 2500)).toBe(2);
  });
  it("überspringt ungespielte alte Spieltage und nimmt den nächsten offenen", () => {
    expect(pickCurrent([row(1), row(2), row(3)], 2500)).toBe(3);
  });
  it("ohne offenen Spieltag den zuletzt gewerteten", () => {
    expect(pickCurrent([row(1, { closed: true, played: true }), row(2, { closed: true, played: true })], 9999)).toBe(2);
  });
  it("Spieltag ohne Spiele gilt als offen", () => {
    expect(pickCurrent([row(1, { kickoffs: [] })], 5000)).toBe(1);
  });
  it("nichts da", () => {
    expect(pickCurrent([], 0)).toBeNull();
  });
});

describe("pickDefault", () => {
  it("bleibt beim abgeschlossenen Spieltag, solange der nächste keine Thesen hat", () => {
    expect(pickDefault([row(12, { closed: true, played: true, hasTheses: true }), row(13), row(14)], 99999)).toBe(12);
  });
  it("springt weiter, sobald der nächste Thesen hat", () => {
    expect(pickDefault([row(12, { closed: true, played: true, hasTheses: true }), row(13, { hasTheses: true }), row(14)], 0)).toBe(13);
  });
  it("laufender Spieltag mit Thesen bleibt, auch wenn er noch nicht abgeschlossen ist", () => {
    expect(pickDefault([row(13, { played: true, hasTheses: true }), row(14)], 99999)).toBe(13);
  });
  it("ohne Thesen wie bisher", () => {
    expect(pickDefault([row(1), row(2), row(3)], 2500)).toBe(3);
  });
});
