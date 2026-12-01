import "server-only";
import type { AuteurCompte } from "@/lib/auth/auteur";
import { creerClientService } from "@/lib/supabase/service";
import { lireMesuresARecevoir, lireTachesRemboursement } from "@/modules/commande/admin-queries";
import type { LigneEchec, LignePaiement } from "./calculs";
import { joursFenetre, minuitGoma } from "./periode";

// Lecture du tableau de bord (story 9.8, partie 2 ; tableau_chiffres depuis 9.16 c). Seules sources : les fonctions d'agrégats tableau_*, les vues de
// la story 9.7 et les compteurs de tâches déjà existants. Jamais une table de Commande, de Compte ou de client. Toutes les
// lectures passent par le client service, côté serveur ; chaque zone échoue seule (null) : jamais un zéro inventé.
export type Zone<T> = T | null;

export type CommandePayee = { numero: string; totalCents: number; prestataire: string; familles: string[] };
export type DelaiMesures = { lignesRecues: number; lignesEnAttente: number; delaiMoyenHeures: number | null };
export type LigneVisite = { jour: string | null; action: string | null; evenements: number | null; sessions: number | null };
export type LigneEntonnoir = { jour: string | null; etape: string | null; sessions: number | null; commandes: number | null };
export type LigneOrigine = { jour: string | null; origine: string | null; commandes_payees: number | null; montant_paye_cents: number | null };
export type VenteCode = { code: string; commandesPayees: number; reductionCents: number; montantPayeCents: number };
export type DeuxiemesAchats = { clientsPayants: number; clientsDeuxAchats: number };
export type CarteTache = { cle: CleTache; nombre: number | null; href: string };
// Cartes de chiffres et « Événements et Pass vendus » (story 9.16 c, tableau_chiffres) : depuis le début, sauf les Pass (7 et 30 jours).
export type Chiffres = {
  produitsPublies: number;
  commandesPayees: number;
  revenuCents: number;
  tentativesReussies: number;
  tentativesTerminees: number;
  evenementsAVenir: number;
  pass7: number;
  pass30: number;
};
// Tâches de l'aperçu « À faire » du tableau de bord (C1 : la liste complète est sur la page « À faire »).
export type CleTache = "mesures" | "annulations";

// Tableau de bord (C1) : seulement ce qu'il affiche (cartes de chiffres, graphiques, Performance du jour, nouvelles commandes payées,
// aperçus « À faire » et « Indicateurs »). La liste complète des indicateurs a sa page (/admin/indicateurs, lireIndicateurs).
export type DonneesTableau = {
  commandesPayees: Zone<CommandePayee[]>;
  paiements: Zone<LignePaiement[]>;
  taches: CarteTache[];
  chiffres: Zone<Chiffres>;
  // Commandes payées aujourd'hui à Goma (Performance du jour), lues même quand la liste montre 7 jours.
  ventesJour: Zone<CommandePayee[]>;
};

// Page Indicateurs (C1) : SM-1 à SM-10 et SM-C1 à SM-C7 sur 7 et 30 jours.
export type DonneesIndicateurs = {
  paiements: Zone<LignePaiement[]>;
  echecs7: Zone<LigneEchec[]>;
  echecs30: Zone<LigneEchec[]>;
  delai7: Zone<DelaiMesures>;
  delai30: Zone<DelaiMesures>;
  visites: Zone<LigneVisite[]>;
  entonnoir: Zone<LigneEntonnoir[]>;
  origines: Zone<LigneOrigine[]>;
  ventesCodes: Zone<VenteCode[]>;
  deuxiemesAchats: Zone<DeuxiemesAchats>;
  desinscriptions: Zone<{ jour: string | null; desinscriptions: number | null }[]>;
  chiffres: Zone<Chiffres>;
};

// Exécute une lecture : en cas d'erreur, journal sans donnée et zone vide (null).
async function lire<T>(nom: string, fn: () => Promise<T>): Promise<Zone<T>> {
  try {
    return await fn();
  } catch {
    console.error(`[tableau-de-bord] lecture impossible : ${nom}`);
    return null;
  }
}

// Nombre attendu (PostgREST renvoie bigint et numeric en nombres JSON) ; une chaîne numérique est acceptée. Tout autre format lève :
// la zone devient illisible (lire), jamais un zéro inventé.
function entier(v: unknown): number {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (typeof n === "number" && Number.isFinite(n)) return n;
  throw new Error("Valeur numérique inattendue.");
}

// PostgREST plafonne chaque réponse (1 000 lignes par défaut) : on lit page par page, avec un tri complet et stable, jusqu'à la dernière.
const TAILLE_PAGE = 1000;
async function lirePages<T>(page: (de: number, a: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const lignes: T[] = [];
  for (let de = 0; ; de += TAILLE_PAGE) {
    const { data, error } = await page(de, de + TAILLE_PAGE - 1);
    if (error) throw new Error(error.message);
    lignes.push(...(data ?? []));
    if (!data || data.length < TAILLE_PAGE) return lignes;
  }
}

// Paiements vérifiés par jour, prestataire et famille, sur 30 jours pleins (tableau_paiements).
function lirePaiements(admin: ClientService, p_auteur: never, maintenant: Date): Promise<Zone<LignePaiement[]>> {
  return lire("paiements", async () => {
    const { data, error } = await admin.rpc("tableau_paiements", { p_auteur, p_depuis: minuitGoma(29, maintenant).toISOString() });
    if (error) throw new Error(error.message);
    return (data ?? []).map((l) => ({ jour: l.jour, prestataire: l.prestataire, famille: l.famille, commandes: entier(l.commandes), montant_cents: entier(l.montant_cents) }));
  });
}

function lireChiffres(admin: ClientService, p_auteur: never): Promise<Zone<Chiffres>> {
  return lire("chiffres", async () => {
    const { data, error } = await admin.rpc("tableau_chiffres", { p_auteur });
    const ligne = data?.[0];
    if (error || !ligne) throw new Error(error?.message ?? "vide");
    return {
      produitsPublies: entier(ligne.produits_publies),
      commandesPayees: entier(ligne.commandes_payees),
      revenuCents: entier(ligne.revenu_cents),
      tentativesReussies: entier(ligne.tentatives_reussies),
      tentativesTerminees: entier(ligne.tentatives_terminees),
      evenementsAVenir: entier(ligne.evenements_a_venir),
      pass7: entier(ligne.pass_7),
      pass30: entier(ligne.pass_30),
    };
  });
}

// Les fonctions de la partie 1 reçoivent l'auteur construit depuis la session vérifiée et revérifient l'Admin en base.
// Les types générés les déclarent avec un Json : l'auteur est passé tel quel, comme dans les autres modules.
export async function lireTableauDeBord(args: { auteur: AuteurCompte; maintenant: Date; commandesSurSeptJours: boolean }): Promise<DonneesTableau> {
  const { auteur, maintenant } = args;
  const admin = creerClientService();
  const p_auteur = auteur as never;
  const depuisCommandes = minuitGoma(args.commandesSurSeptJours ? 6 : 0, maintenant).toISOString();

  const lireCommandesPayees = (p_depuis: string) =>
    lire("commandes payées", async () => {
      const { data, error } = await admin.rpc("tableau_commandes_payees", { p_auteur, p_depuis });
      if (error) throw new Error(error.message);
      return (data ?? []).map((c) => ({ numero: c.numero, totalCents: entier(c.total_cents), prestataire: c.prestataire, familles: c.familles }));
    });
  const lectureCommandes = lireCommandesPayees(depuisCommandes);
  // Sans ?periode=7, la liste est déjà celle d'aujourd'hui : une seule lecture.
  const lectureVentesJour = args.commandesSurSeptJours ? lireCommandesPayees(minuitGoma(0, maintenant).toISOString()) : lectureCommandes;

  const [commandesPayees, paiements, taches, chiffres, ventesJour] = await Promise.all([
    lectureCommandes,
    lirePaiements(admin, p_auteur, maintenant),
    lireCartesTaches(),
    lireChiffres(admin, p_auteur),
    lectureVentesJour,
  ]);

  return { commandesPayees, paiements, taches, chiffres, ventesJour };
}

// Page Indicateurs (C1) : mêmes sources qu'avant sur le tableau de bord (fonctions d'agrégats de la 9.8, vues de la 9.7), aucun nouveau calcul.
export async function lireIndicateurs(args: { auteur: AuteurCompte; maintenant: Date }): Promise<DonneesIndicateurs> {
  const { auteur, maintenant } = args;
  const admin = creerClientService();
  const p_auteur = auteur as never;
  const depuis30 = minuitGoma(29, maintenant).toISOString();
  const depuis7 = minuitGoma(6, maintenant).toISOString();
  // Premier jour de la plus grande fenêtre utile aux vues (30 jours pleins).
  const premierJour = joursFenetre(30, maintenant)[0];

  const [paiements, echecs7, echecs30, delai7, delai30, visites, entonnoir, origines, ventesCodes, deuxiemesAchats, desinscriptions, chiffres] = await Promise.all([
    lirePaiements(admin, p_auteur, maintenant),
    lire("échecs de paiement (7 jours)", () => lireEchecs(admin, p_auteur, depuis7)),
    lire("échecs de paiement (30 jours)", () => lireEchecs(admin, p_auteur, depuis30)),
    lire("délai des mesures (7 jours)", () => lireDelai(admin, p_auteur, depuis7)),
    lire("délai des mesures (30 jours)", () => lireDelai(admin, p_auteur, depuis30)),
    lire("visites", () =>
      lirePages((de, a) =>
        admin.from("vue_visites_jour").select("jour, action, langue, appareil, evenements, sessions").gte("jour", premierJour).order("jour").order("action").order("langue").order("appareil").range(de, a),
      ),
    ),
    lire("entonnoir", async () => {
      const { data, error } = await admin.from("vue_entonnoir_jour").select("jour, etape, sessions, commandes").gte("jour", premierJour);
      if (error) throw new Error(error.message);
      return data ?? [];
    }),
    lire("ventes par origine", () =>
      lirePages((de, a) =>
        admin.from("vue_ventes_origine").select("jour, origine, commandes_payees, montant_paye_cents").gte("jour", premierJour).order("jour").order("origine", { nullsFirst: true }).range(de, a),
      ),
    ),
    lire("ventes par Code promo", async () => {
      const { data, error } = await admin.from("vue_ventes_code_promo").select("code, commandes_payees, reduction_cents, montant_paye_cents").order("code");
      if (error) throw new Error(error.message);
      return (data ?? []).flatMap((v) =>
        v.code ? [{ code: v.code, commandesPayees: entier(v.commandes_payees), reductionCents: entier(v.reduction_cents), montantPayeCents: entier(v.montant_paye_cents) }] : [],
      );
    }),
    lire("deuxièmes achats", async () => {
      const { data, error } = await admin.from("vue_deuxiemes_achats").select("clients_payants, clients_deux_achats").maybeSingle();
      if (error || !data) throw new Error(error?.message ?? "vide");
      return { clientsPayants: entier(data.clients_payants), clientsDeuxAchats: entier(data.clients_deux_achats) };
    }),
    lire("désinscriptions", async () => {
      const { data, error } = await admin.from("vue_desinscriptions_jour").select("jour, desinscriptions").gte("jour", premierJour);
      if (error) throw new Error(error.message);
      return data ?? [];
    }),
    lireChiffres(admin, p_auteur),
  ]);

  return { paiements, echecs7, echecs30, delai7, delai30, visites, entonnoir, origines, ventesCodes, deuxiemesAchats, desinscriptions, chiffres };
}

type ClientService = ReturnType<typeof creerClientService>;

async function lireEchecs(admin: ClientService, p_auteur: never, p_depuis: string): Promise<LigneEchec[]> {
  const { data, error } = await admin.rpc("tableau_echecs_paiement", { p_auteur, p_depuis });
  if (error) throw new Error(error.message);
  return (data ?? []).map((e) => ({
    prestataire: e.prestataire,
    moyen: e.moyen,
    tentatives: entier(e.tentatives),
    reussies: entier(e.reussies),
    echouees_client: entier(e.echouees_client),
    echouees_prestataire: entier(e.echouees_prestataire),
    abandonnees: entier(e.abandonnees),
    en_cours: entier(e.en_cours),
  }));
}

async function lireDelai(admin: ClientService, p_auteur: never, p_depuis: string): Promise<DelaiMesures> {
  const { data, error } = await admin.rpc("tableau_delai_mesures", { p_auteur, p_depuis });
  const ligne = data?.[0];
  if (error || !ligne) throw new Error(error?.message ?? "vide");
  return { lignesRecues: entier(ligne.lignes_recues), lignesEnAttente: entier(ligne.lignes_en_attente), delaiMoyenHeures: ligne.delai_moyen_heures === null ? null : Number(ligne.delai_moyen_heures) };
}

// Cartes de tâche de l'aperçu « À faire » (E9, E10) : Mesures à recevoir et Demandes d'annulation, lues par les requêtes existantes
// (stories 6.5, 6.6). La liste des tâches est sur la page « À faire » (C1) ; les messages de contact, sur le badge « Messages » du menu. Un compteur illisible vaut null (la carte l'indique) : jamais un faux zéro.
async function lireCartesTaches(): Promise<CarteTache[]> {
  const [mesures, argent] = await Promise.all([
    lire("tâche mesures", async () => (await lireMesuresARecevoir()).total),
    lire("tâches d'argent", () => lireTachesRemboursement()),
  ]);
  return [
    { cle: "mesures", nombre: mesures, href: "/admin/taches" },
    { cle: "annulations", nombre: argent ? argent.filter((t) => t.type === "demande").length : null, href: "/admin/taches" },
  ];
}
