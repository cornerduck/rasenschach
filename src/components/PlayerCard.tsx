"use client";

import { useState, type ReactNode } from "react";
import type { KnightCategory, Piece } from "@/lib/scoring/types";
import { Jersey } from "./Jersey";
import { PieceInfo } from "./PieceInfo";

type Manager = "bent" | "bjoern";

const PIECE_NAME: Record<Piece, string> = { turm: "Turm", laeufer: "Läufer", springer: "Springer", dame: "Dame", koenig: "König" };
/** Schachfiguren als Text (mit Textdarstellung statt Emoji) */
const GLYPH: Record<Piece, string> = { turm: "♜︎", laeufer: "♝︎", springer: "♞︎", dame: "♛︎", koenig: "♚︎" };

/** Rundes Figur-Symbol */
export function PieceBadge({ piece, owner, size = "md" }: { piece: Piece; owner: Manager; size?: "md" | "lg" }) {
  return (
    <span className={`pcard-piece piece-${owner} size-${size}`} role="img" aria-label={PIECE_NAME[piece]} title={PIECE_NAME[piece]}>
      {GLYPH[piece]}
    </span>
  );
}

/**
 * Spielerkarte im Hochformat (3:4): Bild randlos und kartenfüllend (ohne Foto Trikot mit
 * Rückennummer), Rahmen in Spielerfarbe, oben links die Figur, oben rechts (i) mit den
 * Punkteregeln, unten eine dunkle Leiste mit Name, Verein, Figur und Punkten.
 */
export function PlayerCard({
  owner,
  piece,
  knight,
  name,
  clubCode,
  logo,
  photoUrl,
  primary,
  secondary,
  number,
  points,
  pointsTone = "zero",
  pointsNote,
  detail,
  info = true,
}: {
  owner: Manager;
  piece: Piece;
  knight: KnightCategory | null;
  name: string;
  clubCode?: string | null;
  logo?: ReactNode;
  photoUrl: string | null;
  primary: string;
  secondary: string;
  number: number | null;
  /** „+5“, „–“ oder z. B. „2/3“ im Draft */
  points?: string;
  pointsTone?: "plus" | "minus" | "zero";
  /** z. B. „vorl.“ oder „final“ */
  pointsNote?: string;
  /** kleine Zeile in der Leiste, z. B. Punkteaufschlüsselung */
  detail?: string;
  /** (i) anzeigen (in Knöpfen nicht, dort wäre ein Knopf im Knopf) */
  info?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const photo = photoUrl && !broken;
  return (
    <div className={`pcard pcard-${owner}`}>
      <div className="pcard-media" style={photo ? undefined : { background: `linear-gradient(160deg, ${primary}, color-mix(in srgb, ${primary} 45%, #0b0d0c))` }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
        ) : (
          <span className="pcard-jersey">
            <Jersey primary={primary} secondary={secondary} number={number} width={80} />
          </span>
        )}
      </div>
      <PieceBadge piece={piece} owner={owner} />
      {info && (
        <span className="pcard-info">
          <PieceInfo piece={piece} knight={knight} />
        </span>
      )}
      <div className="pcard-bar">
        <div className="pcard-bar-main">
          <span className="pcard-name">{name}</span>
          <span className="pcard-meta">
            {logo}
            {clubCode && <span>{clubCode}</span>}
            <span aria-hidden="true">·</span>
            <span>{PIECE_NAME[piece]}</span>
          </span>
          {detail && <span className="pcard-detail">{detail}</span>}
        </div>
        {points !== undefined && (
          <span className={`pcard-pts is-${pointsTone}`}>
            {points}
            {pointsNote && <small>{pointsNote}</small>}
          </span>
        )}
      </div>
    </div>
  );
}

/** Leeres Feld: dezenter Platzhalter mit Figur-Symbol */
export function PlayerCardEmpty({ owner, piece, knight, label, info = true, children }: { owner: Manager; piece: Piece; knight: KnightCategory | null; label?: string; info?: boolean; children?: ReactNode }) {
  return (
    <div className={`pcard pcard-empty pcard-${owner}`}>
      <PieceBadge piece={piece} owner={owner} size="lg" />
      <span className="pcard-empty-name">{PIECE_NAME[piece]}</span>
      {label && <span className="pcard-empty-label">{label}</span>}
      {children}
      {info && (
        <span className="pcard-info">
          <PieceInfo piece={piece} knight={knight} />
        </span>
      )}
    </div>
  );
}
