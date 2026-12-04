import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ClubLogo } from "@/components/ClubLogo";
import { getSeasonStandings } from "@/lib/scoring/repository";
import { createClient } from "@/lib/supabase/server";
import { ZONE_LABEL, leagueTable, ourTable, zoneOf, type FormResult, type Zone } from "@/lib/table/league-table";
import { loadTableData } from "@/lib/table/load";

export const metadata: Metadata = { title: "Tabelle · Rasenschach" };

export default function TablePage({ searchParams }: PageProps<"/tabelle">) {
  return (
    <>
      <AppHeader active="tabelle" />
      <main className="page">
        <Suspense fallback={<div className="skeleton" style={{ minHeight: 520 }} />}>
          <Table searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

const FORM_LABEL: Record<FormResult, string> = { S: "Sieg", U: "Unentschieden", N: "Niederlage" };
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
/** Unsere Vereine: Werder (Bent) dezent grün, Bayern (Björn) dezent rot */
const FAVORITE: Record<string, "bent" | "bjoern"> = { SVW: "bent", FCB: "bjoern" };

async function Table({ searchParams }: { searchParams: PageProps<"/tabelle">["searchParams"] }) {
  const params = await searchParams;
  const ours = params.ansicht === "unsere";
  const db = await createClient();
  const data = await loadTableData(db);
  if (!data) return <p className="muted">Noch keine Saison. Erst den Spielplan abgleichen.</p>;
  const clubById = new Map(data.clubs.map((c) => [c.id, c]));

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <h1 className="page-title">Tabelle</h1>
          <span className="muted">Bundesliga {data.season.name} · aus dem letzten Abgleich mit OpenLigaDB</span>
        </div>
        <nav className="tabs" aria-label="Ansicht">
          <Link href="/tabelle" className="tab" aria-current={!ours ? "page" : undefined}>
            Bundesliga
          </Link>
          <Link href="/tabelle?ansicht=unsere" className="tab" aria-current={ours ? "page" : undefined}>
            Unsere Tabelle
          </Link>
        </nav>
      </div>
      {ours ? <OurTable clubs={data.clubs.map((c) => c.id)} clubById={clubById} season={data.season.startYear} /> : <BundesligaTable data={data} clubById={clubById} />}
    </>
  );
}

function BundesligaTable({ data, clubById }: { data: NonNullable<Awaited<ReturnType<typeof loadTableData>>>; clubById: Map<number, (typeof data.clubs)[number]> }) {
  const rows = leagueTable(data.clubs.map((c) => c.id), data.matches);
  const n = data.clubs.length || 18;
  const zones = [...new Set(rows.map((r) => zoneOf(r.place, n)).filter((z): z is Zone => !!z))];
  return (
    <section className="panel league-panel">
      <div className="table-scroll">
        <table className="league-table">
          <thead>
            <tr>
              <th scope="col" className="num">Pl.</th>
              <th scope="col" colSpan={2}>Verein</th>
              <th scope="col" className="num" title="Spiele">Sp</th>
              <th scope="col" className="num col-wide" title="Siege">S</th>
              <th scope="col" className="num col-wide" title="Unentschieden">U</th>
              <th scope="col" className="num col-wide" title="Niederlagen">N</th>
              <th scope="col" className="num col-wide">Tore</th>
              <th scope="col" className="num">Diff</th>
              <th scope="col" className="num">Pkt</th>
              <th scope="col" className="col-form">Form</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const c = clubById.get(r.clubId)!;
              const zone = zoneOf(r.place, n);
              const fav = FAVORITE[c.code];
              return (
                <tr key={r.clubId} className={`${zone ? `zone-${zone}` : ""} ${fav ? `fav-${fav}` : ""}`}>
                  <td className="num place" title={zone ? ZONE_LABEL[zone] : undefined}>{r.place}</td>
                  <td className="logo-cell"><ClubLogo club={c.logo} size={22} decorative /></td>
                  <td className="club-cell">
                    <Link href={`/tabelle/${c.code}`}>
                      <span className="club-long">{c.shortName}</span>
                      <span className="club-short">{c.code}</span>
                    </Link>
                  </td>
                  <td className="num">{r.played}</td>
                  <td className="num col-wide">{r.won}</td>
                  <td className="num col-wide">{r.drawn}</td>
                  <td className="num col-wide">{r.lost}</td>
                  <td className="num col-wide">{r.goalsFor}:{r.goalsAgainst}</td>
                  <td className="num">{signed(r.diff)}</td>
                  <td className="num pts">{r.points}</td>
                  <td className="col-form">
                    <span className="form" aria-label={`Form: ${r.form.map((f) => FORM_LABEL[f]).join(", ") || "noch keine Spiele"}`}>
                      {r.form.map((f, i) => (
                        <span key={i} className={`form-dot form-${f}`} title={FORM_LABEL[f]} aria-hidden="true">{f}</span>
                      ))}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="zone-legend">
        {zones.map((z) => (
          <li key={z}><span className={`zone-swatch zone-${z}`} aria-hidden="true" />{ZONE_LABEL[z]}</li>
        ))}
        <li><span className="zone-swatch fav-bent" aria-hidden="true" />Werder</li>
        <li><span className="zone-swatch fav-bjoern" aria-hidden="true" />Bayern</li>
        <li className="muted">Form: S Sieg · U Unentschieden · N Niederlage, letztes Spiel rechts. Verein antippen für den Kader.</li>
      </ul>
    </section>
  );
}

async function OurTable({ clubs, clubById, season }: { clubs: number[]; clubById: Map<number, { code: string; shortName: string; logo: import("@/components/ClubLogo").ClubLogoData }>; season: number }) {
  const db = await createClient();
  const standings = await getSeasonStandings(db, season);
  const results = standings?.matchdays ?? [];
  const rows = ourTable(clubs, results);
  const closed = results.filter((r) => r.status === "abgeschlossen" && r.played).length;
  return (
    <section className="panel league-panel">
      <p className="muted" style={{ margin: "0 0 8px", fontSize: 13 }}>
        Punkte, die Bent und Björn mit Spielern des Vereins geholt haben. Nur abgeschlossene Spieltage ({closed}). In Klammern: wie oft gesetzt.
      </p>
      <div className="table-scroll">
        <table className="league-table our-table">
          <thead>
            <tr>
              <th scope="col" className="num">Pl.</th>
              <th scope="col" colSpan={2}>Verein</th>
              <th scope="col" className="num th-bent">Bent</th>
              <th scope="col" className="num th-bjoern">Björn</th>
              <th scope="col" className="num">Gesamt</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const c = clubById.get(r.clubId)!;
              const fav = FAVORITE[c.code];
              const used = r.picks.bent + r.picks.bjoern > 0;
              return (
                <tr key={r.clubId} className={`${fav ? `fav-${fav}` : ""} ${used ? "" : "is-unused"}`}>
                  <td className="num place">{used ? i + 1 : "–"}</td>
                  <td className="logo-cell"><ClubLogo club={c.logo} size={22} decorative /></td>
                  <td className="club-cell">
                    <Link href={`/tabelle/${c.code}`}>
                      <span className="club-long">{c.shortName}</span>
                      <span className="club-short">{c.code}</span>
                    </Link>
                  </td>
                  <td className="num">{signed(r.bent)} <span className="faint">({r.picks.bent})</span></td>
                  <td className="num">{signed(r.bjoern)} <span className="faint">({r.picks.bjoern})</span></td>
                  <td className="num pts">{signed(r.total)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
