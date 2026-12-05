import { describe, expect, it } from "vitest";
import { searchPlayers } from "./search";

const players = [
  { id: 1, name: "Fábio Silva", shortName: "Fábio Silva" },
  { id: 2, name: "Fábio Vieira", shortName: "F. Vieira" },
  { id: 3, name: "Jonas Fabian", shortName: "Fabian" },
  { id: 4, name: "Thomas Müller", shortName: "Müller" },
  { id: 5, name: "Kevin Schade", shortName: "Schade" },
];

describe("Spielersuche „Anderer Spieler“", () => {
  it("ignoriert Akzente und Groß-/Kleinschreibung", () => {
    expect(searchPlayers(players, "fab").map((p) => p.id)).toEqual([1, 2, 3]);
    expect(searchPlayers(players, "FÁBIO").map((p) => p.id)).toEqual([1, 2]);
    expect(searchPlayers(players, "muller").map((p) => p.id)).toEqual([4]);
  });
  it("erst ab 2 Buchstaben", () => {
    expect(searchPlayers(players, "f")).toEqual([]);
    expect(searchPlayers(players, " ")).toEqual([]);
  });
  it("mehrere Wörter müssen alle passen", () => {
    expect(searchPlayers(players, "fabio vie").map((p) => p.id)).toEqual([2]);
  });
  it("Treffer am Wortanfang vor Treffern mitten im Wort", () => {
    expect(searchPlayers(players, "ade").map((p) => p.id)).toEqual([5]);
    expect(searchPlayers(players, "sch")[0].id).toBe(5);
  });
  it("begrenzt die Anzahl", () => {
    expect(searchPlayers(players, "a", 2)).toEqual([]);
    expect(searchPlayers(players, "fa", 2)).toHaveLength(2);
  });
});
