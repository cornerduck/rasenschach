import { describe, expect, it } from "vitest";
import { formatThreshold, pieceRules } from "./piece-rules";

describe("Punkteregeln an den Figuren", () => {
  it("Springer zeigt die geloste Kategorie mit Schwellen", () => {
    expect(pieceRules("springer", "gefahrensucher").lines[1]).toBe("+1 ab 0,30 xG, +2 ab 0,90 xG");
    expect(pieceRules("springer", "schallmauer").lines[1]).toBe("+1 ab 33,5 km/h, +2 ab 35 km/h");
    expect(pieceRules("springer", "bollwerk").lines[1]).toBe("+1 ab 70 %, +2 ab 85 %");
    expect(pieceRules("springer", "zweikaempfer").title).toBe("Springer · Zweikämpfer");
  });
  it("Springer ohne Los", () => {
    expect(pieceRules("springer", null).lines[0]).toContain("gelost");
  });
  it("Turm nennt die 2-Gegentore-Regel", () => {
    expect(pieceRules("turm", null).lines.some((l) => l.startsWith("Ab 2 Gegentoren"))).toBe(true);
  });
  it("Schwellen deutsch formatiert", () => {
    expect(formatThreshold(10, "")).toBe("10");
    expect(formatThreshold(0.3, "xG")).toBe("0,30 xG");
  });
});
