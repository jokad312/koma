-- Story 9.9 a) : planification des deux purges déjà écrites et testées (routes POST /api/cron/purger-galerie-attente et /api/cron/purger-candidatures-stand).
-- Même modèle que galerie_evenement_declencher : sans les secrets Vault site_url et cron_secret, rien n'est appelé.
create function public.purge_declencher(p_route text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  -- Liste fermée : le secret du Cron ne part que vers ces deux routes.
  if p_route is null or p_route not in ('purger-galerie-attente', 'purger-candidatures-stand') then
    raise exception 'KS_PURGE_INCONNUE' using errcode = 'P0001';
  end if;
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'site_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
    if v_url is null or v_secret is null then
      raise notice 'purge_declencher : secrets Vault site_url / cron_secret absents, rien envoyé';
      return false;
    end if;
    perform net.http_post(
      url := rtrim(v_url, '/') || '/api/cron/' || p_route,
      headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
      body := '{}'::jsonb
    );
    return true;
  exception when others then
    raise notice 'purge_declencher : appel impossible (%)', sqlstate;
    return false;
  end;
end;
$$;
revoke all on function public.purge_declencher(text) from public, anon, authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purger-galerie-attente', '23 2 * * *', 'select public.purge_declencher(''purger-galerie-attente'')');
    perform cron.schedule('purger-candidatures-stand', '41 2 * * *', 'select public.purge_declencher(''purger-candidatures-stand'')');
  else
    raise notice 'pg_cron indisponible : purges non planifiées';
  end if;
exception when others then
  raise notice 'planification des purges impossible (%)', sqlstate;
end
$$;
