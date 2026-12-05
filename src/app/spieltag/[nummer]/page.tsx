import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MatchdayView } from "./MatchdayView";

export const metadata: Metadata = { title: "Spieltag · Rasenschach" };

export default function MatchdayPage({ params }: PageProps<"/spieltag/[nummer]">) {
  return (
    <Suspense fallback={<main className="md-screen"><div className="skeleton" style={{ flex: 1 }} /></main>}>
      <Matchday params={params} />
    </Suspense>
  );
}

async function Matchday({ params }: { params: PageProps<"/spieltag/[nummer]">["params"] }) {
  const { nummer } = await params;
  const number = Number(nummer);
  if (!Number.isInteger(number)) notFound();
  return <MatchdayView number={number} />;
}
