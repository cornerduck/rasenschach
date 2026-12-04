"use client";

import { useEffect, useState } from "react";

/** Vollbild mit Taste F (nicht beim Tippen), Esc beendet es (macht der Browser). Dazu ein kleiner Knopf. */
export function FullscreenToggle() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const toggle = () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen?.().catch(() => {});
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "f" && e.key !== "F") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      toggle();
    };
    const onChange = () => setOn(!!document.fullscreenElement);
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, []);
  return (
    <button
      type="button"
      className="fullscreen-btn"
      onClick={() => (document.fullscreenElement ? void document.exitFullscreen() : void document.documentElement.requestFullscreen?.().catch(() => {}))}
      title={on ? "Vollbild beenden (Esc)" : "Vollbild (Taste F)"}
    >
      {on ? "Esc · Vollbild beenden" : "F · Vollbild"}
    </button>
  );
}
