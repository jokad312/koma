// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GardeDocumentScan } from "@/components/scan/GardeDocumentScan";

// La page de Scan doit être le document chargé (en-têtes caméra et WebAssembly) : sinon un seul rechargement, jamais de boucle.
const recharger = vi.fn();
function documentCharge(adresse: string | null) {
  vi.stubGlobal("performance", { getEntriesByType: () => (adresse ? [{ name: adresse }] : []) });
}

beforeEach(() => {
  sessionStorage.clear();
  recharger.mockReset();
  vi.stubGlobal("location", { href: "https://boutique.test/fr/scan", reload: recharger });
});
afterEach(() => vi.unstubAllGlobals());

describe("GardeDocumentScan", () => {
  it("arrivée par navigation interne : un seul rechargement", () => {
    documentCharge("https://boutique.test/fr/connexion?retour=%2Ffr%2Fscan");
    render(<GardeDocumentScan />);
    render(<GardeDocumentScan />);
    expect(recharger).toHaveBeenCalledTimes(1);
  });

  it("page de Scan chargée directement : aucun rechargement, marque effacée", () => {
    sessionStorage.setItem("ks-scan-recharge", "1");
    documentCharge("https://boutique.test/fr/scan");
    render(<GardeDocumentScan />);
    expect(recharger).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("ks-scan-recharge")).toBeNull();
  });

  it("navigateur sans information de navigation : aucun rechargement", () => {
    documentCharge(null);
    render(<GardeDocumentScan />);
    expect(recharger).not.toHaveBeenCalled();
  });
});
