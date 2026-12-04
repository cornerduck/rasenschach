import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentSeason } from "@/lib/matchday/load";
import { clubLogo } from "@/lib/ui/club";
import type { ClubLogoData } from "@/components/ClubLogo";
import type { TableMatch } from "./league-table";

export interface TableClub {
  id: number;
  code: string;
  name: string;
  shortName: string;
  logo: ClubLogoData;
}

/** Vereine und Spiele der aktuellen Saison aus unserer Datenbank (kein Abruf bei OpenLigaDB) */
export async function loadTableData(db: SupabaseClient) {
  const season = await currentSeason(db);
  if (!season) return null;
  const [clubsRes, matchesRes] = await Promise.all([
    db.from("season_clubs").select("clubs(id, code, name, short_name, color_primary, color_secondary, logo_url)").eq("season_id", season.id),
    db
      .from("matches")
      .select("home_club_id, away_club_id, home_goals, away_goals, is_finished, kickoff, matchdays!inner(season_id)")
      .eq("matchdays.season_id", season.id)
      .limit(1000),
  ]);
  if (clubsRes.error) throw new Error(`Datenbank: ${clubsRes.error.message}`);
  if (matchesRes.error) throw new Error(`Datenbank: ${matchesRes.error.message}`);
  type C = { id: number; code: string; name: string; short_name: string; color_primary: string; color_secondary: string; logo_url: string | null };
  const clubs: TableClub[] = ((clubsRes.data ?? []) as unknown as { clubs: C }[]).map(({ clubs: c }) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    shortName: c.short_name,
    logo: clubLogo(c),
  }));
  type M = { home_club_id: number; away_club_id: number; home_goals: number | null; away_goals: number | null; is_finished: boolean; kickoff: string };
  const matches: TableMatch[] = ((matchesRes.data ?? []) as unknown as M[]).map((m) => ({
    homeClubId: m.home_club_id,
    awayClubId: m.away_club_id,
    homeGoals: m.home_goals,
    awayGoals: m.away_goals,
    isFinished: m.is_finished,
    kickoff: m.kickoff,
  }));
  return { season: { id: season.id, startYear: season.start_year, name: season.name }, clubs, matches };
}
