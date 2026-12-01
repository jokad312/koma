import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  // En CI, un seul worker : les tests de connexion partagent la même base Auth locale et la même adresse IP.
  workers: process.env.CI ? 1 : undefined,
  // Locale et fuseau de Jonathan (Goma) : dates affichées comme chez lui (01/12/2026), quel que soit le poste ou la CI.
  // --lang : le champ date natif suit la langue de lancement de Chromium.
  use: { baseURL: "http://localhost:3100", locale: "fr-FR", timezoneId: "Africa/Lubumbashi", launchOptions: { args: ["--lang=fr-FR"] } },
  projects: [{ name: "mobile", use: { ...devices["Pixel 5"], viewport: { width: 375, height: 812 } } }],
  webServer: {
    command: "npm run dev -- --port 3100",
    url: "http://localhost:3100",
    // L'accueil lit le réglage nom_site : le serveur lit la base de .env.local (koma-dev) ou des variables déjà définies.
    // Seule l'adresse du site est fixée ici, pour que canonique et hreflang correspondent au port de test.
    // KS_E2E masque le badge de développement de Next.js (next.config.ts) : fixé en bas à gauche, il recouvrait « Sign out » au bas
    // du menu mobile (échecs intermittents de connexion.spec.ts en CI, clic intercepté par <nextjs-portal>).
    env: { NEXT_PUBLIC_SITE_URL: "http://localhost:3100", KS_E2E: "1" },
    reuseExistingServer: !process.env.CI,
    // Les journaux du serveur (ex. « [comptes] envoi du code : … ») apparaissent dans la sortie de la CI.
    stdout: "pipe",
    stderr: "pipe",
  },
});
