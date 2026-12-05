import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SyncStatus } from "@/components/SyncStatus";
import { currentSeason } from "@/lib/matchday/load";
import type { MatchdayResult } from "@/lib/scoring/assemble";
import { getSeasonStandings } from "@/lib/scoring/repository";
import { createClient } from "@/lib/supabase/server";
import { nextStep, stepHref } from "@/lib/ui/next-step";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Admin · Rasenschach" };

export default function AdminPage() {
  return (
    <>
      <main className="page">
        <div>
          <h1 className="page-title">
            Admin <span className="chip-admin">NUR BENT</span>
          </h1>
          <span className="muted">Alle Entscheidungen und Änderungen. Björn sieht diesen Bereich nicht.</span>
        </div>
        <Suspense fallback={<div className="skeleton" style={{ minHeight: 360 }} />}>
          <Overview />
        </Suspense>
        <SyncStatus />
        <section className="panel admin-links">
          <h2 className="panel-title">Stammdaten</h2>
          <div className="admin-link-grid">
            <Link className="admin-link" href="/admin/vereine">
              <strong>Vereinslogos</strong>
              <span className="muted">Logos ansehen und einzeln ersetzen</span>
            </Link>
            <Link className="admin-link" href="/admin/spielerbilder">
              <strong>Spielerbilder</strong>
              <span className="muted">Bilder hochladen, ersetzen, löschen</span>
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}

const STATUS: Record<MatchdayResult["status"], string> = {
  vorbereitung: "Vorbereitung",
  thesen_draft: "Thesen-Draft",
  spieler_draft: "Spieler-Draft",
  laeuft: "Spiele laufen",
  auswertung: "Auswertung",
  abgeschlossen: "Abgeschlossen",
};

async function Overview() {
  await requireAdmin();
  const db = await createClient();
  const season = await currentSeason(db);
  if (!season) return <p className="muted">Noch keine Saison. Erst den Spielplan abgleichen (unten).</p>;
  const standings = await getSeasonStandings(db, season.start_year);
  const results = standings?.matchdays ?? [];
  const { data: single } = await db.from("matchdays").select("id, single_device").eq("season_id", season.id).eq("single_device", true);
  const singleIds = new Set((single ?? []).map((r) => r.id));

  // Was gerade Arbeit macht: offene Auswertungen, laufende Spieltage und der nächste anstehende
  const open = results.filter((r) => r.played && (r.status === "laeuft" || r.status === "auswertung"));
  const upcoming = results.find((r) => ["vorbereitung", "thesen_draft", "spieler_draft"].includes(r.status));
  const focus = [...open, ...(upcoming ? [upcoming] : [])];
  const firstPlayed = results.find((r) => r.played)?.number ?? null;

  return (
    <>
      <section className="admin-todo" aria-label="Als Nächstes">
        {focus.length === 0 && <p className="muted">Gerade nichts zu tun.</p>}
        {focus.map((r) => {
          const s = nextStep(r, { slot: "bent", isAdmin: true, singleDevice: singleIds.has(r.matchdayId) });
          const btn = s.action.primary ? "btn btn-primary" : "btn btn-secondary";
          return (
            <div key={r.number} className="panel admin-todo-item">
              <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                <span className="label-small">
                  SPIELTAG {String(r.number).padStart(2, "0")} · {STATUS[r.status].toUpperCase()}
                  {singleIds.has(r.matchdayId) && " · EIN-GERÄT-MODUS"}
                </span>
                <strong className="admin-todo-status">{s.status}</strong>
                <span className="muted">{s.detail}</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <Link className={btn} href={stepHref(r.number, s.action.path)}>
                  {s.action.label}
                </Link>
                <Link className="btn btn-secondary" href={`/admin/spieltag/${r.number}`}>
                  Spieltag verwalten
                </Link>
              </div>
            </div>
          );
        })}
      </section>
      <section className="panel">
        <h2 className="panel-title">Alle Spieltage</h2>
        <div className="admin-md-grid">
          {results.map((r) => {
            // Abgeschlossen ohne Züge vor unserem ersten Spieltag: „vor unserem Start“ (keine Punkte, zählt nicht)
            const preStart = r.status === "abgeschlossen" && !r.played && firstPlayed !== null && r.number < firstPlayed;
            const label = r.status === "abgeschlossen" ? (r.played ? "✓" : preStart ? "vor unserem Start" : "–") : STATUS[r.status];
            return (
              <Link
                key={r.number}
                href={`/admin/spieltag/${r.number}`}
                className={`admin-md md-${r.status}${r.played ? " is-played" : ""}${preStart ? " is-prestart" : ""}`}
                title={preStart ? "Abgeschlossen, vor unserem Start (ohne Punkte)" : STATUS[r.status]}
              >
                <span className="admin-md-nr">{String(r.number).padStart(2, "0")}</span>
                <span className="admin-md-st">{label}</span>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}
