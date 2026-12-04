"use client";

import { useEffect, useState } from "react";
import { formatCountdown } from "@/lib/ui/next-step";

/** Läuft live bis zur Deadline. `now` kommt vom Server, damit die erste Anzeige passt. */
export function Countdown({ deadline, now, prefix = "Deadline in " }: { deadline: string; now: number; prefix?: string }) {
  const target = Date.parse(deadline);
  const [left, setLeft] = useState(target - now);
  useEffect(() => {
    const tick = () => setLeft(target - Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [target]);
  const soon = left > 0 && left < 24 * 3600_000;
  return (
    <span className={`countdown${soon ? " is-soon" : ""}`} role="timer" aria-live="off">
      {left > 0 ? `${prefix}${formatCountdown(left)}` : "Deadline vorbei"}
    </span>
  );
}
