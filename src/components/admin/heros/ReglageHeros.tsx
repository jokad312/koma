import { getTranslations } from "next-intl/server";
import type { HerosAdmin } from "@/modules/accueil/heros-queries";
import { RepliHeros } from "./RepliHeros";
import { VedetteHeros } from "./VedetteHeros";
import { VideoHerosAdmin } from "./VideoHerosAdmin";

// Réglage « Héros de l'accueil » : Cosplay vedette, vidéo (Bunny publique) et photo de repli. C2-c : le cadre et le titre sont ceux du panneau
// « Accueil » de la page ; chaque partie signale au garde de la page une saisie non enregistrée.
export async function ReglageHeros({ heros }: { heros: HerosAdmin }) {
  const t = await getTranslations("Admin.reglages.heros");
  const { etat } = heros;
  return (
    <div className="flex flex-col gap-6">
      <p className="t-small text-text-secondary">{t("intro")}</p>
      <VedetteHeros cosplays={heros.cosplays} courant={heros.vedetteTitre ? etat.produitId : null} />
      <VideoHerosAdmin videoId={etat.videoId} prete={etat.videoFichier !== null} bunnyConfigure={heros.bunnyConfigure} />
      <RepliHeros url={heros.repliUrl} altFr={etat.repliAltFr} altEn={etat.repliAltEn} />
    </div>
  );
}
