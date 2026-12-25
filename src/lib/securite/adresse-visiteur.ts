import "server-only";
import { headers } from "next/headers";

// Adresse ajoutée par le proxy de l'hébergeur : la DERNIÈRE de X-Forwarded-For (les précédentes viennent du client, qui peut y écrire ce qu'il veut).
export function derniereAdresse(entete: string | null): string | null {
  const adresses = (entete ?? "").split(",").map((a) => a.trim()).filter(Boolean);
  return adresses.at(-1) ?? null;
}

// Adresse du visiteur pour les limites d'essais (contact, alertes, Scan, mesure) : une seule règle pour tout le site. À hacher avant tout usage :
// jamais stockée ni journalisée en clair. À confirmer sur l'hébergement réel (docs/mise-en-ligne.md) : derrière deux proxys, la dernière adresse
// serait celle du premier proxy, commune à tous les visiteurs.
export async function adresseVisiteur(): Promise<string | null> {
  const h = await headers();
  return derniereAdresse(h.get("x-forwarded-for")) ?? (h.get("x-real-ip")?.trim() || null);
}
