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
    await user.click(screen.getByRole("button", { name: "Enregistrer le Cosplay vedette" }));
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

// C2-d : panneau « Accueil » harmonisé avec les réglages (champ fichier français, ligne du Cosplay vedette, un seul bouton rouge par éditeur).
describe("héros : apparence des réglages (C2-d)", () => {
  const rouges = (racine: HTMLElement) => [...racine.querySelectorAll("button")].filter((b) => b.className.split(" ").includes("bg-primary"));

  it("vidéo et photo : bouton « Choisir … », « Aucune … choisie » au départ, nom du fichier affiché et annoncé après le choix ; aucun champ natif visible", async () => {
    const user = userEvent.setup();
    page();
    expect(screen.getByText("Aucune vidéo choisie")).toBeTruthy();
    expect(screen.getByText("Aucune photo choisie")).toBeTruthy();
    const video = screen.getByLabelText("Fichier vidéo") as HTMLInputElement;
    const photo = screen.getByLabelText("Fichier de la photo") as HTMLInputElement;
    for (const [champ, bouton] of [
      [video, "Choisir une vidéo"],
      [photo, "Choisir une photo"],
    ] as const) {
      expect(champ.type).toBe("file");
      expect(champ.className).toContain("sr-only");
      expect(screen.getByText(bouton).getAttribute("for")).toBe(champ.id);
    }
    expect(video.accept).toBe("video/mp4,video/quicktime,video/webm");
    expect(photo.accept).toBe("image/jpeg,image/png,image/webp");

    await user.upload(video, new File(["x"], "TEST_heros.mp4", { type: "video/mp4" }));
    const nomVideo = screen.getByText("Vidéo choisie : TEST_heros.mp4");
    expect(video.getAttribute("aria-describedby")?.split(" ")).toContain(nomVideo.id);
    expect(screen.queryByText("Aucune vidéo choisie")).toBeNull();

    await user.upload(photo, new File(["x"], "TEST_repli.webp", { type: "image/webp" }));
    const nomPhoto = screen.getByText("Photo choisie : TEST_repli.webp");
    expect(photo.getAttribute("aria-describedby")?.split(" ")).toContain(nomPhoto.id);
  });

  it("envoi sans fichier : erreur affichée sous le champ, reliée et marquée invalide", async () => {
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "Envoyer la vidéo" }));
    const video = screen.getByLabelText("Fichier vidéo");
    const erreur = screen.getByText("Choisis un fichier à envoyer.");
    expect(video.getAttribute("aria-invalid")).toBe("true");
    expect(video.getAttribute("aria-describedby")?.split(" ")[0]).toBe(erreur.id);

    await user.click(screen.getByRole("button", { name: "Remplacer la photo" }));
    const photo = screen.getByLabelText("Fichier de la photo");
    expect(photo.getAttribute("aria-invalid")).toBe("true");
    const idErreurPhoto = photo.getAttribute("aria-describedby")?.split(" ")[0] ?? "";
    expect(document.getElementById(idErreurPhoto)?.textContent).toBe("Choisis un fichier à envoyer.");
  });

  it("vidéo : erreur de fichier puis choix d'un nouveau fichier : erreur effacée, champ plus invalide", async () => {
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "Envoyer la vidéo" }));
    const video = screen.getByLabelText("Fichier vidéo");
    expect(video.getAttribute("aria-invalid")).toBe("true");
    await user.upload(video, new File(["x"], "TEST_.mp4", { type: "video/mp4" }));
    expect(video.getAttribute("aria-invalid")).toBeNull();
    expect(screen.queryByText("Choisis un fichier à envoyer.")).toBeNull();
  });

  it("photo : erreur de fichier puis choix d'un nouveau fichier : erreur effacée, champ plus invalide", async () => {
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "Remplacer la photo" }));
    const photo = screen.getByLabelText("Fichier de la photo");
    expect(photo.getAttribute("aria-invalid")).toBe("true");
    await user.upload(photo, new File(["x"], "TEST_.webp", { type: "image/webp" }));
    expect(photo.getAttribute("aria-invalid")).toBeNull();
    expect(screen.queryByText("Choisis un fichier à envoyer.")).toBeNull();
  });

  it("vidéo : échec de l'envoi (erreur hors fichier) : message sous le formulaire, champ non invalide et non relié au message", async () => {
    faux.demanderEnvoiVideo.mockResolvedValue({ statut: "succes", envoi: { videoId: "TEST_video" } });
    const rejet = Promise.reject(new Error("TEST_ échec"));
    rejet.catch(() => {});
    faux.demarrerEnvoiBunny.mockResolvedValue({ terminer: rejet, annuler: vi.fn() });
    const user = userEvent.setup();
    page();
    const video = screen.getByLabelText("Fichier vidéo");
    await user.upload(video, new File(["x"], "TEST_.mp4", { type: "video/mp4" }));
    await user.click(screen.getByRole("button", { name: "Envoyer la vidéo" }));
    const message = await screen.findByText("L'envoi a échoué. Réessaie.");
    expect(video.getAttribute("aria-invalid")).toBeNull();
    const decrit = video.getAttribute("aria-describedby")?.split(" ") ?? [];
    for (let e: HTMLElement | null = message; e; e = e.parentElement) if (e.id) expect(decrit).not.toContain(e.id);
  });

  it("Cosplay vedette : erreur reliée à la liste et liste marquée invalide", async () => {
    faux.choisirVedette.mockResolvedValue({ statut: "erreur", erreur: "vedette_invalide" });
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "Enregistrer le Cosplay vedette" }));
    const message = await screen.findByText("Ce cosplay n'est pas publié. Choisis un cosplay publié.");
    const liste = screen.getByRole("combobox", { name: "Cosplay vedette" });
    expect(liste.getAttribute("aria-invalid")).toBe("true");
    const idErreur = liste.getAttribute("aria-describedby")?.split(" ")[0] ?? "";
    expect(document.getElementById(idErreur)?.contains(message)).toBe(true);
  });

  it("Cosplay vedette : libellé visible une seule fois, liste au style des champs, bouton discret « Enregistrer » au nom accessible précis", () => {
    page();
    expect(screen.getAllByText("Cosplay vedette")).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Cosplay vedette" })).toBeNull();
    const liste = screen.getByRole("combobox", { name: "Cosplay vedette" });
    for (const c of ["appearance-none", "rounded-md", "border-border-field", "bg-surface", "t-body", "min-h-touch"]) expect(liste.className.split(" ")).toContain(c);
    // Chevron décoratif, caché aux lecteurs d'écran.
    const chevron = liste.parentElement?.querySelector("svg");
    expect(chevron?.getAttribute("aria-hidden")).toBe("true");
    const bouton = screen.getByRole("button", { name: "Enregistrer le Cosplay vedette" });
    expect(bouton.textContent).toBe("Enregistrer");
    expect(bouton.className.split(" ")).not.toContain("bg-primary");
    expect(bouton.className.split(" ")).toContain("border-border-field");
  });

  it("un seul bouton rouge dans la vidéo et dans la photo ; aucun pour le Cosplay vedette", () => {
    const { container } = page();
    const [video, photo] = [...container.querySelectorAll("section")];
    expect(rouges(video).map((b) => b.textContent)).toEqual(["Envoyer la vidéo"]);
    expect(rouges(photo).map((b) => b.textContent)).toEqual(["Remplacer la photo"]);
    expect(rouges(container as HTMLElement)).toHaveLength(2);
  });

  it("titres « Vidéo du héros » et « Photo de repli » au style de « Tranches de prix »", () => {
    page();
    for (const nom of ["Vidéo du héros", "Photo de repli"]) expect(screen.getByRole("heading", { level: 3, name: nom }).className).toBe("t-label");
  });
});
