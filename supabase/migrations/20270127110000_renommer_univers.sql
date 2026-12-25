-- Story 9.9 a) : renommer un univers (Admin seulement, journalisé par le déclencheur univers_journaliser). Aucune suppression.
-- Site en français uniquement : un nom anglais qui n'était que la copie du français suit le nouveau nom ; une vraie valeur anglaise est gardée.
create function public.renommer_univers(p_auteur jsonb, p_univers uuid, p_nom_fr text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nom_fr text := btrim(coalesce(p_nom_fr, ''));
  v_nom_en text;
  v_actuel public.univers%rowtype;
begin
  perform public.exiger_admin(p_auteur);
  if char_length(v_nom_fr) < 1 or char_length(v_nom_fr) > 60 then
    raise exception 'KS_UNIVERS_INVALIDE' using errcode = 'P0001';
  end if;
  select * into v_actuel from public.univers where id = p_univers for update;
  if not found then
    raise exception 'KS_UNIVERS_INTROUVABLE' using errcode = 'P0001';
  end if;
  v_nom_en := case when lower(v_actuel.nom_en) = lower(v_actuel.nom_fr) then v_nom_fr else v_actuel.nom_en end;
  if exists (select 1 from public.univers u where u.id <> p_univers and (lower(u.nom_fr) = lower(v_nom_fr) or lower(u.nom_en) = lower(v_nom_en))) then
    raise exception 'KS_UNIVERS_EXISTE' using errcode = 'P0001';
  end if;

  perform set_config('ks.auteur', p_auteur::text, true);
  begin
    update public.univers set nom_fr = v_nom_fr, nom_en = v_nom_en where id = p_univers;
  exception when unique_violation then
    -- Deux écritures simultanées du même nom.
    raise exception 'KS_UNIVERS_EXISTE' using errcode = 'P0001';
  end;
end;
$$;
revoke all on function public.renommer_univers(jsonb, uuid, text) from public, anon, authenticated;
grant execute on function public.renommer_univers(jsonb, uuid, text) to service_role;
