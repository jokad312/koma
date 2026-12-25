"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import { Bouton } from "@/components/ui/Bouton";
import { MessageEtat } from "@/components/ui/MessageEtat";
import { renommerUnivers } from "@/modules/catalogue/actions";

const ERREURS = ["nom_invalide", "univers_existe", "univers_introuvable", "non_autorise"] as const;
type Erreur = (typeof ERREURS)[number] | "generique";

// Un univers de la liste, avec son renommage sur place (story 9.9 a). Le succès n'apparaît qu'après la réponse de l'action serveur ; la saisie est
// conservée après un échec. Focus : sur le champ à l'ouverture, de retour sur « Renommer » à la fermeture.
export function LigneUnivers({ id, nomFr, libelle }: { id: string; nomFr: string; libelle: string }) {
  const t = useTranslations("Admin.univers.renommer");
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [nom, setNom] = useState(nomFr);
  const [erreur, setErreur] = useState<Erreur | null>(null);
  const [reussi, setReussi] = useState(false);
  const [enCours, demarrer] = useTransition();
  const enVol = useRef(false);
  const dejaOuvert = useRef(false);
  const champ = useRef<HTMLInputElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const idChamp = useId();
  const idErreur = useId();

  useEffect(() => {
    if (ouvert) {
      dejaOuvert.current = true;
      champ.current?.focus();
    } else if (dejaOuvert.current) bouton.current?.focus();
  }, [ouvert]);

  function surEnvoi(e: FormEvent) {
    e.preventDefault();
    if (enVol.current) return;
    enVol.current = true;
    setErreur(null);
    demarrer(async () => {
      try {
        const r = await renommerUnivers({ id, nomFr: nom });
        if (r.statut === "succes") {
          setReussi(true);
          setOuvert(false);
          router.refresh();
        } else setErreur(ERREURS.find((c) => c === r.erreur) ?? "generique");
      } catch {
        // Réseau coupé : jamais un faux succès, la saisie est conservée.
        setErreur("generique");
      } finally {
        enVol.current = false;
      }
    });
  }

  return (
    <li className="flex flex-col gap-2">
      {ouvert ? (
        <form onSubmit={surEnvoi} noValidate className="flex flex-col items-start gap-3">
          <label htmlFor={idChamp} className="t-label text-text-primary">
            {t("champ", { nom: nomFr })}
          </label>
          <input
            ref={champ}
            id={idChamp}
            type="text"
            autoComplete="off"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            aria-invalid={erreur ? true : undefined}
            aria-describedby={erreur ? idErreur : undefined}
            className="t-body min-h-touch w-full rounded-[14px] border border-border-field bg-admin-champ px-4 py-3 text-text-primary"
          />
          {erreur ? (
            <div id={idErreur}>
              <MessageEtat type="erreur">{t(`erreurs.${erreur}`)}</MessageEtat>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Bouton type="submit" enCours={enCours}>
              {enCours ? t("enCours") : t("enregistrer")}
            </Bouton>
            <Bouton variante="secondaire" type="button" onClick={() => !enVol.current && setOuvert(false)}>
              {t("annuler")}
            </Bouton>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="t-body max-w-full rounded-full bg-admin-univers px-4 py-2 text-admin-sur-univers break-words">{libelle}</span>
          <button
            ref={bouton}
            type="button"
            aria-label={t("boutonNomme", { nom: nomFr })}
            onClick={() => {
              setNom(nomFr);
              setErreur(null);
              setReussi(false);
              setOuvert(true);
            }}
            className="t-label inline-flex min-h-touch items-center text-text-primary underline underline-offset-4"
          >
            {t("bouton")}
          </button>
        </div>
      )}
      {reussi ? <MessageEtat type="succes">{t("succes")}</MessageEtat> : null}
    </li>
  );
}
