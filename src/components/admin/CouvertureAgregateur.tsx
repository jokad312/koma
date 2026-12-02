"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Bouton } from "@/components/ui/Bouton";
import { MessageEtat } from "@/components/ui/MessageEtat";
import { ajouterCoupleAction, confirmerCoupleAction, retirerCoupleAction } from "@/modules/paiement/actions";
import type { CoupleCouverture, ErreurCouverture, ResultatCouverture } from "@/modules/paiement/couverture";
import type { CodePrestataire } from "@/modules/paiement/types";
import { useDansFenetre, useEnregistrementFenetre } from "./ui/FenetreFormulaire";

type Champ = "pays" | "operateur" | "source";

// Champ de la page relié à chaque erreur (UX-DR44) : l'erreur s'affiche sous le champ et est reliée par aria-describedby.
const CHAMP_DE_L_ERREUR: Partial<Record<ErreurCouverture, Champ>> = {
  source_manquante: "source",
  source_invalide: "source",
  pays_invalide: "pays",
  operateur_invalide: "operateur",
  couple_existant: "operateur",
};

function nomPays(code: string, langue: string): string {
  try {
    return new Intl.DisplayNames([langue], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

// Couverture d'un Agrégateur (story 5.1) : les couples pays-opérateur viennent de sa documentation officielle et de ses contrats, avec leur source.
// C2-b : ouverte dans la fenêtre « Couverture de … » (?couverture=) ; la fenêtre porte alors le titre (pas de titre en double), Échap ne ferme pas pendant
// un enregistrement et un ajout réussi libère la saisie (fermeture sans « Quitter sans enregistrer ? »).
// Un couple reste « À vérifier » tant que Jonathan ne le confirme pas ; seul un couple confirmé d'un Agrégateur actif sert au paiement.
export function CouvertureAgregateur({ prestataire, nom, couples }: { prestataire: CodePrestataire; nom: string; couples: CoupleCouverture[] }) {
  const t = useTranslations("Admin.prestataires.couverture");
  const langue = useLocale();
  const router = useRouter();
  const id = useId();
  const [enCours, demarrer] = useTransition();
  const [pays, setPays] = useState("");
  const [operateur, setOperateur] = useState("");
  const [source, setSource] = useState("");
  const [erreur, setErreur] = useState<ErreurCouverture | null>(null);
  const dansFenetre = useDansFenetre();
  const { enregistre, source: sourceSaisie } = useEnregistrementFenetre(enCours);

  const champ = erreur ? CHAMP_DE_L_ERREUR[erreur] : undefined;
  const erreurGenerale = erreur && !champ ? erreur : null;

  function lancer(operation: () => Promise<ResultatCouverture>, apresSucces?: () => void) {
    setErreur(null);
    demarrer(async () => {
      try {
        const resultat = await operation();
        if (resultat.ok) apresSucces?.();
        else setErreur(resultat.erreur);
      } catch {
        setErreur("generique");
      }
      router.refresh();
    });
  }

  const idErreur = (c: Champ) => `${id}-${c}-erreur`;
  // Aide du champ (pays, source) toujours reliée ; pendant une erreur, l'erreur est lue d'abord, puis l'aide.
  const AIDES: Partial<Record<Champ, string>> = { pays: `${id}-aide-pays`, source: `${id}-aide-source` };
  const lieErreur = (c: Champ) => {
    const ids = [champ === c ? idErreur(c) : null, AIDES[c] ?? null].filter(Boolean).join(" ");
    return { ...(champ === c ? { "aria-invalid": true } : {}), ...(ids ? { "aria-describedby": ids } : {}) };
  };
  const CLASSE_CHAMP = "min-h-touch rounded-md border border-border-field bg-surface px-3";

  return (
    <section aria-labelledby={dansFenetre ? undefined : `${id}-titre`} aria-label={dansFenetre ? t("titre", { prestataire: nom }) : undefined} className={`flex flex-col gap-3 ${dansFenetre ? "" : "border-t border-border pt-3"}`}>
      {dansFenetre ? null : (
        <h3 id={`${id}-titre`} className="t-label text-text-primary">
          {t("titre", { prestataire: nom })}
        </h3>
      )}
      {couples.length === 0 ? (
        <p className="t-small text-text-secondary">{t("vide")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {couples.map((c) => {
            const couple = `${nomPays(c.pays, langue)} · ${c.operateur}`;
            return (
              <li key={c.id} className="flex flex-col gap-2 rounded-md border border-border p-3">
                <p className="t-label text-text-primary">{couple}</p>
                <p className="t-small text-text-primary" data-etat={c.etat}>
                  {t(`etat.${c.etat}`)}
                </p>
                <p className="t-small text-text-secondary">{t("source", { source: c.source })}</p>
                <div className="flex flex-wrap gap-3">
                  {c.etat === "a_verifier" ? (
                    <Bouton variante="secondaire" enCours={enCours} onClick={() => lancer(() => confirmerCoupleAction(c.id))}>
                      {t("confirmer", { couple })}
                    </Bouton>
                  ) : null}
                  <Bouton variante="secondaire" enCours={enCours} onClick={() => lancer(() => retirerCoupleAction(c.id))}>
                    {t("retirer", { couple })}
                  </Bouton>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <form
        {...sourceSaisie}
        className="flex flex-col gap-3"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          lancer(
            () => ajouterCoupleAction({ prestataire, pays, operateur, source }),
            () => {
              enregistre();
              setPays("");
              setOperateur("");
              setSource("");
            },
          );
        }}
      >
        {/* Dans la fenêtre (titre de niveau 1), le sous-titre passe au niveau 2 : aucun niveau sauté. */}
        <TitreAjout niveau={dansFenetre ? 2 : 4}>{t("ajouter.titre")}</TitreAjout>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-pays`} className="t-small text-text-primary">
            {t("ajouter.pays")}
          </label>
          <input id={`${id}-pays`} value={pays} onChange={(e) => setPays(e.target.value)} maxLength={2} autoCapitalize="characters" className={CLASSE_CHAMP} {...lieErreur("pays")} />
          <p id={`${id}-aide-pays`} className="t-small text-text-secondary">
            {t("ajouter.aidePays")}
          </p>
          {champ === "pays" ? (
            <p id={idErreur("pays")} role="alert" className="t-small text-danger">
              {t(`erreurs.${erreur}`)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-operateur`} className="t-small text-text-primary">
            {t("ajouter.operateur")}
          </label>
          <input id={`${id}-operateur`} value={operateur} onChange={(e) => setOperateur(e.target.value)} maxLength={40} className={CLASSE_CHAMP} {...lieErreur("operateur")} />
          {champ === "operateur" ? (
            <p id={idErreur("operateur")} role="alert" className="t-small text-danger">
              {t(`erreurs.${erreur}`)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-source`} className="t-small text-text-primary">
            {t("ajouter.source")}
          </label>
          <input id={`${id}-source`} value={source} onChange={(e) => setSource(e.target.value)} maxLength={300} className={CLASSE_CHAMP} {...lieErreur("source")} />
          <p id={`${id}-aide-source`} className="t-small text-text-secondary">
            {t("ajouter.aideSource")}
          </p>
          {champ === "source" ? (
            <p id={idErreur("source")} role="alert" className="t-small text-danger">
              {t(`erreurs.${erreur}`)}
            </p>
          ) : null}
        </div>
        {erreurGenerale ? <MessageEtat type="erreur">{t(`erreurs.${erreurGenerale}`)}</MessageEtat> : null}
        <div>
          <Bouton type="submit" variante="secondaire" enCours={enCours}>
            {t("ajouter.bouton", { prestataire: nom })}
          </Bouton>
        </div>
      </form>
    </section>
  );
}

function TitreAjout({ niveau, children }: { niveau: 2 | 4; children: string }) {
  const Titre = niveau === 2 ? "h2" : "h4";
  return <Titre className="t-label text-text-primary">{children}</Titre>;
}
