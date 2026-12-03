---
title: 'C3 : plus d''écran noir entre les pages (cadre admin et en-tête du site gardés pendant la navigation)'
type: 'bugfix'
created: '2026-12-03'
status: 'done'
baseline_commit: '4579ff0c3b4c8743da84a8507b6ce2aa0be3d2ed'
route: 'dispatch'
review_loop_iteration: 1
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problème :** en passant d'une page admin à l'autre, l'écran devient noir (crème vide en thème clair) jusqu'à l'arrivée de la page. Reproduit sur le build de production (`next start`, réseau ralenti), pas en `next dev` ; captures `docs/captures-admin/c3/avant-*-2-pendant.png`.

**Cause exacte (constatée dans le DOM pendant la navigation) :**
1. Aucun `loading.tsx` dans le projet. `admin/layout.tsx` ne rend que `children` ; chacune des 21 pages admin rend **elle-même** `CoqueAdmin` (menu, bandeau) **à l'intérieur** de son propre `<Suspense fallback={<Squelette />}>` (ex. `admin/commandes/page.tsx:77`). Avec `cacheComponents` et `partialPrefetching` (`next.config.ts`), Next affiche dès le clic la coquille statique préchargée de la page cible, c'est-à-dire ce seul `Squelette` : tout le cadre admin disparaît.
2. Next garde l'ancienne page cachée dans le DOM (`<Activity>` : `style="display: none !important"` posé sur `[data-coque-admin]`). La règle `body:has([data-coque-admin])` (`globals.css:488`) la voit encore et masque aussi l'en-tête et le pied du site. Il ne reste qu'un rectangle de squelette sur le fond `#16130F` : l'« écran noir ».
3. En `next dev`, rien n'est préchargé : l'ancienne page reste affichée jusqu'à la réponse. C'est pourquoi les e2e actuels (lancés en dev) ne l'ont jamais vu.

Côté visiteurs, d'une page du site à l'autre, l'en-tête et le pied restent déjà affichés (vérifié : `/fr` → `/fr/blog`). Le même défaut CSS existe pour `[data-page-connexion]` (`globals.css:498`) : en quittant la page de connexion par une navigation interne, la page cachée masque l'en-tête et le pied pendant le chargement. Même chose d'une page admin vers le site par un lien interne (c'est pour cela que « Voir le site » est un vrai lien).

**Approche :** la coquille admin passe dans `admin/layout.tsx`, partagé par toutes les pages admin et donc gardé affiché pendant la navigation ; seule la zone `#contenu-admin` montre le `Squelette` existant. Le layout ne dessine le cadre que pour un Compte dont le rôle est Admin ou Assistant (décision du 2026-12-03, après la revue) ; sinon il rend la page seule, qui redirige ou renvoie la 404 comme aujourd'hui. Les règles CSS `:has()` ignorent une page cachée par Next.

**Décisions de Jonathan (2026-12-03) :**
- Cause confirmée par les captures « pendant ». Spec gardée entière (≈ 2 500 tokens).
- Compteur de messages (1B) : relu à chaque navigation, par un petit composant à part qui ne bloque jamais l'affichage du cadre (le cadre s'affiche avec la dernière valeur connue ; lecture impossible : pas de compteur, jamais un faux zéro).
- Test (2A) : sur le build de production servi par `next start` ; il doit échouer sur `main` actuel et passer après la correction ; les deux résultats sont montrés à Jonathan.
- Un Compte connecté sans rôle admin et un visiteur non connecté ne voient **jamais** le menu ni le bandeau de l'admin, même pendant un chargement (404 ou redirection vers la connexion comme aujourd'hui) ; un test le vérifie sur le build de production.
- Les fichiers temporaires `tests/e2e/zz-repro-c3*` sont supprimés ou transformés en vrai test avant le commit.
- Captures (et courte vidéo) dans `docs/captures-admin/c3/`, validées par Jonathan avant le commit ; spec d'abord, revue BMad ; aucune migration.

**Décisions de Jonathan après la revue (2026-12-03, réponse 1A) :**
- Le cadre (menu, bandeau) est dessiné par le layout pour un rôle de l'espace admin : **Admin ou Assistant**, jamais pour « connecté » seul ; rôle illisible → pas de cadre.
- Le compteur de messages suit le **droit de lire les messages** (`messages.traiter`, celui de la page Messages), pas le simple accès au cadre : sans ce droit (Assistant aujourd'hui), aucun compteur et **aucune lecture en base** pour lui (ni au rendu du cadre ni à la relecture). Les deux cas sont testés.
- Test Assistant dans `tests/e2e-prod/navigation.spec.ts` : de Commandes à Blog, réseau ralenti, menu et bandeau visibles tout du long ; son menu ne propose ni Réglages ni Prestataires.
- Conséquence acceptée : un Assistant qui tape l'adresse d'une page qui lui est refusée voit son menu pendant le chargement, puis la 404.
- `admin/error.tsx` : reste dans `deferred-work.md`, fait juste après C3.
- Menu de l'Assistant (réponse du 2026-12-03) : chaque entrée du menu n'est montrée que si le rôle a le droit de sa page (matrice des droits). L'Assistant ne voit plus que Commandes, Galerie et Blog (barre du bas mobile : Commandes et « Plus ») ; les tests unitaires du menu sont mis à jour en conséquence.
- Navigation interne vers l'admin (réponse du 2026-12-03, question 2 A) : test d'un Compte sans rôle connecté par code email (Mailpit) avec `retour=/fr/admin/commandes`, renvoyé en navigation interne : 404 sans jamais de menu admin. Tourne en CI, ignoré en local sans Mailpit, comme le test Mailpit existant.

## Boundaries & Constraints

**Always :** chaque page garde sa vérification `exigerAdminPage` (le layout ne fait que choisir d'afficher le cadre) ; un visiteur ou un Compte sans rôle ne voit jamais la navigation admin ; le chargement dans la zone de contenu est le `Squelette` existant (région `aria-busy`, « Chargement… » masqué, animation coupée si mouvement réduit) ; focus du titre après navigation, `aria-current` du menu et titre du bandeau inchangés ; aucun défilement horizontal à 390 px.

**Never :** aucune migration ; aucune nouvelle lecture en base hors de celles déjà faites par `CoqueAdmin` ; ne pas retirer le droit vérifié par page ; ne pas changer l'apparence des pages une fois chargées ; ne pas toucher au comportement de « Voir le site ».

## I/O & Edge-Case Matrix

| Scénario | État | Attendu |
|----------|------|---------|
| Admin → admin | Admin connecté, réseau lent | Menu et bandeau visibles tout du long ; Squelette dans la zone de contenu, puis la page |
| Entrée dans l'admin | Depuis le site ou adresse tapée | En-tête du site et Squelette, puis le cadre admin (jamais d'écran vide) |
| Visiteur sur /admin/… | Non connecté, adresse tapée ou navigation interne, réseau lent | Redirection vers la connexion avec retour ; menu et bandeau admin jamais présents dans la page, même pendant le chargement |
| Compte sans rôle | Connecté, mêmes accès | 404 ; menu et bandeau admin jamais présents, même pendant le chargement |
| Compteur de messages | Admin navigue d'une page à l'autre | Cadre affiché aussitôt avec la dernière valeur ; compteur relu après chaque navigation ; lecture impossible : compteur retiré |
| Compteur, Assistant | Rôle assistant (sans `messages.traiter`) | Aucun compteur, aucune lecture en base ; la relecture lui est refusée (403) |
| Assistant → assistant | Commandes → Blog, réseau lent | Menu et bandeau visibles tout du long ; ni Réglages ni Prestataires dans son menu |
| Assistant sur une page réservée à l'Admin | Connecté, rôle assistant, adresse tapée | Son menu pendant le chargement (conséquence acceptée), puis la 404 comme aujourd'hui |
| Connexion → autre page | Navigation interne | En-tête et pied du site visibles pendant le chargement |

</frozen-after-approval>

## Code Map

- `src/app/[locale]/admin/layout.tsx` -- rend `children` seul ; recevra la coquille sous Suspense (repli : `Squelette`). Le choix du cadre vit dans `src/components/admin/CadreSelonDroit.tsx` (un layout Next.js n'accepte pas d'autre export : testable à part).
- `src/components/admin/CoqueAdmin.tsx` -- coquille (lectures : compteur, nom du site, compte du bandeau, WhatsApp) ; à réutiliser telle quelle.
- `src/lib/auth/droits.ts` -- `lireRole`, `droitAutorise`, `exigerAdminPage` ; `src/lib/auth/compte.ts` -- `lireSessionVerifiee`.
- 17 pages `src/app/[locale]/admin/**/page.tsx` et `CodesPromoSelonDroit`, `GalerieSelonDroit`, `PrestatairesSelonDroit`, `tableau/IndicateursSelonDroit` -- retirer l'enveloppe `<CoqueAdmin>` (liste : `grep -rln "<CoqueAdmin" src`), garder Suspense, Squelette et droits.
- `src/app/globals.css:486-511` -- règles `:has([data-coque-admin])` et `:has([data-page-connexion])`.
- `NavigationAdmin.tsx`, `BandeauAdmin.tsx` -- clients, lisent `usePathname` : se mettent à jour seuls dans un layout. `NavigationAdmin` reçoit `compteurMessages` (badge « Messages ») ; un layout n'est pas re-rendu à la navigation, d'où le compteur relu côté client.
- `src/modules/admin/queries.ts` -- `compterMessagesNouveaux` (lecture existante, réutilisée par le compteur).
- `scripts/test-e2e-prod.mjs` -- modèle de lancement de `next start` (port libre, arrêt de l'arbre de processus sous Windows) ; `.github/workflows/ci.yml:43-47` -- build puis e2e.
- `tests/e2e/police-outils.ts` -- `connecterCompteTest` (Compte TEST_ réel, rôle attribué, supprimé à la fin).
- `scripts/_capturer-admin.mjs` -- modèle des captures.

## Tasks & Acceptance

**Execution :**
- [x] `src/app/[locale]/admin/layout.tsx` -- Suspense + composant qui lit session et rôle ; rôle `admin` ou `assistant` → `<CoqueAdmin role={role}>{children}</CoqueAdmin>`, sinon `children` ; lecture impossible → `children` (jamais le cadre par défaut). Test unitaire des trois branches.
- [x] pages admin et `*SelonDroit` listés -- retirer `<CoqueAdmin>` et son import, rien d'autre.
- [x] `src/app/globals.css` -- les quatre règles ne réagissent qu'à un marqueur visible : `[data-coque-admin]:not([style*="display: none"], [style*="display: none"] *)`, même chose pour `[data-page-connexion]`.
- [x] compteur de messages -- hook client à part `src/components/admin/useCompteurMessages.ts` : valeur initiale lue par `CoqueAdmin` seulement si `droitAutorise(role, "messages.traiter")` ; relue après chaque changement d'adresse (chemin et paramètres) par `GET /api/admin/compteur-messages` (droit `messages.traiter`, sinon 401/403 sans lecture) — route plutôt qu'action serveur : une action passe dans la file des navigations de Next.js ; sans le droit, le hook ne lance aucune requête ; erreur → pas de compteur. Tests unitaires : relecture après navigation, réponse en erreur → null, sans droit → aucune requête.
- [x] `playwright.prod.config.ts` + `tests/e2e-prod/navigation.spec.ts` + script `test:e2e:navigation` dans `package.json` + étape dans `ci.yml` après `npm run build` -- serveur `next start` sur le build existant, mêmes réglages de langue et fuseau que la config dev. Tests : (a) Admin connecté, requêtes de navigation (en-tête `rsc` ou `_rsc=`) retardées de 4 s, clic sur « Commandes » : pendant l'attente, menu « Administration » visible et Squelette dans `#contenu-admin`, puis titre « Commandes » ; (b) visiteur, puis Compte TEST_ sans rôle : un observateur posé avant le chargement (`addInitScript`) note toute apparition de `[data-coque-admin]` ou de la navigation « Administration » ; adresse tapée puis navigation interne vers `/fr/admin/commandes`, réseau ralenti : jamais apparus, fin sur la connexion avec retour (visiteur) ou la 404 (sans rôle). (c) garde-fou de la règle CSS (qui dépend du texte « display: none » posé par Next sur la page cachée) : depuis `/fr/connexion`, navigation interne vers une autre page du site, réseau ralenti : en-tête et pied du site visibles pendant tout le chargement. (e) Assistant : de Commandes à Blog, réseau ralenti, menu et bandeau visibles pendant l'attente, ni Réglages ni Prestataires dans son menu, aucune relecture du compteur. Lancer (a) et (c) sur `main` avant la correction (échecs attendus) et après (verts) ; garder les sorties pour Jonathan.
- [x] captures `docs/captures-admin/c3/apres-{sombre,clair}-{1366,390}-{1-tableau,2-pendant,3-arrivee}.png` (+ court enregistrement vidéo `.webm` de la navigation à 1366 px sombre) ; garder les `avant-*` ; supprimer les fichiers temporaires `tests/e2e/zz-repro-c3*.spec.ts`.

- [x] `src/components/admin/navigation-entrees.ts`, `NavigationAdmin.tsx`, `CoqueAdmin.tsx` -- chaque entrée porte le droit de sa page ; `entreesVisibles(role)` filtre par `droitAutorise` ; tests unitaires du menu (Admin, Assistant) mis à jour.
- [x] `tests/e2e-prod/navigation.spec.ts` -- (f) Compte sans rôle : connexion par code (Mailpit) avec `retour=/fr/admin/commandes`, navigation interne, réseau ralenti : jamais de cadre admin, 404 ; ignoré sans `MAILPIT_URL` hors CI, obligatoire en CI.
- [x] corrections de la revue (Triage Log, « patch ») : commentaires `NavigationAdmin.tsx:17-18` et premier rendu du hook ; mocks `CoqueAdmin` inutiles dans 4 tests unitaires ; `test.skip(!env)` et `waitForResponse` dans l'e2e ; tests Assistant existants de `admin.spec.ts` complétés (menu visible, en-tête du site caché).

**Acceptance Criteria :**
- Given un Admin sur le tableau de bord, when il clique une entrée du menu sur un réseau lent, then le menu et le bandeau restent visibles et seule la zone de contenu montre le Squelette.
- Given un visiteur ou un Compte sans rôle admin, when il ouvre une adresse admin (tapée ou par navigation interne, réseau lent), then le menu et le bandeau admin n'apparaissent à aucun moment et il finit sur la connexion avec retour ou sur la 404.
- Given un Admin qui vient de traiter un message, when il change de page, then le badge « Messages » montre le nouveau nombre sans que le cadre ait attendu cette lecture.
- Given les tests admin existants (visiteur redirigé, Compte sans rôle en 404, focus du titre, `aria-current`), when la suite tourne, then ils passent sans changement.

## Verification

**Commands :**
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` -- sans erreur.
- `npm run test:e2e -- tests/e2e/admin.spec.ts` (ciblé admin), puis `npm run test:e2e` (suite complète) -- vert.
- `npm run build && npm run test:e2e:navigation` -- tests (a) et (c) en échec sur `main` avant la correction, tout vert après ; CI GitHub verte sur le dernier commit.

**Manual checks :**
- Captures `avant` / `après` côte à côte, validées par Jonathan avant le commit.

## Implementation Notes

- Implémenté directement dans la session de planification (contexte d'investigation déjà chargé), sans sous-agent.
- Compteur : relu par une requête GET `/api/admin/compteur-messages` (`src/app/api/admin/compteur-messages/route.ts`, droit `admin.acceder`, `no-store`) depuis le hook client `src/components/admin/useCompteurMessages.ts`, branché dans `NavigationAdmin`. Écart avec « action serveur » de la tâche : Next.js passe les actions serveur dans la même file que les navigations ; une requête GET ordinaire ne peut jamais retarder un changement de page. Refus : 401 (visiteur), 403 (sans droit), `{ nombre: null }`.
- CSS : le filtre « marqueur visible » est aussi appliqué aux deux règles `[data-barre-admin]` (marge du pied et `scroll-padding` sous 1024 px), même défaut.
- Navigation interne d'un visiteur ou d'un Compte sans rôle vers l'admin : aucun lien n'existe pour eux sur le site (`LienAdminCompte` réservé à l'Admin) et le routeur de Next.js n'est pas exposé en production ; le test (b) couvre l'adresse tapée, réseau lent, avec un observateur posé avant l'analyse du HTML.
- Ajout du test (d) pour la ligne « Entrée dans l'admin » de la matrice : Admin depuis `/fr/compte/commandes`, clic sur « Administration », réseau ralenti : en-tête du site ou cadre admin visible à chaque relevé, jamais aucun des deux.
- Résultats sur `main` (build de 4579ff0) : (a) échec (aucun chargement dans `#contenu-admin`, cadre absent), (c) échec (`.entete-collant` caché pendant le chargement), (b) déjà vert. Après correction : tout vert.
- `npm test` : 1 échec au premier passage, non identifié (sortie non conservée), non reproduit au second passage (285 fichiers, 3817 tests verts).
- Premier `npm run test:e2e` ciblé admin : serveur de dev arrêté par un plantage interne de Turbopack (`transient_ref_count underflow`) pendant le préchauffage ; relancé : 92 verts, 1 ignoré (Mailpit absent en local).
- Fichiers temporaires `tests/e2e/zz-repro-c3*.spec.ts` et `tests/e2e-prod/zz-captures-c3.spec.ts` supprimés (remplacés par `tests/e2e-prod/navigation.spec.ts`).
- Reprise après la passe de revue 1 (2026-12-03) : cadre pour Admin ou Assistant (`CadreSelonDroit`) ; rôle passé à `CoqueAdmin`, `NavigationAdmin`, `BandeauAdmin` ; menu selon le droit de chaque page (`navigation-entrees.ts`, champ `droit`, groupe vide retiré) ; compteur selon `messages.traiter` (lecture en base seulement avec ce droit, route 403 sinon, hook sans requête) ; compteur relu aussi quand seuls les paramètres d'adresse changent.
- Tests ajoutés : `tests/unit/cadre-admin-c3.test.tsx` (choix du cadre : Admin, Assistant, visiteur, sans rôle, bénévole, rôle illisible ; hook : relecture, filtres, erreur, rejet, sans droit ; route : 200, 401, 403, 500, null, aucune lecture si refus) ; `coque-admin.test.tsx` (menu de l'Assistant = Commandes, Galerie, Blog ; compteur et lecture selon le droit) ; e2e-prod (e) Assistant et (f) connexion + Mailpit ; tests Assistant de `admin.spec.ts` complétés.
- Test (f) ignoré en local (pas de Mailpit sur ce poste) : il n'a été exécuté qu'en CI.

## Spec Change Log

## Spec Change Log

- 2026-12-03, passe de revue 1. Constat V1 (high) : l'Assistant n'a pas `admin.acceder`, il perdait le cadre ; le compteur lui aurait été refusé (403). Modifié : condition du layout (Admin ou Assistant), compteur selon `messages.traiter`, test (e) Assistant, tâches de correction de la revue ; décisions de Jonathan écrites dans le bloc approuvé. État évité : Assistant sans menu ni bandeau sur Commandes, Blog, Galerie, suite verte malgré tout. KEEP : tout le reste du code de la passe 1 (pages sans enveloppe, CSS « marqueur visible », config et tests de production (a)-(d), captures `avant-*`), vérifié vert.

## Review Triage Log

Passe 1 (2026-12-03) : Blind Hunter (B), Verification Gap (V), Edge Case Hunter (E).

| # | Constat | Verdict | Preuve | Suite |
|---|---------|---------|--------|-------|
| V1 | L'Assistant perd le cadre admin (menu, bandeau) sur Commandes, détail, Blog, Galerie ; aucun test ne le voit | high | `DROITS_ASSISTANT` (`matrice-droits.ts:37-45`) n'a pas `admin.acceder` ; le layout rend `children` seul pour lui ; avant C3, chaque page rendait la coquille après son propre droit | intent_gap (condition écrite dans le bloc approuvé) |
| V1b | Le compteur relu renverrait 403 à l'Assistant | high | même cause : la route exige `admin.acceder` ; avant C3 le compteur était lu pour tout porteur du cadre | groupé avec V1 |
| E9 | Assistant : cadre affiché pendant le chargement d'une page qui lui est refusée, puis 404 | low | conséquence de la règle du layout ; ne vaut que si l'Assistant reçoit le cadre | groupé avec V1 (choix à faire) |
| E11 | Critère (b) « tapée ou par navigation interne » : seule l'adresse tapée est testée | medium | `navigation.spec.ts` (b) n'utilise que `page.goto` ; aucun lien interne vers l'admin pour ces comptes ; seule voie réelle : connexion avec `retour=/fr/admin/…` (code email, Mailpit) | intent_gap |
| E10 | Compteur lu par une route GET au lieu d'une action serveur (tâche de la spec) | low | écart voulu et noté (file des navigations de Next.js) | bad_spec (texte de tâche à aligner à la reprise) |
| V2 | Hook `useCompteurMessages` sans test (mise à jour après navigation, null sur erreur) | medium | aucun test unitaire ; l'e2e (a) ne lit que la réponse HTTP | patch (à la reprise) |
| V3 | Branche « rôle illisible » du layout non testée | low | aucun test de `CadreSelonDroit` | patch (à la reprise, test unitaire du layout) |
| E3 | Compteur non relu quand seuls les paramètres d'adresse changent (filtres) | low | effet dépend de `usePathname` seul | patch (à la reprise) |
| B10 | Commentaire de `NavigationAdmin.tsx:17-18` devenu faux (« Voir le site » et page cachée) | low | le CSS C3 corrige ce cas ; le lien complet reste pour `?vue=site` | patch (à la reprise) |
| B6 | En dev (mode strict), le premier affichage relit quand même le compteur | low | `useRef` conservé au double montage | patch (commentaire, à la reprise) |
| V-autre | 4 tests unitaires simulent encore `CoqueAdmin`, plus importé | low | `galerie-admin-page`, `prestataires-page`, `indicateurs-page`, `promo-page` | patch (suppression, à la reprise) |
| E5 | Test « compteur refusé à un visiteur » sans `test.skip(!env)` | low | sans variables, la session lève et la route rend 500 | patch (à la reprise) |
| E6 | `waitForResponse` laissé en suspens si une assertion échoue avant | low | promesse non attendue | patch (à la reprise) |
| B1 | CSS : `display:none` sans espace (HTML serveur) ou `hidden` non reconnus | false | les pages cachées n'existent que côté navigateur, où React écrit `display: none !important` (relevé dans le DOM) ; Next n'utilise pas `hidden` ; le test (c) échoue si cela change | rejeté |
| B2/E4 | Cadre non revérifié pendant la navigation (rôle retiré, lecture échouée une fois) | low | rôle retiré : la page rend la 404, qui remplace le layout ; session expirée : redirection hors admin ; lecture échouée : rare, rattrapée au rechargement ; correctif non trivial | rejeté |
| B3 | Lectures en série au chargement complet | low | même enchaînement qu'avant C3 (droit puis coquille puis page) ; gain marginal pour une mise en cache | rejeté |
| B4 | Pas de `admin/error.tsx` : une erreur remplace tout le cadre | medium | antérieur à C3 (même comportement avant) | defer |
| B5/E1/E2/E12 | Compteur pouvant garder une valeur ancienne (même valeur rendue, courses entre requête et rafraîchissement) | low | scénarios rares, corrigés à la navigation suivante | rejeté |
| B7 | Route : cas 500 non testé, exception hors `try` | low | `compterMessagesNouveaux` intercepte tout ; couvert par V2 pour les tests | groupé avec V2 |
| B8/E7 | Config prod : pas de vérification du build, port fixe, `NEXT_PUBLIC_SITE_URL` | low | `next start` échoue sans build ; port 3200 dédié ; adresses relatives dans les tests | rejeté |
| B9 | Pas de test fenêtre formulaire, sortie admin → site, compteur après action | low | sortie admin → site couverte par le même CSS que (c) | rejeté |
| B11 | Sélecteurs e2e fragiles (`[data-entete-connexion] a`, lien « Administration ») | low | tests verts ; un seul lien de ce nom sur la page | rejeté |
| B12 | La spec n'est pas dans le diff relu | false | voulu par la méthode (la spec ne va qu'à l'Edge Case Hunter) | rejeté |
| E8 | `:not()` à liste dans `:has()` non pris en charge | false | Chrome 105+, Safari 15.4+, Firefox 121+ prennent en charge `:has()` et les listes dans `:not()` | rejeté |

Passe 2 (2026-12-03, après la reprise) : Verification Gap (V), Blind Hunter (B), Edge Case Hunter (E).

| # | Constat | Verdict | Preuve | Suite |
|---|---------|---------|--------|-------|
| V1 | Aucun test ne prouve qu'une nouvelle valeur rendue par le serveur (rafraîchissement après « Marquer comme traité ») remplace le badge | medium | les `renderHook` gardaient un `initial` constant | patch : test ajouté (`cadre-admin-c3.test.tsx`) |
| B2/E5 | Rôle relu une seconde fois pour le bandeau ; libellé du bandeau et menu pouvaient diverger | low | `lireUtilisateurBandeau` rappelait `lireRole` (jusqu'à 3 appels en base) | patch : le rôle du layout est réutilisé |
| B8 | Route du compteur : cas 500 non journalisé | low | aucun `console.error` | patch : journalisé, test ajouté |
| B10 | Assertion « 4 » trop large dans `coque-admin.test.tsx` | low | n'importe quel « 4 » de la page suffisait | patch : texte accessible du badge ciblé |
| V-autre/B6/E1 | Valeur rendue identique à la précédente ignorée ; requête plus ancienne qui écrase un rafraîchissement | low | demande l'arrivée d'un nouveau message pendant la visite puis une action ; corrigé à la navigation suivante ; correctif = version de rendu en plus | carried (passe 1, B5) : rejeté |
| B3 | Entrées Tableau de bord et Indicateurs : `admin.acceder` alors que la page exige aussi d'autres droits | false | ces droits n'appartiennent qu'à l'Admin, qui les a tous (`droitAutorise`) | rejeté |
| B4 | Barre du bas mobile de l'Assistant : Commandes seule, Galerie et Blog dans « Plus » | false | disposition annoncée et choisie par Jonathan (réponse du 2026-12-03) | rejeté |
| B5 | 404 d'un Assistant affichée dans le cadre admin | maybe-false (low) | à vérifier : la limite `not-found` de `[locale]` remplace-t-elle le layout admin ? conséquence acceptée par Jonathan dans les deux cas | rejeté (low) |
| B7 | Une requête par frappe dans un champ de recherche | false | aucune page admin ne réécrit l'adresse à chaque frappe (`router.replace/push` seulement après une création) | rejeté |
| B9 | Test (d) : relevés toutes les 250 ms | low | trou plus court non vu ; le test (a) et la capture couvrent le cadre | rejeté |
| B11/E-build | Config prod : build non vérifié, ni `retries`, ni `reporter` | low | carried (passe 1, B8) | rejeté |
| B12 | CSS couplé à `display: none` | false | carried (passe 1, B1) ; garde-fou (c) | rejeté |
| B13 | `/scan` hors du cadre admin | low | page plein écran hors de `/admin` par conception (7.6) ; l'en-tête du site reste visible grâce au CSS C3 | rejeté |
| B14/E6 | Test (f) : `listUsers` limité à 1000 comptes | low | base de CI neuve ; test ignoré en local | rejeté |
| B15 | Aide `cles(estAdmin)` ; cas `null`/`benevole` et groupe vide non testés | low | `null` couvert dans `coque-admin.test.tsx` (aucune entrée) ; cosmétique | rejeté |
| B1/B16 | Spec absente du diff ; commentaire « Voir le site » | false | voulu par la méthode ; commentaire déjà mis à jour (raison : `?vue=site`) | rejeté |
| E3/E4 | Échec passager du rôle pendant un rafraîchissement ; rôle retiré pendant la visite | low | carried (passe 1, B2/E4) | rejeté |
| E7 | Visiteur : navigation interne non testée | low | aucun lien ni voie interne vers l'admin pour un visiteur ; décision Q2 : Compte sans rôle par la connexion (test f) | rejeté |
