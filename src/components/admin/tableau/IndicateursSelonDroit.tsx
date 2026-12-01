import { getTranslations } from "next-intl/server";
import { CoqueAdmin } from "@/components/admin/CoqueAdmin";
import { TitreFocus } from "@/components/admin/ui/TitreFocus";
import type { Locale } from "@/i18n/routing";
import { exigerAdminPage } from "@/lib/auth/droits";
import { lireIndicateurs } from "@/modules/tableau-de-bord/queries";
import { Indicateurs } from "./Indicateurs";

const CHEMIN = "/admin/indicateurs";

// Page Indicateurs (C1, Q1) : réservée à l'Admin, avec les mêmes droits que la section qu'elle reprend du tableau de bord (admin.acceder,
// chiffre_affaires.voir, paiements.graphiques). Droits vérifiés ici (le layout ne suffit pas), puis revérifiés en base par chaque fonction d'agrégats.
// Chaque indicateur montre 7 et 30 jours côte à côte (décision du 2026-12-01) : aucun sélecteur de période ici, il n'y a pas de graphique à piloter
// (celui du tableau de bord reste). Aucun nouveau calcul, aucune donnée personnelle.
export async function IndicateursSelonDroit({ locale }: { locale: Locale }) {
  await exigerAdminPage(locale, CHEMIN, "admin.acceder");
  await exigerAdminPage(locale, CHEMIN, "chiffre_affaires.voir");
  const { auteur } = await exigerAdminPage(locale, CHEMIN, "paiements.graphiques");
  const t = await getTranslations("Admin.tableau");
  const maintenant = new Date();
  const donnees = await lireIndicateurs({ auteur, maintenant });

  return (
    <CoqueAdmin>
      <div className="flex flex-col gap-6">
        <TitreFocus className="t-h1 uppercase">{t("indicateurs.titre")}</TitreFocus>
        <Indicateurs donnees={donnees} maintenant={maintenant} />
      </div>
    </CoqueAdmin>
  );
}
