// @vitest-environment jsdom
// C2-b : page Prestataires de l'admin dans le modèle B (tableau, panneau verrouillé de la règle de la carte, fenêtre « Couverture de … » sur ?couverture=).
// Mêmes lectures qu'avant (lirePrestataires, lireCouvertureAdmin), actions inchangées. Données de test nommées TEST_ : jamais utilisées hors des tests.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../messages/fr.json";
import { rendre } from "./aides-dom";

const faux = vi.hoisted(() => ({
  exigerAdminPage: vi.fn(),
  lirePrestataires: vi.fn(),
  lireCouverture: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  ajouter: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: faux.refresh }) }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...reste }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...reste}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: faux.push, refresh: faux.refresh }),
}));
vi.mock("@/lib/auth/droits", () => ({ exigerAdminPage: faux.exigerAdminPage }));
vi.mock("@/modules/paiement/queries", () => ({ lirePrestataires: faux.lirePrestataires, lireCouvertureAdmin: faux.lireCouverture }));
vi.mock("@/modules/paiement/registre", () => ({ adaptateurBranche: (code: string) => code !== "polar", questionsOuvertes: () => [] }));
vi.mock("@/modules/paiement/actions", () => ({
  changerEtatPrestataireAction: vi.fn(),
  deplacerPrestataireAction: vi.fn(),
  ajouterCoupleAction: faux.ajouter,
  confirmerCoupleAction: vi.fn(),
  retirerCoupleAction: vi.fn(),
}));
vi.mock("@/components/admin/CoqueAdmin", () => ({ CoqueAdmin: ({ children }: { children: React.ReactNode }) => <div data-coque-admin="">{children}</div> }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (espace: string) => (await import("next-intl")).createTranslator({ locale: "fr", messages: fr, namespace: espace as "Admin.prestataires" }),
}));

import { agregateurDemande, PrestatairesSelonDroit } from "@/components/admin/PrestatairesSelonDroit";

const P = fr.Admin.prestataires;
const PRESTATAIRES = [
  { code: "pawapay", nom: "TEST_PawaPay", type: "agregateur", mobileMoney: true, carte: false, actif: false, ordre: 1 },
  { code: "maishapay", nom: "TEST_MaishaPay", type: "agregateur", mobileMoney: true, carte: true, actif: true, ordre: 2 },
  { code: "polar", nom: "TEST_Polar", type: "carte", mobileMoney: false, carte: true, actif: false, ordre: null },
];
const COUVERTURE = [{ id: "00000000-0000-4000-8000-0000000000c1", prestataire: "pawapay", pays: "TZ", operateur: "TEST_op", source: "TEST document", etat: "a_verifier" }];

const page = async (recherche: Record<string, string | string[]> = {}) => rendre(await PrestatairesSelonDroit({ locale: "fr", recherche }));
const fenetre = () => document.querySelector("[data-fenetre-formulaire]") as HTMLElement | null;

beforeEach(() => {
  vi.clearAllMocks();
  faux.exigerAdminPage.mockResolvedValue({ compteId: "c", auteur: { type: "compte", id: "c", role: "admin" } });
  faux.lirePrestataires.mockResolvedValue(PRESTATAIRES);
  faux.lireCouverture.mockResolvedValue(COUVERTURE);
  faux.ajouter.mockResolvedValue({ ok: true });
});

describe("page Prestataires (C2-b)", () => {
  it("exige prestataires.gerer sur la page avant toute lecture ; droit refusé : rien n'est lu", async () => {
    await page();
    expect(faux.exigerAdminPage).toHaveBeenCalledWith("fr", "/admin/prestataires", "prestataires.gerer");
    vi.clearAllMocks();
    faux.exigerAdminPage.mockRejectedValueOnce(new Error("NEXT_NOT_FOUND"));
    await expect(PrestatairesSelonDroit({ locale: "fr" })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(faux.lirePrestataires).not.toHaveBeenCalled();
  });

  it("titre, intro, tableau des prestataires ; règle de la carte dans un panneau verrouillé à part, texte inchangé ; aucune fenêtre", async () => {
    await page();
    expect(screen.getByRole("heading", { level: 1, name: P.titre })).toBeTruthy();
    expect(screen.getByText(P.intro)).toBeTruthy();
    expect(screen.getByRole("table", { name: P.titre })).toBeTruthy();
    const regle = screen.getByRole("region", { name: P.regleCarte.titre });
    expect(regle.querySelector("svg")).not.toBeNull();
    expect(within(regle).getByText(P.regleCarte.maishapay)).toBeTruthy();
    expect(within(regle).getByText(P.regleCarte.polar)).toBeTruthy();
    expect(fenetre()).toBeNull();
  });

  it("lecture impossible : message d'erreur, ni tableau ni faux zéro", async () => {
    faux.lireCouverture.mockRejectedValue(new Error("TEST"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await page({ couverture: "pawapay" });
    expect(screen.getByText(P.erreurLecture)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(fenetre()).toBeNull();
  });

  it("aucun prestataire en base : message clair", async () => {
    faux.lirePrestataires.mockResolvedValue([]);
    await page();
    expect(screen.getByText(P.vide)).toBeTruthy();
  });

  it("?couverture=pawapay : fenêtre « Couverture de TEST_PawaPay », titre sur toute la largeur, couples et formulaire d'ajout ; sans la liste derrière", async () => {
    await page({ couverture: "pawapay" });
    const f = within(fenetre() as HTMLElement);
    const titre = f.getByRole("heading", { level: 1, name: "Couverture de TEST_PawaPay" });
    expect(titre.className).toContain("flex-1");
    expect(f.getByText("Tanzanie · TEST_op")).toBeTruthy();
    expect(f.getByRole("button", { name: "Confirmer Tanzanie · TEST_op" })).toBeTruthy();
    // Pas de titre en double dans la fenêtre ; le sous-titre de l'ajout est de niveau 2 (aucun niveau sauté).
    expect(f.getAllByRole("heading", { name: "Couverture de TEST_PawaPay" })).toHaveLength(1);
    expect(f.getByRole("heading", { level: 2, name: P.couverture.ajouter.titre })).toBeTruthy();
    expect(f.getByLabelText(P.couverture.ajouter.pays)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("region", { name: P.regleCarte.titre })).toBeNull();
  });

  it("agrégateur sans couple : message existant dans la fenêtre", async () => {
    await page({ couverture: "maishapay" });
    expect(within(fenetre() as HTMLElement).getByText(P.couverture.vide)).toBeTruthy();
  });

  it("valeur inconnue ou Polar (carte seule) : aucune fenêtre, la liste s'affiche ; paramètre répété : le premier compte", async () => {
    for (const couverture of ["TEST_inconnu", "polar"]) {
      const { unmount } = await page({ couverture });
      expect(fenetre()).toBeNull();
      expect(screen.getByRole("table")).toBeTruthy();
      unmount();
    }
    await page({ couverture: ["pawapay", "polar"] });
    expect(fenetre()).not.toBeNull();
  });

  it("Échap ramène à la liste ; une saisie non enregistrée demande « Quitter sans enregistrer ? » ; un ajout réussi libère la saisie", async () => {
    await page({ couverture: "pawapay" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(faux.push).toHaveBeenCalledWith("/admin/prestataires"));
    faux.push.mockClear();

    const f = within(fenetre() as HTMLElement);
    await userEvent.type(f.getByLabelText(P.couverture.ajouter.pays), "KE");
    await userEvent.keyboard("{Escape}");
    expect(await screen.findByRole("dialog", { name: fr.Admin.ui.quitter.titre })).toBeTruthy();
    expect(faux.push).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: fr.Admin.ui.quitter.continuer }));

    await userEvent.type(f.getByLabelText(P.couverture.ajouter.operateur), "TEST_op2");
    await userEvent.type(f.getByLabelText(P.couverture.ajouter.source), "TEST contrat");
    await userEvent.click(f.getByRole("button", { name: "Ajouter à la couverture de TEST_PawaPay" }));
    await waitFor(() => expect(faux.ajouter).toHaveBeenCalledWith({ prestataire: "pawapay", pays: "KE", operateur: "TEST_op2", source: "TEST contrat" }));
    await waitFor(() => expect((f.getByLabelText(P.couverture.ajouter.pays) as HTMLInputElement).value).toBe(""));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(faux.push).toHaveBeenCalledWith("/admin/prestataires"));
  }, 20_000);

  it("pendant l'ajout d'un couple : Échap ne ferme pas la fenêtre", async () => {
    let finir: (v: { ok: true }) => void = () => undefined;
    faux.ajouter.mockReturnValue(new Promise((r) => (finir = r)));
    await page({ couverture: "pawapay" });
    const f = within(fenetre() as HTMLElement);
    await userEvent.type(f.getByLabelText(P.couverture.ajouter.pays), "KE");
    await userEvent.type(f.getByLabelText(P.couverture.ajouter.operateur), "TEST_op2");
    await userEvent.type(f.getByLabelText(P.couverture.ajouter.source), "TEST contrat");
    await userEvent.click(f.getByRole("button", { name: "Ajouter à la couverture de TEST_PawaPay" }));
    await waitFor(() => expect(faux.ajouter).toHaveBeenCalled());
    await userEvent.keyboard("{Escape}");
    expect(faux.push).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: fr.Admin.ui.quitter.titre })).toBeNull();
    finir({ ok: true });
    await waitFor(() => expect((f.getByLabelText(P.couverture.ajouter.pays) as HTMLInputElement).value).toBe(""));
  }, 20_000);
});

describe("agregateurDemande (fonction pure)", () => {
  const liste = PRESTATAIRES.map((p) => ({ ...p, adaptateurBranche: true, couples: [] })) as Parameters<typeof agregateurDemande>[0];
  it("seul un agrégateur connu ouvre la fenêtre", () => {
    expect(agregateurDemande(liste, "pawapay")?.code).toBe("pawapay");
    expect(agregateurDemande(liste, ["maishapay", "x"])?.code).toBe("maishapay");
    expect(agregateurDemande(liste, "polar")).toBeUndefined();
    expect(agregateurDemande(liste, "TEST")).toBeUndefined();
    expect(agregateurDemande(liste, undefined)).toBeUndefined();
  });
});
