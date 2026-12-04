import Link from "next/link";
import type { MatchdayResult } from "@/lib/scoring/assemble";
import { formatKickoff } from "@/lib/matchday/load";
import { PHASES, phaseIndex, nextStep, type Viewer } from "@/lib/ui/next-step";
import { Countdown } from "./Countdown";

/** Große Karte ganz oben auf der Saisonübersicht: Stand des aktuellen Spieltags und ein Knopf für den nächsten Schritt */
export function CurrentMatchdayCard({ result, viewer, now }: { result: MatchdayResult; viewer: Viewer; now: number }) {
  const step = nextStep(result, viewer);
  const idx = phaseIndex(step.phase);
  const a = step.action;
  const btn = a.primary ? (a.tone === "bjoern" ? "btn btn-bjoern" : a.tone === "bent" ? "btn btn-bent" : "btn btn-primary") : "btn btn-secondary";
  const href = `/spieltag/${result.number}${a.path ? `/${a.path}` : ""}`;
  return (
    <section className={`current-card${a.primary && a.tone !== "neutral" ? ` tone-${a.tone}` : ""}`} aria-label={`Aktueller Spieltag ${result.number}`}>
      <div className="current-main">
        <span className="label-small">
          SPIELTAG {String(result.number).padStart(2, "0")}
          {result.deadline && ` · Anstoß ${formatKickoff(result.deadline)}`}
        </span>
        <h2 className="current-status">{step.status}</h2>
        <p className="current-detail">{step.detail}</p>
        <ol className="current-phases" aria-label="Fortschritt">
          {PHASES.map((p, i) => (
            <li key={p.key} className={i < idx ? "is-done" : i === idx ? "is-current" : undefined} aria-current={i === idx ? "step" : undefined}>
              <span className="sr-only">{p.label}{i < idx ? " (erledigt)" : i === idx ? " (aktuell)" : ""}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="current-side">
        {step.countdown && result.deadline && <Countdown deadline={result.deadline} now={now} />}
        <Link className={`${btn} current-btn`} href={href}>
          {a.label}
        </Link>
      </div>
    </section>
  );
}
