import { Squelette } from "@/components/ui/Squelette";

// Attente du Panier (story 9.11, gain 3) : la forme d'un Panier d'un article (une ligne, puis le récapitulatif), pour que le contenu lu
// dans le cookie prenne la même place à son arrivée et ne pousse pas le pied de page (CLS mesuré à 0,43 avec un bloc de 96 px).
export function SquelettePanier() {
  return (
    <Squelette className="flex flex-col gap-6">
      {/* Hauteurs relevées sur un Panier d'un article : ligne 365 px et récapitulatif 328 px à 390 px ; 345 et 240 px à 1366 px. */}
      <div className="squelette h-[22.75rem] w-full rounded-lg lg:h-[21.5rem]" />
      <div className="squelette h-[20.5rem] w-full rounded-lg lg:h-60" />
    </Squelette>
  );
}
