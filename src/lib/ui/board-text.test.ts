import { describe, expect, it } from "vitest";
import { breakdownLines, cardName, nameSizeClass, plain, shortKickoff } from "./board-text";

describe("breakdownLines", () => {
  it("nur Zeilen mit Punkten, mit Vorzeichen", () => {
    expect(
      breakdownLines({
        points: 4,
        lines: [
          { label: "2 Tore", points: 2 },
          { label: "Doppelpack", points: 1 },
          { label: "Dreierpack", points: 0 },
          { label: "Team der Woche", points: 2 },
          { label: "Gelb-Rot", points: -1 },
        ],
      }),
    ).toEqual([
      { label: "2 Tore", points: "+2" },
      { label: "Doppelpack", points: "+1" },
      { label: "Team der Woche", points: "+2" },
      { label: "Gelb-Rot", points: "−1" },
    ]);
  });
  it("erklärende 0-Zeilen bleiben, ohne ±", () => {
    expect(breakdownLines({ points: 0, lines: [{ label: "Nicht eingesetzt", points: 0 }] })).toEqual([{ label: "Nicht eingesetzt", points: "0", muted: true }]);
    expect(breakdownLines({ points: 0, lines: [{ label: "2 Gegentore", points: 0 }] })).toEqual([{ label: "2 Gegentore", points: "0", muted: true }]);
  });
});

describe("plain", () => {
  it("ohne Plus und ohne ±", () => {
    expect([plain(10), plain(0), plain(-2)]).toEqual(["10", "0", "−2"]);
  });
});

describe("cardName", () => {
  it("lange Namen ohne Vornamen, kurze bleiben", () => {
    expect(cardName("Daniel Heuer Fernandes")).toBe("Heuer Fernandes");
    expect(cardName("Kim Min-jae")).toBe("Kim Min-jae");
    expect(cardName("Ebnoutalib")).toBe("Ebnoutalib");
  });
});

describe("nameSizeClass", () => {
  it("kurze Namen normal, lange kleiner", () => {
    expect(nameSizeClass("Kane")).toBe("");
    expect(nameSizeClass("Mittelstädt")).toBe("");
    expect(nameSizeClass("Heuer Fernandes")).toBe(" is-long");
    expect(nameSizeClass("Schlotterbeck Jr.")).toBe(" is-xlong");
  });
});

describe("shortKickoff", () => {
  it("Wochentag und Uhrzeit in Berliner Zeit", () => {
    expect(shortKickoff("2026-12-12T14:30:00Z")).toBe("Sa 15:30");
    expect(shortKickoff("2026-12-11T19:30:00Z")).toBe("Fr 20:30");
  });
});
