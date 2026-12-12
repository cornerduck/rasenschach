import { ClubLogo } from "@/components/ClubLogo";
import { formatKickoff, type MatchRow } from "@/lib/matchday/load";
import { shortKickoff } from "@/lib/ui/board-text";
import type { TableRow } from "@/lib/table/league-table";
import type { TableClub } from "@/lib/table/load";
import { clubLogo } from "@/lib/ui/club";

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** Die 9 Spiele des Spieltags mit Logos, Anstoß bzw. Ergebnis */
export function Fixtures({ matches, now }: { matches: MatchRow[]; now: number }) {
  if (!matches.length) return <p className="faint">Noch kein Spielplan.</p>;
  return (
    <ul className="fixture-list">
      {matches.map((m) => {
        const hasScore = m.home_goals !== null && m.away_goals !== null;
        const live = !m.is_finished && Date.parse(m.kickoff) <= now;
        return (
          <li key={m.id} className="fx">
            <span className="fx-team">
              <ClubLogo club={clubLogo(m.home)} size={18} decorative fallback="dot" />
              {m.home.code}
            </span>
            <span className={`fx-score${live ? " is-live" : ""}${hasScore ? "" : " is-time"}`} title={live ? "läuft" : formatKickoff(m.kickoff)}>
              {hasScore ? `${m.home_goals}:${m.away_goals}` : shortKickoff(m.kickoff)}
            </span>
            <span className="fx-team fx-away">
              {m.away.code}
              <ClubLogo club={clubLogo(m.away)} size={18} decorative fallback="dot" />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Kompakte Bundesligatabelle: Platz, Logo, Kürzel, Punkte, Diff */
export function MiniTable({ rows, clubs }: { rows: TableRow[]; clubs: TableClub[] }) {
  const byId = new Map(clubs.map((c) => [c.id, c]));
  return (
    <table className="mini-table">
      <thead>
        <tr>
          <th scope="col" className="num">#</th>
          <th scope="col" colSpan={2}>Verein</th>
          <th scope="col" className="num">Diff</th>
          <th scope="col" className="num">Pkt</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const c = byId.get(r.clubId);
          if (!c) return null;
          return (
            <tr key={r.clubId}>
              <td className="num faint">{r.place}</td>
              <td className="mt-logo"><ClubLogo club={c.logo} size={16} decorative fallback="dot" /></td>
              <td>{c.code}</td>
              <td className="num muted">{signed(r.diff)}</td>
              <td className="num mt-pts">{r.points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
