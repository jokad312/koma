---
title: 'Suite e2e stable en local : préchauffage des pages avant les tests'
type: 'chore'
created: '2026-12-02'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problème :** en local, `npm run test:e2e` tourne sur le serveur de dev avec 4 workers ; la première visite d'une page non encore compilée dépasse le délai de 5 s d'un `toHaveURL` ou d'un `toBeVisible`, et des tests différents échouent d'une suite à l'autre (dont `accueils.spec.ts:137`).

**Approche (validée par Jonathan le 2026-12-02) :** un projet Playwright `prechauffage` (`tests/e2e/prechauffage.setup.ts`), dépendance du projet `mobile`, ouvre une fois, dans un vrai navigateur et l'une après l'autre, chaque page de `src/app` (liste construite au lancement depuis `src/app`, une page ajoutée plus tard est donc préchauffée). Segments dynamiques remplacés par un identifiant `TEST_inexistant` (404 attendue, page compilée quand même) ; pages admin et compte ouvertes sans connexion. Délai propre de 2 min par page. Tourne aussi en CI.

**Décisions :**
- Aucun test désactivé, aucune assertion assouplie, les 5 s restent partout ; nombre de workers inchangé.
- Le préchauffage ne crée aucune donnée : identifiants `TEST_inexistant` uniquement, et toute requête du navigateur autre que GET/HEAD (dont la mesure d'audience `POST /api/mesure`) est bloquée.
- Il échoue clairement (adresse et statut nommés) s'il reçoit une réponse 500 ou plus du serveur de test.
- Fin : deux suites complètes de suite à 0 échec ; si `accueils.spec.ts:137` y est stable, son entrée est retirée de `deferred-work.md`.
- Travail dans le worktree `../koma-e2e-stable`, branche `e2e-stable` depuis main ; C2-b reste intact dans le dossier principal.

</frozen-after-approval>

## Implementation Notes

- Fichiers : `tests/e2e/prechauffage.setup.ts` (nouveau), `playwright.config.ts` (projet `prechauffage`, dépendance de `mobile`, appareil commun `MOBILE`, `fullyParallel: false`, mention de `--no-deps`).
- Une page = un test nommé « préchauffage <adresse> » : l'échec désigne la page. 64 tests (63 pages + contrôle de liste non vide), 2,7 min à froid en local.
- Écart découvert en revue : pour les fiches (cosplays, accessoires, vetements, autres-articles, kits) et le blog, `TEST_inexistant` ne respecte pas la forme d'un slug ; le proxy (`src/proxy.ts`, fiche ou article inconnu) réécrit vers `/fr/introuvable` en 404 avant la page, qui n'est donc pas compilée (seule la route attrape-tout l'est). Un slug bien formé mais absent subirait la même réécriture. Décision de Jonathan (2026-12-02) : attendre le résultat des deux suites complètes avant de choisir.
- Worktree : `supabase/.temp` (lien vers koma-dev, ignoré par Git) est à recopier depuis le dossier principal, sinon les e2e qui sèment en SQL (`supabase db query --linked`) échouent tous (8 échecs fixes au premier essai, aucun reste en base).
- `/fr/blog` n'est pas préchauffé (`PAGES_NON_PRECHAUFFEES`) : l'ouvrir remplissait le cache « articles » avant que `admin.spec.ts:474` sème son Article en SQL ; le test relisait l'ancienne liste. Reproduit seul (vert sans préchauffage, rouge avec).
- Demande de Jonathan : parcours réel vérifié — enregistrer, publier, dépublier, archiver, restaurer passent par `src/modules/blog/service.ts`, qui appelle `invaliderArticles()` après la réponse de la base (`src/modules/blog/dependances.ts` : `updateTag("articles")`) ; liste, accueil, page de l'Article et adresses du plan du site portent `cacheTag("articles")` (`src/modules/blog/queries.ts`) ; `articleExiste` (proxy) n'est pas en cache. Nouveau `tests/unit/blog-cache.test.ts` (câblage réel de l'étiquette, modification / dépublication / restauration, étiquette des lectures publiques) ; vérifié qu'il échoue si l'étiquette vidée change.

- Résultats : suites 1-2 (8 échecs fixes, lien koma-dev absent du worktree), 3-4 (1 échec fixe, cache du blog), 5 (1 échec, `admin.spec.ts:124` sous charge de tests unitaires lancés en parallèle), **6 et 7 : 0 échec (281 réussis, 19 ignorés)**. `accueils.spec.ts:137` vert de la suite 3 à la 7 : retiré de `deferred-work.md`. Lint, types, 281 fichiers de tests unitaires et build sans erreur.

## Review Triage Log

- Fiches et article non préchauffés (slug réécrit en 404 par le proxy) — high, réel ; décision de Jonathan : garder TEST_inexistant, suites vertes, reporté dans deferred-work.md.
- Rien ne vérifie que la page visée est rendue — medium, même cause que le point précédent ; reporté avec lui.
- Une erreur du préchauffage bloque toute la suite — false : comportement voulu (échec clair sur une 500, décision de Jonathan).
- Routes hors page.tsx non préchauffées — low, rejeté : aucun échec observé sur ces routes en 7 suites.
- accueils.spec.ts:137 non prouvé — false : vert dans les suites 3 à 7.
- Coût de `dependencies` pour un seul fichier — low, corrigé : mention de `--no-deps` dans playwright.config.ts.
- « L'une après l'autre » implicite — low, corrigé : `fullyParallel: false` sur le projet.
- pageerror / requestfailed non écoutés — low, rejeté : le préchauffage compile, les tests vérifient le rendu.
- Parcours de src/app fragile (page.ts, @slot) — low, rejeté : aucune forme de ce type dans le dépôt.
- Configuration Pixel 5 recopiée — low, corrigé : constante `MOBILE`.
- Spec incomplète — corrigé (notes, résultats, statut).
