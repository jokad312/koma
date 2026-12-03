---
title: 'admin/error.tsx : une page admin en erreur garde le cadre'
type: 'feature'
created: '2026-12-03'
status: 'in-review'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'd8dc9224f74ff4d9bb044cadb83a8cdf2d23cfe8'
context:
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-KOMA SHOP-2026-10-16/EXPERIENCE.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Aucune limite d'erreur n'existe sous le layout admin (relevé B4 de la revue C3, `deferred-work.md`) : une page admin qui plante remonte jusqu'à l'erreur générale de Next.js, et le menu et le bandeau disparaissent.

**Approach:** Ajouter `src/app/[locale]/admin/error.tsx`. Next.js le place sous le layout admin (il n'enveloppe pas le layout du même segment) : le cadre rendu par `CadreSelonDroit` reste affiché et seule la zone `#contenu-admin` montre le message.

**Décisions de Jonathan (2026-12-03) :**
- **Question 1, réponse A :** l'erreur du test e2e est provoquée par le test seul, dans le navigateur (Playwright fait échouer une fonction du navigateur que le contenu utilise pendant son rendu). Aucun code de test n'entre dans le site. Le journal serveur est prouvé par le test unitaire.
- **Question 2, réponse a :** seules les erreurs serveur sont journalisées, par une ligne claire dans `onRequestError` (`src/instrumentation.ts`) pour les pages admin : chemin sans paramètres et référence (`digest`). Les erreurs nées dans le navigateur restent dans la console du navigateur.
- **Question 3, réponse i :** le lien de retour mène à la première page que le menu propose au compte (tableau de bord pour l'Admin, Commandes pour l'Assistant aujourd'hui). Il est calculé avec les mêmes droits que le menu (`entreesVisibles`), jamais écrit en dur. Un test le vérifie pour les deux rôles. Sans page proposée (pas de cadre), aucun lien : « Réessayer » seul.

## Boundaries & Constraints

**Always :**
- Le texte affiché est « Cette page n'a pas pu s'afficher. », avec un bouton « Réessayer » et un lien vers la première page du menu du compte (voir la question 3). Ces textes vivent dans `messages/fr.json` (`Admin.erreur`), et la clé est aussi ajoutée dans `en.json`.
- Aucun détail technique à l'écran : ni message, ni pile, ni identifiant.
- `unstable_rethrow(error)` est appelé en tête, pour que les signaux de Next.js (redirection, 404) ne soient jamais affichés comme une erreur.
- L'erreur est journalisée côté serveur.
- Le titre reçoit le focus et le message est annoncé (`role="alert"`). Les zones cliquables font au moins 44 px et rien ne déborde à 375 px.
- Thème Sumi & washi, un seul rouge, rendu avec les composants existants (`MessageEtat`, `Bouton`).

**Never :**
- Pas de `global-error.tsx`, ni de limite d'erreur pour le site public : hors du périmètre de cette spec.
- Pas d'envoi à un service externe de suivi d'erreurs.
- Aucune migration.

## I/O & Edge-Case Matrix

| Scénario | État | Attendu |
|---|---|---|
| Page admin qui plante (Admin) | erreur pendant le rendu du contenu | menu et bandeau visibles ; message, « Réessayer », lien vers le tableau de bord ; erreur journalisée |
| « Réessayer » | la cause a disparu | `retry()` relit la page, et la page s'affiche |
| « Réessayer » | la cause est toujours là | le message revient, sans boucle |
| Signal de Next (redirection, 404) | `redirect()` ou `notFound()` | jamais ce message : connexion ou 404 comme aujourd'hui |
| Visiteur ou compte sans rôle | erreur avant la vérification du droit | jamais le cadre (`CadreSelonDroit` inchangé) ; message seul |

</frozen-after-approval>

## Code Map

- `src/app/[locale]/admin/layout.tsx`, `src/components/admin/CadreSelonDroit.tsx` -- le cadre est rendu au-dessus de `error.tsx` ; ne pas modifier.
- `src/components/admin/CoqueAdmin.tsx:73` -- `#contenu-admin`, la zone où le message s'affiche.
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md` -- Next 16.4 : props `error: unknown` et `retry()` (relit et rerend le segment) ; en production, `message` est générique et `digest` relie au journal serveur.
- `src/components/ui/MessageEtat.tsx`, `src/components/ui/Bouton.tsx`, `BoutonSecondaire.tsx` -- composants à réutiliser.
- `src/instrumentation.ts` -- `register()` existe déjà ; `onRequestError` y sera ajouté (question 2).
- `src/app/[locale]/not-found.tsx` -- modèle de ton.
- `tests/e2e-prod/navigation.spec.ts`, `playwright.prod.config.ts` -- tests sur le build de production (C3).

## Tasks & Acceptance

**Execution :**
- [x] `src/app/[locale]/admin/error.tsx` -- composant client : `unstable_rethrow`, message, « Réessayer » (`retry`), lien, focus sur le titre.
- [x] `messages/fr.json`, `messages/en.json` -- clés `Admin.erreur`.
- [x] `src/instrumentation.ts` -- `onRequestError` pour les pages admin (selon la question 2).
- [x] `tests/unit/admin-erreur.test.tsx` -- texte, aucun détail technique, `retry` appelé, signal de Next relancé, lien selon le rôle.
- [x] `tests/e2e-prod/admin-erreur.spec.ts` -- erreur provoquée (selon la question 1) : menu et bandeau visibles, message, puis « Réessayer ».
- [x] `docs/captures-admin/error/` -- captures 1366 et 390 px, clair et sombre (hors dépôt).
- [x] `deferred-work.md` -- entrée de `admin/error.tsx` marquée traitée.

**Acceptance Criteria :**
- Étant donné une page admin qui plante, quand elle s'affiche sur le build de production, alors le menu « Administration » et le bandeau restent visibles et `#contenu-admin` montre le message.
- Étant donné le message affiché, quand on lit l'écran, alors aucun texte d'erreur technique, aucune pile et aucun identifiant n'apparaît.

## Implementation Notes
- Rôle transmis à la zone de contenu par un contexte client (`src/components/admin/RoleAdmin.tsx`), posé dans `CoqueAdmin.tsx` autour de `GardeHydratation` ; `premierePage(role)` ajouté à `navigation-entrees.ts` (sur `entreesVisibles`).
- Titre de niveau 1 « Page en erreur » masqué à l'écran (lecteurs d'écran, focus) ; lien « Aller à la page « {page} » » (remplacé, voir ci-dessous).
- Test e2e : `Range.prototype.getBoundingClientRect` échoue (mesure de `ChiffreAjuste`, tableau de bord) tant qu'un drapeau du test est actif.
- Vérifié en local : lint, types, 3837 tests unitaires, build, `test:e2e:navigation` (8 réussis, (f) ignoré sans Mailpit), `admin.spec.ts` (92 réussis, 1 ignoré).

- Après la revue : focus sur « Réessayer » (visible) ; lien qui recharge la page quand l'erreur est sur la première page du menu ; journal « Page en erreur » / « Action en erreur », référence « absente » si vide ; test e2e renforcé. Vérifié : lint, types, 3839 tests unitaires, build, tests de production (8 réussis, (f) ignoré sans Mailpit), `admin.spec.ts` (92 réussis, 1 ignoré). Captures refaites dans `docs/captures-admin/error/`.
- Validation de Jonathan (2026-12-03) : captures validées ; libellé propre à chaque page dans `Admin.erreur.liens` : « Retour au tableau de bord » (Admin), « Retour aux commandes » (Assistant) ; toute autre première page future garde « Aller à la page « … » » en repli. Titre invisible « Page en erreur » confirmé. Tests unitaires des deux rôles et du repli mis à jour ; capture 390 px clair refaite (lien sur une ligne).

## Spec Change Log

## Review Triage Log

Passe 1 (2026-12-03) : Blind Hunter (B), Edge Case Hunter (E), Verification Gap (V : aucun manque).

| # | Constat | Verdict | Preuve | Suite |
|---|---------|---------|--------|-------|
| B1/E1 | Erreur sur la première page elle-même : le lien mène à la même adresse, la limite d'erreur n'est pas remise à zéro, le clic ne fait rien | high | Next ne remet la limite à zéro qu'au changement d'adresse ; cas exact du test e2e | patch : dans ce cas, le lien recharge la page (même cible, décision i gardée) ; tests unitaire et e2e |
| B7/E4 | Focus sur un titre invisible (`sr-only`) | medium | WCAG 2.4.7 | patch : focus sur « Réessayer » |
| E6 | Test e2e : « Réessayer » avec la cause toujours là ne prouvait rien | medium | l'ancien message suffisait à l'assertion | patch : ancien message marqué, relecture serveur attendue, nouveau message exigé |
| B6/E3 | Journal : « Page en erreur » aussi pour une action serveur | low | `contexte.routeType` ignoré | patch : « Action en erreur » / « Page en erreur » ; test |
| E2 | « référence undefined » si `digest` est vide | low | `String(undefined)` | patch : « absente » ; test |
| B2/B3 | Erreurs du navigateur non journalisées ; commentaire du digest trompeur | low | décision 2 a : console du navigateur seulement (React l'y écrit) | commentaire corrigé ; rejeté pour le reste |
| B4 | `unstable_rethrow` inutile ou risqué | low | demandé par Jonathan ; ne fait rien pour une erreur ordinaire | rejeté |
| B5 | Pannes du layout admin non couvertes | low | `global-error.tsx` et limite du site hors périmètre (Never) | rejeté |
| B8/E5 | Cas Bénévole ou sans rôle | false | `CadreSelonDroit` ne dessine le cadre que pour Admin et Assistant : rôle jamais `benevole` ici ; sans cadre, message seul (matrice) | rejeté |
| B9 | Focus après un second échec | low | le repli est remonté à chaque échec ; focus désormais sur le bouton | rejeté |
| B10 | Spec absente du diff | false | voulu par la méthode | rejeté |

## Verification

**Commands :**
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` -- aucune erreur.
- `npm run test:e2e:navigation` -- tests de production verts, dont le nouveau.
- `npm run test:e2e -- tests/e2e/admin.spec.ts` -- vert.
