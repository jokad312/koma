// @vitest-environment jsdom
// C2-c (ajout 1) : garde de la page Réglages. Données de test nommées TEST_.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GardeModifications, useSignalerModification } from "@/components/admin/GardeModifications";
import { rendre } from "./aides-dom";

// Lien interne de même origine (jsdom : http://localhost:3000).
const LIEN_INTERNE = "/fr/admin/test-garde";

function Element({ nom }: { nom: string }) {
  const [modifie, setModifie] = useState(false);
  useSignalerModification(modifie);
  return (
    <button type="button" onClick={() => setModifie((m) => !m)}>
      {nom}
    </button>
  );
}

const envoiDeconnexion = vi.fn();

function page() {
  return rendre(
    <GardeModifications message="TEST_ quitter sans enregistrer ?">
      <a href={LIEN_INTERNE}>TEST_ interne</a>
      <a href={LIEN_INTERNE} target="_blank">
        TEST_ nouvel onglet
      </a>
      <a href="https://exemple.invalid/">TEST_ externe</a>
      <a href="#contenu">TEST_ ancre</a>
      <a href={window.location.pathname}>TEST_ même page</a>
      <a href={`${window.location.pathname}#bas`}>TEST_ même page avec ancre</a>
      <form
        data-quitte-la-page=""
        onSubmit={(e) => {
          e.preventDefault();
          envoiDeconnexion();
        }}
      >
        <button type="submit">TEST_ déconnexion</button>
      </form>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          envoiDeconnexion();
        }}
      >
        <button type="submit">TEST_ autre formulaire</button>
      </form>
      <Element nom="TEST_ A" />
      <Element nom="TEST_ B" />
    </GardeModifications>,
  );
}

function cliquer(nom: string, init: MouseEventInit = {}) {
  const e = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  screen.getByRole("link", { name: nom }).dispatchEvent(e);
  return e;
}

afterEach(() => {
  vi.restoreAllMocks();
  envoiDeconnexion.mockReset();
});

describe("GardeModifications", () => {
  it("aucune modification : aucune confirmation, aucun beforeunload", () => {
    const confirmer = vi.spyOn(window, "confirm");
    const ajout = vi.spyOn(window, "addEventListener");
    page();
    expect(cliquer("TEST_ interne").defaultPrevented).toBe(false);
    expect(confirmer).not.toHaveBeenCalled();
    expect(ajout.mock.calls.some(([type]) => type === "beforeunload")).toBe(false);
  });

  it("un élément modifié : lien interne → confirmation traduite ; refus = clic annulé et non propagé ; accord = navigation laissée", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "TEST_ A" }));

    const suite = vi.fn();
    document.body.addEventListener("click", suite);
    const refus = cliquer("TEST_ interne");
    expect(confirmer).toHaveBeenCalledWith("TEST_ quitter sans enregistrer ?");
    expect(refus.defaultPrevented).toBe(true);
    expect(suite).not.toHaveBeenCalled();

    confirmer.mockReturnValue(true);
    expect(cliquer("TEST_ interne").defaultPrevented).toBe(false);
    expect(suite).toHaveBeenCalledTimes(1);
    document.body.removeEventListener("click", suite);
  });

  it("nouvel onglet, touche de modification, lien externe, ancre de la page : aucune confirmation", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "TEST_ A" }));
    cliquer("TEST_ nouvel onglet");
    cliquer("TEST_ interne", { ctrlKey: true });
    cliquer("TEST_ interne", { metaKey: true });
    cliquer("TEST_ externe");
    cliquer("TEST_ ancre");
    expect(cliquer("TEST_ même page").defaultPrevented).toBe(false);
    expect(cliquer("TEST_ même page avec ancre").defaultPrevented).toBe(false);
    expect(confirmer).not.toHaveBeenCalled();
  });

  it("formulaire marqué data-quitte-la-page (déconnexion) : refus = envoi annulé ; accord = envoi ; autre formulaire : jamais de confirmation", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "TEST_ déconnexion" }));
    expect(confirmer).not.toHaveBeenCalled();
    expect(envoiDeconnexion).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "TEST_ A" }));
    await user.click(screen.getByRole("button", { name: "TEST_ déconnexion" }));
    expect(confirmer).toHaveBeenCalledWith("TEST_ quitter sans enregistrer ?");
    expect(envoiDeconnexion).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "TEST_ autre formulaire" }));
    expect(confirmer).toHaveBeenCalledTimes(1);
    expect(envoiDeconnexion).toHaveBeenCalledTimes(2);

    confirmer.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "TEST_ déconnexion" }));
    expect(confirmer).toHaveBeenCalledTimes(2);
    expect(envoiDeconnexion).toHaveBeenCalledTimes(3);
  });

  it("sortie acceptée (lien ou déconnexion) : beforeunload ne redemande pas", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "TEST_ A" }));
    const avant = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(avant);
    expect(avant.defaultPrevented).toBe(true);

    expect(cliquer("TEST_ interne").defaultPrevented).toBe(false);
    expect(confirmer).toHaveBeenCalledTimes(1);
    const apres = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(apres);
    expect(apres.defaultPrevented).toBe(false);
  });

  it("refus : beforeunload continue d'avertir", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "TEST_ A" }));
    cliquer("TEST_ interne");
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });

  it("beforeunload posé tant qu'un élément est modifié, retiré quand plus aucun ne l'est", async () => {
    const ajout = vi.spyOn(window, "addEventListener");
    const retrait = vi.spyOn(window, "removeEventListener");
    const user = userEvent.setup();
    page();
    await user.click(screen.getByRole("button", { name: "TEST_ A" }));
    await user.click(screen.getByRole("button", { name: "TEST_ B" }));
    const poses = ajout.mock.calls.filter(([type]) => type === "beforeunload");
    expect(poses).toHaveLength(1);
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);

    // A n'est plus modifié, B l'est encore : le garde reste.
    await user.click(screen.getByRole("button", { name: "TEST_ A" }));
    expect(retrait.mock.calls.some(([type]) => type === "beforeunload")).toBe(false);
    await user.click(screen.getByRole("button", { name: "TEST_ B" }));
    expect(retrait.mock.calls.filter(([type]) => type === "beforeunload").map(([, f]) => f)).toContain(poses[0][1]);
    const apres = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(apres);
    expect(apres.defaultPrevented).toBe(false);
  });

  it("élément démonté pendant qu'il est modifié : le garde est levé", async () => {
    const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    const { rerender } = page();
    await user.click(screen.getByRole("button", { name: "TEST_ A" }));
    rerender(
      <GardeModifications message="TEST_ quitter sans enregistrer ?">
        <a href={LIEN_INTERNE}>TEST_ interne</a>
      </GardeModifications>,
    );
    expect(cliquer("TEST_ interne").defaultPrevented).toBe(false);
    expect(confirmer).not.toHaveBeenCalled();
  });
});
