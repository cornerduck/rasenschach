import { redirect } from "next/navigation";
import { Suspense } from "react";

/** Räder und Münzwurf laufen jetzt als Show in der Hauptansicht */
export default function Moved({ params }: PageProps<"/admin/spieltag/[nummer]/vorbereitung">) {
  return (
    <Suspense fallback={null}>
      <Go params={params} />
    </Suspense>
  );
}

async function Go({ params }: { params: PageProps<"/admin/spieltag/[nummer]/vorbereitung">["params"] }): Promise<null> {
  const { nummer } = await params;
  redirect(`/spieltag/${encodeURIComponent(nummer)}`);
}
