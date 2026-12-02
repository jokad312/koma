import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CoqueAdmin } from "@/components/admin/CoqueAdmin";
import { ReglagesSelonDroit } from "@/components/admin/ReglagesSelonDroit";
import { Squelette } from "@/components/ui/Squelette";
import { routing, type Locale } from "@/i18n/routing";
import { exigerAdminPage } from "@/lib/auth/droits";
import { lireNomSite } from "@/lib/reglages";
import { construireMetadata } from "@/lib/seo/metadata";
import { lireHerosAdmin } from "@/modules/accueil/heros-queries";
import { lireReglagesAdmin } from "@/modules/admin/queries";
import { lireTranchesPrixAdmin } from "@/modules/catalogue/queries";

const CHEMIN = "/admin/reglages";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/reglages">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "Metadata.admin" });
  // Page d'administration : jamais indexée.
  return construireMetadata({
    locale,
    chemin: CHEMIN,
    titre: t("titre"),
    description: t("description"),
    nomSite: await lireNomSite(),
    indexable: false,
  });
}

// Droit vérifié sur la page elle-même (le layout ne suffit pas), puis lecture des valeurs par le client service. Le contenu (six panneaux de groupes,
// C2-c) est dans ReglagesSelonDroit.
async function Contenu({ locale }: { locale: Locale }) {
  await exigerAdminPage(locale, CHEMIN, "reglages.modifier");
  const [reglages, tranches, heros] = await Promise.all([lireReglagesAdmin(), lireTranchesPrixAdmin(), lireHerosAdmin()]);
  return (
    <CoqueAdmin>
      <ReglagesSelonDroit reglages={reglages} tranches={tranches} heros={heros} />
    </CoqueAdmin>
  );
}

export default async function Reglages({ params }: PageProps<"/[locale]/admin/reglages">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <Suspense fallback={<Squelette />}>
      <Contenu locale={locale} />
    </Suspense>
  );
}
