"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ThesisPawn } from "@/components/board/ThesisPawn";
import { thesisPoints } from "@/lib/scoring/theses";
import type { QuestionValue, ThesisField } from "@/lib/scoring/types";
import { signed } from "@/lib/ui/evaluation";
import { setThesisOutcome } from "@/app/spieltag/[nummer]/actions";

/**
 * Nur für Bent: gesetzte These mit ✓ (eingetroffen), ✗ (nicht eingetroffen) und ↺ (zurück auf
 * offen). Die Punkte erscheinen sofort (beim ?-Feld mit dem gelosten Wert), der Server
 * bestätigt im Hintergrund.
 */
export function ResolvablePawn({
  owner,
  thesisId,
  fieldKey,
  field,
  text,
  tag,
  outcome,
  questionValue,
}: {
  owner: "bent" | "bjoern";
  thesisId: number;
  fieldKey: ThesisField;
  field: string;
  text: string;
  tag: string;
  outcome: boolean | null;
  questionValue: QuestionValue | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useState<{
    value: boolean | null;
    base: boolean | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Sobald der Server den neuen Stand liefert, gilt wieder der Server
  const current =
    optimistic && optimistic.base === outcome ? optimistic.value : outcome;

  const set = (value: boolean | null) => {
    if (value === current) return;
    setError(null);
    setOptimistic({ value, base: outcome });
    startTransition(async () => {
      const res = await setThesisOutcome(thesisId, value);
      if (!res.ok) {
        setOptimistic(null);
        setError(res.error);
        return;
      }
      router.refresh();
    });
  };

  const pts =
    current === null || (fieldKey === "frage" && !questionValue)
      ? null
      : thesisPoints(fieldKey, { outcome: current }, questionValue);
  return (
    <div className={`pawn-resolve${pending ? " is-pending" : ""}`}>
      <ThesisPawn
        owner={owner}
        field={field}
        text={text}
        tag={tag}
        points={pts !== null ? signed(pts) : undefined}
        tone={current === null ? "open" : current ? "hit" : "miss"}
        note={error ?? undefined}
      />
      <span className="pr-btns" role="group" aria-label="These auflösen">
        <button
          type="button"
          className={`pr-btn pr-hit${current === true ? " is-on" : ""}`}
          aria-pressed={current === true}
          title="eingetroffen"
          onClick={() => set(true)}
        >
          ✓
        </button>
        <button
          type="button"
          className={`pr-btn pr-miss${current === false ? " is-on" : ""}`}
          aria-pressed={current === false}
          title="nicht eingetroffen"
          onClick={() => set(false)}
        >
          ✗
        </button>
        {current !== null && (
          <button
            type="button"
            className="pr-btn pr-reset"
            title="zurück auf offen"
            aria-label="zurück auf offen"
            onClick={() => set(null)}
          >
            ↺
          </button>
        )}
      </span>
    </div>
  );
}
