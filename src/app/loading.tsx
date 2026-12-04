/** Lade-Platzhalter beim Seitenwechsel: Die Menüleiste bleibt stehen, nur der Inhalt wartet kurz. */
export default function Loading() {
  return (
    <main className="page" aria-busy="true" aria-label="Seite lädt">
      <div className="skeleton" style={{ height: 44, maxWidth: 360 }} />
      <div className="skeleton" style={{ minHeight: 220 }} />
      <div className="skeleton" style={{ minHeight: 320 }} />
    </main>
  );
}
