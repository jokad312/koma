import { connection, NextResponse } from "next/server";
import { creerClientService } from "@/lib/supabase/service";

// Route publique : une seule vérification de la base toutes les 10 secondes, partagée par toutes les requêtes (même simultanées). Une rafale d'appels
// n'atteint donc jamais la base ; une limite par adresse, elle, coûterait un appel à la base par requête.
const DUREE_MS = 10_000;
let derniere: { le: number; ok: Promise<boolean> } | null = null;

async function verifierBase(): Promise<boolean> {
  try {
    const { data, error } = await creerClientService().rpc("admin_sante");
    return !error && data === 1;
  } catch {
    return false;
  }
}

export async function GET() {
  await connection();
  const maintenant = Date.now();
  if (!derniere || maintenant - derniere.le >= DUREE_MS) derniere = { le: maintenant, ok: verifierBase() };
  if (!(await derniere.ok)) {
    return NextResponse.json({ ok: false, base: "indisponible" }, { status: 503 });
  }
  return NextResponse.json({ ok: true, base: "connectee" });
}
