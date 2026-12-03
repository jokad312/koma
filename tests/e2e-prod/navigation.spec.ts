import { expect, test, type Page } from "@playwright/test";
import { connecterCompteTest, lireEnv, service } from "../e2e/police-outils";

// C3 : plus d'écran noir entre les pages. Lancé sur le build de production (playwright.prod.config.ts) : le défaut n'existe pas en `next dev`.
// Comptes TEST_ réels (API d'administration), rôle attribué par la fonction existante, supprimés à la fin ; aucun paiement ni statut simulé (règle 13).
const env = lireEnv();
const RETARD_MS = 4_000;

// Les requêtes de navigation de Next.js (en-tête « rsc » ou paramètre « _rsc ») sont retardées : la page d'arrivée reste en chargement assez
// longtemps pour vérifier ce qui est affiché pendant l'attente. Posé après le chargement complet de la page de départ (préchargements terminés).
async function ralentirNavigations(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.route("**/*", async (route) => {
    const requete = route.request();
    if (requete.headers()["rsc"] || requete.url().includes("_rsc=")) await new Promise((r) => setTimeout(r, RETARD_MS));
    await route.continue();
  });
}

// Réseau lent pour un chargement complet (adresse tapée) : la page arrive par morceaux, comme sur une connexion faible.
async function reseauLent(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 40_000, uploadThroughput: 20_000 });
}

// Observateur posé avant toute analyse du HTML : note toute apparition, même brève, du cadre admin (coquille, menu « Administration »).
async function surveillerCadreAdmin(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __cadreAdminVu?: boolean };
    w.__cadreAdminVu = false;
    const verifier = () => {
      if (document.querySelector("[data-coque-admin], nav[aria-label='Administration']")) w.__cadreAdminVu = true;
    };
    new MutationObserver(verifier).observe(document, { childList: true, subtree: true });
  });
}
const cadreAdminVu = (page: Page) => page.evaluate(() => (window as unknown as { __cadreAdminVu?: boolean }).__cadreAdminVu === true);

test.describe("navigation sans écran noir (C3, build de production)", () => {
  test.describe.configure({ timeout: 120_000 });

  test("(a) admin : le menu et le bandeau restent affichés, seul le contenu montre le chargement", async ({ page }) => {
    test.skip(!env, "variables Supabase absentes");
    const supprimer = await connecterCompteTest(page, env!, "test-e2e-c3-admin-", "admin");
    try {
      await page.goto("/fr/admin");
      const menu = page.getByRole("navigation", { name: "Administration" });
      await expect(menu).toBeVisible();
      await ralentirNavigations(page);
      // Décision 1B : le compteur de messages est relu après le changement de page, par une requête à part qui ne retarde pas le cadre.
      const compteurRelu = page.waitForResponse((r) => r.url().endsWith("/api/admin/compteur-messages"), { timeout: 30_000 });
      // Attendue plus bas : si une vérification échoue avant, son rejet ne doit pas masquer la vraie erreur.
      compteurRelu.catch(() => {});
      await menu.getByRole("link", { name: "Commandes" }).click();
      // Pendant l'attente (réponse retardée de 4 s) : cadre visible, chargement discret dans la zone de contenu seulement.
      await expect(page.locator("#contenu-admin [aria-busy='true']")).toBeVisible({ timeout: 2_000 });
      await expect(menu).toBeVisible({ timeout: 500 });
      await expect(page.locator("[data-coque-admin]:visible")).toHaveCount(1, { timeout: 500 });
      await expect(page.getByRole("heading", { level: 1, name: "Commandes" })).toHaveCount(0);
      // Puis la page arrive, toujours dans le même cadre.
      await expect(page.getByRole("heading", { level: 1, name: "Commandes" })).toBeVisible({ timeout: 20_000 });
      await expect(menu).toBeVisible();
      const reponse = await compteurRelu;
      expect(reponse.status()).toBe(200);
      const { nombre } = (await reponse.json()) as { nombre: unknown };
      expect(nombre === null || (typeof nombre === "number" && Number.isInteger(nombre) && nombre >= 0)).toBe(true);
    } finally {
      await supprimer();
    }
  });

  test("(d) entrée dans l'admin depuis le site : en-tête du site puis cadre admin, jamais un écran vide", async ({ page }) => {
    test.skip(!env, "variables Supabase absentes");
    const supprimer = await connecterCompteTest(page, env!, "test-e2e-c3-entree-", "admin");
    try {
      await page.goto("/fr/compte/commandes");
      const lienAdmin = page.getByRole("navigation").getByRole("link", { name: "Administration" });
      await expect(lienAdmin).toBeVisible();
      await ralentirNavigations(page);
      await lienAdmin.click();
      const menu = page.getByRole("navigation", { name: "Administration" });
      // Toutes les 250 ms jusqu'à l'arrivée du cadre : l'en-tête du site ou le cadre admin est affiché, jamais aucun des deux.
      const debut = Date.now();
      while (!(await menu.isVisible())) {
        expect(Date.now() - debut, "le cadre admin n'est pas arrivé").toBeLessThan(20_000);
        const enteteSite = await page.locator(".entete-collant").isVisible();
        const cadre = await page.locator("[data-coque-admin]:visible").count();
        expect(enteteSite || cadre > 0, "ni l'en-tête du site ni le cadre admin pendant le chargement").toBe(true);
        await page.waitForTimeout(250);
      }
      await expect(page).toHaveURL(/\/fr\/admin$/);
      await expect(page.locator(".entete-collant")).toBeHidden();
    } finally {
      await supprimer();
    }
  });

  test("le compteur de messages est refusé à un visiteur", async ({ request }) => {
    test.skip(!env, "variables Supabase absentes");
    const reponse = await request.get("/api/admin/compteur-messages");
    expect(reponse.status()).toBe(401);
    expect(await reponse.json()).toEqual({ nombre: null });
  });

  test("(b) visiteur : jamais de menu ni de bandeau admin, même pendant le chargement ; envoyé vers la connexion", async ({ page }) => {
    await surveillerCadreAdmin(page);
    await reseauLent(page);
    await page.goto("/fr/admin/commandes");
    await expect(page).toHaveURL(/\/fr\/connexion\?retour=%2Ffr%2Fadmin%2Fcommandes$/, { timeout: 60_000 });
    expect(await cadreAdminVu(page)).toBe(false);
  });

  test("(b) Compte sans rôle : jamais de menu ni de bandeau admin, même pendant le chargement ; 404", async ({ page }) => {
    test.skip(!env, "variables Supabase absentes");
    const supprimer = await connecterCompteTest(page, env!, "test-e2e-c3-sans-role-");
    try {
      await surveillerCadreAdmin(page);
      await reseauLent(page);
      for (const chemin of ["/fr/admin", "/fr/admin/commandes"]) {
        await page.goto(chemin);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page introuvable", { timeout: 60_000 });
        expect(await cadreAdminVu(page), chemin).toBe(false);
      }
      // Le compteur de messages lui est refusé aussi.
      expect((await page.request.get("/api/admin/compteur-messages")).status()).toBe(403);
    } finally {
      await supprimer();
    }
  });

  // Décisions du 2026-12-03 (après la revue) : le cadre est dessiné pour l'Assistant aussi ; son menu ne propose que ses pages ; le compteur de messages suit
  // le droit messages.traiter, que l'Assistant n'a pas : aucune relecture pour lui.
  test("(e) Assistant : de Commandes à Blog, le menu et le bandeau restent affichés ; ni Réglages ni Prestataires ; aucune relecture du compteur", async ({ page }) => {
    test.skip(!env, "variables Supabase absentes");
    const supprimer = await connecterCompteTest(page, env!, "test-e2e-c3-assistant-", "assistant");
    try {
      await page.setViewportSize({ width: 1366, height: 768 });
      const relectures: string[] = [];
      page.on("request", (r) => {
        if (r.url().includes("/api/admin/compteur-messages")) relectures.push(r.url());
      });
      await page.goto("/fr/admin/commandes");
      const menu = page.getByRole("navigation", { name: "Administration" });
      await expect(menu).toBeVisible();
      for (const refusee of ["Réglages", "Prestataires"]) await expect(menu.getByRole("link", { name: refusee, includeHidden: true })).toHaveCount(0);
      await ralentirNavigations(page);
      await menu.getByRole("link", { name: "Blog" }).click();
      await expect(page.locator("#contenu-admin [aria-busy='true']")).toBeVisible({ timeout: 2_000 });
      await expect(menu).toBeVisible({ timeout: 500 });
      await expect(page.locator("[data-coque-admin]:visible")).toHaveCount(1, { timeout: 500 });
      await expect(page.getByRole("heading", { level: 1, name: "Blog" })).toBeVisible({ timeout: 20_000 });
      await expect(menu).toBeVisible();
      expect(relectures).toEqual([]);
      // La relecture lui est refusée par le serveur aussi, sans lecture en base.
      expect((await page.request.get("/api/admin/compteur-messages")).status()).toBe(403);
    } finally {
      await supprimer();
    }
  });

  // Question 2 de la revue (réponse A du 2026-12-03) : seule navigation interne réelle vers l'admin pour un Compte sans rôle, la connexion avec retour.
  // Code lu dans la boîte de test (Mailpit) : obligatoire en CI, test ignoré en local sans boîte (comme admin.spec.ts).
  test("(f) Compte sans rôle renvoyé vers l'admin après la connexion (navigation interne) : jamais de cadre admin, 404", async ({ page, request }) => {
    test.setTimeout(180_000);
    const boite = process.env.MAILPIT_URL?.replace(/\/+$/, "");
    let joignable = false;
    try {
      joignable = !!boite && (await request.get(`${boite}/api/v1/info`)).ok();
    } catch {
      joignable = false;
    }
    if (process.env.CI) expect(joignable, "MAILPIT_URL absente ou boîte de test injoignable en CI").toBe(true);
    else test.skip(!joignable, "Boîte de test locale (Mailpit) absente : un vrai Compte ne peut pas recevoir son code.");
    test.skip(!env, "variables Supabase absentes");

    const email = `test-e2e-c3-retour-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
    await surveillerCadreAdmin(page);
    try {
      await page.goto("/fr/connexion?retour=%2Ffr%2Fadmin%2Fcommandes");
      await expect(async () => {
        await page.getByLabel("Adresse email").fill(email);
        await page.getByRole("button", { name: "Recevoir un code" }).click();
        await expect(page.getByText(`Un code a été envoyé à ${email}.`)).toBeVisible({ timeout: 4_000 });
      }).toPass({ timeout: 20_000 });
      let code = "";
      await expect
        .poll(
          async () => {
            const recherche = await request.get(`${boite}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
            const { messages } = (await recherche.json()) as { messages?: { ID: string }[] };
            if (!messages?.length) return "";
            const message = await request.get(`${boite}/api/v1/message/${messages[0].ID}`);
            const { Text } = (await message.json()) as { Text?: string };
            code = /\b(\d{6})\b/.exec(Text ?? "")?.[1] ?? "";
            return code;
          },
          { timeout: 20_000, message: "le code n'est pas arrivé dans la boîte de test" },
        )
        .toMatch(/^\d{6}$/);
      await page.getByLabel("Code à 6 chiffres").fill(code);
      await page.getByRole("button", { name: "Valider le code" }).click();
      await page.getByLabel("Âge").fill("25");
      await page.getByRole("button", { name: "Continuer" }).click();
      // Dernière étape : le site part vers l'adresse de retour par une navigation interne (router.replace), réseau ralenti.
      await ralentirNavigations(page);
      await page.getByRole("button", { name: "Passer" }).click();
      await expect(page).toHaveURL(/\/fr\/admin\/commandes$/, { timeout: 30_000 });
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page introuvable", { timeout: 30_000 });
      expect(await cadreAdminVu(page)).toBe(false);
    } finally {
      // Compte TEST_ créé par la connexion : supprimé par l'API d'administration (aucune donnée de boutique).
      const admin = service(env!);
      const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
      const cree = data?.users.find((u) => u.email === email);
      if (cree) await admin.auth.admin.deleteUser(cree.id);
    }
  });

  // Garde-fou : la règle CSS qui masque l'en-tête et le pied du site ignore une page cachée par Next.js (repérée par le « display: none » qu'il
  // pose dessus). Si une mise à jour de Next.js change cette façon de cacher l'ancienne page, ce test échoue au lieu de laisser revenir le défaut.
  test("(c) connexion → accueil : l'en-tête et le pied du site restent affichés pendant le chargement", async ({ page }) => {
    await page.goto("/fr/connexion");
    await expect(page.locator("[data-page-connexion]")).toBeVisible();
    await ralentirNavigations(page);
    await page.locator("[data-entete-connexion] a").first().click();
    const entete = page.locator(".entete-collant");
    const pied = page.locator(".pied-site");
    // Pendant l'attente, à plusieurs instants : en-tête et pied visibles.
    for (let i = 0; i < 3; i += 1) {
      await page.waitForTimeout(700);
      await expect(entete).toBeVisible({ timeout: 300 });
      await expect(pied).toBeVisible({ timeout: 300 });
    }
    await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
    await expect(entete).toBeVisible();
    await expect(pied).toBeVisible();
  });
});
