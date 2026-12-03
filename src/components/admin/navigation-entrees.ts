// Entrées de la navigation de l'admin (story 9.10 ; ordre des maquettes depuis 9.16 b, décision Q6) : groupes avec titre, seulement les pages qui existent (chaque story qui crée une page admin ajoute sa ligne ici).
// « droit » : droit exigé par la page (exigerAdminPage) ; l'entrée n'est montrée qu'au rôle qui l'a (C3, décision de Jonathan du 2026-12-03 : le menu de
// l'Assistant ne propose que les pages qu'il peut ouvrir, aucune entrée qui mène à une 404).
// L'entrée « taches » mène à la page « À faire » (C1, Q2 : libellé renommé, adresse /admin/taches inchangée).
import { droitAutorise, type Droit } from "@/lib/auth/matrice-droits";
import type { RoleAuteur } from "@/lib/auth/auteur";

export type EntreeNavigation = { cle: string; href: string; droit: Droit };
export type GroupeNavigation = { cle: "navigation" | "communaute" | "reglages"; entrees: readonly EntreeNavigation[] };

export const GROUPES: readonly GroupeNavigation[] = [
  {
    cle: "navigation",
    entrees: [
      { cle: "tableau", href: "/admin", droit: "admin.acceder" },
      // Page Indicateurs (C1, Q1) : réservée à l'Admin, comme la page (droits chiffre_affaires.voir et paiements.graphiques).
      { cle: "indicateurs", href: "/admin/indicateurs", droit: "admin.acceder" },
      { cle: "commandes", href: "/admin/commandes", droit: "commandes.voir" },
      { cle: "taches", href: "/admin/taches", droit: "admin.acceder" },
      { cle: "produits", href: "/admin/produits", droit: "produits.modifier" },
      { cle: "univers", href: "/admin/univers", droit: "produits.modifier" },
      { cle: "utilisateurs", href: "/admin/utilisateurs", droit: "roles.gerer" },
    ],
  },
  {
    cle: "communaute",
    entrees: [
      { cle: "evenements", href: "/admin/evenements", droit: "evenements.gerer" },
      // Écran de Scan (story 7.6) : hors du dossier /admin (plein écran sur téléphone), mais réservé à l'administration.
      { cle: "scan", href: "/scan", droit: "pass.scanner" },
      { cle: "galerie", href: "/admin/galerie", droit: "galerie.valider" },
      { cle: "blog", href: "/admin/blog", droit: "blog.gerer" },
      { cle: "messages", href: "/admin/messages", droit: "messages.traiter" },
    ],
  },
  {
    cle: "reglages",
    entrees: [
      { cle: "prestataires", href: "/admin/prestataires", droit: "prestataires.gerer" },
      { cle: "codesPromo", href: "/admin/codes-promo", droit: "codes_promo.gerer" },
      { cle: "reglages", href: "/admin/reglages", droit: "reglages.modifier" },
    ],
  },
];

// Sur mobile, la barre du bas garde les entrées de tous les jours (UX-DR42) ; le reste passe par le bouton ☰ « Plus ».
export const PRINCIPALES: readonly string[] = ["tableau", "commandes", "taches"];

// « /admin » est le tableau de bord : il n'est courant que sur sa propre page, jamais sur les sous-pages.
export function estCourante(chemin: string, href: string): boolean {
  return href === "/admin" ? chemin === href : chemin === href || chemin.startsWith(`${href}/`);
}

// Groupe sans entrée visible : retiré (pas de titre de groupe seul).
export function entreesVisibles(role: RoleAuteur): readonly GroupeNavigation[] {
  return GROUPES.map((g) => ({ ...g, entrees: g.entrees.filter((e) => droitAutorise(role, e.droit)) })).filter((g) => g.entrees.length > 0);
}

// Première page que le menu propose au rôle (lien de retour de admin/error.tsx) : mêmes droits que le menu, jamais une adresse écrite en dur.
// Aucune page proposée (pas de rôle de l'espace admin) : null.
export function premierePage(role: RoleAuteur): EntreeNavigation | null {
  return entreesVisibles(role)[0]?.entrees[0] ?? null;
}
