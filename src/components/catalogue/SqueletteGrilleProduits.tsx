import { Squelette } from "@/components/ui/Squelette";

// Attente du catalogue (story 9.11, gain 3) : bouton des filtres, nombre de résultats et grille de cartes aux proportions réelles
// (photo 4/5, texte sous la photo), mêmes colonnes que GrilleProduits : le contenu arrive à la même place (CLS mesuré à 0,16).
export function SqueletteGrilleProduits() {
  return (
    <Squelette className="flex flex-col gap-6">
      <div className="squelette h-12 w-full rounded-full" />
      <div className="squelette h-6 w-40" />
      <div className="grid grid-cols-2 gap-ecart-cartes lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col overflow-hidden rounded-lg">
            <div className="squelette aspect-[4/5] w-full rounded-b-none" />
            <div className="squelette h-36 w-full rounded-t-none" />
          </div>
        ))}
      </div>
    </Squelette>
  );
}
