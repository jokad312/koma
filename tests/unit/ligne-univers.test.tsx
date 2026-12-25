// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { rendre } from "./aides-dom";

const faux = vi.hoisted(() => ({ renommerUnivers: vi.fn(), refresh: vi.fn() }));
vi.mock("@/modules/catalogue/actions", () => ({ renommerUnivers: faux.renommerUnivers }));
vi.mock("next/navigation", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/navigation")>()), useRouter: () => ({ refresh: faux.refresh }) }));

import { LigneUnivers } from "@/components/admin/LigneUnivers";

beforeEach(() => vi.clearAllMocks());
const ligne = <LigneUnivers id="TEST_univers-1" nomFr="Ancien" libelle="Ancien" />;

describe("LigneUnivers", () => {
  it("renomme après la réponse réelle, relit la liste et rend le focus au bouton", async () => {
    faux.renommerUnivers.mockResolvedValue({ statut: "succes" });
    const user = userEvent.setup();
    rendre(<ul>{ligne}</ul>);
    await user.click(screen.getByRole("button", { name: "Renommer Ancien" }));
    const champ = screen.getByLabelText("Nouveau nom de Ancien") as HTMLInputElement;
    expect(document.activeElement).toBe(champ);
    expect(champ.value).toBe("Ancien");
    await user.clear(champ);
    await user.type(champ, "Nouveau");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Univers renommé.")).toBeTruthy();
    expect(faux.renommerUnivers).toHaveBeenCalledWith({ id: "TEST_univers-1", nomFr: "Nouveau" });
    expect(faux.refresh).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Renommer Ancien" }));
  });

  it("refus et panne réseau : message, saisie conservée, aucun succès ; Annuler ne change rien", async () => {
    faux.renommerUnivers.mockResolvedValueOnce({ statut: "erreur", erreur: "univers_existe" }).mockRejectedValueOnce(new Error("TEST_reseau"));
    const user = userEvent.setup();
    rendre(<ul>{ligne}</ul>);
    await user.click(screen.getByRole("button", { name: "Renommer Ancien" }));
    await user.type(screen.getByLabelText("Nouveau nom de Ancien"), " 2");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Un univers porte déjà ce nom.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText(/n'a pas pu être renommé/)).toBeTruthy();
    expect((screen.getByLabelText("Nouveau nom de Ancien") as HTMLInputElement).value).toBe("Ancien 2");
    expect(screen.queryByText("Univers renommé.")).toBeNull();
    expect(faux.refresh).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    expect(screen.getByText("Ancien")).toBeTruthy();
  });
});
