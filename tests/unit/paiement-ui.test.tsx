// @vitest-environment jsdom
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { rendre } from "./aides-dom";

const faux = vi.hoisted(() => ({
  changer: vi.fn(),
  deplacer: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: faux.refresh }) }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...reste }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...reste}>
      {children}
    </a>
  ),
}));
vi.mock("@/modules/paiement/actions", () => ({
  changerEtatPrestataireAction: (...a: unknown[]) => faux.changer(...a),
  deplacerPrestataireAction: (...a: unknown[]) => faux.deplacer(...a),
}));

import { ListePrestataires, type PrestataireAdmin } from "@/components/admin/ListePrestataires";

const base: PrestataireAdmin[] = [
  { code: "pawapay", nom: "TEST_PawaPay", type: "agregateur", mobileMoney: true, carte: false, actif: false, ordre: 1, adaptateurBranche: true, couples: [] },
  { code: "maishapay", nom: "TEST_MaishaPay", type: "agregateur", mobileMoney: true, carte: true, actif: true, ordre: 2, adaptateurBranche: true, couples: [] },
  { code: "polar", nom: "TEST_Polar", type: "carte", mobileMoney: false, carte: true, actif: false, ordre: null, adaptateurBranche: false, couples: [] },
];

beforeEach(() => {
  vi.clearAllMocks();
  faux.changer.mockResolvedValue({ ok: true });
  faux.deplacer.mockResolvedValue({ ok: true });
});

// C2-b : tableau (≥ 1024 px) et cartes (mobile) sont tous deux dans la page, l'un masqué par CSS : chaque test vise l'un ou l'autre.
const tableau = () => within(screen.getByRole("table"));
const cartes = () => within(screen.getByRole("list", { name: "Prestataires de paiement" }));
const ligne = (code: string) => within(screen.getByRole("table").querySelector(`[data-prestataire="${code}"]`) as HTMLElement);
const carte = (code: string) => within(document.querySelector(`li[data-prestataire="${code}"]`) as HTMLElement);
const COUPLE = { prestataire: "pawapay" as const, source: "TEST", etat: "confirme" as const };

describe("ListePrestataires (admin, C2-b)", () => {
  it("tableau : priorité, prestataire, moyens, couverture, état lu en base, actions ; Polar sans priorité ni couverture", () => {
    const couples = [
      { ...COUPLE, id: "c1", pays: "TZ", operateur: "TEST_a" },
      { ...COUPLE, id: "c2", pays: "KE", operateur: "TEST_b" },
      { ...COUPLE, id: "c3", pays: "UG", operateur: "TEST_c", etat: "a_verifier" as const },
    ];
    rendre(<ListePrestataires prestataires={base.map((p) => (p.code === "pawapay" ? { ...p, couples } : p))} />);
    expect(tableau().getAllByRole("columnheader").map((c) => c.textContent)).toEqual(["Priorité", "Prestataire", "Moyens", "Couverture", "État", "Actions"]);
    expect(ligne("pawapay").getByText("2 confirmés · 1 à vérifier")).toBeTruthy();
    expect(ligne("maishapay").getByText("Aucun couple")).toBeTruthy();
    expect(ligne("maishapay").getByText("Actif")).toBeTruthy();
    expect(ligne("maishapay").getByText("mobile money, carte")).toBeTruthy();
    expect(ligne("maishapay").getByText("2")).toBeTruthy();
    expect(ligne("pawapay").getByText("Désactivé")).toBeTruthy();
    expect(ligne("polar").getByText("Sans ordre de priorité").closest("[data-sans-valeur]")?.textContent).toBe("—Sans ordre de priorité");
    expect(ligne("polar").getByText("Pas de couverture : carte seulement").closest("[data-sans-valeur]")?.textContent).toBe("—Pas de couverture : carte seulement");
    // La règle de la carte est rendue par la page, à part (panneau verrouillé).
    expect(screen.queryByText("Règle de la carte (verrouillée)")).toBeNull();
  });

  it("cartes (mobile) : nom, état et les mêmes informations", () => {
    rendre(<ListePrestataires prestataires={base} />);
    expect(cartes().getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["TEST_PawaPay", "TEST_MaishaPay", "TEST_Polar"]);
    expect(carte("maishapay").getByText("Actif")).toBeTruthy();
    expect(carte("maishapay").getByText("Aucun couple")).toBeTruthy();
  });

  it("aucun prestataire : message clair, ni tableau ni cartes", () => {
    rendre(<ListePrestataires prestataires={[]} />);
    expect(screen.getByText("Aucun prestataire de paiement n'est enregistré.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("activer un Prestataire : aucune confirmation, appelle le serveur puis relit la liste", async () => {
    rendre(<ListePrestataires prestataires={base} />);
    await userEvent.click(ligne("pawapay").getByRole("button", { name: "Activer TEST_PawaPay" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(faux.changer).toHaveBeenCalledWith({ code: "pawapay", actif: true });
    await waitFor(() => expect(faux.refresh).toHaveBeenCalled());
  });

  it("désactiver : confirmation d'abord ; « Oui, désactiver » appelle l'action, puis la fenêtre se ferme et la liste est relue", async () => {
    rendre(<ListePrestataires prestataires={base} />);
    await userEvent.click(ligne("maishapay").getByRole("button", { name: "Désactiver TEST_MaishaPay" }));
    expect(faux.changer).not.toHaveBeenCalled();
    const dialogue = await screen.findByRole("dialog", { name: "Désactiver TEST_MaishaPay ?" });
    expect(within(dialogue).getByText("Les clients ne pourront plus payer par ce moyen.")).toBeTruthy();
    await userEvent.click(within(dialogue).getByRole("button", { name: "Oui, désactiver" }));
    expect(faux.changer).toHaveBeenCalledWith({ code: "maishapay", actif: false });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(faux.refresh).toHaveBeenCalled();
  });

  it("désactiver puis « Annuler » ou Échap : rien n'est appelé", async () => {
    rendre(<ListePrestataires prestataires={base} />);
    await userEvent.click(carte("maishapay").getByRole("button", { name: "Désactiver TEST_MaishaPay" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(carte("maishapay").getByRole("button", { name: "Désactiver TEST_MaishaPay" }));
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(faux.changer).not.toHaveBeenCalled();
  });

  it("un Prestataire sans adaptateur ne peut pas être activé : bouton bloqué, raison visible et reliée au bouton, aucun appel", async () => {
    rendre(<ListePrestataires prestataires={base} />);
    for (const zone of [ligne("polar"), carte("polar")]) {
      const bouton = zone.getByRole("button", { name: "Activer TEST_Polar" });
      expect(bouton.getAttribute("aria-disabled")).toBe("true");
      expect(document.getElementById(bouton.getAttribute("aria-describedby") ?? "")?.textContent).toContain("Adaptateur pas encore branché");
      await userEvent.click(bouton);
    }
    expect(faux.changer).not.toHaveBeenCalled();
  });

  it("un adaptateur écrit mais aux questions ouvertes ne peut pas être activé : la raison compte les points à trancher", async () => {
    const liste = base.map((p) => (p.code === "pawapay" ? { ...p, adaptateurBranche: false, questionsOuvertes: 7 } : p));
    rendre(<ListePrestataires prestataires={liste} />);
    const bouton = ligne("pawapay").getByRole("button", { name: "Activer TEST_PawaPay" });
    expect(bouton.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(bouton);
    expect(faux.changer).not.toHaveBeenCalled();
    expect(document.getElementById(bouton.getAttribute("aria-describedby") ?? "")?.textContent).toContain("7 points de la documentation restent à trancher");
  });

  it("accord de la raison : « 1 point … reste », « 2 points … restent »", () => {
    const avec = (n: number) => base.map((p) => (p.code === "pawapay" ? { ...p, adaptateurBranche: false, questionsOuvertes: n } : p));
    const { unmount } = rendre(<ListePrestataires prestataires={avec(1)} />);
    const raison = () => document.getElementById(ligne("pawapay").getByRole("button", { name: "Activer TEST_PawaPay" }).getAttribute("aria-describedby") ?? "")?.textContent;
    expect(raison()).toContain("1 point de la documentation reste à trancher");
    unmount();
    rendre(<ListePrestataires prestataires={avec(2)} />);
    expect(raison()).toContain("2 points de la documentation restent à trancher");
  });

  it("flèches ↑ ↓ : seulement pour les Agrégateurs ; au bord, bloquées avec leur raison annoncée ; sinon même action qu'avant", async () => {
    rendre(<ListePrestataires prestataires={base} />);
    expect(screen.queryByRole("button", { name: "Monter TEST_Polar" })).toBeNull();
    const monterPremier = ligne("pawapay").getByRole("button", { name: "Monter TEST_PawaPay" });
    expect(monterPremier.getAttribute("aria-disabled")).toBe("true");
    expect(document.getElementById(monterPremier.getAttribute("aria-describedby") ?? "")?.textContent).toContain("déjà au bord de la liste");
    await userEvent.click(monterPremier);
    expect(ligne("maishapay").getByRole("button", { name: "Descendre TEST_MaishaPay" }).getAttribute("aria-disabled")).toBe("true");
    expect(faux.deplacer).not.toHaveBeenCalled();
    await userEvent.click(ligne("maishapay").getByRole("button", { name: "Monter TEST_MaishaPay" }));
    expect(faux.deplacer).toHaveBeenCalledWith({ code: "maishapay", sens: "monter" });
    await waitFor(() => expect(faux.refresh).toHaveBeenCalled());
    await userEvent.click(carte("pawapay").getByRole("button", { name: "Descendre TEST_PawaPay" }));
    expect(faux.deplacer).toHaveBeenCalledWith({ code: "pawapay", sens: "descendre" });
  });

  it("« Couverture » sur chaque Agrégateur (pas sur Polar) vers ?couverture=<code> ; flèches et lien d'au moins 44 × 44 px", () => {
    rendre(<ListePrestataires prestataires={base} />);
    const lien = ligne("pawapay").getByRole("link", { name: "Couverture de TEST_PawaPay" });
    expect(lien.getAttribute("href")).toBe("/admin/prestataires?couverture=pawapay");
    expect(lien.textContent).toBe("Couverture");
    expect(ligne("polar").queryByRole("link")).toBeNull();
    // 44 px = --spacing-touch (globals.css) : size-touch pour les flèches, min-h-touch et min-w-touch pour le lien.
    for (const zone of [ligne("maishapay"), carte("maishapay")]) {
      const classes = zone.getByRole("link", { name: "Couverture de TEST_MaishaPay" }).className.split(" ");
      expect(classes).toEqual(expect.arrayContaining(["min-h-touch", "min-w-touch"]));
      for (const nom of ["Monter TEST_MaishaPay", "Descendre TEST_MaishaPay"]) expect(zone.getByRole("button", { name: nom }).className.split(" ")).toContain("size-touch");
    }
  });

  it("désactiver : erreur du serveur, la confirmation se ferme et l'alerte s'affiche ; la liste est relue", async () => {
    faux.changer.mockResolvedValue({ ok: false, erreur: "generique" });
    rendre(<ListePrestataires prestataires={base} />);
    await userEvent.click(ligne("maishapay").getByRole("button", { name: "Désactiver TEST_MaishaPay" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Oui, désactiver" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect((await screen.findByRole("alert")).textContent).toContain("Le changement n'a pas pu être enregistré");
    expect(faux.refresh).toHaveBeenCalled();
  });

  it("anti double envoi : pendant une action, un second clic (autre flèche, autre ligne) n'appelle rien", async () => {
    let finir: (v: { ok: true }) => void = () => undefined;
    faux.deplacer.mockReturnValue(new Promise((r) => (finir = r)));
    rendre(<ListePrestataires prestataires={base} />);
    await userEvent.click(ligne("maishapay").getByRole("button", { name: "Monter TEST_MaishaPay" }));
    await userEvent.click(ligne("pawapay").getByRole("button", { name: "Descendre TEST_PawaPay" }));
    await userEvent.click(carte("maishapay").getByRole("button", { name: "Monter TEST_MaishaPay" }));
    await userEvent.click(ligne("pawapay").getByRole("button", { name: "Activer TEST_PawaPay" }));
    expect(faux.deplacer).toHaveBeenCalledTimes(1);
    expect(faux.changer).not.toHaveBeenCalled();
    finir({ ok: true });
    await waitFor(() => expect(faux.refresh).toHaveBeenCalledTimes(1));
  });

  it("erreur du serveur : message en alerte, la liste est quand même relue", async () => {
    faux.changer.mockResolvedValue({ ok: false, erreur: "non_autorise" });
    rendre(<ListePrestataires prestataires={base} />);
    await userEvent.click(ligne("pawapay").getByRole("button", { name: "Activer TEST_PawaPay" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Tu n'as plus le droit de gérer les prestataires");
    expect(faux.refresh).toHaveBeenCalled();
  });
});
