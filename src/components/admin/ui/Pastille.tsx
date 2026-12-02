import type { ReactNode } from "react";

// Pastille d'information de l'admin (story 9.16 b, maquettes C9 à C12 et C16) : « PRIX : … », « UNIVERS : … », statut… Texte seul, sans action.
// id facultatif : une pastille qui décrit un champ (aria-describedby), par exemple « Non enregistré » dans Réglages (C2-c).
export function Pastille({ children, id }: { children: ReactNode; id?: string }) {
  return <span id={id} className="t-label inline-flex min-h-9 items-center rounded-full bg-admin-info px-4 py-1 text-text-primary">{children}</span>;
}
