---
title: 'C2-b : page Prestataires dans le style de la maquette'
type: 'feature'
created: '2026-12-01'
status: 'done'
baseline_commit: '3aafee6d3db7382c001070a0014401a32f3e8fc5'
route: 'dispatch'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** La page Prestataires (`/admin/prestataires`) empile trois grandes cartes. Chacune affiche son formulaire « Ajouter un couple pays-opérateur » ouvert en permanence (3 champs, soit environ 800 px par agrégateur), et les boutons Monter et Descendre en texte. Les raisons d'un bouton désactivé (« déjà au bord de la liste ») se répètent. La page fait environ 2 200 px de haut à 1366 px, et ne suit pas le modèle B de la maquette (tableau comme Commandes et Codes promo).

**Approach:** Habiller la page avec le modèle B (INVENTAIRE §2, `/admin/prestataires` → B), en reprenant les composants communs de l'admin et le modèle de `CodesPromoSelonDroit`. Rien n'est retiré de ce que la page fait aujourd'hui : activer ou désactiver, ordre de priorité, couverture pays-opérateur (liste, confirmer, retirer, ajouter), règle de la carte verrouillée.

**Décisions de Jonathan (2026-12-01) :**
- Une nouvelle branche depuis `main` à jour ; spec d'abord, choix et questions présentés avant de coder.
- Aucune migration ni nouvelle lecture en base ; actions inchangées ; aucune donnée personnelle ajoutée à l'affichage.
- Listes vides avec un message clair ; fenêtres avec un titre sur toute la largeur et des champs en français.
- Revue de code BMad, captures sombre et clair à 1366 et 390 px dans `docs/captures-admin/c2b/`, validées par Jonathan avant le commit.

**Réponses de Jonathan (2026-12-01) :** couverture dans une fenêtre ; aucune carte de chiffres ; ordre réglé par des flèches ↑ ↓.

**Ajouts de Jonathan à la validation (2026-12-01) :**
- Vérification : les e2e se lancent avec `npm run test:e2e` (d'abord ciblé sur prestataires, puis la suite complète), pas avec `npx playwright test`.
- « Désactiver » demande une confirmation avant d'appeler l'action : « Désactiver PawaPay ? Les clients ne pourront plus payer par ce moyen. » Seule l'interface change, pas l'action serveur. « Activer » ne demande pas de confirmation. Testé.
- Les flèches ↑ ↓ et le bouton « Couverture » ont une zone cliquable d'au moins 44 × 44 px, surtout à 390 px.
- Captures : en plus, la fenêtre de confirmation « Désactiver … ? » ouverte.

**Choix validés :**
- **Tableau (≥ 1024 px) et cartes (mobile)**, comme Codes promo. Colonnes : PRIORITÉ (rang de l'agrégateur, « — » pour Polar), PRESTATAIRE, MOYENS, COUVERTURE (« 2 confirmés · 1 à vérifier », « Aucun couple » ou « — » pour Polar), ÉTAT (pastille Actif / Désactivé), ACTIONS.
- **Actions sur la ligne :**
  - « Activer » ou « Désactiver » (même bouton qu'aujourd'hui) ;
  - deux flèches ↑ et ↓ pour l'ordre (nom accessible « Monter PawaPay » / « Descendre PawaPay ») ; au bord de la liste, la flèche est désactivée et sa raison reste annoncée ;
  - « Couverture » sur chaque agrégateur.
- **Raison d'une activation impossible** (« 4 points de la documentation restent à trancher ») : une seconde ligne sous le prestataire, sur toute la largeur (comme les conditions des codes promo), reliée au bouton désactivé.
- **Couverture dans une fenêtre** : `?couverture=pawapay` ouvre « Couverture de PawaPay » (titre sur toute la largeur), qui contient la liste des couples (Confirmer, Retirer) et le formulaire « Ajouter un couple pays-opérateur » existant ; Échap et × ramènent à la liste. Une valeur inconnue ou Polar n'ouvre aucune fenêtre.
- **Règle de la carte** : panneau à part sous le tableau, avec une icône de cadenas ; texte inchangé.
- Aucune carte de chiffres (décision de Jonathan). Pas de recherche, de pastilles ni de pagination : la liste compte 3 prestataires, fixés par les migrations. Pas de bouton « + NOUVEAU » : aucune action ne crée de prestataire.
- **Listes vides :** aucun prestataire → « Aucun prestataire de paiement n'est enregistré. » ; aucun couple → message existant « Aucun couple pays-opérateur saisi… », dans la fenêtre et dans la colonne.

## Boundaries & Constraints

**Always:**
- Droit `prestataires.gerer` vérifié sur la page, puis par chaque action (inchangé).
- Les actions `changerEtatPrestataireAction`, `deplacerPrestataireAction`, `ajouterCoupleAction`, `confirmerCoupleAction` et `retirerCoupleAction` ne changent pas. L'état affiché est celui de la base, relu après chaque réponse réelle du serveur (règle 13) ; les messages d'erreur restent les mêmes.
- Le bouton « Activer » reste désactivé, avec sa raison, tant que l'adaptateur n'est pas branché ou que des points de la documentation restent ouverts.
- Les composants de `src/components/admin/ui/` sont réutilisés. Nombres en `translate="no"`. Textes en français seulement, clés de `en.json` en parité.
- Flèches ↑ ↓ et bouton « Couverture » : zone cliquable d'au moins 44 × 44 px (`min-h-touch`, `min-w-touch`), à 390 px comme à 1366 px.
- Taille de texte d'au moins 16 px ; à 375 et 390 px, aucun défilement horizontal ; clavier et focus visibles.

**Never:**
- Aucune migration, aucune nouvelle lecture en base, aucune nouvelle action, aucun changement de la règle de la carte (règle 10).
- Aucune donnée personnelle ni secret ajouté à l'affichage (pas de clé, pas de numéro de marchand).
- Ne pas toucher à la page Réglages (C2-c).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Liste | Admin sur /fr/admin/prestataires | tableau à 1366 px et cartes à 390 px : PawaPay, MaishaPay, Polar, avec priorité, moyens, couverture, état | lecture impossible : message d'erreur existant, ni tableau ni faux zéro |
| Activer / désactiver | clic sur le bouton | même action ; état relu en base | erreurs existantes ; adaptateur absent ou points ouverts : bouton désactivé avec sa raison |
| Désactiver | clic sur « Désactiver PawaPay » | confirmation « Désactiver PawaPay ? Les clients ne pourront plus payer par ce moyen. » ; Oui → même action ; Annuler → rien n'est appelé | « Activer » : aucune confirmation |
| Ordre | flèche ↑ ou ↓ | même action ; rangs relus | au bord : flèche désactivée, raison annoncée |
| Couverture | « Couverture » sur PawaPay | fenêtre `?couverture=pawapay` : couples, Confirmer, Retirer, Ajouter | valeur inconnue ou Polar : pas de fenêtre ; erreurs sous les champs, comme aujourd'hui |
| Fenêtre modifiée | saisie dans « Ajouter », puis Échap | « Quitter sans enregistrer ? » | ajout réussi : la fenêtre se ferme sans question |
| Couverture vide | agrégateur sans couple | « Aucun couple » dans la colonne, message existant dans la fenêtre | N/A |
| Aucun prestataire | liste vide | « Aucun prestataire de paiement n'est enregistré. » | N/A |
| Droit | Assistant | 404, comme aujourd'hui | N/A |

</frozen-after-approval>

## Code Map

- `src/app/[locale]/admin/prestataires/page.tsx` -- page : droit, lecture de `lirePrestataires` et `lireCouvertureAdmin`, rend `ListePrestataires` dans un `Panneau`. Le contenu passera dans `src/components/admin/PrestatairesSelonDroit.tsx` (testable, comme `GalerieSelonDroit`), avec `?couverture=` lu sous Suspense.
- `src/components/admin/ListePrestataires.tsx` -- client : actions activer et déplacer, erreurs, règle de la carte. Devient un tableau avec des cartes ; les appels aux actions ne changent pas.
- `src/components/admin/CouvertureAgregateur.tsx` -- client : couples (confirmer, retirer) et formulaire d'ajout. Passe dans la fenêtre ; le panneau en double disparaît (`useDansFenetre`) ; `useEnregistrementFenetre` est ajouté.
- `src/components/admin/ListeCodesPromo.tsx`, `CodesPromoSelonDroit.tsx` -- modèles (tableau B, `EnTeteTableau`, `CLASSES_TABLEAU_ADMIN`, cartes sous `lg`, fenêtre sur la même route).
- `src/components/admin/ui/` -- `Panneau`, `FenetreFormulaire` (`titreLarge`), `Pastille`, `EnTeteTableau`.
- `messages/fr.json` et `en.json` : `Admin.prestataires`.
- Tests : `tests/unit/paiement-ui.test.tsx`, `tests/unit/paiement-couverture-ui.test.tsx`, plus un nouveau `tests/unit/prestataires-page.test.tsx` ; e2e `tests/e2e/admin.spec.ts` ; captures `scripts/captures-admin.mjs` (vue `prestataires`, plus `prestataires-couverture`).

## Tasks & Acceptance

**Execution:**
- [x] `PrestatairesSelonDroit.tsx` et `page.tsx` -- en-tête, panneau du tableau, panneau de la règle de la carte, fenêtre `?couverture=`.
- [x] `ListePrestataires.tsx` -- tableau et cartes, flèches d'ordre, raison sur une seconde ligne, lien « Couverture » ; actions inchangées.
- [x] `CouvertureAgregateur.tsx` -- dans la fenêtre : pas de titre en double ; saisie protégée, puis libérée après un ajout réussi.
- [x] `messages/fr.json`, `messages/en.json` -- colonnes, résumé de couverture, liste vide, libellés des flèches et du lien.
- [x] Tests unitaires -- confirmation de « Désactiver » (Oui appelle l'action, Annuler ne l'appelle pas ; « Activer » sans confirmation) ; zone de 44 × 44 px des flèches et de « Couverture » ; droit ; tableau et cartes ; activation impossible avec sa raison ; flèches au bord ; résumé de couverture ; fenêtre (ouverture, valeur inconnue, Polar, Échap) ; listes vides ; erreur de lecture ; actions appelées comme avant.
- [x] e2e -- page à 390 px sans débordement ; flèches et « Couverture » d'au moins 44 × 44 px (boîte mesurée) ; ouverture et fermeture de la fenêtre Couverture.
- [x] Captures -- `prestataires`, `prestataires-couverture` et `prestataires-desactiver` (confirmation ouverte), sombre et clair, 1366 et 390 px, dans `docs/captures-admin/c2b/` ; serveur arrêté à la fin.

**Acceptance Criteria:**
- Given l'Admin, when il ouvre Prestataires, then il voit un tableau (des cartes à 390 px) dans le style de Codes promo, et chaque action marche comme avant.
- Given un agrégateur, when l'Admin clique « Couverture », then la fenêtre affiche ses couples et le formulaire d'ajout ; Échap et × ramènent à la liste.
- Given un prestataire dont l'adaptateur n'est pas activable, when l'Admin lit sa ligne, then le bouton « Activer » est désactivé et sa raison est visible et annoncée.

## Implementation Notes

- Le contenu de la page est dans `src/components/admin/PrestatairesSelonDroit.tsx` (testable, comme `GalerieSelonDroit`) ; `page.tsx` lit `searchParams` sous Suspense (`instant = false`). `agregateurDemande` : seul un agrégateur connu ouvre la fenêtre (valeur répétée : la première).
- `ListePrestataires` : tableau (`th scope="row"` pour le nom) et cartes ; seconde ligne pour la raison d'une activation impossible, reliée au bouton par `aria-describedby` (ids distincts pour le tableau et les cartes). Flèches `size-touch`, lien « Couverture » `min-h-touch min-w-touch`. Garde anti double envoi partagée (`enVol`). Confirmation « Désactiver … ? » par `Dialogue` ; la fenêtre se ferme après la réponse, succès ou erreur (l'erreur s'affiche alors en alerte).
- `CouvertureAgregateur` : dans la fenêtre, pas de titre en double (le sous-titre d'ajout passe au niveau 2), `useEnregistrementFenetre` (Échap bloqué pendant un enregistrement, saisie libérée après un ajout réussi). Actions et erreurs inchangées.
- Clés `Admin.prestataires.rang` et `moyens` retirées (plus lues) ; nouvelles clés en parité FR/EN.
- Captures : vues `prestataires`, `prestataires-couverture` et `prestataires-desactiver`. Une action de capture qui renvoie `false` saute la vue, signalée « Non capturée » dans `index.html` (aucun prestataire actif sur la base de développement : la confirmation ne peut pas y être ouverte sans simuler un état, règle 13).

## Spec Change Log

- 2026-12-02, validation des captures par Jonathan, quatre ajouts avant le commit :
  1. accord de la raison « points de la documentation » : « 1 point … reste », « N points … restent » (message ICU, test d'accord singulier et pluriel) ;
  2. aide « Par exemple CD pour la RDC. » sous le champ Pays, reliée au champ par aria-describedby (lue après l'erreur s'il y en a une ; l'aide de la Source est désormais reliée de la même façon, même sans erreur) ;
  3. inventaire des tests e2e ignorés (rendu à Jonathan, aucun code changé) ;
  4. note dans deferred-work.md : champ Opérateur à remplacer par la liste des codes de l'agrégateur.

## Review Triage Log

| # | Source | Constat | Verdict | Route | Preuve |
|---|--------|---------|---------|-------|--------|
| 1 | blind, edge | Clés `rang` et `moyens` orphelines | low | patch | Plus lues dans `src/` (grep) ; retirées de fr et en. |
| 2 | blind | Pluriel ICU différent entre fr et en (`resumeCouverture.detail`) | false | rejet | « confirmed » / « to check » ne s'accordent pas en anglais ; « à vérifier » non plus en français. |
| 3 | blind | `translate="no"` autour d'une phrase traduite | low | patch | Bloquait la traduction du navigateur sur une phrase entière ; enveloppe retirée. |
| 4 | blind | Deux `h1` quand la fenêtre est ouverte | false | rejet | `FenetreFormulaire` rend inertes les frères jusqu'à la coque (`rendreLeCadreInerte`) : le `h1` de la page est inerte. |
| 5 | blind | Pas d'en-tête de ligne dans le tableau | low | patch | Nom du prestataire en `th scope="row"`. |
| 6 | blind | `role="status"` en double (tableau et cartes) | false | rejet | L'une des deux vues est en `display: none` (`hidden lg:block` / `lg:hidden`), donc hors de l'arbre d'accessibilité ; rôle déjà présent avant C2-b. |
| 7 | blind | Aucun message de succès ; retour du focus après la confirmation | false | rejet | Comme avant C2-b, le succès est annoncé par la pastille d'état (`role="status"`) relue en base ; le bouton reste le même nœud (`Bouton` à la même place pour Activer et Désactiver). |
| 8 | blind, gap | Garde anti double envoi non testée | medium | patch | Test ajouté : un seul appel pendant une action en cours (flèches, autre ligne, Activer). |
| 9 | blind, gap | Échap pendant un ajout de couple non testé | medium | patch | Test ajouté : promesse en attente, Échap ne ferme pas, puis ajout terminé. |
| 10 | blind, edge | e2e à 390 px : la fenêtre n'est pas attendue | low | patch | Attente de `[data-fenetre-formulaire]` visible avant la mesure. |
| 11 | blind | Capture « Désactiver » trompeuse sans prestataire actif | low | patch | Action qui renvoie `false` : vue sautée et marquée « Non capturée » dans `index.html`. |
| 12 | blind | `page.tsx` (`searchParams` sous Suspense) non testé à l'unité | low | rejet | Même schéma que Galerie et Codes promo ; couvert par l'e2e (`?couverture=` ouvre la fenêtre). |
| 13 | blind | Priorité = position et non `ordre` | false | rejet | `lirePrestataires` trie par `ordre` (nulls en dernier) ; même calcul qu'avant C2-b. |
| 14 | gap | Échec de la désactivation non testé | medium | patch | Test ajouté : la confirmation se ferme, l'alerte s'affiche, la liste est relue. |
| 15 | edge | Prestataire sans aucun moyen : cellule vide | low | rejet | Cas impossible en pratique (3 prestataires fixés par les migrations) ; déjà vrai avant C2-b. |
| 16 | edge | `ordre` non nul sur un prestataire carte (rang -1) | low | rejet | Même logique qu'avant C2-b ; aucun prestataire ainsi en base. |
| 17 | edge | Focus perdu si un prestataire actif sans adaptateur est désactivé | low | rejet | Un prestataire ne peut être activé que si son adaptateur est branché ; cas improbable, correction non triviale. |
| 18 | edge | Retour anticipé de `lancer` sans `apres` | false | rejet | Un seul `Dialogue` ouvert à la fois et « Oui, désactiver » est bloqué (`enCours`) pendant l'envoi : aucun second appel n'atteint `lancer`. |
| 19 | edge | Capture « Couverture de PawaPay » muette si PawaPay est absent | low | rejet | PawaPay existe sur la base de développement (migrations) ; la capture le montre. |
| 20 | edge | Colonne « Aucun couple » au lieu du message existant | false | rejet | Le tableau des cas (bloc figé) prévoit « Aucun couple » dans la colonne et le message existant dans la fenêtre : c'est ce qui est fait. |

## Verification

**Commands:**
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` -- expected: 0.
- `npm run test:e2e -- tests/e2e/admin.spec.ts -g "prestataires"` (ciblé), puis `npm run test:e2e` (suite complète) -- expected: vert.
