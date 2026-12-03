import { defineConfig, devices } from "@playwright/test";

// C3 : tests de navigation sur le build de production servi par `next start` (prérequis : `npm run build`).
// Le défaut corrigé par C3 (cadre admin et en-tête du site disparus pendant un chargement) n'existe qu'en production :
// `next dev` ne précharge rien et garde l'ancienne page affichée jusqu'à la réponse, la suite e2e habituelle ne peut donc pas le voir.
// Mêmes langue, fuseau et appareil que playwright.config.ts.
const MOBILE = { ...devices["Pixel 5"], viewport: { width: 375, height: 812 } };
const PORT = 3200;

export default defineConfig({
  testDir: "tests/e2e-prod",
  workers: 1,
  // Rapport « list » : chaque test est nommé dans le journal de la CI (preuve qu'un test donné a tourné, pas seulement « 8 passed »).
  reporter: "list",
  use: { ...MOBILE, baseURL: `http://localhost:${PORT}`, locale: "fr-FR", timezoneId: "Africa/Lubumbashi", launchOptions: { args: ["--lang=fr-FR"] } },
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/fr`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
