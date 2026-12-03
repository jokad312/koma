// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { isValidElement, type ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// C3 : choix du cadre admin (layout), compteur de messages relu après navigation (hook) et route du compteur (droit messages.traiter).
// Données de test seulement (compte TEST_), aucune base réelle, aucun paiement ni statut simulé.
const etat = vi.hoisted(() => ({
  session: { compteId: "TEST_compte" } as { compteId: string } | null,
  role: "admin" as "admin" | "assistant" | "benevole" | null,
  panneRole: false,
  signalNext: false,
  chemin: "/admin",
  parametres: "",
  refus: null as null | "KS_NON_CONNECTE" | "KS_DROIT_REFUSE" | "KS_VERIFICATION_IMPOSSIBLE",
  nombre: 7 as number | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/compte", () => ({ lireSessionVerifiee: async () => etat.session }));
vi.mock("@/lib/auth/droits", async () => {
  class DroitRefuseError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return {
    DroitRefuseError,
    lireRole: async () => {
      if (etat.signalNext) throw new Error("TEST_signal_next");
      if (etat.panneRole) throw new DroitRefuseError("KS_VERIFICATION_IMPOSSIBLE");
      return etat.role;
    },
    exigerDroit: async () => {
      if (etat.refus) throw new DroitRefuseError(etat.refus);
      return { compteId: "TEST_compte", auteur: {} };
    },
  };
});
const lecture = vi.hoisted(() => vi.fn(async () => etat.nombre));
vi.mock("@/modules/admin/queries", () => ({ compterMessagesNouveaux: lecture }));
// La coquille réelle a ses propres tests (coque-admin.test.tsx) : ici, on regarde seulement si le cadre est choisi, et avec quel rôle.
vi.mock("@/components/admin/CoqueAdmin", () => ({ CoqueAdmin: (p: { role: string; children: unknown }) => p }));
vi.mock("@/i18n/navigation", () => ({ usePathname: () => etat.chemin }));
// unstable_rethrow : relance les signaux internes de Next.js (ici, une erreur marquée TEST_signal_next), comme le vrai.
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(etat.parametres),
  unstable_rethrow: (e: unknown) => {
    if (e instanceof Error && e.message === "TEST_signal_next") throw e;
  },
}));
vi.mock("next/server", () => ({
  connection: async () => {},
  NextResponse: { json: (corps: unknown, init?: { status?: number; headers?: Record<string, string> }) => ({ corps, status: init?.status ?? 200, headers: init?.headers ?? {} }) },
}));

import { CadreSelonDroit } from "@/components/admin/CadreSelonDroit";
import { useCompteurMessages } from "@/components/admin/useCompteurMessages";
import { GET } from "@/app/api/admin/compteur-messages/route";

beforeEach(() => {
  etat.session = { compteId: "TEST_compte" };
  etat.role = "admin";
  etat.panneRole = false;
  etat.signalNext = false;
  etat.chemin = "/admin";
  etat.parametres = "";
  etat.refus = null;
  etat.nombre = 7;
  lecture.mockClear();
  vi.restoreAllMocks();
});

describe("CadreSelonDroit (layout admin, C3)", () => {
  const cadre = async () => (await CadreSelonDroit({ children: "TEST_page" })) as unknown;
  const roleDuCadre = (rendu: unknown) => (isValidElement(rendu) ? (rendu as ReactElement<{ role: string }>).props.role : null);

  it("Admin et Assistant : le cadre est dessiné, avec leur rôle", async () => {
    expect(roleDuCadre(await cadre())).toBe("admin");
    etat.role = "assistant";
    expect(roleDuCadre(await cadre())).toBe("assistant");
  });

  it("visiteur, Compte sans rôle, bénévole : la page seule, jamais le cadre", async () => {
    etat.session = null;
    expect(await cadre()).toBe("TEST_page");
    etat.session = { compteId: "TEST_compte" };
    etat.role = null;
    expect(await cadre()).toBe("TEST_page");
    etat.role = "benevole";
    expect(await cadre()).toBe("TEST_page");
  });

  it("rôle illisible : la page seule (jamais le cadre par défaut)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    etat.panneRole = true;
    expect(await cadre()).toBe("TEST_page");
  });

  it("signal interne de Next.js (prérendu, redirection) : relancé, ni avalé ni journalisé comme une panne", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    etat.signalNext = true;
    await expect(cadre()).rejects.toThrow("TEST_signal_next");
    expect(journal).not.toHaveBeenCalled();
  });
});

describe("useCompteurMessages (C3, décision 1B)", () => {
  function reponse(status: number, corps: unknown) {
    return { ok: status >= 200 && status < 300, status, json: async () => corps } as Response;
  }

  it("premier affichage : la valeur du serveur, aucune requête ; après un changement de page, le nombre relu", async () => {
    const fetchSimule = vi.spyOn(globalThis, "fetch").mockResolvedValue(reponse(200, { nombre: 5 }));
    const { result, rerender } = renderHook(() => useCompteurMessages(2, true));
    expect(result.current).toBe(2);
    expect(fetchSimule).not.toHaveBeenCalled();
    etat.chemin = "/admin/commandes";
    rerender();
    await waitFor(() => expect(result.current).toBe(5));
    expect(fetchSimule).toHaveBeenCalledWith("/api/admin/compteur-messages", expect.objectContaining({ cache: "no-store" }));
  });

  it("filtres seuls changés (même page) : le compteur est relu aussi", async () => {
    const fetchSimule = vi.spyOn(globalThis, "fetch").mockResolvedValue(reponse(200, { nombre: 1 }));
    const { result, rerender } = renderHook(() => useCompteurMessages(3, true));
    etat.parametres = "statut=paid";
    rerender();
    await waitFor(() => expect(result.current).toBe(1));
    expect(fetchSimule).toHaveBeenCalledTimes(1);
  });

  it("réponse en erreur ou requête rejetée : plus de compteur (null), jamais l'ancienne valeur ni un faux zéro", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(reponse(500, { nombre: null }));
    const { result, rerender } = renderHook(() => useCompteurMessages(4, true));
    etat.chemin = "/admin/blog";
    rerender();
    await waitFor(() => expect(result.current).toBeNull());

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("TEST_reseau"));
    const second = renderHook(() => useCompteurMessages(4, true));
    etat.chemin = "/admin/galerie";
    second.rerender();
    await waitFor(() => expect(second.result.current).toBeNull());
  });

  it("nouvelle valeur rendue par le serveur (rafraîchissement après une action, même adresse) : elle remplace la valeur affichée, sans requête", async () => {
    const fetchSimule = vi.spyOn(globalThis, "fetch").mockResolvedValue(reponse(200, { nombre: 9 }));
    const { result, rerender } = renderHook(({ initial }: { initial: number | null }) => useCompteurMessages(initial, true), { initialProps: { initial: 3 } });
    rerender({ initial: 1 });
    expect(result.current).toBe(1);
    expect(fetchSimule).not.toHaveBeenCalled();
  });

  it("sans le droit de lire les messages : aucun compteur et aucune requête, même après navigation", async () => {
    const fetchSimule = vi.spyOn(globalThis, "fetch").mockResolvedValue(reponse(200, { nombre: 9 }));
    const { result, rerender } = renderHook(() => useCompteurMessages(null, false));
    etat.chemin = "/admin/commandes";
    rerender();
    await act(async () => {});
    expect(result.current).toBeNull();
    expect(fetchSimule).not.toHaveBeenCalled();
  });
});

describe("GET /api/admin/compteur-messages (C3)", () => {
  type Reponse = { corps: unknown; status: number; headers: Record<string, string> };

  it("droit messages.traiter : le nombre, jamais mis en cache", async () => {
    const r = (await GET()) as unknown as Reponse;
    expect(r.status).toBe(200);
    expect(r.corps).toEqual({ nombre: 7 });
    expect(r.headers["Cache-Control"]).toBe("no-store");
  });

  it("refus : 401 (visiteur), 403 (Assistant sans le droit), 500 (vérification impossible) ; aucune lecture en base", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const [refus, statut] of [
      ["KS_NON_CONNECTE", 401],
      ["KS_DROIT_REFUSE", 403],
      ["KS_VERIFICATION_IMPOSSIBLE", 500],
    ] as const) {
      etat.refus = refus;
      const r = (await GET()) as unknown as Reponse;
      expect(r.status, refus).toBe(statut);
      expect(r.corps).toEqual({ nombre: null });
      expect(r.headers["Cache-Control"]).toBe("no-store");
    }
    expect(lecture).not.toHaveBeenCalled();
    // Seul le 500 (vérification impossible) est journalisé.
    expect(journal).toHaveBeenCalledTimes(1);
  });

  it("lecture impossible : nombre null (jamais un faux zéro)", async () => {
    etat.nombre = null;
    expect(((await GET()) as unknown as Reponse).corps).toEqual({ nombre: null });
  });
});
