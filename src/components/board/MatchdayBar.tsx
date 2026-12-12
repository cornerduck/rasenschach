import Link from "next/link";
import type { ReactNode } from "react";
import { Countdown } from "@/components/Countdown";
import { FullscreenKeys } from "@/components/FullscreenToggle";
import type { NeighborLink } from "@/lib/matchday/load";
import { RetroButton } from "./RetroOverlay";
import { TurnChip } from "./TurnScope";

/**
 * Schmale Kopfzeile der Spieltagsseite: Navigation ‹ ST 12 | Spieltag 13 | ST 14 ›, wer am
 * Zug ist und bis zum ersten Anstoß die Deadline.
 */
export function MatchdayBar({
  number,
  prev,
  next,
  deadline,
  now,
  started,
  retro,
  tools,
}: {
  number: number;
  prev: NeighborLink | null;
  next: NeighborLink | null;
  deadline: string | null;
  now: number;
  started: boolean;
  retro: boolean;
  tools?: ReactNode;
}) {
  const side = (l: NeighborLink | null, dir: "prev" | "next") => {
    if (!l) return <span className={`md-nav-link is-${dir} is-none`} aria-hidden="true" />;
    const text = dir === "prev" ? `‹ ST ${l.number}` : `ST ${l.number} ›`;
    return l.enabled ? (
      <Link className={`md-nav-link is-${dir}`} href={`/spieltag/${l.number}`} aria-label={`Spieltag ${l.number}`}>
        {text}
      </Link>
    ) : (
      <span className={`md-nav-link is-${dir} is-disabled`} aria-disabled="true" title="Noch keine Thesen">
        {text}
      </span>
    );
  };
  return (
    <header className="md-bar">
      <nav className="md-nav" aria-label="Spieltage">
        {side(prev, "prev")}
        <span className="md-nav-sep" aria-hidden="true" />
        <span className="md-bar-title" aria-current="page">
          Spieltag {number}
        </span>
        <span className="md-nav-sep" aria-hidden="true" />
        {side(next, "next")}
      </nav>
      <TurnChip />
      <span className="md-bar-end">
        {tools}
        {retro && <RetroButton />}
        {deadline && !started && (
          <span className="md-deadline">
            <Countdown deadline={deadline} now={now} />
          </span>
        )}
        <FullscreenKeys />
      </span>
    </header>
  );
}
