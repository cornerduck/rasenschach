"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { resetPrep } from "@/app/spieltag/[nummer]/actions";

/** Admin: Räder und Münzwurf zurücksetzen (Thesen bleiben), solange noch kein Thesenzug gesetzt ist */
export function ResetPrep({ matchdayId, number }: { matchdayId: number; number: number }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(null);
      const res = await resetPrep(matchdayId, "alles");
      if (!res.ok) {
        setError(res.error);
        return;
      }
      dialog.current?.close();
      router.refresh();
    });

  return (
    <div className="admin-zone">
        <span className="chip-admin">ADMIN</span>
        <span className="muted" style={{ fontSize: 13 }}>
          Räder und Münzwurf neu auslosen. Die Thesen bleiben.
        </span>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            setError(null);
            dialog.current?.showModal();
          }}
        >
          Räder und Münze zurücksetzen
        </button>
        <dialog ref={dialog} className="confirm-dialog" aria-labelledby="reset-prep-title">
          <h2 id="reset-prep-title" className="panel-title">
            Räder und Münze von Spieltag {number} zurücksetzen?
          </h2>
          <p>
            Das löscht <strong>?-Feld, Springer-Feld und Münzwurf</strong>. Die Thesen bleiben. In der Hauptansicht dreht ihr danach neu.
            Geht nur, solange im Thesen-Draft noch nichts gesetzt ist.
          </p>
          {error && (
            <p className="error-box" role="alert">
              {error}
            </p>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => dialog.current?.close()}>
              Abbrechen
            </button>
            <button type="button" className="btn btn-danger" disabled={pending} onClick={confirm}>
              {pending ? "Wird zurückgesetzt …" : "Zurücksetzen"}
            </button>
          </div>
        </dialog>
    </div>
  );
}
