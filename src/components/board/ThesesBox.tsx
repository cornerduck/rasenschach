import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ThesisDetail } from "./BoardDetails";

type Manager = "bent" | "bjoern";

export interface ThesisItem {
  id: number;
  /** „SPIELTAG“ oder „SVW · RBL“ */
  label: string;
  text: string;
  /** gesetzt von … auf Feld … */
  owner?: Manager | null;
  field?: string;
  points?: string;
  note?: ReactNode;
  /** z. B. Bestätigen-Knöpfe */
  extra?: ReactNode;
  selected?: boolean;
  /** anklickbar (Thesen-Draft); Klick, Ziehen usw. */
  buttonProps?: ButtonHTMLAttributes<HTMLButtonElement>;
}

/** Felder pro Thesen-Draft (5 pro Spieler) */
const DRAFT_PICKS = 10;

/**
 * Thesen-Box rechts: nur die noch freien Thesen (gesetzte stehen auf dem Brett). Nach dem
 * Thesen-Draft bleiben die zwei übrigen dezent unter „Nicht gesetzt“.
 */
export function ThesesBox({ items, title = "Thesen", hint }: { items: ThesisItem[]; title?: string; hint?: ReactNode }) {
  const set = items.filter((t) => t.owner).length;
  const free = items.filter((t) => !t.owner);
  const done = set >= DRAFT_PICKS;
  return (
    <section className={`side-box theses-box${done ? " is-leftover" : ""}`} aria-label={done ? "Nicht gesetzte Thesen" : "Thesen"}>
      <header className="side-box-head">
        <h2 className="side-box-title">{done ? "Nicht gesetzt" : title}</h2>
        <span className="side-box-count">{done ? free.length : set ? `${free.length} frei · ${set} gesetzt` : `${items.length}`}</span>
      </header>
      {hint && <p className="side-box-hint">{hint}</p>}
      <ol className="side-box-body thesis-list">
        {free.map((t) => {
          const inner = (
            <>
              <span className="ti-top">
                {t.owner && t.field && <span className={`ti-field field-${t.owner}`}>{t.field}</span>}
                <span className="ti-label">{t.label}</span>
                {t.points && <span className="ti-pts">{t.points}</span>}
              </span>
              <span className="ti-text">{t.text}</span>
              {t.note && <span className="ti-note">{t.note}</span>}
            </>
          );
          const cls = `ti${t.owner ? ` is-set set-${t.owner}` : ""}${t.selected ? " is-selected" : ""}`;
          return (
            <li key={t.id}>
              {t.buttonProps ? (
                <button type="button" className={`${cls} is-button`} aria-pressed={!!t.selected} {...t.buttonProps}>
                  {inner}
                </button>
              ) : (
                <ThesisDetail owner={t.owner ?? null} field={t.field} tag={t.label} text={t.text} result={null}>
                  <div className={cls}>{inner}</div>
                </ThesisDetail>
              )}
              {t.extra}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
