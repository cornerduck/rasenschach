import { redirect } from "next/navigation";
import { Suspense } from "react";

/** Alte Adresse: alles läuft jetzt in der Hauptansicht des Spieltags */
export default function Moved({ params }: PageProps<"/spieltag/[nummer]/spieler-draft">) {
  return (
    <Suspense fallback={null}>
      <Go params={params} />
    </Suspense>
  );
}

async function Go({ params }: { params: PageProps<"/spieltag/[nummer]/spieler-draft">["params"] }): Promise<null> {
  const { nummer } = await params;
  redirect(`/spieltag/${encodeURIComponent(nummer)}`);
}
