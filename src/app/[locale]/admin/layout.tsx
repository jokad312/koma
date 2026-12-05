import { hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CadreSelonDroit } from "@/components/admin/CadreSelonDroit";
import { TraductionsAdmin } from "@/components/admin/TraductionsAdmin";
import { choisirMessages, ESPACES_ADMIN } from "@/i18n/messages-navigateur";
import { Squelette } from "@/components/ui/Squelette";
import { routing } from "@/i18n/routing";

// Aucune page admin n'est indexée.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// C3 : la coquille (menu, bandeau) est rendue ici, une fois pour toutes les pages admin, par CadreSelonDroit (src/components/admin/CadreSelonDroit.tsx).

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  // 9.11 (gain 1) : les traductions de l'admin ne partent que sous /admin (le site n'envoie que les siennes).
  const messages = choisirMessages(await getMessages(), ESPACES_ADMIN);
  return (
    // La session est une donnée de requête : sous Suspense. Le repli n'est vu qu'en entrant dans l'admin (chargement complet ou depuis le site).
    <TraductionsAdmin messages={messages}>
      <Suspense fallback={<Squelette />}>
        <CadreSelonDroit>{children}</CadreSelonDroit>
      </Suspense>
    </TraductionsAdmin>
  );
}
