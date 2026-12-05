-- Auswertung nur durch Bent, Spieltage vor unserem Start, freie Namen zuordnen
--
-- 1. Thesen löst nur noch Bent (Admin) auf. Seine Auflösung gilt sofort als final, Björn
--    bestätigt nichts mehr. „Zurück auf offen“ geht mit p_outcome = null.
--    Die Spalten confirmed_* bleiben stehen (Altdaten), werden aber nur noch mitgeführt:
--    aufgelöst = beide true, offen = beide false.
-- 2. Abschließen geht, sobald alle Spiele beendet und alle gesetzten Thesen aufgelöst sind.
-- 3. Spieltage vor unserem ersten gespielten Spieltag (2026/27: 1 bis 9) werden als
--    abgeschlossen markiert, wenn dort nichts gesetzt wurde und alle Spiele beendet sind.
--    Sie bringen keine Punkte und zählen nicht in Stand und Statistik.
-- 4. Ligaweite Einträge mit freiem Namen werden, wenn eindeutig, einem Spieler zugeordnet.

-- ---------------------------------------------------------------------------
-- 1. Thesen auflösen: nur Admin, sofort final
-- ---------------------------------------------------------------------------
drop function if exists public.confirm_thesis(bigint, public.manager_slot);
drop function if exists public.confirm_thesis(bigint);
drop function if exists public.set_thesis_outcome(bigint, boolean, public.manager_slot);
drop function if exists public.set_thesis_outcome(bigint, boolean);

create function public.set_thesis_outcome(p_thesis_id bigint, p_outcome boolean)
returns public.theses
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.theses;
begin
  if not public.is_admin() then raise exception 'Nur Bent löst Thesen auf'; end if;
  perform public.guard_thesis_resolution(p_thesis_id);
  update public.theses set
    outcome = p_outcome,
    confirmed_bent = p_outcome is not null,
    confirmed_bjoern = p_outcome is not null,
    confirmed_bent_shared = false,
    confirmed_bjoern_shared = false
  where id = p_thesis_id
  returning * into v_row;
  return v_row;
end;
$$;

revoke execute on function public.set_thesis_outcome(bigint, boolean) from public, anon;
grant execute on function public.set_thesis_outcome(bigint, boolean) to authenticated;

-- Altdaten angleichen: was aufgelöst ist, gilt als final
update public.theses set
  confirmed_bent = outcome is not null,
  confirmed_bjoern = outcome is not null,
  confirmed_bent_shared = false,
  confirmed_bjoern_shared = false
where confirmed_bent is distinct from (outcome is not null)
   or confirmed_bjoern is distinct from (outcome is not null)
   or confirmed_bent_shared
   or confirmed_bjoern_shared;

-- ---------------------------------------------------------------------------
-- 2. Abschließen: alle Spiele beendet, alle gesetzten Thesen aufgelöst
-- ---------------------------------------------------------------------------
create or replace function public.guard_matchday_close()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.closed_at is not null and old.closed_at is null then
    if not exists (select 1 from public.matches where matchday_id = new.id) then
      raise exception 'Spieltag hat keine Spiele';
    end if;
    if exists (select 1 from public.matches where matchday_id = new.id and not is_finished) then
      raise exception 'Noch nicht alle Spiele gespielt (Nachholspiel abwarten)';
    end if;
    if exists (
      select 1 from public.thesis_picks tp join public.theses t on t.id = tp.thesis_id
      where tp.matchday_id = new.id and t.outcome is null
    ) then
      raise exception 'Noch nicht alle Thesen aufgelöst';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Spieltage vor unserem Start als abgeschlossen markieren
-- ---------------------------------------------------------------------------
update public.matchdays m set closed_at = now()
from public.seasons s
where s.id = m.season_id
  and not s.is_archived
  and m.closed_at is null
  and m.number < (
    select min(m2.number) from public.matchdays m2
    where m2.season_id = m.season_id
      and (exists (select 1 from public.player_picks pp where pp.matchday_id = m2.id)
           or exists (select 1 from public.thesis_picks tp where tp.matchday_id = m2.id))
  )
  and not exists (select 1 from public.player_picks pp where pp.matchday_id = m.id)
  and not exists (select 1 from public.thesis_picks tp where tp.matchday_id = m.id)
  and exists (select 1 from public.matches x where x.matchday_id = m.id)
  and not exists (select 1 from public.matches x where x.matchday_id = m.id and not x.is_finished);

-- ---------------------------------------------------------------------------
-- 4. Freie Namen in ligaweiten Einträgen einem Spieler zuordnen (nur eindeutige Treffer)
-- ---------------------------------------------------------------------------
create or replace function public.norm_name(p text)
returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(
    lower(translate(coalesce(p, ''),
      'ÁÀÂÄÃÅáàâäãåÇçČčĆćÉÈÊËéèêëĚěÍÌÎÏíìîïÑñŃńÓÒÔÖÕØóòôöõøŐőŠšŚśÚÙÛÜúùûüŰűŮůÝýÿŽžŹźŻżŁłĐđŘřŤťĎďĞğİıŞş',
      'AAAAAAaaaaaaCcCcCcEEEEeeeeEeIIIIiiiiNnNnOOOOOOooooooOoSsSsUUUUuuuuUuUuYyyZzZzZzLlDdRrTtDdGgIiSs')),
    '[^a-z0-9]+', ' ', 'g')
$$;

with candidates as (
  select lr.id as rank_id, p.id as player_id
  from public.league_ranks lr
  join public.matchdays md on md.id = lr.matchday_id
  join public.squad_memberships sm on sm.season_id = md.season_id
  join public.players p on p.id = sm.player_id
  where lr.player_id is null
    and nullif(trim(lr.player_name), '') is not null
    and (public.norm_name(p.full_name) = public.norm_name(lr.player_name)
         or public.norm_name(p.short_name) = public.norm_name(lr.player_name))
),
unique_match as (
  select rank_id, min(player_id) as player_id
  from candidates
  group by rank_id
  having count(distinct player_id) = 1
)
update public.league_ranks lr set player_id = u.player_id
from unique_match u
where lr.id = u.rank_id;
