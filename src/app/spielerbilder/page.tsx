import { redirect } from "next/navigation";

/** Alte Adresse: liegt jetzt im Admin-Bereich */
export default function Moved() {
  redirect("/admin/spielerbilder");
}
