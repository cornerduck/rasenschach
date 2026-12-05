"use client";

import { useState, type ReactNode } from "react";

/** Linke Box mit zwei Reitern: Partien und Tabelle */
export function InfoTabs({ fixtures, table }: { fixtures: ReactNode; table: ReactNode }) {
  const [tab, setTab] = useState<"partien" | "tabelle">("partien");
  return (
    <section className="side-box info-box" aria-label="Partien und Tabelle">
      <div className="side-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "partien"} className="side-tab" onClick={() => setTab("partien")}>
          Partien
        </button>
        <button type="button" role="tab" aria-selected={tab === "tabelle"} className="side-tab" onClick={() => setTab("tabelle")}>
          Tabelle
        </button>
      </div>
      <div className="side-box-body" role="tabpanel">
        {tab === "partien" ? fixtures : table}
      </div>
    </section>
  );
}
