"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Manager = "bent" | "bjoern";
const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

const TurnContext = createContext<{ turn: Manager | null; setTurn: (t: Manager | null) => void } | null>(null);

/**
 * Hält fest, wer am Zug ist, und färbt die ganze Spieltagsseite danach (Bent grün, Björn rot).
 * Die Draft-Boards melden den Zug live (useReportTurn), die Kopfzeile zeigt ihn (TurnChip).
 */
export function TurnScope({ initial, children }: { initial: Manager | null; children: ReactNode }) {
  const [turn, setTurn] = useState<Manager | null>(initial);
  const [prev, setPrev] = useState(initial);
  if (initial !== prev) {
    setPrev(initial);
    setTurn(initial);
  }
  return (
    <TurnContext.Provider value={{ turn, setTurn }}>
      <main className={`md-screen${turn ? ` turn-${turn}` : ""}`}>{children}</main>
    </TurnContext.Provider>
  );
}

export function useReportTurn(turn: Manager | null) {
  const ctx = useContext(TurnContext);
  const setTurn = ctx?.setTurn;
  useEffect(() => {
    setTurn?.(turn);
  }, [turn, setTurn]);
}

/** „Bent ist am Zug“ in Spielerfarbe */
export function TurnChip() {
  const turn = useContext(TurnContext)?.turn ?? null;
  if (!turn) return null;
  return (
    <span className={`turn-chip turn-chip-${turn}`} role="status" aria-live="polite">
      <span className="dot" aria-hidden="true" />
      {NAME[turn]} ist am Zug
    </span>
  );
}
