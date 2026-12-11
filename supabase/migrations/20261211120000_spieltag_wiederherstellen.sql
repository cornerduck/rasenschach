-- Spieltag manuell wiederherstellen (nur Admin)
--
-- Setzt einen Spieltag direkt in den Zustand „beide Drafts fertig“: 12 Thesen, wer den
-- Thesen-Draft begonnen hat, ?-Feld-Wert, Springer-Kategorie, die 10 gesetzten Thesen und die
-- 10 gesetzten Spieler. Ohne Räder, Münze und Draft-Ablauf, auch nach der Deadline.
--
-- Vorhandene Thesen und Züge dieses Spieltags werden dabei ersetzt. Gesperrt, wenn der
-- Spieltag abgeschlossen ist oder schon eine These aufgelöst wurde (damit keine Auswertung
-- verloren geht).
--
-- Zugnummern: Thesen-Draft nach Schlangenreihenfolge ab dem Starter (S, A, A, S, S, A, A, S, S, A),
-- Spieler-Draft genauso ab dem anderen. Innerhalb eines Spielers in der übergebenen Reihenfolge.

create or replace function public.restore_matchday(
  p_matchday_id bigint,
  p_theses jsonb,          -- 12 Einträge: {"kind": "spieltag"|"spiel", "match_id": null|id, "text": "..."}
  p_thesis_starter public.manager_slot,
  p_question_value public.question_value,
  p_knight_category public.knight_category,
  p_thesis_picks jsonb,    -- 10 Einträge: {"manager": "bent", "field": "plus_1", "thesis": 1..12}
  p_player_picks jsonb     -- 10 Einträge: {"manager": "bent", "piece": "turm", "player_id": 123}
)
returns public.matchdays
language plpgsql security definer set search_path = '' as $$
declare
  v_md public.matchdays;
  v_other public.manager_slot;
  v_snake int[] := array[0, 1, 1, 0, 0, 1, 1, 0, 0, 1]; -- 0 = wer beginnt, 1 = der andere
  v_ids bigint[];
  v_id bigint;
  v_t jsonb;
  v_m public.manager_slot;
  v_i int;
  v_k int;
  v_used int[];
  v_list jsonb;
begin
  if not public.is_admin() then raise exception 'Nur für Admin'; end if;
  select * into v_md from public.matchdays where id = p_matchday_id for update;
  if v_md.id is null then raise exception 'Spieltag nicht gefunden'; end if;
  if v_md.closed_at is not null then raise exception 'Spieltag ist abgeschlossen. Erst wieder öffnen.'; end if;
  if (select is_archived from public.seasons where id = v_md.season_id) then raise exception 'Saison ist archiviert'; end if;
  if exists (select 1 from public.theses where matchday_id = p_matchday_id and outcome is not null) then
    raise exception 'Hier sind schon Thesen aufgelöst. Wiederherstellen würde die Auswertung löschen.';
  end if;

  -- Eingaben prüfen
  if p_thesis_starter is null or p_question_value is null or p_knight_category is null then
    raise exception 'Bitte Starter, ?-Feld-Wert und Springer-Kategorie festlegen';
  end if;
  if jsonb_array_length(coalesce(p_theses, '[]')) <> 12 then raise exception 'Es braucht genau 12 Thesen'; end if;
  if exists (select 1 from jsonb_array_elements(p_theses) t where coalesce(trim(t ->> 'text'), '') = '') then
    raise exception 'Jede These braucht einen Text';
  end if;
  if jsonb_array_length(coalesce(p_thesis_picks, '[]')) <> 10 then raise exception 'Es braucht genau 10 gesetzte Thesen (5 je Spieler)'; end if;
  if jsonb_array_length(coalesce(p_player_picks, '[]')) <> 10 then raise exception 'Es braucht genau 10 gesetzte Spieler (5 je Spieler)'; end if;
  foreach v_m in array array['bent', 'bjoern']::public.manager_slot[] loop
    if (select count(*) from jsonb_array_elements(p_thesis_picks) x where (x ->> 'manager')::public.manager_slot = v_m) <> 5 then
      raise exception 'Jeder hat genau 5 Thesenfelder';
    end if;
    if (select count(*) from jsonb_array_elements(p_player_picks) x where (x ->> 'manager')::public.manager_slot = v_m) <> 5 then
      raise exception 'Jeder hat genau 5 Figuren';
    end if;
  end loop;
  if exists (select 1 from jsonb_array_elements(p_thesis_picks) x where (x ->> 'thesis')::int not between 1 and 12) then
    raise exception 'Ungültige These';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_player_picks) x
    where not exists (select 1 from public.squad_memberships sm where sm.season_id = v_md.season_id and sm.player_id = (x ->> 'player_id')::bigint)
  ) then
    raise exception 'Ein Spieler ist nicht im Kader dieser Saison';
  end if;

  -- Alten Stand ersetzen (Reihenfolge wegen der Schutz-Trigger: erst Züge, dann Thesen)
  delete from public.player_picks where matchday_id = p_matchday_id;
  delete from public.thesis_picks where matchday_id = p_matchday_id;
  delete from public.theses where matchday_id = p_matchday_id;

  update public.matchdays set
    thesis_starter = p_thesis_starter,
    question_value = p_question_value,
    knight_category = p_knight_category,
    thesis_draft_started_at = coalesce(thesis_draft_started_at, now()),
    player_draft_started_at = coalesce(player_draft_started_at, now())
  where id = p_matchday_id;

  -- 12 Thesen in der übergebenen Reihenfolge
  v_ids := array[]::bigint[];
  for v_i in 1..12 loop
    v_t := p_theses -> (v_i - 1);
    insert into public.theses (matchday_id, sort_order, kind, match_id, text)
    values (p_matchday_id, v_i, coalesce(v_t ->> 'kind', 'spieltag')::public.thesis_kind, nullif(v_t ->> 'match_id', '')::bigint, trim(v_t ->> 'text'))
    returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;

  -- Thesen-Züge in Schlangenreihenfolge ab dem Starter
  v_other := case when p_thesis_starter = 'bent' then 'bjoern'::public.manager_slot else 'bent'::public.manager_slot end;
  v_used := array[0, 0];
  for v_i in 1..10 loop
    v_m := case when v_snake[v_i] = 0 then p_thesis_starter else v_other end;
    v_k := v_used[v_snake[v_i] + 1] + 1;
    v_used[v_snake[v_i] + 1] := v_k;
    select jsonb_agg(x) into v_list from jsonb_array_elements(p_thesis_picks) x where (x ->> 'manager')::public.manager_slot = v_m;
    v_t := v_list -> (v_k - 1);
    insert into public.thesis_picks (matchday_id, manager, field, thesis_id, pick_no, created_by)
    values (p_matchday_id, v_m, (v_t ->> 'field')::public.thesis_field, v_ids[(v_t ->> 'thesis')::int], v_i, auth.uid());
  end loop;

  -- Spieler-Züge in Schlangenreihenfolge ab dem anderen
  v_used := array[0, 0];
  for v_i in 1..10 loop
    v_m := case when v_snake[v_i] = 0 then v_other else p_thesis_starter end;
    v_k := v_used[v_snake[v_i] + 1] + 1;
    v_used[v_snake[v_i] + 1] := v_k;
    select jsonb_agg(x) into v_list from jsonb_array_elements(p_player_picks) x where (x ->> 'manager')::public.manager_slot = v_m;
    v_t := v_list -> (v_k - 1);
    insert into public.player_picks (matchday_id, manager, piece, player_id, pick_no, created_by)
    values (p_matchday_id, v_m, (v_t ->> 'piece')::public.piece, (v_t ->> 'player_id')::bigint, v_i, auth.uid());
  end loop;

  select * into v_md from public.matchdays where id = p_matchday_id;
  return v_md;
end;
$$;

revoke execute on function public.restore_matchday(bigint, jsonb, public.manager_slot, public.question_value, public.knight_category, jsonb, jsonb) from public, anon;
grant execute on function public.restore_matchday(bigint, jsonb, public.manager_slot, public.question_value, public.knight_category, jsonb, jsonb) to authenticated;
