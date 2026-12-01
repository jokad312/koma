// @vitest-environment jsdom
// Story 8.2 : file « Galerie » de l'admin : décisions annoncées seulement après la réponse du serveur ; textes FR/EN en parité.
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../messages/fr.json";
import en from "../../messages/en.json";
import { rendre } from "./aides-dom";

const faux = vi.hoisted(() => ({ valider: vi.fn(), refuser: vi.fn(), retirer: vi.fn(), refresh: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/communaute/admin-actions", () => ({
  validerPhotoAction: (...a: unknown[]) => faux.valider(...a),
  refuserPhotoAction: (...a: unknown[]) => faux.refuser(...a),
  retirerPhotoAdminAction: (...a: unknown[]) => faux.retirer(...a),
}));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ refresh: faux.refresh }) }));

import { FilePhotos } from "@/components/admin/FilePhotos";
import type { PhotoAdmin } from "@/modules/communaute/admin-types";
import { VUES_GALERIE } from "@/modules/communaute/liste-galerie";

const G = fr.Admin.galerie;
const photo = (s: Partial<PhotoAdmin> = {}): PhotoAdmin => ({
  id: "00000000-0000-4000-8000-0000000000aa",
  statut: "en_attente",
  source: "compte",
  nomAffiche: "TEST_Pseudo",
  ville: null,
  retraitDemande: false,
  creeLe: "2026-11-09T10:00:00Z",
  accordWhatsappLe: null,
  capture: false,
  realisation: null,
  apercu: "https://TEST.invalid/a",
  ...s,
});

beforeEach(() => vi.clearAllMocks());

describe("FilePhotos", () => {
  it("photo à valider : texte alternatif, choix d'affichage ; « Valider » annonce le succès après la réponse et relit la liste", async () => {
    let terminer: (v: { ok: true }) => void = () => undefined;
    faux.valider.mockReturnValue(new Promise((r) => (terminer = r)));
    rendre(<FilePhotos photos={[photo()]} vue="a-traiter" />);
    expect(screen.getByRole("img").getAttribute("alt")).toContain("2026");
    expect(screen.getByText(G.pseudo.replace("{nom}", "TEST_Pseudo"))).toBeTruthy();
    // Sans texte alternatif : rien n'est envoyé, le champ est signalé et reçoit le focus.
    await userEvent.click(screen.getByRole("button", { name: /Valider et publier la photo/ }));
    expect(faux.valider).not.toHaveBeenCalled();
    const champFr = screen.getByLabelText(G.altSaisie.fr.libelle);
    expect(champFr.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(champFr);
    await userEvent.type(champFr, "TEST_Cosplay fr");
    // Site en français uniquement (2026-11-22) : aucun champ anglais, le serveur copie le français.
    expect(screen.queryByLabelText(G.altSaisie.en.libelle)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Valider et publier la photo/ }));
    expect(faux.valider).toHaveBeenCalledWith({ id: "00000000-0000-4000-8000-0000000000aa", altFr: "TEST_Cosplay fr", altEn: "" });
    expect(screen.queryByText(G.succes.valider)).toBeNull();
    terminer({ ok: true });
    expect(await screen.findByText(G.succes.valider)).toBeTruthy();
    expect(faux.refresh).toHaveBeenCalled();
  });

  it("refus alt_invalide du serveur : champ français signalé et focus, saisie conservée", async () => {
    faux.valider.mockResolvedValue({ ok: false, erreur: "alt_invalide" });
    rendre(<FilePhotos photos={[photo()]} vue="a-traiter" />);
    await userEvent.type(screen.getByLabelText(G.altSaisie.fr.libelle), "TEST_fr");
    await userEvent.click(screen.getByRole("button", { name: /Valider et publier la photo/ }));
    const champFr = screen.getByLabelText(G.altSaisie.fr.libelle);
    await waitFor(() => expect(champFr.getAttribute("aria-invalid")).toBe("true"));
    expect(document.activeElement).toBe(champFr);
    expect((champFr as HTMLInputElement).value).toBe("TEST_fr");
    expect(screen.queryByText(G.succes.valider)).toBeNull();
  });

  it("refus du serveur : la raison est affichée, jamais un faux succès", async () => {
    faux.valider.mockResolvedValue({ ok: false, erreur: "mineur" });
    rendre(<FilePhotos photos={[photo()]} vue="a-traiter" />);
    await userEvent.type(screen.getByLabelText(G.altSaisie.fr.libelle), "TEST_fr");
    await userEvent.click(screen.getByRole("button", { name: /Valider et publier la photo/ }));
    expect(await screen.findByText(G.erreurs.mineur)).toBeTruthy();
    expect(faux.refresh).not.toHaveBeenCalled();
  });

  it("photo publiée avec retrait demandé : signalée, seul « Retirer du mur » est proposé", async () => {
    faux.retirer.mockResolvedValue({ ok: true });
    rendre(<FilePhotos photos={[photo({ statut: "publiee", retraitDemande: true, source: "whatsapp", accordWhatsappLe: "2026-11-08", capture: true })]} vue="a-traiter" />);
    expect(screen.getByText(G.retraitDemande)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Valider/ })).toBeNull();
    // C2-a : dans la vue « À traiter », la carte porte l'étiquette de sa file.
    expect(screen.getByText(G.etiquette.retrait)).toBeTruthy();
    // Irréversible : une confirmation est demandée avant tout appel au serveur.
    await userEvent.click(screen.getByRole("button", { name: /Retirer du mur la photo/ }));
    expect(faux.retirer).not.toHaveBeenCalled();
    expect(screen.getByText(G.confirmation.retirer)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: G.confirmation.oui.retirer }));
    await waitFor(() => expect(screen.getByText(G.succes.retirer)).toBeTruthy());
    expect(faux.retirer).toHaveBeenCalledTimes(1);
  });

  it("« Refuser » puis « Annuler » : rien n'est envoyé", async () => {
    rendre(<FilePhotos photos={[photo()]} vue="a-traiter" />);
    await userEvent.click(screen.getByRole("button", { name: /Refuser la photo/ }));
    await userEvent.click(screen.getByRole("button", { name: G.confirmation.non }));
    expect(faux.refuser).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Refuser la photo/ })).toBeTruthy();
  });

  it("story 8.4 : une Réalisation porte l'étiquette « Réalisation », avec son Kit déclaré et sa preuve d'achat", () => {
    rendre(<FilePhotos photos={[photo({ realisation: { kitFr: "TEST_Kit", kitEn: null, commande: "KS-2026-000042", payeLe: "2026-11-05T10:00:00Z", rang: null } })]} vue="a-traiter" />);
    expect(screen.getByText(G.etiquette.realisation)).toBeTruthy();
    expect(screen.queryByText(G.etiquette.aValider)).toBeNull();
    expect(screen.getByText(G.realisation.kit.replace("{kit}", "TEST_Kit"))).toBeTruthy();
    expect(screen.getByText(/KS-2026-000042/)).toBeTruthy();
  });

  it("C2-a : en vue « À traiter », chaque carte porte l'étiquette de sa file (À valider, Réalisation, Retrait demandé) ; ailleurs, aucune étiquette", () => {
    const photos = [
      photo({ id: "00000000-0000-4000-8000-0000000000a1" }),
      photo({ id: "00000000-0000-4000-8000-0000000000a2", realisation: { kitFr: "TEST_Kit", kitEn: null, commande: "KS-2026-000042", payeLe: "2026-11-05T10:00:00Z", rang: null } }),
      photo({ id: "00000000-0000-4000-8000-0000000000a3", statut: "publiee", retraitDemande: true }),
    ];
    rendre(<FilePhotos photos={photos} vue="a-traiter" />);
    const cartes = within(screen.getByRole("list", { name: G.liste })).getAllByRole("listitem");
    expect(cartes).toHaveLength(3);
    expect(within(cartes[0]).getByText(G.etiquette.aValider)).toBeTruthy();
    expect(within(cartes[1]).getByText(G.etiquette.realisation)).toBeTruthy();
    expect(within(cartes[2]).getByText(G.etiquette.retrait)).toBeTruthy();
    cleanup();
    rendre(<FilePhotos photos={[photos[0]]} vue="a-valider" />);
    expect(screen.queryByText(G.etiquette.aValider)).toBeNull();
  });

  it("C2-a : actions inchangées par file : une Réalisation en attente se valide ou se refuse, une photo publiée se retire seulement", () => {
    rendre(<FilePhotos photos={[photo({ realisation: { kitFr: "TEST_Kit", kitEn: null, commande: "KS-2026-000042", payeLe: "2026-11-05T10:00:00Z", rang: null } })]} vue="realisations" />);
    const [realisation] = within(screen.getByRole("list", { name: G.liste })).getAllByRole("listitem");
    expect(within(realisation).getByRole("button", { name: /Valider et publier la photo/ })).toBeTruthy();
    expect(within(realisation).getByRole("button", { name: /Refuser la photo/ })).toBeTruthy();
    expect(within(realisation).queryByRole("button", { name: /Retirer du mur/ })).toBeNull();
    cleanup();
    rendre(<FilePhotos photos={[photo({ statut: "publiee" })]} vue="publiees" />);
    expect(screen.getByRole("button", { name: /Retirer du mur la photo/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Valider/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Refuser/ })).toBeNull();
  });

  it("C2-a : chaque pastille a son message quand sa liste est vide", () => {
    for (const vue of VUES_GALERIE) {
      rendre(<FilePhotos photos={[]} vue={vue} />);
      expect(screen.getByText(G.vide[vue])).toBeTruthy();
      expect(screen.queryByRole("list")).toBeNull();
      cleanup();
    }
    expect(new Set(VUES_GALERIE.map((v) => G.vide[v])).size).toBe(VUES_GALERIE.length);
  });

  it("textes FR et EN en parité", () => {
    const cles = (o: unknown, p = ""): string[] =>
      Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => (typeof v === "object" && v !== null ? cles(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(cles(en.Admin.galerie).sort()).toEqual(cles(fr.Admin.galerie).sort());
    expect(cles(en.Admin.taches.photos).sort()).toEqual(cles(fr.Admin.taches.photos).sort());
  });
});
