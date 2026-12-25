-- Story 9.9 a) : purges planifiées (liste fermée, rien sans secrets Vault, fermées aux clients) et renommage d'univers. Données TEST_ annulées à la fin.
begin;
select plan(19);

select ok(not public.purge_declencher('purger-galerie-attente'), 'sans secrets Vault, la purge de galerie-attente n''appelle rien');
select ok(not public.purge_declencher('purger-candidatures-stand'), 'sans secrets Vault, la purge des candidatures n''appelle rien');
select throws_ok($$ select public.purge_declencher('autre-route') $$, 'P0001', 'KS_PURGE_INCONNUE', 'aucune autre route ne reçoit le secret');
select throws_ok($$ select public.purge_declencher(null) $$, 'P0001', 'KS_PURGE_INCONNUE', 'route absente refusée');
select is(
  (select count(*)::int from unnest(array['anon', 'authenticated', 'service_role']) r where has_function_privilege(r, 'public.purge_declencher(text)', 'execute')),
  0, 'purge_declencher est fermée à tous les rôles'
);
select is(
  (select count(*)::int from cron.job where active and schedule in ('23 2 * * *', '41 2 * * *')
    and command in ('select public.purge_declencher(''purger-galerie-attente'')', 'select public.purge_declencher(''purger-candidatures-stand'')')),
  2, 'les deux purges sont planifiées une fois par jour'
);

select set_config('ks.auteur', '{"type":"systeme","nom":"test"}', true);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'test-un1@example.invalid', '{}'),
  ('00000000-0000-0000-0000-0000000000d2', 'test-un2@example.invalid', '{}');
select public.attribuer_role('{"type":"systeme","nom":"test"}'::jsonb, '00000000-0000-0000-0000-0000000000d1', 'admin');
create function pg_temp.adm() returns jsonb language sql as $$ select '{"type":"compte","id":"00000000-0000-0000-0000-0000000000d1","role":"admin"}'::jsonb $$;
create function pg_temp.sansdroit() returns jsonb language sql as $$ select '{"type":"compte","id":"00000000-0000-0000-0000-0000000000d2","role":"admin"}'::jsonb $$;
insert into public.univers (id, nom_fr, nom_en) values
  ('00000000-0000-4000-8000-0000000000d1', 'TEST_Copie', 'TEST_Copie'),
  ('00000000-0000-4000-8000-0000000000d2', 'TEST_Francais', 'TEST_English');

select lives_ok($$ select public.renommer_univers(pg_temp.adm(), '00000000-0000-4000-8000-0000000000d1', '  TEST_Nouveau  ') $$, 'l''Admin renomme');
select is((select nom_fr from public.univers where id = '00000000-0000-4000-8000-0000000000d1'), 'TEST_Nouveau', 'nom rogné et enregistré');
select is((select nom_en from public.univers where id = '00000000-0000-4000-8000-0000000000d1'), 'TEST_Nouveau', 'le nom anglais copié suit le français');
select ok(exists (select 1 from public.journal_audit where cible_table = 'univers' and action = 'update' and cible_id = '00000000-0000-4000-8000-0000000000d1' and auteur ->> 'id' = '00000000-0000-0000-0000-0000000000d1'), 'le renommage est journalisé avec son auteur');
select lives_ok($$ select public.renommer_univers(pg_temp.adm(), '00000000-0000-4000-8000-0000000000d2', 'test_francais') $$, 'changer seulement la casse est permis');
select is((select nom_en from public.univers where id = '00000000-0000-4000-8000-0000000000d2'), 'TEST_English', 'une vraie valeur anglaise est gardée');
select throws_ok($$ select public.renommer_univers(pg_temp.adm(), '00000000-0000-4000-8000-0000000000d2', 'test_NOUVEAU') $$, 'P0001', 'KS_UNIVERS_EXISTE', 'nom déjà pris, sans tenir compte de la casse');
select throws_ok($$ select public.renommer_univers(pg_temp.adm(), '00000000-0000-4000-8000-0000000000d2', '   ') $$, 'P0001', 'KS_UNIVERS_INVALIDE', 'nom vide refusé');
select throws_ok($$ select public.renommer_univers(pg_temp.adm(), '00000000-0000-4000-8000-0000000000d2', repeat('x', 61)) $$, 'P0001', 'KS_UNIVERS_INVALIDE', 'nom trop long refusé');
select throws_ok($$ select public.renommer_univers(pg_temp.adm(), gen_random_uuid(), 'TEST_Autre') $$, 'P0001', 'KS_UNIVERS_INTROUVABLE', 'univers inconnu');
select throws_ok($$ select public.renommer_univers(pg_temp.sansdroit(), '00000000-0000-4000-8000-0000000000d2', 'TEST_Autre') $$, 'P0001', 'KS_DROIT_REFUSE', 'un Compte sans droit ne renomme pas');
select is((select nom_fr from public.univers where id = '00000000-0000-4000-8000-0000000000d2'), 'test_francais', 'les refus ne changent rien');
select is(
  (select array_agg(r order by r) from unnest(array['anon', 'authenticated', 'service_role']) r where has_function_privilege(r, 'public.renommer_univers(jsonb, uuid, text)', 'execute')),
  array['service_role'], 'seul le serveur exécute renommer_univers'
);

select * from finish();
rollback;
