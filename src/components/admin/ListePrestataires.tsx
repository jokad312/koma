"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { CLASSES_TABLEAU_ADMIN, EnTeteTableau } from "@/components/admin/ui/EnTeteTableau";
import { Pastille } from "@/components/admin/ui/Pastille";
import { Bouton } from "@/components/ui/Bouton";
import { CLASSES_DESACTIVE, CLASSES_SECONDAIRE } from "@/components/ui/classes";
import { Dialogue } from "@/components/ui/Dialogue";
import { MessageEtat } from "@/components/ui/MessageEtat";
import { Nombre } from "@/components/ui/Nombre";
import { Link } from "@/i18n/navigation";
import { changerEtatPrestataireAction, deplacerPrestataireAction } from "@/modules/paiement/actions";
import type { ErreurPrestataire, ResultatPrestataire } from "@/modules/paiement/service";
import type { CoupleCouverture } from "@/modules/paiement/couverture";
import type { Prestataire } from "@/modules/paiement/types";

// questionsOuvertes : nombre de points de la documentation du Prestataire encore à trancher (adaptateur écrit mais non activable).
export type PrestataireAdmin = Prestataire & {
  adaptateurBranche: boolean;
  couples: CoupleCouverture[];
  questionsOuvertes?: number;
};

// Zone cliquable de 44 × 44 px au moins (C2-b) : flèches d'ordre et lien « Couverture ».
const ICONE =
  "inline-flex size-touch shrink-0 items-center justify-center rounded-full text-text-primary hover:bg-admin-champ aria-disabled:cursor-not-allowed aria-disabled:text-text-secondary aria-disabled:hover:bg-transparent";
const LIEN_COUVERTURE =
  "t-label inline-flex min-h-touch min-w-touch items-center justify-center rounded-full border border-border-field px-4 uppercase text-text-primary no-underline hover:bg-admin-champ";

// Adresse de la fenêtre « Couverture de … » (même route, Q23).
export function adresseCouverture(code: string): string {
  return `/admin/prestataires?${new URLSearchParams({ couverture: code }).toString()}`;
}

// Case sans valeur (Polar : pas de priorité ni de couverture) : tiret visible, sens lu par les lecteurs d'écran.
const TIRET = "—";
function SansValeur({ texte }: { texte: string }) {
  return (
    <span data-sans-valeur="">
      <span aria-hidden="true">{TIRET}</span>
      <span className="sr-only">{texte}</span>
    </span>
  );
}

type Lancer = (operation: () => Promise<ResultatPrestataire>, apres?: () => void) => void;

// Liste des Prestataires (FR-21) selon le modèle B de la maquette (C2-b) : tableau à partir de 1024 px, cartes en dessous (aucun défilement horizontal à
// 390 px). L'état « Actif » ou « Désactivé » affiché est celui de la base : la liste est relue après chaque réponse réelle du serveur (règle 13).
// « Désactiver » demande une confirmation (interface seulement ; l'action serveur ne change pas) ; « Activer » non. La règle de la carte est rendue
// à part, par la page (règle 10).
export function ListePrestataires({ prestataires }: { prestataires: PrestataireAdmin[] }) {
  const t = useTranslations("Admin.prestataires");
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<ErreurPrestataire | null>(null);
  const enVol = useRef(false);
  const agregateurs = prestataires.filter((p) => p.type === "agregateur");

  const lancer: Lancer = (operation, apres) => {
    if (enVol.current) return;
    enVol.current = true;
    setErreur(null);
    demarrer(async () => {
      try {
        const resultat = await operation();
        if (!resultat.ok) setErreur(resultat.erreur);
      } catch {
        setErreur("generique");
      } finally {
        enVol.current = false;
        apres?.();
      }
      router.refresh();
    });
  };

  if (prestataires.length === 0) return <p className="t-body text-text-secondary">{t("vide")}</p>;

  const colonnes = [
    { cle: "priorite", libelle: t("colonnes.priorite") },
    { cle: "prestataire", libelle: t("colonnes.prestataire") },
    { cle: "moyens", libelle: t("colonnes.moyens") },
    { cle: "couverture", libelle: t("colonnes.couverture") },
    { cle: "etat", libelle: t("colonnes.etat") },
    { cle: "actions", libelle: t("colonnes.actions") },
  ];
  const ligne = (p: PrestataireAdmin) => ({
    p,
    rang: agregateurs.findIndex((a) => a.code === p.code),
    dernier: agregateurs.length - 1,
  });

  return (
    <div className="flex flex-col gap-4">
      {erreur ? <MessageEtat type="erreur">{t(`erreurs.${erreur}`)}</MessageEtat> : null}
      <div className="hidden lg:block">
        <table aria-label={t("titre")} className={`${CLASSES_TABLEAU_ADMIN} t-body text-left text-text-primary`}>
          <EnTeteTableau colonnes={colonnes} />
          {prestataires.map((p) => {
            const l = ligne(p);
            return (
              <tbody key={p.code} data-prestataire={p.code}>
                <tr>
                  <td className="px-4 pt-4 align-middle">
                    <Priorite p={p} rang={l.rang} />
                  </td>
                  {/* En-tête de ligne : chaque cellule (état, actions) est annoncée avec le nom du prestataire. */}
                  <th scope="row" className="t-label px-4 pt-4 text-left align-middle font-normal">
                    {p.nom}
                  </th>
                  <td className="px-4 pt-4 align-middle">
                    <Moyens p={p} />
                  </td>
                  <td className="px-4 pt-4 align-middle">
                    <ResumeCouverture p={p} />
                  </td>
                  <td className="px-4 pt-4 align-middle">
                    <Etat p={p} />
                  </td>
                  <td className="px-2 pt-4 align-middle">
                    <ActionsPrestataire p={p} rang={l.rang} dernier={l.dernier} enCours={enCours} lancer={lancer} vue="tableau" />
                  </td>
                </tr>
                <tr>
                  <td />
                  <td colSpan={5} className="border-b border-border-field px-4 pb-4 pt-2">
                    <Raison p={p} vue="tableau" />
                  </td>
                </tr>
              </tbody>
            );
          })}
        </table>
      </div>
      <ul aria-label={t("titre")} className="flex flex-col gap-3 lg:hidden">
        {prestataires.map((p) => {
          const l = ligne(p);
          return (
            <li key={p.code} data-prestataire={p.code} className="t-body flex min-w-0 flex-col gap-3 rounded-[16px] bg-admin-entete p-4 text-text-primary">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="t-h3">{p.nom}</h3>
                <Etat p={p} />
              </div>
              <dl className="flex flex-col gap-1">
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-text-secondary">{t("colonnes.priorite")}</dt>
                  <dd>
                    <Priorite p={p} rang={l.rang} />
                  </dd>
                </div>
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-text-secondary">{t("colonnes.moyens")}</dt>
                  <dd>
                    <Moyens p={p} />
                  </dd>
                </div>
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-text-secondary">{t("colonnes.couverture")}</dt>
                  <dd>
                    <ResumeCouverture p={p} />
                  </dd>
                </div>
              </dl>
              <ActionsPrestataire p={p} rang={l.rang} dernier={l.dernier} enCours={enCours} lancer={lancer} vue="carte" />
              <Raison p={p} vue="carte" />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Id de la raison d'une activation impossible : tableau et cartes sont tous deux dans la page (l'un masqué), d'où la vue dans l'id.
const idRaison = (p: PrestataireAdmin, vue: string) => `raison-activation-${vue}-${p.code}`;
const activationImpossible = (p: PrestataireAdmin) => !p.actif && !p.adaptateurBranche;

function Priorite({ p, rang }: { p: PrestataireAdmin; rang: number }) {
  const t = useTranslations("Admin.prestataires");
  if (p.ordre === null) return <SansValeur texte={t("sansPriorite")} />;
  return <Nombre>{rang + 1}</Nombre>;
}

function Moyens({ p }: { p: PrestataireAdmin }) {
  const t = useTranslations("Admin.prestataires");
  return <>{[...(p.mobileMoney ? [t("moyen.mobile_money")] : []), ...(p.carte ? [t("moyen.carte")] : [])].join(", ")}</>;
}

function ResumeCouverture({ p }: { p: PrestataireAdmin }) {
  const t = useTranslations("Admin.prestataires");
  if (p.type !== "agregateur") return <SansValeur texte={t("sansCouverture")} />;
  if (p.couples.length === 0) return <>{t("resumeCouverture.aucun")}</>;
  const confirmes = p.couples.filter((c) => c.etat === "confirme").length;
  return (
    <>
      {t("resumeCouverture.detail", {
        confirmes,
        aVerifier: p.couples.length - confirmes,
      })}
    </>
  );
}

function Etat({ p }: { p: PrestataireAdmin }) {
  const t = useTranslations("Admin.prestataires");
  return (
    <span role="status" data-etat={p.actif ? "actif" : "desactive"}>
      <Pastille>{p.actif ? t("etat.actif") : t("etat.desactive")}</Pastille>
    </span>
  );
}

function Raison({ p, vue }: { p: PrestataireAdmin; vue: string }) {
  const t = useTranslations("Admin.prestataires");
  if (!activationImpossible(p)) return null;
  return (
    <p id={idRaison(p, vue)} className="t-small text-text-secondary">
      {(p.questionsOuvertes ?? 0) > 0 ? t("questionsOuvertes", { n: p.questionsOuvertes ?? 0 }) : t("adaptateurAbsent")}
    </p>
  );
}

function ActionsPrestataire({
  p,
  rang,
  dernier,
  enCours,
  lancer,
  vue,
}: {
  p: PrestataireAdmin;
  rang: number;
  dernier: number;
  enCours: boolean;
  lancer: Lancer;
  vue: string;
}) {
  const t = useTranslations("Admin.prestataires");
  const id = useId();
  const [confirmation, setConfirmation] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {activationImpossible(p) ? (
        // Raison affichée sur la seconde ligne (tableau) ou sous les actions (carte), reliée au bouton.
        <button type="button" aria-disabled="true" aria-describedby={idRaison(p, vue)} className={CLASSES_DESACTIVE}>
          {t("activer", { prestataire: p.nom })}
        </button>
      ) : p.actif ? (
        <Bouton variante="secondaire" enCours={enCours} onClick={() => setConfirmation(true)}>
          {t("desactiver", { prestataire: p.nom })}
        </Bouton>
      ) : (
        <Bouton variante="secondaire" enCours={enCours} onClick={() => lancer(() => changerEtatPrestataireAction({ code: p.code, actif: true }))}>
          {t("activer", { prestataire: p.nom })}
        </Bouton>
      )}
      {/* Flèches et « Couverture » groupées sur une ligne (jamais une flèche seule à la ligne). */}
      {p.ordre !== null || p.type === "agregateur" ? (
        <div className="flex items-center gap-2">
          {p.ordre !== null ? (
            <>
              <Fleche sens="monter" p={p} auBord={rang === 0} enCours={enCours} lancer={lancer} idBord={`${id}-bord`} />
              <Fleche sens="descendre" p={p} auBord={rang === dernier} enCours={enCours} lancer={lancer} idBord={`${id}-bord`} />
              <span id={`${id}-bord`} className="sr-only">
                {t("deplacementImpossible")}
              </span>
            </>
          ) : null}
          {p.type === "agregateur" ? (
            <Link href={adresseCouverture(p.code)} aria-label={t("couverture.titre", { prestataire: p.nom })} className={LIEN_COUVERTURE}>
              {t("ouvrirCouverture")}
            </Link>
          ) : null}
        </div>
      ) : null}
      <Dialogue
        ouvert={confirmation}
        onFermer={() => {
          if (!enCours) setConfirmation(false);
        }}
        titre={t("confirmationDesactiver.titre", { prestataire: p.nom })}
      >
        <p className="t-body">{t("confirmationDesactiver.texte")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className={CLASSES_SECONDAIRE} disabled={enCours} onClick={() => setConfirmation(false)}>
            {t("confirmationDesactiver.annuler")}
          </button>
          <Bouton
            enCours={enCours}
            onClick={() =>
              lancer(
                () => changerEtatPrestataireAction({ code: p.code, actif: false }),
                () => setConfirmation(false),
              )
            }
          >
            {t("confirmationDesactiver.confirmer")}
          </Bouton>
        </div>
      </Dialogue>
    </div>
  );
}

function Fleche({
  sens,
  p,
  auBord,
  enCours,
  lancer,
  idBord,
}: {
  sens: "monter" | "descendre";
  p: PrestataireAdmin;
  auBord: boolean;
  enCours: boolean;
  lancer: Lancer;
  idBord: string;
}) {
  const t = useTranslations("Admin.prestataires");
  const Icone = sens === "monter" ? ArrowUp : ArrowDown;
  const bloque = auBord || enCours;
  return (
    <button
      type="button"
      aria-label={t(sens, { prestataire: p.nom })}
      aria-disabled={bloque || undefined}
      aria-describedby={auBord ? idBord : undefined}
      onClick={bloque ? undefined : () => lancer(() => deplacerPrestataireAction({ code: p.code, sens }))}
      className={ICONE}
    >
      <Icone aria-hidden="true" className="size-6" />
    </button>
  );
}
