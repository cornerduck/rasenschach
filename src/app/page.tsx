import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { currentMatchdayNumber } from "@/lib/matchday/load";
import { createClient } from "@/lib/supabase/server";
import { MatchdayView } from "./spieltag/[nummer]/MatchdayView";

export const metadata: Metadata = { title: "Spieltag · Rasenschach" };

/** Startseite: der aktuelle Spieltag direkt, ohne Weiterleitung */
export default function Home() {
  return (
    <Suspense fallback={<main className="md-screen"><div className="skeleton" style={{ flex: 1 }} /></main>}>
      <Current />
    </Suspense>
  );
}

async function Current() {
  const number = await currentMatchdayNumber(await createClient()).catch(() => null);
  if (!number) {
    return (
      <main className="page">
        <h1 className="page-title">Noch kein Spieltag</h1>
        <p className="muted">Bent muss zuerst den Spielplan abgleichen.</p>
        <Link href="/saison">Zur Saison</Link>
      </main>
    );
  }
  return <MatchdayView number={number} />;
}
