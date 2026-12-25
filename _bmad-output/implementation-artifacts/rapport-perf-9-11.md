# Rapport de performance, story 9.11

Build de production local, Lighthouse 12.8.2 mobile par défaut (4G lente simulée, processeur ×4). AVANT : 2026-12-03, 3 passages. APRÈS : 2026-12-05, 5 passages. Médianes. Script : `scripts/mesurer-perf.mjs`.

## Avant et après

| Page | Performance | LCP (s) | CLS | INP (ms) | JS (Ko) |
|---|---|---|---|---|---|
| Accueil | 82 → 83 | 4,16 → 3,51 | 0,091 → 0,091 (0 après le gain 6) | 80 → 48 | 226 → 196 |
| Catalogue | 80 → 88 | 3,80 → 3,26 | 0,159 → 0 | 72 → 48 | 229 → 196 |
| Fiche | 86 → 90 | 3,49 → 3,04 | 0 → 0 | 88 → 40 | 233 → 202 |
| Festival | 76 → 92 | 4,07 → 3,23 | 0,193 → 0 | 64 → 48 | 232 → 188 |
| Panier | 64 → 90 | 4,34 → 3,02 | 0,430 → 0 | 40 → 48 | 284 → 193 |
| Connexion | 88 → 93 | 3,43 → 2,99 | 0 → 0 | 40 → 32 | 222 → 191 |
| Admin | 79 → 80 | 4,66 → 4,47 | 0 → 0,078 | 40 → 48 | 286 → 256 |

Accueil : accessibilité 100, SEO 100.

## Gains appliqués

1. Seules les traductions lues dans le navigateur lui sont envoyées.
2. L'image principale du catalogue, du festival et de la fiche n'est plus différée.
3. Les squelettes ont la forme du contenu attendu.
4. `zod` ne part plus dans le navigateur avec l'accueil et la connexion.
5. La vidéo du héros se télécharge après la photo. Effet non mesuré : koma-dev n'a pas de vidéo de héros.
6. (2026-12-25) Accueil : place réservée à la photo et aux cartes du héros, photo demandée à sa largeur réelle.

## Correctifs de la relecture (2026-12-25)

- Panier vide : le pied de page sautait (CLS 0,273 dans 2 passages sur 5) depuis le gain 3 ; la page garde maintenant la hauteur du squelette.
- Vidéo du héros : montée aussi quand la photo échoue ; bouton « Lecture » présent même si la vidéo en pause n'a pas encore chargé sa première image.

## Gain 6 : comparaison le même jour

| Version | LCP, réseau réellement ralenti (9 passages) | LCP Lighthouse (7 passages) | CLS Lighthouse, pire passage |
|---|---|---|---|
| Sans le gain | 2,94 s | 3,60 s | 0,091 |
| Avec, et `fetchPriority="high"` | 2,86 s | 4,06 s | 0 |
| Avec, sans `fetchPriority` (retenu) | 2,90 s | 3,67 s | 0 |

Le LCP ne change pas (écarts dans le bruit) ; le décalage de « Catégories » disparaît ; la photo pèse 138 Ko au lieu de 163. Le TBT varie de 165 à 1 362 ms d'un passage à l'autre avec le même code : le score de performance de l'accueil n'est donc pas comparable d'un jour à l'autre sur ce PC (80 sans le gain et 84 avec, ce jour-là).

## Objectifs

- CLS < 0,1 et INP < 200 ms : **atteints** sur les sept pages.
- Performance ≥ 90 : atteint sur la fiche et le festival ; **non atteint** sur l'accueil et le catalogue (88).
- LCP < 2,5 s : **non atteint** sur les sept pages (2,99 s à 4,47 s).

## Ce qui reste

- Même la connexion, dont l'élément principal est un simple texte, est à 2,99 s : le poids du JavaScript commun (environ 190 Ko) fixe un plancher.
- Accueil : la photo du héros met environ 2,2 s à arriver. Elle pèse 138 Ko parce que l'image d'essai est très détaillée. La vraie photo changera la mesure : à refaire avec elle.
- Pistes non appliquées, au choix de Jonathan : photo du héros plus compressée ; héros préparé à l'avance au lieu d'être lu à chaque visite (prix et disponibilité resteraient lus en direct).
- Audit « meta-description » en échec sur le catalogue et le festival (SEO 92) : sans correction. Next envoie ces balises après le début de la page aux navigateurs, dans le `<head>` aux robots simples, et sa documentation indique que Googlebot les lit. Forcer le `<head>` pour tous retarderait chaque visite.
- Admin : décalage de 0,078 à la première entrée, quand le menu remplace le chargement. Sous le seuil.
- À refaire sur le vrai domaine (story 9.9).
