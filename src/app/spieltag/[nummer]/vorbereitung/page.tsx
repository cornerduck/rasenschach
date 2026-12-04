import { redirect } from "next/navigation";
import { Suspense } from "react";

/** Alte Adresse: liegt jetzt im Admin-Bereich */
export default function Moved({ params }: PageProps<"/spieltag/[nummer]/vorbereitung">) {
  return (
    <Suspense fallback={null}>
      <Go params={params} />
    </Suspense>
  );
}

async function Go({ params }: { params: PageProps<"/spieltag/[nummer]/vorbereitung">["params"] }): Promise<null> {
  const { nummer } = await params;
  redirect(`/admin/spieltag/${encodeURIComponent(nummer)}/vorbereitung`);
}
