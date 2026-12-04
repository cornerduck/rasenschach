import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { archiveEntry } from "@/lib/archive/entry";
import { getSeasonStandings } from "@/lib/scoring/repository";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Archiv · Rasenschach" };

export default function ArchivePage() {
  return (
    <main className="page">
      <div>
        <h1 className="page-title">Archiv</h1>
        <span className="muted">Abgeschlossene Saisons mit Endstand.</span>
      </div>
      <Suspense fallback={<div className="skeleton" style={{ minHeight: 240 }} />}>
        <Archive />
      </Suspense>
    </main>
  );
}

const NAME = { bent: "Bent", bjoern: "Björn" } as const;

async function Archive() {
  const db = await createClient();
  const { data: seasons, error } = await db.from("seasons").select("id, start_year, name, is_archived").order("start_year", { ascending: false });
  if (error) throw new Error(`Datenbank: ${error.message}`);
  const archived = (seasons ?? []).filter((s) => s.is_archived);
  const current = (seasons ?? []).find((s) => !s.is_archived);

  if (archived.length === 0) {
    return (
      <section className="panel archive-empty">
        <p>Noch keine abgeschlossene Saison. Nach dem 34. Spieltag landet {current?.name ?? "die aktuelle Saison"} hier.</p>
        <Link className="btn btn-secondary" href="/">
          Zur aktuellen Saison{current ? ` ${current.name}` : ""}
        </Link>
      </section>
    );
  }

  const entries = await Promise.all(archived.map(async (s) => archiveEntry(s, await getSeasonStandings(db, s.start_year))));
  return (
    <ul className="archive-cards">
      {entries.map((e) => (
        <li key={e.startYear} className={`panel archive-card${e.winner ? ` won-${e.winner}` : ""}`}>
          <div className="archive-head">
            <h2 className="panel-title">Saison {e.name}</h2>
            <span className={e.winner ? `archive-winner tone-${e.winner}` : "archive-winner"}>
              {e.winner ? `Sieger: ${NAME[e.winner]}` : "Unentschieden"}
            </span>
          </div>
          <div className="archive-score" aria-label={`Endstand Bent ${e.bent}, Björn ${e.bjoern}`}>
            <span style={{ color: "var(--bent-light)" }}>Bent {e.bent}</span>
            <span className="faint">:</span>
            <span style={{ color: "var(--bjoern-light)" }}>{e.bjoern} Björn</span>
          </div>
          <span className="muted">
            Spieltagssiege: Bent {e.wins.bent} · Björn {e.wins.bjoern}
            {e.wins.draws > 0 && ` · Unentschieden ${e.wins.draws}`} · {e.played} Spieltage gespielt
          </span>
          <div className="admin-actions">
            <Link className="btn btn-secondary" href={`/?saison=${e.startYear}`}>
              Saisonübersicht
            </Link>
            <Link className="btn btn-secondary" href={`/statistik?saison=${e.startYear}`}>
              Statistik
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
