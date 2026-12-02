// @vitest-environment jsdom
// C2-c : page Réglages de l'admin en six panneaux de groupes. Mêmes lectures qu'avant (faites par la page), actions inchangées.
// Données de test nommées TEST_ : jamais utilisées hors des tests.
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import fr from "../../messages/fr.json";
import { rendre } from "./aides-dom";

vi.mock("server-only", () => ({}));
const faux = vi.hoisted(() => ({ enregistrerReglage: vi.fn() }));
vi.mock("@/modules/admin/actions", () => ({ enregistrerReglage: faux.enregistrerReglage }));
vi.mock("@/modules/catalogue/actions", () => ({ enregistrerTranchesPrix: vi.fn() }));
// Le héros (composant serveur asynchrone, envois de fichiers) est couvert par heros-garde.test.tsx : ici, seulement sa place dans le panneau « Accueil ».
vi.mock("@/components/admin/heros/ReglageHeros", () => ({ ReglageHeros: () => <div data-heros="">TEST_ héros</div> }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (espace: string) => (await import("next-intl")).createTranslator({ locale: "fr", messages: fr, namespace: espace as "Admin.reglages" }),
}));

import { ReglagesSelonDroit } from "@/components/admin/ReglagesSelonDroit";
import type { HerosAdmin } from "@/modules/accueil/heros-queries";
import type { ReglagesAdmin } from "@/modules/admin/types";

const R = fr.Admin.reglages;
const REGLAGES: ReglagesAdmin = {
  nomSite: "TEST_ Boutique",
  numeroWhatsapp: null,
  forfaitLivraisonGomaCents: "550",
  forfaitLivraisonBukavuCents: "800",
  retraitGomaFr: "TEST_ atelier",
  retraitGomaEn: "TEST_ workshop",
  plafondFabrication: "8",
  delaiPaiement: null,
  fraisAnnulationPass: "10",
  delaiStandHeures: "48",
  relancesRythmeJours: "7",
  sessionInactiviteHeures: "4",
};
// Toutes les valeurs remplies et distinctes : un échange de valeurs entre deux lignes serait vu. [clé de ligne, propriété, valeur attendue dans le champ].
const REMPLIS: ReglagesAdmin = {
  nomSite: "TEST_ Boutique",
  numeroWhatsapp: "+243970000001",
  forfaitLivraisonGomaCents: "550",
  forfaitLivraisonBukavuCents: "825",
  retraitGomaFr: "TEST_ atelier",
  retraitGomaEn: "TEST_ workshop",
  plafondFabrication: "12",
  delaiPaiement: "30",
  fraisAnnulationPass: "10",
  delaiStandHeures: "48",
  relancesRythmeJours: "7",
  sessionInactiviteHeures: "5",
};
const ATTENDUS: Array<[string, string]> = [
  ["nom_site", "TEST_ Boutique"],
  ["numero_whatsapp", "+243970000001"],
  ["forfait_livraison_goma_cents", "5.50"],
  ["forfait_livraison_bukavu_cents", "8.25"],
  ["retrait_goma_fr", "TEST_ atelier"],
  ["plafond_fabrication", "12"],
  ["delai_paiement", "30"],
  ["frais_annulation_pass", "10"],
  ["delai_stand_heures", "48"],
  ["relances_rythme_jours", "7"],
  ["session_inactivite_heures", "5"],
];
const TRANCHES = [{ ordre: 1, libelleFr: "TEST_ Petit", libelleEn: "TEST_ Small", basCents: 0, hautCents: null }];

const page = async (reglages: ReglagesAdmin = REGLAGES) => rendre(await ReglagesSelonDroit({ reglages, tranches: TRANCHES, heros: {} as HerosAdmin }));

// Les 11 réglages de la page, groupe par groupe : [groupe, libellés].
const GROUPES: Array<[string, string[]]> = [
  [R.groupes.site, [R.nomSite.libelle, R.numeroWhatsapp.libelle, R.sessionInactivite.libelle]],
  [R.groupes.livraison, [R.forfaitGoma.libelle, R.forfaitBukavu.libelle, R.retraitFr.libelle, R.plafond.libelle]],
  [R.groupes.paiement, [R.delaiPaiement.libelle, R.fraisAnnulationPass.libelle, R.delaiStand.libelle]],
  [R.groupes.relances, [R.relancesRythme.libelle]],
];

afterEach(() => {
  vi.restoreAllMocks();
  faux.enregistrerReglage.mockReset();
});

describe("page Réglages (C2-c)", () => {
  it("titre, intro, six panneaux de groupes dans l'ordre", async () => {
    await page();
    expect(screen.getByRole("heading", { level: 1, name: R.titre })).toBeTruthy();
    expect(screen.getByText(R.intro)).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      R.groupes.site,
      R.groupes.livraison,
      R.groupes.paiement,
      R.groupes.relances,
      R.groupes.catalogue,
      R.groupes.accueil,
    ]);
  });

  it("les 11 réglages, chacun dans son groupe, avec un seul libellé visible et un seul champ portant ce nom", async () => {
    await page();
    let total = 0;
    for (const [groupe, libelles] of GROUPES) {
      const panneau = screen.getByRole("region", { name: groupe });
      for (const libelle of libelles) {
        expect(within(panneau).getAllByRole("textbox", { name: libelle })).toHaveLength(1);
        expect(screen.getAllByText(libelle, { exact: true })).toHaveLength(1);
        total += 1;
      }
    }
    expect(total).toBe(11);
    expect(document.querySelectorAll("[data-reglage]")).toHaveLength(11);
    // Le lieu de retrait en anglais n'a pas de champ (site en français uniquement).
    expect(document.querySelector('[data-reglage="retrait_goma_en"]')).toBeNull();
  });

  it.each(ATTENDUS)("ligne %s : le champ montre sa propre valeur (« %s »)", async (cle, attendu) => {
    await page(REMPLIS);
    const ligne = document.querySelector(`[data-reglage="${cle}"]`) as HTMLElement;
    expect((within(ligne).getByRole("textbox") as HTMLInputElement).value).toBe(attendu);
  });

  it("délais de remise en information dans « Livraison et retrait » ; tranches dans « Catalogue » ; héros dans « Accueil »", async () => {
    await page();
    const livraison = screen.getByRole("region", { name: R.groupes.livraison });
    expect(within(livraison).getByRole("heading", { level: 3, name: R.delais.titre })).toBeTruthy();
    expect(within(livraison).getByText(R.delais.goma)).toBeTruthy();
    expect(within(livraison).getByText(R.delais.bukavu)).toBeTruthy();
    const catalogue = screen.getByRole("region", { name: R.groupes.catalogue });
    expect(within(catalogue).getByRole("textbox", { name: "Tranche 1 : libellé" })).toBeTruthy();
    expect(within(catalogue).getByRole("button", { name: R.tranches.enregistrer })).toBeTruthy();
    expect(within(screen.getByRole("region", { name: R.groupes.accueil })).getByText("TEST_ héros")).toBeTruthy();
  });

  it("11 boutons d'enregistrement : noms accessibles distincts commençant par « Enregistrer », texte visible « Enregistrer »", async () => {
    await page();
    const boutons = [...document.querySelectorAll("[data-reglage] button")];
    expect(boutons).toHaveLength(11);
    const noms = boutons.map((b) => b.getAttribute("aria-label") ?? "");
    expect(new Set(noms).size).toBe(11);
    for (const [i, nom] of noms.entries()) {
      expect(nom.startsWith("Enregistrer ")).toBe(true);
      expect(boutons[i].textContent).toBe("Enregistrer");
    }
  });

  it("réglages vides : « Valeur à fixer » sur leur ligne et champ vide ; forfait en USD avec son unité", async () => {
    await page();
    const whatsapp = document.querySelector('[data-reglage="numero_whatsapp"]') as HTMLElement;
    expect(within(whatsapp).getByText(R.valeurAFixer)).toBeTruthy();
    expect((within(whatsapp).getByRole("textbox") as HTMLInputElement).value).toBe("");
    expect(within(document.querySelector('[data-reglage="delai_paiement"]') as HTMLElement).getByText(R.valeurAFixer)).toBeTruthy();
    expect(screen.getAllByText(R.valeurAFixer)).toHaveLength(2);
    const goma = document.querySelector('[data-reglage="forfait_livraison_goma_cents"]') as HTMLElement;
    expect((within(goma).getByRole("textbox") as HTMLInputElement).value).toBe("5.50");
    expect(within(goma).getByText("USD")).toBeTruthy();
  });

  it("une ligne modifiée : « Non enregistré » sur cette ligne seulement ; quitter par un lien demande confirmation", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    await page();
    expect(screen.queryByText(R.nonEnregistre)).toBeNull();
    await user.type(screen.getByRole("textbox", { name: R.plafond.libelle }), "0");
    const marques = screen.getAllByText(R.nonEnregistre);
    expect(marques).toHaveLength(1);
    expect(marques[0].closest("[data-reglage]")?.getAttribute("data-reglage")).toBe("plafond_fabrication");

    const lien = document.createElement("a");
    lien.href = "/fr/admin";
    lien.textContent = "TEST_ lien";
    document.body.appendChild(lien);
    const e = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    lien.dispatchEvent(e);
    expect(confirmer).toHaveBeenCalledWith(R.quitterSansEnregistrer);
    expect(e.defaultPrevented).toBe(true);
    expect((screen.getByRole("textbox", { name: R.plafond.libelle }) as HTMLInputElement).value).toBe("80");
    lien.remove();
  });

  it("une ligne enregistrée avec succès lève le garde : plus de confirmation sur un lien interne", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    faux.enregistrerReglage.mockResolvedValue({ statut: "succes", cle: "plafond_fabrication", valeur: "80" });
    const user = userEvent.setup();
    await page();
    await user.type(screen.getByRole("textbox", { name: R.plafond.libelle }), "0");
    await user.click(screen.getByRole("button", { name: R.plafond.bouton }));
    expect(await screen.findByText(R.succes)).toBeTruthy();
    expect(screen.queryByText(R.nonEnregistre)).toBeNull();

    const lien = document.createElement("a");
    lien.href = "/fr/admin";
    document.body.appendChild(lien);
    const cliquer = () => {
      const e = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
      lien.dispatchEvent(e);
      return e.defaultPrevented;
    };
    // Le garde se désarme au rendu suivant (effet React) : attendre qu'il soit levé, puis vérifier qu'aucune confirmation n'est demandée.
    await vi.waitFor(() => expect(cliquer()).toBe(false));
    confirmer.mockClear();
    expect(cliquer()).toBe(false);
    lien.remove();
    expect(confirmer).not.toHaveBeenCalled();
  });
});
