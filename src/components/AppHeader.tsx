import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/login/actions";
import { currentMatchdayNumber } from "@/lib/matchday/load";
import { getMe } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { HeaderShell, NavItems, NavLinks } from "./NavLinks";
import { Logo } from "./Logo";

/**
 * Feste Menüleiste im gemeinsamen Layout: Sie bleibt beim Wechsel zwischen den Reitern
 * stehen, nur der Inhalt darunter wechselt. Der aktive Reiter ergibt sich aus der Adresse.
 */
export function AppHeader() {
  return (
    <HeaderShell>
      <Link href="/" className="brand">
        <Logo />
        <span className="brand-name">RASENSCHACH</span>
      </Link>
      <nav className="nav" aria-label="Hauptnavigation">
        <Suspense fallback={<NavItems spieltagHref="/spieltag" isAdmin={false} />}>
          <NavData />
        </Suspense>
        <Suspense fallback={null}>
          <UserMenu />
        </Suspense>
      </nav>
    </HeaderShell>
  );
}

/** Admin-Menüpunkt und direkter Link auf den aktuellen Spieltag (ohne Umweg über eine Weiterleitung) */
async function NavData() {
  const me = await getMe();
  if (!me) return <NavLinks spieltagHref="/spieltag" isAdmin={false} />;
  const current = await currentMatchdayNumber(await createClient()).catch(() => null);
  return <NavLinks spieltagHref={current ? `/spieltag/${current}` : "/spieltag"} isAdmin={me.isAdmin} />;
}

async function UserMenu() {
  const me = await getMe();
  if (!me) return null;
  const color = me.slot === "bent" ? "var(--bent-light)" : me.slot === "bjoern" ? "var(--bjoern-light)" : "var(--text)";
  return (
    <form action={logout} style={{ display: "flex", alignItems: "center", gap: 4, marginLeft: 8 }}>
      <span style={{ color, fontWeight: 600, padding: "0 4px" }}>{me.displayName}</span>
      {me.isAdmin && <span className="chip-admin">ADMIN</span>}
      <button type="submit" className="btn btn-ghost">
        Abmelden
      </button>
    </form>
  );
}
