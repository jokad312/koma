// Story 9.11 : mesure de performance avant/après, sur le build de production local.
// Usage : `npm run build`, `npm start -- -p 3200`, puis `node scripts/mesurer-perf.mjs avant` (ou `apres`). Adresse : MESURE_URL.
// `verifier` : passe une fois chaque parcours (session admin, panier, et l'interaction de chaque page) sans ralentissement ni mesure,
// et vérifie que chaque interaction a bien eu son effet ; à lancer avant toute mesure.
// Filtres facultatifs : MESURE_PAGES=accueil,fiche (pages), MESURE_ETAPES=lighthouse,inp,captures (étapes), MESURE_PASSAGES=3.
// Sortie : docs/mesures-perf/<phase>/ (ignoré par Git) : rapports Lighthouse JSON, inp.json, resume.json, resume.md, captures/.
//
// Profil : Lighthouse 12.8.2 (npx, hors package.json), mobile par défaut (Moto G Power émulé, 4G lente simulée : 150 ms,
// 1,6 Mbit/s, processeur ×4). INP : Playwright, mêmes conditions (débit et latence par CDP, processeur ×4), interactions réelles,
// lu par PerformanceObserver natif (type « event »). Médiane de MESURE_PASSAGES passages.
//
// Données TEST_ sur la base de .env.local (koma-dev) : 8 cosplays TEST_ publiés (photos dessinées ici, aucune image tierce),
// 13 événements TEST_ publiés (12 par page : « Voir plus » a une suite), un Compte admin TEST_ et 2 photos TEST_ en attente dans la
// Galerie (bucket privé galerie-attente). Tout est supprimé à la fin, même en cas d'échec, puis compté (0 attendu).
// Aucun paiement, aucune notification, aucun email ni statut simulé (règle 13) : le panier reste un panier, rien n'est commandé ;
// le formulaire de connexion est envoyé avec une adresse invalide (refusée par le serveur, aucun email ne part).
// Chaque interaction est faite par rôle et nom accessible (getByRole), puis son effet est vérifié (sinon : arrêt, nettoyage).
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const PHASE = process.argv[2];
// « nettoyer » : supprime seulement les données TEST_ (mesure interrompue) puis les compte.
// gain-N : mesure après un gain ; temoin-N : même mesure sans le gain, le même jour (comparaison sans écart de machine) (pages touchées seulement, MESURE_PAGES), dans son propre dossier.
if (!["avant", "apres", "verifier", "nettoyer"].includes(PHASE) && !/^(gain|temoin)-[0-9]+$/.test(PHASE ?? "")) {
  console.error("usage : node scripts/mesurer-perf.mjs avant|apres|gain-N|temoin-N|verifier|nettoyer");
  process.exit(2);
}
const BASE = (process.env.MESURE_URL ?? "http://localhost:3200").replace(/\/+$/, "");
const RACINE = join("docs/mesures-perf", PHASE);
const PASSAGES = Number(process.env.MESURE_PASSAGES ?? 3);
const LIGHTHOUSE = "lighthouse@12.8.2";
const AUTEUR_JSON = { type: "systeme", nom: "mesure 9.11 TEST" };
const AUTEUR = JSON.stringify(AUTEUR_JSON);
const PREFIXE = "test-perf-911";
const EMAIL_PREFIXE = `${PREFIXE}-`;
const DOSSIER_PHOTOS = PREFIXE;
const NB_EVENEMENTS = 13;
const evenements = Array.from({ length: NB_EVENEMENTS }, (_, i) => ({
  id: `00000000-0000-4000-8911-00000000e0${(i + 1).toString(16).padStart(2, "0")}`,
  slug: `${PREFIXE}-festival-${i + 1}`,
}));
const photosGalerie = [1, 2].map((i) => {
  const id = `00000000-0000-4000-8911-00000000a0${String(i).padStart(2, "0")}`;
  return { id, objet: `photos-clients/${id}.jpg`, nom: `TEST_ Mesure ${i}` };
});
const NB_COSPLAYS = 8;
const cosplays = Array.from({ length: NB_COSPLAYS }, (_, i) => ({
  id: `00000000-0000-4000-8911-${String(i + 1).padStart(12, "0")}`,
  slug: `${PREFIXE}-cosplay-${i + 1}`,
  fichier: `${DOSSIER_PHOTOS}/cosplay-${i + 1}.jpg`,
}));
const FICHE = `/fr/cosplays/${cosplays[0].slug}`;

// Pages : [clé, chemin Lighthouse, session, interaction pour l'INP, chemin de l'INP s'il diffère]. Décision 3b : l'INP de l'admin se mesure sur
// les pastilles de la Galerie (koma-dev n'a aucune commande : la liste Commandes ne changerait pas) ; Lighthouse reste sur /fr/admin (2a).
const PAGES = [
  ["accueil", "/fr", "visiteur", "menu"],
  ["catalogue", "/fr/cosplays", "visiteur", "menu"],
  ["fiche", FICHE, "visiteur", "taille-et-ajout"],
  ["panier", "/fr/panier", "panier", "menu"],
  ["connexion", "/fr/connexion", "visiteur", "formulaire"],
  ["admin", "/fr/admin", "admin", "pastille-galerie", "/fr/admin/galerie"],
  ["festival", "/fr/festival", "visiteur", "voir-plus"],
];
const filtre = (nom) => (process.env[nom] ?? "").split(",").map((c) => c.trim()).filter(Boolean);
const PAGES_CHOISIES = filtre("MESURE_PAGES").length ? PAGES.filter(([c]) => filtre("MESURE_PAGES").includes(c)) : PAGES;
const ETAPES = filtre("MESURE_ETAPES").length ? filtre("MESURE_ETAPES") : ["lighthouse", "inp", "captures"];

function lireEnv() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Variables déjà définies.
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publique = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secrete = process.env.SUPABASE_SECRET_KEY;
  if (!url || !publique || !secrete) throw new Error("variables Supabase absentes (.env.local)");
  return { url, publique, secrete };
}
const env = lireEnv();
const service = createClient(env.url, env.secrete, { auth: { persistSession: false, autoRefreshToken: false } });

function sql(requete) {
  const dossier = mkdtempSync(join(tmpdir(), "mesure-911-"));
  const fichier = join(dossier, "requete.sql");
  writeFileSync(fichier, ["do $bloc$", "begin", `perform set_config('ks.auteur', '${AUTEUR}', true);`, requete, "end", "$bloc$;"].join("\n"));
  const r = spawnSync("npx", ["supabase", "db", "query", "--linked", "-f", fichier], { encoding: "utf8", shell: true });
  rmSync(dossier, { recursive: true, force: true });
  if (r.status !== 0 || /"error"|ERROR/.test(r.stdout + r.stderr)) throw new Error(`SQL en échec : ${(r.stdout + r.stderr).slice(0, 1200)}`);
}

const listeIds = () => cosplays.map((c) => `'${c.id}'`).join(",");
const listeEvenements = () => evenements.map((e) => `'${e.id}'`).join(",");
const listePhotosGalerie = () => photosGalerie.map((p) => `'${p.id}'`).join(",");

async function comptesTest() {
  const { data, error } = await service.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error(`liste des Comptes : ${error.message}`);
  return data.users.filter((u) => (u.email ?? "").startsWith(EMAIL_PREFIXE)).map((u) => u.id);
}

async function nettoyer() {
  const comptes = await comptesTest();
  const liste = comptes.length > 0 ? comptes.map((c) => `'${c}'`).join(",") : "null";
  sql(`delete from public.ligne_panier where produit_id in (${listeIds()}) or panier_id in (select id from public.panier where compte_id in (${liste}));
delete from public.panier where compte_id in (${liste});
delete from public.photo_galerie where id in (${listePhotosGalerie()}) or compte_id in (${liste});
delete from public.type_pass where evenement_id in (${listeEvenements()});
delete from public.evenement where id in (${listeEvenements()}) or slug like '${PREFIXE}-festival%';
alter table public.produit disable trigger produit_publie_complet;
delete from public.produit_photo where produit_id in (${listeIds()});
delete from public.variante where produit_id in (${listeIds()});
delete from public.produit where id in (${listeIds()}) or slug like '${PREFIXE}-%';
alter table public.produit enable trigger produit_publie_complet;`);
  const { data } = await service.storage.from("produits-public").list(DOSSIER_PHOTOS, { limit: 100 });
  if (data?.length) await service.storage.from("produits-public").remove(data.map((f) => `${DOSSIER_PHOTOS}/${f.name}`));
  const retrait = await service.storage.from("galerie-attente").remove(photosGalerie.map((p) => p.objet));
  if (retrait.error) throw new Error(`suppression des photos TEST_ de la Galerie impossible : ${retrait.error.message}`);
  for (const id of comptes) {
    const { error } = await service.auth.admin.deleteUser(id);
    if (error && !/not found/i.test(error.message)) throw new Error(`suppression du Compte TEST_ impossible : ${error.message}`);
  }
}

async function compterRestes() {
  const compter = async (table, colonne, valeurs) => {
    const { count, error } = await service.from(table).select("*", { count: "exact", head: true }).in(colonne, valeurs);
    if (error || count === null) throw new Error(`comptage de ${table} impossible : ${error?.message}`);
    return count;
  };
  const ids = cosplays.map((c) => c.id);
  const { data } = await service.storage.from("produits-public").list(DOSSIER_PHOTOS, { limit: 100 });
  const galerie = await service.storage.from("galerie-attente").list("photos-clients", { limit: 1000, search: "00000000-0000-4000-8911" });
  if (galerie.error) throw new Error(`comptage des fichiers de la Galerie impossible : ${galerie.error.message}`);
  return {
    produits: await compter("produit", "id", ids),
    variantes: await compter("variante", "produit_id", ids),
    photos: await compter("produit_photo", "produit_id", ids),
    lignes_panier: await compter("ligne_panier", "produit_id", ids),
    evenements: await compter("evenement", "id", evenements.map((e) => e.id)),
    photos_galerie: await compter("photo_galerie", "id", photosGalerie.map((p) => p.id)),
    fichiers_galerie: (galerie.data ?? []).length,
    comptes: (await comptesTest()).length,
    fichiers: (data ?? []).length,
  };
}

// Photo dessinée (dégradé et grain), au poids d'une vraie photo de produit (environ 1200 x 1500, JPEG qualité 82).
async function photoDessinee(i) {
  const teinte = (i * 47) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${teinte},35%,38%)"/><stop offset="1" stop-color="hsl(${(teinte + 40) % 360},30%,14%)"/></linearGradient></defs><rect width="1200" height="1500" fill="url(#g)"/><circle cx="600" cy="620" r="330" fill="hsl(${teinte},25%,62%)" opacity="0.55"/></svg>`;
  const fond = await sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true });
  const grain = await sharp({ create: { width: 1200, height: 1500, channels: 3, noise: { type: "gaussian", mean: 128, sigma: 18 } } }).raw().toBuffer();
  const pixels = Buffer.alloc(1200 * 1500 * 3);
  for (let p = 0, q = 0; p < pixels.length; p += 3, q += fond.info.channels) {
    for (let c = 0; c < 3; c += 1) pixels[p + c] = Math.max(0, Math.min(255, fond.data[q + c] + (grain[p + c] - 128) * 0.35));
  }
  return sharp(pixels, { raw: { width: 1200, height: 1500, channels: 3 } }).jpeg({ quality: 82 }).toBuffer();
}

async function semer(adminId) {
  for (const [i, c] of cosplays.entries()) {
    const envoi = await service.storage.from("produits-public").upload(c.fichier, await photoDessinee(i), { upsert: true, contentType: "image/jpeg" });
    if (envoi.error) throw new Error(`envoi de la photo impossible : ${envoi.error.message}`);
  }
  const produits = cosplays
    .map((c, i) => `('${c.id}', 'cosplay', '${c.slug}', 'TEST_ Cosplay de mesure ${i + 1}', 'TEST_ Measurement cosplay ${i + 1}', 'TEST_ Costume complet fait main, pour la mesure de performance.', 'TEST_ Handmade full costume, for performance measurement.', ${4500 + i * 500}, 14)`)
    .join(",\n  ");
  const photos = cosplays.map((c, i) => `('${c.id}', '${c.fichier}', 1, 'TEST_ photo du cosplay ${i + 1}', 'TEST_ photo of cosplay ${i + 1}')`).join(",\n  ");
  const variantes = cosplays.flatMap((c) => ["S", "M", "L"].map((t) => `('${c.id}', '${t}', 3)`)).join(",\n  ");
  for (const [i, p] of photosGalerie.entries()) {
    const envoi = await service.storage.from("galerie-attente").upload(p.objet, await photoDessinee(NB_COSPLAYS + i), { upsert: true, contentType: "image/jpeg" });
    if (envoi.error) throw new Error(`envoi de la photo de Galerie impossible : ${envoi.error.message}`);
  }
  const evenementsSql = evenements
    .map(
      (e, i) => `('${e.id}', '${adminId}', 'TEST_ Festival cosplay de Goma ${i + 1}', 'TEST_ Goma cosplay festival ${i + 1}', '${e.slug}',
    'TEST_ Concours, défilé et ateliers de fabrication.', 'TEST_ Contest, parade and crafting workshops.', 'salle', 'TEST_ Salle des fêtes, Goma', 'TEST_ Hall, Goma',
    now() + interval '${30 + i} days', now() + interval '${30 + i} days 8 hours', 300, now() - interval '1 day', now() + interval '29 days',
    '[{"fichier": "${cosplays[i % NB_COSPLAYS].fichier}", "alt_fr": "TEST_ affiche du festival", "alt_en": "TEST_ festival poster"}]'::jsonb, now() - interval '1 hour')`,
    )
    .join(",\n  ");
  sql(`alter table public.produit disable trigger produit_publie_complet;
insert into public.produit (id, famille, slug, titre_fr, titre_en, description_fr, description_en, prix_cents, delai_fabrication_jours) values
  ${produits};
insert into public.produit_photo (produit_id, fichier, position, alt_fr, alt_en) values
  ${photos};
insert into public.variante (produit_id, taille, stock) values
  ${variantes};
update public.produit set publie_le = now() - interval '1 hour' where id in (${listeIds()});
alter table public.produit enable trigger produit_publie_complet;
insert into public.evenement (id, auteur_id, titre_fr, titre_en, slug, description_fr, description_en, lieu_type, lieu_fr, lieu_en, debut_le, fin_le, capacite, vente_ouvre_le, vente_ferme_le, images, publie_le) values
  ${evenementsSql};
insert into public.type_pass (evenement_id, nom_fr, nom_en, prix_cents, quota, est_stand) values
  ${evenements.map((e) => `('${e.id}', 'TEST_ Entrée', 'TEST_ Entry', 500, 250, false)`).join(",\n  ")};
insert into public.photo_galerie (id, compte_id, objet, statut, nom_affiche, ville) values
  ${photosGalerie.map((p) => `('${p.id}', '${adminId}', '${p.objet}', 'en_attente', '${p.nom}', 'TEST_ Goma')`).join(",\n  ")};`);
}

// Compte admin TEST_ réel ; renvoie ses cookies de session.
async function sessionAdmin() {
  const email = `${EMAIL_PREFIXE}${Date.now()}@example.invalid`;
  const cree = await service.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: "TEST Mesure" } });
  if (cree.error || !cree.data.user) throw new Error(`création du Compte TEST_ impossible : ${cree.error?.message}`);
  const id = cree.data.user.id;
  for (const [fn, args] of [
    ["declarer_age", { p_auteur: AUTEUR_JSON, p_compte: id, p_age: 25 }],
    ["enregistrer_questions_accueil", { p_auteur: { type: "compte", id, role: null }, p_compte: id, p_origine: null, p_preference: null }],
    ["attribuer_role", { p_auteur: AUTEUR_JSON, p_compte: id, p_role: "admin" }],
  ]) {
    const r = await service.rpc(fn, args);
    if (r.error) throw new Error(`${fn} : ${r.error.message}`);
  }
  const lien = await service.auth.admin.generateLink({ type: "magiclink", email });
  if (lien.error) throw new Error(`lien : ${lien.error.message}`);
  const jar = new Map();
  const ssr = createServerClient(env.url, env.publique, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const v = await ssr.auth.verifyOtp({ type: "magiclink", token_hash: lien.data.properties.hashed_token });
  if (v.error) throw new Error(`session : ${v.error.message}`);
  const domaine = new URL(BASE).hostname;
  return { id, cookies: [...jar].map(([name, value]) => ({ name, value, domain: domaine, path: "/", sameSite: "Lax" })) };
}

async function choisirTaille(page) {
  const choix = page.getByRole("group", { name: "Taille" }).getByText("M", { exact: true });
  if ((await choix.count()) > 0) await choix.first().click();
}

// Panier de visiteur : un article TEST_ ajouté par l'interface ; renvoie les cookies (dont celui du panier).
async function remplirPanier(navigateur) {
  const ctx = await navigateur.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}${FICHE}`, { waitUntil: "load" });
  await page.getByRole("button", { name: "Ajouter au panier" }).waitFor();
  await choisirTaille(page);
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await page.getByRole("status").filter({ hasText: "Ajouté au panier" }).waitFor();
  const cookies = await ctx.cookies();
  await ctx.close();
  return cookies;
}

const enTeteCookie = (cookies) => cookies.map((c) => `${c.name}=${c.value}`).join("; ");
const mediane = (l) => {
  const v = l.filter((x) => typeof x === "number").sort((a, b) => a - b);
  return v.length ? v[Math.floor((v.length - 1) / 2)] : null;
};

function lancerLighthouse(cle, chemin, cookies, n, chrome) {
  const dossier = join(RACINE, "lighthouse");
  mkdirSync(dossier, { recursive: true });
  const sortie = join(dossier, `${cle}-${n}.json`);
  const args = ["-y", LIGHTHOUSE, `${BASE}${chemin}`, "--output=json", `--output-path=${sortie}`, "--quiet", "--chrome-flags=--headless=new --no-first-run"];
  // Cookies de session (admin TEST_, panier) : fichier d'en-têtes temporaire hors de docs/mesures-perf, effacé juste après Lighthouse ;
  // Lighthouse recopie les en-têtes dans configSettings.extraHeaders de son rapport : valeur masquée avant toute lecture.
  const valeurs = cookies.map((c) => c.value).filter((v) => v.length >= 8);
  const masquer = (texte) => valeurs.reduce((t, v) => t.split(v).join("[masqué]"), texte);
  let temporaire = null;
  if (cookies.length) {
    temporaire = mkdtempSync(join(tmpdir(), "mesure-911-entetes-"));
    const fichier = join(temporaire, "entetes.json");
    writeFileSync(fichier, JSON.stringify({ Cookie: enTeteCookie(cookies) }));
    args.push(`--extra-headers=${fichier}`);
  }
  let r;
  try {
    r = spawnSync("npx", args, { encoding: "utf8", shell: true, env: { ...process.env, CHROME_PATH: chrome } });
  } finally {
    if (temporaire) rmSync(temporaire, { recursive: true, force: true });
  }
  if (r.status !== 0) throw new Error(`Lighthouse ${cle} : ${masquer((r.stderr || r.stdout).slice(-1200))}`);
  const lhr = JSON.parse(masquer(readFileSync(sortie, "utf8")));
  if (lhr.configSettings?.extraHeaders) lhr.configSettings.extraHeaders = { Cookie: "[masqué]" };
  writeFileSync(sortie, JSON.stringify(lhr));
  return lhr;
}

function extraire(lhr) {
  const a = lhr.audits;
  const num = (id) => a[id]?.numericValue ?? null;
  const resume = a["resource-summary"]?.details?.items ?? [];
  const octets = (type) => resume.find((x) => x.resourceType === type)?.transferSize ?? null;
  // Trois causes principales : audits non réussis qui font gagner le plus (temps estimé, puis octets).
  const causes = Object.values(a)
    .filter((x) => x.score !== null && x.score < 0.9 && (x.details?.overallSavingsMs > 0 || x.details?.overallSavingsBytes > 0 || x.metricSavings?.LCP > 0 || x.metricSavings?.TBT > 0 || x.metricSavings?.CLS > 0))
    .map((x) => ({
      id: x.id,
      titre: x.title,
      gainMs: Math.round(x.details?.overallSavingsMs ?? Math.max(x.metricSavings?.LCP ?? 0, x.metricSavings?.TBT ?? 0)),
      gainOctets: Math.round(x.details?.overallSavingsBytes ?? 0),
      valeur: x.displayValue ?? null,
    }))
    .sort((x, y) => y.gainMs - x.gainMs || y.gainOctets - x.gainOctets)
    .slice(0, 3);
  const lcpElement = a["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.snippet ?? null;
  return {
    scores: Object.fromEntries(Object.entries(lhr.categories).map(([k, v]) => [k, Math.round((v.score ?? 0) * 100)])),
    lcpMs: num("largest-contentful-paint"),
    fcpMs: num("first-contentful-paint"),
    cls: num("cumulative-layout-shift"),
    tbtMs: num("total-blocking-time"),
    poidsTotal: num("total-byte-weight"),
    poidsJs: octets("script"),
    poidsImages: octets("image"),
    poidsPolices: octets("font"),
    requetes: resume.find((x) => x.resourceType === "total")?.requestCount ?? null,
    lcpElement,
    causes,
  };
}

// Interaction de chaque page (décision 3b), par rôle et nom accessible, puis vérification de son effet : une interaction sans effet arrête
// la mesure (on ne mesure jamais un clic à côté). Les attentes de vérification suivent le clic : elles ne changent pas l'INP relevé.
const ATTENTE_EFFET = 30000;
async function interagir(page, interaction) {
  if (interaction === "menu") {
    const bouton = page.getByRole("button", { name: "Menu", exact: true });
    await bouton.click();
    await page.getByRole("dialog").waitFor({ timeout: ATTENTE_EFFET });
    if ((await bouton.getAttribute("aria-expanded")) !== "true") throw new Error("menu ☰ : le panneau ne s'est pas ouvert");
  } else if (interaction === "taille-et-ajout") {
    await choisirTaille(page);
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: "Ajouter au panier" }).click();
    await page.getByRole("status").filter({ hasText: "Ajouté au panier" }).waitFor({ timeout: ATTENTE_EFFET });
  } else if (interaction === "formulaire") {
    // Connexion par étapes (A4) : première étape, adresse invalide refusée par le serveur ; aucun code demandé, aucun email envoyé.
    await page.getByRole("textbox", { name: "Adresse email" }).fill("adresse-invalide");
    await page.getByRole("button", { name: "Recevoir un code" }).click();
    await page.getByText("Saisis une adresse email valide.").first().waitFor({ timeout: ATTENTE_EFFET });
  } else if (interaction === "pastille-galerie") {
    const filtres = page.getByRole("list", { name: "Filtrer les photos" });
    await page.getByText(photosGalerie[0].nom).first().waitFor({ timeout: ATTENTE_EFFET });
    await filtres.getByRole("link", { name: "Publiées" }).click();
    await filtres.locator('a[aria-current="true"]', { hasText: "Publiées" }).waitFor({ timeout: ATTENTE_EFFET });
    await page.getByText(photosGalerie[0].nom).first().waitFor({ state: "detached", timeout: ATTENTE_EFFET });
  } else if (interaction === "voir-plus") {
    // Cartes comptées par leur attribut data-carte (une par événement) ; « Voir plus » doit en ajouter.
    const cartes = page.locator("[data-carte]");
    await cartes.first().waitFor({ timeout: ATTENTE_EFFET });
    const avant = await cartes.count();
    await page.getByRole("link", { name: "Voir plus" }).click();
    await page.waitForFunction((n) => document.querySelectorAll("[data-carte]").length > n, avant, { timeout: ATTENTE_EFFET });
  } else {
    throw new Error(`interaction inconnue : ${interaction}`);
  }
}

// Mode « verifier » : chaque parcours une fois, sans ralentissement, effet vérifié. Session admin : la page /fr/admin doit s'ouvrir (pas de
// renvoi vers la connexion).
async function verifierParcours(navigateur, sessions) {
  const ctx = await navigateur.newContext({ viewport: { width: 1366, height: 900 } });
  await ctx.addCookies(sessions.admin);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/fr/admin`, { waitUntil: "load" });
  if (!new URL(page.url()).pathname.startsWith("/fr/admin")) throw new Error(`session admin TEST_ refusée : renvoyé vers ${page.url()}`);
  console.log(`OK session admin TEST_ : ${new URL(page.url()).pathname}`);
  await ctx.close();
  const cp = await navigateur.newContext({ viewport: { width: 1366, height: 900 } });
  await cp.addCookies(sessions.panier);
  const pp = await cp.newPage();
  await pp.goto(`${BASE}/fr/panier`, { waitUntil: "load" });
  await pp.getByText("TEST_ Cosplay de mesure 1").first().waitFor({ timeout: ATTENTE_EFFET });
  console.log("OK panier : /fr/panier montre l'article TEST_ ajouté par l'interface");
  await cp.close();
  for (const [cle, chemin, session, interaction, cheminInp] of PAGES_CHOISIES) {
    const c = await navigateur.newContext({ viewport: { width: 412, height: 823 }, isMobile: true, hasTouch: true });
    if (sessions[session].length) await c.addCookies(sessions[session]);
    const p = await c.newPage();
    await p.goto(`${BASE}${cheminInp ?? chemin}`, { waitUntil: "load", timeout: 120000 });
    await p.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
    await interagir(p, interaction);
    console.log(`OK ${cle} : ${interaction} sur ${cheminInp ?? chemin} (${new URL(p.url()).pathname}${new URL(p.url()).search})`);
    await c.close();
  }
}

// INP : conditions de Lighthouse (4G lente, processeur ×4, mobile 412 px), interactions réelles, durée max des interactions.
async function mesurerInp(navigateur, chemin, cookies, interaction) {
  const ctx = await navigateur.newContext({
    viewport: { width: 412, height: 823 },
    deviceScaleFactor: 1.75,
    isMobile: true,
    hasTouch: true,
    userAgent: "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Mobile Safari/537.36",
  });
  if (cookies.length) await ctx.addCookies(cookies);
  await ctx.addInitScript(() => {
    window.__interactions = [];
    new PerformanceObserver((liste) => {
      for (const e of liste.getEntries()) if (e.interactionId) window.__interactions.push({ id: e.interactionId, nom: e.name, duree: e.duration });
    }).observe({ type: "event", durationThreshold: 16, buffered: true });
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto(`${BASE}${chemin}`, { waitUntil: "load", timeout: 120000 });
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  await interagir(page, interaction);
  await page.waitForTimeout(1500);
  const interactions = await page.evaluate(() => window.__interactions);
  await ctx.close();
  // Durée d'une interaction = son plus long événement ; INP (peu d'interactions) = la plus longue. Sous 16 ms : non relevée.
  const parId = new Map();
  for (const e of interactions) parId.set(e.id, Math.max(parId.get(e.id) ?? 0, e.duree));
  return { inpMs: parId.size ? Math.max(...parId.values()) : 16, interactions: parId.size, brut: interactions };
}

async function capturer(navigateur, cle, chemin, cookies) {
  const dossier = join(RACINE, "captures");
  mkdirSync(dossier, { recursive: true });
  for (const theme of ["light", "dark"]) {
    for (const largeur of [390, 1366]) {
      const ctx = await navigateur.newContext({ viewport: { width: largeur, height: largeur === 390 ? 844 : 900 }, reducedMotion: "reduce" });
      if (cookies.length) await ctx.addCookies(cookies);
      await ctx.addInitScript((t) => {
        try {
          window.localStorage.setItem("ks-theme", t);
        } catch {
          // Stockage indisponible : thème par défaut.
        }
      }, theme);
      const page = await ctx.newPage();
      await page.goto(`${BASE}${chemin}`, { waitUntil: "load" });
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(600);
      await page.screenshot({ path: join(dossier, `${cle}-${theme}-${largeur}.png`), fullPage: true });
      await ctx.close();
    }
  }
}

function ecrireResume(resultats) {
  writeFileSync(join(RACINE, "resume.json"), JSON.stringify(resultats, null, 2));
  const ko = (o) => (o === null ? "–" : `${Math.round(o / 1024)} Ko`);
  const lignes = [
    `# Mesure ${PHASE} (${new Date().toISOString()})`,
    "",
    `Base : ${BASE} ; ${PASSAGES} passages, médianes ; Lighthouse ${LIGHTHOUSE.split("@")[1]} mobile par défaut.`,
    "",
    "| Page | Perf | A11y | BP | SEO | LCP | CLS | TBT | INP | Poids total | JS | Images |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
  ];
  for (const [cle, r] of Object.entries(resultats.pages)) {
    const s = r.scores ?? {};
    lignes.push(
      `| ${cle} | ${s.performance ?? "–"} | ${s.accessibility ?? "–"} | ${s["best-practices"] ?? "–"} | ${s.seo ?? "–"} | ${r.lcpMs ? (r.lcpMs / 1000).toFixed(2) + " s" : "–"} | ${r.cls?.toFixed(3) ?? "–"} | ${r.tbtMs !== undefined && r.tbtMs !== null ? Math.round(r.tbtMs) + " ms" : "–"} | ${r.inpMs ? Math.round(r.inpMs) + " ms" : "–"} | ${ko(r.poidsTotal)} | ${ko(r.poidsJs)} | ${ko(r.poidsImages)} |`,
    );
  }
  lignes.push("", "## Causes principales et élément LCP", "");
  for (const [cle, r] of Object.entries(resultats.pages)) {
    lignes.push(`### ${cle}`, "", `- Élément LCP : \`${r.lcpElement ?? "?"}\``);
    for (const c of r.causes ?? []) lignes.push(`- ${c.titre} (${c.id}) : ${c.gainMs} ms, ${Math.round(c.gainOctets / 1024)} Ko${c.valeur ? `, ${c.valeur}` : ""}`);
    lignes.push("");
  }
  writeFileSync(join(RACINE, "resume.md"), lignes.join("\n"));
}

// Aucun cookie de session (ni le lien magique, jamais écrit) dans docs/mesures-perf : relecture de chaque fichier texte de la phase.
function verifierAucunSecret(cookies) {
  const valeurs = cookies.map((c) => c.value).filter((v) => v.length >= 8);
  const fichiers = readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.(json|md|txt|html)$/.test(f.name));
  for (const f of fichiers) {
    const texte = readFileSync(join(f.parentPath, f.name), "utf8");
    if (valeurs.some((v) => texte.includes(v)) || /token_hash=|hashed_token|\/auth\/v1\/verify/.test(texte)) {
      throw new Error(`secret de session trouvé dans ${join(f.parentPath, f.name)} : fichier à effacer`);
    }
  }
  console.log(`OK aucun cookie de session ni lien magique dans ${fichiers.length} fichier(s) de ${RACINE}`);
}

async function principal() {
  const reponse = await fetch(`${BASE}/fr`).catch(() => null);
  if (!reponse) throw new Error(`serveur absent sur ${BASE} : lancer \`npm run build\` puis \`npm start -- -p 3200\``);
  if (PHASE !== "verifier") mkdirSync(RACINE, { recursive: true });
  await nettoyer();
  const admin = await sessionAdmin();
  await semer(admin.id);
  const navigateur = await chromium.launch();
  try {
    const sessions = { visiteur: [], admin: admin.cookies, panier: await remplirPanier(navigateur) };
    if (PHASE === "verifier") {
      await verifierParcours(navigateur, sessions);
      return;
    }
    const chrome = chromium.executablePath();
    const precedents = (() => {
      try {
        return JSON.parse(readFileSync(join(RACINE, "resume.json"), "utf8"));
      } catch {
        return { pages: {} };
      }
    })();
    const resultats = { phase: PHASE, base: BASE, le: new Date().toISOString(), passages: PASSAGES, pages: { ...precedents.pages } };
    for (const [cle, chemin, session, interaction, cheminInp] of PAGES_CHOISIES) {
      const cookies = sessions[session];
      const page = { ...(resultats.pages[cle] ?? {}), chemin };
      if (ETAPES.includes("lighthouse")) {
        const passes = [];
        for (let n = 1; n <= PASSAGES; n += 1) {
          console.log(`Lighthouse ${cle} ${n}/${PASSAGES}`);
          passes.push(extraire(lancerLighthouse(cle, chemin, cookies, n, chrome)));
        }
        // Passage médian sur le LCP : ses causes et son élément LCP sont gardés tels quels ; les autres valeurs sont des médianes.
        const tri = [...passes].sort((x, y) => (x.lcpMs ?? 0) - (y.lcpMs ?? 0));
        const median = tri[Math.floor((tri.length - 1) / 2)];
        Object.assign(page, median, {
          cls: mediane(passes.map((p) => p.cls)),
          tbtMs: mediane(passes.map((p) => p.tbtMs)),
          poidsTotal: mediane(passes.map((p) => p.poidsTotal)),
          poidsJs: mediane(passes.map((p) => p.poidsJs)),
          scores: Object.fromEntries(Object.keys(median.scores).map((k) => [k, mediane(passes.map((p) => p.scores[k]))])),
          passes: passes.map((p) => ({ lcpMs: p.lcpMs, cls: p.cls, tbtMs: p.tbtMs, performance: p.scores.performance })),
        });
      }
      if (ETAPES.includes("inp")) {
        const passes = [];
        for (let n = 1; n <= PASSAGES; n += 1) {
          console.log(`INP ${cle} ${n}/${PASSAGES}`);
          passes.push(await mesurerInp(navigateur, cheminInp ?? chemin, cookies, interaction));
        }
        page.inpMs = mediane(passes.map((p) => p.inpMs));
        page.inp = { interaction, chemin: cheminInp ?? chemin, passes: passes.map((p) => ({ inpMs: p.inpMs, interactions: p.interactions })) };
      }
      if (ETAPES.includes("captures")) {
        console.log(`Captures ${cle}`);
        await capturer(navigateur, cle, chemin, cookies);
      }
      resultats.pages[cle] = page;
      ecrireResume(resultats);
    }
    verifierAucunSecret([...sessions.admin, ...sessions.panier]);
  } finally {
    await navigateur.close();
  }
}

let code = 0;
try {
  if (PHASE !== "nettoyer") await principal();
  if (PHASE !== "verifier" && PHASE !== "nettoyer") console.log(`Résumé : ${join(RACINE, "resume.md")}`);
} catch (e) {
  console.error(e);
  code = 1;
} finally {
  try {
    await nettoyer();
    const restes = await compterRestes();
    console.log("Données TEST_ restantes :", JSON.stringify(restes));
    if (Object.values(restes).some((n) => n > 0)) code = 1;
  } catch (e) {
    console.error("NETTOYAGE EN ÉCHEC : vérifier les données TEST_ à la main", e);
    code = 1;
  }
}
process.exit(code);
