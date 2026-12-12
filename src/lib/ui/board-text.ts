import type { Score } from "@/lib/scoring/types";
import { signed } from "./evaluation";

/** Punkteaufschlüsselung eines Spielers für das Fenster nach dem Abschließen */
export function breakdownLines(score: Score): { label: string; points: string; muted?: boolean }[] {
  return score.lines
    .filter((l) => l.points !== 0 || l.label === "Nicht eingesetzt" || l.label.endsWith("Gegentore"))
    .map((l) => (l.points === 0 ? { label: l.label, points: "0", muted: true } : { label: l.label, points: signed(l.points) }));
}

/** Gesamtpunkte ohne Plus: „10“, „0“, „−2“ */
export const plain = (n: number) => (n < 0 ? `−${-n}` : String(n));

/** Name auf der Karte: bei langen Namen ohne Vornamen („Daniel Heuer Fernandes“ → „Heuer Fernandes“) */
export function cardName(name: string): string {
  const n = name.trim();
  const words = n.split(/\s+/);
  return n.length > 14 && words.length > 1 ? words.slice(1).join(" ") : n;
}

/** Klasse für lange Namen auf den Karten: kleiner statt abgeschnitten */
export function nameSizeClass(name: string): string {
  const n = name.trim().length;
  return n > 15 ? " is-xlong" : n > 11 ? " is-long" : "";
}

/** Anstoß kurz für die Partienliste: „Sa 15:30“ */
export function shortKickoff(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", weekday: "short" }).replace(".", "");
  const time = d.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
  return `${day} ${time}`;
}
