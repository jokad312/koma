---
title: 'C2-a : page Galerie dans le style de la maquette, libellé « Ventes encaissées »'
type: 'feature'
created: '2026-12-01'
status: 'done'
baseline_commit: '06581447d4cb1e591166cc78d949c1bbeeb918e9'
route: 'dispatch'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** La page Galerie (`/admin/galerie`) n'est pas dans le style de la maquette. Elle empile quatre grands panneaux (À valider, Réalisations à valider, Retraits demandés, Publiées), puis le dépôt WhatsApp, en bas de page. Les pages déjà refaites (Produits, Commandes, Codes promo) ont des cartes de chiffres, des pastilles de filtre, un panneau de liste et un bouton « + … » qui ouvre une fenêtre. Sur le tableau de bord, le libellé « Ventes payées (SM-1) » est peu clair.

**Approach:** Habiller la Galerie avec le modèle C de la maquette (INVENTAIRE §2) et les composants communs de l'admin, sans rien retirer de ce qu'elle fait aujourd'hui. Renommer la carte SM-1 en « Ventes encaissées ».

**Décisions de Jonathan (2026-12-01) :**
- C2 est découpé en une spec par page : C2-a (Galerie et libellé SM-1), puis C2-b (Prestataires), puis C2-c (Réglages).
- Libellé : « Ventes encaissées » remplace « Ventes payées (SM-1) » sur le tableau de bord.
- Codes SM : retirés des titres du tableau de bord, gardés seulement sur la page Indicateurs (titre « SM-1 · Ventes encaissées »).
- Dépôt WhatsApp : bouton « + DÉPOSER UNE PHOTO » en haut à droite, qui ouvre le formulaire existant dans une fenêtre (`?deposer=1` ; Échap et × ramènent à la liste), comme « + NOUVEAU CODE ».
- Vue par défaut « À traiter » : photos à valider, Réalisations à valider et retraits demandés ensemble ; « Publiées » sous sa propre pastille.
- Photos en grille de cartes (photo en haut, informations et boutons dessous) : 1 colonne à 390 px, 3 à 1366 px, comme Produits.

**Ajouts de Jonathan à la validation (2026-12-01) :**
- Pass offerts : un panneau à part, sous la liste des photos (après la pagination), visible seulement avec `evenements.gerer`. Test : présent avec ce droit, absent sans.
- Vue « À traiter » : chaque carte porte une étiquette visible de sa file : « À valider », « Réalisation » ou « Retrait demandé ». Testée.
- Chaque pastille a son propre message clair quand sa liste est vide. Captures en plus : fenêtre « + DÉPOSER UNE PHOTO » ouverte (1366 et 390 px) et une liste vide.

## Boundaries & Constraints

**Always:**
- Droit `galerie.valider` vérifié sur la page, puis par chaque action et chaque fonction SQL (inchangé). Bloc des Pass offerts réservé à `evenements.gerer` (inchangé).
- Les actions ne changent pas : Valider et publier (texte alternatif obligatoire), Refuser et Retirer avec confirmation, annonce seulement après la réponse du serveur (règle 13), dépôt WhatsApp avec ses contrôles (case 18 ans, date d'accord, etc.).
- Les composants de `src/components/admin/ui/` et le cadre A sont réutilisés. Nombres en `translate="no"` (A3-bis). Textes en français seulement (B), clés de `en.json` en parité.
- 16 px minimum, mobile 375 px sans défilement horizontal, clavier, focus, texte alternatif sur chaque image.

**Never:**
- Aucune migration, aucune nouvelle lecture en base, aucune nouvelle action.
- Aucune donnée personnelle ajoutée à l'affichage.
- Ne pas toucher aux pages Prestataires et Réglages (C2-b, C2-c).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Compteurs | Admin ou Assistant sur /fr/admin/galerie | 4 cartes de chiffres : À valider, Réalisations à valider, Retraits demandés, Publiées | lecture impossible : message d'erreur existant, pas de faux zéro |
| Filtre | arrivée sans `?vue=`, puis clic sur une pastille | « À traiter » par défaut ; sinon seule la file choisie, pastille courante en `aria-current`, adresse `?vue=` | valeur inconnue : « À traiter » |
| Liste longue | plus de 20 photos dans la vue | pagination ‹ › de 20, filtre gardé dans l'adresse | page hors limites : dernière page |
| Action | Valider, Refuser, Retirer | même comportement qu'aujourd'hui | erreurs existantes |
| Dépôt | « + DÉPOSER UNE PHOTO » | fenêtre avec le formulaire existant ; Échap et × ramènent à la liste, filtre gardé | erreurs existantes du formulaire |
| Étiquette | vue « À traiter » | chaque carte affiche « À valider », « Réalisation » ou « Retrait demandé » | N/A |
| Liste vide | pastille dont la file est vide | message propre à la pastille (ex. « Aucune photo publiée. ») | N/A |
| Pass offerts | avec / sans `evenements.gerer` | panneau sous la liste / absent | N/A |
| Libellé | tableau de bord | carte « Ventes encaissées », sans « SM-1 » | N/A |

</frozen-after-approval>

## Code Map

- `src/app/[locale]/admin/galerie/page.tsx` -- page : droits, lecture `lirePhotosAdmin`, bornes de la date d'accord, rend `FilePhotos` et `DepotPhotoWhatsapp`. Lira `?vue=`, `?page=` et `?deposer=` (sous Suspense, comme Codes promo).
- `src/components/admin/FilePhotos.tsx` -- client : répartit les photos en 4 files (l. 81-84), carte d'une photo (l. 87-162), actions et confirmations (l. 39-79) à garder telles quelles ; seul l'habillage change.
- `src/components/admin/DepotPhotoWhatsapp.tsx` -- formulaire de dépôt, à envelopper sans le modifier.
- `src/components/admin/CodesPromoSelonDroit.tsx` -- modèle à suivre : bouton « + NOUVEAU », `FenetreFormulaire` sur `?nouveau=1`, pastilles, pagination.
- `src/components/admin/ui/` -- `CarteChiffre`, `PastilleFiltre`, `Panneau`, `Pagination`, `FenetreFormulaire`.
- `messages/fr.json` (et `en.json`) : `Admin.galerie` (l. ~3320) ; `Admin.tableau.apercu.sm1` (l. 683, « Ventes payées (SM-1) ») ; `Admin.tableau.indicateurs.sm1` (l. 611, « SM-1 · Ventes payées »).
- Tests : `tests/unit/galerie-admin-ui.test.tsx`, `tests/unit/tableau-de-bord-ui.test.tsx` ; e2e `tests/e2e/admin.spec.ts` ; captures `scripts/captures-admin.mjs` (vue `galerie`).

## Tasks & Acceptance

**Execution:**
- [x] `src/app/[locale]/admin/galerie/page.tsx` -- en-tête (titre, bouton « + DÉPOSER UNE PHOTO »), cartes de chiffres, lecture de `?vue=` / `?page=` / `?deposer=`, fenêtre de dépôt -- modèle C.
- [x] `src/components/admin/FilePhotos.tsx` -- pastilles de filtre, panneau, grille de cartes, pagination de 20 ; actions inchangées.
- [x] `messages/fr.json`, `messages/en.json` -- textes des pastilles, du bouton et des cartes ; `apercu.sm1` = « Ventes encaissées » ; `indicateurs.sm1` = « SM-1 · Ventes encaissées ».
- [x] Tests unitaires -- compteurs, filtre (dont valeur inconnue), pagination, étiquettes de file, message vide par pastille, Pass offerts avec et sans `evenements.gerer`, actions inchangées, libellé.
- [x] `tests/e2e/admin.spec.ts` -- Galerie : pastilles, ouverture et fermeture de la fenêtre de dépôt, 390 px sans débordement ; tableau de bord : « Ventes encaissées ».
- [x] Captures -- Galerie et tableau de bord, sombre et clair, 1366 et 390 px, dans `docs/captures-admin/c2/`, plus la fenêtre de dépôt ouverte (1366 et 390 px) et une liste vide ; serveur arrêté à la fin.

**Acceptance Criteria:**
- Given l'Admin ou l'Assistant, when il ouvre la Galerie, then il voit les compteurs, les pastilles et la liste dans le style de Produits et Codes promo, et chaque action marche comme avant.
- Given le tableau de bord, when l'Admin le lit, then la carte s'appelle « Ventes encaissées » et aucun code SM n'y apparaît.

## Implementation Notes

- Le contenu de la page est dans `src/components/admin/GalerieSelonDroit.tsx` (comme `CodesPromoSelonDroit`), pour pouvoir le tester ; `page.tsx` lit `searchParams` sous Suspense (`instant = false`).
- Vue et page : fonctions pures dans `src/modules/communaute/liste-galerie.ts` (mêmes règles de files que la story 8.2).
- Pass offerts : retirés des cartes publiées et regroupés dans un panneau « Pass offerts » sous la liste, avec une entrée par Réalisation validée (publiée avec rang, retraits demandés compris : mêmes photos qu'avant). `AttributionPassOffert` est inchangé.
- `DepotPhotoWhatsapp` : seule retouche, dans la fenêtre, le panneau et le titre en double disparaissent (`useDansFenetre`), Échap est bloqué pendant l'envoi et un dépôt réussi libère la saisie (`useEnregistrementFenetre`). Contrôles et action inchangés.
- Anciennes clés `Admin.galerie.{aValider,realisations,retraits,publiees}` retirées (plus utilisées) ; nouvelles clés en parité FR/EN.
- Captures : vues `galerie`, `galerie-publiees` (grille avec la seule photo de la base de dev), `galerie-vide` (Retraits demandés), `galerie-deposer` et `tableau` dans `docs/captures-admin/c2/` (ignoré par Git). Comptes TEST_ restants : 0 ; serveur arrêté.

## Spec Change Log

- 2026-12-01, retour de Jonathan sur les captures (validées avec trois corrections) : (1) les deux champs fichier de la fenêtre de dépôt affichent un bouton « Choisir une photo » et le nom du fichier choisi (« Aucune photo choisie » sinon), au lieu du rendu natif qui dépend de la langue du navigateur ; champ natif masqué visuellement mais atteignable au clavier, même accept ; test ajouté. (2) Navigateur des captures et des e2e en locale fr-FR, fuseau Africa/Lubumbashi. (3) Titre de la fenêtre de dépôt sur toute la largeur de l'en-tête (`FenetreFormulaire` prop `titreLarge` ; les autres fenêtres gardent 12 caractères).

## Review Triage Log

| # | Relecteur | Constat | Verdict | Suite |
|---|-----------|---------|---------|-------|
| 1 | edge-case | `?deposer=1&deposer=1` (tableau) laissait la fenêtre fermée, contrairement à vue et page | low | patch : première valeur lue ; test ajouté |
| 2 | edge-case + blind | Panneau Pass offerts sans limite ni pagination | medium | defer : déjà vrai avant C2-a (le bloc figurait sur toutes les cartes publiées, non paginées) |
| 3 | edge-case | L'e2e exigeait le panneau Pass offerts, masqué si ses options sont illisibles sur la base de la CI | medium | patch : assertion retirée de l'e2e (présence et absence couvertes en unitaire) |
| 4 | blind | Anglais : « Build » face à « Creation » déjà en place ; « Free passes » | low | patch : « Creation(s) », « Free Passes » |
| 5 | blind | La pagination ne réduit pas la lecture (toutes les photos et aperçus signés lus) | medium | defer : lecture inchangée depuis la story 8.2 ; la spec interdit toute nouvelle lecture |
| 6 | blind | Deux titres de niveau 1 avec la fenêtre ouverte | false | FenetreFormulaire rend inertes les frères de la fenêtre (h1 de la page compris) : hors de l'arbre d'accessibilité |
| 7 | blind | En `?deposer=1`, lecture faite mais erreur de lecture non affichée | low | rejet : même comportement que Codes promo, cas rare |
| 8 | blind | Focus au retour de la fenêtre et croix non testés en e2e | low | rejet : comportement commun de FenetreFormulaire, testé ailleurs |
| 9 | blind | Pas de lien vers « À valider » après un dépôt | low | rejet : hors de l'intention (comportement du dépôt inchangé) |
| 10 | blind | Cartes de chiffres non cliquables, « À traiter » sans total | low | rejet : hors de l'intention (modèle C des autres pages) |
| 11 | blind | Page au-delà de 100 000 ramenée à 1 et non à la dernière | low | rejet : mêmes règles que Codes promo, cas irréaliste |
| 12 | blind | Test de pagination incomplet | low | patch : page 1 (20 cartes, « Suivante » garde la vue) et absence de pagination à 20 |
| 13 | blind | Test « droit refusé » sans `lireOptionsPassOffert` ; options illisibles non testées | low | patch : deux assertions et un test ajoutés |
| 14 | blind | `rang ?? 0` pourrait afficher « n° 0 » | false | le filtre `eligibles` exige un rang |
| 15 | blind | E2e 390 px sans grille | low | patch : `?vue=publiees` ajouté à la boucle 390 px |
| 16 | blind | Capture « liste vide » dépendante des données | low | rejet : captures relues à l'œil avant validation |
| 17 | blind | Spec et deferred-work absents du diff | false | exclus volontairement (la spec ne va qu'au relecteur edge-case) |
| 18 | blind | Libellé SM-1 changé sans trace de décision | false | décision du 2026-12-01 inscrite dans le bloc figé de cette spec |
| 19 | verification-gap | Dépôt dans la fenêtre non testé (`enregistre()`, envoi en cours, source) | gap | patch : 3 tests (succès sans « Quitter ? », refus avec « Quitter ? », Échap ignoré pendant l'envoi) |
| 20 | verification-gap | Table ACTIONS non vérifiée pour Réalisations et Publiées | gap | patch : test des boutons par file |
| 21 | verification-gap | Éligibilité Pass offerts des retraits demandés non couverte | gap | patch : test avec une Réalisation validée en retrait |

## Verification

**Commands:**
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` -- expected: code de sortie 0.
