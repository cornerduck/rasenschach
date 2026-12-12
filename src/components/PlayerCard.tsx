"use client";

import { useState, type ReactNode } from "react";
import type { KnightCategory, Piece } from "@/lib/scoring/types";
import { cardName, nameSizeClass } from "@/lib/ui/board-text";
import { PIECE_NAME } from "@/lib/ui/pieces";
import { Jersey } from "./Jersey";
import { PieceInfo } from "./PieceInfo";

type Manager = "bent" | "bjoern";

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
 * Spielerkarte im Hochformat (3:4): oben das Bild (ohne Foto Trikot mit Rückennummer),
 * darunter ein eigener Streifen in Spielerfarbe mit Name, Verein und Punkten. Auf dem Bild
 * nur oben links die Figur und oben rechts das (i) mit den Punkteregeln.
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
  /** „+5“, „–“; im Draft z. B. „1/3“ */
  points?: string;
  /** z. B. „vorl.“ oder „final“ */
  pointsNote?: string;
  /** kurze Zusatzzeile im Streifen (Punkteaufschlüsselung, Position) */
  detail?: string;
  /** (i) anzeigen (in Knöpfen nicht, dort wäre ein Knopf im Knopf) */
  info?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const photo = photoUrl && !broken;
  return (
    <div className={`pcard pcard-${owner}`} title={detail ? `${name}: ${detail}` : name}>
      <div className="pcard-media" style={photo ? undefined : { background: `linear-gradient(160deg, ${primary}, color-mix(in srgb, ${primary} 45%, #0b0d0c))` }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
        ) : (
          <span className="pcard-jersey">
            <Jersey primary={primary} secondary={secondary} number={number} width={80} />
          </span>
        )}
        <PieceBadge piece={piece} owner={owner} />
        {info && (
          <span className="pcard-info">
            <PieceInfo piece={piece} knight={knight} />
          </span>
        )}
      </div>
      <div className="pcard-strip">
        <div className="pcard-strip-main">
          <span className={`pcard-name${nameSizeClass(cardName(name))}`}>{cardName(name)}</span>
          <span className="pcard-meta">
            {logo}
            {clubCode && <span>{clubCode}</span>}
            {detail && <span className="pcard-detail">· {detail}</span>}
          </span>
        </div>
        {points !== undefined && (
          <span className="pcard-pts">
            {points}
            {pointsNote && <small>{pointsNote}</small>}
          </span>
        )}
      </div>
    </div>
  );
}

/** Leeres Feld: dezenter Platzhalter mit Figur-Symbol; pulsiert, wenn dieser Spieler am Zug ist */
export function PlayerCardEmpty({
  owner,
  piece,
  knight,
  label,
  info = true,
  pulse = false,
  children,
}: {
  owner: Manager;
  piece: Piece;
  knight: KnightCategory | null;
  label?: string;
  info?: boolean;
  pulse?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`pcard pcard-empty pcard-${owner}${pulse ? " is-pulse" : ""}`}>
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
