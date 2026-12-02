import { defineConfig, devices } from "@playwright/test";

// Même appareil pour le préchauffage et la suite : les pages sont compilées dans les conditions des tests.
const MOBILE = { ...devices["Pixel 5"], viewport: { width: 375, height: 812 } };

export default defineConfig({
  testDir: "tests/e2e",
  // En CI, un seul worker : les tests de connexion partagent la même base Auth locale et la même adresse IP.
  workers: process.env.CI ? 1 : undefined,
  // Locale et fuseau de Jonathan (Goma) : dates affichées comme chez lui (01/12/2026), quel que soit le poste ou la CI.
  // --lang : le champ date natif suit la langue de lancement de Chromium.
  use: { baseURL: "http://localhost:3100", locale: "fr-FR", timezoneId: "Africa/Lubumbashi", launchOptions: { args: ["--lang=fr-FR"] } },
  // « prechauffage » ouvre une fois chaque page avant la suite (compilation du serveur de dev), sans créer de donnée et sans
  // réponse 500 tolérée : la première visite d'une page ne dépasse plus le délai de 5 s des tests (tests/e2e/prechauffage.setup.ts).
  // Pour lancer un seul fichier sans préchauffage : npx playwright test <fichier> --no-deps.
  projects: [
    {
      name: "prechauffage",
      testMatch: /prechauffage\.setup\.ts$/,
      // Une page après l'autre, même si fullyParallel est activé un jour.
      fullyParallel: false,
      use: MOBILE,
    },
    {
      name: "mobile",
      dependencies: ["prechauffage"],
      use: MOBILE,
    },
  ],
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
