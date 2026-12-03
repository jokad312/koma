"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { RoleAuteur } from "@/lib/auth/auteur";

// Rôle du cadre admin, transmis par CoqueAdmin aux composants clients de la zone de contenu (admin/error.tsx : lien vers la première page du menu).
// Sans cadre (visiteur, Compte sans rôle, rôle illisible) : aucun fournisseur, donc null.
const ContexteRoleAdmin = createContext<RoleAuteur>(null);

export function FournisseurRoleAdmin({ role, children }: { role: RoleAuteur; children: ReactNode }) {
  return <ContexteRoleAdmin value={role}>{children}</ContexteRoleAdmin>;
}

export function useRoleAdmin(): RoleAuteur {
  return useContext(ContexteRoleAdmin);
}
