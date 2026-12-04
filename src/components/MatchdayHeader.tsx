import Link from "next/link";
import type { MatchdayContext } from "@/lib/matchday/load";
import { PHASES, phaseIndex, phaseOfContext, phasePath, type Phase } from "@/lib/ui/next-step";
import { AppHeader } from "./AppHeader";
import { SingleDeviceToggle } from "./SingleDeviceToggle";

/** Welche Seite gerade angezeigt wird */
export type Step = "thesen" | "vorbereitung" | "draft" | "spieler" | "spielfeld" | "werte";

const PAGE_LABEL: Record<Step, string> = {
  thesen: "Thesen eintragen",
  vorbereitung: "Spielvorbereitung",
  draft: "Thesen-Draft",
  spieler: "Spieler-Draft",
  spielfeld: "Spielfeld",
  werte: "Werte eintragen",
};

/** Zu welchem Schritt der Leiste gehört die Seite? */
function viewingPhase(step: Step, phase: Phase): Phase {
  switch (step) {
    case "thesen":
    case "vorbereitung":
      return "vorbereitung";
    case "draft":
      return "thesen_draft";
    case "spieler":
      return "spieler_draft";
    case "werte":
      return "auswertung";
    case "spielfeld":
      return phaseIndex(phase) >= phaseIndex("laeuft") ? phase : "laeuft";
  }
}

/**
 * Kopfzeile der Spieltagsseiten mit Fortschrittsleiste:
 * Vorbereitung → Thesen-Draft → Spieler-Draft → Spiele laufen → Auswertung → Abgeschlossen.
 * Der aktuelle Stand ist hervorgehoben, erledigte Schritte (und der aktuelle) sind anklickbar.
 */
export function MatchdayHeader({ number, step, ctx, isAdmin }: { number: number; step: Step; ctx: MatchdayContext; isAdmin: boolean }) {
  const phase = phaseOfContext({
    closedAt: ctx.matchday.closedAt,
    deadlinePassed: ctx.deadlinePassed,
    allFinished: ctx.matches.length > 0 && ctx.matches.every((m) => m.is_finished),
    prepComplete: ctx.prepComplete,
    draftStarted: ctx.draftStarted,
    thesisPickCount: ctx.thesisPickCount,
  });
  const current = phaseIndex(phase);
  const viewing = viewingPhase(step, phase);
  return (
    <>
      <AppHeader active="spieltag" chip={<span className="chip">Spieltag {String(number).padStart(2, "0")} · {PAGE_LABEL[step]}</span>} />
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
                {i <= current && !(isViewing && phasePath(p.key, isAdmin) === pathOf(step)) ? (
                  <Link className={cls} href={`/spieltag/${number}/${phasePath(p.key, isAdmin)}`} aria-current={isViewing ? "page" : undefined}>
                    {content}
                  </Link>
                ) : (
                  <span className={cls} aria-current={isViewing ? "page" : undefined} aria-disabled={i > current || undefined}>
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <span className="muted" style={{ fontSize: 12, display: "inline-flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <SingleDeviceToggle matchdayId={ctx.matchday.id} on={ctx.matchday.singleDevice} isAdmin={isAdmin} />
        </span>
      </div>
    </>
  );
}

const pathOf = (s: Step) => ({ thesen: "thesen", vorbereitung: "vorbereitung", draft: "thesen-draft", spieler: "spieler-draft", spielfeld: "spielfeld", werte: "werte" })[s];
