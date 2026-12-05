// Story 9.11 (gain 1) : traductions envoyées au navigateur. Sans liste, next-intl envoie TOUTES les traductions (environ 208 Ko bruts,
// dont 109 Ko pour l'admin) dans chaque page. Seuls les espaces lus par un composant qui tourne dans le navigateur (composant « use client »
// et tout ce qu'il importe) y vont ; les composants serveur lisent toujours tout, côté serveur.
// Le test tests/unit/messages-navigateur.test.ts suit les imports depuis chaque page : un espace lu côté navigateur et absent d'ici le fait
// échouer. Ajouter un composant navigateur qui lit un nouvel espace = l'ajouter ici.

// Site public (layout racine) : envoyé sur toutes les pages, admin comprise.
export const ESPACES_NAVIGATEUR = [
  "Accueil",
  "Bibliotheque",
  "Blog",
  "Catalogue",
  "Commande",
  "Communaute",
  "Composants",
  "Compte",
  "Connexion",
  "Consentement",
  "Contact",
  "Desinscription",
  "Festival",
  "Fiche",
  "Kit",
  "Langue",
  "Menu",
  "NavigateurIntegre",
  "Paiement",
  "Panier",
  "Pass",
  "Preferences",
  "Scan",
  "SessionExpiree",
  "Theme",
  "Whatsapp",
] as const;

// Ajouté sous /admin seulement (layout de l'admin), en plus des espaces publics.
export const ESPACES_ADMIN = ["Admin"] as const;

type Messages = Record<string, unknown>;

// Sous-ensemble des traductions : seulement les espaces demandés (un espace absent des traductions est ignoré).
export function choisirMessages(messages: Messages, espaces: readonly string[]): Messages {
  return Object.fromEntries(espaces.filter((e) => e in messages).map((e) => [e, messages[e]]));
}
