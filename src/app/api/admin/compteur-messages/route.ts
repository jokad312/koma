import { connection, NextResponse } from "next/server";
import { DroitRefuseError, exigerDroit } from "@/lib/auth/droits";
import { compterMessagesNouveaux } from "@/modules/admin/queries";

// C3 : compteur du badge « Messages » du menu admin, relu par le navigateur après chaque changement de page (src/components/admin/useCompteurMessages.ts).
// La coquille est rendue par le layout admin, qui n'est pas rendu de nouveau à chaque navigation : sans cette relecture, le compteur resterait figé.
// Lecture existante (compterMessagesNouveaux), réservée au droit de lire les messages (« messages.traiter », celui de la page Messages) vérifié sur le serveur
// AVANT toute lecture : sans ce droit (Assistant), 403 et aucune lecture en base. Une simple requête GET, hors de la file des
// navigations de Next.js : elle ne retarde jamais l'affichage d'une page. Réponse jamais mise en cache. Lecture impossible : nombre null (jamais un faux zéro).
const SANS_CACHE = { "Cache-Control": "no-store" };

export async function GET() {
  await connection();
  try {
    await exigerDroit("messages.traiter");
  } catch (e) {
    const statut = e instanceof DroitRefuseError && e.code === "KS_NON_CONNECTE" ? 401 : e instanceof DroitRefuseError && e.code === "KS_DROIT_REFUSE" ? 403 : 500;
    if (statut === 500) console.error("[admin] compteur de messages : vérification du droit impossible");
    return NextResponse.json({ nombre: null }, { status: statut, headers: SANS_CACHE });
  }
  return NextResponse.json({ nombre: await compterMessagesNouveaux() }, { headers: SANS_CACHE });
}
