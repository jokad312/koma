import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Award, Check, Clock, Plus, Undo2 } from "lucide-react";
import { MessageEtat } from "@/components/ui/MessageEtat";
import { nb } from "@/components/ui/Nombre";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { droitAutorise, exigerAdminPage } from "@/lib/auth/droits";
import { dependancesGalerie } from "@/modules/communaute/admin-dependances";
import { lirePhotosAdmin } from "@/modules/communaute/admin-service";
import type { PhotoAdmin } from "@/modules/communaute/admin-types";
import {
  adresseGalerie,
  compterFiles,
  pageGalerieValide,
  paginerPhotos,
  photosDeLaVue,
  VUES_GALERIE,
  vueGalerieValide,
  type ParametresGalerie,
} from "@/modules/communaute/liste-galerie";
import type { OptionsPassOffert } from "@/modules/communaute/pass-offert";
import { lireOptionsPassOffert } from "@/modules/communaute/pass-offert-dependances";
import { AttributionPassOffert } from "./AttributionPassOffert";
import { CoqueAdmin } from "./CoqueAdmin";
import { DepotPhotoWhatsapp } from "./DepotPhotoWhatsapp";
import { FilePhotos } from "./FilePhotos";
import { CarteChiffre } from "./ui/CarteChiffre";
import { FenetreFormulaire } from "./ui/FenetreFormulaire";
import { Pagination } from "./ui/Pagination";
import { Panneau } from "./ui/Panneau";
import { PastilleFiltre } from "./ui/PastilleFiltre";

const CHEMIN = "/admin/galerie";

// Bornes de la date d'accord WhatsApp, en UTC comme celles de la base : ni dans le futur, ni il y a plus d'un an.
function bornesAccord(maintenant: Date): { aujourdhui: string; ilYaUnAn: string } {
  return {
    aujourdhui: maintenant.toISOString().slice(0, 10),
    ilYaUnAn: new Date(maintenant.getTime() - 365 * 86_400_000).toISOString().slice(0, 10),
  };
}

// Page Galerie dans le modèle C de la maquette (C2-a) : en-tête (titre, « + DÉPOSER UNE PHOTO »), 4 cartes de chiffres, panneau avec pastilles
// (« À traiter » par défaut), grille de cartes et pagination de 20, puis le panneau des Pass offerts (droit evenements.gerer seulement).
// Vue et page sont lues dans l'adresse et appliquées aux photos déjà lues (aucune nouvelle requête). « + DÉPOSER UNE PHOTO » (?deposer=1) ouvre le
// formulaire existant dans une fenêtre sur la même route (Q23) ; Échap et × ramènent à la liste avec sa vue.
// Droit galerie.valider (Admin et Assistant) vérifié sur la page elle-même, puis par chaque action et chaque fonction SQL.
export async function GalerieSelonDroit({ locale, recherche = {} }: { locale: Locale; recherche?: Record<string, string | string[] | undefined> }) {
  await connection();
  const { auteur } = await exigerAdminPage(locale, CHEMIN, "galerie.valider");
  const t = await getTranslations("Admin.galerie");
  const lu = await lirePhotosAdmin(dependancesGalerie());
  // Attribution des Pass offerts (story 8.5) : réservée à l'Admin (droit evenements.gerer) ; une lecture impossible masque seulement ce panneau.
  let passOffert: OptionsPassOffert | null = null;
  if (droitAutorise(auteur.role, "evenements.gerer")) {
    try {
      passOffert = await lireOptionsPassOffert(auteur);
    } catch {
      console.error("[galerie] options des Pass offerts illisibles : bloc masqué");
    }
  }
  const { aujourdhui, ilYaUnAn } = bornesAccord(new Date());

  const vue = vueGalerieValide(recherche.vue);
  const dansVue = lu.ok ? photosDeLaVue(lu.photos, vue) : [];
  const page = paginerPhotos(dansVue, pageGalerieValide(recherche.page));
  // Page ramenée à la dernière existante partout (liste, retour de la fenêtre, liens).
  const parametres: ParametresGalerie = { vue, page: page.page };
  const retour = adresseGalerie(parametres);
  // Comme vue et page : un paramètre répété compte par sa première valeur.
  const deposer = [recherche.deposer].flat()[0] === "1";
  const format = new Intl.NumberFormat(locale);
  const n = lu.ok ? compterFiles(lu.photos) : null;
  const cartes = n
    ? [
        { cle: "aValider", icone: Clock, nombre: n["a-valider"] },
        { cle: "realisations", icone: Award, nombre: n.realisations },
        { cle: "retraits", icone: Undo2, nombre: n.retraits },
        { cle: "publiees", icone: Check, nombre: n.publiees },
      ]
    : [];
  // Réalisations validées (publiées, avec leur rang) : les mêmes photos qui portaient ce bloc avant C2-a, retraits demandés compris.
  const eligibles: PhotoAdmin[] = lu.ok ? lu.photos.filter((p) => p.statut === "publiee" && p.realisation?.rang) : [];

  return (
    <CoqueAdmin>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="t-h1 uppercase">{t("titre")}</h1>
          <Link
            href={adresseGalerie(parametres, { deposer: true })}
            className="t-label inline-flex min-h-touch items-center gap-2 rounded-full bg-primary px-6 py-3 uppercase text-on-primary no-underline"
          >
            <Plus aria-hidden="true" className="size-5" />
            {t("deposerPhoto")}
          </Link>
        </div>
        <p className="t-body text-text-secondary">{t("intro")}</p>

        {deposer ? null : lu.ok ? (
          <>
            <section aria-label={t("chiffres.libelle")}>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {cartes.map((c) => (
                  <li key={c.cle} className="grid min-w-0">
                    <CarteChiffre icone={c.icone} chiffre={format.format(c.nombre)} libelle={t(`chiffres.${c.cle}`)} />
                  </li>
                ))}
              </ul>
            </section>

            <Panneau>
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <ul aria-label={t("vues.libelle")} className="flex flex-wrap gap-2">
                    {VUES_GALERIE.map((v) => (
                      <li key={v}>
                        <PastilleFiltre actif={vue === v} href={adresseGalerie({ vue: v, page: 1 })}>
                          {t(`vues.${v}`)}
                        </PastilleFiltre>
                      </li>
                    ))}
                  </ul>
                  <p className="t-label uppercase text-text-primary">{t.rich("nombre", { nombre: dansVue.length, nb })}</p>
                </div>
                <FilePhotos photos={page.lignes} vue={vue} />
                <Pagination page={page.page} total={page.pages} adresse={(x) => adresseGalerie({ ...parametres, page: x })} />
              </div>
            </Panneau>

            {passOffert ? (
              <Panneau titre={t("passOffertPanneau.titre")}>
                <div className="flex flex-col gap-4">
                  <p className="t-body text-text-secondary">{t("passOffertPanneau.intro")}</p>
                  {eligibles.length === 0 ? (
                    <p className="t-body text-text-secondary">{t("passOffertPanneau.vide")}</p>
                  ) : (
                    <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                      {eligibles.map((p) => (
                        <li key={p.id} className="flex min-w-0 flex-col gap-3 rounded-2xl bg-admin-grille p-4 text-text-primary [overflow-wrap:anywhere]">
                          <p className="t-label">
                            {t("passOffertPanneau.photo", {
                              rang: p.realisation?.rang ?? 0,
                              kit: locale === "en" && p.realisation?.kitEn ? p.realisation.kitEn : (p.realisation?.kitFr ?? ""),
                            })}
                          </p>
                          <p className="t-small text-text-secondary">{p.nomAffiche ? t("pseudo", { nom: p.nomAffiche }) : t("sansPseudo")}</p>
                          <AttributionPassOffert photoId={p.id} options={passOffert} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Panneau>
            ) : null}
          </>
        ) : (
          <MessageEtat type="erreur">{t("erreurLecture")}</MessageEtat>
        )}

        {deposer ? (
          <FenetreFormulaire titre={t("depot.titre")} retour={retour} titreLarge>
            <DepotPhotoWhatsapp aujourdhui={aujourdhui} ilYaUnAn={ilYaUnAn} />
          </FenetreFormulaire>
        ) : null}
      </div>
    </CoqueAdmin>
  );
}
