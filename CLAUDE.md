# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static, multilingual (FR/EN/IT) marketing + booking website for "Maison Jacques & Cécile", a vacation house in Montgenèvre with two rentable apartments (`rdc` and `2eme`) plus a family-only area. No build step, no bundler, no package manager — plain HTML/CSS/JS served as-is. Deployed via GitHub Pages (custom domain in `CNAME`: `maison-jacques-cecile.fr`).

## Running / testing locally

There is no build or test command. Serve the directory with any static file server and open in a browser, e.g.:

```
python3 -m http.server 8000
```

Then visit `http://localhost:8000/index.html` (or `/pages/rdc.html`, `/pages/2eme.html`, `/pages/famille.html`, `/pages/admin.html`). JS modules are loaded via native ES `import`, so the pages must be served over HTTP(S), not opened via `file://`.

There is no linter or automated test suite. Verify changes by loading the affected page(s) in a browser and checking behavior manually (see "Manual testing checklist" below).

## Architecture

**Pages** (`index.html` + `pages/*.html`) are independent static HTML documents, not a single-page app or templated site. Each page duplicates its own `<nav>`/`<footer>` markup or relies on JS to inject it (see Nav injection below). There is no server-side templating.

- `index.html` — home page, public, full nav/footer inline.
- `pages/rdc.html`, `pages/2eme.html` — public apartment pages, each with its own gallery + calendar + booking form.
- `pages/famille.html` — password-gated family area (combined calendar, per-apartment calendars, admin table). Excluded from `robots.txt`.
- `pages/admin.html` — reservation admin/management UI. Also excluded from `robots.txt`. Unlike the other pages, its logic is a large inline `<script type="module">` (not a separate JS file): it gates access with Firebase Auth Google sign-in, imports helpers from `calendar-firebase.js`/`firebase-db.js`, lazy-loads Chart.js from jsDelivr for the Finances dashboard, and is where the family password hash (`config/auth`) is set.
- `pages/infos.html` — practical info page.
- `pages/checkin.html` — private check-in sheet for tenants, opened from a link built in the admin (`?apt=&d=&h=&lang=#c=&i=`, no Firestore read). The sheet's texts (3 languages × 2 apartments) and rendering live in `js/checkin-template.js` (classic script, `window.CheckinTemplate`), shared with the admin's 🧳 button, which previews the sheet and sends it by email (full sheet) or WhatsApp (summary + link). The key box code is stored in `prive/checkin` and travels only in the link's fragment: never write it in the repo or in `reservations`, and keep it out of the page's gtag `page_location`. The same goes for the IBAN shown in the balance-payment section: read from `prive/proprietaire`, passed in the fragment as `i`.

`js/famille.js` is legacy and not loaded by any page (it holds an old hardcoded plaintext password check). The family page uses `js/famille-firebase.js`. Don't extend `famille.js`.

**Nav/footer injection**: `pages/*.html` (apartment, family and infos pages) contain empty `<nav class="nav">`/`<footer class="footer">` shells; `js/nav-partial.js` (`initNav()`/`initFooter()`) injects the actual markup at runtime with `root = '../'` relative paths, since these pages live one directory below the site root. `index.html` has its nav/footer hardcoded inline instead (it's already at root). When editing nav or footer content/links, **both** `index.html`'s inline markup and `js/nav-partial.js`'s injected templates must be updated to stay in sync.

**i18n**: No i18n framework. Every translatable string is duplicated three times inline as sibling elements tagged `data-lang="fr"|"en"|"it"`, with all but the active language given `style="display:none"`. `js/main.js`'s `setLang(lang)` toggles visibility by walking all `[data-lang]` elements and stores the choice in `localStorage['lang']`. Elements with `data-season-content` are the exception — those are managed exclusively by `js/home.js` (season-dependent content), and `setLang` explicitly skips them. When adding new user-facing text, add all three `data-lang` variants, not just French.

**Firebase (Firestore) backend** (`js/firebase-db.js`): all reservation state lives in Firestore, no other backend/API. Main collections (plus `prive`, `contrats` and `operations`, described with the rules below):
- `reservations` — booking requests/bookings, fields include `apt` (`rdc`|`2eme`|`famille`), `start`/`end` (YYYY-MM-DD strings), `statut` (`en_attente`|`confirmee`|`refusee`|`annulee`: the last two free the dates and are left out of totals, but can still be linked to bank transfers), `type` (`locataire`|`famille`|`amis`: who occupies — a family stay is `confirmee` + `type: "famille"`, there is no `famille` statut any more; only `locataire` is a paid rental, so contracts, origine and confirmation emails apply to it alone; calendars show `famille` in family colour and `amis` like any booking; the admin has a single "Origine" field whose "Famille/amis" choice is stored as `type: "famille"` with an empty `origine`, `amis` being only kept by older reservations), `tenant`/`nom`, `origine`, `lang` (`fr`|`en`|`it`, the tenant's language for emails, contract and WhatsApp; set by the public form or the admin form, French when missing), `finances` (optional map `{montant, taxeSejour, linge, acompte, versement, prixAbritel}` — `versement` being what was paid on top of the deposit, `prixAbritel` what Abritel charged the tenant, only for `origine: "abritel"` and left out of the total — edited in the admin's Finances tab; total and remaining balance are computed, not stored — note it is as publicly readable as the rest of the reservation), etc.
- `periodes_fermees` — date ranges not yet open for booking, `apt` can be a specific apartment or `"all"`.
- `config/auth` — single doc holding `familleHash`, a SHA-256 hash of the family password used to gate `pages/famille.html` (client-side check only — see `firestore.rules`, security posture is explicitly "good enough for family use", not hardened auth).

The Firebase SDK (v10.12.0) is imported straight from the `www.gstatic.com/firebasejs/` CDN. The Firebase web config in `firebase-db.js` is public client config and isn't a secret.

Firestore security rules are in `firestore.rules` at repo root. The file is meant to be pasted into the Firebase console (`console.firebase.google.com` → Firestore → Rules) and is not deployed automatically by any CI; it mirrors the published rules (as of 12/12/2026), so keep it in sync and remind the user to republish it in the console after any change. `reservations` and `periodes_fermees` are publicly readable and writable (the family page writes them without Firebase Auth); `config` is public read, admin-only write; `prive` (IBAN/BIC/owner signature) and `contrats` (electronic lease contracts, see `docs/contrat-electronique.md`) are admin-only except a tenant's `get` by token and their limited open/sign updates. `prive/compte` holds the bank's balance at the end of a given day (`soldeDate`, `solde`), entered in the Compte tab: the running balance shown for each operation is computed from it, not stored, in `dateCompta` order — never write that balance in the repo. `operations` (bank statement lines imported from the bank's CSV export in the admin's Finances → Compte tab; document id is a hash of the line so re-importing an overlapping statement adds no duplicates; `categorie` feeds the finance stats, `resaId` links a transfer to the reservation it pays (or refunds: an outgoing transfer in category `loyer` is deducted from income, not counted as an expense), `commentaire` is a free note edited inline in the table, and `documents` lists the receipts/invoices attached with the 📎 button: `[{id, nom, type, lien, ajoute}]`, references only) is admin-only. The files themselves live in the Google Drive of the indivision's account (`DRIVE_EMAIL` in `admin.html`, not the admin's own account; `js/justificatifs.js`, REST calls with the `drive.file` scope, so only files the site created are visible): the access token comes from a `signInWithPopup` on a second, in-memory Firebase app so the admin session is untouched, lasts an hour and is kept in memory only; the Google Drive API must be enabled in the `maison-bouvet` Google Cloud project. The admin is identified by Firebase Auth UID in `isAdmin()`. Read `firestore.rules` before changing anything about who can read/write data.

**Calendar rendering** (`js/calendar-firebase.js`) is the core shared module:
- Maintains an in-memory store (`_store`/`_storeFerme`) fed by Firestore's `onSnapshot` realtime listeners, so all calendars on a page update live without polling.
- `FirebaseCalendar` renders a single apartment's month grid; `CombinedCalendar` renders all apartments' status as stacked bars per day (used on the family page) and overlays school holiday zone dots.
- `initCalendars()` auto-discovers `[data-calendar]` elements on the page and instantiates the right calendar class based on `data-calendar="rdc"|"2eme"|"famille"|"all"|"combined"`.
- `initResaForms()` wires up any `form.resa-form` on the page: validates against `periodes_fermees` (unless `data-bypass-ferme` is set, used on the family page), writes to Firestore via `addReservation`, and fires a non-blocking EmailJS notification (service/template/public key are hardcoded constants near the top of the file — this is a client-only integration, not a secret backend). The email's recipients/CC are configured in the EmailJS dashboard template, not in code: the code only passes template variables (e.g. `cc_email`, set to the tenant's email for forms with `data-apt`, i.e. the rdc/2eme pages, and empty for the family form).

**School holiday zones** (`js/vacances-scolaires.js`): fetches French Zone A/B/C school holiday dates from the `data.education.gouv.fr` API, cached in `localStorage` for 7 days, with a hardcoded `FALLBACK` array used if the API is unreachable. The fallback only covers a few years — when it starts running short, extend the array with newly published official dates rather than removing the fallback mechanism.

**Photo galleries** (`js/extra-gallery.js`): each apartment has a fixed set of "named" photos (`principale`, `sejour`, `cuisine`, `chambre-1`, `chambre-2`, hardcoded in the page HTML) captioned via a per-folder `img/{rdc,2eme}/captions.json` (keyed by filename stem, each with `fr`/`en`/`it` captions). Static hosting can't list directories, so the "extra" gallery finds images by sending `HEAD` requests for `extra-1.jpg` … `extra-30.jpg` (gaps allowed; `.jpg` only, max 30). Adding a photo means dropping the file with the exact name in `img/{rdc,2eme}/` and adding its caption entry to that folder's `captions.json`. Each image folder has a `README.md` explaining this naming to non-developers.

**Guest reviews** (`js/avis.js`): Google reviews, read from `img/{rdc,2eme}/avis.json` (`lien` to the Google listing, and `avis`: `[{nom, note, sejour: "YYYY-MM", langue, fr, en, it}]`, `langue` being the original language; other languages are labelled as translated). Shown by a `#avisSection` element with `data-folder`, currently only on `rdc.html`; the section stays hidden when the file is missing or empty.

## Conventions specific to this repo

- CSS is split by scope: `css/style.css` (shared/global), `css/home.css` (home page only), `css/apartment.css` (rdc/2eme pages), `css/famille.css` (family page). Check which stylesheet a page includes before adding rules.
- Two kinds of script loading coexist. `main.js`, `nav-partial.js` and `home.js` are classic (non-module) scripts that expose globals such as `setLang`/`initNav`. The Firebase-backed files (`apartment-firebase.js`, `famille-firebase.js`, `calendar-firebase.js`, `firebase-db.js`, `extra-gallery.js`, `vacances-scolaires.js`) are ES modules that import each other by relative path. No bundler resolves imports, so import paths must be exact and browser-loadable as-is, and you shouldn't add `import`/`export` to the classic scripts without changing their `<script>` tags on every page.
- Reservation `statut` values (`en_attente`, `confirmee`, `refusee`, `annulee`) and calendar day CSS state classes (`pending`, `booked`, `reserved-family`, `ferme`) are used consistently across `calendar-firebase.js` and `famille-firebase.js` — keep new status handling consistent with the existing switch/if chains in both files rather than introducing a parallel status vocabulary.
- Dates are always plain `YYYY-MM-DD` strings (not `Date` objects) in Firestore documents and comparisons, so they sort/compare lexicographically — preserve this format when adding new date fields.
- Every page's `<head>` carries its own copy of the Google Analytics `gtag` snippet (`G-2272FHHMMW`); public pages (`index.html`, `rdc.html`, `2eme.html`) also carry inline `application/ld+json` structured data. Every page's `<head>` also carries the same four favicon `<link>` tags (`/favicon.ico`, `/img/icone-32.png`, `/img/icone-192.png`, `/apple-touch-icon.png`, generated from a square crop of the watercolour used for the QR code). Every page's `<head>` also carries Open Graph/Twitter tags whose `og:image`/`twitter:image` is always the home page's photo (`img/autres/Montgen%C3%A8vre_Hiver.jpg`), so any shared link (SMS, WhatsApp…) shows the same preview picture; the JSON-LD `image` of the apartment pages stays the apartment photo. A new page needs the gtag snippet, the favicon tags and these share tags copied in, and a new public page also needs an entry in `sitemap.xml` (with the fr/en/it `hreflang` alternates, which all point to the same URL since language is switched client-side). A new private page needs a `Disallow` in `robots.txt`.
- The root `README.md` is a stray copy of an image-folder note, not project documentation.
- Commit messages are written in French, as a single descriptive sentence in the present tense (e.g. "Remplace le lien … de la page infos").

## Manual testing checklist

Since there's no automated test suite, after changes touching booking/calendar logic, manually verify in a browser:
1. Calendar renders correctly for a booked, pending, and "not yet open" (`ferme`) date range.
2. Language switch (FR/EN/IT) updates all visible text including calendar tooltips/month names.
3. Submitting `form.resa-form` on an open date range succeeds (writes to Firestore) and on a closed (`periodes_fermees`) range shows the blocking toast.
4. `pages/famille.html` password gate still unlocks with the correct password and the combined calendar reflects live Firestore changes.
