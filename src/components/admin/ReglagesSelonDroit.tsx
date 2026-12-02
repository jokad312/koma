import { getTranslations } from "next-intl/server";
import { EditeurTranchesPrix } from "@/components/admin/EditeurTranchesPrix";
import { FormulaireReglage } from "@/components/admin/FormulaireReglage";
import { GardeModifications } from "@/components/admin/GardeModifications";
import { ReglageHeros } from "@/components/admin/heros/ReglageHeros";
import { Panneau } from "@/components/admin/ui/Panneau";
import type { HerosAdmin } from "@/modules/accueil/heros-queries";
import type { ReglagesAdmin } from "@/modules/admin/types";
import type { TranchePrix } from "@/modules/catalogue/types";

// Contenu de /admin/reglages selon le modèle « panneaux + D » de la maquette (C2-c) : six panneaux de groupes, chaque réglage en ligne de formulaire.
// Deux colonnes de panneaux à partir de 1280 px ; tranches de prix et héros sur toute la largeur. Les valeurs sont celles lues par la page (droit
// vérifié avant) ; rien n'est lu ici. Toute la page est sous un seul garde : quitter avec une saisie non enregistrée demande confirmation.
export async function ReglagesSelonDroit({ reglages, tranches, heros }: { reglages: ReglagesAdmin; tranches: readonly TranchePrix[]; heros: HerosAdmin }) {
  const t = await getTranslations("Admin.reglages");
  const pile = "flex flex-col gap-6";
  return (
    <GardeModifications message={t("quitterSansEnregistrer")}>
      <div className="flex flex-col gap-6">
        <h1 className="t-h1 uppercase">{t("titre")}</h1>
        <p className="t-body text-text-secondary">{t("intro")}</p>
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          <Panneau titre={t("groupes.site")}>
            <div className={pile}>
              <FormulaireReglage cle="nom_site" valeur={reglages.nomSite} />
              <FormulaireReglage cle="numero_whatsapp" valeur={reglages.numeroWhatsapp} />
              <FormulaireReglage cle="session_inactivite_heures" valeur={reglages.sessionInactiviteHeures} />
            </div>
          </Panneau>
          <Panneau titre={t("groupes.livraison")}>
            <div className={pile}>
              <FormulaireReglage cle="forfait_livraison_goma_cents" valeur={reglages.forfaitLivraisonGomaCents} />
              <FormulaireReglage cle="forfait_livraison_bukavu_cents" valeur={reglages.forfaitLivraisonBukavuCents} />
              <div className="flex flex-col gap-2">
                <h3 className="t-label">{t("delais.titre")}</h3>
                <p className="t-small text-text-secondary">{t("delais.aide")}</p>
                <ul className="t-body flex flex-col gap-1">
                  <li>{t("delais.goma")}</li>
                  <li>{t("delais.bukavu")}</li>
                </ul>
              </div>
              <FormulaireReglage cle="retrait_goma_fr" valeur={reglages.retraitGomaFr} />
              <FormulaireReglage cle="plafond_fabrication" valeur={reglages.plafondFabrication} />
            </div>
          </Panneau>
          <Panneau titre={t("groupes.paiement")}>
            <div className={pile}>
              <FormulaireReglage cle="delai_paiement" valeur={reglages.delaiPaiement} />
              <FormulaireReglage cle="frais_annulation_pass" valeur={reglages.fraisAnnulationPass} />
              <FormulaireReglage cle="delai_stand_heures" valeur={reglages.delaiStandHeures} />
            </div>
          </Panneau>
          <Panneau titre={t("groupes.relances")}>
            <FormulaireReglage cle="relances_rythme_jours" valeur={reglages.relancesRythmeJours} />
          </Panneau>
        </div>
        <Panneau titre={t("groupes.catalogue")}>
          <EditeurTranchesPrix tranches={tranches} />
        </Panneau>
        <Panneau titre={t("groupes.accueil")}>
          <ReglageHeros heros={heros} />
        </Panneau>
      </div>
    </GardeModifications>
  );
}
