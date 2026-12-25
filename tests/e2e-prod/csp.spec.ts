import { expect, test, type Page } from "@playwright/test";
import { connecterCompteTest, lireEnv } from "../e2e/police-outils";

// Story 9.9 a) : la CSP est bloquante en production. Chaque page principale se charge sans qu'une seule ressource soit bloquée.
// Compte TEST_ réel, supprimé à la fin.
const env = lireEnv();

async function surveiller(page: Page): Promise<string[]> {
  const violations: string[] = [];
  await page.exposeFunction("__noterCsp", (v: string) => violations.push(v));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      void (window as unknown as { __noterCsp: (v: string) => void }).__noterCsp(`${location.pathname} : ${e.effectiveDirective} ${e.blockedURI}`);
    });
  });
  return violations;
}

async function ouvrir(page: Page, adresse: string) {
  const reponse = await page.goto(adresse);
  expect(reponse?.headers()["content-security-policy"], adresse).toContain("default-src 'self'");
  expect(reponse?.headers()["content-security-policy-report-only"], adresse).toBeUndefined();
  // Images différées : la page est parcourue jusqu'en bas. Pas de « networkidle » : un préchargement de Next peut rester ouvert sans fin.
  await page.waitForTimeout(1_000);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1_500);
}

test.describe("CSP bloquante (build de production)", () => {
  test.describe.configure({ timeout: 180_000 });

  test("pages publiques : aucune ressource bloquée", async ({ page }) => {
    const violations = await surveiller(page);
    for (const adresse of ["/fr", "/fr/cosplays", "/fr/kits", "/fr/festival", "/fr/blog", "/fr/panier", "/fr/connexion"]) await ouvrir(page, adresse);
    await page.goto("/fr/cosplays");
    const fiche = page.locator('main a[href^="/fr/cosplays/"]').first();
    if (await fiche.count()) await ouvrir(page, (await fiche.getAttribute("href"))!);
    expect(violations).toEqual([]);
  });

  test("admin, espace client et Scan : aucune ressource bloquée ; le Scan atteint par navigation interne se recharge avec ses propres en-têtes", async ({ page }) => {
    test.skip(!env, "variables Supabase absentes");
    const violations = await surveiller(page);
    const supprimer = await connecterCompteTest(page, env!, "test-e2e-csp-", "admin");
    try {
      for (const adresse of ["/fr/compte", "/fr/compte/photos", "/fr/compte/bibliotheque", "/fr/admin", "/fr/admin/produits", "/fr/admin/blog", "/fr/admin/evenements", "/fr/scan"]) await ouvrir(page, adresse);
      await ouvrir(page, "/fr/compte");
      const rechargement = page.waitForResponse((r) => new URL(r.url()).pathname === "/fr/scan" && r.request().isNavigationRequest(), { timeout: 30_000 });
      await page.evaluate(() => (window as unknown as { next: { router: { push(a: string): void } } }).next.router.push("/fr/scan"));
      expect((await rechargement).headers()["permissions-policy"]).toContain("camera=(self)");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(violations).toEqual([]);
    } finally {
      await supprimer();
    }
  });
});
