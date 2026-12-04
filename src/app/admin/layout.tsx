import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getMe } from "@/lib/session";

/**
 * Admin-Bereich nur für Bent. Für alle anderen gibt es ihn nicht (404).
 * Die eigentlichen Rechte prüft weiterhin die Datenbank bei jeder Aktion.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<main className="page"><div className="skeleton" style={{ minHeight: 480 }} /></main>}>
      <AdminGuard>{children}</AdminGuard>
    </Suspense>
  );
}

async function AdminGuard({ children }: { children: ReactNode }) {
  const me = await getMe();
  if (!me?.isAdmin) notFound();
  return <>{children}</>;
}
