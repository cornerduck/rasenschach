"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type Section = "saison" | "spieltag" | "tabelle" | "statistik" | "regeln" | "archiv" | "admin";

function sectionOf(path: string): Section | null {
  if (path === "/") return "saison";
  if (path.startsWith("/spieltag")) return "spieltag";
  if (path.startsWith("/tabelle")) return "tabelle";
  if (path.startsWith("/statistik")) return "statistik";
  if (path.startsWith("/regeln")) return "regeln";
  if (path.startsWith("/archiv")) return "archiv";
  if (path.startsWith("/admin")) return "admin";
  return null;
}

/** Kopfzeile; auf der Anmeldeseite blendet CSS sie aus (body:has(.login-page)) */
export function HeaderShell({ children }: { children: ReactNode }) {
  return <header className="app-header">{children}</header>;
}

/** Menüpunkte mit aktivem Reiter aus der Adresse (muss innerhalb von <Suspense> stehen) */
export function NavLinks({ spieltagHref, isAdmin }: { spieltagHref: string; isAdmin: boolean }) {
  return <NavItems spieltagHref={spieltagHref} isAdmin={isAdmin} active={sectionOf(usePathname())} />;
}

/** Menüpunkte ohne aktiven Reiter, als Platzhalter solange die Daten laden */
export function NavItems({ spieltagHref, isAdmin, active = null }: { spieltagHref: string; isAdmin: boolean; active?: Section | null }) {
  const nav: { key: Section; label: string; href: string }[] = [
    { key: "saison", label: "Saison", href: "/" },
    { key: "spieltag", label: "Spieltag", href: spieltagHref },
    { key: "tabelle", label: "Tabelle", href: "/tabelle" },
    { key: "statistik", label: "Statistik", href: "/statistik" },
    { key: "regeln", label: "Regeln", href: "/regeln" },
    { key: "archiv", label: "Archiv", href: "/archiv" },
    ...(isAdmin ? [{ key: "admin" as const, label: "Admin", href: "/admin" }] : []),
  ];
  return (
    <>
      {nav.map((n) => (
        <Link key={n.key} href={n.href} className="nav-link" aria-current={n.key === active ? "page" : undefined}>
          {n.label}
        </Link>
      ))}
    </>
  );
}
