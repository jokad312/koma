"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useSignalerModification } from "@/components/admin/GardeModifications";
import { Pastille } from "@/components/admin/ui/Pastille";
import { Bouton } from "@/components/ui/Bouton";
import { MessageEtat } from "@/components/ui/MessageEtat";
import { prixPourSaisie } from "@/lib/argent";
import { enregistrerReglage, type EtatReglage } from "@/modules/admin/actions";
import type { CleReglage, CodeErreurAdmin } from "@/modules/admin/types";

const CHAMP = "t-body min-h-touch w-full min-w-0 rounded-md border border-border-field bg-surface px-4 py-3 text-text-primary";

type Props = {
  cle: CleReglage;
  // Valeur lue en base au chargement (texte, centimes pour un forfait) ; null = absente (« Valeur à fixer », jamais de valeur de repli).
  valeur: string | null;
};

// Par clé : textes d'interface, forme du champ et code d'erreur de champ. L'unité (USD, pièces, minutes…) est lue dans `<texte>.unite` quand elle existe.
const CONFIG: Record<CleReglage, { texte: string; champ: "texte" | "tel" | "usd" | "entier" | "multiligne"; erreur: CodeErreurAdmin }> = {
  nom_site: { texte: "nomSite", champ: "texte", erreur: "nom_invalide" },
  numero_whatsapp: { texte: "numeroWhatsapp", champ: "tel", erreur: "numero_invalide" },
  forfait_livraison_goma_cents: { texte: "forfaitGoma", champ: "usd", erreur: "forfait_goma_invalide" },
  forfait_livraison_bukavu_cents: { texte: "forfaitBukavu", champ: "usd", erreur: "forfait_bukavu_invalide" },
  retrait_goma_fr: { texte: "retraitFr", champ: "multiligne", erreur: "retrait_fr_invalide" },
  retrait_goma_en: { texte: "retraitEn", champ: "multiligne", erreur: "retrait_en_invalide" },
  plafond_fabrication: { texte: "plafond", champ: "entier", erreur: "plafond_invalide" },
  delai_paiement: { texte: "delaiPaiement", champ: "entier", erreur: "delai_paiement_invalide" },
  frais_annulation_pass: { texte: "fraisAnnulationPass", champ: "entier", erreur: "frais_annulation_invalide" },
  delai_stand_heures: { texte: "delaiStand", champ: "entier", erreur: "delai_stand_invalide" },
  relances_rythme_jours: { texte: "relancesRythme", champ: "entier", erreur: "relances_rythme_invalide" },
  session_inactivite_heures: { texte: "sessionInactivite", champ: "entier", erreur: "session_inactivite_invalide" },
};

// C2-c : un réglage = une ligne de formulaire dans le panneau de son groupe (libellé une seule fois, champ et unité, bouton discret, aide, erreur
// et succès de la ligne). Le succès n'apparaît qu'après la réponse de l'action serveur ; la saisie est conservée après un échec. « Non enregistré »
// tant que la saisie diffère de la dernière valeur enregistrée ; cet état est signalé au garde de la page.
export function FormulaireReglage({ cle, valeur }: Props) {
  const t = useTranslations("Admin.reglages");
  const { texte, champ, erreur: erreurChamp } = CONFIG[cle];
  const estUsd = champ === "usd";
  // Un forfait est gardé en centimes : le champ le montre en USD.
  const versSaisie = (v: string) => (estUsd && /^[0-9]+$/.test(v) ? prixPourSaisie(Number(v)) : v);
  const [etat, action, enCours] = useActionState<EtatReglage | null, FormData>(enregistrerReglage, null);
  const refChamp = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  // Champ contrôlé et jamais remonté : le focus reste en place. La saisie prend la valeur rendue par le serveur à chaque réponse.
  const [saisie, setSaisie] = useState(valeur === null ? "" : versSaisie(valeur));
  // Dernière valeur enregistrée, dans la forme du champ (lue au chargement, puis celle renvoyée par un succès).
  const [enregistree, setEnregistree] = useState(valeur === null ? "" : versSaisie(valeur));
  // Saisie au moment de l'envoi : une saisie changée pendant l'envoi n'est jamais écrasée par la réponse.
  const [envoyee, setEnvoyee] = useState<string | null>(null);
  const [dernierEtat, setDernierEtat] = useState(etat);
  if (etat !== dernierEtat) {
    setDernierEtat(etat);
    if (etat) {
      const rendue = etat.statut === "succes" ? versSaisie(etat.valeur) : etat.valeur;
      if (etat.statut === "succes") setEnregistree(rendue);
      if (envoyee === null || saisie === envoyee) setSaisie(rendue);
    }
  }
  const modifie = saisie !== enregistree;
  useSignalerModification(modifie);
  const idChamp = useId();
  const idAide = useId();
  const idUnite = useId();
  const idErreur = useId();
  const idAFixer = useId();
  const idNonEnregistre = useId();

  // Après un échec, le focus revient sur le champ.
  useEffect(() => {
    if (etat?.statut === "erreur") refChamp.current?.focus();
  }, [etat]);

  const erreur = etat?.statut === "erreur" ? etat.erreur : null;
  const erreurDeChamp = erreur === erreurChamp;
  const unite = t.has(`${texte}.unite`) ? t(`${texte}.unite`) : null;
  const aFixer = enregistree === "";
  // Ordre lu par un lecteur d'écran : erreur, unité, pastilles, aide.
  const decrit = [erreurDeChamp ? idErreur : null, unite ? idUnite : null, aFixer ? idAFixer : null, modifie ? idNonEnregistre : null, idAide]
    .filter(Boolean)
    .join(" ");
  // Le succès n'est montré que tant que la saisie n'a pas changé depuis.
  const succes = etat?.statut === "succes" && !modifie;

  const commun = {
    ref: refChamp,
    id: idChamp,
    name: "valeur",
    autoComplete: "off",
    value: saisie,
    "aria-invalid": erreurDeChamp || undefined,
    "aria-describedby": decrit,
    className: CHAMP,
  };

  return (
    <div data-reglage={cle} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label htmlFor={idChamp} className="t-label text-text-primary">
          {t(`${texte}.libelle`)}
        </label>
        {/* Conteneurs toujours présents : une pastille n'est jamais insérée à côté d'un texte que la traduction du navigateur aurait remplacé. */}
        <span className="contents">{aFixer ? <Pastille id={idAFixer}>{t("valeurAFixer")}</Pastille> : null}</span>
        <span className="contents">{modifie ? <Pastille id={idNonEnregistre}>{t("nonEnregistre")}</Pastille> : null}</span>
      </div>
      <form action={action} onSubmit={() => setEnvoyee(saisie)} className="flex flex-wrap items-start gap-3">
        <input type="hidden" name="cle" value={cle} />
        <div className="flex min-w-0 flex-[1_1_12rem] items-center gap-2">
          {champ === "multiligne" ? (
            <textarea {...commun} rows={3} onChange={(e) => setSaisie(e.target.value)} />
          ) : (
            <input
              {...commun}
              type={champ === "tel" ? "tel" : "text"}
              inputMode={champ === "tel" ? "tel" : estUsd ? "decimal" : champ === "entier" ? "numeric" : undefined}
              onChange={(e) => setSaisie(e.target.value)}
            />
          )}
          {unite ? (
            <span id={idUnite} className="t-label shrink-0 text-text-secondary">
              {unite}
            </span>
          ) : null}
        </div>
        <Bouton type="submit" variante="secondaire" enCours={enCours} aria-label={t(`${texte}.bouton`)}>
          {t("enregistrer")}
        </Bouton>
      </form>
      {erreurDeChamp && erreur ? (
        <p id={idErreur} role="alert" className="t-small text-danger">
          {t(`erreurs.${erreur}`)}
        </p>
      ) : null}
      <p id={idAide} className="t-small text-text-secondary">
        {t(`${texte}.aide`)}
      </p>
      {erreur && !erreurDeChamp ? <MessageEtat type="erreur">{t(`erreurs.${erreur === "non_autorise" ? "non_autorise" : "generique"}`)}</MessageEtat> : null}
      {succes ? <MessageEtat type="succes">{t("succes")}</MessageEtat> : null}
    </div>
  );
}
