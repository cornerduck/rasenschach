import { snakeTurn } from "@/lib/scoring/assemble";

type Manager = "bent" | "bjoern";
const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

/** Snake-Reihenfolge der 10 Züge als kleine Kästchen; die aktuellen Züge hervorgehoben */
export function DraftOrder({ first, done, turn, inARow, note }: { first: Manager; done: number; turn: Manager | null; inARow: number; note?: string }) {
  return (
    <span className="draft-order-mini" aria-label="Reihenfolge">
      {Array.from({ length: 10 }, (_, i) => {
        const who = snakeTurn(first, i + 1);
        const isDone = i < done;
        const isNow = !!turn && i >= done && i < done + inARow;
        return (
          <span key={i} className={`om om-${who}${isDone ? " is-done" : ""}${isNow ? " is-now" : ""}`} title={`Zug ${i + 1}: ${NAME[who]}`}>
            {who === "bent" ? "B" : "J"}
          </span>
        );
      })}
      {note ? <span className="om-note">{note}</span> : turn && <span className="om-note">{inARow === 2 ? "2 Züge" : "1 Zug"}</span>}
    </span>
  );
}
