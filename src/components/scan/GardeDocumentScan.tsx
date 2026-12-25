"use client";

import { useEffect } from "react";

const CHEMIN_SCAN = /^\/(?:fr|en)\/scan(?:\/|$)/;
const MARQUE = "ks-scan-recharge";

// La caméra et le lecteur de Code QR ne sont permis que par les en-têtes de la page de Scan, et ces en-têtes sont ceux du document chargé. Arrivé par une
// navigation interne (après la connexion, ou par « Scanner les Pass »), le navigateur garde ceux de la page précédente : caméra refusée. La page est donc
// rechargée une seule fois ; la marque de session empêche toute boucle si l'adresse d'origine reste inconnue.
export function GardeDocumentScan() {
  useEffect(() => {
    const [document_] = performance.getEntriesByType?.("navigation") ?? [];
    if (!document_) return;
    try {
      if (CHEMIN_SCAN.test(new URL(document_.name, window.location.href).pathname)) {
        sessionStorage.removeItem(MARQUE);
        return;
      }
      if (sessionStorage.getItem(MARQUE)) return;
      sessionStorage.setItem(MARQUE, "1");
    } catch {
      // Stockage de session refusé : sans marque, pas de rechargement (jamais de boucle).
      return;
    }
    window.location.reload();
  }, []);
  return null;
}
