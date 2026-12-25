"use client";

import { NextIntlClientProvider, useLocale, useMessages, useTimeZone } from "next-intl";
import type { ReactNode } from "react";

// Story 9.11 (gain 1) : ajoute les traductions de l'admin (espace « Admin ») à celles du site, déjà fournies par le layout racine. La fusion
// se fait dans le navigateur : les traductions du site ne sont pas envoyées une seconde fois. Mêmes langue et fuseau que le fournisseur parent.
export function TraductionsAdmin({ messages, children }: { messages: Record<string, unknown>; children: ReactNode }) {
  const locale = useLocale();
  const timeZone = useTimeZone();
  const parent = useMessages();
  return (
    <NextIntlClientProvider locale={locale} timeZone={timeZone} messages={{ ...parent, ...messages }}>
      {children}
    </NextIntlClientProvider>
  );
}
