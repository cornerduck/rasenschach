"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PieceBadge } from "@/components/PlayerCard";
import type { KnightCategory, Piece } from "@/lib/scoring/types";
import { pieceRules } from "@/lib/ui/piece-rules";

type Manager = "bent" | "bjoern";
const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

/** Anklickbare Hülle um Karte oder Bauer; öffnet ein Fenster (Esc oder Klick daneben schließt) */
function Clickable({ label, children, dialog, className }: { label: string; children: ReactNode; dialog: (close: () => void) => ReactNode; className: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div
        className={className}
        role="button"
        tabIndex={0}
        aria-label={label}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        {children}
      </div>
      {open && createPortal(<Modal onClose={() => setOpen(false)}>{dialog(() => setOpen(false))}</Modal>, document.body)}
    </>
  );
}

function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="detail-dialog"
      onClose={onClose}
      onCancel={onClose}
      // Klick auf den abgedunkelten Rand schließt
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
  );
}

const CloseBtn = ({ onClose }: { onClose: () => void }) => (
  <button type="button" className="detail-close" onClick={onClose} aria-label="Schließen">
    ×
  </button>
);

export interface BreakdownLine {
  label: string;
  points: string;
  /** 0-Zeile, die etwas erklärt (nicht eingesetzt, zu viele Gegentore) */
  muted?: boolean;
}

/**
 * Spielerkarte zum Anklicken. Vor dem Abschließen: wie die Figur punktet. Danach: womit der
 * Spieler seine Punkte gemacht hat, Zeile für Zeile mit Summe.
 */
export function PlayerDetail({
  children,
  owner,
  piece,
  knight,
  name,
  club,
  photoUrl,
  breakdown,
}: {
  children: ReactNode;
  owner: Manager;
  piece: Piece;
  knight: KnightCategory | null;
  name: string;
  club: string | null;
  photoUrl: string | null;
  /** null = Spieltag noch nicht abgeschlossen */
  breakdown: { lines: BreakdownLine[]; total: string } | null;
}) {
  const rules = pieceRules(piece, knight);
  return (
    <Clickable
      className="board-click"
      label={breakdown ? `Punkte von ${name}` : `So punktet ${rules.title}`}
      dialog={(close) => (
        <div className={`detail detail-${owner}`}>
          <header className="detail-head">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="detail-photo" src={photoUrl} alt="" />
            ) : (
              <span className="detail-photo is-empty" />
            )}
            <span className="detail-who">
              <span className="detail-name">{name}</span>
              <span className="detail-sub">
                {NAME[owner]} · {rules.title}
                {club ? ` · ${club}` : ""}
              </span>
            </span>
            <PieceBadge piece={piece} owner={owner} />
            <CloseBtn onClose={close} />
          </header>
          {breakdown ? (
            <>
              <ul className="detail-lines">
                {breakdown.lines.map((l, i) => (
                  <li key={i} className={l.muted ? "is-muted" : undefined}>
                    <span>{l.label}</span>
                    <strong>{l.points}</strong>
                  </li>
                ))}
                {breakdown.lines.length === 0 && (
                  <li className="is-muted">
                    <span>Keine Punkte</span>
                    <strong>0</strong>
                  </li>
                )}
              </ul>
              <div className="detail-total">
                <span>Summe</span>
                <strong>{breakdown.total}</strong>
              </div>
            </>
          ) : (
            <>
              <p className="detail-kicker">So punktet {rules.title}</p>
              <ul className="detail-rules">
                {rules.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    >
      {children}
    </Clickable>
  );
}

/** These zum Anklicken: voller Text, nach dem Abschließen mit Ergebnis und Punkten */
export function ThesisDetail({
  children,
  owner,
  field,
  tag,
  text,
  result,
}: {
  children: ReactNode;
  owner: Manager | null;
  /** „+1“, „? +2“; ohne Feld bei nicht gesetzten Thesen */
  field?: string;
  tag: string;
  text: string;
  result: { hit: boolean | null; points: string | null } | null;
}) {
  return (
    <Clickable
      className="board-click"
      label={`These: ${text}`}
      dialog={(close) => (
        <div className={`detail detail-thesis${owner ? ` detail-${owner}` : ""}`}>
          <header className="detail-head">
            {field && <span className="detail-field">{field}</span>}
            <span className="detail-who">
              <span className="detail-tag">{tag}</span>
              <span className="detail-sub">{owner ? `gesetzt von ${NAME[owner]}` : "nicht gesetzt"}</span>
            </span>
            <CloseBtn onClose={close} />
          </header>
          <p className="detail-text">{text}</p>
          {result && (
            <div className="detail-total">
              <span>{result.hit === null ? "offen" : result.hit ? "✓ eingetroffen" : "✗ nicht eingetroffen"}</span>
              {result.points && <strong>{result.points}</strong>}
            </div>
          )}
        </div>
      )}
    >
      {children}
    </Clickable>
  );
}
