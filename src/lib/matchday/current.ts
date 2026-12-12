export interface CurrentRow {
  number: number;
  closed: boolean;
  /** Hat mindestens einen Zug (sonst wurde der Spieltag nicht gespielt) */
  played: boolean;
  /** Anstoßzeiten (ms) aller Spiele, jeweils die frühere von aktueller und ursprünglicher Zeit */
  kickoffs: number[];
  allFinished: boolean;
  /** Bent hat schon Thesen eingetragen */
  hasTheses?: boolean;
}

/**
 * Spieltag, den die Hauptansicht standardmäßig zeigt: der höchste mit eingetragenen Thesen.
 * Ein Spieltag bleibt also stehen (auch abgeschlossen mit Endstand), bis Bent für den nächsten
 * Thesen einträgt. Ohne Thesen irgendwo wie pickCurrent.
 */
export function pickDefault(rows: CurrentRow[], now: number): number | null {
  const withTheses = rows.filter((r) => r.hasTheses).map((r) => r.number);
  return withTheses.length ? Math.max(...withTheses) : pickCurrent(rows, now);
}

/**
 * Aktueller Spieltag mit denselben Regeln wie die Saisonkarte: ein gespielter, laufender bzw.
 * auszuwertender Spieltag, sonst der nächste offene, sonst der zuletzt gewertete.
 */
export function pickCurrent(rows: CurrentRow[], now: number): number | null {
  const sorted = [...rows].sort((a, b) => a.number - b.number);
  const deadline = (r: CurrentRow) => (r.kickoffs.length ? Math.min(...r.kickoffs) : null);
  const passed = (r: CurrentRow) => {
    const d = deadline(r);
    return d !== null && now >= d;
  };
  const running = sorted.find((r) => !r.closed && r.played && passed(r));
  const upcoming = sorted.find((r) => !r.closed && !passed(r));
  const done = sorted.filter((r) => r.closed && r.played).at(-1);
  return (running ?? upcoming ?? done)?.number ?? null;
}
