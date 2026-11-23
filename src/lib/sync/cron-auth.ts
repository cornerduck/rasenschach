import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Prüft den Authorization-Header eines Cron-Aufrufs gegen CRON_SECRET.
 * Vercel schickt ihn automatisch als „Bearer <CRON_SECRET>“. Ohne gesetztes Geheimnis wird alles abgelehnt.
 */
export function cronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !header) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`));
}
