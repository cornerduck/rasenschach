import Link from "next/link";
import { loadAdminNavRows, type MatchdayContext } from "@/lib/matchday/load";
import { createClient } from "@/lib/supabase/server";
import { adminCurrent, adminNavItems } from "@/lib/ui/admin-next";
import { PHASES, phaseHref, phaseIndex, phaseOfContext, type Phase } from "@/lib/ui/next-step";
import { SingleDeviceToggle } from "./SingleDeviceToggle";

/** Welche Admin-Seite eines Spieltags gerade angezeigt wird */
export type Step = "uebersicht" | "thesen" | "werte" | "wiederherstellen";

const PAGE_LABEL: Record<Step, string> = {
  uebersicht: "Verwaltung",
  thesen: "Thesen eintragen",
  werte: "Werte eintragen",
  wiederherstellen: "Wiederherstellen",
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
 * Kopfzeile der Admin-Seiten eines Spieltags: Zahlenzeile 1–34 zur Spieltagsauswahl,
 * die Schrittleiste als einzige Statusanzeige und oben rechts der Ein-Gerät-Schalter.
 */
export async function MatchdayHeader({ number, step, ctx }: { number: number; step: Step; ctx: MatchdayContext }) {
  const phase = contextPhase(ctx);
  const current = phaseIndex(phase);
  const viewing: Phase | null = step === "thesen" ? "vorbereitung" : step === "werte" ? "auswertung" : null;
  const rows = await loadAdminNavRows(await createClient());
  const items = adminNavItems(rows);
  const active = adminCurrent(rows);
  return (
    <div className="admin-head">
      <div className="admin-head-top">
        <nav className="md-numbers" aria-label="Spieltag wählen">
          {items.map((it) => {
            const cls = `mdn${it.number === number ? " is-viewing" : ""}${it.number === active ? " is-current" : ""}${it.closed ? " is-closed" : ""}${it.preStart ? " is-prestart" : ""}${it.locked ? " is-locked" : ""}`;
            const title = it.locked ? `Gesperrt: erst Spieltag ${it.number - 1} abschließen` : it.preStart ? "vor unserem Start" : it.closed ? "abgeschlossen" : undefined;
            return it.locked ? (
              <span key={it.number} className={cls} title={title} aria-disabled="true">
                {it.number}
              </span>
            ) : (
              <Link key={it.number} className={cls} href={`/admin/spieltag/${it.number}`} title={title} aria-current={it.number === number ? "page" : undefined}>
                {it.number}
                {it.closed && !it.preStart && <span className="mdn-check" aria-label="abgeschlossen">✓</span>}
              </Link>
            );
          })}
        </nav>
        <SingleDeviceToggle matchdayId={ctx.matchday.id} on={ctx.matchday.singleDevice} isAdmin />
      </div>
      <div className="admin-head-sub">
        <span className="admin-crumb">
          {step === "uebersicht" ? (
            <strong>Spieltag {number}</strong>
          ) : (
            <>
              <Link href={`/admin/spieltag/${number}`}>Spieltag {number}</Link> › <strong>{PAGE_LABEL[step]}</strong>
            </>
          )}
        </span>
        <ol className="steps progress-steps" aria-label="Stand des Spieltags">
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
      </div>
    </div>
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
