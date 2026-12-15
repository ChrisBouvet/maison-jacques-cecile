# Contrat de location à signature électronique — reprise du travail

> Document de passation, à placer dans `docs/` du dépôt et à donner à lire à Claude Code en début de session.
> État au 12/12/2026, basé sur le dépôt `main` @ d7f6dc4 (12 déc. 2026).

## Objectif

Permettre aux locataires de signer leur contrat de location en ligne, au lieu de l'imprimer, le signer et le renvoyer.
Signature électronique **simple** (preuve = lien reçu par email + empreinte SHA-256 du texte + horodatage serveur).

## Décisions prises

- **Développement maison** sur le site (pas de Yousign/DocuSign).
- **Modèle de contrat** : `js/contrat-template.js` (dans le dépôt depuis 089cb2c). 3 langues (fr/en/it) × 2 appartements (rdc/2eme), rendu par `ContratTemplate.render(data)`.
  - Le propriétaire saisit **uniquement le montant total** (taxe de séjour incluse). Tout le reste est calculé.
  - Taxe de séjour = nuits × adultes × 0,80 € (enfants exonérés). Loyer = total − taxe.
  - **Acompte = 30 % du montant total à payer** ; solde = total − acompte. Le terme utilisé partout est « acompte » (plus d'« arrhes »).
  - Caution 150 €. Capacité : RDC 7 personnes, 2ème 6 personnes (reprise dans la phrase d'acceptation).
  - Ligne « Occupants : X adultes, Y enfants ».
  - Montants au format `588,80 €` (fr/it) et `588.80 €` (en), € toujours à la fin.
  - Mentions de signature électronique distinctes propriétaire / locataire + empreinte SHA-256 en bas.
  - Textes validés : balcon au 2ème ; « cuisine équipée (cuisinière, lave-vaisselle, réfrigérateur, etc.) » pour les deux étages ; « couettes, alèses et oreillers » ; linge louable « dans la station (Hola laverie) ou auprès de nous ».
  - **IBAN/BIC** : ne pas les écrire dans le dépôt public → stockés dans Firestore (config lisible par l'admin), injectés au rendu.
  - **Signature du propriétaire** : image JPEG choisie une fois dans l'admin (réduite à 600 px de large), stockée dans Firestore (`prive/proprietaire`, admin uniquement ; copiée dans chaque contrat au moment de l'envoi).
- **Après envoi**, pas de modification : uniquement **« annuler et refaire »** (l'ancien lien cesse de fonctionner).
- **Langue du contrat** : par défaut le champ `lang` de la réservation (déjà enregistré par le formulaire), modifiable dans l'admin.
- **Emails** : EmailJS (pas de 3ᵉ modèle possible sur l'offre gratuite).
  - `template_4xpi1jz` = alerte nouvelle demande (à Christophe, CC locataire via `cc_email`) → **ne pas toucher**.
  - `template_fi0ik6n` = **modèle générique** (fait le 12/12/2026) : To `{{to_email}}`, CC propriétaires, Subject `{{sujet}}`, Content (mode code) `{{{contenu}}}`. `sendConfirmationEmail` (`pages/admin.html`) n'envoie plus que `to_email`, `sujet` et `contenu` (HTML construit par `buildConfirmationHtml` depuis `CONFIRM_TEXTS`, valeurs échappées par `escHtml`, signé « Christophe »). Testé depuis l'admin : OK.
  - Attention : le bouton « Test it » de l'éditeur EmailJS envoie des variables vides → email vide. Toujours tester depuis l'admin.
  - Ensuite, les emails du contrat (lien, relance, confirmation de signature) passent par ce même modèle générique via `sendEmail()` de `calendar-firebase.js`.
  - Limiter l'envoi au domaine `maison-jacques-cecile.fr` dans les réglages de sécurité EmailJS.

## Parcours prévu

1. **Admin — « Préparer le contrat »** (réservations confirmées rdc/2eme) : données reprises de la réservation (modifiables), langue, montant total, récap calculé en direct, aperçu du contrat. Bouton **« Signer et envoyer »** : crée `contrats/{jeton}` (jeton aléatoire, ex. `crypto.randomUUID()`), fige les données + signature propriétaire + date, envoie le lien `pages/contrat.html?t={jeton}` par email ; bouton « Copier le lien » (WhatsApp/SMS). Colonne « Contrat » dans le tableau : à faire / envoyé / ouvert / signé. Actions : relancer, annuler et refaire, voir/PDF.
2. **Page locataire `pages/contrat.html`** (privée : gtag + `Disallow` dans robots.txt) : contrat prérempli, saisie de l'adresse (2 lignes), case « J'ai lu et j'accepte », nom tapé, signature dessinée (canvas). À la validation : texte figé, SHA-256, image de signature, `serverTimestamp()`, user agent, statut `signe` ; plus aucune modification possible.
3. **Après signature** : email au locataire + copie au propriétaire avec le lien du contrat signé (lecture seule, bouton PDF généré côté navigateur).

## Sécurité Firestore

- Règles publiées dans la console le 12/12/2026 (commit d7f6dc4) ; `firestore.rules` du dépôt en est la copie exacte : toute modification doit être recollée dans la console.
- `reservations` et `periodes_fermees` : lecture/écriture publiques (inchangé, la page famille écrit sans Firebase Auth).
- `config` : lecture publique (`config/auth` pour la page famille), écriture admin uniquement.
- `prive` : admin uniquement → document `prive/proprietaire` { `iban` (groupé par 4), `bic`, `signatureImg` (dataURL JPEG), `updatedAt` }.
- `contrats/{jeton}` : `get` public, `list`/`create`/`delete` admin ; le locataire peut seulement passer `envoye` → `ouvert` (`openedAt` = horodatage serveur) puis signer une fois (`envoye`/`ouvert` → `signe`, champs `adresse1`, `adresse2`, `tenantName`, `signatureMethod` = `"code_email"`, `codeEmail` = email du contrat, `tenantSignedAt` = `serverTimestamp()`, `hash` SHA-256 hexa, `userAgent`). Statut `annule` : posé par l'admin, bloque le locataire.
- Admin identifié par son UID Firebase Auth dans `isAdmin()`.
- Point plus large restant : `reservations` est lisible par tous (emails, téléphones). Piste : collection publique ne contenant que les dates occupées pour les calendriers.

## Points d'attention

- Les fichiers copiés dans le projet Claude (`calendar-firebase.js`, `admin.html`, `CONTEXT.md`…) sont **obsolètes** : toujours partir du dépôt.
- Le **rappel d'arrivée Brevo** (workflow GitHub Actions, script, `pages/arrivee.html`) **n'existe pas dans le dépôt** : il n'a jamais été publié. Rien à désactiver.
- Respecter les conventions du dépôt (CLAUDE.md) : textes en 3 langues, `node --check`, équilibre des `<div>`, commits en français.

## Prochaine étape

Réglage IBAN/BIC + signature JPEG du propriétaire : fait (onglet « Gestion des réservations » de l'admin, `getProprietaire`/`setProprietaire` dans `js/firebase-db.js`).

Formulaire « Préparer le contrat » : fait (bouton 📝 sur les réservations confirmées rdc/2eme, `prepareContrat()` dans `pages/admin.html` ; récap calculé par `ContratTemplate.compute`, aperçu par `ContratTemplate.render` avec IBAN/BIC/signature lus dans `prive/proprietaire` ; styles du contrat dans `css/contrat.css`, à réutiliser pour `pages/contrat.html`).

« Signer et envoyer » : fait. Crée `contrats/{jeton}` (`newContratToken`/`createContrat` dans `js/firebase-db.js`) avec les données du formulaire figées + `resaId`, `iban`, `bic`, `ownerSignatureImg`, `ownerSignedAt`, `statut: "envoye"`, `createdAt`, puis `sentAt` après l'email (modèle générique, textes `CONTRAT_MAIL_TEXTS` fr/en/it). Lien : `https://maison-jacques-cecile.fr/pages/contrat.html?t={jeton}`. Colonne « Contrat » (à faire / envoyé / ouvert / signé) alimentée par `subscribeContrats`. Contrat en cours affiché figé dans le formulaire, avec « Copier le lien », « Relancer par email » (`lastReminderAt`) et « Annuler et refaire » (`statut: "annule"`, `cancelledAt`).

Page locataire `pages/contrat.html` + `js/contrat-page.js` : faite. Lit `contrats/{jeton}` (`getContrat`), passe `envoye` → `ouvert` (`markContratOpened`), affiche le contrat dans sa langue avec l'adresse en direct, puis case d'acceptation, nom, et **code à 6 chiffres envoyé par email** (depuis le 14/12/2026, remplace la signature dessinée) → `signContrat` (`statut: "signe"`, `signatureMethod: "code_email"`, `codeEmail`, `tenantSignedAt` = `serverTimestamp()`). Le code est généré et vérifié dans la page (gardé 30 min dans `sessionStorage` avec la saisie, renvoi possible toutes les 30 s), envoyé par le modèle générique EmailJS : choix assumé d'une preuve simple, pas d'un contrôle de sécurité. Le contrat signé porte la mention « Signataire : {nom}, identifié par un code à usage unique envoyé à {email} ». Les contrats signés avant ce changement gardent leur image `tenantSignatureImg`, toujours affichée. Empreinte SHA-256 : texte (`textContent`, espaces normalisés) du contrat rendu par `ContratTemplate.render` avec l'adresse mais sans `tenantSignedAt`/`tenantSignatureImg`/`codeEmail`/`hash` → recalculable pour vérification. Email de confirmation (modèle générique, propriétaires en copie). Contrat signé : lecture seule + « Imprimer / enregistrer en PDF » (`window.print()`). `&apercu=1` (lien « Voir le contrat » de l'admin) : n'ouvre pas le contrat et masque le formulaire. Pas de nav (page privée, centrée sur la signature) ; `Disallow` dans `robots.txt`.

Suite possible : relance automatique des contrats non signés ; vérification de l'empreinte dans l'admin ; collection publique ne contenant que les dates occupées (cf. Sécurité).
