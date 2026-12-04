import { describe, expect, it } from "vitest";
import { pickCurrent, type CurrentRow } from "./current";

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
