import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

type Props = { className?: string; children?: ReactNode };

// Forme du contenu attendu : région aria-busy, texte « Chargement… » masqué. Jamais sur le héros.
// Sans enfants : un seul bloc (className = sa taille). Avec enfants (story 9.11) : la forme réelle du contenu attendu, faite de blocs
// .squelette, pour que le contenu prenne la même place à son arrivée (aucun décalage de la suite de la page, CLS).
export function Squelette({ className, children }: Props) {
  const t = useTranslations("Composants");
  return (
    <div aria-busy="true">
      <span className="sr-only">{t("chargement")}</span>
      {children ? (
        <div aria-hidden="true" className={className}>
          {children}
        </div>
      ) : (
        <div aria-hidden="true" className={`squelette ${className ?? "h-24 w-full"}`} />
      )}
    </div>
  );
}
