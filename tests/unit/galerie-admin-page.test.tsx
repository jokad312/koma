// @vitest-environment jsdom
// C2-a : page Galerie de l'admin dans le modèle C (compteurs, pastilles « À traiter » par défaut, grille, pagination de 20, fenêtre de dépôt,
// panneau des Pass offerts réservé à evenements.gerer). Données de test nommées TEST_ : jamais utilisées hors des tests.
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../messages/fr.json";
import { rendre } from "./aides-dom";

const faux = vi.hoisted(() => ({ exigerAdminPage: vi.fn(), lire: vi.fn(), lirePass: vi.fn(), push: vi.fn(), demander: vi.fn(), deposer: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...reste }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...reste}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: faux.push, refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/droits", async () => ({ exigerAdminPage: faux.exigerAdminPage, droitAutorise: (await import("@/lib/auth/matrice-droits")).droitAutorise }));
vi.mock("@/modules/communaute/admin-dependances", () => ({ dependancesGalerie: () => ({}) }));
vi.mock("@/modules/communaute/admin-service", () => ({ lirePhotosAdmin: faux.lire }));
vi.mock("@/modules/communaute/pass-offert-dependances", () => ({ lireOptionsPassOffert: faux.lirePass }));
vi.mock("@/modules/communaute/pass-offert-actions", () => ({ attribuerPassOffertAction: vi.fn() }));
vi.mock("@/modules/communaute/admin-actions", () => ({
  validerPhotoAction: vi.fn(),
  refuserPhotoAction: vi.fn(),
  retirerPhotoAdminAction: vi.fn(),
  demanderEnvoiDepotAction: faux.demander,
  deposerPhotoWhatsappAction: faux.deposer,
}));
// Envoi du fichier : aucun réseau dans les tests, l'envoi se termine tout de suite.
vi.mock("@/lib/supabase/envoi-tus", () => ({ demarrerEnvoiTus: async () => ({ terminer: Promise.resolve() }) }));
vi.mock("@/lib/env", () => ({ lireEnvPublique: () => ({ NEXT_PUBLIC_SUPABASE_URL: "https://TEST.invalid", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "TEST_cle" }) }));
vi.mock("@/components/admin/CoqueAdmin", () => ({ CoqueAdmin: ({ children }: { children: React.ReactNode }) => <div data-coque-admin="">{children}</div> }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (espace: string) => (await import("next-intl")).createTranslator({ locale: "fr", messages: fr, namespace: espace as "Admin.galerie" }),
}));

import { GalerieSelonDroit } from "@/components/admin/GalerieSelonDroit";
import type { PhotoAdmin } from "@/modules/communaute/admin-types";
import { adresseGalerie, compterFiles, pageGalerieValide, paginerPhotos, photosDeLaVue, vueGalerieValide } from "@/modules/communaute/liste-galerie";

const G = fr.Admin.galerie;
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const photo = (n: number, s: Partial<PhotoAdmin> = {}): PhotoAdmin => ({
  id: uuid(n),
  statut: "en_attente",
  source: "compte",
  nomAffiche: `TEST_Pseudo ${n}`,
  ville: null,
  retraitDemande: false,
  creeLe: "2026-11-09T10:00:00Z",
  accordWhatsappLe: null,
  capture: false,
  realisation: null,
  apercu: null,
  ...s,
});
const REALISATION = { kitFr: "TEST_Kit", kitEn: null, commande: "KS-2026-000042", payeLe: "2026-11-05T10:00:00Z", rang: null };
// Une photo de chaque file, plus une Réalisation validée (publiée, rang 3).
const MELANGE: PhotoAdmin[] = [
  photo(1, { statut: "publiee" }),
  photo(2, { statut: "publiee", retraitDemande: true }),
  photo(3, { realisation: REALISATION }),
  photo(4),
  photo(5, { statut: "publiee", realisation: { ...REALISATION, rang: 3 } }),
];
const PASS = { evenements: [], attributions: [] };
const ADMIN = { compteId: "c", auteur: { type: "compte", id: "c", role: "admin" } };
const ASSISTANT = { compteId: "c", auteur: { type: "compte", id: "c", role: "assistant" } };

const page = async (recherche: Record<string, string> = {}) => rendre(await GalerieSelonDroit({ locale: "fr", recherche }));
const cartes = () => within(screen.getByRole("list", { name: G.liste })).getAllByRole("listitem");

beforeEach(() => {
  vi.clearAllMocks();
  faux.exigerAdminPage.mockResolvedValue(ADMIN);
  faux.lire.mockResolvedValue({ ok: true, photos: MELANGE });
  faux.lirePass.mockResolvedValue(PASS);
});

describe("page Galerie (C2-a)", () => {
  it("exige galerie.valider sur la page avant toute lecture ; droit refusé : rien n'est lu", async () => {
    await page();
    expect(faux.exigerAdminPage).toHaveBeenCalledWith("fr", "/admin/galerie", "galerie.valider");
    faux.exigerAdminPage.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    faux.lire.mockClear();
    faux.lirePass.mockClear();
    await expect(GalerieSelonDroit({ locale: "fr" })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(faux.lire).not.toHaveBeenCalled();
    expect(faux.lirePass).not.toHaveBeenCalled();
  });

  it("en-tête : titre et « Déposer une photo » vers ?deposer=1 ; 4 cartes de chiffres", async () => {
    await page();
    expect(screen.getByRole("heading", { level: 1, name: G.titre })).toBeTruthy();
    expect(screen.getByRole("link", { name: G.deposerPhoto }).getAttribute("href")).toBe("/admin/galerie?deposer=1");
    const chiffres = within(screen.getByRole("region", { name: G.chiffres.libelle })).getAllByRole("listitem");
    // Libellé puis chiffre pour le lecteur d'écran (le chiffre est au-dessus à l'écran).
    expect(chiffres.map((c) => c.textContent)).toEqual([`${G.chiffres.aValider}1`, `${G.chiffres.realisations}1`, `${G.chiffres.retraits}1`, `${G.chiffres.publiees}2`]);
  });

  it("vue par défaut « À traiter » (pastille courante) : à valider, Réalisations et retraits, dans cet ordre, avec leur étiquette", async () => {
    await page();
    const pastilles = within(screen.getByRole("list", { name: G.vues.libelle })).getAllByRole("link");
    expect(pastilles.map((p) => p.textContent)).toEqual([G.vues["a-traiter"], G.vues["a-valider"], G.vues.realisations, G.vues.retraits, G.vues.publiees]);
    expect(pastilles[0].getAttribute("aria-current")).toBe("true");
    expect(pastilles[0].getAttribute("href")).toBe("/admin/galerie");
    expect(pastilles[4].getAttribute("href")).toBe("/admin/galerie?vue=publiees");
    expect(cartes().map((c) => within(c).getByText(/^(À valider|Réalisation|Retrait demandé)$/).textContent)).toEqual([G.etiquette.aValider, G.etiquette.realisation, G.etiquette.retrait]);
  });

  it("pastille « Publiées » : seules les photos publiées sans retrait ; valeur inconnue : « À traiter »", async () => {
    await page({ vue: "publiees" });
    expect(cartes()).toHaveLength(2);
    expect(screen.getByRole("link", { name: G.vues.publiees }).getAttribute("aria-current")).toBe("true");
    expect(within(screen.getByRole("list", { name: G.liste })).queryByText(G.etiquette.aValider)).toBeNull();
    cleanup();
    await page({ vue: "TEST_inconnue" });
    expect(screen.getByRole("link", { name: G.vues["a-traiter"] }).getAttribute("aria-current")).toBe("true");
    expect(cartes()).toHaveLength(3);
  });

  it("liste vide : le message propre à la pastille", async () => {
    faux.lire.mockResolvedValue({ ok: true, photos: [photo(1, { statut: "publiee" })] });
    await page({ vue: "retraits" });
    expect(screen.getByText(G.vide.retraits)).toBeTruthy();
    expect(screen.queryByRole("list", { name: G.liste })).toBeNull();
  });

  it("plus de 20 photos : pagination de 20, vue gardée ; page hors limites ramenée à la dernière", async () => {
    faux.lire.mockResolvedValue({ ok: true, photos: Array.from({ length: 25 }, (_, i) => photo(100 + i, { statut: "publiee" })) });
    await page({ vue: "publiees" });
    expect(cartes()).toHaveLength(20);
    expect(screen.getByRole("link", { name: fr.Admin.ui.suivante }).getAttribute("href")).toBe("/admin/galerie?vue=publiees&page=2");
    cleanup();
    await page({ vue: "publiees", page: "9" });
    expect(cartes()).toHaveLength(5);
    expect(screen.getByRole("link", { name: fr.Admin.ui.precedente }).getAttribute("href")).toBe("/admin/galerie?vue=publiees");
    cleanup();
    // 20 photos ou moins : aucune pagination.
    faux.lire.mockResolvedValue({ ok: true, photos: Array.from({ length: 20 }, (_, i) => photo(100 + i, { statut: "publiee" })) });
    await page({ vue: "publiees" });
    expect(screen.queryByRole("navigation", { name: fr.Admin.ui.pagination })).toBeNull();
  });

  it("lecture impossible : message d'erreur, ni compteurs ni faux zéro", async () => {
    faux.lire.mockResolvedValue({ ok: false, erreur: "generique" });
    await page();
    expect(screen.getByText(G.erreurLecture)).toBeTruthy();
    expect(screen.queryByRole("region", { name: G.chiffres.libelle })).toBeNull();
  });

  it("?deposer=1 : fenêtre « Déposer une photo reçue par WhatsApp » avec le formulaire, sans la liste ; × ramène à la liste avec sa vue", async () => {
    await page({ deposer: "1", vue: "publiees" });
    const fenetre = screen.getByRole("region", { name: G.depot.titre });
    expect(within(fenetre).getByRole("button", { name: G.depot.deposer })).toBeTruthy();
    // Le titre n'est pas répété dans la fenêtre.
    expect(within(fenetre).getAllByRole("heading")).toHaveLength(1);
    expect(within(fenetre).getByRole("link", { name: fr.Admin.ui.fermer }).getAttribute("href")).toBe("/admin/galerie?vue=publiees");
    expect(screen.queryByRole("list", { name: G.liste })).toBeNull();
  });

  it("Pass offerts : panneau sous la liste avec evenements.gerer (Admin), une entrée par Réalisation validée", async () => {
    await page();
    const panneau = screen.getByRole("region", { name: G.passOffertPanneau.titre });
    expect(within(panneau).getByText(G.passOffertPanneau.photo.replace("{rang}", "3").replace("{kit}", "TEST_Kit"))).toBeTruthy();
    expect(within(panneau).getAllByRole("listitem")).toHaveLength(1);
    // Placé après le panneau de la liste.
    const liste = screen.getByRole("list", { name: G.liste });
    expect(liste.compareDocumentPosition(panneau) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("Pass offerts : une Réalisation validée dont le retrait est demandé reste dans le panneau (comme avant C2-a)", async () => {
    faux.lire.mockResolvedValue({ ok: true, photos: [...MELANGE, photo(6, { statut: "publiee", retraitDemande: true, realisation: { ...REALISATION, rang: 4 } })] });
    await page();
    const panneau = screen.getByRole("region", { name: G.passOffertPanneau.titre });
    expect(within(panneau).getAllByRole("listitem")).toHaveLength(2);
    expect(within(panneau).getByText(G.passOffertPanneau.photo.replace("{rang}", "4").replace("{kit}", "TEST_Kit"))).toBeTruthy();
  });

  it("Pass offerts : options illisibles, le panneau seul est masqué, la liste reste", async () => {
    faux.lirePass.mockRejectedValue(new Error("TEST_lecture"));
    const erreur = vi.spyOn(console, "error").mockImplementation(() => {});
    await page();
    expect(screen.queryByRole("region", { name: G.passOffertPanneau.titre })).toBeNull();
    expect(cartes()).toHaveLength(3);
    erreur.mockRestore();
  });

  it("Pass offerts : absent sans evenements.gerer (Assistant), rien n'est lu", async () => {
    faux.exigerAdminPage.mockResolvedValue(ASSISTANT);
    await page();
    expect(screen.queryByRole("region", { name: G.passOffertPanneau.titre })).toBeNull();
    expect(faux.lirePass).not.toHaveBeenCalled();
    expect(cartes()).toHaveLength(3);
  });
});

describe("fenêtre de dépôt (C2-a)", () => {
  const D = G.depot;
  async function remplirEtDeposer() {
    const fenetre = document.querySelector("[data-fenetre-formulaire]") as HTMLElement;
    await userEvent.upload(within(fenetre).getByLabelText(D.photo), new File(["TEST"], "TEST.jpg", { type: "image/jpeg" }));
    await userEvent.click(within(fenetre).getByRole("checkbox", { name: D.accordRecu }));
    await userEvent.click(within(fenetre).getByRole("checkbox", { name: D.majeur }));
    await userEvent.click(within(fenetre).getByRole("button", { name: D.deposer }));
    return fenetre;
  }

  it("dépôt réussi : succès annoncé après la réponse du serveur ; Échap revient à la liste sans « Quitter sans enregistrer ? »", async () => {
    faux.demander.mockResolvedValue({ ok: true, objet: "envois-admin/TEST.jpg", jeton: "TEST_jeton" });
    faux.deposer.mockResolvedValue({ ok: true });
    await page({ deposer: "1" });
    const fenetre = await remplirEtDeposer();
    await waitFor(() => expect(within(fenetre).getByText(D.succes)).toBeTruthy());
    expect(faux.deposer).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(faux.push).toHaveBeenCalledWith("/admin/galerie"));
    expect(screen.queryByRole("dialog", { name: fr.Admin.ui.quitter.titre })).toBeNull();
  }, 20_000);

  it("dépôt refusé par le serveur : la saisie reste protégée, Échap demande « Quitter sans enregistrer ? »", async () => {
    faux.demander.mockResolvedValue({ ok: true, objet: "envois-admin/TEST.jpg", jeton: "TEST_jeton" });
    faux.deposer.mockResolvedValue({ ok: false, erreur: "generique" });
    await page({ deposer: "1" });
    const fenetre = await remplirEtDeposer();
    await waitFor(() => expect(within(fenetre).getByText(G.erreurs.generique)).toBeTruthy());
    await userEvent.keyboard("{Escape}");
    expect(await screen.findByRole("dialog", { name: fr.Admin.ui.quitter.titre })).toBeTruthy();
    expect(faux.push).not.toHaveBeenCalled();
  }, 20_000);

  it("pendant l'envoi : Échap ne ferme pas la fenêtre", async () => {
    let finir: (v: { ok: true }) => void = () => undefined;
    faux.demander.mockResolvedValue({ ok: true, objet: "envois-admin/TEST.jpg", jeton: "TEST_jeton" });
    faux.deposer.mockReturnValue(new Promise((r) => (finir = r)));
    await page({ deposer: "1" });
    const fenetre = await remplirEtDeposer();
    await waitFor(() => expect(faux.deposer).toHaveBeenCalled());
    await userEvent.keyboard("{Escape}");
    expect(faux.push).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: fr.Admin.ui.quitter.titre })).toBeNull();
    finir({ ok: true });
    await waitFor(() => expect(within(fenetre).getByText(D.succes)).toBeTruthy());
  }, 20_000);

  it("champs fichier en français : bouton « Choisir une photo », nom du fichier choisi, même accept, atteignables au clavier ; titre sur toute la largeur", async () => {
    faux.demander.mockResolvedValue({ ok: true, objet: "envois-admin/TEST.jpg", jeton: "TEST_jeton" });
    faux.deposer.mockResolvedValue({ ok: true });
    await page({ deposer: "1" });
    const fenetre = document.querySelector("[data-fenetre-formulaire]") as HTMLElement;
    const titre = within(fenetre).getByRole("heading", { level: 1, name: D.titre });
    expect(titre.className).toContain("flex-1");
    expect(titre.className).not.toContain("max-w-[12ch]");
    // Deux champs (photo et capture), chacun avec son bouton visible en français ; aucun rendu natif visible.
    const boutons = within(fenetre).getAllByText(D.choisirPhoto);
    expect(boutons).toHaveLength(2);
    expect(within(fenetre).getAllByText(D.aucunePhoto)).toHaveLength(2);
    const photo = within(fenetre).getByLabelText(D.photo) as HTMLInputElement;
    const capture = within(fenetre).getByLabelText(D.capture) as HTMLInputElement;
    for (const champ of [photo, capture]) {
      expect(champ.type).toBe("file");
      expect(champ.accept).toBe("image/jpeg,image/png,image/webp");
      expect(champ.className).toContain("sr-only");
      expect(champ.tabIndex).not.toBe(-1);
      expect((boutons.find((b) => b.getAttribute("for") === champ.id))).toBeTruthy();
    }
    // Au clavier : le champ reçoit le focus ; le nom choisi est annoncé avec le champ.
    photo.focus();
    expect(document.activeElement).toBe(photo);
    await userEvent.upload(photo, new File(["TEST"], "TEST_photo.jpg", { type: "image/jpeg" }));
    const nom = within(fenetre).getByText(D.photoChoisie.replace("{nom}", "TEST_photo.jpg"));
    expect(photo.getAttribute("aria-describedby")?.split(" ")).toContain(nom.id);
    expect(within(fenetre).getAllByText(D.aucunePhoto)).toHaveLength(1);
    // Après un dépôt réussi, les noms sont effacés avec le reste du formulaire.
    await userEvent.click(within(fenetre).getByRole("checkbox", { name: D.accordRecu }));
    await userEvent.click(within(fenetre).getByRole("checkbox", { name: D.majeur }));
    await userEvent.click(within(fenetre).getByRole("button", { name: D.deposer }));
    await waitFor(() => expect(within(fenetre).getByText(D.succes)).toBeTruthy());
    expect(within(fenetre).getAllByText(D.aucunePhoto)).toHaveLength(2);
  }, 20_000);

  it("paramètre répété : ?deposer=1&deposer=1 ouvre la fenêtre", async () => {
    rendre(await GalerieSelonDroit({ locale: "fr", recherche: { deposer: ["1", "1"] } }));
    expect(document.querySelector("[data-fenetre-formulaire]")).not.toBeNull();
  });
});

describe("liste de la Galerie (fonctions pures)", () => {
  it("vue et page lues dans l'adresse", () => {
    expect(vueGalerieValide(undefined)).toBe("a-traiter");
    expect(vueGalerieValide(["publiees"])).toBe("publiees");
    expect(vueGalerieValide("TEST_x")).toBe("a-traiter");
    expect(pageGalerieValide("3")).toBe(3);
    expect(pageGalerieValide("-1")).toBe(1);
    expect(pageGalerieValide("1.5")).toBe(1);
  });

  it("files, compteurs, pagination et adresses", () => {
    expect(compterFiles(MELANGE)).toEqual({ "a-valider": 1, realisations: 1, retraits: 1, publiees: 2 });
    expect(photosDeLaVue(MELANGE, "a-traiter").map((p) => p.id)).toEqual([uuid(4), uuid(3), uuid(2)]);
    expect(paginerPhotos(Array.from({ length: 41 }), 3)).toMatchObject({ page: 3, pages: 3 });
    expect(paginerPhotos([], 5)).toMatchObject({ page: 1, pages: 1, lignes: [] });
    expect(adresseGalerie({ vue: "a-traiter", page: 1 })).toBe("/admin/galerie");
    expect(adresseGalerie({ vue: "retraits", page: 2 }, { deposer: true })).toBe("/admin/galerie?vue=retraits&page=2&deposer=1");
  });
});
