// @vitest-environment jsdom
// C2-c : le héros (Cosplay vedette, vidéo, photo de repli) signale au garde de la page Réglages une saisie non enregistrée, comme les lignes de réglage.
// Données de test nommées TEST_ ; aucune action réelle appelée (actions remplacées par des doubles).
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rendre } from "./aides-dom";

const faux = vi.hoisted(() => ({
  choisirVedette: vi.fn(),
  modifierAltRepli: vi.fn(),
  refresh: vi.fn(),
  demanderEnvoiVideo: vi.fn(),
  finaliserVideo: vi.fn(),
  verifierVideo: vi.fn(),
  demanderEnvoiRepli: vi.fn(),
  finaliserRepli: vi.fn(),
  demarrerEnvoiBunny: vi.fn(),
  demarrerEnvoiTus: vi.fn(),
}));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ refresh: faux.refresh, push: vi.fn() }) }));
vi.mock("next/image", () => ({ default: // eslint-disable-next-line @next/next/no-img-element -- double de next/image dans un test
  ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} /> }));
vi.mock("@/modules/accueil/heros-actions", () => ({
  choisirVedette: faux.choisirVedette,
  modifierAltRepli: faux.modifierAltRepli,
  demanderEnvoiVideo: faux.demanderEnvoiVideo,
  finaliserVideo: faux.finaliserVideo,
  annulerEnvoiVideo: vi.fn(),
  supprimerVideo: vi.fn(),
  verifierVideo: faux.verifierVideo,
  demanderEnvoiRepli: faux.demanderEnvoiRepli,
  finaliserRepli: faux.finaliserRepli,
  annulerEnvoiRepli: vi.fn(),
}));
vi.mock("@/lib/bunny/envoi-tus-navigateur", () => ({ demarrerEnvoiBunny: faux.demarrerEnvoiBunny }));
vi.mock("@/lib/supabase/envoi-tus", () => ({ demarrerEnvoiTus: faux.demarrerEnvoiTus }));
vi.mock("@/lib/env", () => ({ lireEnvPublique: () => ({ NEXT_PUBLIC_SUPABASE_URL: "https://test.invalid", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "TEST_cle" }) }));

import { GardeModifications } from "@/components/admin/GardeModifications";
import { RepliHeros } from "@/components/admin/heros/RepliHeros";
import { VedetteHeros } from "@/components/admin/heros/VedetteHeros";
import { VideoHerosAdmin } from "@/components/admin/heros/VideoHerosAdmin";

// Lien interne de même origine (jsdom : http://localhost:3000).
const LIEN_INTERNE = "/fr/admin/test-garde";

const COSPLAYS = [
  { id: "00000000-0000-4000-8000-0000000000a1", titre: "TEST_ Cosplay A" },
  { id: "00000000-0000-4000-8000-0000000000a2", titre: "TEST_ Cosplay B" },
];

function page() {
  return rendre(
    <GardeModifications message="TEST_ quitter ?">
      <a href={LIEN_INTERNE}>TEST_ lien</a>
      <VedetteHeros cosplays={COSPLAYS} courant={COSPLAYS[0].id} />
      <VideoHerosAdmin videoId={null} prete={false} bunnyConfigure />
      <RepliHeros url="https://exemple.invalid/repli.webp" altFr="TEST_ texte" altEn="TEST_ text" />
    </GardeModifications>,
  );
}

function quitter() {
  const e = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
  screen.getByRole("link", { name: "TEST_ lien" }).dispatchEvent(e);
  return e.defaultPrevented;
}

afterEach(() => vi.restoreAllMocks());

describe("héros sous le garde de la page Réglages", () => {
  it("rien de modifié : aucune confirmation", () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    page();
    expect(quitter()).toBe(false);
    expect(confirmer).not.toHaveBeenCalled();
  });

  it("Cosplay vedette changé : confirmation ; après l'enregistrement réussi : plus de confirmation", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    faux.choisirVedette.mockResolvedValue({ statut: "succes" });
    const user = userEvent.setup();
    page();
    await user.selectOptions(screen.getByRole("combobox", { name: "Cosplay vedette" }), COSPLAYS[1].id);
    expect(quitter()).toBe(true);
    expect(confirmer).toHaveBeenCalledWith("TEST_ quitter ?");
    await user.click(screen.getByRole("button", { name: "Enregistrer la vedette" }));
    expect(await screen.findByText("Cosplay vedette enregistré.")).toBeTruthy();
    // Le garde se désarme au rendu suivant (effet React) : attendre qu'il soit levé.
    await vi.waitFor(() => expect(quitter()).toBe(false));
    confirmer.mockClear();
    expect(quitter()).toBe(false);
    expect(confirmer).not.toHaveBeenCalled();
  });

  it("texte alternatif de la photo de repli changé : confirmation ; après la correction réussie : plus de confirmation", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    faux.modifierAltRepli.mockResolvedValue({ statut: "succes" });
    const user = userEvent.setup();
    page();
    await user.type(screen.getByRole("textbox", { name: "Texte alternatif" }), " modifié");
    expect(quitter()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Corriger le texte alternatif" }));
    expect(await screen.findByText("Texte alternatif enregistré.")).toBeTruthy();
    // Le garde se désarme au rendu suivant (effet React) : attendre qu'il soit levé.
    await vi.waitFor(() => expect(quitter()).toBe(false));
    confirmer.mockClear();
    expect(quitter()).toBe(false);
    expect(confirmer).not.toHaveBeenCalled();
  });

  it("fichier vidéo ou photo choisi mais pas envoyé : confirmation", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    page();
    await user.upload(screen.getByLabelText("Fichier vidéo"), new File(["x"], "TEST_.mp4", { type: "video/mp4" }));
    expect(quitter()).toBe(true);
    expect(confirmer).toHaveBeenCalledTimes(1);
  });

  it("photo de repli choisie mais pas envoyée : confirmation", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    page();
    await user.upload(screen.getByLabelText("Fichier de la photo"), new File(["x"], "TEST_.webp", { type: "image/webp" }));
    expect(quitter()).toBe(true);
  });

  it("photo de repli choisie puis envoyée avec succès : plus de confirmation", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    faux.demanderEnvoiRepli.mockResolvedValue({ statut: "succes", objet: "TEST_objet", jeton: "TEST_jeton" });
    faux.demarrerEnvoiTus.mockResolvedValue({ terminer: Promise.resolve(), annuler: vi.fn() });
    faux.finaliserRepli.mockResolvedValue({ statut: "succes" });
    const user = userEvent.setup();
    page();
    await user.upload(screen.getByLabelText("Fichier de la photo"), new File(["x"], "TEST_.webp", { type: "image/webp" }));
    expect(quitter()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Remplacer la photo" }));
    await vi.waitFor(() => expect(faux.finaliserRepli).toHaveBeenCalled());
    await vi.waitFor(() => expect(faux.refresh).toHaveBeenCalled());
    // Le garde se désarme au rendu suivant (effet React) : attendre qu'il soit levé, puis vérifier qu'aucune confirmation n'est demandée.
    await vi.waitFor(() => expect(quitter()).toBe(false));
    confirmer.mockClear();
    expect(quitter()).toBe(false);
    expect(confirmer).not.toHaveBeenCalled();
  });

  it("vidéo choisie puis envoyée avec succès : plus de confirmation", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    faux.demanderEnvoiVideo.mockResolvedValue({ statut: "succes", envoi: { videoId: "TEST_video" } });
    faux.demarrerEnvoiBunny.mockResolvedValue({ terminer: Promise.resolve(), annuler: vi.fn() });
    faux.finaliserVideo.mockResolvedValue({ statut: "succes" });
    faux.verifierVideo.mockResolvedValue({ statut: "erreur", erreur: "generique" });
    const user = userEvent.setup();
    page();
    await user.upload(screen.getByLabelText("Fichier vidéo"), new File(["x"], "TEST_.mp4", { type: "video/mp4" }));
    expect(quitter()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Envoyer la vidéo" }));
    expect(await screen.findByText("Vidéo envoyée. L'encodage peut prendre quelques minutes.")).toBeTruthy();
    // Même attente : le garde se désarme au rendu suivant.
    await vi.waitFor(() => expect(quitter()).toBe(false));
    confirmer.mockClear();
    expect(quitter()).toBe(false);
    expect(confirmer).not.toHaveBeenCalled();
  });
});
