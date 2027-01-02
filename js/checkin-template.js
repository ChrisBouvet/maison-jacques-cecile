/* ============================================================
   checkin-template.js — Fiche de check-in envoyée au locataire (fr/en/it, rdc/2eme)
   Script classique (non module) : expose window.CheckinTemplate.
   Utilisé par pages/admin.html (aperçu, email, WhatsApp) et pages/checkin.html.

   Données : { apt, lang, start (YYYY-MM-DD), heure (HH:MM), code, iban, solde, nom }
   Le code de la boîte à clefs n'est JAMAIS écrit ici (dépôt public) : il vient de
   Firestore (prive/checkin, admin seulement) et voyage dans le fragment (#c=…) du lien.
   De même pour l'IBAN : lu dans prive/proprietaire, transmis dans le fragment (&i=…).
   `solde` : reste à payer en euros, transmis dans le fragment (&s=…). S'il est nul, la rubrique
   du règlement disparaît, et ni le solde ni l'IBAN ne sont mis dans le lien.
   ============================================================ */
(function () {
  const SITE_URL = "https://maison-jacques-cecile.fr";
  const ADRESSE  = "336 rue de l’Église, 05100 Montgenèvre";
  const TEL      = "+33 6 87 53 49 36";
  const EMAIL    = "montgenevre.indivision.bouvet@gmail.com";
  const WHATSAPP = "https://wa.me/33687534936";
  // Réseau invité, le même que dans l'onglet Infos de pages/famille.html (à modifier aux deux endroits,
  // avec les QR codes img/wifi/wifi-invite.svg et .png : le PNG sert ici car les messageries n'affichent pas le SVG)
  const WIFI = { nom: "Livebox-JacquesCecile_invite", cle: "6QAAkfRhvDTYJhEmZh" };
  const HEURE_DEFAUT = "16:00";

  const LOCALES = { fr: "fr-FR", en: "en-GB", it: "it-IT" };

  // Chaque rubrique : [titre, paragraphes…]. {date}, {heure} et {code} sont remplacés au rendu.
  const TEXTS = {
    fr: {
      title:    "Fiche de check-in",
      subject:  "Votre arrivée à Montgenèvre – Maison Jacques & Cécile",
      hello:    "Bonjour",
      intro:    "Votre séjour approche ! Voici toutes les informations utiles pour votre arrivée à la Maison Jacques & Cécile.",
      signoff:  "Bon voyage et à très bientôt,",
      map:      "Voir sur la carte",
      waIntro:  "Voici les informations pour votre arrivée à la Maison Jacques & Cécile.",
      waLink:   "La fiche complète, avec photos :",
      codeLabel: "Code de la boîte à clefs",
      noCode:   "nous vous le communiquerons",
      arrival:  "Arrivée",
      adrTitle: "Adresse",
      adrText:  "L’entrée de la maison se trouve face à la porte de l’église.",
      floorTitle: "Votre logement",
      aptDoorAlt: "Porte d’entrée de l’appartement",
      closeAlt: "Relever la poignée pour fermer la porte",
      apts: {
        rdc:    { name: "Appartement du rez-de-chaussée", way: "Une fois entré dans la maison, c’est la première porte sur la gauche." },
        "2eme": { name: "Appartement du 2e étage", way: "Une fois entré dans la maison, montez l’escalier jusqu’au 2e étage." }
      },
      arrTitle: "Arrivée et départ",
      arrText:  ["Vous êtes attendus le <strong>{date}</strong>, à partir de <strong>{heure}</strong>.",
                 "Vous arrivez plus tôt ? Contactez-nous : si cela est possible, vous pourrez entrer dans l’appartement avant {heure}. Sinon, vous pourrez déposer vos bagages au sous-sol de la maison en attendant.",
                 "Le jour de votre départ, merci de libérer l’appartement avant <strong>10h</strong>."],
      keyTitle: "Clés",
      keyStreet: "Une boîte à clefs se trouve dans l’ouverture de la porte sur la rue. Elle contient la clé de cette porte.",
      keyBack:  "Remettez toujours cette clé dans la boîte immédiatement après utilisation : elle sert à toute la maison.",
      keys: {
        rdc:    ["2 clés vous attendent dans l’entrée. Chacune ouvre à la fois la porte de l’appartement et la porte sur la rue."],
        "2eme": ["Un jeu de clés est accroché au clou dans l’escalier : une clé pour la porte du 2e étage et une clé pour la porte sur la rue.",
                 "Un second jeu se trouve dans la boîte à clefs du palier du 1er étage (même code que la boîte sur la rue)."]
      },
      doorTitle: "Porte d’entrée sur la rue",
      doorText: ["Pour bien fermer la porte, levez la poignée vers le haut.",
                 "Le soir, vers 22h, les résidents des différents étages peuvent verrouiller la porte en tournant le loquet depuis l’intérieur. Si vous sortez le soir, prenez donc une clé avec vous.",
                 "Si vous trouvez malgré tout porte close, utilisez la clé de la boîte à clefs sur la rue, <strong>puis remettez-la aussitôt dans la boîte</strong>."],
      heatTitle: "Chauffage",
      heat: {
        rdc:    ["Le thermostat se trouve derrière la porte du salon. Il règle la température de tout l’appartement à partir de celle du salon."],
        "2eme": ["La température se règle directement sur chacun des radiateurs, dans chaque pièce."]
      },
      payTitle: "Règlement du solde de la location",
      payText:  "Merci de régler le solde du montant de la location, soit <strong>{solde}</strong>{iban}.",
      payTextSansMontant: "Si vous avez un solde du montant de la location, merci de le régler{iban}.",
      skiTitle: "Skis et chaussures",
      ski: {
        rdc:    ["Déposez les skis et les chaussures dans le râtelier, sur le palier de la porte d’entrée."],
        "2eme": ["Déposez les skis et les chaussures dans la descente de la cave. <strong>Ne jamais monter les chaussures de ski.</strong>"]
      },
      checkTitle: "À votre arrivée, vérifiez l’appartement",
      checkText: ["Faites le tour de l’appartement et signalez-nous tout problème dans les 24 premières heures, par téléphone, WhatsApp ou email :"],
      wifiTitle: "Wifi",
      wifiText: "Connectez-vous au réseau invité de la maison :",
      wifiName: "Nom",
      wifiKey:  "Clé",
      wifiScan: "Ou scannez ce code avec l’appareil photo du téléphone pour vous connecter :"
    },
    en: {
      title:    "Check-in sheet",
      subject:  "Your arrival in Montgenèvre – Maison Jacques & Cécile",
      hello:    "Hello",
      intro:    "Your stay is coming up! Here is everything you need for your arrival at Maison Jacques & Cécile.",
      signoff:  "Have a good trip and see you soon,",
      map:      "View on the map",
      waIntro:  "Here is the information for your arrival at Maison Jacques & Cécile.",
      waLink:   "The full sheet, with photos:",
      codeLabel: "Key box code",
      noCode:   "we will send it to you",
      arrival:  "Arrival",
      adrTitle: "Address",
      adrText:  "The entrance to the house is opposite the front door of the church.",
      floorTitle: "Your apartment",
      aptDoorAlt: "Front door of the apartment",
      closeAlt: "Raise the handle to close the door",
      apts: {
        rdc:    { name: "Ground-floor apartment", way: "Once inside the house, it is the first door on the left." },
        "2eme": { name: "2nd-floor apartment", way: "Once inside the house, take the stairs up to the 2nd floor (two floors above street level)." }
      },
      arrTitle: "Arrival and departure",
      arrText:  ["We are expecting you on <strong>{date}</strong>, from <strong>{heure}</strong>.",
                 "Arriving earlier? Contact us: if possible, you will be able to enter the apartment before {heure}. Otherwise, you can leave your luggage in the basement of the house in the meantime.",
                 "On the day you leave, please vacate the apartment before <strong>10 am</strong>."],
      keyTitle: "Keys",
      keyStreet: "There is a key box in the opening of the street door. It contains the key to that door.",
      keyBack:  "Always put this key back in the box immediately after use: it serves the whole house.",
      keys: {
        rdc:    ["2 keys are waiting for you in the entrance. Each one opens both the apartment door and the street door."],
        "2eme": ["A set of keys hangs on the nail in the staircase: one key for the 2nd-floor door and one key for the street door.",
                 "A second set is in the key box on the 1st-floor landing, one floor above street level (same code as the street key box)."]
      },
      doorTitle: "Street door",
      doorText: ["To close the door properly, lift the handle upwards.",
                 "In the evening, at around 10 pm, residents of the other floors may lock the door by turning the latch from the inside. If you go out in the evening, please take a key with you.",
                 "If you still find yourself locked out, use the key from the street key box, <strong>then put it straight back in the box</strong>."],
      heatTitle: "Heating",
      heat: {
        rdc:    ["The thermostat is behind the living room door. It controls the temperature of the whole apartment, based on that of the living room."],
        "2eme": ["The temperature is set directly on each radiator, in each room."]
      },
      payTitle: "Payment of the rental balance",
      payText:  "Please pay the outstanding balance on the rental amount, i.e. <strong>{solde}</strong>{iban}.",
      payTextSansMontant: "If you have an outstanding balance on the rental amount, please pay it{iban}.",
      skiTitle: "Skis and boots",
      ski: {
        rdc:    ["Please leave skis and boots in the rack on the landing by the entrance door."],
        "2eme": ["Please leave skis and boots on the way down to the cellar. <strong>Never take ski boots upstairs.</strong>"]
      },
      checkTitle: "On arrival, please check the apartment",
      checkText: ["Take a look around the apartment and report any problem to us within the first 24 hours, by phone, WhatsApp or email:"],
      wifiTitle: "Wi-Fi",
      wifiText: "Connect to the guest network of the house:",
      wifiName: "Name",
      wifiKey:  "Key",
      wifiScan: "Or scan this code with your phone’s camera to connect:"
    },
    it: {
      title:    "Scheda di check-in",
      subject:  "Il suo arrivo a Montgenèvre – Maison Jacques & Cécile",
      hello:    "Buongiorno",
      intro:    "Il suo soggiorno si avvicina! Ecco tutte le informazioni utili per il suo arrivo alla Maison Jacques & Cécile.",
      signoff:  "Buon viaggio e a presto,",
      map:      "Vedere sulla mappa",
      waIntro:  "Ecco le informazioni per il suo arrivo alla Maison Jacques & Cécile.",
      waLink:   "La scheda completa, con foto:",
      codeLabel: "Codice della cassetta portachiavi",
      noCode:   "glielo comunicheremo",
      arrival:  "Arrivo",
      adrTitle: "Indirizzo",
      adrText:  "L’ingresso della casa si trova di fronte al portone della chiesa.",
      floorTitle: "Il suo alloggio",
      aptDoorAlt: "Porta d’ingresso dell’appartamento",
      closeAlt: "Sollevare la maniglia per chiudere la porta",
      apts: {
        rdc:    { name: "Appartamento al piano terra", way: "Una volta entrati in casa, è la prima porta a sinistra." },
        "2eme": { name: "Appartamento al 2° piano", way: "Una volta entrati in casa, salire le scale fino al 2° piano." }
      },
      arrTitle: "Arrivo e partenza",
      arrText:  ["La aspettiamo <strong>{date}</strong>, a partire dalle <strong>{heure}</strong>.",
                 "Arriva prima? Ci contatti: se possibile, potrà entrare nell’appartamento prima delle {heure}. Altrimenti, potrà lasciare i bagagli nel seminterrato della casa nell’attesa.",
                 "Il giorno della partenza, la preghiamo di lasciare l’appartamento entro le <strong>10:00</strong>."],
      keyTitle: "Chiavi",
      keyStreet: "Una cassetta portachiavi si trova nell’apertura della porta sulla strada. Contiene la chiave di questa porta.",
      keyBack:  "Rimetta sempre questa chiave nella cassetta subito dopo l’uso: serve a tutta la casa.",
      keys: {
        rdc:    ["2 chiavi la aspettano nell’ingresso. Ognuna apre sia la porta dell’appartamento sia la porta sulla strada."],
        "2eme": ["Un mazzo di chiavi è appeso al chiodo nelle scale: una chiave per la porta del 2° piano e una chiave per la porta sulla strada.",
                 "Un secondo mazzo si trova nella cassetta portachiavi sul pianerottolo del 1° piano (stesso codice della cassetta sulla strada)."]
      },
      doorTitle: "Porta d’ingresso sulla strada",
      doorText: ["Per chiudere bene la porta, sollevare la maniglia verso l’alto.",
                 "La sera, verso le 22:00, i residenti dei vari piani possono chiudere la porta girando il chiavistello dall’interno. Se esce la sera, porti quindi una chiave con sé.",
                 "Se dovesse comunque trovare la porta chiusa, usi la chiave della cassetta portachiavi sulla strada <strong>e la rimetta subito nella cassetta</strong>."],
      heatTitle: "Riscaldamento",
      heat: {
        rdc:    ["Il termostato si trova dietro la porta del soggiorno. Regola la temperatura di tutto l’appartamento in base a quella del soggiorno."],
        "2eme": ["La temperatura si regola direttamente su ciascun radiatore, in ogni stanza."]
      },
      payTitle: "Pagamento del saldo dell’affitto",
      payText:  "La preghiamo di pagare il saldo dell’importo dell’affitto, pari a <strong>{solde}</strong>{iban}.",
      payTextSansMontant: "Se ha un saldo da versare sull’importo dell’affitto, la preghiamo di pagarlo{iban}.",
      skiTitle: "Sci e scarponi",
      ski: {
        rdc:    ["Lasciare sci e scarponi nella rastrelliera sul pianerottolo della porta d’ingresso."],
        "2eme": ["Lasciare sci e scarponi nella discesa verso la cantina. <strong>Non portare mai gli scarponi da sci ai piani superiori.</strong>"]
      },
      checkTitle: "All’arrivo, controlli l’appartamento",
      checkText: ["Faccia un giro dell’appartamento e ci segnali qualsiasi problema entro le prime 24 ore, per telefono, WhatsApp o email:"],
      wifiTitle: "Wi-Fi",
      wifiText: "Si colleghi alla rete ospiti della casa:",
      wifiName: "Nome",
      wifiKey:  "Chiave",
      wifiScan: "Oppure inquadri questo codice con la fotocamera del telefono per connettersi:"
    }
  };

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));

  // IBAN sans espaces, ou "" s'il n'en a pas la forme (il peut venir du lien)
  function normalizeIban(v) {
    const s = String(v ?? "").replace(/\s+/g, "").toUpperCase();
    return /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s) ? s : "";
  }

  // Solde en euros (0 s'il n'y a rien à payer), ou null s'il n'est pas précisé : liens envoyés
  // avant l'ajout du montant, qui gardent l'ancien texte (payTextSansMontant)
  function normalizeSolde(v) {
    if (v === null || v === undefined || v === "") return null;
    const n = Math.round(Number(v) * 100) / 100;
    return n > 0 && n < 100000 ? n : 0;
  }

  const formatEuros = (x, lang) => new Intl.NumberFormat(LOCALES[lang], { style: "currency", currency: "EUR" }).format(x);

  function normalize(d) {
    return {
      ...d,
      lang:  TEXTS[d.lang] ? d.lang : "fr",
      heure: /^([01]\d|2[0-3]):[0-5]\d$/.test(d.heure || "") ? d.heure : HEURE_DEFAUT,
      code:  String(d.code ?? "").trim(),
      iban:  normalizeIban(d.iban),
      solde: normalizeSolde(d.solde),
      nom:   String(d.nom ?? "").trim()
    };
  }

  const isValid = d => !!d && Object.hasOwn(TEXTS.fr.apts, d.apt) && /^\d{4}-\d{2}-\d{2}$/.test(d.start || "")
                    && !isNaN(new Date(d.start + "T12:00:00"));

  function formatDate(iso, lang) {
    const s = new Date(iso + "T12:00:00").toLocaleDateString(LOCALES[lang],
      { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return s;
  }

  // 14:00 → « 14h » / « 2 pm » / « 14:00 »
  function formatHeure(hhmm, lang) {
    const [h, m] = hhmm.split(":");
    if (lang === "fr") return `${+h}h${m === "00" ? "" : m}`;
    if (lang === "en") return `${+h % 12 || 12}${m === "00" ? "" : ":" + m} ${+h < 12 ? "am" : "pm"}`;
    return hhmm;
  }

  // Lien de la fiche : aucune donnée personnelle du locataire ; le code, l'IBAN et le solde sont dans le fragment,
  // que le navigateur n'envoie pas au serveur (et que la page retire de la mesure d'audience).
  function url(data) {
    const d = normalize(data);
    const q = new URLSearchParams({ apt: d.apt, d: d.start, h: d.heure, lang: d.lang });
    const h = new URLSearchParams();
    if (d.code) h.set("c", d.code);
    if (d.solde !== 0 && d.iban) h.set("i", d.iban);
    if (d.solde) h.set("s", d.solde);
    return `${SITE_URL}/pages/checkin.html?${q}${h.toString() ? "#" + h : ""}`;
  }

  // Fiche en HTML, styles en ligne pour convenir aussi aux messageries
  function render(data) {
    const d = normalize(data), t = TEXTS[d.lang], apt = t.apts[d.apt];
    const fill = s => s.replaceAll("{date}", esc(formatDate(d.start, d.lang)))
                       .replaceAll("{heure}", esc(formatHeure(d.heure, d.lang)));
    const p    = s => `<p style="margin:0 0 8px;color:#2A1F15;">${fill(s)}</p>`;
    const link = (href, label) => `<a href="${esc(href)}" style="color:#2C4A6E;text-decoration:underline;">${esc(label)}</a>`;
    // Photos dans img/maison (adresse complète : la fiche part aussi par email)
    const photo = (file, alt, width) =>
      `<img src="${SITE_URL}/img/maison/${file}" alt="${esc(alt)}" width="${width}" style="display:block;width:100%;max-width:${width}px;height:auto;margin:8px 0 12px;border-radius:6px;">`;
    // Clés de l'appartement : au 2e, sous la photo de la porte (rubrique logement) ; au rdc, dans la rubrique Clés
    const aptKeys = t.keys[d.apt].map(p).join("");
    const iban = d.iban ? ` (IBAN <strong>${esc(d.iban.replace(/(.{4})(?=.)/g, "$1 "))}</strong>)` : "";
    // Ni montant ni IBAN dans le lien : rien à régler
    const pay = d.solde ? t.payText.replace("{solde}", () => esc(formatEuros(d.solde, d.lang)))
              : d.solde === null && d.iban ? t.payTextSansMontant : "";
    let n = 0;
    const section = (title, body) =>
      `<div style="border-top:1px solid #E8D5B0;padding:16px 0 8px;">
<h3 style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:18px;font-weight:bold;color:#5C4A32;">${++n}. ${esc(title)}</h3>
${body}</div>`;
    const map = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(ADRESSE);

    return `<div lang="${d.lang}" style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#2A1F15;max-width:640px;margin:0 auto;">
<h2 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:bold;color:#5C4A32;">${esc(t.title)}</h2>
<p style="margin:0 0 8px;color:#2A1F15;">${esc(t.hello)}${d.nom ? " " + esc(d.nom) : ""},</p>
<p style="margin:0 0 16px;color:#2A1F15;">${esc(t.intro)}</p>
${section(t.arrTitle, t.arrText.map(p).join(""))}
${section(t.adrTitle, `<p style="margin:0 0 8px;color:#2A1F15;"><strong>Maison Jacques &amp; Cécile<br>${esc(ADRESSE)}</strong></p>` + p(t.adrText) + `<p style="margin:0 0 8px;">${link(map, t.map)}</p>`)}
${section(t.keyTitle, p(t.keyStreet) +
  `<p style="margin:12px 0;padding:12px 16px;background:#F2EDE3;border-left:4px solid #C9A96E;color:#2A1F15;">${esc(t.codeLabel)} : <strong style="font-size:20px;letter-spacing:2px;">${esc(d.code || t.noCode)}</strong></p>` +
  p(`<strong>${t.keyBack}</strong>`) + (d.apt === "2eme" ? "" : aptKeys))}
${section(t.floorTitle, p(`<strong>${apt.name}</strong>`) + p(apt.way) +
  photo(`porte-${d.apt}.jpg`, `${t.aptDoorAlt} – ${apt.name}`, 260) +
  (d.apt === "2eme" ? aptKeys : ""))}
${section(t.doorTitle, p(t.doorText[0]) + photo("porte-rue-fermeture.jpg", t.closeAlt, 480) +
  t.doorText.slice(1).map(p).join(""))}
${section(t.heatTitle, t.heat[d.apt].map(p).join(""))}
${pay ? section(t.payTitle, p(pay.replace("{iban}", () => iban))) : ""}
${section(t.skiTitle, t.ski[d.apt].map(p).join(""))}
${section(t.checkTitle, t.checkText.map(p).join("") +
  `<p style="margin:0 0 8px;">${link("tel:" + TEL.replace(/\s/g, ""), TEL)} · ${link(WHATSAPP, "WhatsApp")} · ${link("mailto:" + EMAIL, EMAIL)}</p>`)}
${section(t.wifiTitle, p(t.wifiText) +
  p(`${t.wifiName} : <strong>${WIFI.nom}</strong><br>${t.wifiKey} : <strong>${WIFI.cle}</strong>`) + p(t.wifiScan) +
  `<img src="${SITE_URL}/img/wifi/wifi-invite.png" alt="QR code wifi ${WIFI.nom}" width="180" height="180" style="display:block;width:180px;height:180px;margin:8px 0;">`)}
<p style="margin:16px 0 0;color:#2A1F15;">${esc(t.signoff)}<br>Christophe<br>${link(SITE_URL, "maison-jacques-cecile.fr")}</p>
</div>`
      // style.css part d'une graisse 300 : sans valeur explicite, <strong> n'y paraît pas gras
      .replaceAll("<strong>", '<strong style="font-weight:bold;">')
      .replaceAll('<strong style="font-size', '<strong style="font-weight:bold;font-size');
  }

  // Message WhatsApp : l'essentiel + le lien vers la fiche illustrée
  function whatsappText(data) {
    const d = normalize(data), t = TEXTS[d.lang];
    return [
      `${t.hello}${d.nom ? " " + d.nom : ""},`,
      t.waIntro,
      "",
      `*${t.adrTitle}* : ${ADRESSE}`,
      `*${t.floorTitle}* : ${t.apts[d.apt].name}`,
      `*${t.arrival}* : ${formatDate(d.start, d.lang)}, ${formatHeure(d.heure, d.lang)}`,
      `*${t.codeLabel}* : ${d.code || t.noCode}`,
      `*${t.wifiTitle}* : ${WIFI.nom}`,
      `*${t.wifiTitle} – ${t.wifiKey.toLowerCase()}* : ${WIFI.cle}`,
      "",
      t.waLink,
      url(d),
      "",
      t.signoff,
      "Christophe"
    ].join("\n");
  }

  window.CheckinTemplate = {
    HEURE_DEFAUT, isValid, url, render, whatsappText,
    title:   lang => (TEXTS[lang] || TEXTS.fr).title,
    subject: lang => (TEXTS[lang] || TEXTS.fr).subject
  };
})();
