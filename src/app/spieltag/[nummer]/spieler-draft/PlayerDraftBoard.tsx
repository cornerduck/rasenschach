"use client";

import { useCallback, useDeferredValue, useMemo, useState, useTransition, type DragEvent, type ReactNode } from "react";
import { ClubLogo } from "@/components/ClubLogo";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { normalizeName } from "@/lib/roster/names";
import { picksInARow, snakeTurn } from "@/lib/scoring/assemble";
import type { KnightCategory, Piece } from "@/lib/scoring/types";
import { createClient } from "@/lib/supabase/client";
import { useRealtime } from "@/lib/supabase/realtime";
import { PIECE_LABEL, PIECE_ORDER, POSITION_LABEL, POSITION_ORDER, type Position } from "@/lib/ui/pieces";
import { PieceBadge, PlayerCard, PlayerCardEmpty } from "@/components/PlayerCard";
import { BoardMiddle, ChessBoard } from "@/components/board/ChessBoard";
import { DraftOrder } from "@/components/board/DraftOrder";
import { MatchdayGrid } from "@/components/board/MatchdayGrid";
import { ThesesBox, type ThesisItem } from "@/components/board/ThesesBox";
import { fieldLabel, ThesisPawn } from "@/components/board/ThesisPawn";
import { useReportTurn } from "@/components/board/TurnScope";
import { THESIS_FIELD_ORDER } from "@/lib/scoring/theses";
import { draftActor } from "@/lib/matchday/single-device";
import type { PawnData } from "@/app/spieltag/[nummer]/MatchdayView";
import { makePlayerPick } from "@/app/spieltag/[nummer]/actions";

type Manager = "bent" | "bjoern";

export interface DraftClub {
  id: number;
  code: string;
  name: string;
  primary: string;
  secondary: string;
  /** Logo im eigenen Speicher, sonst null (dann Kürzel in Vereinsfarbe) */
  logoUrl: string | null;
}

export interface DraftPlayer {
  id: number;
  name: string;
  shortName: string;
  photoUrl: string | null;
  clubId: number;
  position: Position;
  number: number | null;
  /** Einsätze an anderen Spieltagen dieser Saison */
  used: Record<Manager, number>;
  /** "gegen SVW" / "bei FCB" */
  opponent: string;
}

export interface PlayerPick {
  pickNo: number;
  manager: Manager;
  piece: Piece;
  playerId: number;
}

const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };
const otherOf = (m: Manager): Manager => (m === "bent" ? "bjoern" : "bent");
const MAX_LIST = 80;

/** Warum darf ich diesen Spieler gerade nicht nehmen? null = frei */
function blockReason(p: DraftPlayer, me: Manager | null, takenBy: Manager | undefined, limit: number): string | null {
  if (takenBy) return takenBy === me ? "gesetzt" : `bei ${NAME[takenBy]}`;
  if (me && p.used[me] >= limit) return `${p.used[me]}/${limit} eingesetzt`;
  return null;
}

export function PlayerDraftBoard({
  matchdayId,
  me,
  first,
  knight,
  players,
  clubs,
  initialPicks,
  limit,
  locked,
  isAdmin = false,
  singleDevice = false,
  left,
  pawns,
  thesisItems,
}: {
  matchdayId: number;
  me: Manager | null;
  /** beginnt den Spieler-Draft (hat den Thesen-Draft nicht begonnen) */
  first: Manager;
  knight: KnightCategory | null;
  players: DraftPlayer[];
  clubs: DraftClub[];
  initialPicks: PlayerPick[];
  limit: number;
  locked: boolean;
  isAdmin?: boolean;
  /** Ein-Gerät-Modus: der Admin zieht für den, der dran ist */
  singleDevice?: boolean;
  /** linke Spalte (Partien/Tabelle), vom Server */
  left: ReactNode;
  /** gesetzte Thesen für die Bauernreihe */
  pawns: Record<Manager, Record<string, PawnData>>;
  /** Thesen-Box, wenn an diesem Gerät gerade niemand setzt */
  thesisItems: ThesisItem[];
}) {
  const [picks, setPicks] = useState<PlayerPick[]>(initialPicks);
  const [selPlayer, setSelPlayer] = useState<number | null>(null);
  const [selPiece, setSelPiece] = useState<Piece | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [dragging, setDragging] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<Piece | null>(null);
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState<Position | null>(null);
  const [clubFilter, setClubFilter] = useState<number | null>(null);
  const deferredQuery = useDeferredValue(query);

  const addPicks = useCallback((list: PlayerPick[]) => {
    setPicks((prev) => {
      const byNo = new Map(prev.map((p) => [p.pickNo, p]));
      for (const p of list) byNo.set(p.pickNo, p);
      return [...byNo.values()].sort((a, b) => a.pickNo - b.pickNo);
    });
  }, []);

  // Live: neue Züge per Realtime; beim (Wieder-)Verbinden einmal komplett nachladen.
  // Zurücksetzen erledigt MatchdayLive.
  const loadPicks = useCallback(async () => {
    const { data } = await createClient().from("player_picks").select("pick_no, manager, piece, player_id").eq("matchday_id", matchdayId);
    if (data) setPicks(data.map((p) => ({ pickNo: p.pick_no, manager: p.manager, piece: p.piece, playerId: p.player_id })).sort((a, b) => a.pickNo - b.pickNo));
  }, [matchdayId]);
  useRealtime(
    `spieler-draft-${matchdayId}`,
    [{ table: "player_picks", event: "INSERT", filter: `matchday_id=eq.${matchdayId}` }],
    (_table, payload) => {
      const p = payload.new as { pick_no: number; manager: Manager; piece: Piece; player_id: number };
      addPicks([{ pickNo: p.pick_no, manager: p.manager, piece: p.piece, playerId: p.player_id }]);
    },
    loadPicks,
  );

  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const clubById = useMemo(() => new Map(clubs.map((c) => [c.id, c])), [clubs]);
  const takenBy = new Map(picks.map((p) => [p.playerId, p.manager]));

  const next = picks.length + 1;
  const done = picks.length >= 10;
  const turn: Manager | null = done || locked ? null : snakeTurn(first, next);
  const inARow = turn ? picksInARow(next) : 0;
  useReportTurn(turn);
  // Wer zieht an diesem Gerät? Im Ein-Gerät-Modus der, der laut Reihenfolge dran ist
  const actor = draftActor({ mySlot: me, isAdmin, singleDevice }, turn);
  const myTurn = !!actor && turn === actor && !locked;
  // Aus wessen Sicht zeigt die Liste Einsätze und 3er-Limit?
  const viewer = actor ?? me;
  const slot = (m: Manager, piece: Piece) => picks.find((p) => p.manager === m && p.piece === piece);

  // Ist diese Kombination erlaubt? (gleiche Regeln wie in der Datenbank, damit man es sofort sieht)
  const fits = (playerId: number | null, piece: Piece | null) => {
    if (playerId === null || piece === null) return true;
    const p = playerById.get(playerId);
    return !(piece === "turm" && p?.position !== "TW");
  };

  // Spielerliste: Suche, Position, Verein
  const filtered = useMemo(() => {
    const q = normalizeName(deferredQuery);
    const posRank = (p: Position) => POSITION_ORDER.indexOf(p);
    return players
      .filter((p) => {
        if (position && p.position !== position) return false;
        if (clubFilter && p.clubId !== clubFilter) return false;
        if (!q) return true;
        const c = clubById.get(p.clubId);
        const hay = normalizeName(`${p.name} ${p.shortName} ${c?.code ?? ""} ${c?.name ?? ""}`);
        return q.split(" ").every((t) => hay.includes(t));
      })
      .sort(
        (a, b) =>
          (clubById.get(a.clubId)?.name ?? "").localeCompare(clubById.get(b.clubId)?.name ?? "", "de") ||
          posRank(a.position) - posRank(b.position) ||
          (a.number ?? 100) - (b.number ?? 100) ||
          a.name.localeCompare(b.name, "de"),
      );
  }, [players, deferredQuery, position, clubFilter, clubById]);
  const shown = filtered.slice(0, MAX_LIST);

  const place = () => {
    if (selPlayer === null || selPiece === null || !myTurn) return;
    const playerId = selPlayer;
    const piece = selPiece;
    if (takenBy.has(playerId) || slot(actor!, piece) || !fits(playerId, piece)) return;
    const by = actor!;
    startTransition(async () => {
      setError(null);
      const res = await makePlayerPick(matchdayId, piece, playerId);
      if (res.ok) {
        addPicks([{ pickNo: next, manager: by, piece, playerId }]);
        setSelPlayer(null);
        setSelPiece(null);
      } else setError(res.error);
    });
  };

  const choosePlayer = (id: number) => {
    setError(null);
    if (selPlayer === id) return setSelPlayer(null);
    setSelPlayer(id);
    if (!fits(id, selPiece)) setSelPiece(null); // Feldspieler gewählt, Turm war markiert
  };
  const choosePiece = (piece: Piece) => {
    setError(null);
    if (selPiece === piece) return setSelPiece(null);
    setSelPiece(piece);
    if (!fits(selPlayer, piece)) setSelPlayer(null);
  };

  // Drag-and-drop: Spieler aus der Liste auf eine freie eigene Figur ziehen (danach bestätigen)
  const onDragStart = (e: DragEvent, id: number) => {
    e.dataTransfer.setData("text/plain", String(id));
    e.dataTransfer.effectAllowed = "move";
    setDragging(id);
    setSelPlayer(id);
  };
  const onDragEnd = () => {
    setDragging(null);
    setDropTarget(null);
  };
  const dropProps = (piece: Piece) => ({
    onDragOver: (e: DragEvent) => {
      if (dragging === null || !fits(dragging, piece)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (dropTarget !== piece) setDropTarget(piece);
    },
    onDragLeave: () => setDropTarget((t) => (t === piece ? null : t)),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const id = Number(e.dataTransfer.getData("text/plain")) || dragging;
      setDragging(null);
      setDropTarget(null);
      if (id && fits(id, piece)) {
        setSelPlayer(id);
        setSelPiece(piece);
      }
    },
  });

  // Spielerbild rund, sonst Trikot mit Rückennummer
  const kit = (p: DraftPlayer, size: number, jerseyWidth: number, label = true) => {
    const c = clubById.get(p.clubId);
    return (
      <PlayerAvatar
        photoUrl={p.photoUrl}
        primary={c?.primary ?? "#2A312E"}
        secondary={c?.secondary ?? "#ECEFED"}
        number={p.number}
        size={size}
        jerseyWidth={jerseyWidth}
        label={label}
      />
    );
  };

  // Spielerkarte im Hochformat; im Draft statt Punkten das 3er-Limit
  const cardBody = (p: DraftPlayer, owner: Manager, piece: Piece, info = true) => {
    const c = clubById.get(p.clubId);
    return (
      <PlayerCard
        owner={owner}
        piece={piece}
        knight={knight}
        name={p.shortName}
        clubCode={c?.code}
        logo={c ? <ClubLogo club={c} size={14} decorative fallback="dot" /> : null}
        photoUrl={p.photoUrl}
        primary={c?.primary ?? "#2A312E"}
        secondary={c?.secondary ?? "#ECEFED"}
        number={p.number}
        points={`${p.used[owner] + 1}/${limit}`}
        detail={p.position}
        info={info}
      />
    );
  };

  const playerSlot = (m: Manager, piece: Piece) => {
    const pick = slot(m, piece);
    if (pick) {
      const p = playerById.get(pick.playerId);
      return p ? (
        <div key={piece} className="pcard-slot">
          {cardBody(p, m, piece)}
        </div>
      ) : (
        <PlayerCardEmpty key={piece} owner={m} piece={piece} knight={knight} label={`Spieler #${pick.playerId}`} />
      );
    }
    if (m === actor && myTurn) {
      const preview = selPiece === piece && selPlayer !== null ? playerById.get(selPlayer) : null;
      const allowed = fits(selPlayer ?? dragging, piece);
      return (
        <button
          key={piece}
          type="button"
          className={`draft-empty player-empty empty-${m} is-mine is-pulse ${selPiece === piece ? "is-selected" : ""} ${dragging !== null && allowed ? "is-droppable" : ""} ${dropTarget === piece ? "is-drop" : ""} ${preview ? "has-preview" : ""} ${!allowed ? "is-blocked" : ""}`}
          aria-label={`${PIECE_LABEL[piece]} wählen${piece === "turm" ? " (nur Torhüter)" : ""}`}
          aria-pressed={selPiece === piece}
          disabled={!allowed}
          title={!allowed ? "Auf den Turm dürfen nur Torhüter" : undefined}
          onClick={() => choosePiece(piece)}
          {...dropProps(piece)}
        >
          {preview ? (
            cardBody(preview, m, piece, false)
          ) : (
            <>
              <PieceBadge piece={piece} owner={m} size="lg" />
              <span className="pcard-empty-name">{PIECE_LABEL[piece]}</span>
              <span className="empty-hint">{piece === "turm" ? "nur Torhüter" : "frei"}</span>
            </>
          )}
        </button>
      );
    }
    return <PlayerCardEmpty key={piece} owner={m} piece={piece} knight={knight} label={locked ? "nicht gesetzt" : undefined} pulse={turn === m} />;
  };

  const pawn = (m: Manager, f: (typeof THESIS_FIELD_ORDER)[number]) => {
    const t = pawns[m][f];
    return t ? <ThesisPawn key={f} owner={m} field={t.field} text={t.text} tag={t.tag} /> : <ThesisPawn key={f} owner={m} field={fieldLabel(f, null)} empty />;
  };

  const sel = selPlayer !== null ? playerById.get(selPlayer) : null;
  // Spielerliste nur, wenn an diesem Gerät gerade jemand setzen darf; sonst die Thesen
  const showPool = myTurn;

  const middle = (
    <BoardMiddle>
      {myTurn && (selPlayer !== null || selPiece !== null) ? (
        <span className="mid-place">
          <span className="mid-place-text">
            {sel && selPiece ? (
              <>
                <b>{sel.name}</b> als <b>{PIECE_LABEL[selPiece]}</b>
              </>
            ) : sel ? (
              `${sel.shortName}: jetzt eine freie Figur wählen${sel.position !== "TW" ? " (nicht den Turm)" : ""}`
            ) : (
              `Jetzt rechts einen Spieler für ${PIECE_LABEL[selPiece!]} wählen${selPiece === "turm" ? " (nur Torhüter)" : ""}`
            )}
          </span>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => { setSelPlayer(null); setSelPiece(null); }}>
            Abbrechen
          </button>
          <button type="button" className={`btn btn-small btn-${actor}`} disabled={pending || selPlayer === null || selPiece === null} onClick={place}>
            {pending ? "Setze …" : "Setzen"}
          </button>
        </span>
      ) : error ? (
        <span className="error-text" role="alert">{error}</span>
      ) : (
        <DraftOrder first={first} done={picks.length} turn={turn} inARow={inARow} note={done ? "Alle Spieler gesetzt · warten auf den Anstoß" : locked ? "Deadline vorbei, Draft gesperrt" : undefined} />
      )}
    </BoardMiddle>
  );

  const board = (
    <ChessBoard
      players={{ bent: PIECE_ORDER.map((piece) => playerSlot("bent", piece)), bjoern: PIECE_ORDER.map((piece) => playerSlot("bjoern", piece)) }}
      theses={{ bent: THESIS_FIELD_ORDER.map((f) => pawn("bent", f)), bjoern: THESIS_FIELD_ORDER.map((f) => pawn("bjoern", f)) }}
      middle={middle}
      focus="players"
    />
  );

  const right = showPool ? (
        <section className="side-box player-pool" aria-label="Spieler wählen">
          <header className="side-box-head">
            <h2 className="side-box-title">Spieler für {NAME[actor!]}</h2>
            <span className="side-box-count">{filtered.length} Spieler</span>
          </header>
          <div className="side-box-body pool-body">
          <label className="field">
            Suche
            <input
              className="input"
              type="search"
              placeholder="Name oder Verein"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
          </label>
          <div className="filter-chips" role="group" aria-label="Position">
            <button type="button" className={`filter-chip ${position === null ? "is-active" : ""}`} aria-pressed={position === null} onClick={() => setPosition(null)}>
              Alle
            </button>
            {POSITION_ORDER.map((p) => (
              <button key={p} type="button" className={`filter-chip ${position === p ? "is-active" : ""}`} aria-pressed={position === p} onClick={() => setPosition(position === p ? null : p)}>
                {POSITION_LABEL[p]}
              </button>
            ))}
          </div>
          <div className="club-filter" role="group" aria-label="Verein">
            <span className="field-label">Verein</span>
            <div className="club-filter-grid">
              <button
                type="button"
                className={`club-chip club-chip-all ${clubFilter === null ? "is-active" : ""}`}
                aria-pressed={clubFilter === null}
                onClick={() => setClubFilter(null)}
              >
                Alle
              </button>
              {clubs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`club-chip ${clubFilter === c.id ? "is-active" : ""}`}
                  aria-pressed={clubFilter === c.id}
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => setClubFilter(clubFilter === c.id ? null : c.id)}
                >
                  <ClubLogo club={c} size={22} decorative />
                </button>
              ))}
            </div>
          </div>

          <div className="pp-list">
            {shown.map((p) => {
              const c = clubById.get(p.clubId);
              const blocked = blockReason(p, viewer, takenBy.get(p.id), limit);
              const wrongForPiece = !fits(p.id, selPiece);
              const disabled = !myTurn || !!blocked || wrongForPiece;
              const usage = viewer ? `${singleDevice && viewer !== me ? `${NAME[viewer]}: ` : ""}${p.used[viewer]}/${limit} eingesetzt` : "";
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`pp-item ${selPlayer === p.id ? `is-selected sel-${actor}` : ""} ${dragging === p.id ? "is-dragging" : ""} ${blocked || wrongForPiece ? "is-blocked" : ""}`}
                  disabled={disabled}
                  draggable={!disabled}
                  onDragStart={(e) => onDragStart(e, p.id)}
                  onDragEnd={onDragEnd}
                  aria-pressed={selPlayer === p.id}
                  onClick={() => choosePlayer(p.id)}
                >
                  {kit(p, 30, 30, false)}
                  <span className="pp-text">
                    <span className="pp-name">{p.name}</span>
                    <span className="pp-meta with-logo">
                      {c && <ClubLogo club={c} size={14} decorative fallback="dot" />}
                      {p.position} · {c?.name} · {p.opponent}
                    </span>
                  </span>
                  <span
                    className={`pp-usage ${blocked === "gesetzt" ? `use-${viewer}` : blocked?.startsWith("bei ") ? `use-${otherOf(viewer ?? "bent")}` : blocked ? "use-limit" : ""}`}
                    title={blocked && !blocked.startsWith("bei") && blocked !== "gesetzt" ? "Saisonlimit erreicht" : viewer ? `So oft hat ${NAME[viewer]} ihn diese Saison schon eingesetzt` : undefined}
                  >
                    {blocked ?? usage}
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && <span className="faint">Kein Spieler passt zur Suche.</span>}
            {filtered.length > MAX_LIST && (
              <span className="faint" style={{ fontSize: 12, paddingTop: 8 }}>
                … und {filtered.length - MAX_LIST} weitere. Suche oder Filter verfeinern.
              </span>
            )}
          </div>
          </div>
        </section>
  ) : (
    <ThesesBox items={thesisItems} hint={me ? `${NAME[turn ?? first]} setzt gerade einen Spieler.` : "Nur Bent und Björn können setzen."} />
  );

  return <MatchdayGrid left={left} board={board} right={right} />;
}
