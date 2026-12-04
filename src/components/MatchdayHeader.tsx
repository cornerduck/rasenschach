import Link from "next/link";
import type { MatchdayContext } from "@/lib/matchday/load";
import { PHASES, phaseHref, phaseIndex, phaseOfContext, type Phase } from "@/lib/ui/next-step";
import { AppHeader } from "./AppHeader";
import { SingleDeviceToggle } from "./SingleDeviceToggle";

/** Welche Admin-Seite eines Spieltags gerade angezeigt wird */
export type Step = "uebersicht" | "thesen" | "vorbereitung" | "werte";

const PAGE_LABEL: Record<Step, string> = {
  uebersicht: "Übersicht",
  thesen: "Thesen eintragen",
  vorbereitung: "Spielvorbereitung",
  werte: "Werte eintragen",
};

export function contextPhase(ctx: MatchdayContext): Phase {
  return phaseOfContext({
    closedAt: ctx.matchday.closedAt,
    deadlinePassed: ctx.deadlinePassed,
    allFinished: ctx.matches.length > 0 && ctx.matches.every((m) => m.is_finished),
    prepComplete: ctx.prepComplete,
    draftStarted: ctx.draftStarted,
    thesisPickCount: ctx.thesisPickCount,
  });
}

/**
 * Kopfzeile der Admin-Seiten eines Spieltags: klickbare Fortschrittsleiste
 * (Vorbereitung → Thesen-Draft → Spieler-Draft → Spiele laufen → Auswertung → Abgeschlossen),
 * Ein-Gerät-Modus und Rückweg zur Hauptansicht.
 */
export function MatchdayHeader({ number, step, ctx }: { number: number; step: Step; ctx: MatchdayContext }) {
  const phase = contextPhase(ctx);
  const current = phaseIndex(phase);
  const viewing: Phase | null = step === "thesen" || step === "vorbereitung" ? "vorbereitung" : step === "werte" ? "auswertung" : null;
  const nr = String(number).padStart(2, "0");
  return (
    <>
      <AppHeader active="admin" chip={<span className="chip">Admin · Spieltag {nr} · {PAGE_LABEL[step]}</span>} />
      <div className="stepbar">
        <ol className="steps progress-steps" aria-label="Fortschritt des Spieltags">
          {PHASES.map((p, i) => {
            const state = i < current ? "is-done" : i === current ? "is-current" : "is-future";
            const isViewing = p.key === viewing;
            const content = (
              <>
                <span className="step-no" aria-hidden="true">{i < current ? "✓" : i + 1}</span>
                <span className="step-label">{p.label}</span>
                <span className="sr-only">{i < current ? " (erledigt)" : i === current ? " (aktueller Stand)" : " (noch nicht)"}</span>
              </>
            );
            const cls = `step ${state}${isViewing ? " is-viewing" : ""}`;
            return (
              <li key={p.key}>
                {i <= current ? (
                  <Link className={cls} href={phaseHref(p.key, number)} aria-current={isViewing ? "page" : undefined}>
                    {content}
                  </Link>
                ) : (
                  <span className={cls} aria-disabled="true">
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <span className="muted" style={{ fontSize: 12, display: "inline-flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          {step !== "uebersicht" && <SingleDeviceToggle matchdayId={ctx.matchday.id} on={ctx.matchday.singleDevice} isAdmin />}
          {step !== "uebersicht" && <Link href={`/admin/spieltag/${number}`}>Spieltag-Übersicht</Link>}
          <Link href={`/spieltag/${number}`}>Zur Hauptansicht</Link>
        </span>
      </div>
    </>
  );
}

/** Dezente, nicht klickbare Leiste für die Hauptansicht */
export function PhaseBar({ phase }: { phase: Phase }) {
  const current = phaseIndex(phase);
  return (
    <ol className="phase-bar" aria-label={`Stand: ${PHASES[current].label}`}>
      {PHASES.map((p, i) => (
        <li key={p.key} className={i < current ? "is-done" : i === current ? "is-current" : undefined}>
          <span className="phase-label">{p.label}</span>
        </li>
      ))}
    </ol>
  );
}
