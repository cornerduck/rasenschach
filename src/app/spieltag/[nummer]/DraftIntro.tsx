"use client";

import { useEffect, useState } from "react";
import { Coin, COIN_SPIN_MS } from "@/components/Coin";

type Manager = "bent" | "bjoern";
const NAME: Record<Manager, string> = { bent: "BENT", bjoern: "BJÖRN" };

/**
 * Kurzer Übergang, wenn ein Draft gerade automatisch gestartet ist: beim Thesen-Draft fliegt
 * die Münze und landet auf dem, der beginnt; beim Spieler-Draft erscheint, wer anfängt.
 * Läuft bei beiden Geräten gleich, pro Draft nur einmal (auch nach Neuladen nicht erneut).
 */
export function DraftIntro({ kind, starter, id }: { kind: "thesen" | "spieler"; starter: Manager; id: string }) {
  // idle → (Münze) → reveal → weg
  const [stage, setStage] = useState<"idle" | "coin" | "reveal" | "done">("idle");
  const [coin, setCoin] = useState<Manager | null>(null);

  useEffect(() => {
    const key = `rasenschach-intro-${id}`;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    let seen = false;
    try {
      seen = sessionStorage.getItem(key) === "1";
    } catch {
      // ohne sessionStorage einfach zeigen
    }
    if (seen) return;
    // erst im Timer merken (im Entwicklungsmodus läuft der Effect zweimal)
    at(0, () => {
      try {
        sessionStorage.setItem(key, "1");
      } catch {}
    });
    if (kind === "thesen") {
      at(0, () => setStage("coin"));
      at(120, () => setCoin(starter));
      at(120 + COIN_SPIN_MS + 200, () => setStage("reveal"));
      at(120 + COIN_SPIN_MS + 2600, () => setStage("done"));
    } else {
      at(0, () => setStage("reveal"));
      at(3000, () => setStage("done"));
    }
    return () => timers.forEach(clearTimeout);
  }, [id, kind, starter]);

  if (stage === "idle" || stage === "done") return null;
  return (
    <div className={`draft-intro tone-${starter}`} role="status" aria-live="assertive" onClick={() => setStage("done")}>
      <div className="draft-intro-inner">
        <span className="label-small">{kind === "thesen" ? "MÜNZWURF · THESEN-DRAFT" : "THESEN-DRAFT FERTIG · SPIELER-DRAFT"}</span>
        {kind === "thesen" && <Coin result={coin} />}
        {stage === "reveal" && <strong className="draft-intro-name">{NAME[starter]} BEGINNT</strong>}
        <span className="faint" style={{ fontSize: 12 }}>Klicken zum Überspringen</span>
      </div>
    </div>
  );
}
