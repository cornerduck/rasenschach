"use client";

import { useEffect, useId, useRef, useState } from "react";
import { findPlayers, type PlayerHit } from "@/app/spieltag/[nummer]/actions";
import { ClubLogo } from "./ClubLogo";

/**
 * Suchfeld mit Vorschlägen aus der Spielerdatenbank (ab 2 Buchstaben, ohne Akzente und
 * Groß-/Kleinschreibung). Auswahl per Klick oder Pfeiltasten und Enter. Darunter der Notfall:
 * als freien Namen eintragen.
 */
export function PlayerSearch({
  seasonId,
  onPick,
  onFreeName,
  disabled,
  autoFocus,
}: {
  seasonId: number;
  onPick: (p: PlayerHit) => void;
  onFreeName: (name: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PlayerHit[]>([]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  const listId = useId();

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) return;
    const n = ++seq.current;
    const t = setTimeout(async () => {
      setLoading(true);
      const res = await findPlayers(seasonId, query);
      if (n !== seq.current) return;
      setHits(res);
      setActive(0);
      setLoading(false);
    }, 150);
    return () => clearTimeout(t);
  }, [q, seasonId]);

  const short = q.trim().length < 2;
  const shown = short ? [] : hits;
  const pick = (p: PlayerHit) => {
    onPick(p);
    setQ("");
    setHits([]);
    setOpen(false);
  };

  return (
    <div className="psearch">
      <input
        className="input input-small"
        role="combobox"
        aria-expanded={open && shown.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && shown[active] ? `${listId}-${shown[active].id}` : undefined}
        placeholder="Spieler suchen …"
        value={q}
        disabled={disabled}
        autoFocus={autoFocus}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && shown.length) {
            e.preventDefault();
            setOpen(true);
            setActive((a) => (a + 1) % shown.length);
          } else if (e.key === "ArrowUp" && shown.length) {
            e.preventDefault();
            setActive((a) => (a - 1 + shown.length) % shown.length);
          } else if (e.key === "Enter") {
            // Enter wählt den markierten Vorschlag, statt das Formular abzuschicken
            e.preventDefault();
            if (open && shown[active]) pick(shown[active]);
          } else if (e.key === "Escape" && open && q) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
        aria-label="Spieler suchen"
      />
      {open && !short && (
        <ul className="psearch-list" id={listId} role="listbox">
          {shown.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${p.id}`}
              role="option"
              aria-selected={i === active}
              className={`psearch-item${i === active ? " is-active" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="psearch-photo">
                {p.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.photoUrl} alt="" loading="lazy" />
                ) : (
                  <span aria-hidden="true">{p.name.charAt(0)}</span>
                )}
              </span>
              <span className="psearch-name">{p.name}</span>
              <span className="psearch-club">
                <ClubLogo club={p.club} size={14} decorative fallback="dot" /> {p.club.name}
              </span>
              <span className="psearch-pos">{p.position}</span>
            </li>
          ))}
          {!loading && shown.length === 0 && <li className="psearch-empty">Kein Spieler gefunden.</li>}
          <li className="psearch-free">
            <button
              type="button"
              className="link-btn"
              onMouseDown={(e) => {
                e.preventDefault();
                onFreeName(q.trim());
              }}
            >
              Nicht in der Liste? „{q.trim()}“ als freien Namen eintragen
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
