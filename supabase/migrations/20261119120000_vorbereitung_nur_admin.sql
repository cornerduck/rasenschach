-- Spielvorbereitung und Draft-Start nur noch für den Admin (Bent).
-- Betrifft: ?-Rad, Springer-Rad, Münzwurf (alle über lock_matchday_for_prep),
-- Thesen-Draft starten, Spieler-Draft starten. Ziehen und Bestätigen bleiben für beide.
-- Kann gefahrlos mehrfach ausgeführt werden.

create or replace function public.lock_matchday_for_prep(p_matchday_id bigint)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays;
  v_deadline timestamptz;
begin
  if public.my_slot() is null then raise exception 'Kein Profil für dieses Konto'; end if;
  if not public.is_admin() then raise exception 'Nur der Admin bereitet den Spieltag vor'; end if;
  select * into v_md from public.matchdays where id = p_matchday_id for update;
  if v_md.id is null then raise exception 'Spieltag nicht gefunden'; end if;
  if (select is_archived from public.seasons where id = v_md.season_id) then
    raise exception 'Saison ist archiviert';
  end if;
  if exists (select 1 from public.thesis_picks where matchday_id = p_matchday_id) then
    raise exception 'Der Thesen-Draft hat schon begonnen, die Vorbereitung ist gesperrt';
  end if;
  v_deadline := public.matchday_deadline(p_matchday_id);
  if v_deadline is not null and now() >= v_deadline then
    raise exception 'Deadline vorbei';
  end if;
  return v_md;
end;
$$;

create or replace function public.start_thesis_draft(p_matchday_id bigint)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays;
  v_deadline timestamptz;
begin
  if public.my_slot() is null then raise exception 'Kein Profil für dieses Konto'; end if;
  if not public.is_admin() then raise exception 'Nur der Admin startet den Draft'; end if;
  select * into v_md from public.matchdays where id = p_matchday_id for update;
  if v_md.id is null then raise exception 'Spieltag nicht gefunden'; end if;
  if v_md.thesis_draft_started_at is not null then return v_md; end if; -- schon gestartet: nichts zu tun
  if (select is_archived from public.seasons where id = v_md.season_id) then
    raise exception 'Saison ist archiviert';
  end if;
  if v_md.closed_at is not null then raise exception 'Spieltag ist abgeschlossen'; end if;
  v_deadline := public.matchday_deadline(p_matchday_id);
  if v_deadline is not null and now() >= v_deadline then raise exception 'Deadline vorbei'; end if;
  if (select count(*) from public.theses where matchday_id = p_matchday_id) <> 12 then
    raise exception 'Es fehlen noch Thesen (12 nötig)';
  end if;
  if v_md.question_value is null or v_md.knight_category is null then
    raise exception 'Erst beide Räder drehen';
  end if;
  if v_md.thesis_starter is null then raise exception 'Erst festlegen, wer beginnt'; end if;

  update public.matchdays set thesis_draft_started_at = now()
  where id = p_matchday_id
  returning * into v_md;
  return v_md;
end;
$$;

create or replace function public.start_player_draft(p_matchday_id bigint)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays;
  v_deadline timestamptz;
begin
  if public.my_slot() is null then raise exception 'Kein Profil für dieses Konto'; end if;
  if not public.is_admin() then raise exception 'Nur der Admin startet den Draft'; end if;
  select * into v_md from public.matchdays where id = p_matchday_id for update;
  if v_md.id is null then raise exception 'Spieltag nicht gefunden'; end if;
  if v_md.player_draft_started_at is not null then return v_md; end if; -- schon gestartet: nichts zu tun
  if (select is_archived from public.seasons where id = v_md.season_id) then
    raise exception 'Saison ist archiviert';
  end if;
  if v_md.closed_at is not null then raise exception 'Spieltag ist abgeschlossen'; end if;
  v_deadline := public.matchday_deadline(p_matchday_id);
  if v_deadline is not null and now() >= v_deadline then raise exception 'Deadline vorbei'; end if;
  if v_md.thesis_starter is null then raise exception 'Erst festlegen, wer beginnt'; end if;
  if (select count(*) from public.thesis_picks where matchday_id = p_matchday_id) < 10 then
    raise exception 'Erst den Thesen-Draft abschließen';
  end if;

  update public.matchdays set player_draft_started_at = now()
  where id = p_matchday_id
  returning * into v_md;
  return v_md;
end;
$$;
