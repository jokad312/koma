---
title: 'Story 9.9 a) : préparation du code pour la mise en ligne'
type: 'chore'
created: '2026-12-25'
status: 'in-review'
context:
  - '{project-root}/docs/mise-en-ligne.md'
  - '{project-root}/_bmad-output/planning-artifacts/epics.md'
---

## Intent

**Problem:** La 9.9 est bloquée par le domaine (Q-D1), mais une partie du travail est dans le code et n'en dépend pas.

**Approach:** Faire maintenant ce qui est demandé par la 9.9 et ne dépend d'aucun compte. Demandé par Jonathan le 2026-12-25 (« commence par le 2, prépare déjà le 3 »). Le reste est dans `docs/mise-en-ligne.md`.

## Boundaries & Constraints

**Always:**
- Branche `9-9-a-preparation-du-code`, posée sur celle de la 9.11 (à fusionner avant) ; un commit par point ; PR ; CI verte ; fusion seulement avec l'accord de Jonathan.
- Nouvelle migration, jamais une migration déjà appliquée. Appliquée sur koma-dev seulement.

**Never:**
- Aucune clé, aucun domaine écrit dans le code. Aucun Prestataire activé. Aucun texte légal inventé.

## Tasks

- [x] **CSP bloquante** (`src/lib/securite/entetes.ts`) : `Content-Security-Policy` au lieu de `Report-Only` en production. Sans nonce : la documentation de Next 16.4 dit le nonce incompatible avec le prérendu partiel, que tout le site utilise. `'unsafe-inline'` reste donc pour les scripts ; les origines tierces sont bloquées. En développement : reste en `Report-Only`.
- [x] **Purges planifiées** (nouvelle migration) : `purger-galerie-attente` et `purger-candidatures-stand`, une fois par jour, sur le modèle de `galerie_evenement_declencher` (secrets Vault ; sans eux, rien n'est appelé). Tests SQL.
- [x] **`/api/sante`** : une seule vérification de la base toutes les 10 s, partagée. (Prévu d'abord par `consommer_essai`, abandonné : cette limite coûte elle-même un appel à la base par requête.)
- [x] **Adresse du visiteur** : une seule fonction pour la mesure, le contact, les alertes et le Scan, qui retient la DERNIÈRE adresse de `X-Forwarded-For`. À confirmer sur Hostinger.
- [x] **Univers** : renommer (admin). Masquer : non fait, voir la question 1.
- [x] **`semver`** : corriger l'alerte `npm audit` si la correction ne touche que le fichier de verrouillage.

## Questions ouvertes (Jonathan)

1. Univers : renommer seulement, ou aussi masquer ? Un univers masqué sortirait des filtres ; ses produits resteraient en vente.
2. Année de l'accueil : le haut dit « Nouvelle collection — 2027 », le bas « Fait main à Goma — 2026 ». Laquelle garder ?
3. CAPTCHA sur l'envoi des codes de connexion : demande un service tiers (nouveau prestataire, règle 14). Non fait sans accord.

## Verification

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e:prod`, `npm run test:e2e:navigation`, puis la CI.
- Sur le build de production : aucune erreur de CSP dans la console sur l'accueil, le catalogue, une fiche, la connexion, l'admin et le Scan.

## Constats pendant le travail

- La politique `Report-Only` était incomplète. Rendue bloquante telle quelle, elle aurait cassé : les images servies par Supabase sans l'optimisation de Next (admin, blog, bibliothèque, aperçus signés), le lecteur des vidéos privées, et « Continuer avec Google » avant l'hydratation. Origines ajoutées.
- Défaut existant corrigé : le Scan atteint par navigation interne (après la connexion, ou par « Scanner les Pass ») gardait les en-têtes de la page précédente, donc une caméra fermée. La page se recharge maintenant une fois.
- La sonde `new Function` de zod était signalée par la CSP : réglage `jitless` posé dans `src/instrumentation-client.ts`.
- `npm audit --omit=dev` : 0 alerte. Avec les outils de développement, 10 alertes restent (dont `vite` et `parse5`), hors du site en ligne ; mise à jour non faite, à décider.
- Non vérifié ici : une vraie vidéo privée et la vraie connexion Google sous la CSP bloquante (section 6 du guide).
