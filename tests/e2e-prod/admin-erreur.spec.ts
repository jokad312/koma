import { expect, test } from "@playwright/test";
import { connecterCompteTest, lireEnv } from "../e2e/police-outils";

// admin/error.tsx (spec du 2026-12-03), sur le build de production (playwright.prod.config.ts) : une page admin qui plante garde le menu et le bandeau,
// seule la zone de contenu montre le message. L'erreur est provoquée par le test seul, dans le navigateur (décision 1 A) : une fonction du navigateur
// que le contenu du tableau de bord utilise pendant son rendu (mesure de texte de ChiffreAjuste, Range.getBoundingClientRect) échoue tant que la
// panne de test est active. Aucun code de test n'entre dans le site. Compte TEST_ réel, supprimé à la fin ; aucun paiement ni statut simulé (règle 13).
const env = lireEnv();

test.describe("page admin en erreur (build de production)", () => {
  test.describe.configure({ timeout: 120_000 });

  test("menu et bandeau visibles, message sans détail technique, puis « Réessayer »", async ({ page }) => {
    test.skip(!env, "variables Supabase absentes");
    // Panne active tant que l'onglet n'a pas la marque TEST_panne_levee (sessionStorage : elle survit au rechargement fait par le lien).
    await page.addInitScript(() => {
      const origine = Range.prototype.getBoundingClientRect;
      Range.prototype.getBoundingClientRect = function (this: Range) {
        if (sessionStorage.getItem("TEST_panne_levee") !== "1") throw new Error("TEST_panne_mesure");
        return origine.call(this);
      };
    });
    const supprimer = await connecterCompteTest(page, env!, "test-e2e-erreur-admin-", "admin");
    try {
      await page.goto("/fr/admin");
      const contenu = page.locator("#contenu-admin");
      const alerte = contenu.getByRole("alert");
      await expect(alerte).toHaveText(/Cette page n'a pas pu s'afficher\./, { timeout: 30_000 });
      // Le cadre reste affiché : menu « Administration » et bandeau.
      await expect(page.getByRole("navigation", { name: "Administration" })).toBeVisible();
      await expect(page.locator("[data-coque-admin] header")).toBeVisible();
      await expect(page.locator("[data-coque-admin]:visible")).toHaveCount(1);
      // Focus sur « Réessayer » ; lien vers la première page du menu de l'Admin (ici la page en erreur elle-même : le lien recharge la page).
      await expect(contenu.getByRole("button", { name: "Réessayer" })).toBeFocused();
      await expect(contenu.getByRole("link", { name: "Retour au tableau de bord" })).toHaveAttribute("href", "/fr/admin");
      // Aucun détail technique : ni message, ni pile, ni référence.
      const texte = (await contenu.textContent()) ?? "";
      expect(texte).not.toContain("TEST_panne_mesure");
      expect(texte).not.toMatch(/digest|stack|Error/i);
      // Rien ne déborde à 375 px.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

      // « Réessayer » avec la cause toujours là : la page est relue (requête au serveur) et un NOUVEAU message s'affiche (l'ancien, marqué, a disparu).
      await alerte.evaluate((el) => el.setAttribute("data-test-ancien", ""));
      const relecture = page.waitForRequest((r) => r.url().includes("/fr/admin") && r.headers()["rsc"] === "1", { timeout: 20_000 });
      await contenu.getByRole("button", { name: "Réessayer" }).click();
      await relecture;
      await expect(contenu.locator("[role=alert]:not([data-test-ancien])")).toHaveText(/Cette page n'a pas pu s'afficher\./, { timeout: 20_000 });
      await expect(contenu.locator("[data-test-ancien]")).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Administration" })).toBeVisible();

      // Lien de retour sur la page en erreur elle-même : il recharge la page (cause toujours là : message de nouveau, cadre affiché).
      await contenu.getByRole("link", { name: "Retour au tableau de bord" }).click();
      await page.waitForLoadState("load");
      await expect(contenu.getByRole("alert")).toHaveText(/Cette page n'a pas pu s'afficher\./, { timeout: 30_000 });
      await expect(page.getByRole("navigation", { name: "Administration" })).toBeVisible();

      // La cause disparaît : « Réessayer » relit la page, qui s'affiche.
      await page.evaluate(() => sessionStorage.setItem("TEST_panne_levee", "1"));
      await contenu.getByRole("button", { name: "Réessayer" }).click();
      await expect(contenu.locator("[data-chiffre-ajuste]").first()).toBeVisible({ timeout: 20_000 });
      await expect(contenu.getByText("Cette page n'a pas pu s'afficher.")).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Administration" })).toBeVisible();
    } finally {
      await supprimer();
    }
  });
});
