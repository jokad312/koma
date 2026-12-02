// @vitest-environment jsdom
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { rendre } from "./aides-dom";

const enregistrerReglage = vi.fn();
vi.mock("@/modules/admin/actions", () => ({
  enregistrerReglage: (...a: unknown[]) => enregistrerReglage(...a),
}));

import { FormulaireReglage } from "@/components/admin/FormulaireReglage";

beforeEach(() => {
  vi.clearAllMocks();
});

const champ = (nom: string) => screen.getByRole("textbox", { name: nom }) as HTMLInputElement;

describe("FormulaireReglage (ligne de formulaire, C2-c)", () => {
  it("valeur absente : « Valeur à fixer », champ vide, aucune valeur de repli", () => {
    rendre(<FormulaireReglage cle="numero_whatsapp" valeur={null} />);
    expect(screen.getByText("Valeur à fixer")).toBeTruthy();
    expect(champ("Numéro WhatsApp").value).toBe("");
  });

  it("valeur présente : dans le champ seulement, libellé une seule fois, ni « Valeur actuelle » ni « Non enregistré »", () => {
    rendre(<FormulaireReglage cle="nom_site" valeur="Nom de test" />);
    expect(champ("Nom du site").value).toBe("Nom de test");
    expect(screen.getAllByText("Nom du site")).toHaveLength(1);
    expect(screen.queryByText(/Valeur actuelle/)).toBeNull();
    expect(screen.queryByText("Valeur à fixer")).toBeNull();
    expect(screen.queryByText("Non enregistré")).toBeNull();
  });

  it("bouton : texte visible « Enregistrer », nom accessible propre au réglage qui commence par ce texte", () => {
    rendre(<FormulaireReglage cle="nom_site" valeur="Nom de test" />);
    const bouton = screen.getByRole("button", { name: "Enregistrer le nom du site" });
    expect(bouton.textContent).toBe("Enregistrer");
  });

  it("« Non enregistré » : présent après saisie, absent quand la saisie revient à la valeur enregistrée", async () => {
    const user = userEvent.setup();
    rendre(<FormulaireReglage cle="nom_site" valeur="Nom" />);
    await user.type(champ("Nom du site"), "X");
    expect(screen.getByText("Non enregistré")).toBeTruthy();
    await user.type(champ("Nom du site"), "{Backspace}");
    expect(screen.queryByText("Non enregistré")).toBeNull();
  });

  it("le succès n'apparaît qu'après la réponse réelle de l'action ; « Non enregistré » disparaît alors", async () => {
    let repondre: (v: unknown) => void = () => {};
    enregistrerReglage.mockImplementation(() => new Promise((resolve) => (repondre = resolve)));
    const user = userEvent.setup();
    rendre(<FormulaireReglage cle="numero_whatsapp" valeur={null} />);

    const saisi = champ("Numéro WhatsApp");
    await user.type(saisi, "+243 970 000 000");
    expect(screen.getByText("Non enregistré")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Enregistrer le numéro WhatsApp" }));

    // L'action n'a pas répondu : bouton occupé (texte visible inchangé), ni succès, ni valeur enregistrée.
    const bouton = screen.getByRole("button", { name: "Enregistrer le numéro WhatsApp" });
    expect(bouton.getAttribute("aria-busy")).toBe("true");
    expect(bouton.textContent).toBe("Enregistrer");
    expect(screen.queryByText("Réglage enregistré.")).toBeNull();
    expect(screen.getByText("Valeur à fixer")).toBeTruthy();

    await act(async () => repondre({ statut: "succes", cle: "numero_whatsapp", valeur: "+243970000000" }));
    expect(await screen.findByText("Réglage enregistré.")).toBeTruthy();
    expect(screen.queryByText("Valeur à fixer")).toBeNull();
    expect(screen.queryByText("Non enregistré")).toBeNull();
    // Le champ est resté monté (même nœud) : le focus n'est pas perdu.
    expect(champ("Numéro WhatsApp")).toBe(saisi);
    expect(champ("Numéro WhatsApp").value).toBe("+243970000000");
  });

  it("erreur de champ : message relié par aria-describedby, focus sur le champ, saisie et « Non enregistré » conservés", async () => {
    enregistrerReglage.mockResolvedValue({ statut: "erreur", cle: "numero_whatsapp", erreur: "numero_invalide", valeur: "abc" });
    const user = userEvent.setup();
    rendre(<FormulaireReglage cle="numero_whatsapp" valeur={null} />);

    await user.type(champ("Numéro WhatsApp"), "abc");
    await user.click(screen.getByRole("button", { name: "Enregistrer le numéro WhatsApp" }));

    const alerte = await screen.findByRole("alert");
    expect(document.activeElement).toBe(champ("Numéro WhatsApp"));
    expect(alerte.textContent).toBe("Le numéro doit commencer par + et contenir de 8 à 15 chiffres.");
    expect(champ("Numéro WhatsApp").getAttribute("aria-invalid")).toBe("true");
    expect(champ("Numéro WhatsApp").getAttribute("aria-describedby")).toContain(alerte.id);
    expect(champ("Numéro WhatsApp").value).toBe("abc");
    expect(screen.getByText("Non enregistré")).toBeTruthy();
    expect(screen.queryByText("Réglage enregistré.")).toBeNull();
  });

  it("échec serveur : message d'erreur, saisie conservée, aucun succès, toujours « Non enregistré »", async () => {
    enregistrerReglage.mockResolvedValue({ statut: "erreur", cle: "nom_site", erreur: "generique", valeur: "Autre nom" });
    const user = userEvent.setup();
    rendre(<FormulaireReglage cle="nom_site" valeur="Nom de test" />);

    await user.clear(champ("Nom du site"));
    await user.type(champ("Nom du site"), "Autre nom");
    await user.click(screen.getByRole("button", { name: "Enregistrer le nom du site" }));

    expect(await screen.findByText(/n'a pas pu être enregistré/)).toBeTruthy();
    expect(champ("Nom du site").value).toBe("Autre nom");
    expect(screen.queryByText("Réglage enregistré.")).toBeNull();
    expect(screen.getByText("Non enregistré")).toBeTruthy();
  });

  it("après un succès, une nouvelle saisie retire « Réglage enregistré. » et remet « Non enregistré »", async () => {
    enregistrerReglage.mockResolvedValue({ statut: "succes", cle: "nom_site", valeur: "Nom2" });
    const user = userEvent.setup();
    rendre(<FormulaireReglage cle="nom_site" valeur="Nom" />);
    await user.type(champ("Nom du site"), "2");
    await user.click(screen.getByRole("button", { name: "Enregistrer le nom du site" }));
    expect(await screen.findByText("Réglage enregistré.")).toBeTruthy();
    await user.type(champ("Nom du site"), "3");
    expect(screen.queryByText("Réglage enregistré.")).toBeNull();
    expect(screen.getByText("Non enregistré")).toBeTruthy();
  });

  it("saisie changée pendant l'envoi : gardée après la réponse, toujours « Non enregistré »", async () => {
    let repondre: (v: unknown) => void = () => {};
    enregistrerReglage.mockImplementation(() => new Promise((resolve) => (repondre = resolve)));
    const user = userEvent.setup();
    rendre(<FormulaireReglage cle="nom_site" valeur="Nom" />);
    await user.type(champ("Nom du site"), "2");
    await user.click(screen.getByRole("button", { name: "Enregistrer le nom du site" }));
    await user.type(champ("Nom du site"), "3");
    await act(async () => repondre({ statut: "succes", cle: "nom_site", valeur: "Nom2" }));
    expect(champ("Nom du site").value).toBe("Nom23");
    expect(screen.getByText("Non enregistré")).toBeTruthy();
    // Retour à la valeur enregistrée par le succès (« Nom2 ») : plus de marque.
    await user.type(champ("Nom du site"), "{Backspace}");
    expect(screen.queryByText("Non enregistré")).toBeNull();
  });

  it("pastilles reliées au champ : ordre erreur, unité, pastilles, aide", async () => {
    enregistrerReglage.mockResolvedValue({ statut: "erreur", cle: "plafond_fabrication", erreur: "plafond_invalide", valeur: "abc" });
    const user = userEvent.setup();
    rendre(<FormulaireReglage cle="plafond_fabrication" valeur={null} />);
    const plafond = champ("Plafond de fabrication");
    const textes = () => (plafond.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent);
    expect(textes()).toEqual(["pièces", "Valeur à fixer", expect.stringContaining("Nombre entier")]);
    await user.type(plafond, "abc");
    await user.click(screen.getByRole("button", { name: "Enregistrer le plafond de fabrication" }));
    await screen.findByRole("alert");
    expect(textes()).toEqual(["Le plafond doit être un nombre entier de 1 à 10000.", "pièces", "Valeur à fixer", "Non enregistré", expect.stringContaining("Nombre entier")]);
  });

  it("existe en anglais", () => {
    rendre(<FormulaireReglage cle="numero_whatsapp" valeur={null} />, "en");
    expect(screen.getByText("Value to set")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save the WhatsApp number" }).textContent).toBe("Save");
  });
});
