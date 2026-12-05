import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/login/actions";
import { getMe } from "@/lib/session";
import { HeaderShell, NavIconItems, NavIcons, NavItems, NavLinks } from "./NavLinks";
import { Logo } from "./Logo";

/**
 * Feste, schmale Menüleiste im gemeinsamen Layout: Spieltag (Startseite), Saison, Liga, Statistik.
 * Rechts Regeln (?) und Admin (Zahnrad, nur Bent). Der aktive Reiter ergibt sich aus der Adresse.
 */
export function AppHeader() {
  return (
    <HeaderShell>
      <Link href="/" className="brand" aria-label="Rasenschach, zum aktuellen Spieltag">
        <Logo />
        <span className="brand-name">RASENSCHACH</span>
      </Link>
      <nav className="nav" aria-label="Hauptnavigation">
        <Suspense fallback={<NavItems />}>
          <NavLinks />
        </Suspense>
      </nav>
      <div className="nav-tools">
        <Suspense fallback={<NavIconItems isAdmin={false} />}>
          <Tools />
        </Suspense>
      </div>
    </HeaderShell>
  );
}

async function Tools() {
  const me = await getMe();
  if (!me) return <NavIcons isAdmin={false} />;
  const color = me.slot === "bent" ? "var(--bent-light)" : me.slot === "bjoern" ? "var(--bjoern-light)" : "var(--text)";
  return (
    <>
      <NavIcons isAdmin={me.isAdmin} />
      <form action={logout} className="user-menu">
        <span style={{ color, fontWeight: 600 }}>{me.displayName}</span>
        <button type="submit" className="btn btn-ghost btn-small">
          Abmelden
        </button>
      </form>
    </>
  );
}
