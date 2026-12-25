import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { GardeDocumentScan } from "@/components/scan/GardeDocumentScan";
import { ScanSelonDroit } from "@/components/scan/ScanSelonDroit";
import { Squelette } from "@/components/ui/Squelette";
import { routing } from "@/i18n/routing";
import { lireNomSite } from "@/lib/reglages";
import { construireMetadata } from "@/lib/seo/metadata";

const CHEMIN = "/scan";

export async function generateMetadata({ params }: PageProps<"/[locale]/scan">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "Metadata.scan" });
  // Page de contrôle à l'entrée : jamais indexée.
  return construireMetadata({ locale, chemin: CHEMIN, titre: t("titre"), description: t("description"), nomSite: await lireNomSite(), indexable: false });
}

export default async function Scan({ params }: PageProps<"/[locale]/scan">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <>
      <GardeDocumentScan />
      <Suspense fallback={<Squelette />}>
        <ScanSelonDroit locale={locale} chemin={CHEMIN} />
      </Suspense>
    </>
  );
}
