// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { rendre } from "./aides-dom";

// admin/error.tsx (spec du 2026-12-03) : message sans détail technique, « Réessayer », lien vers la première page du menu selon le rôle, signaux de
// Next.js relancés ; journal serveur des pages admin (onRequestError). Données de test seulement (TEST_), aucune base, aucun statut simulé.
vi.mock("server-only", () => ({}));
// unstable_rethrow : relance les signaux internes de Next.js (ici, une erreur marquée TEST_signal_next), comme le vrai.
vi.mock("next/navigation", () => ({
  unstable_rethrow: (e: unknown) => {
    if (e instanceof Error && e.message === "TEST_signal_next") throw e;
  },
}));
const etat = vi.hoisted(() => ({ chemin: "/admin/blog", pageForcee: null as null | { cle: string; href: string; droit: string } }));
// Repli du libellé : une première page sans libellé propre (aucune aujourd'hui) est simulée en forçant le résultat de premierePage.
vi.mock("@/components/admin/navigation-entrees", async (original) => {
  const vrai = await original<typeof import("@/components/admin/navigation-entrees")>();
  return { ...vrai, premierePage: (role: Parameters<typeof vrai.premierePage>[0]) => etat.pageForcee ?? vrai.premierePage(role) };
});
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => etat.chemin,
  Link: ({ href, children, ...reste }: { href: string; children: ReactNode }) => (
    <a href={href} {...reste}>
      {children}
    </a>
  ),
}));

import ErreurAdmin from "@/app/[locale]/admin/error";
import { FournisseurRoleAdmin } from "@/components/admin/RoleAdmin";
import { onRequestError } from "@/instrumentation";
import type { RoleAuteur } from "@/lib/auth/auteur";

// Erreur telle que Next.js la transmet en production : message générique et référence.
function erreurServeur() {
  return Object.assign(new Error("TEST_detail_technique secret"), { digest: "TEST_digest_123" });
}

function afficher(role: RoleAuteur | undefined, retry = vi.fn()) {
  const page = <ErreurAdmin error={erreurServeur()} retry={retry} />;
  rendre(role === undefined ? page : <FournisseurRoleAdmin role={role}>{page}</FournisseurRoleAdmin>);
  return retry;
}

describe("admin/error.tsx", () => {
  it("message clair annoncé en alerte, focus sur « Réessayer » (visible), aucun détail technique", () => {
    afficher("admin");
    expect(screen.getByRole("alert").textContent).toContain("Cette page n'a pas pu s'afficher.");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Réessayer" }));
    const texte = document.body.textContent ?? "";
    expect(texte).not.toContain("TEST_detail_technique");
    expect(texte).not.toContain("TEST_digest_123");
    expect(texte).not.toMatch(/at |Error:|stack/);
  });

  it("« Réessayer » appelle retry", async () => {
    const retry = afficher("admin");
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("Admin : lien vers le tableau de bord ; Assistant : lien vers Commandes (première page de son menu)", () => {
    afficher("admin");
    expect(screen.getByRole("link", { name: "Retour au tableau de bord" }).getAttribute("href")).toBe("/admin");
    cleanup();
    afficher("assistant");
    expect(screen.getByRole("link", { name: "Retour aux commandes" }).getAttribute("href")).toBe("/admin/commandes");
  });

  it("erreur sur la première page elle-même : le lien recharge la page (une navigation interne vers la même adresse ne ferait rien)", () => {
    etat.chemin = "/admin";
    afficher("admin");
    const lien = screen.getByRole("link", { name: "Retour au tableau de bord" });
    expect(lien.getAttribute("href")).toBe("/fr/admin");
    cleanup();
    etat.chemin = "/admin/commandes";
    afficher("assistant");
    expect(screen.getByRole("link", { name: "Retour aux commandes" }).getAttribute("href")).toBe("/fr/admin/commandes");
    etat.chemin = "/admin/blog";
  });

  it("première page sans libellé propre (page future) : repli « Aller à la page « … » »", () => {
    etat.pageForcee = { cle: "blog", href: "/admin/blog", droit: "blog.gerer" };
    etat.chemin = "/admin/commandes";
    afficher("admin");
    expect(screen.getByRole("link", { name: "Aller à la page « Blog »" }).getAttribute("href")).toBe("/admin/blog");
    etat.pageForcee = null;
    etat.chemin = "/admin/blog";
  });

  it("sans cadre (aucun rôle de l'espace admin) : « Réessayer » seul, aucun lien", () => {
    afficher(undefined);
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
    cleanup();
    afficher(null);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("signal interne de Next.js (redirection, 404) : relancé, jamais affiché comme une erreur", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => rendre(<ErreurAdmin error={new Error("TEST_signal_next")} retry={() => {}} />)).toThrow("TEST_signal_next");
    vi.restoreAllMocks();
  });
});

describe("onRequestError (journal serveur des pages admin)", () => {
  const contexte = {
    routerKind: "App Router",
    routePath: "/[locale]/admin/commandes",
    routeType: "render",
    renderSource: "react-server-components",
    revalidateReason: undefined,
    renderType: "dynamic",
  } as const;
  const requete = (path: string) => ({ path, method: "GET", headers: {} });

  it("page admin : une ligne avec le chemin sans paramètres et la référence, sans le message de l'erreur", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    await onRequestError(erreurServeur(), requete("/fr/admin/commandes?statut=TEST_filtre"), contexte);
    expect(journal).toHaveBeenCalledTimes(1);
    const ligne = String(journal.mock.calls[0][0]);
    expect(ligne).toBe("[admin] Page en erreur : /fr/admin/commandes (référence TEST_digest_123)");
    expect(ligne).not.toContain("TEST_filtre");
    expect(ligne).not.toContain("TEST_detail_technique");
    journal.mockRestore();
  });

  it("action serveur : libellé distinct ; référence absente ou vide : « absente », jamais « undefined »", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    await onRequestError(erreurServeur(), requete("/fr/admin/produits"), { ...contexte, routeType: "action" });
    await onRequestError(Object.assign(new Error("x"), { digest: undefined }), requete("/fr/admin"), contexte);
    expect(journal.mock.calls.map((c) => String(c[0]))).toEqual([
      "[admin] Action en erreur : /fr/admin/produits (référence TEST_digest_123)",
      "[admin] Page en erreur : /fr/admin (référence absente)",
    ]);
    journal.mockRestore();
  });

  it("hors des pages admin (site public, /api/admin) : rien de plus n'est journalisé", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    await onRequestError(erreurServeur(), requete("/fr/compte"), contexte);
    await onRequestError(erreurServeur(), requete("/api/admin/compteur-messages"), contexte);
    await onRequestError(erreurServeur(), requete("/fr/administration"), contexte);
    expect(journal).not.toHaveBeenCalled();
    journal.mockRestore();
  });
});
