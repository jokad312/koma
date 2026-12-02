import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Parcours réel du cache du blog : une action admin qui change un Article vide l'étiquette « articles », et c'est bien cette
// étiquette que portent la liste publique, le bloc de l'accueil et la page de l'Article (les visiteurs voient le changement tout de suite).
const faux = vi.hoisted(() => ({ updateTag: vi.fn(), cacheTag: vi.fn() }));
vi.mock("next/cache", () => ({ updateTag: faux.updateTag, cacheTag: faux.cacheTag }));
vi.mock("@/lib/auth/droits", () => ({ exigerDroit: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ creerClientService: () => ({}) }));
// Client public factice : toute chaîne de requête répond par une erreur TEST_ ; seule l'étiquette posée avant la lecture compte ici.
vi.mock("@/lib/supabase/public", () => {
  const requete: object = new Proxy(
    {},
    {
      get: (_cible, nom) =>
        nom === "then"
          ? (resoudre: (v: unknown) => void) => resoudre({ data: null, error: { message: "TEST_lecture_refusee" } })
          : () => requete,
    },
  );
  return { creerClientPublic: () => requete };
});

import { dependances } from "@/modules/blog/dependances";
import { lireArticlePublie, lireDerniersArticles, listerArticlesPublies } from "@/modules/blog/queries";
import { changerPublication, enregistrerArticle, restaurerArticle } from "@/modules/blog/service";
import type { ArticleImage } from "@/modules/blog/types";
import { creerTestDependancesBlog } from "../doubles/TEST_dependances-blog";

const ID = "00000000-0000-4000-8000-0000000000a2";
const ARTICLE = { titreFr: "Titre de test", texteFr: "Texte de test", titreEn: null, texteEn: null, extraitFr: null, extraitEn: null, slug: null, lienProduitId: null, images: [] as ArticleImage[] };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("câblage réel : invaliderArticles", () => {
  it("vide l'étiquette « articles » (updateTag)", async () => {
    await dependances().invaliderArticles();
    expect(faux.updateTag).toHaveBeenCalledTimes(1);
    expect(faux.updateTag).toHaveBeenCalledWith("articles");
  });
});

describe("chaque changement réussi d'un Article vide le cache, après l'écriture", () => {
  it("modification d'un Article existant", async () => {
    const { deps, appels } = creerTestDependancesBlog();
    expect(await enregistrerArticle(deps, { id: ID, article: ARTICLE })).toMatchObject({ ok: true, cree: false });
    expect(appels.ordre.at(-1)).toBe("invalidation");
    expect(appels.invalidations).toBe(1);
  });

  it("dépublication (retrait du site)", async () => {
    const { deps, appels } = creerTestDependancesBlog();
    expect(await changerPublication(deps, { id: ID, publier: false })).toEqual({ ok: true, id: ID });
    expect(appels.publications[0].publier).toBe(false);
    expect(appels.ordre).toEqual(["droit", "publication", "invalidation"]);
  });

  it("restauration d'un Article archivé", async () => {
    const { deps, appels } = creerTestDependancesBlog();
    expect(await restaurerArticle(deps, { id: ID })).toEqual({ ok: true, id: ID });
    expect(appels.ordre).toEqual(["droit", "archivage", "invalidation"]);
  });
});

describe("les lectures publiques portent l'étiquette « articles »", () => {
  it("liste du blog", async () => {
    await expect(listerArticlesPublies("fr", null)).rejects.toThrow();
    expect(faux.cacheTag).toHaveBeenCalledWith("articles");
  });

  it("derniers Articles de l'accueil", async () => {
    await expect(lireDerniersArticles("fr")).rejects.toThrow();
    expect(faux.cacheTag).toHaveBeenCalledWith("articles");
  });

  it("page d'un Article", async () => {
    await expect(lireArticlePublie("fr", "test-article")).rejects.toThrow();
    expect(faux.cacheTag.mock.calls[0]).toContain("articles");
  });
});
