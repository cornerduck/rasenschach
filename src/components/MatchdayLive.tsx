"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { useRealtime } from "@/lib/supabase/realtime";

/**
 * Hält eine Spieltag-Seite live: Bei jeder Änderung (Thesen, Räder, Münzwurf, Draft-Start,
 * Züge, Werte, Ergebnisse, Zurücksetzen) wird die Seite neu vom Server geladen. Da Haupt-
 * ansicht und Admin-Seiten nach Stand selbst entscheiden, was sie zeigen, braucht es keine
 * Weiterleitungen mehr. Züge übernimmt ein offenes Draft-Board selbst (`boardHandlesPicks`).
 */
export function MatchdayLive({ matchdayId, boardHandlesPicks = false }: { matchdayId: number; boardHandlesPicks?: boolean }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refresh = () => {
    // mehrere Ereignisse kurz hintereinander (z. B. 12 Thesen) → nur einmal neu laden
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => router.refresh(), 250);
  };

  useRealtime(
    `spieltag-${matchdayId}-${boardHandlesPicks ? "board" : "seite"}`,
    [
      { table: "matchdays", event: "UPDATE", filter: `id=eq.${matchdayId}` },
      { table: "theses", event: "*", filter: `matchday_id=eq.${matchdayId}` },
      { table: "thesis_picks", event: "INSERT", filter: `matchday_id=eq.${matchdayId}` },
      { table: "player_picks", event: "INSERT", filter: `matchday_id=eq.${matchdayId}` },
      { table: "stat_values", event: "*", filter: `matchday_id=eq.${matchdayId}` },
      { table: "league_ranks", event: "*", filter: `matchday_id=eq.${matchdayId}` },
      { table: "matches", event: "UPDATE", filter: `matchday_id=eq.${matchdayId}` },
      // Löschen lässt sich nicht filtern (z. B. Handeingabe zurückgenommen, Draft zurückgesetzt)
      { table: "stat_values", event: "DELETE" },
      { table: "league_ranks", event: "DELETE" },
      { table: "thesis_picks", event: "DELETE" },
      { table: "player_picks", event: "DELETE" },
    ],
    (table: string, payload) => {
      // Züge übernimmt das Board; nach dem 10. Zug ist der Draft fertig, dann neu laden (nächste Phase)
      const lastPick = (payload.new as { pick_no?: number } | null)?.pick_no === 10;
      if (boardHandlesPicks && (table === "thesis_picks" || table === "player_picks") && payload.eventType === "INSERT" && !lastPick) return;
      refresh();
    },
    refresh,
  );
  return null;
}
