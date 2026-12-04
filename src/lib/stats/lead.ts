import type { Manager } from "@/lib/scoring/assemble";

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

/** „Björn führt mit 12“ bzw. „Gleichstand“ */
export function leadText(totals: { bent: number; bjoern: number }): { text: string; leader: Manager | null } {
  const d = totals.bent - totals.bjoern;
  if (d === 0) return { text: "Gleichstand", leader: null };
  const leader: Manager = d > 0 ? "bent" : "bjoern";
  return { text: `${NAME[leader]} führt mit ${Math.abs(d)}`, leader };
}

/** Gesamtstand nach jedem abgeschlossenen Spieltag, beginnend bei 0 */
export function cumulative(perMatchday: { number: number; bent: number; bjoern: number; provisional: boolean }[]) {
  const out: { label: string; number: number | null; bent: number; bjoern: number }[] = [{ label: "Start", number: null, bent: 0, bjoern: 0 }];
  for (const m of perMatchday.filter((x) => !x.provisional).sort((a, b) => a.number - b.number)) {
    const last = out[out.length - 1];
    out.push({ label: `ST ${String(m.number).padStart(2, "0")}`, number: m.number, bent: last.bent + m.bent, bjoern: last.bjoern + m.bjoern });
  }
  return out;
}
