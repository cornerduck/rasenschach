import type { ReactNode } from "react";
import { Countdown } from "@/components/Countdown";
import { FullscreenToggle } from "@/components/FullscreenToggle";
import { formatKickoff } from "@/lib/matchday/load";
import type { MatchdayResult } from "@/lib/scoring/assemble";
import { signed } from "@/lib/ui/evaluation";
import { PHASES, phaseIndex, type Phase } from "@/lib/ui/next-step";
import { RetroButton } from "./RetroOverlay";
import { TurnChip } from "./TurnScope";

/**
 * Schmale Kopfzeile der Spieltagsseite (höchstens 56 px): Spieltag, Phase mit Fortschritt,
 * Stand Bent : Björn, wer am Zug ist, Deadline.
 */
export function MatchdayBar({
  number,
  phase,
  r,
  deadline,
  now,
  retro,
  tools,
}: {
  number: number;
  phase: Phase;
  r: MatchdayResult;
  deadline: string | null;
  now: number;
  retro: boolean;
  /** nur für Bent, z. B. „Ligaweit eintragen“ */
  tools?: ReactNode;
}) {
  const started = phase === "laeuft" || phase === "auswertung" || phase === "abgeschlossen";
  const closed = phase === "abgeschlossen";
  const current = phaseIndex(phase);
  return (
    <header className="md-bar">
      <span className="md-bar-title">Spieltag {number}</span>
      <span className="md-phase" aria-label={`Stand: ${PHASES[current].label}, Schritt ${current + 1} von ${PHASES.length}`}>
        <span className="md-phase-dots" aria-hidden="true">
          {PHASES.map((p, i) => (
            <span key={p.key} className={i < current ? "is-done" : i === current ? "is-current" : undefined} title={p.label} />
          ))}
        </span>
        <span className="md-phase-label">{PHASES[current].label}</span>
      </span>
      <span className="md-score" aria-label={started ? `Stand Bent ${r.bent.total}, Björn ${r.bjoern.total}` : "Noch kein Stand"}>
        <span className={`md-score-name name-bent${closed && r.winner === "bent" ? " is-winner" : ""}`}>Bent</span>
        <strong>{started ? `${signed(r.bent.total)} : ${signed(r.bjoern.total)}` : "– : –"}</strong>
        <span className={`md-score-name name-bjoern${closed && r.winner === "bjoern" ? " is-winner" : ""}`}>Björn</span>
        {started && <small>{closed ? "final" : "vorläufig"}</small>}
      </span>
      <TurnChip />
      <span className="md-bar-end">
        {tools}
        {retro && <RetroButton />}
        {deadline && !started && (
          <span className="md-deadline" title={`Erster Anstoß ${formatKickoff(deadline)}`}>
            <Countdown deadline={deadline} now={now} />
          </span>
        )}
        {deadline && started && !closed && <span className="md-deadline faint">Anstoß war {formatKickoff(deadline)}</span>}
        <FullscreenToggle />
      </span>
    </header>
  );
}
