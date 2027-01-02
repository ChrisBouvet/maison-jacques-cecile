/* ============================================================
   contrat-template.js — Modèle de contrat de location
   Maison Jacques & Cécile — 3 langues (fr/en/it) × 2 appartements (rdc/2eme)

   Usage :
     const html = ContratTemplate.render({
       apt: 'rdc' | '2eme', lang: 'fr' | 'en' | 'it',
       nom, adresse1, adresse2, phone, email,
       start: '2027-01-02', end: '2027-01-09',
       adults: 2, children: 1,
       heureArrivee: 16,                   // absente des contrats créés avant le passage à 16 h : 14 h, pour garder leur texte et leur empreinte
       menage: 'ovg',                      // absent des contrats créés avant OVG Services : ancien nom (cleaningAvant), pour la même raison
       total: 600,                         // montant total à payer (taxe incluse), saisi par le propriétaire
       iban, bic,                          // lus depuis Firestore (config), jamais en dur dans le dépôt
       ownerSignedAt, ownerSignatureImg,   // date ISO + image (dataURL)
       tenantSignedAt, tenantName, codeEmail, // vides tant que le locataire n'a pas signé
       tenantSignatureImg,                 // image de signature dessinée (anciens contrats seulement)
       hash                                // empreinte SHA-256 du texte signé
     });
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- Paramètres communs (modifiables ici) ---------- */
  const CONFIG = {
    owner: {
      name: 'Indivision Bouvet',
      address: '89 avenue Gabriel Péri – 92260 FONTENAY-AUX-ROSES',
      tel: '+33 6 87 53 49 36',
    },
    ownerSignPlace: 'Fontenay-aux-Roses',
    propertyAddress: 'Indivision Bouvet – 336 rue de l’Église – 05100 MONTGENÈVRE',
    taxPerAdultNight: 0.80,   // taxe de séjour, par adulte et par nuit
    arrivalHour: 16,          // heure d'arrivée (après-midi) des nouveaux contrats, figée dans chaque contrat (heureArrivee)
    depositRate: 0.30,        // acompte : 30 % du montant total à payer
    securityDeposit: 150,     // caution
    cleaningId: 'ovg',        // service de ménage des nouveaux contrats, figé dans chaque contrat (menage)
    cleaning: { fr: 'OVG Services', en: 'OVG Services', it: 'OVG Services', tel: '06 40 49 53 85' },
    // Ne pas modifier : texte des contrats sans champ `menage`, dont certains sont déjà signés
    cleaningAvant: { fr: 'Mme Francesca Favero Camp', en: 'Mrs Francesca Favero Camp', it: 'Sig.ra Francesca Favero Camp', avant: true, tel: '06 40 49 53 85' },
    laundry: { name: 'Hola laverie', tel: '06 48 42 11 10' },
    website: 'www.maison-jacques-cecile.fr',
  };

  /* ---------- Spécifique à chaque appartement ---------- */
  const APTS = {
    rdc: {
      capacity: 7,
      fr: {
        kind: 'Appartement en rez-de-chaussée',
        near: 'à proximité des commerces et services',
        rooms: 'séjour, une chambre avec un lit double et un lit simple, une chambre avec 2 lits superposés et salle d’eau attenante avec douche, une salle de bains et un WC séparés, une grande cuisine équipée (cuisinière, lave-vaisselle, réfrigérateur, etc.), et des rangements dans chaque pièce',
        heating: 'Chauffage central par radiateurs. Eau chaude par chauffe-eau électrique.',
      },
      en: {
        kind: 'Ground-floor apartment',
        near: 'close to shops and amenities',
        rooms: 'living room, one bedroom with a double bed and a single bed, one bedroom with 2 sets of bunk beds and an adjoining washroom with shower, a separate bathroom and a separate WC, a large fitted kitchen (cooker, dishwasher, fridge, etc.), and storage in every room',
        heating: 'Central heating via radiators. Hot water from an electric water heater.',
      },
      it: {
        kind: 'Appartamento al piano terra',
        near: 'vicino ai negozi e ai servizi',
        rooms: 'soggiorno, una camera con un letto matrimoniale e un letto singolo, una camera con 2 letti a castello e bagno attiguo con doccia, un bagno e un WC separati, una grande cucina attrezzata (fornelli, lavastoviglie, frigorifero, ecc.) e armadi in ogni stanza',
        heating: 'Riscaldamento centralizzato con radiatori. Acqua calda tramite scaldabagno elettrico.',
      },
    },
    '2eme': {
      capacity: 6,
      fr: {
        kind: 'Appartement au 2ème étage',
        near: 'à proximité des commerces',
        rooms: 'un séjour avec cuisine équipée (cuisinière, lave-vaisselle, réfrigérateur, etc.), une chambre avec un lit double, une chambre avec un lit double et des lits superposés (2 lits), une salle de bains et un WC séparé, un balcon, et des rangements dans chaque pièce',
        heating: 'Chauffage par radiateurs électriques. Eau chaude par chauffe-eau électrique.',
      },
      en: {
        kind: 'Second-floor apartment',
        near: 'close to the shops',
        rooms: 'a living room with fitted kitchen (cooker, dishwasher, fridge, etc.), a bedroom with a double bed, a bedroom with a double bed and bunk beds (2 beds), a bathroom and a separate toilet, a balcony, and storage in every room',
        heating: 'Central heating by electric radiators. Hot water from an electric water heater.',
      },
      it: {
        kind: 'Appartamento al secondo piano',
        near: 'vicino ai negozi',
        rooms: 'un soggiorno con cucina attrezzata (fornelli, lavastoviglie, frigorifero, ecc.), una camera con un letto matrimoniale, una camera con un letto matrimoniale e un letto a castello (2 posti), un bagno e un WC separato, un balcone, e armadi in ogni stanza',
        heating: 'Riscaldamento con radiatori elettrici. Acqua calda tramite scaldabagno elettrico.',
      },
    },
  };

  /* ---------- Textes par langue ---------- */
  const T = {
    fr: {
      locale: 'fr-FR',
      title: 'Conditions de location d’un appartement à Montgenèvre',
      hLocation: 'Situation', hOwners: 'Propriétaires', hTenants: 'Locataires', hRates: 'Tarifs',
      location: (a) => `${a.kind} d’une maison individuelle située au centre du village (adresse postale : ${CONFIG.propertyAddress}), ${a.near}. L’entrée de la maison se trouve face à la porte de l’église.`,
      accommodation: (a, cap) => `Logement pour ${cap} personnes comprenant : ${a.rooms}. Les lits sont équipés de couettes, alèses et oreillers.`,
      quiet: 'La maison est située dans un cadre très calme, à l’écart de la circulation.',
      tel: 'Tél.', email: 'email :',
      toFill: '(à compléter par le locataire)',
      period: (s, e, n) => `Période : du ${s} au ${e} (${n} nuit${n > 1 ? 's' : ''}).`,
      occupants: (ad, ch) => `Occupants : ${ad} adulte${ad > 1 ? 's' : ''}` + (ch > 0 ? `, ${ch} enfant${ch > 1 ? 's' : ''}` : '') + '.',
      weekly: (h) => `Les locations à la semaine se font normalement du samedi ${h} h au samedi 10 h, sauf accord contraire.`,
      cleaning: (c) => `L’appartement doit être nettoyé avant le départ. Un service de ménage peut être demandé à ${c.fr} / ${c.tel}.`,
      tax: (n, ad, rate, tax) => `Taxe de séjour : ${n} nuits × ${ad} adulte${ad > 1 ? 's' : ''} × ${rate} = ${tax}`,
      price: (rent, tax, total) => `Prix : ${rent} + ${tax} (taxe de séjour) = ${total}`,
      payment: (dep, total, bal, iban, bic) => `Les prix s’entendent charges comprises : électricité, eau chaude et chauffage inclus. La réservation ne sera confirmée qu’à réception d’un acompte de 30 % du montant total à payer (${dep}), le solde étant réglé à la remise des clés (${total} − ${dep} = ${bal}). Le paiement peut se faire par chèque à l’ordre de « Indivision Bouvet » ou par virement bancaire (IBAN : ${iban}, BIC : ${bic}).`,
      furnished: (l) => `Les locaux sont loués meublés, avec literie et équipement de cuisine, conformément à l’inventaire établi à l’arrivée. Les draps et le linge ne sont pas fournis, mais peuvent être loués dans la station (${l.name} / ${l.tel}) ou auprès de nous.`,
      security: (d) => `Une caution (${d}) sera demandée à l’arrivée et restituée au départ, déduction faite, le cas échéant, du coût des objets manquants ou des dégâts constatés.`,
      cancel: 'En cas d’annulation moins de 2 semaines avant le début de la location, l’acompte restera acquis au propriétaire, sauf cas de force majeure.',
      keys: (c) => `Les clés seront remises par ${c.fr} (tél. ${c.tel}) ou par les propriétaires au 1er étage de la même maison.`,
      accept: (cap) => `J’accepte sans réserve les présentes conditions pour la location décrite ci-dessus, notamment le nombre maximum de personnes prévu pour l’appartement (${cap} personnes).`,
      esign: 'Le présent contrat est signé électroniquement.',
      ownerSigned: (place, d) => `Signé électroniquement par le propriétaire, à ${place}, le ${d}.`,
      tenantSigned: (d, t) => `Signé électroniquement par le locataire le ${d} à ${t}.`,
      tenantVerified: (n, e) => `Signataire : ${n}, identifié par un code à usage unique envoyé à ${e}.`,
      tenantPending: 'En attente de la signature du locataire.',
      lTenant: 'Le locataire', lOwner: 'Le propriétaire',
      hashLabel: 'Empreinte du document signé (SHA-256)',
    },

    en: {
      locale: 'en-GB',
      title: 'Terms and conditions for the rental of an apartment in Montgenèvre',
      hLocation: 'Location', hOwners: 'Owners', hTenants: 'Tenants', hRates: 'Rates',
      location: (a) => `${a.kind} in a detached house located in the centre of the village (postal address: ${CONFIG.propertyAddress}), ${a.near}. The entrance to the house is opposite the front door of the church.`,
      accommodation: (a, cap) => `Accommodation for ${cap} people comprising: ${a.rooms}. The beds are provided with duvets, mattress protectors and pillows.`,
      quiet: 'The house is in a very quiet setting, away from traffic.',
      tel: 'Tel.', email: 'email:',
      toFill: '(to be completed by the tenant)',
      period: (s, e, n) => `Period: ${s} to ${e} (${n} night${n > 1 ? 's' : ''}).`,
      occupants: (ad, ch) => `Occupants: ${ad} adult${ad > 1 ? 's' : ''}` + (ch > 0 ? `, ${ch} child${ch > 1 ? 'ren' : ''}` : '') + '.',
      weekly: (h) => `Weekly rentals normally run from Saturday ${h - 12} pm to Saturday 10 am, unless otherwise agreed.`,
      cleaning: (c) => `The apartment must be cleaned before departure. A cleaning service may be requested from ${c.en} / ${c.tel}.`,
      tax: (n, ad, rate, tax) => `Tourist tax: ${n} nights × ${ad} adult${ad > 1 ? 's' : ''} × ${rate} = ${tax}`,
      price: (rent, tax, total) => `Price: ${rent} + ${tax} (tourist tax) = ${total}`,
      payment: (dep, total, bal, iban, bic) => `Prices are net: electricity, hot water and heating included. The booking will only be confirmed upon payment of a down payment representing 30% of the total amount payable (${dep}), the balance being paid when the keys are handed over (${total} − ${dep} = ${bal}). Payment may be made by cheque payable to “Indivision Bouvet” or by bank transfer (IBAN: ${iban}, BIC: ${bic}).`,
      furnished: (l) => `The premises are rented with furniture, bedding and kitchen equipment, all in accordance with an inventory drawn up upon arrival. Sheets and linen are not included, but can be rented in the resort (${l.name} / ${l.tel}) or from us.`,
      security: (d) => `A security deposit (${d}) will be requested upon arrival and returned upon departure, less, where applicable, the cost of any missing items or damage found.`,
      cancel: 'In the event of cancellation less than 2 weeks before the start of the rental, the down payment will be retained by the owner, except in cases of force majeure.',
      keys: (c) => `The keys will be handed over by ${c.en} (tel. ${c.tel}) or by the owners on the 1st floor of the same house.`,
      accept: (cap) => `I unreservedly accept these terms and conditions for the rental described above, in particular the maximum number of people specified for the apartment (${cap} people).`,
      esign: 'This contract is signed electronically.',
      ownerSigned: (place, d) => `Electronically signed by the owner in ${place} on ${d}.`,
      tenantSigned: (d, t) => `Electronically signed by the tenant on ${d} at ${t}.`,
      tenantVerified: (n, e) => `Signatory: ${n}, identified by a one-time code sent to ${e}.`,
      tenantPending: 'Awaiting the tenant’s signature.',
      lTenant: 'The tenant', lOwner: 'The owner',
      hashLabel: 'Fingerprint of the signed document (SHA-256)',
    },

    it: {
      locale: 'it-IT',
      title: 'Condizioni di locazione di un appartamento a Montgenèvre',
      hLocation: 'Ubicazione', hOwners: 'Proprietari', hTenants: 'Locatari', hRates: 'Tariffe',
      location: (a) => `${a.kind} di una casa indipendente situata nel centro del paese (indirizzo postale: ${CONFIG.propertyAddress}), ${a.near}. L’ingresso della casa si trova di fronte al portone della chiesa.`,
      accommodation: (a, cap) => `Alloggio per ${cap} persone composto da: ${a.rooms}. I letti sono dotati di piumoni, coprimaterasso e cuscini.`,
      quiet: 'La casa si trova in un ambiente molto tranquillo, lontano dal traffico.',
      tel: 'Tel.', email: 'email:',
      toFill: '(da compilare a cura del locatario)',
      period: (s, e, n) => `Periodo: dal ${s} al ${e} (${n} nott${n > 1 ? 'i' : 'e'}).`,
      occupants: (ad, ch) => `Occupanti: ${ad} adult${ad > 1 ? 'i' : 'o'}` + (ch > 0 ? `, ${ch} bambin${ch > 1 ? 'i' : 'o'}` : '') + '.',
      weekly: (h) => `Le locazioni settimanali si svolgono normalmente dal sabato ore ${h} al sabato ore 10, salvo diverso accordo.`,
      cleaning: (c) => `L’appartamento deve essere pulito prima della partenza. È possibile richiedere un servizio di pulizia ${c.avant ? 'alla' : 'a'} ${c.it} / ${c.tel}.`,
      tax: (n, ad, rate, tax) => `Tassa di soggiorno: ${n} notti × ${ad} adult${ad > 1 ? 'i' : 'o'} × ${rate} = ${tax}`,
      price: (rent, tax, total) => `Prezzo: ${rent} + ${tax} (tassa di soggiorno) = ${total}`,
      payment: (dep, total, bal, iban, bic) => `I prezzi sono netti: elettricità, acqua calda e riscaldamento inclusi. La prenotazione sarà confermata solo dopo il versamento di un acconto pari al 30% dell’importo totale da pagare (${dep}); il saldo sarà versato alla consegna delle chiavi (${total} − ${dep} = ${bal}). Il pagamento può essere effettuato tramite assegno intestato a «Indivision Bouvet» o bonifico bancario (IBAN: ${iban}, BIC: ${bic}).`,
      furnished: (l) => `I locali sono affittati arredati, con letti e attrezzatura da cucina, conformemente all’inventario redatto all’arrivo. Lenzuola e biancheria non sono incluse, ma possono essere noleggiate nella stazione (${l.name} / ${l.tel}) o presso di noi.`,
      security: (d) => `Un deposito cauzionale (${d}) sarà richiesto all’arrivo e restituito alla partenza, dedotto, se del caso, il costo degli oggetti mancanti o dei danni constatati.`,
      cancel: 'In caso di annullamento meno di 2 settimane prima dell’inizio della locazione, l’acconto resterà acquisito al proprietario, salvo cause di forza maggiore.',
      keys: (c) => `Le chiavi saranno consegnate ${c.avant ? 'dalla' : 'da'} ${c.it} (tel. ${c.tel}) o dai proprietari al 1° piano della stessa casa.`,
      accept: (cap) => `Accetto senza riserve le presenti condizioni per la locazione sopra descritta, in particolare il numero massimo di persone previsto per l’appartamento (${cap} persone).`,
      esign: 'Il presente contratto è firmato elettronicamente.',
      ownerSigned: (place, d) => `Firmato elettronicamente dal proprietario a ${place}, il ${d}.`,
      tenantSigned: (d, t) => `Firmato elettronicamente dal locatario il ${d} alle ore ${t}.`,
      tenantVerified: (n, e) => `Firmatario: ${n}, identificato tramite un codice monouso inviato a ${e}.`,
      tenantPending: 'In attesa della firma del locatario.',
      lTenant: 'Il locatario', lOwner: 'Il proprietario',
      hashLabel: 'Impronta del documento firmato (SHA-256)',
    },
  };

  /* ---------- Utilitaires ---------- */
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const round2 = (x) => Math.round(x * 100) / 100;

  // Montant avec € à la fin, 2 décimales, séparateur selon la langue : "588,80 €" / "588.80 €"
  function money(x, lang) {
    const n = round2(x).toFixed(2);
    return (lang === 'en' ? n : n.replace('.', ',')) + ' €';
  }

  function parseDay(iso) { // 'AAAA-MM-JJ' -> Date UTC midi (évite les décalages de fuseau)
    const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12));
  }

  function fmtDate(isoOrDate, lang, withYear = true) {
    const d = isoOrDate instanceof Date ? isoOrDate
      : (String(isoOrDate).length <= 10 ? parseDay(isoOrDate) : new Date(isoOrDate));
    const opts = { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' };
    if (withYear) opts.year = 'numeric';
    return new Intl.DateTimeFormat(T[lang].locale, opts).format(d);
  }

  function fmtTime(iso, lang) {
    return new Intl.DateTimeFormat(T[lang].locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(iso));
  }

  /* ---------- Calculs ---------- */
  function compute(d) {
    const nights = Math.round((parseDay(d.end) - parseDay(d.start)) / 86400000);
    const adults = Number(d.adults) || 0;
    const children = Number(d.children) || 0;
    const total = round2(Number(d.total) || 0);
    const tax = round2(nights * adults * CONFIG.taxPerAdultNight);
    const rent = round2(total - tax);
    const deposit = round2(total * CONFIG.depositRate);
    const balance = round2(total - deposit);
    return { nights, adults, children, total, tax, rent, deposit, balance };
  }

  /* ---------- Rendu HTML ---------- */
  function render(d) {
    const lang = T[d.lang] ? d.lang : 'fr';
    const t = T[lang];
    const apt = APTS[d.apt];
    if (!apt) throw new Error('Appartement inconnu : ' + d.apt);
    const a = apt[lang];
    const cap = apt.capacity;
    const c = compute(d);
    const m = (x) => money(x, lang);

    const sameYear = parseDay(d.start).getUTCFullYear() === parseDay(d.end).getUTCFullYear();
    const startTxt = fmtDate(d.start, lang, !sameYear);
    const endTxt = fmtDate(d.end, lang);

    const addr = (v) => v ? esc(v) : `<span class="ct-tofill">${t.toFill}</span>`;

    const menage = d.menage ? CONFIG.cleaning : CONFIG.cleaningAvant;
    const ownerSig = d.ownerSignedAt
      ? `<p class="ct-sigmention">${t.ownerSigned(CONFIG.ownerSignPlace, fmtDate(d.ownerSignedAt, lang))}</p>` +
        (d.ownerSignatureImg ? `<img class="ct-sigimg" src="${esc(d.ownerSignatureImg)}" alt="">` : '')
      : '';
    const tenantSig = d.tenantSignedAt
      ? `<p class="ct-sigmention">${t.tenantSigned(fmtDate(d.tenantSignedAt, lang), fmtTime(d.tenantSignedAt, lang))}</p>` +
        (d.codeEmail ? `<p class="ct-sigmention">${t.tenantVerified(esc(d.tenantName || d.nom), esc(d.codeEmail))}</p>` : '') +
        (d.tenantSignatureImg ? `<img class="ct-sigimg" src="${esc(d.tenantSignatureImg)}" alt="">` : '')
      : `<p class="ct-sigmention ct-pending">${t.tenantPending}</p>`;

    return `
<article class="contrat" lang="${lang}">
  <h1 class="ct-title">${t.title}</h1>
  <p class="ct-site">${CONFIG.website}</p>

  <h2>${t.hLocation}</h2>
  <p>${t.location(a)}</p>
  <p>${t.accommodation(a, cap)}</p>
  <p>${a.heating}<br>${t.quiet}</p>

  <h2>${t.hOwners}</h2>
  <p>${CONFIG.owner.name}<br>${CONFIG.owner.address}<br>${t.tel} ${CONFIG.owner.tel}</p>

  <h2>${t.hTenants}</h2>
  <p>${esc(d.nom)}<br>${addr(d.adresse1)}<br>${d.adresse2 ? esc(d.adresse2) + '<br>' : ''}${t.tel} ${esc(d.phone)} / ${t.email} ${esc(d.email)}</p>

  <p class="ct-strong">${t.period(startTxt, endTxt, c.nights)}<br>${t.occupants(c.adults, c.children)}</p>
  <p>${t.weekly(Number(d.heureArrivee) || 14)}<br>${t.cleaning(menage)}</p>

  <h2>${t.hRates}</h2>
  <p class="ct-strong">${t.tax(c.nights, c.adults, m(CONFIG.taxPerAdultNight), m(c.tax))}<br>${t.price(m(c.rent), m(c.tax), m(c.total))}</p>
  <p>${t.payment(m(c.deposit), m(c.total), m(c.balance), esc(d.iban || '…'), esc(d.bic || '…'))}</p>
  <p>${t.furnished(CONFIG.laundry)}<br>${t.security(m(CONFIG.securityDeposit))}<br>${t.cancel}<br>${t.keys(menage)}</p>

  <p class="ct-accept">${t.accept(cap)}</p>
  <p class="ct-esign">${t.esign}</p>

  <div class="ct-sigs">
    <div class="ct-sig"><div class="ct-siglabel">${t.lTenant}</div>${tenantSig}</div>
    <div class="ct-sig"><div class="ct-siglabel">${t.lOwner}</div>${ownerSig}</div>
  </div>
  ${d.hash ? `<p class="ct-hash">${t.hashLabel} : <code>${esc(d.hash)}</code></p>` : ''}
</article>`;
  }

  global.ContratTemplate = { CONFIG, APTS, T, compute, render, money };
})(typeof window !== 'undefined' ? window : globalThis);
