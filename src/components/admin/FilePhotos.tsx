"use client";

import { useLocale, useTranslations } from "next-intl";
import { ImageIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Bouton } from "@/components/ui/Bouton";
import { MessageEtat } from "@/components/ui/MessageEtat";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formaterDateBoutique } from "@/lib/dates";
import { refuserPhotoAction, retirerPhotoAdminAction, validerPhotoAction } from "@/modules/communaute/admin-actions";
import type { PhotoAdmin } from "@/modules/communaute/admin-types";
import { fileDe, type FileGalerie, type VueGalerie } from "@/modules/communaute/liste-galerie";
import { ChampTexte } from "./ChampTexte";
import { Pastille } from "./ui/Pastille";

type Action = "valider" | "refuser" | "retirer";

// Actions de chaque file (story 8.2, inchangées) : une photo en attente se valide ou se refuse, une photo publiée se retire.
const ACTIONS: Record<FileGalerie, Action[]> = { "a-valider": ["valider", "refuser"], realisations: ["valider", "refuser"], retraits: ["retirer"], publiees: ["retirer"] };
const ETIQUETTES: Partial<Record<FileGalerie, "aValider" | "realisation" | "retrait">> = { "a-valider": "aValider", realisations: "realisation", retraits: "retrait" };

// Photos de la vue choisie sur la page « Galerie » (story 8.2 ; C2-a : grille de cartes, photo en haut, informations et boutons dessous). Dans la vue
// « À traiter », chaque carte porte l'étiquette de sa file. « Refuser » et « Retirer » sont irréversibles : une confirmation est demandée. Chaque décision
// n'est annoncée qu'après la réponse réelle du serveur (règle 13), dans une zone d'état hors de la liste (la carte peut disparaître quand la liste est relue).
export function FilePhotos({ photos, vue }: { photos: PhotoAdmin[]; vue: VueGalerie }) {
  const t = useTranslations("Admin.galerie");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [enCours, setEnCours] = useState<{ id: string; action: Action } | null>(null);
  const [aConfirmer, setAConfirmer] = useState<{ id: string; action: Action } | null>(null);
  const [retour, setRetour] = useState<{ type: "succes" | "erreur"; texte: string } | null>(null);
  const enVol = useRef(false);
  // Textes alternatifs saisis avant « Valider et publier » (règle 7), propres à chaque photo ; jamais perdus en cas d'erreur.
  const [alts, setAlts] = useState<Record<string, { fr: string; en: string }>>({});
  const [altManquant, setAltManquant] = useState<{ id: string; champ: "fr" | "en" } | null>(null);
  const altDe = (id: string) => alts[id] ?? { fr: "", en: "" };
  const saisirAlt = (id: string, champ: "fr" | "en", valeur: string) => {
    setAlts((a) => ({ ...a, [id]: { ...(a[id] ?? { fr: "", en: "" }), [champ]: valeur } }));
    if (altManquant?.id === id && altManquant.champ === champ) setAltManquant(null);
  };

  async function agir(id: string, action: Action) {
    if (enVol.current) return;
    const alt = altDe(id);
    if (action === "valider") {
      const invalide = (v: string) => v.trim() === "" || [...v.trim()].length > 200;
      // Texte anglais sans champ (site en français uniquement, 2026-11-22) : le serveur y copie le français.
      const champ = invalide(alt.fr) ? "fr" : null;
      if (champ) {
        setAltManquant({ id, champ });
        document.getElementById(`galerie-alt-${champ}-${id}`)?.focus();
        return;
      }
    }
    enVol.current = true;
    setEnCours({ id, action });
    setAConfirmer(null);
    setRetour(null);
    try {
      const r =
        action === "valider"
          ? await validerPhotoAction({ id, altFr: alt.fr, altEn: alt.en })
          : action === "refuser"
            ? await refuserPhotoAction({ id })
            : await retirerPhotoAdminAction({ id });
      if (r.ok) {
        setRetour({ type: "succes", texte: t(`succes.${action}`) });
        router.refresh();
      } else if (r.erreur === "alt_invalide") {
        // Refus du serveur (caractère invisible, par exemple) : le champ est signalé et reçoit le focus, la saisie est gardée.
        setAltManquant({ id, champ: "fr" });
        document.getElementById(`galerie-alt-fr-${id}`)?.focus();
      } else {
        setRetour({ type: "erreur", texte: t.has(`erreurs.${r.erreur}`) ? t(`erreurs.${r.erreur}`) : t("erreurs.generique") });
      }
    } catch {
      setRetour({ type: "erreur", texte: t("erreurs.generique") });
    } finally {
      enVol.current = false;
      setEnCours(null);
    }
  }

  const occupe = enCours !== null;

  const carte = (p: PhotoAdmin) => {
    const file = fileDe(p);
    const actions = ACTIONS[file];
    const etiquette = vue === "a-traiter" ? ETIQUETTES[file] : undefined;
    const date = formaterDateBoutique(p.creeLe, locale) ?? "";
    const confirmation = aConfirmer?.id === p.id ? aConfirmer.action : null;
    return (
      <li key={p.id} data-carte-photo="" className="flex min-w-0 flex-col gap-4 rounded-2xl bg-admin-grille p-4 text-text-primary">
        {p.apercu ? (
          // Aperçu signé de courte durée (photo en attente) ou adresse publique : pas d'optimisation d'image.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.apercu} alt={t("alt", { date })} width={400} height={300} loading="lazy" className="aspect-[4/3] w-full rounded-2xl bg-admin-champ object-cover" />
        ) : (
          <div className="grid aspect-[4/3] w-full place-items-center rounded-2xl bg-admin-champ text-text-secondary">
            <span className="flex flex-col items-center gap-1">
              <ImageIcon aria-hidden="true" className="size-16" strokeWidth={1.5} />
              <span className="t-small">{t("apercuAbsent")}</span>
            </span>
          </div>
        )}
        {etiquette ? (
          <div>
            <Pastille>{t(`etiquette.${etiquette}`)}</Pastille>
          </div>
        ) : null}
        <div className="flex min-w-0 flex-col gap-1 [overflow-wrap:anywhere]">
          <p className="t-label text-text-primary">{p.source === "whatsapp" ? t("source.whatsapp") : t("source.compte")}</p>
          <p className="t-small text-text-secondary">{t("recueLe", { date })}</p>
          <p className="t-small text-text-secondary">{p.nomAffiche ? t("pseudo", { nom: p.nomAffiche }) : t("sansPseudo")}</p>
          <p className="t-small text-text-secondary">{p.ville ? t("ville", { ville: p.ville }) : t("sansVille")}</p>
          {p.accordWhatsappLe ? <p className="t-small text-text-secondary">{t("accordWhatsapp", { date: formaterDateBoutique(p.accordWhatsappLe, locale) ?? p.accordWhatsappLe })}</p> : null}
          {p.capture ? <p className="t-small text-text-secondary">{t("captureJointe")}</p> : null}
          {p.realisation ? (
            <>
              <p className="t-label text-text-primary">{t("realisation.kit", { kit: locale === "en" && p.realisation.kitEn ? p.realisation.kitEn : p.realisation.kitFr })}</p>
              <p className="t-small text-text-secondary">
                {t("realisation.preuve", { commande: p.realisation.commande, date: formaterDateBoutique(p.realisation.payeLe, locale) ?? p.realisation.payeLe })}
              </p>
              {p.realisation.rang ? <p className="t-small text-text-secondary">{t("realisation.rang", { rang: p.realisation.rang })}</p> : null}
            </>
          ) : null}
          {p.retraitDemande ? <p className="t-label text-text-primary">{t("retraitDemande")}</p> : null}
          {actions.includes("valider") ? (
            <div className="mt-2 flex flex-col gap-3">
              {(["fr"] as const).map((champ) => (
                <ChampTexte
                  key={champ}
                  id={`galerie-alt-${champ}-${p.id}`}
                  name={`alt_${champ}`}
                  libelle={t(`altSaisie.${champ}.libelle`)}
                  aide={t(`altSaisie.${champ}.aide`)}
                  valeur={altDe(p.id)[champ]}
                  onChange={(v) => saisirAlt(p.id, champ, v)}
                  erreur={altManquant?.id === p.id && altManquant.champ === champ ? t("erreurs.alt_invalide") : null}
                />
              ))}
            </div>
          ) : null}
          {confirmation ? (
            <div className="mt-2 flex flex-col gap-2">
              <p className="t-small text-text-primary">{t(`confirmation.${confirmation}`)}</p>
              <div className="flex flex-wrap gap-2">
                <Bouton variante="secondaire" onClick={() => agir(p.id, confirmation)} enCours={enCours?.id === p.id}>
                  {t(`confirmation.oui.${confirmation}`)}
                </Bouton>
                <Bouton variante="secondaire" onClick={() => setAConfirmer(null)}>
                  {t("confirmation.non")}
                </Bouton>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2 border-t-2 border-text-primary pt-3">
              {actions.map((a) => (
                <Bouton
                  key={a}
                  variante={a === "valider" ? "principal" : "secondaire"}
                  onClick={() => (a === "valider" ? agir(p.id, a) : !occupe && setAConfirmer({ id: p.id, action: a }))}
                  enCours={enCours?.id === p.id && enCours.action === a}
                  aria-disabled={occupe || undefined}
                  aria-label={t(`actions.${a}Photo`, { date })}
                >
                  {t(`actions.${a}`)}
                </Bouton>
              ))}
            </div>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="status" aria-live="polite">
        {retour ? <MessageEtat type={retour.type}>{retour.texte}</MessageEtat> : null}
      </div>
      {photos.length === 0 ? (
        <p className="t-body text-text-secondary">{t(`vide.${vue}`)}</p>
      ) : (
        <ul aria-label={t("liste")} className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {photos.map((p) => carte(p))}
        </ul>
      )}
    </div>
  );
}
