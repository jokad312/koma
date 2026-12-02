import { Lock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CouvertureAgregateur } from "@/components/admin/CouvertureAgregateur";
import { CoqueAdmin } from "@/components/admin/CoqueAdmin";
import { ListePrestataires, type PrestataireAdmin } from "@/components/admin/ListePrestataires";
import { FenetreFormulaire } from "@/components/admin/ui/FenetreFormulaire";
import { Panneau } from "@/components/admin/ui/Panneau";
import { MessageEtat } from "@/components/ui/MessageEtat";
import type { Locale } from "@/i18n/routing";
import { exigerAdminPage } from "@/lib/auth/droits";
import { adaptateurBranche, questionsOuvertes } from "@/modules/paiement/registre";
import { lireCouvertureAdmin, lirePrestataires } from "@/modules/paiement/queries";

const CHEMIN = "/admin/prestataires";

// Agrégateur dont la fenêtre « Couverture de … » est demandée (?couverture=<code>) ; valeur inconnue, répétée ou Prestataire carte : aucune fenêtre.
export function agregateurDemande(prestataires: readonly PrestataireAdmin[], valeur: unknown): PrestataireAdmin | undefined {
  const v = Array.isArray(valeur) ? valeur[0] : valeur;
  if (typeof v !== "string") return undefined;
  return prestataires.find((p) => p.type === "agregateur" && p.code === v);
}

// Contenu de /admin/prestataires selon le modèle B de la maquette (C2-b). Droit vérifié sur la page elle-même (le layout ne suffit pas), puis lecture par
// le client service (mêmes lectures qu'avant). Une lecture impossible affiche un message sobre, jamais une liste vide. « Couverture » ouvre la gestion des
// couples dans une fenêtre sur la même route (Q23) ; Échap et × ramènent à la liste. La règle de la carte est un panneau verrouillé à part (règle 10).
export async function PrestatairesSelonDroit({ locale, recherche = {} }: { locale: Locale; recherche?: Record<string, string | string[] | undefined> }) {
  await exigerAdminPage(locale, CHEMIN, "prestataires.gerer");
  const t = await getTranslations("Admin.prestataires");
  let prestataires: PrestataireAdmin[] | null = null;
  try {
    const [liste, couverture] = await Promise.all([lirePrestataires(), lireCouvertureAdmin()]);
    prestataires = liste.map((p) => ({ ...p, adaptateurBranche: adaptateurBranche(p.code), questionsOuvertes: questionsOuvertes(p.code).length, couples: couverture.filter((c) => c.prestataire === p.code) }));
  } catch {
    console.error("[paiement] lecture des Prestataires impossible");
  }
  const fenetre = prestataires ? agregateurDemande(prestataires, recherche.couverture) : undefined;

  return (
    <CoqueAdmin>
      <div className="flex flex-col gap-6">
        <h1 className="t-h1 uppercase">{t("titre")}</h1>
        <p className="t-body text-text-secondary">{t("intro")}</p>
        {!prestataires ? (
          <MessageEtat type="erreur">{t("erreurLecture")}</MessageEtat>
        ) : fenetre ? null : (
          <>
            <Panneau>
              <ListePrestataires prestataires={prestataires} />
            </Panneau>
            <Panneau
              titre={
                <span className="inline-flex items-center gap-2">
                  <Lock aria-hidden="true" className="size-5" />
                  {t("regleCarte.titre")}
                </span>
              }
            >
              <div className="flex flex-col gap-2">
                <p className="t-body text-text-secondary">{t("regleCarte.maishapay")}</p>
                <p className="t-body text-text-secondary">{t("regleCarte.polar")}</p>
              </div>
            </Panneau>
          </>
        )}
      </div>
      {fenetre ? (
        // Fenêtre ouverte : fond plein écran « sans la liste derrière » (Q23 a).
        <FenetreFormulaire titre={t("couverture.titre", { prestataire: fenetre.nom })} retour={CHEMIN} titreLarge>
          <CouvertureAgregateur prestataire={fenetre.code} nom={fenetre.nom} couples={fenetre.couples} />
        </FenetreFormulaire>
      ) : null}
    </CoqueAdmin>
  );
}
