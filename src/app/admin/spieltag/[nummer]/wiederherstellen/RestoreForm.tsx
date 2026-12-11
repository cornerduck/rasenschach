"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { restoreMatchday } from "@/app/spieltag/[nummer]/actions";
import { PlayerSearch } from "@/components/PlayerSearch";
import { KNIGHT_CATEGORIES } from "@/lib/scoring/rules";
import { THESIS_FIELD_LABELS, THESIS_FIELD_ORDER } from "@/lib/scoring/theses";
import type { KnightCategory, Piece, QuestionValue, ThesisField } from "@/lib/scoring/types";
import { assignTheses, splitTheses, type ClubInfo, type DraftThesis, type MatchInfo } from "@/lib/theses/parse";
import { PIECE_NAME, PIECE_ORDER } from "@/lib/ui/pieces";
import { KNIGHT_ORDER, QUESTION_LABELS, QUESTION_ORDER } from "@/lib/ui/prep-labels";

type Manager = "bent" | "bjoern";
const MANAGERS: Manager[] = ["bent", "bjoern"];
const NAME: Record<Manager, string> = { bent: "Bent", bjoern: "Björn" };

export interface RestoreInitial {
  theses: DraftThesis[];
  starter: Manager | null;
  questionValue: QuestionValue | null;
  knightCategory: KnightCategory | null;
  thesisPicks: { manager: Manager; field: string; thesis: number }[];
  playerPicks: { manager: Manager; piece: string; playerId: number; name: string }[];
}

type PlayerChoice = { id: number; name: string } | null;
const key = (m: Manager, x: string) => `${m}:${x}`;

/**
 * Spieltag manuell wiederherstellen: 12 Thesen, Starter, ?-Feld-Wert, Springer-Kategorie,
 * dann je Feld die These und je Figur den Spieler. Speichern setzt alles auf einmal.
 */
export function RestoreForm({
  matchdayId,
  seasonId,
  number,
  matches,
  clubs,
  initial,
}: {
  matchdayId: number;
  seasonId: number;
  number: number;
  matches: (MatchInfo & { label: string })[];
  clubs: ClubInfo[];
  initial: RestoreInitial;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [paste, setPaste] = useState("");
  const [theses, setTheses] = useState<DraftThesis[]>(() =>
    initial.theses.length === 12 ? initial.theses : Array.from({ length: 12 }, (_, i) => initial.theses[i] ?? { text: "", kind: "spieltag", matchId: null, matchSource: null }),
  );
  const [starter, setStarter] = useState<Manager | "">(initial.starter ?? "");
  const [question, setQuestion] = useState<QuestionValue | "">(initial.questionValue ?? "");
  const [knight, setKnight] = useState<KnightCategory | "">(initial.knightCategory ?? "");
  const [fields, setFields] = useState<Record<string, number>>(() => Object.fromEntries(initial.thesisPicks.map((p) => [key(p.manager, p.field), p.thesis])));
  const [players, setPlayers] = useState<Record<string, PlayerChoice>>(() =>
    Object.fromEntries(initial.playerPicks.map((p) => [key(p.manager, p.piece), { id: p.playerId, name: p.name }])),
  );

  const applyPaste = () => {
    const lines = splitTheses(paste);
    if (!lines.length) return;
    const parsed = assignTheses(lines, matches, clubs);
    setTheses(Array.from({ length: 12 }, (_, i) => parsed[i] ?? { text: "", kind: "spieltag", matchId: null, matchSource: null }));
    setMessage(null);
  };
  const updateThesis = (i: number, patch: Partial<DraftThesis>) => setTheses((ts) => ts.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  // Prüfen, bevor gespeichert wird
  const problems = useMemo(() => {
    const out: string[] = [];
    const missingTexts = theses.filter((t) => !t.text.trim()).length;
    if (missingTexts) out.push(`${missingTexts} ${missingTexts === 1 ? "These ohne Text" : "Thesen ohne Text"}`);
    if (!starter) out.push("Wer hat angefangen? fehlt");
    if (!question) out.push("?-Feld-Wert fehlt");
    if (!knight) out.push("Springer-Kategorie fehlt");
    const usedTheses = Object.values(fields).filter(Boolean);
    const openFields = 10 - usedTheses.length;
    if (openFields) out.push(`${openFields} Thesenfelder offen`);
    if (new Set(usedTheses).size !== usedTheses.length) out.push("Eine These liegt auf zwei Feldern");
    const chosen = Object.values(players).filter((p): p is NonNullable<PlayerChoice> => !!p);
    if (chosen.length < 10) out.push(`${10 - chosen.length} Figuren ohne Spieler`);
    if (new Set(chosen.map((p) => p.id)).size !== chosen.length) out.push("Ein Spieler ist doppelt gesetzt");
    return out;
  }, [theses, starter, question, knight, fields, players]);

  const save = () => {
    if (problems.length) return setMessage({ kind: "error", text: problems.join(" · ") });
    if (
      !window.confirm(
        `Spieltag ${number} jetzt so speichern? Vorhandene Thesen und Züge dieses Spieltags werden durch diese Eingabe ersetzt.`,
      )
    )
      return;
    startTransition(async () => {
      const res = await restoreMatchday({
        matchdayId,
        theses: theses.map((t) => ({ kind: t.kind, matchId: t.matchId, text: t.text.trim() })),
        starter: starter as Manager,
        questionValue: question as QuestionValue,
        knightCategory: knight as KnightCategory,
        thesisPicks: MANAGERS.flatMap((m) => THESIS_FIELD_ORDER.map((f) => ({ manager: m, field: f, thesis: fields[key(m, f)] }))),
        playerPicks: MANAGERS.flatMap((m) => PIECE_ORDER.map((p) => ({ manager: m, piece: p, playerId: players[key(m, p)]!.id }))),
      });
      if (!res.ok) return setMessage({ kind: "error", text: res.error });
      setMessage({ kind: "ok", text: "Gespeichert. Der Spieltag steht jetzt wie nach beiden Drafts." });
      router.refresh();
    });
  };

  const fieldName = (f: ThesisField) => (f === "frage" && question ? `?-Feld ${QUESTION_LABELS[question]}` : THESIS_FIELD_LABELS[f]);
  const short = (s: string) => (s.length > 70 ? `${s.slice(0, 70)} …` : s);

  return (
    <div className="restore">
      <section className="panel restore-section">
        <h2 className="panel-title">1 · Die 12 Thesen</h2>
        <p className="stat-input-hint" style={{ margin: 0 }}>
          Alle 12 auf einmal einfügen (eine pro Zeile, wie beim normalen Eintragen) oder einzeln bearbeiten. Die Reihenfolge ist die Nummer der These.
        </p>
        <div className="restore-paste">
          <textarea className="input" rows={4} placeholder="Thesen hier einfügen …" value={paste} onChange={(e) => setPaste(e.target.value)} />
          <button type="button" className="btn btn-secondary btn-small" onClick={applyPaste} disabled={!paste.trim()}>
            Übernehmen
          </button>
        </div>
        <ol className="restore-theses">
          {theses.map((t, i) => (
            <li key={i}>
              <span className="restore-nr">{i + 1}</span>
              <select
                className="input input-small"
                value={t.kind === "spiel" && t.matchId ? String(t.matchId) : "spieltag"}
                onChange={(e) =>
                  updateThesis(i, e.target.value === "spieltag" ? { kind: "spieltag", matchId: null } : { kind: "spiel", matchId: Number(e.target.value) })
                }
                aria-label={`These ${i + 1}: Spiel`}
              >
                <option value="spieltag">Spieltag</option>
                {matches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <input className="input input-small" value={t.text} onChange={(e) => updateThesis(i, { text: e.target.value })} aria-label={`These ${i + 1}: Text`} />
            </li>
          ))}
        </ol>
      </section>

      <section className="panel restore-section">
        <h2 className="panel-title">2 · Vorbereitung</h2>
        <div className="restore-prep">
          <label className="stat-input">
            <span className="stat-input-label">Wer hat den Thesen-Draft begonnen?</span>
            <select className="input input-small" value={starter} onChange={(e) => setStarter(e.target.value as Manager)}>
              <option value="">bitte wählen</option>
              <option value="bent">Bent (Spieler-Draft begann dann Björn)</option>
              <option value="bjoern">Björn (Spieler-Draft begann dann Bent)</option>
            </select>
          </label>
          <label className="stat-input">
            <span className="stat-input-label">?-Feld-Wert</span>
            <select className="input input-small" value={question} onChange={(e) => setQuestion(e.target.value as QuestionValue)}>
              <option value="">bitte wählen</option>
              {QUESTION_ORDER.map((q) => (
                <option key={q} value={q}>
                  {QUESTION_LABELS[q]}
                </option>
              ))}
            </select>
          </label>
          <label className="stat-input">
            <span className="stat-input-label">Springer-Kategorie</span>
            <select className="input input-small" value={knight} onChange={(e) => setKnight(e.target.value as KnightCategory)}>
              <option value="">bitte wählen</option>
              {KNIGHT_ORDER.map((k) => (
                <option key={k} value={k}>
                  {KNIGHT_CATEGORIES[k].label} ({KNIGHT_CATEGORIES[k].metric})
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="panel restore-section">
        <h2 className="panel-title">3 · Thesenfelder</h2>
        <div className="restore-grid">
          {MANAGERS.map((m) => (
            <div key={m} className="restore-col">
              <h3 className={`restore-who name-${m}`}>{NAME[m]}</h3>
              {THESIS_FIELD_ORDER.map((f) => {
                const k = key(m, f);
                const taken = new Set(Object.entries(fields).filter(([kk, v]) => kk !== k && v).map(([, v]) => v));
                return (
                  <label key={f} className="restore-row">
                    <span className="restore-label">{fieldName(f)}</span>
                    <select className="input input-small" value={fields[k] ?? ""} onChange={(e) => setFields((x) => ({ ...x, [k]: Number(e.target.value) || 0 }))}>
                      <option value="">– These wählen –</option>
                      {theses.map((t, i) => (
                        <option key={i} value={i + 1} disabled={taken.has(i + 1)}>
                          {i + 1}. {short(t.text || "(noch ohne Text)")}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      <section className="panel restore-section">
        <h2 className="panel-title">4 · Figuren</h2>
        <div className="restore-grid">
          {MANAGERS.map((m) => (
            <div key={m} className="restore-col">
              <h3 className={`restore-who name-${m}`}>{NAME[m]}</h3>
              {PIECE_ORDER.map((p: Piece) => {
                const k = key(m, p);
                const chosen = players[k];
                return (
                  <div key={p} className="restore-row">
                    <span className="restore-label">{PIECE_NAME[p]}</span>
                    {chosen ? (
                      <span className="league-chip">
                        {chosen.name}
                        <button type="button" className="link-btn" onClick={() => setPlayers((x) => ({ ...x, [k]: null }))}>
                          ändern
                        </button>
                      </span>
                    ) : (
                      <PlayerSearch
                        seasonId={seasonId}
                        onPick={(hit) => setPlayers((x) => ({ ...x, [k]: { id: hit.id, name: `${hit.name} (${hit.club.name})` } }))}
                        onFreeName={() => setMessage({ kind: "error", text: "Hier geht nur ein Spieler aus dem Kader. Bitte über die Suche wählen." })}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      <div className="restore-actions">
        {problems.length > 0 && <span className="muted">Noch offen: {problems.join(" · ")}</span>}
        {message && (
          <span className={message.kind === "error" ? "error-text" : "ok-text"} role={message.kind === "error" ? "alert" : "status"}>
            {message.text}
          </span>
        )}
        <button type="button" className="btn btn-primary" disabled={pending} onClick={save}>
          {pending ? "Speichere …" : "Spieltag wiederherstellen"}
        </button>
        {message?.kind === "ok" && (
          <Link className="btn btn-secondary" href={`/spieltag/${number}`}>
            Zum Spieltag
          </Link>
        )}
      </div>
    </div>
  );
}
