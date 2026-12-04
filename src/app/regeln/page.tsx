import type { Metadata } from "next";
import { Suspense } from "react";
import { currentMatchdayNumber, currentSeason } from "@/lib/matchday/load";
import { KNIGHT_CATEGORIES } from "@/lib/scoring/rules";
import type { KnightCategory, Piece } from "@/lib/scoring/types";
import { createClient } from "@/lib/supabase/server";
import { KNIGHT_ORDER, QUESTION_LABELS, QUESTION_ORDER } from "@/lib/ui/prep-labels";
import { QUESTION_RULES, SPECIAL_RULES, THESIS_FIELD_RULES, knightThresholds, pieceRules, podiumText, weeklyText } from "@/lib/ui/piece-rules";

export const metadata: Metadata = { title: "Regeln · Rasenschach" };

const PIECES: Piece[] = ["turm", "laeufer", "springer", "dame", "koenig"];

/** Alle Punkteregeln auf einen Blick, erzeugt aus derselben Regel-Datei wie die Punkteberechnung */
export default function RulesPage() {
  return (
    <main className="page rules-page">
      <div>
        <h1 className="page-title">Regeln</h1>
        <span className="muted">Punkte für Figuren, Springer-Kategorien, Thesenfelder und Sonderregeln. Dieselben Zahlen rechnet das Tool.</span>
      </div>

      <section aria-labelledby="r-figuren">
        <h2 id="r-figuren" className="rules-h">Figuren</h2>
        <div className="rules-grid">
          {PIECES.map((p) => {
            const r = pieceRules(p, null);
            return (
              <article key={p} className="panel rules-card">
                <h3>{r.title}</h3>
                <ul>
                  {r.lines.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="r-springer">
        <h2 id="r-springer" className="rules-h">Springer-Kategorien</h2>
        <p className="muted rules-sub">Vor jedem Draft wird eine Kategorie gelost. Jede gibt zusätzlich ligaweit {podiumText()}.</p>
        <Suspense fallback={<KnightGrid current={null} />}>
          <KnightGridLive />
        </Suspense>
      </section>

      <section aria-labelledby="r-thesen">
        <h2 id="r-thesen" className="rules-h">Thesenfelder</h2>
        <div className="rules-grid">
          <article className="panel rules-card">
            <h3>Feste Felder</h3>
            <table className="rules-table">
              <thead>
                <tr>
                  <th scope="col">Feld</th>
                  <th scope="col">gedacht für</th>
                  <th scope="col">trifft ein</th>
                  <th scope="col">trifft nicht ein</th>
                </tr>
              </thead>
              <tbody>
                {THESIS_FIELD_RULES.map((f) => (
                  <tr key={f.field}>
                    <th scope="row">{f.label}</th>
                    <td>{f.meant}</td>
                    <td>{f.hit}</td>
                    <td>{f.miss}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
          <article className="panel rules-card">
            <h3>?-Feld</h3>
            <p className="muted">Wert wird vor dem Draft per Rad gelost, gleich für beide.</p>
            <table className="rules-table">
              <thead>
                <tr>
                  <th scope="col">gelost</th>
                  <th scope="col">trifft ein</th>
                  <th scope="col">trifft nicht ein</th>
                </tr>
              </thead>
              <tbody>
                {QUESTION_RULES(QUESTION_ORDER, QUESTION_LABELS).map((q) => (
                  <tr key={q.value}>
                    <th scope="row">{q.label}</th>
                    <td>{q.hit}</td>
                    <td>{q.miss}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        </div>
      </section>

      <section aria-labelledby="r-sonder">
        <h2 id="r-sonder" className="rules-h">Boni und Sonderregeln</h2>
        <div className="rules-grid">
          <article className="panel rules-card">
            <h3>Bonus der Woche</h3>
            <p>{weeklyText()}. Gilt für alle Figuren.</p>
          </article>
          {SPECIAL_RULES.map((r) => (
            <article key={r.title} className="panel rules-card">
              <h3>{r.title}</h3>
              <p>{r.text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

/** Geloste Kategorie des aktuellen Spieltags hervorheben */
async function KnightGridLive() {
  const db = await createClient();
  const [season, number] = await Promise.all([currentSeason(db), currentMatchdayNumber(db).catch(() => null)]);
  let current: { k: KnightCategory; number: number } | null = null;
  if (season && number) {
    const { data } = await db.from("matchdays").select("knight_category").eq("season_id", season.id).eq("number", number).maybeSingle();
    if (data?.knight_category) current = { k: data.knight_category as KnightCategory, number };
  }
  return <KnightGrid current={current} />;
}

function KnightGrid({ current }: { current: { k: KnightCategory; number: number } | null }) {
  return (
    <div className="rules-grid knights">
      {KNIGHT_ORDER.map((k) => {
        const c = KNIGHT_CATEGORIES[k];
        const on = current?.k === k;
        return (
          <article key={k} className={`panel rules-card${on ? " is-current" : ""}`} aria-current={on ? "true" : undefined}>
            <h3>
              {c.label}
              {on && <span className="chip rules-chip">Spieltag {current!.number}</span>}
            </h3>
            <span className="muted">{c.metric}</span>
            <strong className="rules-thresholds">{knightThresholds(c)}</strong>
          </article>
        );
      })}
    </div>
  );
}
