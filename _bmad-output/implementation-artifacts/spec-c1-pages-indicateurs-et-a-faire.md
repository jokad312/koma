---
title: 'C1 : pages Indicateurs et À faire'
type: 'feature'
created: '2026-11-23'
status: 'done'
baseline_commit: '8a225227c5dd8d27d44afef4f9bdb35df98ecc55'
route: 'dispatch'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Le tableau de bord (`/admin`) montre deux aperçus, « À faire » et « Indicateurs », chacun avec un lien « Voir plus », comme sur la maquette.
- « Voir plus » d'À faire mène à `/admin/taches`, la page « Tâches ».
- « Voir plus » d'Indicateurs n'a pas de page : il descend vers la section `#indicateurs` du tableau de bord lui-même. C'était la question Q12 de `docs/design/admin/INVENTAIRE.md`. L'option b), une page `/admin/indicateurs`, avait été écartée faute d'accord sur une nouvelle route.

Le bas du tableau de bord empile donc l'intro, le sélecteur 7 / 30 jours, les graphiques par prestataire et par famille, les nouvelles commandes payées, toutes les tâches et tous les indicateurs (SM-1 à SM-10, SM-C1 à SM-C7). La page est longue, et « Voir plus » ne mène pas à une vraie page.

**Approach:** chaque « Voir plus » mène à sa propre page.
- Nouvelle page `/admin/indicateurs` : tous les indicateurs sur 7 et 30 jours.
- Page « À faire » : selon Q2.
- Le tableau de bord ne garde que la maquette et ce que les questions décident.

**Décisions de Jonathan (2026-11-25) :**
- Q1 a) nouvelle entrée de menu « Indicateurs », juste après « Tableau de bord » ; réservée à l'Admin comme la page (`adminSeulement`).
- Q2 a) la page « Tâches » (`/admin/taches`) est renommée « À faire » (titre, menu, barre du haut, barre du bas mobile, metadata) ; l'adresse ne change pas.
- **Décision du 2026-12-01** : sur la page Indicateurs, chaque indicateur montre 7 et 30 jours côte à côte, comme l'ancienne section du tableau de bord (rien de l'existant n'est retiré). Aucun sélecteur de période sur cette page : il n'y a pas de graphique à piloter ; celui du tableau de bord reste.
- Q3 a) le bas du tableau de bord perd « toutes les tâches » et « tous les indicateurs » ; il garde l'intro, le sélecteur 7 / 30 jours, les graphiques par prestataire et par famille, et les nouvelles commandes payées.

## Boundaries & Constraints

**Always:**
- Droits vérifiés sur chaque page, puis en base. La page Indicateurs exige les mêmes droits que la section actuelle : `admin.acceder`, `chiffre_affaires.voir` et `paiements.graphiques`, donc l'Admin seul.
- Sources inchangées : les fonctions d'agrégats de la 9.8, les vues de la 9.7 et les compteurs de tâches.
- Un indicateur sans source reste écrit « Pas encore mesuré », jamais un faux zéro.
- Les composants `src/components/admin/ui/` et le cadre A sont réutilisés.
- Le marquage `translate="no"` des nombres (A3-bis) est gardé.
- Textes en français seulement (B). Metadata `indexable: false`. Mobile 375 px, clavier, focus.

**Never:**
- Aucune migration.
- Aucun nouvel indicateur ni nouveau calcul.
- Aucune donnée personnelle affichée.
- Aucune modification des actions des tâches : ce qu'elles font ne change pas.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Voir plus Indicateurs | clic sur le tableau de bord | /fr/admin/indicateurs, focus sur le titre | N/A |
| Voir plus À faire | clic sur le tableau de bord | /fr/admin/taches, titre « À faire » | N/A |
| Menu | Admin connecté | « Indicateurs » juste après « Tableau de bord » ; « À faire » à la place de « Tâches » | Assistant : pas d'entrée « Indicateurs » |
| Période | /admin/indicateurs (avec ou sans ?periode=) | chaque indicateur montre 7 et 30 jours côte à côte, aucun sélecteur | paramètre ignoré |
| Assistant | /admin/indicateurs | refus, comme le tableau de bord aujourd'hui | redirection habituelle des droits |
| Lecture impossible | une fonction d'agrégats échoue | « lecture impossible » à cet endroit, le reste s'affiche | message d'erreur existant |

</frozen-after-approval>

## Code Map

- `src/app/[locale]/admin/page.tsx` : tableau de bord.
  - Pose les droits avec `exigerAdminPage` (×3).
  - Fait la lecture `lireTableauDeBord`, et lit le paramètre de période avec `lirePeriode` et `PERIODES`.
  - Rend `ApercuTaches`, `ApercuIndicateurs`, puis les sections du bas.
- `src/components/admin/tableau/Indicateurs.tsx` :
  - la section complète porte l'ancre `#indicateurs`, avec `tabIndex -1` pour le focus ;
  - `ApercuIndicateurs` porte `VoirPlus href="#indicateurs"` (l. 256).
  - Ces deux éléments se réutilisent tels quels sur la nouvelle page, où le lien devient `/admin/indicateurs`.
- `src/components/admin/tableau/CartesTaches.tsx` : `ApercuTaches` et `VoirPlus href="/admin/taches"` (l. 47).
- `src/app/[locale]/admin/taches/page.tsx` : page Tâches, avec `TacheMesuresARecevoir`, `TachePhotos`, `TachesArgent` et la liste `lireTachesAdmin`.
- Menu : `src/components/admin/navigation-entrees.ts` (`GROUPES` ; `PRINCIPALES` pour la barre du bas mobile ; `adminSeulement`). Libellés sous `Admin.navigation` dans `messages/fr.json`. `NavigationAdmin.tsx` rend les entrées et le nom de la page dans la barre du haut.
- Textes : `messages/fr.json`, sous `Admin.tableau` (indicateurs, voirPlus) et `Admin.taches`. La parité avec `en.json` est gardée.
- Tests :
  - `tests/unit/tableau-de-bord-ui.test.tsx` : « Tous les indicateurs » et SM-1 ;
  - `tests/e2e/admin.spec.ts:128-131` : le « Voir plus » vérifie aujourd'hui un titre.

## Tasks & Acceptance

**Execution:**
- [x] `src/app/[locale]/admin/indicateurs/page.tsx` (nouveau) : page Indicateurs (Q1).
  - Mêmes trois `exigerAdminPage` que le tableau de bord. Metadata `indexable: false`. Titre de niveau 1.
  - 7 et 30 jours côte à côte pour chaque indicateur, sans sélecteur (décision du 2026-12-01).
  - Section complète de `Indicateurs.tsx`.
- [x] `src/components/admin/tableau/Indicateurs.tsx` : `VoirPlus` de `ApercuIndicateurs` mène à `/admin/indicateurs` (Q1).
- [x] `src/components/admin/navigation-entrees.ts`, `messages/fr.json` et `en.json` (parité) (Q1, Q2) :
  - entrée `indicateurs` juste après `tableau`, `adminSeulement: true`, libellé « Indicateurs » ;
  - libellé de `taches` = « À faire » (menu, barre du haut, barre du bas).
- [x] `src/app/[locale]/admin/taches/page.tsx`, `Admin.taches.titre` et metadata : titre « À faire », adresse inchangée (Q2).
- [x] `src/app/[locale]/admin/page.tsx` (Q3) :
  - retirer du bas « toutes les tâches » et « tous les indicateurs » ;
  - garder l'intro, le sélecteur, les graphiques par prestataire et par famille, et les nouvelles commandes payées ;
  - ne plus lire ce que plus rien n'affiche.
- [x] Tests unitaires :
  - page Indicateurs selon le droit, 7 et 30 jours côte à côte ;
  - menu : ordre, `adminSeulement`, libellé « À faire » ;
  - tableau de bord sans les deux sections.
- [x] `tests/e2e/admin.spec.ts` :
  - « Voir plus » Indicateurs mène à /fr/admin/indicateurs, et le titre est vérifié ;
  - « Voir plus » À faire mène au titre « À faire » ;
  - l'Assistant est refusé sur /fr/admin/indicateurs.
- [x] Captures avant fusion :
  - tableau de bord, Indicateurs et À faire, en sombre à 1366 et 390 ;
  - dans `docs/captures-admin/c1/` (ignoré par Git), données TEST_ à 0.

**Acceptance Criteria:**
- Given l'Admin, when il suit chaque « Voir plus » du tableau de bord, then il arrive sur une vraie page (Indicateurs ou À faire), et le tableau de bord ne répète plus ces deux listes complètes.
- Given l'Assistant, when il ouvre le menu, then il ne voit pas « Indicateurs », il voit « À faire », et /admin/indicateurs lui est refusé.

## Implementation Notes

- Lectures séparées dans `src/modules/tableau-de-bord/queries.ts` : `lireTableauDeBord` ne lit plus que commandes payées, paiements, chiffres et les deux compteurs de l'aperçu « À faire » (mesures, demandes d'annulation) ; `lireIndicateurs` (nouveau) lit les mêmes sources qu'avant pour la liste complète (fonctions d'agrégats 9.8, vues 9.7). Plus de lecture de `tableau_trop_percus`, `compter_photos_a_traiter`, messages et anomalies sur le tableau de bord (rien ne les y affiche ; ces tâches sont sur « À faire »).
- `CartesTaches` (les 11 cartes) retiré ; clés de messages devenues inutiles retirées (`Admin.tableau.taches.vide`, `toutes` et les 9 libellés de tâches hors aperçu), en fr et en.
- Page Indicateurs : contenu dans `src/components/admin/tableau/IndicateursSelonDroit.tsx` (testable), page dans `src/app/[locale]/admin/indicateurs/page.tsx`. Chaque indicateur montre 7 et 30 jours côte à côte (décision du 2026-12-01) ; pas de sélecteur sur cette page, la page ne lit pas `searchParams`.
- Focus sur le titre à l'arrivée : petit composant client `src/components/admin/ui/TitreFocus.tsx` (h1 `tabIndex -1`, focus au montage).
- Metadata : titre « Indicateurs » et « À faire » (au lieu du titre générique « Administration ») pour ces deux pages ; description générique ; `indexable: false`.
- `scripts/captures-admin.mjs` : vue `indicateurs` ajoutée, libellé de `taches` renommé.

## Spec Change Log

- 2026-12-01 (demandé par Jonathan après les captures) : cartes de chiffres du tableau de bord. « 0,00 $US » sortait de la carte « Revenu total » à 1366 px (cellule de grille et carte élargies par leur contenu). Ajout : `min-w-0` sur les cellules et la carte (tableau de bord et Commandes) et composant client `src/components/admin/ui/ChiffreAjuste.tsx` (taille réduite juste assez pour tenir sur une ligne, 16 px minimum, retour à la ligne seulement si 16 px ne suffisent pas, jamais coupé). e2e : vrai montant puis « 999 999,00 $US » à 1024, 1366 (contexte de bureau neuf, mouvement réduit, comme les captures) et 390 px : une seule ligne, dans la zone intérieure de la carte, au moins 16 px, sans défilement. Deux causes trouvées en chemin : KOMA Chikara chargée après le premier calcul (recalcul à `loadingdone`) et la règle de mouvement réduit de globals.css qui anime tout changement de style (`transition-none` sur le chiffre). Une seule mesure à la taille de la classe, taille cible calculée en proportion (`tailleAjustee`, testée en unitaire). Le test échoue sans le composant, sans `loadingdone` et sans `transition-none` (vérifié).

- 2026-12-01 (renégocié par Jonathan) : la première mise en œuvre affichait une seule fenêtre (sélecteur 7 / 30). Décision : 7 et 30 jours côte à côte pour chaque indicateur, rien de l'existant retiré. Ligne « Période » du tableau des cas, tâche de la page et tests mis à jour ; sélecteur et clé `periodeLibelle` retirés de la page Indicateurs.

## Review Triage Log

Revue du 2026-12-01 (3 relecteurs : cas limites, trous de vérification, lecture à l'aveugle). Correctifs appliqués directement (petits, sans surface publique).

| # | Constat | Verdict | Route | Preuve |
|---|---------|---------|-------|--------|
| 1 | `TitreFocus` vole le focus à chaque montage, même si l'utilisateur l'a déjà posé | medium | patch | `useEffect` focalisait sans condition ; corrigé : focus pris seulement si `document.activeElement` est `body` ; test « focus déjà posé ». |
| 2 | Aperçu « Demandes d'annulation » ne compte pas `demande_pass` | medium | defer | `TacheRemboursement` a bien `demande_pass` (admin-queries.ts:320), mais l'ancien `compte("demande")` faisait déjà de même : antérieur à C1. |
| 3 | Ancien lien `/fr/admin#indicateurs` sans cible | low | reject | Adresse admin interne, jamais publiée ; la page s'ouvre normalement. |
| 4 | Section `#indicateurs` garde `tabIndex -1`, `scroll-mt-24` et un commentaire périmé | low | patch | Plus aucune ancre ne la vise ; attributs retirés, l'`id` reste (repère du test du tableau de bord). |
| 5 | Compteur « Demandes d'annulation » testé seulement avec une liste vide | medium | patch | Mock pilotable ; cas 2 demandes sur 4 tâches et cas illisible → `null`. |
| 6 | Titres d'onglet « À faire » / « Indicateurs » non vérifiés | low | patch | `toHaveTitle` ajouté dans l'e2e. |
| 7 | Garde du tableau de bord trop large et sans la nouvelle page | low | patch | `tableau_trop_percus`, `compter_photos_a_traiter`, `lireTachesAdmin`, `compterMessagesNouveaux` retirés des listes ; page Indicateurs ajoutée aux sources. |
| 8 | Fonction SQL `tableau_trop_percus` plus appelée | low | defer | Plus aucun appel dans src/ ; la retirer demande une migration, exclue par la spec. |
| 9 | Commentaires « toutes les tâches sont sur À faire » inexacts (messages de contact) | low | patch | Les messages ne sont comptés que par le badge du menu ; commentaires corrigés (page.tsx, queries.ts). |
| 10 | En-tête de `admin/page.tsx` périmé (vues 9.7) et ligne vide | low | patch | Corrigés. |
| 11 | Pas de `TitreFocus` sur la page « À faire » | low | reject | Le tableau des cas ne le demande que pour Indicateurs ; amélioration hors périmètre. |
| 12 | `<h1>` « Indicateurs » puis `<h2>` « Tous les indicateurs » | low | reject | Hiérarchie valide (titre de page, puis titre de section réutilisée telle quelle). |
| 13 | Branche `#…` morte dans `VoirPlus` | low | patch | Plus aucun appel avec une ancre ; `VoirPlus` n'a plus qu'un `Link`. |
| 14 | « Tableau de bord » visible à l'Assistant qui reçoit une 404 | medium | defer | Déjà le cas avant C1 (entrée sans `adminSeulement`) ; à trancher par Jonathan. |
| 15 | Mock `@/modules/admin/queries` périmé ; pas de preuve d'absence de lecture des vues 9.7 | low | patch | Mock retiré ; `from` espionné : aucune vue sur le tableau de bord, les 6 vues sur Indicateurs. |
| 16 | Refus du seul droit `paiements.graphiques` non testé | low | patch | Test ajouté. |
| 17 | Le diff relu n'incluait pas les documents de la story | false | reject | Choix de la revue : la spec est donnée au seul relecteur des cas limites. |

## Verification

**Commands:**
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` : code de sortie 0.
