import Image from "next/image";
import { useLocale } from "next-intl";
import { cheminPublic } from "@/i18n/adresses";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formaterUsd } from "@/lib/argent";
import { DOSSIER_PAR_FAMILLE, type CarteProduit as Donnees } from "@/modules/catalogue/types";
import { BadgeDisponibilite } from "./BadgeDisponibilite";
import { BadgeNiveau } from "./BadgeNiveau";
import { Nombre } from "@/components/ui/Nombre";

const DOSSIER = DOSSIER_PAR_FAMILLE;

// Carte d'un produit : photo (texte alternatif de la photo), nom en h3 > a étendu à toute la carte, prix en USD, badge de disponibilité
// (produit physique) ou niveau (Kit, toujours disponible).
// Utilisable côté serveur et côté client (« Voir plus » ajoute des cartes dans le navigateur).
// niveau : h3 par défaut, h4 sous un titre de bloc de niveau 3 (espace personnel).
// prioritaire (story 9.11) : carte visible dès l'arrivée sur mobile (les deux premières du catalogue) : photo préchargée, jamais différée,
// demandée en priorité haute (image LCP du catalogue).
export function CarteProduit({ produit, niveau = 3, prioritaire = false }: { produit: Donnees; niveau?: 3 | 4; prioritaire?: boolean }) {
  const Balise = niveau === 3 ? "h3" : "h4";
  const locale = useLocale() as Locale;
  const href = cheminPublic(locale, `${DOSSIER[produit.famille]}/${produit.slug}`);
  return (
    <article
      data-carte={produit.id}
      className="relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary"
    >
      <div className="relative aspect-[4/5] w-full bg-background">
        <Image
          src={produit.photoUrl}
          alt={produit.photoAlt}
          fill
          preload={prioritaire}
          fetchPriority={prioritaire ? "high" : undefined}
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <Balise className="t-h3">
          <Link href={href} className="text-text-primary no-underline after:absolute after:inset-0 focus-visible:outline-none">
            {produit.titre}
          </Link>
        </Balise>
        <p className="t-price-card text-text-primary"><Nombre>{formaterUsd(produit.prixCents, locale)}</Nombre></p>
        {produit.famille === "kit" ? (produit.niveau ? <BadgeNiveau niveau={produit.niveau} /> : null) : <BadgeDisponibilite etat={produit.disponibilite} />}
      </div>
    </article>
  );
}
