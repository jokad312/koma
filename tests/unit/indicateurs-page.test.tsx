// @vitest-environment jsdom
// C1 : page Indicateurs (/admin/indicateurs) et menu de l'admin. Droits vérifiés sur la page (trois droits, comme l'ancienne section du tableau de bord),
// 7 et 30 jours côte à côte pour chaque indicateur (décision du 2026-12-01), zone illisible annoncée sans faux zéro, focus sur le titre à l'arrivée.
// Données de test nommées TEST_ : jamais utilisées hors des tests.
import { screen, within } from "@testing-library/react";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../messages/fr.json";
import { rendre } from "./aides-dom";

const faux = vi.hoisted(() => ({ exigerAdminPage: vi.fn(), lireIndicateurs: vi.fn(), lireTableauDeBord: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  return {
    getTranslations: async (arg: string) => createTranslator({ locale: "fr", messages: fr, namespace: arg as never }),
    getLocale: async () => "fr",
    setRequestLocale: () => {},
  };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...reste }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...reste}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/auth/droits", () => ({ exigerAdminPage: faux.exigerAdminPage }));
vi.mock("@/modules/tableau-de-bord/queries", () => ({ lireIndicateurs: faux.lireIndicateurs, lireTableauDeBord: faux.lireTableauDeBord }));
vi.mock("@/lib/reglages", () => ({ lireNomSite: async () => "TEST_site" }));

import { entreesVisibles, GROUPES, PRINCIPALES } from "@/components/admin/navigation-entrees";
import { IndicateursSelonDroit } from "@/components/admin/tableau/IndicateursSelonDroit";
import TableauDeBord from "@/app/[locale]/admin/page";
import type { DonneesIndicateurs, DonneesTableau } from "@/modules/tableau-de-bord/queries";

const TEST_AUTEUR = { type: "compte", id: "00000000-0000-0000-0000-0000000000c1", role: "admin" };
const TEST_DONNEES: DonneesIndicateurs = {
  paiements: [],
  echecs7: [],
  echecs30: [],
  delai7: { lignesRecues: 0, lignesEnAttente: 0, delaiMoyenHeures: null },
  delai30: { lignesRecues: 0, lignesEnAttente: 0, delaiMoyenHeures: null },
  visites: [],
  entonnoir: [],
  origines: [],
  ventesCodes: [],
  deuxiemesAchats: { clientsPayants: 0, clientsDeuxAchats: 0 },
  desinscriptions: [],
  chiffres: { produitsPublies: 0, commandesPayees: 0, revenuCents: 0, tentativesReussies: 0, tentativesTerminees: 0, evenementsAVenir: 2, pass7: 1, pass30: 5 },
};

// Les composants serveur asynchrones de l'arbre (la section Indicateurs) sont résolus avant le rendu dans jsdom.
async function resoudre(n: ReactNode): Promise<ReactNode> {
  if (Array.isArray(n)) return Promise.all(n.map(resoudre));
  if (!isValidElement(n)) return n;
  const { type, props } = n as ReactElement<{ children?: ReactNode }>;
  if (typeof type === "function" && Object.prototype.toString.call(type) === "[object AsyncFunction]") return resoudre(await (type as (p: unknown) => Promise<ReactNode>)(props));
  if (props.children === undefined) return n;
  return cloneElement(n, undefined, await resoudre(props.children));
}
const TEST_TABLEAU: DonneesTableau = {
  commandesPayees: [],
  paiements: [],
  taches: [
    { cle: "mesures", nombre: 0, href: "/admin/taches" },
    { cle: "annulations", nombre: 0, href: "/admin/taches" },
  ],
  chiffres: TEST_DONNEES.chiffres,
  ventesJour: [],
};

const page = async () => (await resoudre(await IndicateursSelonDroit({ locale: "fr" }))) as ReactElement;
const libellesFenetres = (titre: RegExp) => Array.from((screen.getByRole("heading", { name: titre }).closest("li") as HTMLElement).querySelectorAll("dt")).map((d) => d.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  faux.exigerAdminPage.mockResolvedValue({ compteId: "c", auteur: TEST_AUTEUR });
  faux.lireIndicateurs.mockResolvedValue(TEST_DONNEES);
  faux.lireTableauDeBord.mockResolvedValue(TEST_TABLEAU);
});

describe("page Indicateurs (C1)", () => {
  it("exige admin.acceder, chiffre_affaires.voir et paiements.graphiques sur la page, puis lit avec l'auteur vérifié", async () => {
    await page();
    expect(faux.exigerAdminPage.mock.calls).toEqual([
      ["fr", "/admin/indicateurs", "admin.acceder"],
      ["fr", "/admin/indicateurs", "chiffre_affaires.voir"],
      ["fr", "/admin/indicateurs", "paiements.graphiques"],
    ]);
    expect(faux.lireIndicateurs).toHaveBeenCalledWith(expect.objectContaining({ auteur: TEST_AUTEUR }));
  });

  it("droit refusé (Assistant) : la page s'arrête, rien n'est lu", async () => {
    faux.exigerAdminPage.mockImplementation(async (_l: string, _c: string, droit: string) => {
      if (droit !== "admin.acceder") throw new Error("NEXT_NOT_FOUND");
      return { compteId: "c", auteur: TEST_AUTEUR };
    });
    await expect(page()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(faux.lireIndicateurs).not.toHaveBeenCalled();
  });

  it("seul paiements.graphiques refusé : la page s'arrête aussi, rien n'est lu", async () => {
    faux.exigerAdminPage.mockImplementation(async (_l: string, _c: string, droit: string) => {
      if (droit === "paiements.graphiques") throw new Error("NEXT_NOT_FOUND");
      return { compteId: "c", auteur: TEST_AUTEUR };
    });
    await expect(page()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(faux.lireIndicateurs).not.toHaveBeenCalled();
  });

  it("focus déjà posé par l'utilisateur avant l'hydratation : le titre ne le vole pas", async () => {
    const bouton = document.createElement("button");
    document.body.appendChild(bouton);
    bouton.focus();
    rendre(await page());
    expect(document.activeElement).toBe(bouton);
    bouton.remove();
  });

  it("titre de niveau 1 « Indicateurs », focus à l'arrivée ; tous les indicateurs (SM-1 à SM-C7)", async () => {
    rendre(await page());
    const titre = screen.getByRole("heading", { level: 1, name: "Indicateurs" });
    expect(document.activeElement).toBe(titre);
    expect(titre.getAttribute("tabindex")).toBe("-1");
    expect(screen.getByRole("heading", { level: 2, name: "Tous les indicateurs" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(18);
  });

  it("chaque indicateur montre 7 et 30 jours côte à côte (rien de l'existant retiré) ; les cumuls restent ; aucun sélecteur de période", async () => {
    rendre(await page());
    expect(screen.queryByRole("group", { name: /Période/ })).toBeNull();
    expect(libellesFenetres(/^SM-1 ·/)).toEqual(["7 jours", "30 jours"]);
    // C2-a : le code SM reste sur la page Indicateurs, avec le nouveau libellé.
    expect(screen.getByRole("heading", { level: 3, name: "SM-1 · Ventes encaissées" })).toBeTruthy();
    expect(libellesFenetres(/^SM-C2 ·/)).toEqual(["7 jours", "30 jours"]);
    const sm4 = screen.getByRole("heading", { name: /SM-4/ }).closest("li") as HTMLElement;
    expect(sm4.textContent).toContain("2 événements à venir, 1 Pass vendu");
    expect(sm4.textContent).toContain("5 Pass vendus");
    expect(libellesFenetres(/^SM-9 ·/)).toEqual(["depuis le début"]);
  });

  it("une lecture impossible : « lecture impossible » à cet endroit, le reste s'affiche ; jamais un faux zéro", async () => {
    faux.lireIndicateurs.mockResolvedValue({ ...TEST_DONNEES, echecs30: null });
    rendre(await page());
    const smc2 = screen.getByRole("heading", { name: /^SM-C2 ·/ }).closest("li") as HTMLElement;
    expect(within(smc2).getByRole("alert").textContent).toContain("Cette zone n'a pas pu être lue");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect((screen.getByRole("heading", { name: /SM-4/ }).closest("li") as HTMLElement).textContent).toContain("5 Pass vendus");
  });
});

describe("menu de l'admin (C1, Q1 et Q2)", () => {
  const cles = (estAdmin: boolean) => entreesVisibles(estAdmin ? "admin" : "assistant")[0].entrees.map((e) => e.cle);

  it("« Indicateurs » juste après « Tableau de bord », réservé à l'Admin, vers /admin/indicateurs", () => {
    expect(cles(true).slice(0, 2)).toEqual(["tableau", "indicateurs"]);
    const entree = GROUPES[0].entrees.find((e) => e.cle === "indicateurs");
    expect(entree).toEqual({ cle: "indicateurs", href: "/admin/indicateurs", droit: "admin.acceder" });
    expect(cles(false)).not.toContain("indicateurs");
  });

  it("« À faire » remplace « Tâches » (menu, barre du haut, barre du bas) ; l'adresse /admin/taches ne change pas", () => {
    expect(fr.Admin.nav.taches).toBe("À faire");
    expect(fr.Admin.nav.indicateurs).toBe("Indicateurs");
    expect(fr.Admin.taches.titre).toBe("À faire");
    expect(GROUPES[0].entrees.find((e) => e.cle === "taches")?.href).toBe("/admin/taches");
    expect(cles(true)).toContain("taches");
    // C3 (2026-12-03) : menu selon les droits ; la page « À faire » exige admin.acceder, l'Assistant ne la voit plus dans son menu.
    expect(cles(false)).not.toContain("taches");
    expect(PRINCIPALES).toEqual(["tableau", "commandes", "taches"]);
  });
});

describe("tableau de bord (C1, Q3)", () => {
  const tableau = async (recherche: Record<string, string> = {}) =>
    (await resoudre(await TableauDeBord({ params: Promise.resolve({ locale: "fr" }), searchParams: Promise.resolve(recherche) } as never))) as ReactElement;

  it("garde les aperçus, l'intro, le sélecteur, les graphiques et les nouvelles commandes payées ; plus les listes complètes", async () => {
    rendre(await tableau());
    expect(screen.getByRole("region", { name: "À faire" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Indicateurs" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voir plus (tous les indicateurs)" }).getAttribute("href")).toBe("/admin/indicateurs");
    expect(screen.getByRole("link", { name: "Voir plus (toutes les tâches)" }).getAttribute("href")).toBe("/admin/taches");
    expect(screen.getByText(fr.Admin.tableau.intro)).toBeTruthy();
    expect(screen.getByRole("group", { name: "Période des graphiques et des commandes payées" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: fr.Admin.tableau.graphiques.titre })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Toutes les tâches" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Tous les indicateurs" })).toBeNull();
    expect(document.getElementById("indicateurs")).toBeNull();
    expect(faux.lireIndicateurs).not.toHaveBeenCalled();
  });
});
