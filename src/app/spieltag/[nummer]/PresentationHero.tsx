import { Countdown } from "@/components/Countdown";
import { FullscreenToggle } from "@/components/FullscreenToggle";
import { PhaseBar } from "@/components/MatchdayHeader";
import { formatKickoff } from "@/lib/matchday/load";
import type { MatchdayResult } from "@/lib/scoring/assemble";
import { KNIGHT_CATEGORIES } from "@/lib/scoring/players";
import type { KnightCategory, QuestionValue } from "@/lib/scoring/types";
import { signed } from "@/lib/ui/evaluation";
import type { Phase } from "@/lib/ui/next-step";
import { formatThreshold } from "@/lib/ui/piece-rules";
import { QUESTION_LABELS } from "@/lib/ui/prep-labels";

const STATUS: Record<Phase, string> = {
  vorbereitung: "Wird vorbereitet",
  thesen_draft: "Thesen-Draft",
  spieler_draft: "Spieler-Draft",
  laeuft: "Spiele laufen",
  auswertung: "Auswertung",
  abgeschlossen: "Abgeschlossen",
};

/** Kopf der Hauptansicht: BENT VS BJÖRN, Spieltagsstand, dezente Leiste, Countdown */
export function PresentationHero({
  number,
  r,
  phase,
  deadline,
  now,
  questionValue,
  knightCategory,
  starter,
  singleDevice = false,
}: {
  number: number;
  r: MatchdayResult;
  phase: Phase;
  deadline: string | null;
  now: number;
  questionValue: QuestionValue | null;
  knightCategory: KnightCategory | null;
  starter: "bent" | "bjoern" | null;
  singleDevice?: boolean;
}) {
  const started = phase === "laeuft" || phase === "auswertung" || phase === "abgeschlossen";
  const closed = phase === "abgeschlossen";
  const k = knightCategory ? KNIGHT_CATEGORIES[knightCategory] : null;
  const scoreNote = closed ? (r.winner ? `Spieltagssieg ${r.winner === "bent" ? "Bent" : "Björn"}` : "Unentschieden") : started ? "vorläufig" : null;
  return (
    <section className="hero" aria-label={`Spieltag ${number}`}>
      <div className="hero-top">
        <span className="label-small">
          SPIELTAG {String(number).padStart(2, "0")} · {STATUS[phase].toUpperCase()}
          {deadline && !started && ` · ANSTOSS ${formatKickoff(deadline).toUpperCase()}`}
        </span>
        <FullscreenToggle />
      </div>
      <div className="hero-duel">
        <div className={`hero-side side-bent${closed && r.winner === "bent" ? " is-winner" : ""}`}>
          <span className="hero-name">BENT</span>
          <span className="hero-score">{started ? signed(r.bent.total) : ""}</span>
        </div>
        <span className="hero-vs">VS</span>
        <div className={`hero-side side-bjoern${closed && r.winner === "bjoern" ? " is-winner" : ""}`}>
          <span className="hero-name">BJÖRN</span>
          <span className="hero-score">{started ? signed(r.bjoern.total) : ""}</span>
        </div>
      </div>
      <div className="hero-meta">
        {singleDevice && !closed && <span className="chip">Ein-Gerät-Modus</span>}
        {scoreNote && <span className={closed ? "hero-final" : "hero-provisional"}>{scoreNote}</span>}
        {!started && deadline && <Countdown deadline={deadline} now={now} />}
        <span className="muted">
          ?-Feld {questionValue ? QUESTION_LABELS[questionValue] : "noch nicht gelost"} · Springer{" "}
          {k ? `${k.label} (+1 ab ${formatThreshold(k.one, k.unit)}, +2 ab ${formatThreshold(k.two, k.unit)})` : "noch nicht gelost"}
          {starter && phase === "vorbereitung" && ` · ${starter === "bent" ? "Bent" : "Björn"} beginnt`}
        </span>
      </div>
      <PhaseBar phase={phase} />
    </section>
  );
}
