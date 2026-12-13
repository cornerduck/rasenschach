"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { ValueModel, Weekly } from "@/lib/matchday/value-editor";
import { formatNumber, parseNumber } from "@/lib/ui/evaluation";
import { savePlayerValues } from "@/app/spieltag/[nummer]/actions";

/**
 * Nur für Bent: Spielerkarte anklickbar. Öffnet ein kleines Fenster mit genau den Feldern
 * dieser Figur, Minuten und Team/Spieler der Woche. Automatische Werte sind vorausgefüllt und
 * als „auto“ markiert. Tab wechselt, Enter speichert, Esc schließt.
 */
export function EditablePlayer({
  children,
  matchdayId,
  playerId,
  title,
  subtitle,
  values,
  weekly,
  notPlayed,
  points,
  locked,
}: {
  children: ReactNode;
  matchdayId: number;
  playerId: number;
  title: string;
  subtitle: string;
  values: ValueModel[];
  weekly: Weekly;
  notPlayed: boolean;
  points: string;
  locked: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div
        className="pcard-edit"
        role="button"
        tabIndex={0}
        aria-label={`Werte für ${title} eintragen`}
        title="Werte eintragen"
        onClick={(e) => {
          // das (i) öffnet weiter die Punkteregeln
          if ((e.target as HTMLElement).closest(".pcard-info")) return;
          setOpen(true);
        }}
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
      {open &&
        createPortal(
          <ValuesDialog
            matchdayId={matchdayId}
            playerId={playerId}
            title={title}
            subtitle={subtitle}
            values={values}
            weekly={weekly}
            notPlayed={notPlayed}
            points={points}
            locked={locked}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}

const shown = (v: ValueModel) =>
  v.manual !== null
    ? formatNumber(v.manual)
    : v.auto !== null
      ? formatNumber(v.auto)
      : "";

function ValuesDialog({
  matchdayId,
  playerId,
  title,
  subtitle,
  values,
  weekly,
  notPlayed,
  points,
  locked,
  onClose,
}: {
  matchdayId: number;
  playerId: number;
  title: string;
  subtitle: string;
  values: ValueModel[];
  weekly: Weekly;
  notPlayed: boolean;
  points: string;
  locked: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(values.map((v) => [v.key, shown(v)])),
  );
  const [week, setWeek] = useState<Weekly>(weekly);
  const [np, setNp] = useState(notPlayed);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const save = () => {
    setError(null);
    const changes: { key: string; value: number | null }[] = [];
    // Nicht eingesetzt: die anderen Felder zählen nicht, nur der Schalter wird gespeichert
    for (const v of np ? [] : values) {
      const text = (texts[v.key] ?? "").trim();
      if (text === shown(v)) continue;
      const n = parseNumber(text);
      if (n !== null && Number.isNaN(n))
        return setError(`${v.label}: bitte eine Zahl eintragen, z. B. 12,4`);
      if (n !== null && !v.decimal && !Number.isInteger(n))
        return setError(`${v.label}: bitte eine ganze Zahl eintragen`);
      // gleicher Wert wie automatisch: keine Handeingabe nötig
      changes.push({
        key: v.key,
        value: n !== null && v.auto !== null && n === v.auto ? null : n,
      });
    }
    if (np !== notPlayed && !changes.some((c) => c.key === "minutes_played")) {
      changes.push({ key: "minutes_played", value: np ? 0 : null });
    }
    const weekChanged = !np && week !== weekly;
    if (!changes.length && !weekChanged) return onClose();
    startTransition(async () => {
      const res = await savePlayerValues(
        matchdayId,
        playerId,
        changes,
        weekChanged ? week : undefined,
      );
      if (!res.ok) return setError(res.error);
      setSaved(true);
      router.refresh();
      onClose();
    });
  };

  return (
    <dialog
      ref={ref}
      className="values-dialog"
      onClose={onClose}
      onCancel={onClose}
      aria-labelledby={`vd-${playerId}`}
    >
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <header className="vd-head">
          <div>
            <h2 id={`vd-${playerId}`} className="vd-title">
              {title}
            </h2>
            <span className="muted vd-sub">{subtitle}</span>
          </div>
          <span className="vd-pts" title="aktuelle Punkte">
            {points}
          </span>
        </header>
        <button
          type="button"
          role="switch"
          aria-checked={np}
          className={`sd-switch vd-notplayed ${np ? "is-on" : ""}`}
          disabled={locked || pending}
          autoFocus={values.length === 0}
          onClick={() => setNp((x) => !x)}
        >
          <span className="sd-knob" aria-hidden="true" />
          Nicht eingesetzt
        </button>
        <div className={`vd-fields${np ? " is-off" : ""}`}>
          {values.map((v, i) => {
            const text = texts[v.key] ?? "";
            const isAuto =
              v.auto !== null &&
              text.trim() === formatNumber(v.auto) &&
              v.manual === null;
            const src =
              text.trim() === ""
                ? v.required
                  ? "missing"
                  : "empty"
                : isAuto
                  ? "auto"
                  : "manual";
            return (
              <label
                key={v.key}
                className={`vd-field${src === "missing" ? " is-missing" : ""}`}
              >
                <span className="vd-label">
                  {v.label}
                  {v.unit ? ` (${v.unit})` : ""}
                  <span
                    className={`src-badge src-${src === "empty" ? "missing" : src}`}
                    title={
                      v.auto !== null
                        ? `automatisch: ${formatNumber(v.auto)} (${v.autoSource})`
                        : undefined
                    }
                  >
                    {src === "auto"
                      ? "auto"
                      : src === "manual"
                        ? "Hand"
                        : src === "missing"
                          ? "fehlt"
                          : "leer"}
                  </span>
                </span>
                <input
                  className="input"
                  inputMode={v.decimal ? "decimal" : "numeric"}
                  autoFocus={i === 0 && !np}
                  value={text}
                  placeholder={v.auto !== null ? formatNumber(v.auto) : "–"}
                  disabled={locked || pending || np}
                  onChange={(e) =>
                    setTexts((t) => ({ ...t, [v.key]: e.target.value }))
                  }
                />
                <span className="stat-input-hint">
                  {v.auto !== null
                    ? `auto ${formatNumber(v.auto)} (${v.autoSource})${v.manual !== null ? ", per Hand überschrieben" : ""}`
                    : (v.hint ?? "")}
                  {v.auto !== null &&
                    text.trim() !== formatNumber(v.auto) &&
                    !locked && (
                      <>
                        {" "}
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() =>
                            setTexts((t) => ({
                              ...t,
                              [v.key]: formatNumber(v.auto!),
                            }))
                          }
                        >
                          zurück auf auto
                        </button>
                      </>
                    )}
                </span>
              </label>
            );
          })}
          <label className="vd-field">
            <span className="vd-label">Woche (Sofascore)</span>
            <select
              className="input"
              value={week}
              disabled={locked || pending || np}
              onChange={(e) => setWeek(e.target.value as Weekly)}
            >
              <option value="keins">nicht dabei</option>
              <option value="team">Team der Woche +2</option>
              <option value="spieler">Spieler der Woche +3</option>
            </select>
          </label>
        </div>
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        {locked && (
          <p className="muted">
            Der Spieltag ist abgeschlossen. Zum Ändern erst im Admin-Bereich
            wieder öffnen.
          </p>
        )}
        <footer className="vd-actions">
          <span className="faint vd-keys">
            Tab wechselt · Enter speichert · Esc schließt
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => ref.current?.close()}
          >
            Abbrechen
          </button>
          {!locked && (
            <button
              type="submit"
              className="btn btn-primary btn-small"
              disabled={pending}
            >
              {pending ? "Speichere …" : saved ? "Gespeichert" : "Speichern"}
            </button>
          )}
        </footer>
      </form>
    </dialog>
  );
}
