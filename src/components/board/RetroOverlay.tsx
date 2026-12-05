"use client";

import { useEffect, useRef, useState } from "react";
import type { Retro } from "@/lib/matchday/retro";

type Manager = "bent" | "bjoern";
const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };
const OPEN_EVENT = "rasenschach:rueckblick";
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");

export interface RetroPlayerView {
  owner: Manager;
  name: string;
  piece: string;
  club: string | null;
  photoUrl: string | null;
  points: number;
}
export interface RetroThesisView {
  owner: Manager;
  field: string;
  text: string;
  points: number;
}
export interface RetroView {
  matchdayId: number;
  number: number;
  retro: Retro;
  best: RetroPlayerView | null;
  flop: RetroPlayerView | null;
  bestThesis: RetroThesisView | null;
  worstThesis: RetroThesisView | null;
}

/** Knopf in der Kopfzeile: Rückblick (wieder) öffnen */
export function RetroButton() {
  return (
    <button type="button" className="btn btn-ghost btn-small" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
      Rückblick
    </button>
  );
}

/**
 * Rückblick nach dem Abschließen: erscheint einmal pro Gerät von selbst, danach über den
 * Knopf „Rückblick“ in der Kopfzeile. „Als Bild speichern“ lädt die Karte als PNG herunter.
 */
export function RetroOverlay({ view }: { view: RetroView }) {
  const key = `rueckblick-gesehen-${view.matchdayId}`;
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    let auto: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!localStorage.getItem(key)) auto = setTimeout(show, 0);
    } catch {
      /* ohne Speicher einfach nicht automatisch öffnen */
    }
    return () => {
      window.removeEventListener(OPEN_EVENT, show);
      if (auto) clearTimeout(auto);
    };
  }, [key]);

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* egal */
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const save = async () => {
    if (!card.current) return;
    setSaving(true);
    setError(null);
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(card.current, { pixelRatio: 2, cacheBust: true, backgroundColor: "#0b0d0c" });
      const a = document.createElement("a");
      a.href = url;
      a.download = `rasenschach-spieltag-${String(view.number).padStart(2, "0")}.png`;
      a.click();
    } catch {
      setError("Bild konnte nicht erstellt werden. Bitte noch einmal versuchen.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;
  const r = view.retro;
  const w = r.winner;
  return (
    <div className="retro-backdrop" role="dialog" aria-modal="true" aria-label={`Rückblick Spieltag ${view.number}`} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="retro-wrap">
        <div ref={card} className={`retro-card${w ? ` won-${w}` : ""}`}>
          <div className="retro-head">
            <span className="retro-kicker">Spieltag {view.number} · Rückblick</span>
            <span className="retro-winner">{w ? `Sieg ${NAME[w]}` : "Unentschieden"}</span>
          </div>
          <div className="retro-score">
            <span className={`retro-side rs-bent${w === "bent" ? " is-winner" : ""}`}>
              <span className="retro-name">Bent</span>
              <span className="retro-num">{signed(r.bent)}</span>
            </span>
            <span className="retro-colon">:</span>
            <span className={`retro-side rs-bjoern${w === "bjoern" ? " is-winner" : ""}`}>
              <span className="retro-num">{signed(r.bjoern)}</span>
              <span className="retro-name">Björn</span>
            </span>
          </div>
          <div className="retro-grid">
            <RetroPlayerTile title="Bester Spieler" p={view.best} />
            <RetroPlayerTile title="Flop" p={view.flop} />
            <RetroThesisTile title="Beste These" t={view.bestThesis} />
            <RetroThesisTile title="Schlechteste These" t={view.worstThesis} />
          </div>
          <div className="retro-season">
            <span>
              Saison: <b className="c-bent">Bent {r.season.bent}</b> : <b className="c-bjoern">{r.season.bjoern} Björn</b>
            </span>
            <span className="muted">{r.season.leader ? `${NAME[r.season.leader]} führt mit ${r.season.gap} ${r.season.gap === 1 ? "Punkt" : "Punkten"}` : "Gleichstand"}</span>
          </div>
          <span className="retro-brand">RASENSCHACH</span>
        </div>
        <div className="retro-actions">
          {error && <span className="error-text" role="alert">{error}</span>}
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={save}>
            {saving ? "Erstelle Bild …" : "Als Bild speichern"}
          </button>
          <button type="button" className="btn btn-primary" onClick={close} autoFocus>
            Zum Spielfeld
          </button>
        </div>
      </div>
    </div>
  );
}

function RetroPlayerTile({ title, p }: { title: string; p: RetroPlayerView | null }) {
  return (
    <div className={`retro-tile${p ? ` own-${p.owner}` : ""}`}>
      <span className="retro-tile-title">{title}</span>
      {p ? (
        <div className="retro-player">
          {p.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.photoUrl} alt="" crossOrigin="anonymous" />
          ) : (
            <span className="retro-player-ph" aria-hidden="true" />
          )}
          <span className="retro-player-text">
            <b>{p.name}</b>
            <span className="muted">
              {NAME[p.owner]} · {p.piece}
              {p.club ? ` · ${p.club}` : ""}
            </span>
          </span>
          <span className="retro-pts">{signed(p.points)}</span>
        </div>
      ) : (
        <span className="faint">–</span>
      )}
    </div>
  );
}

function RetroThesisTile({ title, t }: { title: string; t: RetroThesisView | null }) {
  return (
    <div className={`retro-tile${t ? ` own-${t.owner}` : ""}`}>
      <span className="retro-tile-title">{title}</span>
      {t ? (
        <div className="retro-thesis">
          <span className="retro-thesis-text">
            <span className="muted">
              {NAME[t.owner]} · {t.field}
            </span>
            <span>{t.text}</span>
          </span>
          <span className="retro-pts">{signed(t.points)}</span>
        </div>
      ) : (
        <span className="faint">–</span>
      )}
    </div>
  );
}
