-- 1. Ein Spieltag kann erst vorbereitet werden, wenn der vorherige abgeschlossen ist
-- 2. „Trotzdem abschließen“: Spieltag abschließen, obwohl noch Spiele (Nachholspiele) fehlen
--
-- Zu 1: Gilt für alles, was über lock_matchday_for_prep läuft (Thesen speichern, Räder,
-- Münzwurf, Thesen-Draft starten). Hat der Spieltag schon Thesen, bleibt er offen, auch wenn
-- der vorherige später wieder geöffnet wird (z. B. um ein Nachholspiel nachzutragen).

create or replace function public.lock_matchday_for_prep(p_matchday_id bigint)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays;
  v_deadline timestamptz;
  v_prev public.matchdays;
begin
  if public.my_slot() is null then raise exception 'Kein Profil für dieses Konto'; end if;
  select * into v_md from public.matchdays where id = p_matchday_id for update;
  if v_md.id is null then raise exception 'Spieltag nicht gefunden'; end if;
  if (select is_archived from public.seasons where id = v_md.season_id) then
    raise exception 'Saison ist archiviert';
  end if;
  if v_md.closed_at is not null then raise exception 'Spieltag ist abgeschlossen'; end if;
  if exists (select 1 from public.thesis_picks where matchday_id = p_matchday_id) then
    raise exception 'Der Thesen-Draft hat schon begonnen, die Vorbereitung ist gesperrt';
  end if;
  select * into v_prev from public.matchdays where season_id = v_md.season_id and number = v_md.number - 1;
  if v_prev.id is not null and v_prev.closed_at is null
     and not exists (select 1 from public.theses where matchday_id = p_matchday_id) then
    raise exception 'Erst Spieltag % abschließen, dann diesen vorbereiten', v_prev.number;
  end if;
  v_deadline := public.matchday_deadline(p_matchday_id);
  if v_deadline is not null and now() >= v_deadline then
    raise exception 'Deadline vorbei';
  end if;
  return v_md;
end;
$$;
revoke execute on function public.lock_matchday_for_prep from public, anon, authenticated;

-- Zu 2: Der Trigger lässt nicht beendete Spiele zu, wenn close_matchday mit p_force läuft.
-- Thesen müssen weiterhin alle aufgelöst sein.
create or replace function public.guard_matchday_close()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.closed_at is not null and old.closed_at is null then
    if not exists (select 1 from public.matches where matchday_id = new.id) then
      raise exception 'Spieltag hat keine Spiele';
    end if;
    if coalesce(current_setting('rasenschach.close_force', true), '') <> 'on'
       and exists (select 1 from public.matches where matchday_id = new.id and not is_finished) then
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

drop function if exists public.close_matchday(bigint);
create function public.close_matchday(p_matchday_id bigint, p_force boolean default false)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays := public.lock_matchday_for_scoring(p_matchday_id);
begin
  if (select count(*) from public.player_picks where matchday_id = p_matchday_id) = 0
     and (select count(*) from public.thesis_picks where matchday_id = p_matchday_id) = 0 then
    raise exception 'An diesem Spieltag wurde nicht gespielt';
  end if;
  if p_force then
    perform set_config('rasenschach.close_force', 'on', true);
  end if;
  update public.matchdays set closed_at = now() where id = p_matchday_id returning * into v_md;
  perform set_config('rasenschach.close_force', '', true);
  return v_md;
end;
$$;
revoke execute on function public.close_matchday from public, anon;
grant execute on function public.close_matchday to authenticated;
