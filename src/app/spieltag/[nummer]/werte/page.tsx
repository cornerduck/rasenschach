import { redirect } from "next/navigation";
import { Suspense } from "react";

/** Alte Adresse: liegt jetzt im Admin-Bereich */
export default function Moved({ params }: PageProps<"/spieltag/[nummer]/werte">) {
  return (
    <Suspense fallback={null}>
      <Go params={params} />
    </Suspense>
  );
}

async function Go({ params }: { params: PageProps<"/spieltag/[nummer]/werte">["params"] }): Promise<null> {
  const { nummer } = await params;
  redirect(`/admin/spieltag/${encodeURIComponent(nummer)}/werte`);
}
