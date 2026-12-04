import { describe, expect, it } from "vitest";
import { cumulative, leadText } from "./lead";

describe("Abstand im Gesamtstand", () => {
  it("Führung mit Abstand", () => {
    expect(leadText({ bent: 5, bjoern: 17 })).toEqual({ text: "Björn führt mit 12", leader: "bjoern" });
    expect(leadText({ bent: 9, bjoern: 8 })).toEqual({ text: "Bent führt mit 1", leader: "bent" });
  });
  it("Gleichstand", () => {
    expect(leadText({ bent: 4, bjoern: 4 })).toEqual({ text: "Gleichstand", leader: null });
  });
});

describe("Verlauf des Gesamtstands", () => {
  it("summiert nur abgeschlossene Spieltage auf, sortiert, ab 0", () => {
    const c = cumulative([
      { number: 11, bent: 7, bjoern: 5, provisional: false },
      { number: 10, bent: -2, bjoern: 10, provisional: false },
      { number: 12, bent: 3, bjoern: 1, provisional: true },
    ]);
    expect(c.map((p) => [p.label, p.bent, p.bjoern])).toEqual([
      ["Start", 0, 0],
      ["ST 10", -2, 10],
      ["ST 11", 5, 15],
    ]);
  });
});
