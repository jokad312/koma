import { Squelette } from "@/components/ui/Squelette";

// Attente de la liste du festival (story 9.11, gain 3) : titre de section et cartes aux proportions réelles (photo 4/3, texte dessous),
// mêmes colonnes que ListeEvenements : la liste arrive à la même place (CLS mesuré à 0,19 avec un bloc de 384 px).
export function SqueletteListeEvenements() {
  return (
    <Squelette className="flex flex-col gap-4">
      <div className="squelette h-9 w-40" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col overflow-hidden rounded-lg">
            <div className="squelette aspect-[4/3] w-full rounded-b-none" />
            <div className="squelette h-28 w-full rounded-t-none" />
          </div>
        ))}
      </div>
    </Squelette>
  );
}
