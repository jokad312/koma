---
title: 'Story 9.11 : Performance avant la mise en ligne'
type: 'chore'
created: '2026-11-22'
status: 'in-progress'
route: 'dispatch'
baseline_commit: 'f7f2efaa0f6c2c44fe093b6acefb87b6e26d4683'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-9-context.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-KOMA SHOP-2026-10-16/DESIGN.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Rien ne prouve que le site tient sur la cible réelle : un client à Goma, Android milieu de gamme, 4G lente. La seule mesure (accueil, 81 puis 89-90, en développement) est ancienne et partielle (NFR-2).

**Approach:** Mesurer AVANT sur le build de production local, sept pages, avec un script reproductible ; publier un rapport ; proposer les 5 plus gros gains classés par effet et par risque ; n'appliquer que ceux que Jonathan choisit ; mesurer APRÈS et comparer les captures.

## Boundaries & Constraints

**Always:**
- Pages (décision 2a du 2026-11-22) : accueil `/fr`, catalogue `/fr/cosplays`, une fiche produit, `/fr/panier` (avec un article), `/fr/connexion`, `/fr/admin` (session admin), festival `/fr/festival`.
- Objectif de score (décision 1a) : ≥ 90 en performance Lighthouse mobile sur l'accueil, la fiche, le catalogue et le festival, EN PLUS des trois objectifs ci-dessous ; score noté (non bloquant) pour le panier, la connexion et l'admin.
- Accueil (NFR-2, décision du 2026-12-03) : aussi ≥ 90 en accessibilité et ≥ 90 en SEO Lighthouse mobile.
- INP (décision 3b) : TBT de Lighthouse (< 200 ms) ET un script Playwright (processeur ×4, 4G lente) qui fait une interaction par page et lit l'INP par `PerformanceObserver` natif (type `event`), sans dépendance ; médiane de 3 passages. Interactions (précisées le 2026-12-03), toutes par rôle et nom accessible (`getByRole`), jamais par sélecteur de structure, et dont l'effet est vérifié (sinon arrêt) :
  - accueil, catalogue, panier : bouton « Menu » (☰) → le panneau s'ouvre (`dialog`, `aria-expanded="true"`) ;
  - fiche : taille M puis « Ajouter au panier » → statut « Ajouté au panier » ;
  - connexion (connexion par étapes A4) : champ « Adresse email » = adresse invalide, « Recevoir un code » → « Saisis une adresse email valide. » (aucun code demandé, aucun email envoyé) ;
  - admin : pastille « Publiées » de la Galerie (`/fr/admin/galerie` ; koma-dev n'a aucune commande) → pastille active (`aria-current`) et les 2 photos TEST_ en attente quittent la liste ; Lighthouse reste sur `/fr/admin` ;
  - festival (la page n'a pas de filtre ; règle 14 : aucun filtre ajouté) : lien « Voir plus » → la liste passe de 12 à 13 cartes.
- Profil : Lighthouse mobile par défaut (Moto G Power émulé, 4G lente simulée : 150 ms, 1,6 Mbit/s, processeur ×4), sur `npm run build` + `npm start`. 3 passages par page, médiane retenue.
- Indicateurs par page : LCP, CLS, INP, TBT, poids total transféré, poids du JavaScript transféré, scores des 4 catégories, 3 causes principales.
- Objectifs : LCP < 2,5 s, CLS < 0,1, INP < 200 ms.
- Données de mesure : 8 cosplays TEST_, 13 événements TEST_ publiés, un Compte admin TEST_ et 2 photos TEST_ en attente dans la Galerie (bucket privé `galerie-attente`), créés par le script, tous supprimés à la fin même en cas d'échec, puis comptés (0 attendu). Photos dessinées par le script (aucune image tierce). Aucune commande, aucun paiement, aucun statut de commande créé (règle 13).
- Avant toute mesure : `node scripts/mesurer-perf.mjs verifier` passe une fois chaque parcours (session admin, panier rempli par l'interface, les 7 interactions) sans ralentissement et doit finir sans erreur avec 0 TEST_ restant.
- Après la mesure AVANT : présenter les 5 plus gros gains (effet estimé en ms/Ko, risque, pages touchées) et HALT pour le choix de Jonathan. Un gain qui retire ou retarde un élément du design, ou ajoute une dépendance, est signalé comme tel.
- Captures avant/après (clair et sombre, 390 et 1366) de chaque page touchée ; aucune différence visible hors ce que Jonathan a accepté.
- Aucune régression : accessibilité, SEO, thèmes, 375 px sans défilement horizontal, textes uniquement dans `messages/*.json`.
- Revue BMad avant le commit ; terminé = CI GitHub verte du dernier commit.

**Never:**
- Aucune fonctionnalité nouvelle (règle 14) ; aucun paiement, statut ou envoi simulé (règle 13).
- Lighthouse n'entre pas dans `package.json` : lancé par `npx lighthouse@12.8.2` (version déjà utilisée le 2026-11-12).
- Aucun rapport, capture ni donnée de mesure dans Git (`docs/mesures-perf/` ignoré) ; seul le rapport de synthèse en Markdown, sans donnée client, est commité.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Mesure complète | build de prod sur le port 3200, `.env.local` | `docs/mesures-perf/<avant|apres>/` : JSON Lighthouse, `resume.json` (médianes) | N/A |
| Page protégée | `/fr/admin`, `/fr/panier` | session TEST_ passée par cookie (`--extra-headers`) | échec de connexion → arrêt, nettoyage TEST_ |
| Serveur absent | port 3200 fermé | message clair, sortie en erreur | nettoyage TEST_ quand même |

</frozen-after-approval>

## Code Map

- `src/app/[locale]/layout.tsx:52` -- `<NextIntlClientProvider>` sans `messages` : next-intl 4 envoie alors TOUTES les traductions au navigateur (fr.json 243 Ko brut ; site en français seul depuis B) dans chaque page. Gain candidat n° 1 : ne passer que les espaces de noms utilisés par les composants client.
- `src/components/accueil/MediaHeros.tsx:149` -- vidéo du héros en `preload="auto"` : téléchargement concurrent du LCP en 4G. Gain candidat (retarde la vidéo : choix de Jonathan).
- `src/components/catalogue/CarteProduit.tsx:27`, `src/components/fiche/GaleriePhotos.tsx:90`, `src/components/accueil/MediaHeros.tsx:136` -- `next/image` : `priority`/`sizes` à vérifier selon l'élément LCP mesuré.
- `src/lib/fonts.ts` -- KOMA Chikara 19 Ko préchargée, `swap` ; CLS 0,055 noté dans `deferred-work.md` (l. 535).
- `src/components/layout/LogoSite.tsx` -- deux SVG de 1,4 Ko en `priority` : sans enjeu.
- `src/components/fiche/LecteurExtrait.tsx`, `src/components/bibliotheque/LecteurVideoKit.tsx` -- hls.js déjà chargé à la demande : ne pas toucher.
- `scripts/captures-police.mjs` -- modèle à réutiliser : création/suppression des TEST_ (produit, photo sharp, Comptes admin/client, cookie de session), Playwright, comptage final.
- `src/modules/panier/dependances.ts` -- panier en cookie signé (`NOM_COOKIE_PANIER`) : remplir via l'interface avec Playwright, puis passer le cookie à Lighthouse.
- `next.config.ts` -- `cacheComponents`, `partialPrefetching` déjà actifs.

## Tasks & Acceptance

**Execution:**
- [x] `.gitignore` -- ajouter `docs/mesures-perf/` -- mesures hors Git.
- [x] `scripts/mesurer-perf.mjs` -- créer : TEST_ (sur le modèle de `captures-police.mjs`), panier rempli, Lighthouse ×3 par page via `npx lighthouse@12.8.2`, médianes, `resume.json`, nettoyage et comptage TEST_ ; mode `verifier` ; interactions par `getByRole` avec effet vérifié -- mesure reproductible avant/après.
- [ ] `docs/mesures-perf/avant/` -- lancer la mesure AVANT et les captures AVANT (`scripts/captures-police.mjs`, dossier `docs/mesures-perf/captures/avant`).
- [ ] `_bmad-output/implementation-artifacts/rapport-perf-9-11.md` -- tableau AVANT par page + les 5 gains classés -- puis **HALT : choix de Jonathan**.
- [ ] fichiers désignés par les gains choisis -- appliquer un gain à la fois, tests unitaires ou e2e pour chacun (ex. : test qui vérifie que les espaces de noms passés au client couvrent tous les `useTranslations` des composants client).
- [ ] mesure et captures APRÈS ; rapport complété (avant/après, écarts visibles).

**Acceptance Criteria:**
- Given le build de production, when `node scripts/mesurer-perf.mjs avant` puis `apres` tournent, then le rapport donne pour les sept pages LCP, CLS, INP/TBT, poids total et poids JS, avant et après.
- Given les gains appliqués, when la mesure APRÈS est faite, then chaque page tient LCP < 2,5 s, CLS < 0,1 et INP < 200 ms (et ≥ 90 en performance pour accueil, fiche, catalogue, festival ; ≥ 90 en accessibilité et SEO pour l'accueil), ou le rapport explique l'écart et ce qui reste.
- Given `node scripts/mesurer-perf.mjs verifier`, when il tourne sur le build de production, then les 7 interactions et la session admin finissent « OK » et 0 TEST_ reste.
- Given les captures avant/après, when elles sont comparées, then aucune différence visible non acceptée par Jonathan.
- Given la fin du script, then 0 donnée TEST_ sur koma-dev.

## Implementation Notes

## Spec Change Log

- 2026-12-03 (reprise après C1, C2, C3 et admin/error.tsx, décisions de Jonathan) : baseline `f7f2efa` ; interactions INP précisées (filtre réel de la Galerie admin, « Voir plus » du festival qui n'a pas de filtre, `getByRole` et effet vérifié) ; accessibilité et SEO ≥ 90 sur l'accueil (NFR-2) ; mode `verifier` ; 13 événements et 2 photos de Galerie TEST_. Avec C3, le cadre admin est rendu par le layout : la mesure de `/fr/admin` porte sur cette forme.

## Review Triage Log

## Verification

**Commands:**
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` -- sans erreur.
- `npm run test:e2e` -- vert (axe compris).
- `node scripts/mesurer-perf.mjs apres` -- `resume.json` aux objectifs ; TEST_ restant = 0.

**Manual checks:**
- Captures `docs/mesures-perf/captures/avant` et `apres` côte à côte, clair et sombre, 390 et 1366.
