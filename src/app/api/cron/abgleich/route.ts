import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cronAuthorized } from "@/lib/sync/cron-auth";
import { syncCurrentSeason } from "@/lib/sync/run";

export const maxDuration = 120;

/**
 * Zeitgesteuerter Abgleich mit OpenLigaDB (Spielplan, Ergebnisse, Tore, Torschützen-Zuordnung).
 * Wird von Vercel Cron aufgerufen (siehe vercel.json); nur mit gültigem CRON_SECRET.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false, message: "Nicht berechtigt" }, { status: 401 });
  }
  const result = await syncCurrentSeason(createAdminClient(), "automatisch");
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
