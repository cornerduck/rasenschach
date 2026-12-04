-- =====================================================================
-- Rasenschach: Ablauf als Show in der Hauptansicht
-- Einmal komplett im SQL-Editor von Supabase ausführen. Ersetzt die Rechte aus
-- 20261119120000_vorbereitung_nur_admin.sql (die muss vorher nicht gelaufen sein).
-- Kann gefahrlos mehrfach ausgeführt werden.
--
-- - ?-Rad, Springer-Rad und Münzwurf: beide Spieler dürfen, jeweils nur einmal pro
--   Spieltag und nur in der richtigen Phase (erst 12 Thesen, dann beide Räder, dann Münze)
-- - Der Thesen-Draft startet automatisch mit dem Münzwurf
-- - Der Spieler-Draft startet automatisch mit dem 10. Thesenzug
-- - Thesen eintragen, Zurücksetzen und Auswertung bleiben nur für den Admin
-- =====================================================================

-- Gemeinsame Prüfung für die Vorbereitung (ohne Admin-Pflicht):
-- Spieltag sperren, Konto, Archiv, nicht abgeschlossen, noch kein Thesenzug, Deadline offen
create or replace function public.lock_matchday_for_prep(p_matchday_id bigint)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays;
  v_deadline timestamptz;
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
  v_deadline := public.matchday_deadline(p_matchday_id);
  if v_deadline is not null and now() >= v_deadline then
    raise exception 'Deadline vorbei';
  end if;
  return v_md;
end;
$$;

-- Räder erst, wenn alle 12 Thesen da sind
create or replace function public.spin_question_wheel(p_matchday_id bigint)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays := public.lock_matchday_for_prep(p_matchday_id);
  v_values public.question_value[] := enum_range(null::public.question_value);
begin
  if v_md.question_value is not null then raise exception 'Das ?-Rad wurde schon gedreht'; end if;
  if (select count(*) from public.theses where matchday_id = p_matchday_id) <> 12 then
    raise exception 'Erst trägt Bent die 12 Thesen ein';
  end if;
  update public.matchdays
  set question_value = v_values[1 + floor(random() * array_length(v_values, 1))::int]
  where id = p_matchday_id
  returning * into v_md;
  return v_md;
end;
$$;

create or replace function public.spin_knight_wheel(p_matchday_id bigint)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays := public.lock_matchday_for_prep(p_matchday_id);
  v_values public.knight_category[] := enum_range(null::public.knight_category);
begin
  if v_md.knight_category is not null then raise exception 'Das Springer-Rad wurde schon gedreht'; end if;
  if (select count(*) from public.theses where matchday_id = p_matchday_id) <> 12 then
    raise exception 'Erst trägt Bent die 12 Thesen ein';
  end if;
  update public.matchdays
  set knight_category = v_values[1 + floor(random() * array_length(v_values, 1))::int]
  where id = p_matchday_id
  returning * into v_md;
  return v_md;
end;
$$;

-- Münze erst nach beiden Rädern; der Wurf startet sofort den Thesen-Draft
create or replace function public.toss_coin(p_matchday_id bigint)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays := public.lock_matchday_for_prep(p_matchday_id);
begin
  if v_md.thesis_starter is not null then raise exception 'Die Münze wurde schon geworfen'; end if;
  if (select count(*) from public.theses where matchday_id = p_matchday_id) <> 12 then
    raise exception 'Erst trägt Bent die 12 Thesen ein';
  end if;
  if v_md.question_value is null or v_md.knight_category is null then
    raise exception 'Erst beide Räder drehen';
  end if;
  update public.matchdays
  set thesis_starter = (case when random() < 0.5 then 'bent' else 'bjoern' end)::public.manager_slot,
      thesis_draft_started_at = now()
  where id = p_matchday_id
  returning * into v_md;
  return v_md;
end;
$$;

-- Nur Admin: ein Rad oder den Münzwurf zurücksetzen ('frage', 'springer', 'start').
-- Da es noch keinen Thesenzug gibt, wird der Draft-Start mit aufgehoben.
create or replace function public.reset_matchday_prep(p_matchday_id bigint, p_what text)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays;
begin
  if not public.is_admin() then raise exception 'Nur für Admin'; end if;
  v_md := public.lock_matchday_for_prep(p_matchday_id);
  update public.matchdays set
    question_value = case when p_what in ('frage', 'alles') then null else question_value end,
    knight_category = case when p_what in ('springer', 'alles') then null else knight_category end,
    thesis_starter = null,
    thesis_draft_started_at = null
  where id = p_matchday_id
  returning * into v_md;
  return v_md;
end;
$$;

-- Manueller Draft-Start bleibt als Notlösung nur für den Admin (normal startet er automatisch)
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
  if v_md.thesis_draft_started_at is not null then return v_md; end if;
  if (select is_archived from public.seasons where id = v_md.season_id) then raise exception 'Saison ist archiviert'; end if;
  if v_md.closed_at is not null then raise exception 'Spieltag ist abgeschlossen'; end if;
  v_deadline := public.matchday_deadline(p_matchday_id);
  if v_deadline is not null and now() >= v_deadline then raise exception 'Deadline vorbei'; end if;
  if (select count(*) from public.theses where matchday_id = p_matchday_id) <> 12 then
    raise exception 'Es fehlen noch Thesen (12 nötig)';
  end if;
  if v_md.question_value is null or v_md.knight_category is null then raise exception 'Erst beide Räder drehen'; end if;
  if v_md.thesis_starter is null then raise exception 'Erst die Münze werfen'; end if;
  update public.matchdays set thesis_draft_started_at = now() where id = p_matchday_id returning * into v_md;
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
  if v_md.player_draft_started_at is not null then return v_md; end if;
  if (select is_archived from public.seasons where id = v_md.season_id) then raise exception 'Saison ist archiviert'; end if;
  if v_md.closed_at is not null then raise exception 'Spieltag ist abgeschlossen'; end if;
  v_deadline := public.matchday_deadline(p_matchday_id);
  if v_deadline is not null and now() >= v_deadline then raise exception 'Deadline vorbei'; end if;
  if v_md.thesis_starter is null then raise exception 'Erst die Münze werfen'; end if;
  if (select count(*) from public.thesis_picks where matchday_id = p_matchday_id) < 10 then
    raise exception 'Erst den Thesen-Draft abschließen';
  end if;
  update public.matchdays set player_draft_started_at = now() where id = p_matchday_id returning * into v_md;
  return v_md;
end;
$$;

-- Spieler-Draft startet automatisch mit dem 10. Thesenzug
create or replace function public.auto_start_player_draft()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.thesis_picks where matchday_id = new.matchday_id) >= 10 then
    update public.matchdays
    set player_draft_started_at = coalesce(player_draft_started_at, now())
    where id = new.matchday_id;
  end if;
  return null;
end;
$$;
drop trigger if exists thesis_picks_auto_start_player_draft on public.thesis_picks;
create trigger thesis_picks_auto_start_player_draft after insert on public.thesis_picks
for each row execute function public.auto_start_player_draft();
revoke execute on function public.auto_start_player_draft from public, anon, authenticated;

-- Spieler-Draft zurücksetzen: Züge weg; ist der Thesen-Draft fertig, läuft er sofort neu an
create or replace function public.reset_player_draft(p_matchday_id bigint)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays;
begin
  if not public.is_admin() then raise exception 'Nur für Admin'; end if;
  select * into v_md from public.matchdays where id = p_matchday_id for update;
  if v_md.id is null then raise exception 'Spieltag nicht gefunden'; end if;
  if v_md.closed_at is not null then raise exception 'Spieltag ist abgeschlossen und kann nicht zurückgesetzt werden'; end if;
  if (select is_archived from public.seasons where id = v_md.season_id) then
    raise exception 'Saison ist archiviert';
  end if;

  delete from public.player_picks where matchday_id = p_matchday_id;
  update public.matchdays
  set player_draft_started_at = case
    when (select count(*) from public.thesis_picks where matchday_id = p_matchday_id) >= 10 then now()
    else null end
  where id = p_matchday_id
  returning * into v_md;
  return v_md;
end;
$$;

revoke execute on function public.lock_matchday_for_prep from public, anon, authenticated;
revoke execute on function public.spin_question_wheel, public.spin_knight_wheel, public.toss_coin,
  public.reset_matchday_prep, public.start_thesis_draft, public.start_player_draft,
  public.reset_player_draft from public, anon;
grant execute on function public.spin_question_wheel, public.spin_knight_wheel, public.toss_coin,
  public.reset_matchday_prep, public.start_thesis_draft, public.start_player_draft,
  public.reset_player_draft to authenticated;

-- Laufende Spieltage nachziehen: schon vorbereitete Drafts starten wie nach neuer Regel
update public.matchdays md
set thesis_draft_started_at = now()
where md.thesis_draft_started_at is null
  and md.closed_at is null
  and md.thesis_starter is not null and md.question_value is not null and md.knight_category is not null
  and (select count(*) from public.theses t where t.matchday_id = md.id) = 12
  and coalesce(public.matchday_deadline(md.id) > now(), false);

update public.matchdays md
set player_draft_started_at = now()
where md.player_draft_started_at is null
  and md.closed_at is null
  and (select count(*) from public.thesis_picks p where p.matchday_id = md.id) >= 10
  and coalesce(public.matchday_deadline(md.id) > now(), false);
