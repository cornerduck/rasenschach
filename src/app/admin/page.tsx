import { redirect } from "next/navigation";
import { Suspense } from "react";
import { loadAdminNavRows } from "@/lib/matchday/load";
import { requireAdmin } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { adminCurrent } from "@/lib/ui/admin-next";

/** Keine eigene Startseite mehr: direkt zur Verwaltung des aktuellen Spieltags */
export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <Go />
    </Suspense>
  );
}

async function Go(): Promise<null> {
  await requireAdmin();
  const number = adminCurrent(await loadAdminNavRows(await createClient()));
  redirect(number ? `/admin/spieltag/${number}` : "/saison");
}
