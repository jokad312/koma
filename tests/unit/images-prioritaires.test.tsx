// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { rendre } from "./aides-dom";

// Story 9.11 (gain 2) : l'image LCP du catalogue et du festival n'est jamais différée et part en priorité haute ; les autres restent différées.
// next/image est remplacé par un <img> qui expose les propriétés reçues (preload, fetchPriority) : c'est notre choix qui est vérifié ici,
// pas le rendu de Next (vérifié par la mesure Lighthouse : audits lcp-lazy-loaded et lcp-discovery-insight).
vi.mock("server-only", () => ({}));
vi.mock("@/modules/catalogue/voir-plus", () => ({ chargerPlusProduits: vi.fn() }));
vi.mock("@/modules/evenements/voir-plus", () => ({ chargerPlusEvenements: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/",
  Link: ({ href, children, ...reste }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...reste}>
      {children}
    </a>
  ),
}));
vi.mock("next/image", () => ({
  default: ({ src, alt, preload, priority, fetchPriority, sizes }: { src: string; alt: string; sizes?: string; preload?: boolean; priority?: boolean; fetchPriority?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} sizes={sizes} data-preload={String(Boolean(preload || priority))} data-fetchpriority={fetchPriority ?? "auto"} />
  ),
}));

import { GrilleProduits } from "@/components/catalogue/GrilleProduits";
import { ListeEvenements } from "@/components/festival/ListeEvenements";
import type { CarteProduit } from "@/modules/catalogue/types";
import { MediaHeros } from "@/components/accueil/MediaHeros";
import type { CarteEvenement } from "@/modules/evenements/types";

const produit = (n: number): CarteProduit => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  slug: `test-produit-${n}`,
  famille: "cosplay",
  titre: `TEST_Titre ${n}`,
  photoAlt: `TEST_Alt ${n}`,
  photoUrl: `http://127.0.0.1:54321/storage/v1/object/public/produits-public/${n}/a.jpg`,
  prixCents: 4990,
  disponibilite: "disponible",
  niveau: null,
});

const evenement = (n: number): CarteEvenement => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  slug: `test-evenement-${n}`,
  titre: `TEST_Titre ${n}`,
  debutLe: "2099-05-01T08:00:00+00:00",
  lieu: "TEST_Lieu",
  vignetteUrl: `http://127.0.0.1:54321/storage/v1/object/public/produits-public/e${n}.jpg`,
  vignetteAlt: `TEST_Affiche ${n}`,
  passe: false,
  venteAVenir: false,
});

const etat = (alt: string) => {
  const img = screen.getByAltText(alt);
  return [img.dataset.preload, img.dataset.fetchpriority];
};

describe("Images prioritaires (9.11)", () => {
  it("catalogue : les deux premières cartes (visibles sur mobile) en priorité haute, les suivantes différées", () => {
    rendre(<GrilleProduits famille="cosplay" produits={[1, 2, 3, 4].map(produit)} requeteSuite={null} requeteBase="" cle="c" />);
    expect(etat("TEST_Alt 1")).toEqual(["true", "high"]);
    expect(etat("TEST_Alt 2")).toEqual(["true", "high"]);
    expect(etat("TEST_Alt 3")).toEqual(["false", "auto"]);
    expect(etat("TEST_Alt 4")).toEqual(["false", "auto"]);
  });

  it("festival : seule la première carte à venir est prioritaire", () => {
    rendre(<ListeEvenements evenements={[1, 2, 3].map(evenement)} suite={null} cle="debut|1" />);
    expect(etat("TEST_Affiche 1")).toEqual(["true", "high"]);
    expect(etat("TEST_Affiche 2")).toEqual(["false", "auto"]);
    expect(etat("TEST_Affiche 3")).toEqual(["false", "auto"]);
  });

  it("héros de l'accueil : photo préchargée, demandée à la largeur de son cadre", () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as never;
    rendre(<MediaHeros videoUrl={null} repli={{ url: "https://exemple.invalid/p.webp", alt: "TEST_ héros" }} sizes="80vw" />);
    const img = screen.getByAltText("TEST_ héros") as HTMLImageElement;
    expect([img.dataset.preload, img.sizes]).toEqual(["true", "80vw"]);
  });
});
