import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { KnightCategory, QuestionValue } from "@/lib/scoring/types";
import { pickDefault, type CurrentRow } from "./current";

export interface ClubRow {
  id: number;
  code: string;
  name: string;
  short_name: string;
  color_primary: string;
  color_secondary: string;
  logo_url: string | null;
}

export interface MatchRow {
  id: number;
  kickoff: string;
  original_kickoff: string | null;
  is_finished: boolean;
  home_goals: number | null;
  away_goals: number | null;
  home: ClubRow;
  away: ClubRow;
}

export interface ThesisRow {
  id: number;
  sort_order: number;
  kind: "spieltag" | "spiel";
  match_id: number | null;
  text: string;
}

export interface MatchdayContext {
  season: { id: number; startYear: number; name: string };
  matchday: {
    id: number;
    number: number;
    questionValue: QuestionValue | null;
    knightCategory: KnightCategory | null;
    thesisStarter: "bent" | "bjoern" | null;
    closedAt: string | null;
    /** Ein-Gerät-Modus: beide spielen am Admin-Konto */
    singleDevice: boolean;
    /** Start der Drafts (für den kurzen Übergang in der Hauptansicht) */
    thesisDraftStartedAt: string | null;
    playerDraftStartedAt: string | null;
  };
  /** Thesen-Draft wurde gestartet (oder es gibt schon Züge) */
  draftStarted: boolean;
  /** Spieler-Draft wurde gestartet (oder es gibt schon Züge) */
  playerDraftStarted: boolean;
  matches: MatchRow[];
  theses: ThesisRow[];
  thesisPickCount: number;
  playerPickCount: number;
  deadline: string | null;
  deadlinePassed: boolean;
  /** Zeitpunkt des Ladens (ms), damit Seiten nicht selbst die Uhr lesen */
  now: number;
  /** Vorbereitung und Thesen sind noch änderbar (kein Zug gesetzt, Deadline nicht vorbei, Saison aktiv) */
  prepOpen: boolean;
  prepComplete: boolean;
}

const CLUB = "id, code, name, short_name, color_primary, color_secondary, logo_url";

/** Aktuelle Saison: die neueste nicht archivierte. */
export async function currentSeason(db: SupabaseClient) {
  const { data } = await db
    .from("seasons")
    .select("id, start_year, name, is_archived")
    .eq("is_archived", false)
    .order("start_year", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function loadMatchday(db: SupabaseClient, number: number, now = new Date()): Promise<MatchdayContext | null> {
  const season = await currentSeason(db);
  if (!season) return null;

  const { data: md } = await db
    .from("matchdays")
    .select("*")
    .eq("season_id", season.id)
    .eq("number", number)
    .maybeSingle();
  if (!md) return null;

  const [matches, theses, tp, pp] = await Promise.all([
    db
      .from("matches")
      .select(`id, kickoff, original_kickoff, is_finished, home_goals, away_goals, home:clubs!matches_home_club_id_fkey(${CLUB}), away:clubs!matches_away_club_id_fkey(${CLUB})`)
      .eq("matchday_id", md.id)
      .order("kickoff")
      .order("id"),
    db.from("theses").select("id, sort_order, kind, match_id, text").eq("matchday_id", md.id).order("sort_order"),
    db.from("thesis_picks").select("*", { count: "exact", head: true }).eq("matchday_id", md.id),
    db.from("player_picks").select("*", { count: "exact", head: true }).eq("matchday_id", md.id),
  ]);
  if (matches.error) throw new Error(`Datenbank: ${matches.error.message}`);

  const rows = (matches.data ?? []) as unknown as MatchRow[];
  let deadline: string | null = null;
  for (const m of rows) {
    const t = Math.min(Date.parse(m.kickoff), Date.parse(m.original_kickoff ?? m.kickoff));
    if (deadline === null || t < Date.parse(deadline)) deadline = new Date(t).toISOString();
  }
  const deadlinePassed = deadline !== null && now.getTime() >= Date.parse(deadline);
  const thesisPickCount = tp.count ?? 0;
  const thesesRows = (theses.data ?? []) as ThesisRow[];

  return {
    season: { id: season.id, startYear: season.start_year, name: season.name },
    matchday: {
      id: md.id,
      number: md.number,
      questionValue: md.question_value,
      knightCategory: md.knight_category,
      thesisStarter: md.thesis_starter,
      closedAt: md.closed_at,
      singleDevice: !!md.single_device,
      thesisDraftStartedAt: md.thesis_draft_started_at ?? null,
      playerDraftStartedAt: md.player_draft_started_at ?? null,
    },
    matches: rows,
    theses: thesesRows,
    thesisPickCount,
    draftStarted: !!md.thesis_draft_started_at || thesisPickCount > 0,
    playerPickCount: pp.count ?? 0,
    playerDraftStarted: !!md.player_draft_started_at || (pp.count ?? 0) > 0,
    deadline,
    deadlinePassed,
    now: now.getTime(),
    prepOpen: thesisPickCount === 0 && !deadlinePassed && !md.closed_at,
    prepComplete: thesesRows.length === 12 && !!md.question_value && !!md.knight_category && !!md.thesis_starter,
  };
}

export function formatKickoff(iso: string) {
  return new Date(iso).toLocaleString("de-DE", {
    timeZone: "Europe/Berlin",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Nummer des aktuellen Spieltags (für den Menüpunkt „Spieltag“), mit wenigen kleinen Abfragen */
export async function currentMatchdayNumber(db: SupabaseClient, now = Date.now()): Promise<number | null> {
  const season = await currentSeason(db);
  if (!season) return null;
  const { data: mds } = await db.from("matchdays").select("id, number, closed_at").eq("season_id", season.id);
  if (!mds?.length) return null;
  const ids = mds.map((m) => m.id);
  const [matches, picks, theses] = await Promise.all([
    db.from("matches").select("matchday_id, kickoff, original_kickoff, is_finished").in("matchday_id", ids).limit(1000),
    db.from("thesis_picks").select("matchday_id").in("matchday_id", ids).limit(2000),
    db.from("theses").select("matchday_id").in("matchday_id", ids).limit(2000),
  ]);
  const played = new Set((picks.data ?? []).map((p) => p.matchday_id));
  const withTheses = new Set((theses.data ?? []).map((t) => t.matchday_id));
  const rows: CurrentRow[] = mds.map((m) => {
    const ms = (matches.data ?? []).filter((x) => x.matchday_id === m.id);
    return {
      number: m.number,
      closed: !!m.closed_at,
      played: played.has(m.id),
      kickoffs: ms.map((x) => Math.min(Date.parse(x.kickoff), Date.parse(x.original_kickoff ?? x.kickoff))),
      allFinished: ms.length > 0 && ms.every((x) => x.is_finished),
      hasTheses: withTheses.has(m.id),
    };
  });
  return pickDefault(rows, now);
}

export interface NeighborLink {
  number: number;
  /** false = Zukunft ohne Thesen: ausgegraut, nicht klickbar */
  enabled: boolean;
}

/**
 * Vorheriger und nächster Spieltag für die Navigation in der Kopfzeile. Anklickbar ist ein
 * Spieltag, wenn er abgeschlossen ist, Thesen hat oder schon angepfiffen wurde.
 */
export async function loadNeighbors(db: SupabaseClient, seasonId: number, number: number, now = Date.now()): Promise<{ prev: NeighborLink | null; next: NeighborLink | null }> {
  const { data: mds } = await db.from("matchdays").select("id, number, closed_at").eq("season_id", seasonId).in("number", [number - 1, number + 1]);
  if (!mds?.length) return { prev: null, next: null };
  const ids = mds.map((m) => m.id);
  const [theses, matches] = await Promise.all([
    db.from("theses").select("matchday_id").in("matchday_id", ids).limit(100),
    db.from("matches").select("matchday_id, kickoff").in("matchday_id", ids).limit(100),
  ]);
  const withTheses = new Set((theses.data ?? []).map((t) => t.matchday_id));
  const link = (n: number): NeighborLink | null => {
    const m = mds.find((x) => x.number === n);
    if (!m) return null;
    const kicked = (matches.data ?? []).some((x) => x.matchday_id === m.id && Date.parse(x.kickoff) <= now);
    return { number: n, enabled: !!m.closed_at || withTheses.has(m.id) || kicked };
  };
  return { prev: link(number - 1), next: link(number + 1) };
}

/** Alle Spieltage der aktuellen Saison für die Zahlenzeile im Admin-Bereich */
export async function loadAdminNavRows(db: SupabaseClient): Promise<import("@/lib/ui/admin-next").AdminNavRow[]> {
  const season = await currentSeason(db);
  if (!season) return [];
  const { data: mds } = await db.from("matchdays").select("id, number, closed_at").eq("season_id", season.id);
  if (!mds?.length) return [];
  const ids = mds.map((m) => m.id);
  const [picks, theses] = await Promise.all([
    db.from("thesis_picks").select("matchday_id").in("matchday_id", ids).limit(2000),
    db.from("theses").select("matchday_id").in("matchday_id", ids).limit(2000),
  ]);
  const played = new Set((picks.data ?? []).map((p) => p.matchday_id));
  const withTheses = new Set((theses.data ?? []).map((t) => t.matchday_id));
  return mds.map((m) => ({ number: m.number, closed: !!m.closed_at, played: played.has(m.id), hasTheses: withTheses.has(m.id) }));
}
