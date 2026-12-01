import { getLocale, getTranslations } from "next-intl/server";
import { Fragment, type ReactNode } from "react";
import { MessageEtat } from "@/components/ui/MessageEtat";
import { Nombre, nb } from "@/components/ui/Nombre";
import { VoirPlus } from "./CartesTaches";
import { commandesParFamille, echecsParPrestataire, formaterUsd, pourcentage, sommeMontants, sommeVue, totalPar, type LigneEchec, type LignePaiement } from "@/modules/tableau-de-bord/calculs";
import { joursFenetre } from "@/modules/tableau-de-bord/periode";
import type { DelaiMesures, DonneesIndicateurs, DonneesTableau, Zone } from "@/modules/tableau-de-bord/queries";

const PRESTATAIRES = ["pawapay", "maishapay", "polar"] as const;
const FAMILLES = ["cosplay", "accessoire", "vetement", "autre", "kit", "pass", "livraison"] as const;

// Une valeur affichée : du texte, « aucune donnée » (zone lue mais vide) ou « illisible » (lecture en échec).
// Les nombres du texte sont dans des <Nombre> (exclus de la traduction automatique du navigateur, A3-bis) : le texte est un ReactNode.
type Valeur = { texte: ReactNode } | { aucune: true } | { illisible: true };
type Ligne = { cle: string; titre: string; valeurs?: [Valeur, Valeur]; cumul?: Valeur; raison?: string; note?: string };

// Tous les indicateurs (page /admin/indicateurs, cible du « Voir plus » de la maquette, C1) : SM-1 à SM-10 et SM-C1 à SM-C7 (PRD §7),
// 7 et 30 jours côte à côte pour chaque indicateur, comme l'ancienne section du tableau de bord (décision de Jonathan du 2026-12-01 : rien de l'existant n'est retiré).
// Un indicateur sans source est écrit « Pas encore mesuré » avec sa raison, jamais remplacé par un zéro (règle 13). Aucune donnée personnelle : que des agrégats.
export async function Indicateurs({ donnees, maintenant }: { donnees: DonneesIndicateurs; maintenant: Date }) {
  const t = await getTranslations("Admin.tableau.indicateurs");
  const te = await getTranslations("Admin.tableau");
  const locale = await getLocale();
  const fenetres = { 7: new Set(joursFenetre(7, maintenant)), 30: new Set(joursFenetre(30, maintenant)) } as const;
  const usd = (c: number) => formaterUsd(c, locale);
  const nomPrestataire = (p: string) => ((PRESTATAIRES as readonly string[]).includes(p) ? te(`prestataires.${p as (typeof PRESTATAIRES)[number]}`) : p);
  const nomFamille = (f: string) => ((FAMILLES as readonly string[]).includes(f) ? te(`familles.${f as (typeof FAMILLES)[number]}`) : f);
  // Listes écrites par la langue de l'écran (séparateurs compris), jamais par des caractères en dur.
  // Chaque élément peut porter des <Nombre> : les séparateurs viennent de formatToParts, les éléments restent des nœuds React.
  const liste = (elements: ReactNode[]) =>
    new Intl.ListFormat(locale, { style: "short", type: "unit" })
      .formatToParts(elements.map((_, i) => String(i)))
      .map((p, i) => <Fragment key={i}>{p.type === "element" ? elements[Number(p.value)] : p.value}</Fragment>);
  const deux = (f: (n: 7 | 30) => Valeur): [Valeur, Valeur] => [f(7), f(30)];
  const ILLISIBLE: Valeur = { illisible: true };
  const AUCUNE: Valeur = { aucune: true };

  const sm1 = (paiements: Zone<LignePaiement[]>) =>
    deux((n) => {
      if (!paiements) return ILLISIBLE;
      const jours = fenetres[n];
      const total = sommeMontants(paiements, jours);
      if (total === 0 && !paiements.some((l) => jours.has(l.jour))) return AUCUNE;
      const parFamille = totalPar(paiements, "famille", jours);
      const parFamilleNb = commandesParFamille(paiements, jours);
      const detail = liste(parFamille.map((f) => t.rich("detailFamille", { famille: nomFamille(f.cle), montant: usd(f.montantCents), commandes: parFamilleNb[f.cle] ?? 0, nb })));
      return { texte: t.rich("valeurSm1", { montant: usd(total), nb, detail: () => detail }) };
    });

  const visites = donnees.visites;
  const compterAction = (action: string, n: 7 | 30) => (visites ? sommeVue(visites, (l) => l.evenements, fenetres[n], (l) => l.action === action) : 0);
  // Sessions distinctes par jour : un visiteur compte au plus une fois par jour, donc la part ne dépasse pas 100 %.
  const sessionsAction = (action: string, n: 7 | 30) => (visites ? sommeVue(visites, (l) => l.sessions, fenetres[n], (l) => l.action === action) : 0);
  const sm2 = deux((n) => {
    if (!visites) return ILLISIBLE;
    const chargements = sessionsAction("chargement_heros", n);
    const clics = sessionsAction("clic_heros", n);
    const part = pourcentage(clics, chargements);
    if (part !== null) return { texte: t.rich("valeurSm2", { part, clics, chargements, nb }) };
    return clics > 0 ? { texte: t.rich("valeurSm2SansPart", { clics, nb }) } : AUCUNE;
  });
  const nombreAction = (action: string) =>
    deux((n) => {
      if (!visites) return ILLISIBLE;
      // Aucune ligne de mesure sur 30 jours : la mesure n'a rien reçu, ce n'est pas un zéro constaté.
      if (visites.length === 0) return AUCUNE;
      return { texte: t.rich("valeurNombre", { nombre: compterAction(action, n), nb }) };
    });

  const origines = donnees.origines;
  const sm7origine = deux((n) => {
    if (!origines) return ILLISIBLE;
    const jours = fenetres[n];
    const par = new Map<string, { commandes: number; montant: number }>();
    for (const l of origines) {
      if (!l.jour || !jours.has(l.jour)) continue;
      const cle = l.origine ?? "";
      const a = par.get(cle) ?? { commandes: 0, montant: 0 };
      a.commandes += l.commandes_payees ?? 0;
      a.montant += Number(l.montant_paye_cents ?? 0);
      par.set(cle, a);
    }
    if (par.size === 0) return AUCUNE;
    const texte = liste(
      [...par.entries()]
        .sort((a, b) => b[1].montant - a[1].montant)
        .map(([o, a]) => t.rich("valeurSm7", { libelle: o === "" ? t("acces") : o, montant: usd(a.montant), commandes: a.commandes, nb })),
    );
    return { texte };
  });

  const codes = donnees.ventesCodes;
  const valeurCodes: Valeur = !codes
    ? ILLISIBLE
    : codes.filter((c) => c.commandesPayees > 0).length === 0
      ? AUCUNE
      : {
          texte: liste(
            codes
              .filter((c) => c.commandesPayees > 0)
              .map((c) => t.rich("valeurCode", { code: c.code, montant: usd(c.montantPayeCents), reduction: usd(c.reductionCents), commandes: c.commandesPayees, nb })),
          ),
        };

  const d2 = donnees.deuxiemesAchats;
  const valeurSm9: Valeur = !d2
    ? ILLISIBLE
    : (() => {
        const part = pourcentage(d2.clientsDeuxAchats, d2.clientsPayants);
        return part === null ? AUCUNE : { texte: t.rich("valeurSm9", { part, deux: d2.clientsDeuxAchats, payants: d2.clientsPayants, nb }) };
      })();

  const entonnoir = donnees.entonnoir;
  const sm10 = deux((n) => {
    if (!entonnoir) return ILLISIBLE;
    const jours = fenetres[n];
    const somme = (etape: string, col: "sessions" | "commandes") => sommeVue(entonnoir, (l) => l[col], jours, (l) => l.etape === etape);
    const v = { fiche: somme("fiche", "sessions"), panier: somme("panier", "sessions"), commande: somme("commande", "commandes"), payee: somme("payee", "commandes"), livree: somme("livree", "commandes") };
    return Object.values(v).every((x) => x === 0) ? AUCUNE : { texte: t.rich("valeurSm10", { ...v, nb }) };
  });

  const echecs = (zone: Zone<LigneEchec[]>): Valeur => {
    if (!zone) return ILLISIBLE;
    const lignes = echecsParPrestataire(zone).filter((e) => e.taux !== null);
    if (lignes.length === 0) return AUCUNE;
    return { texte: liste(lignes.map((e) => t.rich("valeurSmc2", { prestataire: nomPrestataire(e.prestataire), taux: e.taux ?? 0, echouees: e.echouees, terminees: e.terminees, nb }))) };
  };

  const delai = (zone: Zone<DelaiMesures>): Valeur => {
    if (!zone) return ILLISIBLE;
    if (zone.lignesRecues === 0 && zone.lignesEnAttente === 0) return AUCUNE;
    if (zone.delaiMoyenHeures === null) return { texte: t.rich("valeurSmc3Aucune", { attente: zone.lignesEnAttente, nb }) };
    return { texte: t.rich("valeurSmc3", { heures: zone.delaiMoyenHeures, recues: zone.lignesRecues, attente: zone.lignesEnAttente, nb }) };
  };

  // SM-4 (décision 2 du 2026-11-17) : mêmes chiffres que la carte « Événements et Pass vendus » (tableau_chiffres).
  const sm4 = (chiffres: DonneesIndicateurs["chiffres"]) =>
    deux((n) => (chiffres ? { texte: t.rich("valeurSm4", { evenements: chiffres.evenementsAVenir, pass: n === 7 ? chiffres.pass7 : chiffres.pass30, nb }) } : ILLISIBLE));

  const desinscriptions = donnees.desinscriptions;
  const smc5 = deux((n) => (desinscriptions ? { texte: t.rich("valeurNombre", { nombre: sommeVue(desinscriptions, (l) => l.desinscriptions, fenetres[n]), nb }) } : ILLISIBLE));

  const lignes: Ligne[] = [
    { cle: "sm1", titre: t("sm1"), valeurs: sm1(donnees.paiements) },
    { cle: "sm2", titre: t("sm2"), valeurs: sm2 },
    { cle: "sm3", titre: t("sm3"), valeurs: nombreAction("partage_fiche") },
    { cle: "sm4", titre: t("sm4"), valeurs: sm4(donnees.chiffres), note: t("raisonSm4Alertes") },
    { cle: "sm5", titre: t("sm5"), raison: t("raisonSm5") },
    { cle: "sm6", titre: t("sm6"), valeurs: nombreAction("kit_gratuit_recupere"), note: t("raisonSm6Passage") },
    { cle: "sm7origine", titre: t("sm7origine"), valeurs: sm7origine },
    { cle: "sm7code", titre: t("sm7code"), cumul: valeurCodes },
    { cle: "sm8", titre: t("sm8"), raison: t("raisonSm8") },
    { cle: "sm9", titre: t("sm9"), cumul: valeurSm9 },
    { cle: "sm10", titre: t("sm10"), valeurs: sm10, note: t("valeurSm10Sessions") },
    { cle: "smc1", titre: t("smc1"), raison: t("raisonSmc1") },
    { cle: "smc2", titre: t("smc2"), valeurs: [echecs(donnees.echecs7), echecs(donnees.echecs30)] },
    { cle: "smc3", titre: t("smc3"), valeurs: [delai(donnees.delai7), delai(donnees.delai30)] },
    { cle: "smc4", titre: t("smc4"), raison: t("raisonSmc4") },
    { cle: "smc5", titre: t("smc5"), valeurs: smc5 },
    { cle: "smc6", titre: t("smc6"), raison: t("raisonSmc6") },
    { cle: "smc7", titre: t("smc7"), raison: t("raisonSmc7") },
  ];

  const afficher = (v: Valeur) => ("texte" in v ? v.texte : "aucune" in v ? t("aucuneDonnee") : te("erreurLecture"));
  return (
    // Le focus d'arrivée est porté par le titre de la page (TitreFocus) : la section n'est plus une cible d'ancre focalisable.
    <section id="indicateurs" aria-labelledby="tableau-indicateurs" className="flex flex-col gap-3">
      <h2 id="tableau-indicateurs" className="t-label text-[24px] leading-8">
        {t("tous")}
      </h2>
      <p className="t-small text-text-secondary">{t("aide")}</p>
      <ul className="flex flex-col gap-ecart-cartes">
        {lignes.map((l) => (
          <li key={l.cle} className="flex flex-col gap-1 rounded-[20px] border border-admin-contour bg-admin-carte p-4 text-text-primary">
            <h3 className="t-label text-text-primary">{l.titre}</h3>
            {l.valeurs ? (
              <dl className="flex flex-col gap-1">
                {([7, 30] as const).map((n, i) => {
                  const v = (l.valeurs as [Valeur, Valeur])[i];
                  return (
                    <div key={n} className="flex flex-col sm:flex-row sm:gap-3">
                      <dt className="t-small shrink-0 text-text-secondary sm:w-20">{n === 7 ? t("sept") : t("trente")}</dt>
                      <dd className="t-body min-w-0 break-words text-text-primary">{"illisible" in v ? <MessageEtat type="erreur">{afficher(v)}</MessageEtat> : afficher(v)}</dd>
                    </div>
                  );
                })}
              </dl>
            ) : l.cumul ? (
              <dl className="flex flex-col sm:flex-row sm:gap-3">
                <dt className="t-small shrink-0 text-text-secondary sm:w-20">{t("cumul")}</dt>
                <dd className="t-body min-w-0 break-words text-text-primary">{"illisible" in l.cumul ? <MessageEtat type="erreur">{afficher(l.cumul)}</MessageEtat> : afficher(l.cumul)}</dd>
              </dl>
            ) : (
              <p className="t-body text-text-secondary">
                {t("nonMesureRaison", { raison: l.raison ?? "" })}
              </p>
            )}
            {l.note ? <p className="t-small text-text-secondary">{l.note}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

// « Indicateurs » de la maquette (E12 à E15) : Ventes payées (SM-1, total sur 7 et 30 jours, Q13) et Événements et Pass vendus (SM-4),
// puis « Voir plus » vers la page Indicateurs (C1). Zone illisible : elle le dit, jamais un faux zéro.
export async function ApercuIndicateurs({ donnees, maintenant }: { donnees: Pick<DonneesTableau, "paiements" | "chiffres">; maintenant: Date }) {
  const t = await getTranslations("Admin.tableau.indicateurs");
  const ta = await getTranslations("Admin.tableau.apercu");
  const te = await getTranslations("Admin.tableau");
  const locale = await getLocale();
  const paiements = donnees.paiements;
  const chiffres = donnees.chiffres;
  const sm1 = (n: 7 | 30) => {
    if (!paiements) return null;
    const jours = new Set(joursFenetre(n, maintenant));
    if (!paiements.some((l) => jours.has(l.jour))) return t("aucuneDonnee");
    return <Nombre>{formaterUsd(sommeMontants(paiements, jours), locale)}</Nombre>;
  };
  const carte = "flex flex-col gap-2 rounded-[20px] border border-admin-contour bg-admin-carte p-4 text-text-primary";
  return (
    <section aria-labelledby="tableau-apercu-indicateurs" className="flex flex-col gap-3">
      <h2 id="tableau-apercu-indicateurs" className="t-label text-[24px] leading-8">
        {t("titre")}
      </h2>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <li className={carte}>
          <h3 className="t-label">{ta("sm1")}</h3>
          {paiements === null ? (
            <MessageEtat type="erreur">{te("erreurLecture")}</MessageEtat>
          ) : (
            <dl className="flex flex-col gap-1">
              {([7, 30] as const).map((n) => (
                <div key={n} className="flex flex-col">
                  <dt className="t-small text-text-secondary">{n === 7 ? t("sept") : t("trente")}</dt>
                  <dd className="t-body pl-3">{sm1(n)}</dd>
                </div>
              ))}
            </dl>
          )}
        </li>
        <li className={carte}>
          <h3 className="t-label">{ta("evenementsPass")}</h3>
          {chiffres === null ? (
            <MessageEtat type="erreur">{te("erreurLecture")}</MessageEtat>
          ) : (
            <ul className="t-body flex flex-col gap-1">
              <li>{ta.rich("evenements", { nombre: chiffres.evenementsAVenir, nb })}</li>
              <li>{ta.rich("pass7", { nombre: chiffres.pass7, nb })}</li>
              <li>{ta.rich("pass30", { nombre: chiffres.pass30, nb })}</li>
            </ul>
          )}
        </li>
      </ul>
      <VoirPlus href="/admin/indicateurs" texte={ta("voirPlus")} precision={ta("voirPlusIndicateurs")} />
    </section>
  );
}
