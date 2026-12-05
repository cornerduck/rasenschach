"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type Section = "spieltag" | "saison" | "liga" | "statistik" | "regeln" | "admin";

export function sectionOf(path: string): Section | null {
  if (path === "/" || path.startsWith("/spieltag")) return "spieltag";
  if (path.startsWith("/saison")) return "saison";
  if (path.startsWith("/liga")) return "liga";
  if (path.startsWith("/statistik")) return "statistik";
  if (path.startsWith("/regeln")) return "regeln";
  if (path.startsWith("/admin")) return "admin";
  return null;
}

/** Kopfzeile; auf der Anmeldeseite blendet CSS sie aus (body:has(.login-page)) */
export function HeaderShell({ children }: { children: ReactNode }) {
  return <header className="app-header">{children}</header>;
}

const MAIN: { key: Section; label: string; href: string }[] = [
  { key: "spieltag", label: "Spieltag", href: "/" },
  { key: "saison", label: "Saison", href: "/saison" },
  { key: "liga", label: "Liga", href: "/liga" },
  { key: "statistik", label: "Statistik", href: "/statistik" },
];

/** Hauptmenü mit aktivem Reiter aus der Adresse (muss innerhalb von <Suspense> stehen) */
export function NavLinks() {
  return <NavItems active={sectionOf(usePathname())} />;
}

/** Hauptmenü ohne aktiven Reiter, als Platzhalter solange die Adresse noch nicht bekannt ist */
export function NavItems({ active = null }: { active?: Section | null }) {
  return (
    <>
      {MAIN.map((n) => (
        <Link key={n.key} href={n.href} className="nav-link" aria-current={n.key === active ? "page" : undefined}>
          {n.label}
        </Link>
      ))}
    </>
  );
}

/** Symbole oben rechts: Regeln (?) für beide, Admin (Zahnrad) nur für Bent */
export function NavIcons({ isAdmin }: { isAdmin: boolean }) {
  return <NavIconItems isAdmin={isAdmin} active={sectionOf(usePathname())} />;
}

export function NavIconItems({ isAdmin, active = null }: { isAdmin: boolean; active?: Section | null }) {
  return (
    <>
      <Link href="/regeln" className="nav-icon" aria-label="Regeln" title="Regeln" aria-current={active === "regeln" ? "page" : undefined}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <path d="M9.4 9.3a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.4-2.6 4" />
          <circle cx="12" cy="17.4" r="0.6" fill="currentColor" />
        </svg>
      </Link>
      {isAdmin && (
        <Link href="/admin" className="nav-icon" aria-label="Admin" title="Admin" aria-current={active === "admin" ? "page" : undefined}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </Link>
      )}
    </>
  );
}
