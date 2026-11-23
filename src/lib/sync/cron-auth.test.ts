import { describe, expect, it } from "vitest";
import { cronAuthorized } from "./cron-auth";

const SECRET = "a".repeat(32);

describe("Cron-Absicherung", () => {
  it("richtiges Geheimnis mit Bearer", () => {
    expect(cronAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });
  it("falsches oder fehlendes Geheimnis", () => {
    expect(cronAuthorized(`Bearer ${"b".repeat(32)}`, SECRET)).toBe(false);
    expect(cronAuthorized(SECRET, SECRET)).toBe(false);
    expect(cronAuthorized(null, SECRET)).toBe(false);
    expect(cronAuthorized("Bearer ", SECRET)).toBe(false);
  });
  it("ohne gesetztes CRON_SECRET wird alles abgelehnt", () => {
    expect(cronAuthorized("Bearer undefined", undefined)).toBe(false);
    expect(cronAuthorized("Bearer ", "")).toBe(false);
  });
  it("zu kurzes Geheimnis gilt als nicht gesetzt", () => {
    expect(cronAuthorized("Bearer kurz", "kurz")).toBe(false);
  });
});
