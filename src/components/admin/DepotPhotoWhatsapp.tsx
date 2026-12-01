"use client";

import { useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent, type RefObject } from "react";
import { Bouton } from "@/components/ui/Bouton";
import { MessageEtat } from "@/components/ui/MessageEtat";
import { useRouter } from "@/i18n/navigation";
import { lireEnvPublique } from "@/lib/env";
import { demarrerEnvoiTus } from "@/lib/supabase/envoi-tus";
import { demanderEnvoiDepotAction, deposerPhotoWhatsappAction } from "@/modules/communaute/admin-actions";
import { FORMATS_PHOTO_CLIENT, PHOTO_CLIENT_TAILLE_MAX } from "@/modules/communaute/types";
import { CLASSES_PANNEAU, CLASSES_TITRE_PANNEAU } from "./ui/Panneau";
import { useDansFenetre, useEnregistrementFenetre } from "./ui/FenetreFormulaire";

const CHAMP = "t-body min-h-touch w-full rounded-md border border-border-field bg-surface px-4 py-3 text-text-primary";

// Dépôt d'une photo reçue par WhatsApp (story 8.2) : Compte du client par son email s'il en a un, sinon pseudo et ville acceptés ;
// « Accord reçu par WhatsApp le [date] » et « 18 ans ou plus » obligatoires ; capture de l'accord facultative (stockage privé).
// La photo rejoint la file « À valider ». Le succès n'est affiché qu'après la réponse réelle du serveur.
// C2-a : ouvert dans la fenêtre « + DÉPOSER UNE PHOTO » ; la fenêtre porte alors le titre (pas de panneau ni de titre en double) et ne se ferme pas
// pendant l'envoi ; un dépôt réussi libère la saisie (fermeture sans « Quitter sans enregistrer ? »).
export function DepotPhotoWhatsapp({ aujourdhui, ilYaUnAn }: { aujourdhui: string; ilYaUnAn: string }) {
  const t = useTranslations("Admin.galerie.depot");
  const te = useTranslations("Admin.galerie.erreurs");
  const router = useRouter();
  const id = useId();
  const refPhoto = useRef<HTMLInputElement>(null);
  const refCapture = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [afficherNom, setAfficherNom] = useState(false);
  const [nom, setNom] = useState("");
  const [afficherVille, setAfficherVille] = useState(false);
  const [ville, setVille] = useState("");
  const [accordRecu, setAccordRecu] = useState(false);
  const [accordLe, setAccordLe] = useState(aujourdhui);
  const [majeur, setMajeur] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [nomPhoto, setNomPhoto] = useState<string | null>(null);
  const [nomCapture, setNomCapture] = useState<string | null>(null);
  const [etat, setEtat] = useState<{ type: "succes" | "erreur"; texte: string } | null>(null);
  const enVol = useRef(false);
  const dansFenetre = useDansFenetre();
  const { enregistre, source } = useEnregistrementFenetre(enCours);

  const erreur = (code: string) => setEtat({ type: "erreur", texte: te.has(code) ? te(code) : te("generique") });

  async function envoyer(fichier: File): Promise<string | null> {
    const a = await demanderEnvoiDepotAction({ type: fichier.type, taille: fichier.size });
    if (!a.ok) {
      erreur(a.erreur);
      return null;
    }
    const env = lireEnvPublique();
    const tus = await demarrerEnvoiTus({
      fichier,
      contentType: fichier.type,
      objet: a.objet,
      jeton: a.jeton,
      adresseSupabase: env.NEXT_PUBLIC_SUPABASE_URL,
      clePublique: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      onProgression: () => {},
      onReprise: () => {},
    });
    try {
      await tus.terminer;
      return a.objet;
    } catch {
      erreur("envoi_echec");
      return null;
    }
  }

  async function surEnvoi(e: FormEvent) {
    e.preventDefault();
    if (enVol.current) return;
    setEtat(null);
    const photo = refPhoto.current?.files?.[0];
    const capture = refCapture.current?.files?.[0] ?? null;
    if (!photo) return erreur("fichier_manquant");
    for (const f of [photo, capture]) {
      if (f && !Object.hasOwn(FORMATS_PHOTO_CLIENT, f.type)) return erreur("format_invalide");
      if (f && f.size > PHOTO_CLIENT_TAILLE_MAX) return erreur("fichier_trop_lourd");
    }
    if (!accordRecu || accordLe === "" || accordLe > aujourdhui || accordLe < ilYaUnAn) return erreur("accord_manquant");
    if (!majeur) return erreur("majorite");
    enVol.current = true;
    setEnCours(true);
    try {
      const objetPhoto = await envoyer(photo);
      if (!objetPhoto) return;
      const objetCapture = capture ? await envoyer(capture) : null;
      if (capture && !objetCapture) return;
      const r = await deposerPhotoWhatsappAction({ objetPhoto, objetCapture, email, afficherNom, nom, afficherVille, ville, accordLe, accordRecu, majeur });
      if (!r.ok) return erreur(r.erreur);
      setEtat({ type: "succes", texte: t("succes") });
      enregistre();
      // Formulaire remis entièrement à zéro : rien de la personne précédente (date, choix d'affichage) n'est réutilisé.
      setEmail("");
      setAfficherNom(false);
      setNom("");
      setAfficherVille(false);
      setVille("");
      setAccordRecu(false);
      setAccordLe(aujourdhui);
      setMajeur(false);
      if (refPhoto.current) refPhoto.current.value = "";
      if (refCapture.current) refCapture.current.value = "";
      setNomPhoto(null);
      setNomCapture(null);
      router.refresh();
    } catch {
      erreur("generique");
    } finally {
      enVol.current = false;
      setEnCours(false);
    }
  }

  return (
    <form {...source} onSubmit={surEnvoi} noValidate className={`flex flex-col gap-4 text-text-primary ${dansFenetre ? "" : CLASSES_PANNEAU}`}>
      {dansFenetre ? null : <h2 className={CLASSES_TITRE_PANNEAU}>{t("titre")}</h2>}
      <p className="t-small text-text-secondary">{t("intro")}</p>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-photo`} className="t-label text-text-primary">
          {t("photo")}
        </label>
        <ChampFichier refChamp={refPhoto} id={`${id}-photo`} aide={`${id}-formats`} nom={nomPhoto} surChoix={setNomPhoto} desactive={enCours} />
        <p id={`${id}-formats`} className="t-small text-text-secondary">
          {t("formats")}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-email`} className="t-label text-text-primary">
          {t("email")}
        </label>
        <input id={`${id}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={enCours} className={CHAMP} aria-describedby={`${id}-email-aide`} />
        <p id={`${id}-email-aide`} className="t-small text-text-secondary">
          {t("emailAide")}
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="t-label mb-1 text-text-primary">{t("affichage")}</legend>
        <label className="flex min-h-touch cursor-pointer items-center gap-3">
          <input type="checkbox" checked={afficherNom} onChange={(e) => setAfficherNom(e.target.checked)} disabled={enCours} className="size-6 shrink-0" />
          <span className="t-body text-text-primary">{t("afficherNom")}</span>
        </label>
        {afficherNom ? (
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-nom`} className="t-small text-text-primary">
              {t("nom")}
            </label>
            <input id={`${id}-nom`} value={nom} onChange={(e) => setNom(e.target.value)} maxLength={40} disabled={enCours} className={CHAMP} />
          </div>
        ) : null}
        <label className="flex min-h-touch cursor-pointer items-center gap-3">
          <input type="checkbox" checked={afficherVille} onChange={(e) => setAfficherVille(e.target.checked)} disabled={enCours} className="size-6 shrink-0" />
          <span className="t-body text-text-primary">{t("afficherVille")}</span>
        </label>
        {afficherVille ? (
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-ville`} className="t-small text-text-primary">
              {t("ville")}
            </label>
            <input id={`${id}-ville`} value={ville} onChange={(e) => setVille(e.target.value)} maxLength={60} disabled={enCours} className={CHAMP} />
          </div>
        ) : null}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-touch cursor-pointer items-center gap-3">
          <input type="checkbox" checked={accordRecu} onChange={(e) => setAccordRecu(e.target.checked)} disabled={enCours} className="size-6 shrink-0" />
          <span className="t-body text-text-primary">{t("accordRecu")}</span>
        </label>
        <label htmlFor={`${id}-date`} className="sr-only">
          {t("accordDate")}
        </label>
        <input id={`${id}-date`} type="date" value={accordLe} min={ilYaUnAn} max={aujourdhui} onChange={(e) => setAccordLe(e.target.value)} disabled={enCours} className="t-body min-h-touch rounded-md border border-border-field bg-surface px-3" />
      </div>

      <label className="flex min-h-touch cursor-pointer items-center gap-3">
        <input type="checkbox" checked={majeur} onChange={(e) => setMajeur(e.target.checked)} disabled={enCours} className="size-6 shrink-0" />
        <span className="t-body text-text-primary">{t("majeur")}</span>
      </label>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-capture`} className="t-label text-text-primary">
          {t("capture")}
        </label>
        <ChampFichier refChamp={refCapture} id={`${id}-capture`} aide={`${id}-capture-aide`} nom={nomCapture} surChoix={setNomCapture} desactive={enCours} />
        <p id={`${id}-capture-aide`} className="t-small text-text-secondary">
          {t("captureAide")}
        </p>
      </div>

      <div>
        <Bouton type="submit" enCours={enCours}>
          {t("deposer")}
        </Bouton>
      </div>
      <div role="status">{etat ? <MessageEtat type={etat.type}>{etat.texte}</MessageEtat> : null}</div>
    </form>
  );
}

// Champ fichier en français (C2-a, retour du 2026-12-01) : l'affichage natif (« Choose File / No file chosen ») dépend de la langue du navigateur.
// Le libellé est le bouton visible « Choisir une photo » ; le champ natif, masqué visuellement, reste atteignable au clavier (focus montré sur la
// pastille, Entrée ou Espace ouvrent le sélecteur) ; le nom du fichier choisi est affiché et annoncé avec le champ.
function ChampFichier({
  refChamp,
  id,
  aide,
  nom,
  surChoix,
  desactive,
}: {
  refChamp: RefObject<HTMLInputElement | null>;
  id: string;
  aide: string;
  nom: string | null;
  surChoix: (nom: string | null) => void;
  desactive: boolean;
}) {
  const t = useTranslations("Admin.galerie.depot");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary has-[:disabled]:opacity-60">
        <label
          htmlFor={id}
          className="t-button inline-flex min-h-touch cursor-pointer items-center justify-center rounded-full bg-admin-filtre px-5 py-3 uppercase text-admin-sur-filtre"
        >
          {t("choisirPhoto")}
        </label>
        <input
          ref={refChamp}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={desactive}
          onChange={(e) => surChoix(e.target.files?.[0]?.name ?? null)}
          aria-describedby={`${aide} ${id}-nom`}
          className="sr-only"
        />
      </div>
      <p id={`${id}-nom`} className="t-small min-w-0 break-all text-text-secondary">
        {nom ? t("photoChoisie", { nom }) : t("aucunePhoto")}
      </p>
    </div>
  );
}
