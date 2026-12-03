import type { Instrumentation } from "next";
import { routing } from "@/i18n/routing";

// Arrête le démarrage du serveur si une variable obligatoire manque.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { lireEnvServeur } = await import("@/lib/env");
    lireEnvServeur();
  }
}

// Page admin en erreur côté serveur (spec admin/error.tsx, question 2) : une ligne claire dans le journal, avec le chemin sans paramètres et la
// référence (digest) que reçoit aussi admin/error.tsx. Aucun envoi à un service externe ; le message de l'erreur n'est pas repris (Next.js journalise
// déjà l'erreur complète). Les autres pages et les erreurs nées dans le navigateur ne passent pas ici.
// Seules les adresses /{langue}/admin… : jamais /api/admin… (routes serveur, hors du périmètre).
const PAGE_ADMIN = new RegExp(`^/(?:${routing.locales.join("|")})/admin(?:/|$)`);

// Rendu d'une page (ou du layout) : « Page en erreur » ; action serveur d'un formulaire admin : « Action en erreur » ; autre type : « Erreur serveur ».
const LIBELLES: Record<string, string> = { render: "Page en erreur", action: "Action en erreur" };

export const onRequestError: Instrumentation.onRequestError = (erreur, requete, contexte) => {
  const chemin = requete.path.split(/[?#]/)[0];
  if (!PAGE_ADMIN.test(chemin)) return;
  const brut = typeof erreur === "object" && erreur !== null ? (erreur as { digest?: unknown }).digest : undefined;
  const digest = typeof brut === "string" && brut ? brut : null;
  console.error(`[admin] ${LIBELLES[contexte.routeType] ?? "Erreur serveur"} : ${chemin} (référence ${digest ?? "absente"})`);
};
