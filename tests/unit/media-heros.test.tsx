// @vitest-environment jsdom
import { act, fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { rendre } from "./aides-dom";

// Story 9.11 (gain 5) : la vidéo du héros ne se télécharge qu'après l'affichage de la photo (image LCP de l'accueil), en preload="metadata" ;
// les clients paient leurs données mobiles. Sans photo de repli, la vidéo est le seul média : elle se charge tout de suite.
vi.mock("server-only", () => ({}));
vi.mock("@/modules/mesure/client", () => ({ estPremierePage: () => false, mesurer: vi.fn() }));
vi.mock("next/image", async () => {
  const { forwardRef } = await import("react");
  return {
    default: forwardRef<HTMLImageElement, { src: string; alt: string; onLoad?: () => void; onError?: () => void }>(function Img({ src, alt, onLoad, onError }, ref) {
      // eslint-disable-next-line @next/next/no-img-element
      return <img ref={ref} src={src} alt={alt} onLoad={onLoad} onError={onError} />;
    }),
  };
});

import { MediaHeros } from "@/components/accueil/MediaHeros";

const VIDEO = "https://exemple.invalid/storage/v1/object/public/produits-public/heros/v.mp4";
const PHOTO = { url: "https://exemple.invalid/storage/v1/object/public/produits-public/heros/p.webp", alt: "TEST_ héros" };

function mouvementReduit(reduit: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: reduit, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as never;
}

beforeEach(() => {
  mouvementReduit(false);
  // jsdom ne lit pas les vidéos : play renvoie une promesse comme le navigateur, pause ne fait rien.
  window.HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  window.HTMLMediaElement.prototype.pause = vi.fn();
});

describe("MediaHeros : vidéo après la photo (9.11)", () => {
  it("avec photo : aucune vidéo avant l'affichage de la photo, puis une vidéo en preload=\"metadata\"", () => {
    const { container } = rendre(<MediaHeros videoUrl={VIDEO} repli={PHOTO} />);
    expect(container.querySelector("video")).toBeNull();
    act(() => {
      fireEvent.load(screen.getByAltText("TEST_ héros"));
    });
    const video = container.querySelector("video");
    expect(video?.getAttribute("src")).toBe(VIDEO);
    expect(video?.getAttribute("preload")).toBe("metadata");
  });

  it("photo en échec : la vidéo est quand même montée", () => {
    const { container } = rendre(<MediaHeros videoUrl={VIDEO} repli={PHOTO} />);
    act(() => {
      fireEvent.error(screen.getByAltText("TEST_ héros"));
    });
    expect(container.querySelector("video")?.getAttribute("src")).toBe(VIDEO);
  });

  it("pause mémorisée et vidéo pas encore chargée : le bouton « Lecture » existe et lance la lecture", () => {
    window.localStorage.setItem("ks-heros-pause", "1");
    try {
      rendre(<MediaHeros videoUrl={VIDEO} repli={PHOTO} />);
      expect(screen.queryByRole("button")).toBeNull();
      act(() => {
        fireEvent.load(screen.getByAltText("TEST_ héros"));
      });
      const play = vi.mocked(window.HTMLMediaElement.prototype.play);
      expect(play).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button"));
      expect(play).toHaveBeenCalled();
    } finally {
      window.localStorage.removeItem("ks-heros-pause");
    }
  });

  it("sans photo de repli : la vidéo est montée tout de suite", () => {
    const { container } = rendre(<MediaHeros videoUrl={VIDEO} repli={null} />);
    expect(container.querySelector("video")?.getAttribute("preload")).toBe("metadata");
  });

  it("mouvement réduit : jamais de vidéo, même après la photo", () => {
    mouvementReduit(true);
    const { container } = rendre(<MediaHeros videoUrl={VIDEO} repli={PHOTO} />);
    act(() => {
      fireEvent.load(screen.getByAltText("TEST_ héros"));
    });
    expect(container.querySelector("video")).toBeNull();
  });
});
