import { afterEach, describe, expect, it, vi } from "vitest";
import { lireUrlSupabasePublique } from "@/lib/env-navigateur";
import { urlPhotoPublique } from "@/lib/supabase/stockage";

describe("urlPhotoPublique", () => {
  it("dérive l'adresse du projet Supabase, sans doublon de barre", () => {
    expect(urlPhotoPublique("p/u.jpg", "https://exemple.invalid/")).toBe("https://exemple.invalid/storage/v1/object/public/produits-public/p/u.jpg");
  });

  it("encode les segments du chemin", () => {
    expect(urlPhotoPublique("p/a b.jpg", "https://exemple.invalid")).toBe("https://exemple.invalid/storage/v1/object/public/produits-public/p/a%20b.jpg");
  });
});

describe("lireUrlSupabasePublique (9.11, sans zod)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("renvoie une adresse http(s) valide", () => {
    expect(lireUrlSupabasePublique("https://exemple.invalid")).toBe("https://exemple.invalid");
  });

  it.each([undefined, "", "pas une adresse", "ftp://exemple.invalid"])("refuse %s en nommant la variable, jamais sa valeur", (valeur) => {
    // Sans argument, la fonction lit l'environnement : la CI y définit une vraie adresse, à écarter ici.
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined);
    expect(() => lireUrlSupabasePublique(valeur)).toThrow("Variables d'environnement absentes ou invalides : NEXT_PUBLIC_SUPABASE_URL. Voir .env.example.");
  });
});
