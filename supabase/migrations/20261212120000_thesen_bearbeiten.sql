-- Thesen nachträglich bearbeiten (nur Admin)
--
-- edit_thesis: Text, Nummer und Spiel einer These ändern, in jeder Phase, auch wenn sie
-- schon gesetzt oder aufgelöst ist. Der Zug (welches Feld bei wem) und die Auflösung bleiben
-- erhalten, nur der Inhalt ändert sich. Wird eine Nummer gewählt, die schon vergeben ist,
-- tauschen die beiden Thesen ihre Nummern.
--
-- replace_thesis: eine noch nicht gesetzte These löschen und an derselben Nummer durch eine
-- neue ersetzen (neue These, keine Auflösung).

-- Nummern tauschen braucht eine Eindeutigkeitsprüfung erst am Ende der Anweisung bzw. Transaktion
alter table public.theses drop constraint theses_matchday_id_sort_order_key;
alter table public.theses add constraint theses_matchday_id_sort_order_key
  unique (matchday_id, sort_order) deferrable initially immediate;

-- Gesetzte Thesen bleiben gesperrt, außer Bent ändert sie bewusst über edit_thesis
create or replace function public.guard_thesis_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(current_setting('rasenschach.thesis_edit', true), '') = 'on' then
    return new;
  end if;
  if exists (select 1 from public.thesis_picks where thesis_id = old.id)
     and (new.text is distinct from old.text or new.match_id is distinct from old.match_id) then
    raise exception 'Diese These ist bereits gesetzt und kann nicht mehr geändert werden';
  end if;
  return new;
end;
$$;

create or replace function public.edit_thesis(
  p_thesis_id bigint,
  p_text text,
  p_match_id bigint,   -- null = Spieltagsthese
  p_sort_order int
)
returns public.theses
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.theses;
  v_text text := btrim(coalesce(p_text, ''));
begin
  if not public.is_admin() then raise exception 'Nur für Admin'; end if;
  select * into v_t from public.theses where id = p_thesis_id;
  if v_t.id is null then raise exception 'These nicht gefunden'; end if;
  -- Spieltag sperren, damit nicht zwei Änderungen gleichzeitig Nummern tauschen
  perform 1 from public.matchdays where id = v_t.matchday_id for update;
  if (select s.is_archived from public.matchdays m join public.seasons s on s.id = m.season_id where m.id = v_t.matchday_id) then
    raise exception 'Saison ist archiviert';
  end if;
  if v_text = '' then raise exception 'Die These braucht einen Text'; end if;
  if p_sort_order is null or p_sort_order not between 1 and 12 then raise exception 'Nummer muss zwischen 1 und 12 liegen'; end if;
  if p_match_id is not null and not exists (
    select 1 from public.matches where id = p_match_id and matchday_id = v_t.matchday_id
  ) then
    raise exception 'Das Spiel gehört nicht zu diesem Spieltag';
  end if;

  perform set_config('rasenschach.thesis_edit', 'on', true);
  set constraints public.theses_matchday_id_sort_order_key deferred;

  if p_sort_order <> v_t.sort_order then
    update public.theses set sort_order = v_t.sort_order
    where matchday_id = v_t.matchday_id and sort_order = p_sort_order;
  end if;

  update public.theses set
    text = v_text,
    match_id = p_match_id,
    kind = case when p_match_id is null then 'spieltag' else 'spiel' end::public.thesis_kind,
    sort_order = p_sort_order
  where id = p_thesis_id
  returning * into v_t;

  set constraints public.theses_matchday_id_sort_order_key immediate;
  perform set_config('rasenschach.thesis_edit', '', true);
  return v_t;
end;
$$;

create or replace function public.replace_thesis(
  p_thesis_id bigint,
  p_text text,
  p_match_id bigint
)
returns public.theses
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.theses;
  v_text text := btrim(coalesce(p_text, ''));
begin
  if not public.is_admin() then raise exception 'Nur für Admin'; end if;
  select * into v_t from public.theses where id = p_thesis_id;
  if v_t.id is null then raise exception 'These nicht gefunden'; end if;
  perform 1 from public.matchdays where id = v_t.matchday_id for update;
  if (select s.is_archived from public.matchdays m join public.seasons s on s.id = m.season_id where m.id = v_t.matchday_id) then
    raise exception 'Saison ist archiviert';
  end if;
  if exists (select 1 from public.thesis_picks where thesis_id = p_thesis_id) then
    raise exception 'Diese These ist schon gesetzt und kann nur bearbeitet, nicht ersetzt werden';
  end if;
  if v_text = '' then raise exception 'Die These braucht einen Text'; end if;
  if p_match_id is not null and not exists (
    select 1 from public.matches where id = p_match_id and matchday_id = v_t.matchday_id
  ) then
    raise exception 'Das Spiel gehört nicht zu diesem Spieltag';
  end if;

  delete from public.theses where id = p_thesis_id;
  insert into public.theses (matchday_id, sort_order, kind, match_id, text)
  values (v_t.matchday_id, v_t.sort_order,
          case when p_match_id is null then 'spieltag' else 'spiel' end::public.thesis_kind,
          p_match_id, v_text)
  returning * into v_t;
  return v_t;
end;
$$;

revoke execute on function public.edit_thesis, public.replace_thesis from public, anon;
grant execute on function public.edit_thesis, public.replace_thesis to authenticated;
