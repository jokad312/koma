import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { IndicateursSelonDroit } from "@/components/admin/tableau/IndicateursSelonDroit";
import { Squelette } from "@/components/ui/Squelette";
import { routing, type Locale } from "@/i18n/routing";
import { lireNomSite } from "@/lib/reglages";
import { construireMetadata } from "@/lib/seo/metadata";

const CHEMIN = "/admin/indicateurs";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/indicateurs">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "Metadata.admin" });
  const ti = await getTranslations({ locale, namespace: "Admin.tableau.indicateurs" });
  // Page d'administration : jamais indexée.
  return construireMetadata({ locale, chemin: CHEMIN, titre: ti("titre"), description: t("description"), nomSite: await lireNomSite(), indexable: false });
}

// Page Indicateurs (C1) : cible du « Voir plus » d'« Indicateurs » sur le tableau de bord. Session et lectures sous Suspense.
export default async function PageIndicateurs({ params }: PageProps<"/[locale]/admin/indicateurs">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <Suspense fallback={<Squelette />}>
      <IndicateursSelonDroit locale={locale as Locale} />
    </Suspense>
  );
}
