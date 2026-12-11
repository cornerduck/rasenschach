"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

/** Worauf das Brett gerade schaut: Thesen-Draft, Spieler-Draft oder alles */
export type Focus = "theses" | "players" | null;

const STORAGE_KEY = "rasenschach:brett-fokus";
const FocusContext = createContext<{
  showAll: boolean;
  toggle: () => void;
} | null>(null);

/** Merkt sich, ob während eines Drafts kurz das ganze Spielfeld gezeigt wird */
export function FocusScope({ children }: { children: ReactNode }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <FocusContext.Provider
      value={{ showAll, toggle: () => setShowAll((s) => !s) }}
    >
      {children}
    </FocusContext.Provider>
  );
}

/** Dezenter Umschalter in der Spieltagsleiste (nur während der Drafts) */
export function FocusToggle({ focus }: { focus: Exclude<Focus, null> }) {
  const ctx = useContext(FocusContext);
  if (!ctx) return null;
  const label = ctx.showAll
    ? focus === "theses"
      ? "Zurück zu den Thesen"
      : "Zurück zu den Spielern"
    : "Ganzes Spielfeld zeigen";
  return (
    <button
      type="button"
      className={`focus-toggle${ctx.showAll ? " is-on" : ""}`}
      aria-pressed={ctx.showAll}
      onClick={ctx.toggle}
    >
      {label}
    </button>
  );
}

const read = (): string | null => {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};
const write = (v: string) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, v);
  } catch {
    /* ohne Speicher: kein Übergang beim nächsten Wechsel */
  }
};

/**
 * Brett mit Fokus: blendet je nach Phase die Spieler- oder die Thesenreihen aus und vergrößert
 * den Rest. Wechselt die Phase (neue Seite), startet das Brett im alten Zustand und gleitet
 * in den neuen, damit der Wechsel als kleine Show wirkt.
 */
export function FocusBoard({
  focus,
  children,
}: {
  focus: Focus;
  children: ReactNode;
}) {
  const ctx = useContext(FocusContext);
  const effective = ctx?.showAll ? null : focus;
  const value = effective ?? "all";
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prev = read();
    write(value);
    if (
      !prev ||
      prev === value ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    // vorherigen Zustand ohne Übergang setzen, Layout erzwingen, dann in den neuen gleiten
    // (ohne requestAnimationFrame: das ruht in Tabs im Hintergrund)
    el.dataset.focus = prev;
    el.classList.add("no-anim");
    void el.offsetHeight;
    el.classList.remove("no-anim");
    void el.offsetHeight;
    el.dataset.focus = value;
  }, [value]);

  return (
    <div className="chess-wrap">
      <div ref={ref} className="chess" data-focus={value}>
        {children}
      </div>
    </div>
  );
}
