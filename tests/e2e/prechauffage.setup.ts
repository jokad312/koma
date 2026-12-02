import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expect, test as preparer } from "@playwright/test";

// Préchauffage (2026-12-02) : avant la suite, ouvre une fois chaque page de src/app pour que le serveur de dev la compile
// (code serveur et code envoyé au navigateur). Sans lui, la première visite d'une page pendant la suite dépassait le délai
// de 5 s des tests. Les tests eux-mêmes ne changent pas.
// Aucune donnée créée : identifiants TEST_inexistant (404 attendue) et toute requête autre que GET ou HEAD bloquée
// (dont la mesure d'audience POST /api/mesure). Seule exigence : aucune réponse 500 ou plus du serveur de test.

const IDENTIFIANT_INEXISTANT = "TEST_inexistant";
const DELAI_PAR_PAGE_MS = 120_000;

// Pages jamais préchauffées, avec leur raison. Ouvrir une page remplit aussi ses caches de données ("use cache") : un test qui
// sème ensuite ses données en SQL, sans invalider le cache, y relirait l'ancienne liste.
const PAGES_NON_PRECHAUFFEES: Record<string, string> = {
  "/fr/blog": "admin.spec.ts (9.16 g) sème un Article en SQL puis l'attend dans la liste du blog (cache « articles »)",
};

// Adresse de chaque page.tsx de src/app/[locale] : [locale] → fr, groupes (x) retirés, segments dynamiques → TEST_inexistant.
function adressesDesPages(): string[] {
  const racine = join(process.cwd(), "src", "app");
  const adresses: string[] = [];
  const parcourir = (dossier: string) => {
    for (const entree of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, entree.name);
      if (entree.isDirectory()) parcourir(chemin);
      else if (entree.name === "page.tsx") {
        const segments = relative(racine, dossier)
          .split(sep)
          .filter((s) => s !== "" && !/^\(.*\)$/.test(s))
          .map((s) => (s === "[locale]" ? "fr" : s.startsWith("[") ? IDENTIFIANT_INEXISTANT : s));
        adresses.push(`/${segments.join("/")}`);
      }
    }
  };
  parcourir(racine);
  return adresses.sort();
}

const toutesLesAdresses = adressesDesPages();
const adresses = toutesLesAdresses.filter((a) => !(a in PAGES_NON_PRECHAUFFEES));

preparer("au moins une page à préchauffer", () => {
  expect(adresses.length, "aucune page.tsx trouvée sous src/app").toBeGreaterThan(0);
  // Une exclusion qui ne correspond plus à aucune page est signalée, pour ne pas garder une liste périmée.
  for (const exclue of Object.keys(PAGES_NON_PRECHAUFFEES)) expect(toutesLesAdresses, `exclusion périmée : ${exclue}`).toContain(exclue);
});

for (const adresse of adresses) {
  preparer(`préchauffage ${adresse}`, async ({ page, baseURL }) => {
    preparer.setTimeout(DELAI_PAR_PAGE_MS + 10_000);
    await page.route("**/*", (route) =>
      ["GET", "HEAD"].includes(route.request().method()) ? route.continue() : route.abort("blockedbyclient"),
    );
    const erreursServeur: string[] = [];
    page.on("response", (reponse) => {
      if (reponse.status() >= 500 && baseURL && reponse.url().startsWith(baseURL)) {
        erreursServeur.push(`${reponse.status()} ${reponse.url()}`);
      }
    });

    await page.goto(adresse, { waitUntil: "load", timeout: DELAI_PAR_PAGE_MS });

    expect(erreursServeur, `réponse 500 ou plus pendant le préchauffage de ${adresse}`).toEqual([]);
  });
}
