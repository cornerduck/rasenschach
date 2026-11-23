"use server";

import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncCurrentSeason } from "./run";

/** Admin: sofort mit OpenLigaDB abgleichen („Jetzt abgleichen“). */
export async function syncNow(): Promise<{ ok: boolean; message: string }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, message: auth.error };
  const result = await syncCurrentSeason(createAdminClient(), "per Knopf");
  return { ok: result.ok, message: result.message };
}
