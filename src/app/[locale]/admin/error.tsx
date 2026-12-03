"use client";

import { useLocale, useTranslations } from "next-intl";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef } from "react";
import { premierePage } from "@/components/admin/navigation-entrees";
import { useRoleAdmin } from "@/components/admin/RoleAdmin";
import { Bouton } from "@/components/ui/Bouton";
import { BoutonSecondaire } from "@/components/ui/BoutonSecondaire";
import { CLASSES_SECONDAIRE } from "@/components/ui/classes";
import { usePathname } from "@/i18n/navigation";
import { MessageEtat } from "@/components/ui/MessageEtat";

// Limite d'erreur des pages admin (spec admin/error.tsx, 2026-12-03). Next.js la place sous le layout admin : le cadre (menu, bandeau) rendu par
// CadreSelonDroit reste affiché et seule la zone #contenu-admin montre ce message. Aucun détail technique à l'écran (ni message, ni pile, ni
// référence) : une erreur serveur est journalisée par onRequestError (src/instrumentation.ts) ; une erreur née dans le navigateur reste dans sa console
// (décision 2 a), où React l'écrit déjà.
// Lien : première page que le menu propose au compte (mêmes droits que le menu) ; sans cadre (aucun rôle de l'espace admin), « Réessayer » seul.
// Si l'erreur est sur cette page-là, une navigation interne vers la même adresse ne remettrait pas la limite d'erreur à zéro : le lien recharge alors la page.
export default function ErreurAdmin({ error, retry }: { error: unknown; retry: () => void }) {
  // Signaux internes de Next.js (redirection, 404) : jamais affichés comme une erreur.
  unstable_rethrow(error);
  const t = useTranslations("Admin");
  const role = useRoleAdmin();
  const locale = useLocale();
  const chemin = usePathname();
  const page = premierePage(role);
  const actions = useRef<HTMLDivElement>(null);
  // Libellé propre à la page (Admin.erreur.liens, décision du 2026-12-03) ; toute autre première page future : « Aller à la page « … » ».
  const libelle = page ? (t.has(`erreur.liens.${page.cle}`) ? t(`erreur.liens.${page.cle}`) : t("erreur.lien", { page: t(`nav.${page.cle}`) })) : "";

  // Le message est annoncé par role="alert" (MessageEtat) ; le focus va sur « Réessayer », visible et utilisable aussitôt au clavier.
  useEffect(() => {
    actions.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="flex min-w-0 flex-col items-start gap-4">
      {/* Le nom de la page reste écrit dans le bandeau ; le titre de niveau 1 sert au clavier et aux lecteurs d'écran. */}
      <h1 className="sr-only">
        {t("erreur.titre")}
      </h1>
      <MessageEtat type="erreur">{t("erreur.texte")}</MessageEtat>
      <div ref={actions} className="flex flex-wrap gap-3">
        <Bouton onClick={() => retry()}>{t("erreur.reessayer")}</Bouton>
        {page && chemin === page.href ? (
          <a href={`/${locale}${page.href}`} className={CLASSES_SECONDAIRE}>
            {libelle}
          </a>
        ) : page ? (
          <BoutonSecondaire href={page.href}>{libelle}</BoutonSecondaire>
        ) : null}
      </div>
    </div>
  );
}
