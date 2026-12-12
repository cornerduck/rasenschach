"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import { editThesis, replaceThesis } from "@/app/spieltag/[nummer]/actions";

export interface EditableThesis {
  id: number;
  sortOrder: number;
  text: string;
  matchId: number | null;
  outcome: boolean | null;
  /** z. B. „bei Bent auf +1“, null = noch frei */
  pickedLabel: string | null;
}

type Mode = "view" | "edit" | "replace";

/**
 * Eine These in der Admin-Liste. Stift: Text, Nummer und Spiel direkt in der Zeile ändern
 * (Enter oder ✓ speichert, Esc bricht ab). Noch freie Thesen lassen sich auch ersetzen.
 */
export function ThesisItem({
  thesis,
  matches,
  children,
}: {
  thesis: EditableThesis;
  matches: { id: number; label: string }[];
  /** Normale Anzeige (Spiel mit Logos und Text) */
  children: ReactNode;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("view");
  const [text, setText] = useState(thesis.text);
  const [matchId, setMatchId] = useState<number | null>(thesis.matchId);
  const [sortOrder, setSortOrder] = useState(thesis.sortOrder);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const open = (m: Mode) => {
    setText(m === "replace" ? "" : thesis.text);
    setMatchId(thesis.matchId);
    setSortOrder(thesis.sortOrder);
    setError(null);
    setMode(m);
  };
  const cancel = () => {
    setMode("view");
    setError(null);
  };

  const unchanged = mode === "edit" && text.trim() === thesis.text && matchId === thesis.matchId && sortOrder === thesis.sortOrder;

  const save = () => {
    if (pending) return;
    if (unchanged) return cancel();
    if (!text.trim()) return setError("Die These braucht einen Text.");
    if (mode === "edit" && thesis.outcome !== null && !window.confirm("Diese These ist schon ausgewertet. Trotzdem ändern?")) return;
    if (mode === "replace" && !window.confirm(`These ${thesis.sortOrder} löschen und durch die neue ersetzen?`)) return;
    startTransition(async () => {
      const res =
        mode === "replace"
          ? await replaceThesis(thesis.id, { text: text.trim(), matchId })
          : await editThesis(thesis.id, { text: text.trim(), matchId, sortOrder });
      if (!res.ok) return setError(res.error);
      setMode("view");
      router.refresh();
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      cancel();
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      save();
    }
  };

  const status = (
    <span className="thesis-status">
      {thesis.outcome !== null && (
        <span className={thesis.outcome ? "thesis-outcome thesis-outcome-yes" : "thesis-outcome thesis-outcome-no"}>
          {thesis.outcome ? "✓ eingetroffen" : "✗ nicht eingetroffen"}
        </span>
      )}
      {thesis.pickedLabel && <span className="thesis-picked">{thesis.pickedLabel}</span>}
    </span>
  );

  if (mode === "view") {
    return (
      <li className="thesis-item">
        <span className="thesis-no">{thesis.sortOrder}</span>
        <span className="thesis-body">
          {children}
          {status}
        </span>
        <span className="thesis-actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => open("edit")} aria-label={`These ${thesis.sortOrder} bearbeiten`} title="Bearbeiten">
            ✎
          </button>
          {!thesis.pickedLabel && (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => open("replace")} title="Durch neue These ersetzen">
              Ersetzen
            </button>
          )}
        </span>
      </li>
    );
  }

  return (
    <li className="thesis-item thesis-item-editing" onKeyDown={onKeyDown}>
      <span className="thesis-no">{thesis.sortOrder}</span>
      <div className="thesis-fields">
        {mode === "replace" && <span className="label-small muted">Neue These an Nummer {thesis.sortOrder}</span>}
        <textarea
          className="input"
          rows={3}
          value={text}
          autoFocus
          placeholder={mode === "replace" ? "Text der neuen These" : undefined}
          onChange={(e) => setText(e.target.value)}
          aria-label={`Text von These ${thesis.sortOrder}`}
        />
        <div className="thesis-meta">
          {mode === "edit" && (
            <select className="select" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} aria-label="Nummer">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  Nr. {n}
                  {n !== thesis.sortOrder ? " (tauschen)" : ""}
                </option>
              ))}
            </select>
          )}
          <select
            className="select"
            value={matchId ?? ""}
            onChange={(e) => setMatchId(e.target.value ? Number(e.target.value) : null)}
            aria-label="Spiel"
          >
            <option value="">Spieltagsthese (kein Spiel)</option>
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <span className="thesis-move">
            <button type="button" className="btn btn-primary btn-small" onClick={save} disabled={pending} aria-label="Speichern" title="Speichern (Enter)">
              ✓
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={cancel} disabled={pending} aria-label="Abbrechen" title="Abbrechen (Esc)">
              ✕
            </button>
          </span>
        </div>
        {thesis.pickedLabel && mode === "edit" && (
          <span className="faint" style={{ fontSize: 12 }}>
            Bleibt {thesis.pickedLabel}
            {thesis.outcome !== null ? ", Auswertung bleibt erhalten" : ""}.
          </span>
        )}
        {error && (
          <p className="error-box" role="alert" style={{ margin: 0 }}>
            {error}
          </p>
        )}
      </div>
    </li>
  );
}
