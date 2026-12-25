# Mise en ligne de KOMA SHOP : guide du jour J (story 9.9)

À suivre dans l'ordre. Qui fait quoi : **J** = Jonathan (comptes, argent, secrets), **C** = Claude Code (commandes, vérifications).
Aucune clé, aucun numéro de marchand ni aucune donnée client ne s'écrit dans ce fichier : le dépôt est public (règle 4).
Dans ce guide, `<SITE>` est l'adresse publique complète, sans barre à la fin.

## 0. Conditions avant de commencer

- [ ] J : domaine acheté ; nom affiché choisi (KOMA SHOP ou KOMA FEST).
- [ ] J : textes légaux validés par le juriste et transmis (voir section 7).
- [ ] J : comptes Resend, Bunny (payé) et Supabase Pro prêts.
- [ ] J : au moins un Agrégateur testé en bac à sable, `questionsOuvertes` levées avec les réponses des Prestataires.
- [ ] C : CI verte sur `main` pour le commit à mettre en ligne.

## 1. Supabase de production

1. [ ] J : créer le projet, région **Paris (eu-west-3)**, offre **Pro**. Garder le mot de passe de la base dans un gestionnaire de mots de passe.
2. [ ] C : comparer d'abord koma-dev et les migrations (`supabase db diff` complet, décision du 2026-11-22). Aucun écart attendu.
3. [ ] C : relier la CLI au projet de production, vérifier son nom à l'écran, `npm run db:push`, puis **relier tout de suite la CLI à koma-dev**. Les tests e2e écrivent dans le projet relié : ils ne doivent jamais viser la production.
4. [ ] C : contrôler que le nombre de migrations appliquées est égal au nombre de fichiers de `supabase/migrations/`.
5. [ ] C : contrôler que `pg_cron` et `pg_net` sont actifs et que toutes les tâches de la section 6 existent. Une migration ne planifie rien si `pg_cron` est absent : elle l'écrit seulement dans un avis.
6. [ ] J : Vault : créer `site_url` (= `<SITE>`) et `cron_secret` (= la valeur de `CRON_SECRET` sur Hostinger). Sans eux, aucun email ne part et aucun paiement n'est rattrapé.
7. [ ] J : Authentication › Hooks › « Customize Access Token (JWT) Claims » › Postgres › `public.crochet_role_jeton`.
8. [ ] J : Authentication › URL Configuration : Site URL = `<SITE>` ; Redirect URLs = `<SITE>/auth/callback`.
9. [ ] J : Authentication › Email : code à 6 chiffres, 600 s de validité, 60 s entre deux envois. Coller `supabase/templates/code-connexion.html` dans **Magic Link** et dans **Confirm signup**, sujet « Code de connexion ».

## 2. Emails (Resend)

1. [ ] J : ajouter le domaine chez Resend, puis copier les enregistrements SPF, DKIM et DMARC dans la zone DNS de Hostinger.
2. [ ] J : attendre l'état « Verified ».
3. [ ] J : Supabase › Authentication › SMTP : le SMTP de Resend. Relever la limite d'envoi. Le SMTP Gmail de koma-dev ne va jamais en production.
4. [ ] C : demander un code avec une vraie adresse Gmail et une autre : reçu, en français, pas en indésirable.

## 3. Hostinger

1. [ ] J : application Node.js **24** reliée au dépôt, branche **`production`**, construction `npm ci` puis `npm run build`, démarrage `npm start`.
2. [ ] J : saisir les variables. Les noms et leur rôle sont dans `.env.example`. Quatre pièges :
   - `NEXT_PUBLIC_SITE_URL` = exactement `<SITE>`, avec ou sans `www` selon l'adresse choisie ; l'autre forme redirige vers elle.
   - `CRON_SECRET`, `PANIER_COOKIE_SECRET`, `ACTIVITE_COOKIE_SECRET`, `DESINSCRIPTION_SECRET` : **nouvelles** valeurs aléatoires de 32 caractères au moins, jamais celles de `.env.local`.
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_BUNNY_PUBLIC_CDN_HOSTNAME` et `BUNNY_PRIVE_CDN_HOSTNAME` : présentes **avant** la construction. La CSP bloquante est écrite à ce moment-là ; sans elles, le navigateur refuse les images ou les vidéos. Après un changement, reconstruire.
   - `KOMA_VERIFIER_TEXTES=true` : la construction échoue tant qu'un texte « [Texte à fournir] » reste visible.
3. [ ] J : GitHub › Settings › Branches : protéger `production` (pas de suppression, pas de réécriture, CI obligatoire).
4. [ ] C : avancer `production` jusqu'au commit de `main` dont la CI est verte (avance rapide seulement), **après** les migrations.
5. [ ] C : contrôler que `npm ci` et la construction passent avec `@swc/core` et `@parcel/watcher`.

## 4. Services reliés au domaine

- [ ] J : Google Cloud › identifiant OAuth : origine `<SITE>` ; adresse de retour = celle affichée par Supabase (Authentication › Providers › Google).
- [ ] J : Bunny : clés des deux bibliothèques dans Hostinger ; réglages de la bibliothèque privée dans `docs/bunny-stream-prive.md`. Si la bibliothèque publique limite les domaines, y ajouter le domaine.
- [ ] J : PawaPay : adresse de rappel `<SITE>/api/paiement/notification/pawapay`, jeton de **production**, `PAWAPAY_MODE=production`.
- [ ] J : Polar : webhook `<SITE>/api/paiement/notification/polar`, `POLAR_SERVER=production`, produit de production.
- [ ] J : MaishaPay : clés de l'application « KOMA SHOP » en mode réel, `MAISHAPAY_GATEWAY_MODE=1`. L'adresse de notification part avec chaque paiement : rien à déclarer.

## 5. Premier démarrage

1. [ ] J : se connecter une fois sur `<SITE>` pour créer le Compte.
2. [ ] J : donner le rôle admin : dans un terminal où `NEXT_PUBLIC_SUPABASE_URL` et `SUPABASE_SECRET_KEY` sont celles de la **production**, `npm run admin:attribuer -- <email>`, puis se reconnecter.
3. [ ] J : `/fr/admin/reglages` : nom du site, numéro WhatsApp, forfaits de livraison Goma et Bukavu, lieu de retrait à Goma, plafond de fabrication, frais d'annulation des Pass. Plus aucun « Valeur à fixer ».
4. [ ] J : `/fr/admin/prestataires` : couverture pays-opérateur tirée des contrats, ordre de priorité, puis activation.
5. [ ] J : univers, produits, kit filmé, photo du héros avec un vrai texte alternatif. Rien n'est copié de koma-dev.

## 6. Contrôles techniques (C)

- [ ] Tâches planifiées, toutes en succès dans `cron.job_run_details` : `expirer-commandes`, `envoyer-emails`, `reconcilier-tentatives`, `planifier-emails-cibles`, `purger-limite-essai`, `alertes-evenements`, `supprimer-acces-benevoles-echus`, `galerie-evenement`, `relances`, `purger-galerie-attente`, `purger-candidatures-stand`.
- [ ] `<SITE>/api/sante` répond `ok`.
- [ ] En-têtes : CSP bloquante, HSTS, `X-Content-Type-Options`, `Referrer-Policy`. Aucune erreur de CSP dans la console sur l'accueil, une fiche avec extrait vidéo, la connexion Google, l'envoi d'une photo, le lecteur de kit et le Scan.
- [ ] Adresse du visiteur derrière le proxy de Hostinger : relever ce que contient `X-Forwarded-For`, en envoyant aussi une fausse valeur. La limite par visiteur ne doit pas pouvoir être contournée. Le site retient la **dernière** adresse (`src/lib/securite/adresse-visiteur.ts`) : si deux visiteurs différents y ont la même (deux proxys), corriger ce fichier avant d'ouvrir, sinon ils partagent les mêmes limites.
- [ ] Articles du blog : les images viennent de l'envoi d'images de l'admin. Une image d'un autre site, collée par son adresse dans le texte, est bloquée par la CSP.
- [ ] Redirections du proxy : elles restent sur le domaine, jamais sur une adresse interne de Hostinger.
- [ ] `/en` redirige vers `/fr` ; `robots.txt` et `sitemap.xml` donnent le domaine.
- [ ] Un fichier et une vidéo de kit sont refusés sans accès payé.
- [ ] Lighthouse mobile sur l'accueil du domaine : 90 ou plus en performance, accessibilité et SEO.

## 7. Textes à fournir (J, avec le juriste)

Le contrôle de construction donne la liste exacte. Au 25 décembre 2026 :

- **Mentions légales** : domaine, adresse du siège, RCCM, Id. Nat., NIF, email, téléphone, entité Hostinger de la facture.
- **CGV** : règle pour les moins de 18 ans ; prix taxes comprises ou non ; délai et frais d'annulation d'un Pass ; délai de remboursement après un report.
- **Livraison et retours** : frais et délais pour Goma et Bukavu ; second déplacement payant ou non.
- **Confidentialité** : durée de conservation des commandes et des messages ; email de contact ; nom et téléphone du payeur transmis à MaishaPay pour la carte.
- **Licence de kit** : vente des pièces fabriquées interdite, ou permise jusqu'à un nombre fixé.
- **Règlement** de l'opération « 10 Pass gratuits ».
- **Date de version** des quatre pages légales : le jour de la mise en ligne.

## 8. Essais réels avant d'ouvrir les ventes (J)

- [ ] Un petit paiement par Agrégateur et par opérateur ouvert en RDC, un par carte (MaishaPay), un kit par Polar. Pour chacun : commande « payée » une seule fois, bon montant, email reçu.
- [ ] Un paiement refusé et un paiement abandonné : la commande ne passe jamais en « payée ».
- [ ] Un remboursement fait à la main, avec sa preuve dans l'admin.
- [ ] Achat complet depuis le navigateur intégré d'Instagram, sur téléphone.
- [ ] Un Pass acheté puis scanné à l'entrée, en ligne et en mode avion (Android et iPhone).
- [ ] Candidature Stand avec photos.
- [ ] Parcours d'achat avec TalkBack ; VoiceOver par un testeur.
- [ ] `<SITE>` déclaré à Google Search Console, plan du site envoyé.

## 9. En cas de problème

- **Un paiement se passe mal** : désactiver le Prestataire dans `/fr/admin/prestataires`. Le site propose le suivant.
- **Le nouveau déploiement est cassé** : redéployer dans hPanel le commit précédent. Les migrations ne reviennent pas en arrière : elles doivent donc toujours rester compatibles avec le code en ligne.
- **Une clé a fuité** : désactiver le Prestataire, révoquer la clé chez lui, en saisir une nouvelle dans Hostinger, redémarrer, réactiver.
