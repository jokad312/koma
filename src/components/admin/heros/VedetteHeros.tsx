"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent } from "react";
import { useSignalerModification } from "@/components/admin/GardeModifications";
import { Bouton } from "@/components/ui/Bouton";
import { MessageEtat } from "@/components/ui/MessageEtat";
import { useRouter } from "@/i18n/navigation";
import { choisirVedette } from "@/modules/accueil/heros-actions";

// Classes des champs des réglages (FormulaireReglage) ; liste sans flèche native, chevron dessiné à droite (C2-d).
const LISTE = "t-body min-h-touch w-full min-w-0 appearance-none rounded-md border border-border-field bg-surface py-3 pl-4 pr-12 text-text-primary";

// Choix du Cosplay vedette parmi les cosplays publiés. Le succès n'est affiché qu'après la réponse réelle de la base.
// C2-d : une ligne comme les réglages (libellé une seule fois, liste, bouton discret « Enregistrer » à côté, aide, erreur et succès).
export function VedetteHeros({ cosplays, courant }: { cosplays: Array<{ id: string; titre: string }>; courant: string | null }) {
  const t = useTranslations("Admin.reglages.heros");
  const tr = useTranslations("Admin.reglages");
  const router = useRouter();
  const id = useId();
  const [choix, setChoix] = useState(courant ?? "");
  // Dernier choix enregistré (au chargement, puis après un succès) : un autre choix est signalé au garde de la page (C2-c).
  const [enregistre, setEnregistre] = useState(courant ?? "");
  useSignalerModification(choix !== enregistre);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const enVol = useRef(false);

  async function surEnvoi(e: FormEvent) {
    e.preventDefault();
    if (enVol.current) return;
    enVol.current = true;
    setEnCours(true);
    setErreur(null);
    setMessage(null);
    try {
      const r = await choisirVedette({ produitId: choix === "" ? null : choix });
      if (r.statut === "erreur") {
        setErreur(t.has(`erreurs.${r.erreur}`) ? t(`erreurs.${r.erreur}`) : t("erreurs.generique"));
        return;
      }
      setEnregistre(choix);
      setMessage(choix === "" ? t("vedette.retiree") : t("vedette.succes"));
      router.refresh();
    } catch {
      setErreur(t("erreurs.generique"));
    } finally {
      enVol.current = false;
      setEnCours(false);
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-2">
      <label htmlFor={id} className="t-label text-text-primary">
        {t("vedette.libelle")}
      </label>
      <form onSubmit={surEnvoi} noValidate className="flex flex-wrap items-start gap-3">
        <div className="relative min-w-0 flex-[1_1_12rem]">
          <select id={id} name="vedette" value={choix} onChange={(e) => setChoix(e.target.value)} aria-describedby={erreur ? `${id}-erreur ${id}-aide` : `${id}-aide`} aria-invalid={erreur ? true : undefined} className={LISTE}>
            <option value="">{t("vedette.aucune")}</option>
            {cosplays.map((c) => (
              <option key={c.id} value={c.id}>
                {c.titre}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-text-secondary" />
        </div>
        <Bouton type="submit" variante="secondaire" enCours={enCours} aria-label={t("vedette.bouton")}>
          {tr("enregistrer")}
        </Bouton>
      </form>
      <p id={`${id}-aide`} className="t-small text-text-secondary">
        {cosplays.length === 0 ? t("vedette.aucunPublie") : t("vedette.aide")}
      </p>
      {erreur ? (
        <div id={`${id}-erreur`}>
          <MessageEtat type="erreur">{erreur}</MessageEtat>
        </div>
      ) : null}
      <div role="status" className="t-small text-text-primary">
        {message}
      </div>
    </div>
  );
}
