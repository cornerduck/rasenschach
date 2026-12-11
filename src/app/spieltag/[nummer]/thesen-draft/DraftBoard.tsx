"use client";

import { useCallback, useMemo, useState, useTransition, type DragEvent, type ReactNode } from "react";
import { picksInARow, snakeTurn } from "@/lib/scoring/assemble";
import { THESIS_FIELD_ORDER } from "@/lib/scoring/theses";
import type { KnightCategory, QuestionValue, ThesisField } from "@/lib/scoring/types";
import { createClient } from "@/lib/supabase/client";
import { useRealtime } from "@/lib/supabase/realtime";
import { BoardMiddle, ChessBoard } from "@/components/board/ChessBoard";
import { MatchdayGrid } from "@/components/board/MatchdayGrid";
import { ThesesBox } from "@/components/board/ThesesBox";
import { fieldLabel, ThesisPawn } from "@/components/board/ThesisPawn";
import { useReportTurn } from "@/components/board/TurnScope";
import { PlayerCardEmpty } from "@/components/PlayerCard";
import { draftActor } from "@/lib/matchday/single-device";
import { PIECE_ORDER } from "@/lib/ui/pieces";
import { DraftOrder } from "@/components/board/DraftOrder";
import { makeThesisPick } from "@/app/spieltag/[nummer]/actions";

type Manager = "bent" | "bjoern";

export interface DraftThesis {
  id: number;
  sortOrder: number;
  label: string; // "SPIELTAG" oder "SVW · RBL"
  text: string;
}

export interface DraftPick {
  pickNo: number;
  manager: Manager;
  field: ThesisField;
  thesisId: number;
}

const FIELDS = THESIS_FIELD_ORDER;
const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

export function DraftBoard({
  matchdayId,
  me,
  starter,
  questionValue,
  theses,
  initialPicks,
  locked,
  playerDraftStarted,
  isAdmin = false,
  singleDevice = false,
  knight,
  left,
}: {
  matchdayId: number;
  me: Manager | null;
  starter: Manager;
  questionValue: QuestionValue;
  theses: DraftThesis[];
  initialPicks: DraftPick[];
  locked: boolean;
  playerDraftStarted: boolean;
  isAdmin?: boolean;
  /** Ein-Gerät-Modus: der Admin zieht für den, der dran ist */
  singleDevice?: boolean;
  knight: KnightCategory | null;
  /** linke Spalte (Partien/Tabelle), vom Server */
  left: ReactNode;
}) {
  const [picks, setPicks] = useState<DraftPick[]>(initialPicks);
  const [selThesis, setSelThesis] = useState<number | null>(null);
  const [selField, setSelField] = useState<ThesisField | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [dragging, setDragging] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<ThesisField | null>(null);

  const addPicks = useCallback((list: DraftPick[]) => {
    setPicks((prev) => {
      const byNo = new Map(prev.map((p) => [p.pickNo, p]));
      for (const p of list) byNo.set(p.pickNo, p);
      return [...byNo.values()].sort((a, b) => a.pickNo - b.pickNo);
    });
  }, []);

  // Live: neue Züge per Realtime; beim (Wieder-)Verbinden einmal komplett nachladen.
  // Neu laden der Seite und Zurücksetzen erledigt MatchdayLive.
  const loadPicks = useCallback(async () => {
    const { data } = await createClient().from("thesis_picks").select("pick_no, manager, field, thesis_id").eq("matchday_id", matchdayId);
    if (data) setPicks(data.map((p) => ({ pickNo: p.pick_no, manager: p.manager, field: p.field, thesisId: p.thesis_id })).sort((a, b) => a.pickNo - b.pickNo));
  }, [matchdayId]);
  useRealtime(
    `thesen-draft-${matchdayId}`,
    [{ table: "thesis_picks", event: "INSERT", filter: `matchday_id=eq.${matchdayId}` }],
    (_table, payload) => {
      const p = payload.new as { pick_no: number; manager: Manager; field: ThesisField; thesis_id: number };
      addPicks([{ pickNo: p.pick_no, manager: p.manager, field: p.field, thesisId: p.thesis_id }]);
    },
    loadPicks,
  );

  const next = picks.length + 1;
  const done = picks.length >= 10;
  const turn: Manager | null = done || locked ? null : snakeTurn(starter, next);
  const inARow = turn ? picksInARow(next) : 0;
  useReportTurn(turn);
  // Wer zieht an diesem Gerät? Im Ein-Gerät-Modus der, der laut Reihenfolge dran ist
  const actor = draftActor({ mySlot: me, isAdmin, singleDevice }, turn);
  const myTurn = !!actor && turn === actor && !locked;
  const thesisById = useMemo(() => new Map(theses.map((t) => [t.id, t])), [theses]);
  const usedTheses = new Set(picks.map((p) => p.thesisId));
  const pickByThesis = new Map(picks.map((p) => [p.thesisId, p]));
  const slot = (m: Manager, f: ThesisField) => picks.find((p) => p.manager === m && p.field === f);

  const place = () => {
    if (selThesis === null || selField === null) return;
    const thesisId = selThesis;
    const field = selField;
    if (!myTurn || usedTheses.has(thesisId) || slot(actor!, field)) return;
    const by = actor!;
    startTransition(async () => {
      setError(null);
      const res = await makeThesisPick(matchdayId, field, thesisId);
      if (res.ok) {
        addPicks([{ pickNo: next, manager: by, field, thesisId }]);
        setSelThesis(null);
        setSelField(null);
      } else setError(res.error);
    });
  };

  // ?-Feld zeigt direkt den ausgelosten Wert dieses Spieltags
  const fieldHead = (f: ThesisField) => fieldLabel(f, questionValue);

  // Drag-and-drop: These aus dem Pool auf ein freies eigenes Feld ziehen (danach bestätigen)
  const onDragStart = (e: DragEvent, id: number) => {
    e.dataTransfer.setData("text/plain", String(id));
    e.dataTransfer.effectAllowed = "move";
    setDragging(id);
    setSelThesis(id);
  };
  const onDragEnd = () => {
    setDragging(null);
    setDropTarget(null);
  };
  const dropProps = (f: ThesisField) => ({
    onDragOver: (e: DragEvent) => {
      if (dragging === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (dropTarget !== f) setDropTarget(f);
    },
    onDragLeave: () => setDropTarget((t) => (t === f ? null : t)),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const id = Number(e.dataTransfer.getData("text/plain")) || dragging;
      setDragging(null);
      setDropTarget(null);
      if (id) {
        setSelThesis(id);
        setSelField(f);
      }
    },
  });

  // Bauernreihe: gesetzte Thesen, freie Felder (die des Ziehenden anklickbar, die des Zugs pulsieren)
  const pawn = (m: Manager, f: ThesisField) => {
    const p = slot(m, f);
    if (p) {
      const t = thesisById.get(p.thesisId);
      return <ThesisPawn key={f} owner={m} field={fieldHead(f)} text={t?.text} tag={t?.label} />;
    }
    if (m === actor && myTurn) {
      const preview = selField === f && selThesis !== null ? thesisById.get(selThesis) : null;
      return (
        <button
          key={f}
          type="button"
          className={`pawn-btn${selField === f ? " is-selected" : ""}${dragging !== null ? " is-droppable" : ""}${dropTarget === f ? " is-drop" : ""}`}
          aria-label={`Feld ${fieldHead(f)} wählen`}
          aria-pressed={selField === f}
          onClick={() => setSelField(selField === f ? null : f)}
          {...dropProps(f)}
        >
          <ThesisPawn owner={m} field={fieldHead(f)} text={preview?.text} tag={preview?.label} empty={!preview} pulse={!preview} />
        </button>
      );
    }
    return <ThesisPawn key={f} owner={m} field={fieldHead(f)} empty pulse={turn === m} />;
  };

  const selected = selThesis !== null ? thesisById.get(selThesis) : null;
  const middle = (
    <BoardMiddle>
      {myTurn && (selThesis !== null || selField !== null) ? (
        <span className="mid-place">
          <span className="mid-place-text">
            {selected && selField ? (
              <>
                „{selected.text}“ auf <b>{fieldHead(selField)}</b>
              </>
            ) : selected ? (
              "Jetzt ein freies Feld wählen"
            ) : (
              "Jetzt eine These rechts wählen"
            )}
          </span>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => { setSelThesis(null); setSelField(null); }}>
            Abbrechen
          </button>
          <button type="button" className={`btn btn-small btn-${actor}`} disabled={pending || selThesis === null || selField === null} onClick={place}>
            {pending ? "Setze …" : "Setzen"}
          </button>
        </span>
      ) : error ? (
        <span className="error-text" role="alert">{error}</span>
      ) : (
        <DraftOrder first={starter} done={picks.length} turn={turn} inARow={inARow} note={done ? (playerDraftStarted ? "Thesen fertig · Spieler-Draft läuft" : "Thesen fertig · Spieler-Draft startet gleich") : locked ? "Deadline vorbei, Draft gesperrt" : undefined} />
      )}
    </BoardMiddle>
  );

  const board = (
    <ChessBoard
      players={{
        bent: PIECE_ORDER.map((piece) => <PlayerCardEmpty key={piece} owner="bent" piece={piece} knight={knight} />),
        bjoern: PIECE_ORDER.map((piece) => <PlayerCardEmpty key={piece} owner="bjoern" piece={piece} knight={knight} />),
      }}
      theses={{ bent: FIELDS.map((f) => pawn("bent", f)), bjoern: FIELDS.map((f) => pawn("bjoern", f)) }}
      middle={middle}
      focus="theses"
    />
  );

  const right = (
    <ThesesBox
      title="Thesen"
      hint={
        done
          ? "Alle 10 Thesen sind gesetzt, zwei bleiben übrig."
          : myTurn
            ? `${NAME[actor!]}: These antippen und dann ein freies Feld, oder auf das Feld ziehen.`
            : me
              ? `${NAME[turn ?? starter]} setzt gerade.`
              : "Nur Bent und Björn können setzen."
      }
      items={theses.map((t) => {
        const p = pickByThesis.get(t.id);
        return {
          id: t.id,
          label: t.label,
          text: t.text,
          owner: p?.manager ?? null,
          field: p ? fieldHead(p.field) : undefined,
          selected: selThesis === t.id,
          buttonProps:
            !p && myTurn
              ? {
                  draggable: true,
                  onDragStart: (e: DragEvent<HTMLButtonElement>) => onDragStart(e, t.id),
                  onDragEnd,
                  onClick: () => setSelThesis(selThesis === t.id ? null : t.id),
                  className: `ti is-button${selThesis === t.id ? ` is-selected sel-${actor}` : ""}${dragging === t.id ? " is-dragging" : ""}`,
                }
              : undefined,
        };
      })}
    />
  );

  return <MatchdayGrid left={left} board={board} right={right} />;
}
