import { redirect } from "next/navigation";
import { Suspense } from "react";

/** Alte Adresse: liegt jetzt im Admin-Bereich */
export default function Moved({ params }: PageProps<"/spieltag/[nummer]/thesen">) {
  return (
    <Suspense fallback={null}>
      <Go params={params} />
    </Suspense>
  );
}

async function Go({ params }: { params: PageProps<"/spieltag/[nummer]/thesen">["params"] }): Promise<null> {
  const { nummer } = await params;
  redirect(`/admin/spieltag/${encodeURIComponent(nummer)}/thesen`);
}
