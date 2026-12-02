---
title: 'Test unitaire blog-admin-liste stable (focus vérifié après les effets React)'
type: 'bugfix'
created: '2026-12-02'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `tests/unit/blog-admin-liste.test.tsx` échoue de temps en temps en CI (main, fa6a0f4) : « annonce : effacée… », ligne 177, le focus est sur `<body style="overflow: hidden">` au lieu du compteur. Après la fermeture du dialogue d'archivage, le test lit le focus dès que le texte de l'annonce est dans le DOM ; or les effets React (nettoyage du `Dialogue`, qui rend le défilement et le focus, puis l'effet de `ListeArticles` qui met le focus sur le compteur) sont lancés plus tard par le Scheduler. Quand le rendu dépasse la tranche de 5 ms du Scheduler (CI lente), ces effets passent après le `setTimeout(0)` par lequel `waitFor` rend la main : le test lit un état intermédiaire.

**Approach:** Ne rien changer au composant (le comportement final est le bon). Dans le test, après l'annonce, attendre que les effets aient tourné (défilement de la page rendu par le nettoyage du dialogue), puis vérifier le focus sur le compteur exactement comme avant ; même correction pour le test « archiver » qui a la même forme. Ni désactivation, ni assertion retirée ou affaiblie. Preuve : 30 exécutions de suite sans échec, plus une reproduction forcée (Scheduler qui cède à chaque tâche) qui échouait avant et réussit après.

</frozen-after-approval>

## Implementation Notes

- Cause démontrée : `@testing-library/react` 16.3.3, `asyncWrapper` (`node_modules/@testing-library/react/dist/pure.js:84-104`) ne draine qu'un `setTimeout(0)` après `waitFor` ; le Scheduler de React 19.3.1 passe par `setImmediate` et cède après 5 ms.
- Reproduction forcée (fichier temporaire, non commité) : `setImmediate` retardé de 3 ms et `performance.now` avancé de 10 ms à chaque appel, posés dans `vi.hoisted` avant l'import de React → échec identique à la CI (`expected <body style="overflow: hidden;">… to be <p tabindex="-1" role="status" …>`). Avant correction : 30/30 réussites en local (15 en série, 30 en parallèle par 6) : le défaut ne se voit pas sur une machine rapide.
- Correction : `tests/unit/blog-admin-liste.test.tsx`, aide `focusSurLeCompteur` = `waitFor(() => expect(document.activeElement).toBe(compteur()))` à la place de la lecture immédiate du focus (tests « archiver… » et « annonce… »), forme déjà utilisée ailleurs dans le dépôt (`alertes-ui`, `accueil-mur`…). Composant inchangé. Une première version attendait `body.style.overflow === ""` : abandonnée après la revue (détail interne de `Dialogue`, attente vraie à vide).
- Reproduction forcée, à placer en tête d'une copie du test (sous la ligne `// @vitest-environment jsdom`) :
  `vi.hoisted(() => { const si = globalThis.setImmediate; globalThis.setImmediate = ((fn, ...a) => setTimeout(() => fn(...a), 3)) as typeof si; const now = performance.now.bind(performance); let decale = 0; performance.now = () => (decale += 10) + now(); });`
  Avant correction : échec à chaque fois (message de la CI). Après : 10/10 réussites.
- Preuve après correction : 30 exécutions de suite de `npx vitest run tests/unit/blog-admin-liste.test.tsx`, 30 réussites. Mutation (effet de focus du compteur retiré dans `ListeArticles`) : les 2 tests échouent, le test n'est donc pas affaibli.
- CI en échec d'origine : run 46884605461 (fa6a0f4).

## Review Triage Log

| # | Constat (Blind Hunter) | Verdict | Suite |
|---|---|---|---|
| 1 | Attente sur `overflow` = détail interne de `Dialogue` | medium : vrai | patch (attente du focus) |
| 2 | Convention du dépôt : `waitFor` sur le focus | medium : vrai, même état final vérifié | patch |
| 3 | Attente `overflow === ""` vraie à vide | medium : vrai | patch (disparaît avec 2) |
| 4 | `not.toBe(compteur())` après Dépublier peut passer à vide sur machine lente | low : ne fait pas échouer, affaiblit sur machine lente | defer |
| 5 | Même course dans `catalogue-ui.test.tsx:291`, `editeur-tranches.test.tsx:146` | maybe-false (non reproduit), medium si vrai | defer |
| 6 | Preuve après correction absente de la spec | low : correction directe | patch |
| 7 | Reproduction forcée non rejouable | low : correction directe | patch (extrait ci-dessus) |
| 8 | Statut et run CI absents | low | patch |
| 9 | Commentaire imprécis | low | patch (commentaire réécrit) |
