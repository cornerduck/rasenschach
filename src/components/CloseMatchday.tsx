"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { closeMatchday, reopenMatchday } from "@/app/spieltag/[nummer]/actions";

/**
 * Admin: Spieltag abschließen bzw. wieder öffnen. force = „Trotzdem abschließen“, obwohl noch
 * Spiele fehlen (die zählen dann vorerst als ausgefallen).
 */
export function CloseMatchday({
  matchdayId,
  closed,
  canClose,
  force = false,
  openMatches = 0,
  big = false,
}: {
  matchdayId: number;
  closed: boolean;
  canClose: boolean;
  force?: boolean;
  openMatches?: number;
  big?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const question = force
    ? `Trotzdem abschließen? ${openMatches === 1 ? "1 Spiel ist" : `${openMatches} Spiele sind`} noch nicht beendet und ${openMatches === 1 ? "zählt" : "zählen"} vorerst als ausgefallen. Du kannst den Spieltag später wieder öffnen und nachtragen.`
    : "Spieltag abschließen? Die Punkte werden dann gewertet und für beide sichtbar. Du kannst ihn später wieder öffnen.";
  const run = () =>
    startTransition(async () => {
      setError(null);
      if (!closed && !window.confirm(question)) return;
      const res = closed ? await reopenMatchday(matchdayId) : await closeMatchday(matchdayId, force);
      if (res.ok) router.refresh();
      else setError(res.error);
    });
  return (
    <>
      <button
        type="button"
        className={`btn ${closed ? "btn-secondary" : "btn-primary"}${big ? " current-btn" : ""}`}
        disabled={pending || (!closed && !canClose)}
        title={!closed && !canClose ? "Erst wenn alle Thesen aufgelöst und alle Spiele beendet sind" : undefined}
        onClick={run}
      >
        {pending ? "…" : closed ? "Wieder öffnen" : force ? "Trotzdem abschließen" : "Spieltag abschließen"}
      </button>
      {error && (
        <p className="error-box" role="alert" style={{ flexBasis: "100%", margin: 0 }}>
          {error}
        </p>
      )}
    </>
  );
}
