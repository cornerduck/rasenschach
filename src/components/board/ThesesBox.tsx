import type { ButtonHTMLAttributes, ReactNode } from "react";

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

/** Thesen-Box rechts: alle 12 Thesen, gesetzte mit Feld in Spielerfarbe markiert */
export function ThesesBox({ items, title = "Thesen", hint }: { items: ThesisItem[]; title?: string; hint?: ReactNode }) {
  const set = items.filter((t) => t.owner).length;
  return (
    <section className="side-box theses-box" aria-label="Thesen">
      <header className="side-box-head">
        <h2 className="side-box-title">{title}</h2>
        <span className="side-box-count">{set ? `${set} von ${items.length} gesetzt` : `${items.length}`}</span>
      </header>
      {hint && <p className="side-box-hint">{hint}</p>}
      <ol className="side-box-body thesis-list">
        {items.map((t) => {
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
                <div className={cls}>{inner}</div>
              )}
              {t.extra}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
