---
title: 'C2-d : panneaux Catalogue (tranches de prix) et Accueil (héros) harmonisés avec les réglages'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
baseline_commit: '891773e80021dfcb611a6cd923a3278be3a2d84e'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/spec-c2c-reglages.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problème :** sur `/admin/reglages`, les panneaux « Catalogue » et « Accueil » n'ont pas l'allure des réglages de C2-c (capture `docs/captures-admin/c2c/reglages-sombre-1366-entiere.png`) : champs fichier natifs « Choose File / No file chosen » (vidéo et photo de repli), « Cosplay vedette » écrit deux fois (titre et libellé), boutons rouges pour chaque action, boutons des tranches dans un autre style, liste déroulante native.

**Approche :** reprendre les composants déjà en place : le champ fichier français de C2-a (bouton « Choisir une photo » / « Choisir une vidéo » et nom du fichier choisi), le bouton discret des réglages (`Bouton variante="secondaire"`) pour toute action qui n'est pas l'action principale de son éditeur, et une liste déroulante au style des champs de la page.

**Décisions de Jonathan (2026-12-02) :**
- Branche depuis `main` à jour ; spec courte d'abord, revue BMad.
- Actions serveur inchangées, aucune migration, aucune nouvelle lecture en base.
- Captures dans `docs/captures-admin/c2d/`, validées par Jonathan avant le commit.
- C2-d ne commence qu'après la fusion de la PR #25 et le rebase de la branche sur `main`.

**Réponses de Jonathan (2026-12-02) :**
- Cosplay vedette : une ligne comme les réglages : libellé « Cosplay vedette » une seule fois, liste, bouton discret « Enregistrer » à côté (nom accessible « Enregistrer le Cosplay vedette »).
- « Vidéo du héros » et « Photo de repli » : même style de sous-titre que « Tranches de prix » (étiquette en majuscules espacées).
- « Enregistrer les tranches » : bouton rouge à la largeur de son texte, à gauche, comme les autres boutons rouges.
- Spec approuvée (2026-12-02). Ajout : refaire aussi la capture `galerie-deposer` (sombre et clair, 1366 et 390 px) avec un fichier choisi, pour vérifier que la Galerie n'a pas changé d'apparence avec le `ChampFichier` commun.

## Boundaries & Constraints

**Always :** garde des modifications de C2-c intact (fichier choisi = saisie non enregistrée) ; noms accessibles conservés ou rendus plus précis, jamais perdus ; cibles ≥ 44 px, aucun texte sous 16 px, aucun défilement horizontal à 390 px ; textes dans `messages/fr.json` et `en.json` (parité).

**Never :** changer `heros-actions`, les actions des tranches, les lectures de `page.tsx` ; changer l'apparence de la Galerie (C2-a) en extrayant son champ fichier ; ajouter un réglage.

</frozen-after-approval>

## Code Map

- `src/components/admin/DepotPhotoWhatsapp.tsx:208-260` -- `ChampFichier` local (C2-a) : libellé-bouton `bg-admin-filtre`, input `sr-only`, focus visible sur la pastille, nom du fichier relié par `aria-describedby`. À extraire tel quel dans `src/components/admin/ui/ChampFichier.tsx` avec les textes en props (bouton, « … choisie : {nom} », « Aucune … choisie »), `accept`, `aria-invalid` et erreur ; la Galerie l'importe sans autre changement que le style discret du bouton (retour du 2026-12-03).
- `src/components/admin/heros/VideoHerosAdmin.tsx:243-269` -- input fichier natif (`CLASSE_CHAMP`) ; « Vérifier maintenant », « Retirer la vidéo », « Annuler l'envoi » déjà secondaires ; action principale : « Envoyer / Remplacer la vidéo ».
- `src/components/admin/heros/RepliHeros.tsx:180-219` -- input fichier natif ; principale : « Envoyer / Remplacer la photo » ; « Corriger le texte alternatif », « Annuler l'envoi » secondaires.
- `src/components/admin/heros/VedetteHeros.tsx` -- `<h3>` et `<label>` « Cosplay vedette » ; `<select className={CLASSE_CHAMP}>` natif.
- `src/components/admin/EditeurTranchesPrix.tsx:14,132,176-206` -- constante `BOUTON` (contour, casse normale) pour Monter, Descendre, Retirer, Ajouter ; `<h3 className="t-label">` ; bouton rouge pleine largeur.
- `src/components/admin/FormulaireReglage.tsx:13,128` -- modèle : `CHAMP` et `Bouton variante="secondaire"`.
- `src/components/ui/classes.ts` -- `CLASSES_SECONDAIRE` ; `messages/*.json` `Admin.reglages.heros`, `Admin.galerie.depot`.
- Tests : `tests/unit/editeur-tranches.test.tsx`, `tests/unit/heros-garde.test.tsx`, tests de la galerie (`DepotPhotoWhatsapp`) ; captures : `scripts/captures-admin.mjs` (vue `reglages`).

## Tasks & Acceptance

**Execution :**
- [x] `src/components/admin/ui/ChampFichier.tsx` (nouveau) -- extraction de `ChampFichier` ; `DepotPhotoWhatsapp.tsx` l'importe -- un seul champ fichier français.
- [x] `VideoHerosAdmin.tsx`, `RepliHeros.tsx` -- `ChampFichier` (« Choisir une vidéo » / « Choisir une photo », nom choisi, erreur reliée) ; le choix d'un fichier reste signalé au garde ; sous-titres au style de « Tranches de prix ».
- [x] `VedetteHeros.tsx` -- ligne de réglage (libellé unique, liste, bouton discret « Enregistrer » à côté, nom accessible « Enregistrer le Cosplay vedette ») ; liste déroulante : classes de `CHAMP` des réglages, `appearance-none`, chevron lucide `ChevronDown` décoratif (`aria-hidden`).
- [x] `EditeurTranchesPrix.tsx` -- Monter, Descendre, Retirer, Ajouter au style `CLASSES_SECONDAIRE` (états `aria-disabled` gardés) ; bouton principal à la largeur de son texte, à gauche.
- [x] `messages/fr.json`, `messages/en.json` -- clés du champ fichier vidéo et photo ; clés devenues inutiles retirées.
- [x] Tests unitaires -- nom du fichier affiché après choix, « Aucune … choisie » au départ, garde toujours armé par un fichier choisi, nom accessible unique pour « Cosplay vedette », un seul bouton principal par éditeur ; Galerie inchangée.
- [x] `scripts/captures-admin.mjs` -- vue `reglages` (et une vue avec fichier vidéo et photo choisis, sans envoi) dans `docs/captures-admin/c2d/`, sombre et clair, 1366 et 390 px ; plus `galerie-deposer` avec un fichier choisi (sombre et clair, 1366 et 390 px), à comparer aux captures de C2-a.

**Acceptance Criteria :**
- Given la page Réglages, when elle s'affiche, then aucun « Choose File / No file chosen », « Cosplay vedette » visible une seule fois, chaque éditeur (Tranches, Vidéo, Photo) a un seul bouton rouge et le Cosplay vedette n'en a aucun.
- Given un fichier choisi pour la vidéo ou la photo, when le choix est fait, then son nom est affiché et annoncé, et quitter la page demande confirmation.
- Given la liste déroulante du Cosplay vedette, when elle s'affiche, then elle a le même contour, fond, coins et police que les champs des réglages, et reste utilisable au clavier.

## Implementation Notes

- `ChampFichier` commun : textes, `accept`, `name` et erreur en props ; l'erreur est rendue sous le champ, lue en premier (`aria-describedby`) et marque `aria-invalid`. Sans erreur, le DOM de la Galerie est identique à C2-a.
- Vidéo : les erreurs de fichier (`fichier_manquant`, `type_invalide`, `fichier_trop_lourd`) sont reliées au champ ; les autres restent sous le formulaire.
- Clés retirées : `heros.vedette.titre`, `heros.vedette.enregistrer` ; ajoutées : `heros.vedette.bouton`, `heros.video.fichier.{choisir,choisie,aucune}`, `heros.repli.fichier.{choisir,choisie,aucune}`. Texte visible du bouton du Cosplay vedette : `Admin.reglages.enregistrer`.
- Retour de Jonathan du 2026-12-03 (captures validées, point 1) : le bouton de `ChampFichier` (« Choisir une vidéo », « Choisir une photo », Galerie comprise) prend le style discret `CLASSES_SECONDAIRE` (contour, comme « Enregistrer » des réglages) au lieu de `bg-admin-filtre` ; le seul bouton rouge de chaque éditeur reste celui qui envoie ou enregistre. Captures `reglages-fichiers` et `galerie-deposer-fichier` refaites.
- Captures : `CAPTURES_SORTIE=docs/captures-admin/c2d CAPTURES_VUES=reglages,reglages-fichiers,galerie-deposer,galerie-deposer-fichier` ; nouvelles vues `reglages-fichiers` et `galerie-deposer-fichier` (fichiers TEST_ choisis, jamais envoyés). 390 px sans débordement ; 320 px : 37 px, déjà présent avant C2-c.

## Review Triage Log

| # | Source | Constat | Verdict | Suite |
|---|---|---|---|---|
| 1 | EC | Erreur de fichier vidéo plus annoncée (MessageEtat role=alert remplacé par un <p>) | medium : vérifié (`MessageEtat` pose role=alert) | patch (role=alert dans `ChampFichier`) |
| 2 | EC, BH | Erreur de fichier et aria-invalid restent après le choix d'un nouveau fichier (vidéo, photo) | medium : vérifié, plus visible depuis que l'erreur est reliée au champ | patch |
| 3 | VG | Erreurs vidéo hors fichier (envoi_echec…) non testées depuis le tri fichier / formulaire | medium : test manquant | patch |
| 4 | BH | Erreur du Cosplay vedette non reliée à la liste (aria-describedby, aria-invalid) | low : correction directe, ligne « comme les réglages » | patch |
| 5 | BH | `setErreurCode` reçoit un objet : nom trompeur | low : renommage | patch |
| 6 | BH | Sous-titre et libellé du champ au même style | false : choix de Jonathan (2a, style de « Tranches de prix ») ; visible sur les captures | rejeté |
| 7 | BH | Deux libellés sur le champ fichier (nom « Fichier vidéo Choisir une vidéo ») | low : motif de C2-a, nom complet et compréhensible | rejeté |
| 8 | BH | Aide avant le champ dans le héros, après dans la Galerie | low : la Galerie ne doit pas changer (spec) | rejeté |
| 9 | BH | `LISTE` recopie les classes de champ | low : identique aujourd'hui ; exporter `CHAMP` élargirait la surface | rejeté |
| 10 | BH | Test du bouton des tranches lié à l'enveloppe <div> | low : détail de test, la capture vérifie l'alignement | rejeté |
| 11 | BH | État aria-disabled des flèches seulement supposé | false : même mécanisme qu'avant C2-d (texte secondaire sous aria-disabled), test existant des flèches | rejeté |
| 12 | BH | « Galerie inchangée » sans preuve | false : tests de la Galerie inchangés et verts ; captures `galerie-deposer-fichier` dans `docs/captures-admin/c2d/` (exclues du diff de revue) | rejeté |
| 13 | BH | Capture `reglages-fichiers` fragile sans Bunny, libellés en dur | low : script de capture, échec visible | rejeté |
| 14 | BH | Liste du Cosplay vedette modifiable pendant l'enregistrement | low : comportement d'avant C2-d, rare | rejeté |
| 15 | BH | Débordement de 37 px à 320 px non suivi | false : déjà noté avant C2-c (spec C2-c), hors de cette story | rejeté |

## Verification

**Commands :**
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` -- sans erreur.
- `npm run test:e2e -- tests/e2e/admin.spec.ts` -- 0 échec.
- `node scripts/captures-admin.mjs` avec `CAPTURES_SORTIE=docs/captures-admin/c2d` -- serveur arrêté ensuite.
