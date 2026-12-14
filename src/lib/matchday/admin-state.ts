import { contextPhase } from "@/components/MatchdayHeader";
import { KNIGHT_CATEGORIES } from "@/lib/scoring/players";
import type { AdminState } from "@/lib/ui/admin-next";
import { QUESTION_LABELS } from "@/lib/ui/prep-labels";
import type { Evaluation } from "./evaluation";
import { formatKickoff, type MatchdayContext } from "./load";

const NAME = { bent: "Bent", bjoern: "Björn" } as const;

/**
 * Stand eines Spieltags für „Als nächstes“. Spieler, deren Spiel noch nicht beendet ist
 * (Nachholspiel), zählen nicht als „Werte fehlen“: sie werden beim Trotzdem-Abschließen als
 * ausgefallen gewertet.
 */
export function adminState(ctx: MatchdayContext, ev: Evaluation, lockedBy: number | null): AdminState {
  const md = ctx.matchday;
  const r = ev.result;
  const openClubs = new Set(ctx.matches.filter((m) => !m.is_finished).flatMap((m) => [m.home.id, m.away.id]));
  const players = [...r.bent.players, ...r.bjoern.players];
  const theses = [...r.bent.theses, ...r.bjoern.theses];
  return {
    number: md.number,
    phase: contextPhase(ctx),
    lockedBy,
    theses: ctx.theses.length,
    questionValue: md.questionValue ? QUESTION_LABELS[md.questionValue] : null,
    knight: md.knightCategory ? KNIGHT_CATEGORIES[md.knightCategory].label : null,
    starter: md.thesisStarter ? NAME[md.thesisStarter] : null,
    thesisPicks: ctx.thesisPickCount,
    playerPicks: ctx.playerPickCount,
    matchesTotal: ctx.matches.length,
    matchesFinished: ctx.matches.filter((m) => m.is_finished).length,
    unresolved: theses.filter((t) => t.outcome === null).length,
    playersMissing: players.filter((p) => (p.missing?.length ?? 0) > 0 && !openClubs.has(ev.players.get(p.playerId)?.club?.id ?? -1)).length,
    leagueMissing: r.missingLeagueStats.length,
    deadline: ctx.deadline ? formatKickoff(ctx.deadline) : null,
  };
}
