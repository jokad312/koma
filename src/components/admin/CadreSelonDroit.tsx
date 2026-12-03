import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { lireSessionVerifiee } from "@/lib/auth/compte";
import { lireRole } from "@/lib/auth/droits";
import type { RoleAuteur } from "@/lib/auth/auteur";
import { CoqueAdmin } from "./CoqueAdmin";

// C3 : choix du cadre de l'admin (menu, bandeau), rendu par le layout admin une seule fois pour toutes les pages admin. Un layout partagé reste affiché pendant la
// navigation d'une page admin à l'autre : seule la zone de contenu montre le Squelette de la page qui charge (avant C3, chaque page rendait sa coquille
// sous son propre Suspense et tout le cadre disparaissait pendant le chargement : « écran noir »).
// Ce composant ne fait que choisir d'afficher le cadre : la coquille n'est dessinée que pour un rôle de l'espace admin, Admin ou Assistant (lu en base ;
// décision de Jonathan du 2026-12-03), jamais pour « connecté » seul. Un visiteur, un Compte sans rôle ou bénévole, ou une vérification impossible : la page
// seule, sans cadre (jamais le cadre par défaut). Conséquence acceptée : un Assistant qui tape l'adresse d'une page qui lui est refusée voit son menu
// pendant le chargement, puis la 404. Chaque page garde sa propre vérification
// (exigerAdminPage, src/lib/auth/droits.ts) : redirection vers la connexion, 404, ou droit plus précis.
export async function CadreSelonDroit({ children }: { children: ReactNode }) {
  let role: RoleAuteur = null;
  try {
    const session = await lireSessionVerifiee();
    if (session) role = await lireRole(session.compteId);
  } catch (e) {
    // Les signaux internes de Next.js (prérendu de la coque, redirection) doivent remonter : les avaler figerait la page sans cadre et journaliserait une
    // fausse panne (relevé dans le journal de la CI de C3, 2026-12-03). Toute autre erreur : la page seule.
    unstable_rethrow(e);
    console.error("[admin] Rôle illisible : page affichée sans le cadre admin");
    role = null;
  }
  if (role !== "admin" && role !== "assistant") return children;
  return <CoqueAdmin role={role}>{children}</CoqueAdmin>;
}

