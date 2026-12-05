// Story 9.11 (gain 4) : lecture de NEXT_PUBLIC_SUPABASE_URL sans zod, pour le code qui tourne aussi dans le navigateur (adresse publique d'une
// photo). lib/env.ts (zod, environ 30 Ko de JavaScript) reste la validation complète côté serveur. Même message qu'env.ts : le nom de la
// variable fautive, jamais sa valeur (règle 4).
export function lireUrlSupabasePublique(valeur: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): string {
  if (!valeur || !URL.canParse(valeur) || !/^https?:$/.test(new URL(valeur).protocol)) {
    throw new Error("Variables d'environnement absentes ou invalides : NEXT_PUBLIC_SUPABASE_URL. Voir .env.example.");
  }
  return valeur;
}
