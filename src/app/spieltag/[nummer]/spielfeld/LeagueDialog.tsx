"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LeagueEditor } from "@/app/admin/spieltag/[nummer]/werte/WerteForms";
import type { LeagueOption, LeagueSection } from "@/lib/matchday/value-editor";

/**
 * Nur für Bent: dezenter Knopf „Ligaweit eintragen“ mit Stand (z. B. 3/5). Öffnet ein Fenster
 * mit denselben Abschnitten wie auf „Werte eintragen“, gespeichert wird je Abschnitt.
 */
export function LeagueButton({
  matchdayId,
  seasonId,
  sections,
  options,
  locked,
}: {
  matchdayId: number;
  seasonId: number;
  sections: LeagueSection[];
  options: LeagueOption[];
  locked: boolean;
}) {
  const [open, setOpen] = useState(false);
  const done = sections.filter((s) => !s.missing).length;
  const missing = sections.length - done;
  return (
    <>
      <button
        type="button"
        className={`league-btn${missing ? " is-open" : ""}`}
        onClick={() => setOpen(true)}
        title={
          missing
            ? `${missing} von ${sections.length} Abschnitten fehlen noch`
            : "Alle ligaweiten Werte sind da"
        }
      >
        Ligaweit eintragen{" "}
        <span className="league-btn-count">
          {done}/{sections.length}
        </span>
      </button>
      {open &&
        createPortal(
          <LeagueDialog
            matchdayId={matchdayId}
            seasonId={seasonId}
            sections={sections}
            options={options}
            locked={locked}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}

function LeagueDialog({
  matchdayId,
  seasonId,
  sections,
  options,
  locked,
  onClose,
}: {
  matchdayId: number;
  seasonId: number;
  sections: LeagueSection[];
  options: LeagueOption[];
  locked: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="values-dialog league-dialog"
      onClose={onClose}
      aria-labelledby="ld-title"
    >
      <header className="vd-head">
        <div>
          <h2 id="ld-title" className="vd-title">
            Ligaweit eintragen
          </h2>
          <span className="muted vd-sub">
            Verglichen wird mit allen Bundesligaspielern. Trag die Besten mit
            ihrem Wert ein. Die Plätze rechnet das Tool (Gleichstand teilt sich
            den Platz). Speichern je Abschnitt.
          </span>
        </div>
        <button
          type="button"
          className="link-btn vd-close"
          aria-label="Schließen"
          onClick={() => ref.current?.close()}
        >
          ×
        </button>
      </header>
      <div className="values-league">
        {sections.map((section) => (
          <LeagueEditor
            key={section.key}
            matchdayId={matchdayId}
            seasonId={seasonId}
            section={section}
            options={options}
            locked={locked}
          />
        ))}
        {sections.length === 0 && (
          <span className="faint">Noch keine Spieler gesetzt.</span>
        )}
      </div>
    </dialog>
  );
}
