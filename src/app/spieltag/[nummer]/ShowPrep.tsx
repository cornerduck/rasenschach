"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Coin } from "@/components/Coin";
import { Wheel, WHEEL_SPIN_MS } from "@/components/Wheel";
import { KNIGHT_CATEGORIES } from "@/lib/scoring/players";
import type { KnightCategory, QuestionValue } from "@/lib/scoring/types";
import { KNIGHT_ORDER, QUESTION_EXPLAIN, QUESTION_LABELS, QUESTION_ORDER, knightExplain } from "@/lib/ui/prep-labels";
import { useRealtime } from "@/lib/supabase/realtime";
import { spinWheel, tossCoin, type PrepResult, type PrepState } from "./actions";

type Manager = "bent" | "bjoern";

/** Zeigt das Ergebnis erst, wenn das Rad steht (bei neu gedrehtem Wert). */
function useReveal(value: string | null, ms = WHEEL_SPIN_MS) {
  const [prev, setPrev] = useState(value);
  const [hidden, setHidden] = useState(false);
  if (value !== prev) {
    setPrev(value);
    setHidden(prev === null && value !== null);
  }
  useEffect(() => {
    if (!hidden) return;
    const t = setTimeout(() => setHidden(false), ms);
    return () => clearTimeout(t);
  }, [hidden, ms]);
  return hidden ? null : value;
}

/**
 * Hält den Stand der Räder selbst und hört per Realtime auf den Spieltag. So dreht das Rad
 * beim anderen Gerät mit derselben Animation. Wer die Seite später öffnet, sieht direkt das Ergebnis.
 */
function useLivePrep(matchdayId: number, initial: PrepState) {
  const [state, setState] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);
  if (
    initial.questionValue !== prevInitial.questionValue ||
    initial.knightCategory !== prevInitial.knightCategory ||
    initial.thesisStarter !== prevInitial.thesisStarter
  ) {
    setPrevInitial(initial);
    setState(initial);
  }
  useRealtime(`show-vorbereitung-${matchdayId}`, [{ table: "matchdays", event: "UPDATE", filter: `id=eq.${matchdayId}` }], (_table, payload) => {
    const row = payload.new as { question_value: PrepState["questionValue"]; knight_category: PrepState["knightCategory"]; thesis_starter: PrepState["thesisStarter"] };
    setState({ questionValue: row.question_value, knightCategory: row.knight_category, thesisStarter: row.thesis_starter });
  });
  return [state, setState] as const;
}

export interface ShowThesis {
  id: number;
  label: string;
  text: string;
}

/**
 * Vorbereitung als Show in der Hauptansicht: Thesen-Vorschau, ?-Rad und Springer-Rad,
 * danach der Münzwurf. Beide dürfen drehen und werfen (wer zuerst klickt); die Datenbank
 * lost und lässt jedes nur einmal zu. Mit dem Münzwurf startet der Thesen-Draft von selbst.
 */
export function ShowPrep({
  matchdayId,
  me,
  theses,
  questionValue: initialQuestion,
  knightCategory: initialKnight,
  thesisStarter: initialStarter,
  open,
}: {
  matchdayId: number;
  /** eigenes Konto; null = nur zuschauen */
  me: Manager | null;
  theses: ShowThesis[];
  questionValue: QuestionValue | null;
  knightCategory: KnightCategory | null;
  thesisStarter: Manager | null;
  /** Vorbereitung noch möglich (Deadline offen, nicht abgeschlossen) */
  open: boolean;
}) {
  const router = useRouter();
  const [{ questionValue, knightCategory, thesisStarter }, setState] = useLivePrep(matchdayId, {
    questionValue: initialQuestion,
    knightCategory: initialKnight,
    thesisStarter: initialStarter,
  });
  const [pending, startTransition] = useTransition();
  const [tossing, setTossing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const qShown = useReveal(questionValue);
  const kShown = useReveal(knightCategory);
  const ready = theses.length === 12;
  const canAct = !!me && open && ready;
  const wheelsDone = !!questionValue && !!knightCategory;

  const run = (fn: () => Promise<PrepResult>, onOk?: () => void) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (res.ok) {
        setState(res.state);
        onOk?.();
      } else setError(res.error);
    });

  const toss = () => {
    setTossing(true);
    // Der Wurf startet den Thesen-Draft; die Seite wechselt dann mit Münz-Animation in den Draft
    run(
      () => tossCoin(matchdayId),
      () => router.refresh(),
    );
  };

  if (!ready) {
    return (
      <p className="calm-note" role="status">
        Bent trägt die Thesen ein ({theses.length} von 12). Danach dreht ihr hier die Räder und werft die Münze.
      </p>
    );
  }

  return (
    <div className="show-prep">
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
      <div className="prep-grid show-stage">
        <section className="prep-panel centered">
          <div className="prep-head">
            <h2>?-Feld</h2>
            <span className="muted">Gilt diese Woche für beide.</span>
          </div>
          <Wheel
            labels={QUESTION_ORDER.map((q) => QUESTION_LABELS[q])}
            winner={questionValue ? QUESTION_ORDER.indexOf(questionValue) : null}
            ariaLabel={`Rad für das ?-Feld${qShown ? `, gelost ${QUESTION_LABELS[qShown as QuestionValue]}` : ""}`}
          />
          <div className="wheel-result" aria-live="polite">
            {qShown ? (
              <>
                <span className="wheel-value">{QUESTION_LABELS[qShown as QuestionValue]}</span>
                <span className="muted" style={{ fontSize: 13 }}>
                  {QUESTION_EXPLAIN[qShown as QuestionValue]}
                </span>
              </>
            ) : (
              <span className="faint">{questionValue ? "…" : "noch nicht gedreht"}</span>
            )}
          </div>
          {canAct && !questionValue && (
            <button type="button" className={`btn btn-${me}`} disabled={pending} onClick={() => run(() => spinWheel(matchdayId, "frage"))}>
              Rad drehen
            </button>
          )}
        </section>

        <section className="prep-panel centered">
          <div className="prep-head">
            <h2>Springer-Feld</h2>
            <span className="muted">Kategorie für beide Springer.</span>
          </div>
          <Wheel
            labels={KNIGHT_ORDER.map((k) => KNIGHT_CATEGORIES[k].label)}
            winner={knightCategory ? KNIGHT_ORDER.indexOf(knightCategory) : null}
            radial
            ariaLabel={`Rad für das Springer-Feld${kShown ? `, gelost ${KNIGHT_CATEGORIES[kShown as KnightCategory].label}` : ""}`}
          />
          <div className="wheel-result" aria-live="polite">
            {kShown ? (
              <>
                <span className="wheel-value">{KNIGHT_CATEGORIES[kShown as KnightCategory].label}</span>
                <span className="muted" style={{ fontSize: 13 }}>
                  {knightExplain(kShown as KnightCategory)}
                </span>
              </>
            ) : (
              <span className="faint">{knightCategory ? "…" : "noch nicht gedreht"}</span>
            )}
          </div>
          {canAct && !knightCategory && (
            <button type="button" className={`btn btn-${me}`} disabled={pending} onClick={() => run(() => spinWheel(matchdayId, "springer"))}>
              Rad drehen
            </button>
          )}
        </section>

        <section className={`prep-panel centered${wheelsDone ? "" : " is-waiting"}`}>
          <div className="prep-head">
            <h2>Wer beginnt?</h2>
            <span className="muted">Münzwurf: Wer gewinnt, beginnt den Thesen-Draft.</span>
          </div>
          {/* Die Münze fliegt beim Übergang in den Draft, hier liegt sie bereit */}
          <Coin result={null} />
          <div className="wheel-result" aria-live="polite">
            <span className="faint">{tossing || thesisStarter ? "Die Münze fliegt …" : wheelsDone ? "bereit" : "erst beide Räder drehen"}</span>
          </div>
          {canAct && wheelsDone && !thesisStarter && (
            <button type="button" className={`btn btn-${me}`} disabled={pending || tossing} onClick={toss}>
              Münze werfen
            </button>
          )}
        </section>
      </div>

      <section className="panel show-theses" aria-label="Die Thesen dieses Spieltags">
        <h2 className="panel-title">Die 12 Thesen</h2>
        <ol className="show-thesis-list">
          {theses.map((t) => (
            <li key={t.id}>
              <span className="label-small">{t.label}</span>
              <span>{t.text}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
