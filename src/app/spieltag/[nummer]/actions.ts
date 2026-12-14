"use server";

import type { ClubLogoData } from "@/components/ClubLogo";
import { ownPhotoUrl } from "@/lib/photos/files";
import { normalizeName } from "@/lib/roster/names";
import { searchPlayers } from "@/lib/roster/search";
import { leagueTopN, rankEntries } from "@/lib/scoring/league";
import { getMe } from "@/lib/session";
import { clubLogo } from "@/lib/ui/club";
import { createClient } from "@/lib/supabase/server";
import { EDITABLE_STATS } from "@/lib/ui/evaluation";
import type { KnightCategory, QuestionValue } from "@/lib/scoring/types";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Stand der Spielvorbereitung, wie ihn die Datenbank nach einer Aktion zurückgibt */
export interface PrepState {
  questionValue: QuestionValue | null;
  knightCategory: KnightCategory | null;
  thesisStarter: "bent" | "bjoern" | null;
}
export type PrepResult = { ok: true; state: PrepState } | { ok: false; error: string };

type MatchdayRow = { question_value: QuestionValue | null; knight_category: KnightCategory | null; thesis_starter: "bent" | "bjoern" | null };

async function rpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const db = await createClient();
  const { error } = await db.rpc(fn, args);
  return error ? { ok: false, error: error.message } : { ok: true };
}

async function prepRpc(fn: string, args: Record<string, unknown>): Promise<PrepResult> {
  const db = await createClient();
  const { data, error } = await db.rpc(fn, args);
  if (error) return { ok: false, error: error.message };
  const row = (Array.isArray(data) ? data[0] : data) as MatchdayRow;
  return { ok: true, state: { questionValue: row.question_value, knightCategory: row.knight_category, thesisStarter: row.thesis_starter } };
}

export async function saveTheses(
  matchdayId: number,
  theses: { kind: "spieltag" | "spiel"; matchId: number | null; text: string }[],
): Promise<ActionResult> {
  return rpc("save_theses", {
    p_matchday_id: matchdayId,
    p_theses: theses.map((t) => ({ kind: t.kind, match_id: t.matchId, text: t.text })),
  });
}

const EDIT_HINT = "Die Datenbank kennt das Bearbeiten noch nicht. Bitte zuerst die Migration 20261212120000_thesen_bearbeiten.sql ausführen.";

/** Nur Bent: Text, Nummer und Spiel einer These ändern, auch wenn sie schon gesetzt oder aufgelöst ist */
export async function editThesis(thesisId: number, input: { text: string; matchId: number | null; sortOrder: number }): Promise<ActionResult> {
  const res = await rpc("edit_thesis", { p_thesis_id: thesisId, p_text: input.text, p_match_id: input.matchId, p_sort_order: input.sortOrder });
  return !res.ok && /edit_thesis/.test(res.error) ? { ok: false, error: EDIT_HINT } : res;
}

/** Nur Bent: eine noch nicht gesetzte These durch eine neue ersetzen (gleiche Nummer, ohne Auflösung) */
export async function replaceThesis(thesisId: number, input: { text: string; matchId: number | null }): Promise<ActionResult> {
  const res = await rpc("replace_thesis", { p_thesis_id: thesisId, p_text: input.text, p_match_id: input.matchId });
  return !res.ok && /replace_thesis/.test(res.error) ? { ok: false, error: EDIT_HINT } : res;
}

export async function spinWheel(matchdayId: number, wheel: "frage" | "springer"): Promise<PrepResult> {
  return prepRpc(wheel === "frage" ? "spin_question_wheel" : "spin_knight_wheel", { p_matchday_id: matchdayId });
}

/** Münzwurf: die Datenbank lost, wer den Thesen-Draft beginnt */
export async function tossCoin(matchdayId: number): Promise<PrepResult> {
  const res = await prepRpc("toss_coin", { p_matchday_id: matchdayId });
  if (!res.ok && /toss_coin/.test(res.error)) {
    return { ok: false, error: "Die Datenbank kennt den Münzwurf noch nicht. Bitte zuerst die neue Migration ausführen." };
  }
  return res;
}

/** Admin: Räder und/oder Münzwurf zurücksetzen; "alles" = beide Räder und Münze */
export async function resetPrep(matchdayId: number, what: "frage" | "springer" | "start" | "alles"): Promise<PrepResult> {
  return prepRpc("reset_matchday_prep", { p_matchday_id: matchdayId, p_what: what });
}

/** Admin: Thesen, Räder, Startspieler und beide Drafts eines Spieltags löschen */
export async function resetMatchday(matchdayId: number): Promise<ActionResult> {
  return rpc("reset_matchday", { p_matchday_id: matchdayId });
}

/** Eine These im Thesen-Draft setzen (Regeln prüft die Datenbank) */
export async function makeThesisPick(
  matchdayId: number,
  field: "plus_minus_3" | "minus_plus_3" | "plus_1" | "minus_1" | "frage",
  thesisId: number,
): Promise<ActionResult> {
  return rpc("make_thesis_pick", { p_matchday_id: matchdayId, p_field: field, p_thesis_id: thesisId });
}

const MIGRATION_HINT = "Die Datenbank kennt den Spieler-Draft noch nicht. Bitte zuerst die neue Migration ausführen.";

/** Einen Spieler im Spieler-Draft setzen (alle Regeln prüft die Datenbank) */
export async function makePlayerPick(
  matchdayId: number,
  piece: "turm" | "laeufer" | "springer" | "dame" | "koenig",
  playerId: number,
): Promise<ActionResult> {
  return rpc("make_player_pick", { p_matchday_id: matchdayId, p_piece: piece, p_player_id: playerId });
}

/** Admin: nur den Spieler-Draft löschen, der Thesen-Draft bleibt */
export async function resetPlayerDraft(matchdayId: number): Promise<ActionResult> {
  const res = await rpc("reset_player_draft", { p_matchday_id: matchdayId });
  return !res.ok && /reset_player_draft/.test(res.error) ? { ok: false, error: MIGRATION_HINT } : res;
}

// ---------------------------------------------------------------------------
// Auswertung

const SCORING_HINT = "Die Datenbank kennt die Auswertung noch nicht. Bitte zuerst die neue Migration ausführen.";
const scoringRpc = async (fn: string, args: Record<string, unknown>) => {
  const res = await rpc(fn, args);
  return !res.ok && new RegExp(fn).test(res.error) ? ({ ok: false, error: SCORING_HINT } as const) : res;
};

/** Nur Bent: These auflösen, gilt sofort als final. null = zurück auf offen */
export async function setThesisOutcome(thesisId: number, outcome: boolean | null): Promise<ActionResult> {
  return rpc("set_thesis_outcome", { p_thesis_id: thesisId, p_outcome: outcome });
}

/** Admin: Ein-Gerät-Modus für einen Spieltag ein- oder ausschalten */
export async function setSingleDevice(matchdayId: number, on: boolean): Promise<ActionResult> {
  const res = await rpc("set_single_device", { p_matchday_id: matchdayId, p_on: on });
  return !res.ok && /set_single_device/.test(res.error)
    ? { ok: false, error: "Die Datenbank kennt den Ein-Gerät-Modus noch nicht. Bitte zuerst die neue Migration ausführen." }
    : res;
}

/** Admin: Wert per Hand setzen; null = Handeingabe löschen (dann gilt der automatische Wert) */
export async function setStatValue(matchdayId: number, playerId: number, statKey: string, value: number | null): Promise<ActionResult> {
  if (!EDITABLE_STATS.has(statKey)) return { ok: false, error: `Unbekannter Wert „${statKey}“` };
  if (value !== null && (!Number.isFinite(value) || value < 0)) return { ok: false, error: "Bitte eine Zahl ab 0 eintragen" };
  return scoringRpc("set_stat_value", { p_matchday_id: matchdayId, p_player_id: playerId, p_stat_key: statKey, p_value: value });
}

/** Admin: Team bzw. Spieler der Woche für einen Spieler setzen */
export async function setWeekly(matchdayId: number, playerId: number, value: "keins" | "team" | "spieler"): Promise<ActionResult> {
  const team = await setStatValue(matchdayId, playerId, "team_of_week", value === "keins" ? null : 1);
  if (!team.ok) return team;
  return setStatValue(matchdayId, playerId, "player_of_week", value === "spieler" ? 1 : null);
}

/**
 * Admin: ligaweite Bestwerte eintragen. Die Plätze berechnet das Tool nach den Regeln
 * (geteilter Platz, danach der übernächste; nur Werte über 0).
 */
export async function setLeagueEntries(
  matchdayId: number,
  statKey: string,
  entries: { playerId: number | null; name: string; value: number }[],
): Promise<ActionResult> {
  for (const e of entries) {
    if (e.playerId === null && !e.name.trim()) return { ok: false, error: "Bei „Anderer Spieler“ bitte einen Namen eintragen" };
    if (!Number.isFinite(e.value) || e.value < 0) return { ok: false, error: "Bitte bei jedem Eintrag einen Wert ab 0 eintragen" };
  }
  const ranked = rankEntries(entries, leagueTopN(statKey));
  return scoringRpc("set_league_entries", {
    p_matchday_id: matchdayId,
    p_stat_key: statKey,
    p_entries: ranked.map((e) => ({ player_id: e.playerId, player_name: e.name.trim() || null, value: e.value, rank: e.rank })),
  });
}

/** Admin: Spieltag freigeben (nur wenn alle Spiele gespielt und alle Thesen aufgelöst sind) */
/** force: auch wenn noch Spiele (Nachholspiele) nicht beendet sind; Thesen müssen aufgelöst sein */
export async function closeMatchday(matchdayId: number, force = false): Promise<ActionResult> {
  return scoringRpc("close_matchday", force ? { p_matchday_id: matchdayId, p_force: true } : { p_matchday_id: matchdayId });
}

/** Admin: abgeschlossenen Spieltag wieder öffnen (für Korrekturen) */
export async function reopenMatchday(matchdayId: number): Promise<ActionResult> {
  return scoringRpc("reopen_matchday", { p_matchday_id: matchdayId });
}

/**
 * Admin: alle Werte eines Spielers auf einmal speichern (Fenster auf dem Spielfeld).
 * Nur geänderte Werte schicken; null = Handeingabe löschen (dann gilt der automatische Wert).
 */
export async function savePlayerValues(
  matchdayId: number,
  playerId: number,
  changes: { key: string; value: number | null }[],
  weekly?: "keins" | "team" | "spieler",
): Promise<ActionResult> {
  for (const c of changes) {
    const res = await setStatValue(matchdayId, playerId, c.key, c.value);
    if (!res.ok) return res;
  }
  return weekly ? setWeekly(matchdayId, playerId, weekly) : { ok: true };
}

export interface PlayerHit {
  id: number;
  name: string;
  photoUrl: string | null;
  position: string;
  club: ClubLogoData & { name: string };
}

/** Admin: Spieler der aktuellen Saison suchen (für „Anderer Spieler“ bei ligaweiten Werten) */
export async function findPlayers(seasonId: number, query: string): Promise<PlayerHit[]> {
  const me = await getMe();
  if (!me?.isAdmin) return [];
  if (normalizeName(query).replace(/\s/g, "").length < 2) return [];
  const db = await createClient();
  type Row = {
    player_id: number;
    position: string;
    players: { full_name: string; short_name: string; photo_url: string | null };
    clubs: { code: string; short_name: string; color_primary: string; color_secondary: string; logo_url: string | null };
  };
  const { data } = await db
    .from("squad_memberships")
    .select("player_id, position, players(full_name, short_name, photo_url), clubs(code, short_name, color_primary, color_secondary, logo_url)")
    .eq("season_id", seasonId)
    .limit(3000);
  const rows = ((data ?? []) as unknown as Row[]).map((r) => ({ id: r.player_id, name: r.players.full_name, shortName: r.players.short_name, r }));
  return searchPlayers(rows, query).map(({ id, name, r }) => ({
    id,
    name,
    photoUrl: ownPhotoUrl(r.players.photo_url),
    position: r.position,
    club: { ...clubLogo(r.clubs), name: r.clubs.short_name },
  }));
}

/**
 * Admin: Spieltag manuell in den Zustand „beide Drafts fertig“ setzen (z. B. nach
 * versehentlichem Zurücksetzen). Ersetzt Thesen und Züge dieses Spieltags.
 */
export async function restoreMatchday(input: {
  matchdayId: number;
  theses: { kind: "spieltag" | "spiel"; matchId: number | null; text: string }[];
  starter: "bent" | "bjoern";
  questionValue: QuestionValue;
  knightCategory: KnightCategory;
  thesisPicks: { manager: "bent" | "bjoern"; field: string; thesis: number }[];
  playerPicks: { manager: "bent" | "bjoern"; piece: string; playerId: number }[];
}): Promise<ActionResult> {
  const res = await rpc("restore_matchday", {
    p_matchday_id: input.matchdayId,
    p_theses: input.theses.map((t) => ({ kind: t.kind, match_id: t.matchId, text: t.text })),
    p_thesis_starter: input.starter,
    p_question_value: input.questionValue,
    p_knight_category: input.knightCategory,
    p_thesis_picks: input.thesisPicks,
    p_player_picks: input.playerPicks.map((p) => ({ manager: p.manager, piece: p.piece, player_id: p.playerId })),
  });
  return !res.ok && /restore_matchday/.test(res.error)
    ? { ok: false, error: "Die Datenbank kennt das Wiederherstellen noch nicht. Bitte zuerst die Migration 20261211120000_spieltag_wiederherstellen.sql ausführen." }
    : res;
}
