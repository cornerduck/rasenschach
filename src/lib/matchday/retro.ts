import type { Manager, MatchdayResult } from "@/lib/scoring/assemble";
import type { Piece, ThesisField } from "@/lib/scoring/types";

/**
 * Spieltags-Rückblick (rein, getestet): Ergebnis, Sieger, bester Spieler, Flop, beste und
 * schlechteste These, Saisonstand mit Abstand. Bei Gleichstand gewinnt der frühere Zug
 * (wer zuerst gesetzt wurde), damit das Ergebnis immer gleich ausfällt.
 */
export interface RetroPlayer {
  owner: Manager;
  playerId: number;
  piece: Piece;
  points: number;
}
export interface RetroThesis {
  owner: Manager;
  thesisId: number;
  field: ThesisField;
  text: string;
  points: number;
}
export interface Retro {
  number: number;
  bent: number;
  bjoern: number;
  winner: Manager | null;
  best: RetroPlayer | null;
  flop: RetroPlayer | null;
  bestThesis: RetroThesis | null;
  worstThesis: RetroThesis | null;
  season: { bent: number; bjoern: number; leader: Manager | null; gap: number };
}

export function retroSummary(r: MatchdayResult, season: { bent: number; bjoern: number }): Retro {
  const owners: Manager[] = ["bent", "bjoern"];
  const players = owners
    .flatMap((owner) => r[owner].players.map((p) => ({ owner, playerId: p.playerId, piece: p.piece, points: p.score.points, pickNo: p.pickNo })))
    .sort((a, b) => a.pickNo - b.pickNo);
  const theses = owners
    .flatMap((owner) =>
      r[owner].theses.filter((t) => t.points !== null).map((t) => ({ owner, thesisId: t.thesisId, field: t.field, text: t.text, points: t.points as number, pickNo: t.pickNo })),
    )
    .sort((a, b) => a.pickNo - b.pickNo);
  const pick = <T extends { points: number }>(list: T[], better: (a: number, b: number) => boolean): T | null =>
    list.reduce<T | null>((best, x) => (best === null || better(x.points, best.points) ? x : best), null);
  const strip = <T extends { pickNo: number }>(x: T | null) => {
    if (!x) return null;
    const { pickNo: _drop, ...rest } = x;
    void _drop;
    return rest;
  };
  const best = pick(players, (a, b) => a > b);
  // Flop nur, wenn es mehr als einen Spieler gibt und er nicht zugleich der Beste ist
  const flop = players.length > 1 ? pick(players, (a, b) => a < b) : null;
  const bestThesis = pick(theses, (a, b) => a > b);
  const worstThesis = theses.length > 1 ? pick(theses, (a, b) => a < b) : null;
  const gap = season.bent - season.bjoern;
  return {
    number: r.number,
    bent: r.bent.total,
    bjoern: r.bjoern.total,
    winner: r.bent.total === r.bjoern.total ? null : r.bent.total > r.bjoern.total ? "bent" : "bjoern",
    best: strip(best),
    flop: flop && flop !== best ? strip(flop) : null,
    bestThesis: strip(bestThesis),
    worstThesis: worstThesis && worstThesis !== bestThesis ? strip(worstThesis) : null,
    season: { bent: season.bent, bjoern: season.bjoern, leader: gap === 0 ? null : gap > 0 ? "bent" : "bjoern", gap: Math.abs(gap) },
  };
}
