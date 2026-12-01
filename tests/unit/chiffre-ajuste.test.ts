// C1 : taille du chiffre d'une carte de l'admin (ChiffreAjuste). Fonction pure : la mise en page réelle est vérifiée par l'e2e
// « un montant de 999 999,00 $US tient dans la carte « Revenu total » » (tests/e2e/admin.spec.ts).
import { describe, expect, it } from "vitest";
import { TAILLE_MIN_PX, tailleAjustee } from "@/components/admin/ui/ChiffreAjuste";

describe("tailleAjustee (C1)", () => {
  it("le chiffre tient à la taille de sa classe : aucune taille imposée", () => {
    expect(tailleAjustee(37, 202, 270)).toEqual({ taille: null, retour: false });
    expect(tailleAjustee(37, 270, 270)).toEqual({ taille: null, retour: false });
  });

  it("trop large : réduit en proportion, avec une marge, et tient alors dans la place", () => {
    const { taille, retour } = tailleAjustee(37, 364, 270);
    expect(retour).toBe(false);
    expect(taille).toBe(26);
    expect((364 * (taille as number)) / 37).toBeLessThanOrEqual(270);
  });

  it("jamais sous 16 px ; à 16 px, retour à la ligne seulement s'il ne tient toujours pas", () => {
    // 800 px à 37 px font 346 px à 16 px : ils tiennent dans 350 px (réduit à 16 px, une ligne), pas dans 100 px (retour à la ligne).
    expect(tailleAjustee(37, 800, 350)).toEqual({ taille: TAILLE_MIN_PX, retour: false });
    expect(tailleAjustee(37, 800, 100)).toEqual({ taille: TAILLE_MIN_PX, retour: true });
  });

  it("mesures impossibles (place nulle, taille inconnue) : rien n'est imposé", () => {
    expect(tailleAjustee(37, 364, 0)).toEqual({ taille: null, retour: false });
    expect(tailleAjustee(Number.NaN, 364, 270)).toEqual({ taille: null, retour: false });
  });
});
