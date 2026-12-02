---
title: 'C2-c : page Réglages dans le style de la maquette'
type: 'feature'
created: '2026-12-02'
status: 'done'
baseline_commit: 'fa6a0f4132542e1a137a25b7b78c3867641349df'
route: 'dispatch'
review_loop_iteration: 1
context:
  - '{project-root}/docs/design/admin/INVENTAIRE.md'
  - '{project-root}/_bmad-output/planning-artifacts/ux-designs/ux-KOMA SHOP-2026-10-16/mockups/key-admin-reglages.html'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problème :** la page `/admin/reglages` empile 11 panneaux d'un seul réglage, plus « Délais de remise », les tranches de prix et le héros. Chaque panneau répète la même information : titre de carte et libellé du champ identiques (« Nom du site » deux fois), « Valeur actuelle : … » au-dessus d'un champ qui montre déjà cette valeur, un bouton « Enregistrer » par carte. Elle ne suit pas le modèle « panneaux + D » de la maquette (réglages regroupés par thème, champs avec leur unité).

**Approche :** regrouper les réglages par thème dans des panneaux de l'admin (comme `key-admin-reglages.html` : « Livraison et retrait », « Paiement et pass », « Accueil »), chaque réglage devenant une ligne de formulaire (libellé une fois, champ avec son unité, aide, erreur, enregistrement). Rien n'est retiré : les 11 réglages, l'information sur les délais de remise, les tranches de prix et le héros restent, avec leurs actions.

**Décisions de Jonathan (2026-12-02) :**
- Même méthode que C2-a et C2-b : branche depuis `main` à jour, spec d'abord avec choix et questions, revue BMad.
- Aucune migration ni nouvelle lecture en base ; actions serveur inchangées ; aucun réglage retiré ; aucune valeur par défaut inventée (« Valeur à fixer » reste visible quand un réglage est vide).
- Captures sombre et clair à 1366 et 390 px dans `docs/captures-admin/c2c/`, validées par Jonathan avant le commit.

**Réponses de Jonathan (2026-12-02) :**
- Enregistrement : un bouton « Enregistrer » par réglage, plus discret, à côté du champ ; chaque réglage garde son propre succès ou sa propre erreur (action inchangée).
- Six groupes : « Site » (nom du site, numéro WhatsApp, déconnexion après inactivité) ; « Livraison et retrait » (forfaits Goma et Bukavu, délais de remise en information, lieu du retrait, plafond de fabrication) ; « Paiement et pass » (délai de paiement, frais d'annulation des pass, délai des stands) ; « Relances » (rythme des relances) ; « Catalogue » (tranches de prix) ; « Accueil » (héros).
- Disposition : deux colonnes de panneaux à partir de 1280 px ; tranches de prix et héros sur toute la largeur.

**Ajouts de Jonathan (2026-12-02, avant le code) :**
1. Chaque ligne modifiée et non enregistrée porte une marque « Non enregistré » ; quitter la page avec des changements non enregistrés demande confirmation ; après un enregistrement réussi, la marque disparaît.
2. Chaque bouton « Enregistrer » a un nom accessible unique (« Enregistrer le nom du site », etc.) ; le texte visible reste « Enregistrer ».
3. Forfaits : « 5,50 » et « 5.50 » donnent tous deux 550 centimes ; un test le vérifie.
4. Captures en plus : un réglage en erreur, un réglage « Non enregistré », un « Valeur à fixer ».

**Réponses de Jonathan (2026-12-02, suite) :**
- La confirmation avant de quitter couvre aussi les tranches de prix et le héros quand leurs éditeurs gardent une saisie non enregistrée : une seule règle pour toute la page, avec tests.
- « Valeur à fixer » : aucun réglage n'est vidé sur koma-dev pour la capture ; si aucun n'est déjà vide, la vue est marquée « Non capturée » dans l'index (comme la confirmation « Désactiver » de C2-b) ; le test unitaire suffit.

- Revue (2026-12-02) : « Se déconnecter » demande aussi confirmation quand une saisie n'est pas enregistrée ; Précédent / Suivant du navigateur restent sans confirmation (limite acceptée, notée dans deferred-work).
</frozen-after-approval>

## Code Map

- `src/app/[locale]/admin/reglages/page.tsx` -- page : droit `reglages.modifier`, trois lectures (`lireReglagesAdmin`, `lireTranchesPrixAdmin`, `lireHerosAdmin`) à garder telles quelles ; grille de 11 `FormulaireReglage` + panneau « Délais de remise ».
- `src/components/admin/FormulaireReglage.tsx` -- un réglage = un `<section>` + `<form action={enregistrerReglage}>` (`useActionState`) ; `CONFIG` par clé (texte, forme du champ, code d'erreur) ; « Valeur actuelle » / « Valeur à fixer » ; forfaits affichés en USD, gardés en centimes. À transformer en ligne de formulaire sans `<section>` ni `<h2>` propres ; garder champ contrôlé, focus sur erreur, saisie conservée.
- `src/components/admin/EditeurTranchesPrix.tsx`, `src/components/admin/heros/ReglageHeros.tsx` -- éditeurs à garder ; seul leur cadre change (titre du groupe).
- `src/modules/admin/actions.ts` (`enregistrerReglage`), `src/modules/admin/types.ts` (`CleReglage`) -- ne pas modifier.
- `messages/fr.json` / `en.json` `Admin.reglages` -- clés `titre` par réglage en double du `libelle` ; `valeurActuelle` ; ajouter titres de groupes et unités (parité FR/EN).
- Modèles à reprendre : composants de `src/components/admin/ui/` et panneaux de C2-a / C2-b (`GalerieSelonDroit`, `PrestatairesSelonDroit`).
- Tests : `tests/unit/formulaire-reglage.test.tsx`, `editeur-tranches.test.tsx`, `coque-admin.test.tsx`, `inactivite.test.ts`, `tests/e2e/admin.spec.ts` (redirections de `/fr/admin/reglages`) ; captures : `scripts/captures-admin.mjs` (vue `reglages`).

## Tasks & Acceptance

**Execution :**
- [x] `src/components/admin/FormulaireReglage.tsx` -- ligne de formulaire : libellé une seule fois, unité accolée au champ (USD, pièces, minutes, %, heures, jours), aide reliée, pastille « Valeur à fixer » si vide, erreur et succès de la ligne -- retirer les répétitions.
- [x] `src/components/admin/FormulaireReglage.tsx` -- marque « Non enregistré » (pastille de `ui/Pastille`) quand la saisie diffère de la dernière valeur enregistrée (valeur lue au chargement, puis valeur renvoyée par un succès, ramenée à la forme du champ) ; elle reste après une erreur, disparaît après un succès ou si la saisie revient à la valeur enregistrée. La ligne signale son état « modifié » au garde de la page (ajout 1).
- [x] `src/components/admin/GardeModifications.tsx` (nouveau, client) -- contexte qui compte les lignes modifiées ; tant qu'il y en a au moins une : `beforeunload` (rechargement, fermeture d'onglet) et, en phase de capture sur `document`, un clic sur un lien interne de même origine (`a[href]`, hors nouvel onglet ou touche de modification) demande `window.confirm` avec un texte traduit ; refus = clic annulé (`preventDefault` + `stopPropagation`) ; de même, l'envoi d'un formulaire marqué `data-quitte-la-page` (le formulaire de `BoutonDeconnexion`) demande confirmation et un refus l'annule. Précédent/Suivant du navigateur : hors garde (décision de Jonathan). Modèle `beforeunload` : `SousTitresKit.tsx`. Portée : toute la page, une seule règle : les 11 lignes de réglage, `EditeurTranchesPrix` et `ReglageHeros` signalent chacun leur état « modifié » (saisie différente de la dernière valeur enregistrée, remis à zéro après un enregistrement réussi) (ajout 1).
- [x] `src/components/admin/FormulaireReglage.tsx` -- bouton : texte visible « Enregistrer » (aussi pendant l'envoi, état occupé porté par `Bouton enCours`), `aria-label` propre au réglage commençant par le texte visible, depuis une clé `<reglage>.bouton` (« Enregistrer le nom du site », « Enregistrer le forfait de Goma »…) (ajout 2).
- [x] `src/components/admin/ReglagesSelonDroit.tsx` (nouveau) -- six panneaux de groupes (décision ci-dessus), contenu testable comme `PrestatairesSelonDroit`, enveloppé dans `GardeModifications` ; `page.tsx` ne garde que droit, lectures et coque.
- [x] `messages/fr.json`, `messages/en.json` -- groupes, unités, `nonEnregistre`, `quitterSansEnregistrer`, `<reglage>.bouton` ; clés devenues inutiles retirées.
- [x] `tests/unit/formulaire-reglage.test.tsx`, `tests/unit/reglages-page.test.tsx` (nouveau), `tests/unit/garde-modifications.test.tsx` (nouveau) -- tous les réglages présents, un seul nom accessible par champ, 11 noms de bouton distincts et texte visible « Enregistrer », « Valeur à fixer », erreur et succès ; « Non enregistré » absent au chargement, présent après saisie, toujours là après erreur, absent après succès et après retour à la valeur ; garde : `confirm` appelé si une ligne, les tranches ou le héros sont modifiés (tests dans `editeur-tranches.test.tsx` et un test du héros), refus = navigation annulée, aucun appel sans modification, `beforeunload` posé puis retiré.
- [x] `tests/unit/admin-service.test.ts` -- forfait : « 5,50 » et « 5.50 » enregistrés tous deux comme « 550 » centimes par le service (ajout 3 ; `analyserForfaitUsd` les accepte déjà, aucune action modifiée).
- [x] `scripts/captures-admin.mjs` -- vues de C2-c dans `docs/captures-admin/c2c/` (sombre et clair, 1366 et 390 px) plus trois états : un réglage en erreur (valeur invalide envoyée, ex. forfait « abc »), un réglage « Non enregistré » (saisie sans envoi), un « Valeur à fixer » (un réglage déjà vide sur koma-dev ; s'il n'y en a aucun, la vue est marquée « Non capturée » dans l'index, comme `prestataires-desactiver` de C2-b, sans modifier la base). Aucune valeur enregistrée n'est changée par les captures (ajout 4).

**Acceptance Criteria :**
- Given un Admin, when il ouvre Réglages, then les 11 réglages, les délais de remise, les tranches et le héros sont présents, chacun avec un seul libellé visible et un nom accessible unique.
- Given un réglage vide, when la page s'affiche, then « Valeur à fixer » est visible et le champ est vide.
- Given une valeur invalide, when il enregistre, then l'erreur s'affiche sous ce champ, le focus y revient, la saisie est gardée, les autres réglages ne changent pas.
- Given 390 px, when la page s'affiche, then aucun défilement horizontal, cibles d'au moins 44 px, aucun texte sous 16 px.
- Given une ligne dont la saisie diffère de la valeur enregistrée, when la page s'affiche, then « Non enregistré » est visible sur cette ligne seulement ; when l'enregistrement réussit, then la marque disparaît ; when il échoue, then elle reste.
- Given au moins une ligne « Non enregistré », ou une saisie non enregistrée dans les tranches de prix ou le héros, when l'Admin suit un lien interne ou recharge la page, then une confirmation est demandée et un refus le laisse sur la page avec sa saisie ; given aucune ligne modifiée, then aucune confirmation.
- Given la page Réglages, when on liste les boutons d'enregistrement des réglages, then chacun a un nom accessible distinct qui commence par « Enregistrer » et le texte visible est « Enregistrer ».
- Given un forfait saisi « 5,50 » ou « 5.50 », when il est enregistré, then la base reçoit 550 centimes.

## Implementation Notes

- Contenu dans `ReglagesSelonDroit` (reçoit les valeurs lues par la page) ; `page.tsx` garde droit, trois lectures et coque, comme demandé.
- Libellés sans l'unité entre parenthèses (l'unité est accolée au champ et reliée par aria-describedby) ; clés `titre` par réglage, `valeurActuelle`, `enCours` et `heros.titre` retirées (le titre du panneau « Accueil » remplace celui du héros ; « Tranches de prix » reste en h3 dans « Catalogue »).
- Le message de succès d'une ligne disparaît dès que la saisie change de nouveau.
- Héros : vedette changée, texte alternatif changé, fichier vidéo ou photo choisi et pas encore envoyé = saisie non enregistrée.
- Captures : `CAPTURES_SORTIE=docs/captures-admin/c2c CAPTURES_VUES=reglages,reglages-erreur,reglages-non-enregistre,reglages-valeur-a-fixer`. Débordement de 37 px à 320 px : déjà présent avant C2-c (rapports c1, c2, c2b identiques) ; 390 px sans débordement.

## Spec Change Log

- 2026-12-02, revue 1 : constat « Se déconnecter » et Précédent/Suivant quittent la page sans confirmation (garde limité aux liens et au rechargement). Amendé : tâche `GardeModifications` étendue à l'envoi d'un formulaire marqué `data-quitte-la-page` (`BoutonDeconnexion`) ; Précédent/Suivant exclus par décision de Jonathan. État évité : déconnexion silencieuse avec saisie perdue. KEEP : tout le reste du code de l'itération 1 (lignes, panneaux, pastilles, garde par liens et `beforeunload`, tests, captures) ; corrections ciblées seulement, pas de re-dérivation.

## Review Triage Log

| # | Source | Constat | Verdict | Route |
|---|---|---|---|---|
| 1 | VG | Valeur de 7 lignes sur 11 jamais vérifiée dans `reglages-page.test.tsx` (échange de props indétecté) | medium : test manquant réel | patch |
| 2 | VG | Envoi réussi de photo/vidéo du héros : levée du garde non testée | medium | patch |
| 3 | VG | Disparition du succès après nouvelle saisie non testée | low : correction directe (un cas de test) | patch |
| 4 | VG | `ReglageHeros` jamais rendu en vrai dans les tests | low : couvert par les captures, test lourd | rejeté |
| 5 | BH, EC | « Se déconnecter » (formulaire) et Précédent/Suivant quittent sans confirmation | medium : vérifié (`BoutonDeconnexion` = form action serveur, popstate sans beforeunload) | bad_spec → décision de Jonathan : déconnexion gardée, Précédent/Suivant différés |
| 6 | BH | Lien vers la page en cours (menu « Réglages ») demande confirmation sans perte de saisie | low : correction directe | patch |
| 7 | BH, EC | Saisie tapée pendant l'envoi écrasée par la réponse et « Non enregistré » retiré | medium : `setSaisie(etat.valeur)` sans comparaison à la valeur envoyée | patch |
| 8 | BH | Pastilles « Non enregistré » / « Valeur à fixer » absentes de `aria-describedby` | medium : un lecteur d'écran ne sait pas quelle ligne est non enregistrée | patch |
| 9 | BH | Ordre de lecture : erreur lue après l'aide | low : correction directe | patch |
| 10 | BH | « Valeur à fixer » trompeuse pour un réglage facultatif | false : décision de Jonathan (« Valeur à fixer » visible quand vide) | rejeté |
| 11 | BH | Nom accessible « Enregistrer la déconnexion après inactivité » ambigu ; majuscules EN irrégulières | low : correction de texte | patch |
| 12 | BH | `ReglagesSelonDroit` ne vérifie plus le droit (nom trompeur) | low : nom fixé par la spec, pas de défaut fonctionnel | rejeté |
| 13 | BH | Aucun test : succès d'une ligne lève le garde de la page | medium | patch |
| 14 | BH | Espion `window.confirm` peut fuiter dans `editeur-tranches.test.tsx` | low : correction directe (`afterEach`) | patch |
| 15 | BH | Captures absentes du diff | false : exclues volontairement du diff, présentes dans `docs/captures-admin/c2c/` | rejeté |
| 16 | BH | Capture `reglages-erreur` accepte n'importe quelle alerte | low : correction directe (texte attendu) | patch |
| 17 | EC | Lien accepté puis navigation complète : second avertissement `beforeunload` | low : double confirmation réelle, correction directe | patch |
| 18 | EC | Succès réaffiché après retour à la valeur enregistrée | false : le message dit vrai (valeur = valeur enregistrée) | rejeté |
| 19 | EC | Retrait FR enregistré mais copie EN en échec : ligne reste « Non enregistré » | low, rare ; correction exigerait de changer l'action (interdit) | rejeté |
| 20 | EC | Dialogue `beforeunload` pendant les captures | false : captures produites sans incident | rejeté |

## Verification

**Commands :**
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` -- sans erreur.
- `npm run test:e2e -- tests/e2e/admin.spec.ts` puis `npm run test:e2e` -- 0 échec.
- `node scripts/captures-admin.mjs` -- captures dans `docs/captures-admin/c2c/` (dont erreur, « Non enregistré », « Valeur à fixer »), serveur arrêté ensuite ; validées par Jonathan avant tout commit.
