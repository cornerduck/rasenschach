import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { FocusScope, FocusToggle, type Focus } from "@/components/board/BoardFocus";
import { InfoTabs } from "@/components/board/InfoTabs";
import { MatchdayBar } from "@/components/board/MatchdayBar";
import { MatchdayGrid } from "@/components/board/MatchdayGrid";
import { RetroOverlay, type RetroView } from "@/components/board/RetroOverlay";
import { Fixtures, MiniTable } from "@/components/board/SideInfo";
import { ThesesBox, type ThesisItem } from "@/components/board/ThesesBox";
import { fieldLabel } from "@/components/board/ThesisPawn";
import { TurnScope } from "@/components/board/TurnScope";
import { contextPhase } from "@/components/MatchdayHeader";
import { MatchdayLive } from "@/components/MatchdayLive";
import { loadEvaluation } from "@/lib/matchday/evaluation";
import { loadMatchday, type MatchdayContext } from "@/lib/matchday/load";
import { loadValueEditor } from "@/lib/matchday/value-editor";
import { retroSummary } from "@/lib/matchday/retro";
import { ownPhotoUrl } from "@/lib/photos/files";
import { snakeTurn, type Manager, type MatchdayResult } from "@/lib/scoring/assemble";
import type { Piece, QuestionValue } from "@/lib/scoring/types";
import { getMe } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { leagueTable } from "@/lib/table/league-table";
import { loadTableData } from "@/lib/table/load";
import { ownLogoUrl } from "@/lib/ui/club";
import { signed } from "@/lib/ui/evaluation";
import { PIECE_NAME, type Position } from "@/lib/ui/pieces";
import { DraftIntro } from "./DraftIntro";
import { FieldView } from "./FieldView";
import { ShowPrep } from "./ShowPrep";
import { LeagueButton } from "./spielfeld/LeagueDialog";
import { PlayerDraftBoard, type DraftClub, type DraftPlayer, type PlayerPick } from "./spieler-draft/PlayerDraftBoard";
import { DraftBoard, type DraftPick } from "./thesen-draft/DraftBoard";

/** Übergang nur kurz nach dem automatischen Start zeigen */
const INTRO_MS = 20_000;

const other = (m: Manager): Manager => (m === "bent" ? "bjoern" : "bent");

/** Gesetzte Thesen pro Spieler und Feld, für die Bauernreihe und die Thesen-Box */
export interface PawnData {
  field: string;
  text: string;
  tag: string;
  points?: string;
  tone?: "hit" | "miss" | "open";
}

/**
 * Spieltagsseite für beide (auch Startseite): schmale Kopfzeile, links Partien/Tabelle,
 * in der Mitte das Brett, rechts die Thesen. Je nach Stand Vorbereitung (Räder, Münze),
 * Thesen-Draft, Spieler-Draft oder Spielfeld mit Punkten, danach der Rückblick.
 */
export async function MatchdayView({ number }: { number: number }) {
  const db = await createClient();
  const [ctx, me, table] = await Promise.all([loadMatchday(db, number), getMe(), loadTableData(db)]);
  if (!ctx) notFound();
  const ev = await loadEvaluation(db, ctx);
  if (!ev) notFound();
  const md = ctx.matchday;
  const r = ev.result;
  const phase = contextPhase(ctx);
  const locked = ctx.deadlinePassed || !!md.closedAt;
  const isAdmin = !!me?.isAdmin;
  const closed = phase === "abgeschlossen";

  const thesisDraft = phase === "thesen_draft" && !!md.thesisStarter && !!md.questionValue;
  const playerDraft = phase === "spieler_draft" && ctx.playerDraftStarted && ctx.playerPickCount < 10 && !!md.thesisStarter;

  const matchById = new Map(ctx.matches.map((m) => [m.id, m]));
  const thesisLabel = (matchId: number | null) => {
    const m = matchId ? matchById.get(matchId) : null;
    return m ? `${m.home.code} · ${m.away.code}` : "SPIELTAG";
  };
  const recent = (iso: string | null) => !!iso && ctx.now - Date.parse(iso) < INTRO_MS;

  const left = (
    <InfoTabs
      fixtures={<Fixtures matches={ctx.matches} now={ctx.now} />}
      table={table ? <MiniTable rows={leagueTable(table.clubs.map((c) => c.id), table.matches)} clubs={table.clubs} /> : <p className="faint">Noch keine Tabelle.</p>}
    />
  );
  const items = thesisItems(ctx, r, md.questionValue, thesisLabel);
  const pawns = pawnRows(r, ev.theses, md.questionValue);

  // Nur für Bent nach dem Anstoß: Werte und Thesen direkt auf dem Spielfeld
  const started = phase === "laeuft" || phase === "auswertung" || closed;
  const editor = isAdmin && started ? await loadValueEditor(db, ctx, ev) : null;
  // Fokus je Phase: Thesen-Draft nur Thesen, Spieler-Draft (auch kurz davor) nur Spieler, danach alles
  const focus: Focus = thesisDraft ? "theses" : phase === "spieler_draft" && ctx.playerPickCount < 10 ? "players" : null;
  const tools = editor ? (
    <LeagueButton matchdayId={md.id} seasonId={ctx.season.id} sections={editor.league} options={editor.options} locked={closed} />
  ) : focus ? (
    <FocusToggle focus={focus} />
  ) : undefined;

  let turn: Manager | null = null;
  let content: React.ReactNode;
  if (thesisDraft) {
    const picks = await loadThesisPicks(db, md.id);
    turn = locked || picks.length >= 10 ? null : snakeTurn(md.thesisStarter!, picks.length + 1);
    content = (
      <>
        {picks.length === 0 && recent(md.thesisDraftStartedAt) && (
          <DraftIntro kind="thesen" starter={md.thesisStarter!} id={`${md.id}-thesen-${md.thesisDraftStartedAt}`} />
        )}
        <DraftBoard
          matchdayId={md.id}
          me={me?.slot ?? null}
          starter={md.thesisStarter!}
          questionValue={md.questionValue!}
          knight={md.knightCategory}
          theses={ctx.theses.map((t) => ({ id: t.id, sortOrder: t.sort_order, text: t.text, label: thesisLabel(t.match_id) }))}
          initialPicks={picks}
          locked={locked}
          playerDraftStarted={ctx.playerDraftStarted}
          isAdmin={isAdmin}
          singleDevice={md.singleDevice}
          left={left}
        />
      </>
    );
  } else if (playerDraft) {
    const data = await loadPlayerDraft(db, ctx);
    const first = other(md.thesisStarter!);
    turn = locked || data.picks.length >= 10 ? null : snakeTurn(first, data.picks.length + 1);
    content = (
      <>
        {data.picks.length === 0 && recent(md.playerDraftStartedAt) && (
          <DraftIntro kind="spieler" starter={first} id={`${md.id}-spieler-${md.playerDraftStartedAt}`} />
        )}
        <PlayerDraftBoard
          matchdayId={md.id}
          me={me?.slot ?? null}
          first={first}
          knight={md.knightCategory}
          players={data.players}
          clubs={data.clubs}
          initialPicks={data.picks}
          limit={data.limit}
          locked={locked}
          isAdmin={isAdmin}
          singleDevice={md.singleDevice}
          left={left}
          pawns={pawns}
          thesisItems={items}
        />
      </>
    );
  } else if (phase === "vorbereitung") {
    content = (
      <MatchdayGrid
        left={left}
        board={
          <ShowPrep
            matchdayId={md.id}
            me={me?.slot ?? null}
            thesesCount={ctx.theses.length}
            questionValue={md.questionValue}
            knightCategory={md.knightCategory}
            thesisStarter={md.thesisStarter}
            open={ctx.prepOpen}
          />
        }
        right={<ThesesBox items={items} title="Die Thesen" hint={ctx.theses.length < 12 ? `Bent trägt die Thesen ein (${ctx.theses.length} von 12).` : undefined} />}
      />
    );
  } else {
    content = <FieldView ctx={ctx} ev={ev} left={left} items={items} pawns={pawns} editor={editor} focus={focus} />;
  }

  return (
    <>
      <MatchdayLive matchdayId={md.id} boardHandlesPicks={thesisDraft || playerDraft} />
      <TurnScope initial={turn}>
        <FocusScope>
        <MatchdayBar number={number} phase={phase} r={r} deadline={ctx.deadline} now={ctx.now} retro={closed} tools={tools} />
        {content}
        {closed && <RetroOverlay view={retroView(md.id, r, ev)} />}
        </FocusScope>
      </TurnScope>
    </>
  );
}

/** Alle Thesen für die Box rechts, gesetzte mit Feld, Spielerfarbe und Punkten */
function thesisItems(ctx: MatchdayContext, r: MatchdayResult, q: QuestionValue | null, label: (matchId: number | null) => string): ThesisItem[] {
  const byThesis = new Map((["bent", "bjoern"] as const).flatMap((m) => r[m].theses.map((t) => [t.thesisId, { m, t }] as const)));
  return ctx.theses.map((t) => {
    const set = byThesis.get(t.id);
    return {
      id: t.id,
      label: label(t.match_id),
      text: t.text,
      owner: set?.m ?? null,
      field: set ? fieldLabel(set.t.field, q) : undefined,
      points: set?.t.points != null ? signed(set.t.points) : undefined,
    };
  });
}

/** Bauernreihe pro Spieler in Feld-Reihenfolge (null = noch frei) */
function pawnRows(r: MatchdayResult, theses: Map<number, { text: string; label: string }>, q: QuestionValue | null): Record<Manager, Record<string, PawnData>> {
  const out = { bent: {}, bjoern: {} } as Record<Manager, Record<string, PawnData>>;
  for (const m of ["bent", "bjoern"] as const) {
    for (const t of r[m].theses) {
      const info = theses.get(t.thesisId);
      out[m][t.field] = {
        field: fieldLabel(t.field, q),
        text: info?.text ?? t.text,
        tag: info?.label ?? "",
        points: t.points != null ? signed(t.points) : undefined,
        tone: t.outcome === null ? undefined : t.outcome ? "hit" : "miss",
      };
    }
  }
  return out;
}

function retroView(matchdayId: number, r: MatchdayResult, ev: NonNullable<Awaited<ReturnType<typeof loadEvaluation>>>): RetroView {
  const retro = retroSummary(r, ev.season);
  const playerView = (p: { owner: Manager; playerId: number; piece: Piece; points: number } | null) => {
    if (!p) return null;
    const info = ev.players.get(p.playerId);
    return { owner: p.owner, name: info?.shortName ?? `Spieler #${p.playerId}`, piece: PIECE_NAME[p.piece], club: info?.club?.code ?? null, photoUrl: info?.photoUrl ?? null, points: p.points };
  };
  const thesisView = (t: Retro["bestThesis"]) =>
    t ? { owner: t.owner, field: fieldLabel(t.field, r.questionValue ?? null), text: ev.theses.get(t.thesisId)?.text ?? t.text, points: t.points } : null;
  return {
    matchdayId,
    number: r.number,
    retro,
    best: playerView(retro.best),
    flop: playerView(retro.flop),
    bestThesis: thesisView(retro.bestThesis),
    worstThesis: thesisView(retro.worstThesis),
  };
}

type Retro = ReturnType<typeof retroSummary>;

async function loadThesisPicks(db: SupabaseClient, matchdayId: number): Promise<DraftPick[]> {
  const { data } = await db.from("thesis_picks").select("pick_no, manager, field, thesis_id").eq("matchday_id", matchdayId).order("pick_no");
  return (data ?? []).map((p) => ({ pickNo: p.pick_no, manager: p.manager, field: p.field, thesisId: p.thesis_id }));
}

async function loadPlayerDraft(db: SupabaseClient, ctx: MatchdayContext) {
  const md = ctx.matchday;
  const [squad, clubsRes, picksRes, usageRes, seasonRes] = await Promise.all([
    db
      .from("squad_memberships")
      .select("player_id, club_id, position, shirt_number, players(full_name, short_name, photo_url)")
      .eq("season_id", ctx.season.id)
      .eq("is_active", true)
      .limit(3000),
    db.from("season_clubs").select("clubs(id, code, short_name, color_primary, color_secondary, logo_url)").eq("season_id", ctx.season.id),
    db.from("player_picks").select("pick_no, manager, piece, player_id").eq("matchday_id", md.id).order("pick_no"),
    // Einsätze an anderen Spieltagen dieser Saison (für das 3er-Limit)
    db.from("player_picks").select("manager, player_id, matchdays!inner(season_id)").eq("matchdays.season_id", ctx.season.id).neq("matchday_id", md.id).limit(5000),
    db.from("seasons").select("rules").eq("id", ctx.season.id).single(),
  ]);
  if (squad.error) throw new Error(`Datenbank: ${squad.error.message}`);

  type SquadRow = { player_id: number; club_id: number; position: Position; shirt_number: number | null; players: { full_name: string; short_name: string; photo_url: string | null } };
  type ClubRow = { clubs: { id: number; code: string; short_name: string; color_primary: string; color_secondary: string; logo_url: string | null } };
  const clubs: DraftClub[] = ((clubsRes.data ?? []) as unknown as ClubRow[])
    .map(({ clubs: c }) => ({ id: c.id, code: c.code, name: c.short_name, primary: c.color_primary, secondary: c.color_secondary, logoUrl: ownLogoUrl(c.logo_url) }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));

  // Gegner dieses Spieltags pro Verein
  const opponent = new Map<number, string>();
  for (const m of ctx.matches) {
    opponent.set(m.home.id, `gegen ${m.away.code}`);
    opponent.set(m.away.id, `bei ${m.home.code}`);
  }
  const usage = new Map<number, { bent: number; bjoern: number }>();
  for (const u of (usageRes.data ?? []) as { manager: "bent" | "bjoern"; player_id: number }[]) {
    const x = usage.get(u.player_id) ?? { bent: 0, bjoern: 0 };
    x[u.manager]++;
    usage.set(u.player_id, x);
  }
  const players: DraftPlayer[] = ((squad.data ?? []) as unknown as SquadRow[]).map((r) => ({
    id: r.player_id,
    name: r.players.full_name,
    shortName: r.players.short_name,
    photoUrl: ownPhotoUrl(r.players.photo_url),
    clubId: r.club_id,
    position: r.position,
    number: r.shirt_number,
    used: usage.get(r.player_id) ?? { bent: 0, bjoern: 0 },
    opponent: opponent.get(r.club_id) ?? "spielt nicht",
  }));
  const picks: PlayerPick[] = ((picksRes.data ?? []) as { pick_no: number; manager: "bent" | "bjoern"; piece: string; player_id: number }[]).map((p) => ({
    pickNo: p.pick_no,
    manager: p.manager,
    piece: p.piece as Piece,
    playerId: p.player_id,
  }));
  const limit = Number((seasonRes.data?.rules as { saisonlimit?: number } | null)?.saisonlimit ?? 3);
  return { players, clubs, picks, limit };
}
