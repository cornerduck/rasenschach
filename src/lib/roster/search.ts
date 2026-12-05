import { normalizeName } from "./names";

export interface SearchablePlayer {
  id: number;
  name: string;
  shortName: string;
}

/**
 * Spielersuche für „Anderer Spieler“: ab 2 Buchstaben, ohne Akzente und Groß-/Kleinschreibung
 * („fab“ findet Fábio Silva). Jedes Suchwort muss vorkommen; Treffer am Wortanfang zuerst.
 */
export function searchPlayers<T extends SearchablePlayer>(players: T[], query: string, limit = 8): T[] {
  const words = normalizeName(query).split(/\s+/).filter(Boolean);
  if (words.join("").length < 2) return [];
  const scored: { p: T; score: number }[] = [];
  for (const p of players) {
    const hay = `${normalizeName(p.name)} ${normalizeName(p.shortName)}`;
    if (!words.every((w) => hay.includes(w))) continue;
    const tokens = hay.split(/\s+/);
    // 0 = Name beginnt so, 1 = ein Wort beginnt so, 2 = irgendwo enthalten
    const score = hay.startsWith(words[0]) ? 0 : words.every((w) => tokens.some((t) => t.startsWith(w))) ? 1 : 2;
    scored.push({ p, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.p.name.localeCompare(b.p.name, "de"))
    .slice(0, limit)
    .map((x) => x.p);
}
