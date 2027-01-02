/* ============================================================
   checkout-template.js — Fiche de sortie envoyée au locataire (fr/en/it, rdc/2eme)
   Script classique (non module) : expose window.CheckoutTemplate.
   Utilisé par pages/admin.html (aperçu, email, WhatsApp) et pages/checkout.html.

   Données : { apt, lang, end (YYYY-MM-DD), nom }
   Aucun code ici (dépôt public) : la fiche renvoie au code reçu avec la fiche de check-in.
   ============================================================ */
(function () {
  const SITE_URL = "https://maison-jacques-cecile.fr";
  const TEL      = "+33 6 87 53 49 36";
  const EMAIL    = "montgenevre.indivision.bouvet@gmail.com";
  const WHATSAPP = "https://wa.me/33687534936";
  const MENAGE   = { nom: "OVG Services", url: "https://conciergeriemontgenevre.fr/" };

  const LOCALES = { fr: "fr-FR", en: "en-GB", it: "it-IT" };

  // {date} et {menage} (lien vers le service de ménage) sont remplacés au rendu
  const TEXTS = {
    fr: {
      title:   "Fiche de sortie",
      subject: "Votre départ de Montgenèvre – Maison Jacques & Cécile",
      hello:   "Bonjour",
      intro:   "Votre séjour à la Maison Jacques & Cécile se termine bientôt. Voici ce qu’il faut faire avant de partir.",
      leave:   "Merci de libérer l’appartement le <strong>{date}</strong>, avant <strong>10h</strong>.",
      apts:    { rdc: "Appartement du rez-de-chaussée", "2eme": "Appartement du 2e étage" },
      cleanTitle: "Ménage",
      cleanText:  "Si vous n’avez pas demandé le ménage en début de semaine auprès d’{menage}, merci de laisser l’appartement propre :",
      clean: ["Réfrigérateur : ne rien laisser à l’intérieur et le nettoyer.",
              "Sols : passer l’aspirateur et laver le sol.",
              "Lits : laisser les couettes et les oreillers sur chaque matelas, avec son alèse.",
              "Éviers, douche et baignoire : les laisser propres.",
              "Volets : les fermer."],
      cleanRdc: "Skis : vider l’eau du receveur des skis.",
      keyTitle: "Clés",
      keys: {
        rdc:    ["Laissez les 2 clés au clou à côté de la porte de la cuisine.",
                 "Claquez simplement la porte de l’appartement en partant."],
        "2eme": ["Laissez une clé au clou à l’entrée de l’escalier.",
                 "Fermez la porte de l’appartement avec la deuxième clé, puis laissez cette clé dans la boîte à clefs sur le palier du 1er étage."]
      },
      street: ["Fermez la porte d’entrée de la maison avec la clé qui se trouve dans la boîte à clefs, dans l’encadrement de cette porte, sur la rue.",
               "<strong>Remettez ensuite cette clé dans la boîte et refermez la boîte.</strong>"],
      cellarTitle: "Sous-sol",
      cellar:  "Laissez la porte du sous-sol fermée.",
      contact: "Une question ou un problème à signaler ? Contactez-nous :",
      signoff: "Merci de votre séjour et bon retour,",
      waLink:  "La liste de ce qu’il faut faire avant de partir (ménage, clés, sous-sol) :"
    },
    en: {
      title:   "Check-out sheet",
      subject: "Your departure from Montgenèvre – Maison Jacques & Cécile",
      hello:   "Hello",
      intro:   "Your stay at Maison Jacques & Cécile is coming to an end. Here is what to do before you leave.",
      leave:   "Please vacate the apartment on <strong>{date}</strong>, before <strong>10 am</strong>.",
      apts:    { rdc: "Ground-floor apartment", "2eme": "2nd-floor apartment" },
      cleanTitle: "Cleaning",
      cleanText:  "If you did not book cleaning with {menage} at the beginning of the week, please leave the apartment clean:",
      clean: ["Fridge: leave nothing inside and clean it.",
              "Floors: vacuum and mop.",
              "Beds: leave the duvets and pillows on each mattress, with its mattress protector.",
              "Sinks, shower and bathtub: leave them clean.",
              "Shutters: close them."],
      cleanRdc: "Skis: empty the water from the ski drip tray.",
      keyTitle: "Keys",
      keys: {
        rdc:    ["Leave the 2 keys on the nail next to the kitchen door.",
                 "Simply pull the apartment door shut behind you when you leave."],
        "2eme": ["Leave one key on the nail at the entrance to the staircase.",
                 "Lock the apartment door with the second key, then leave that key in the key box on the 1st-floor landing (one floor above street level)."]
      },
      street: ["Lock the front door of the house with the key from the key box in the frame of that door, on the street side.",
               "<strong>Then put this key back in the box and close the box.</strong>"],
      cellarTitle: "Basement",
      cellar:  "Leave the basement door closed.",
      contact: "Any questions, or a problem to report? Contact us:",
      signoff: "Thank you for staying with us and have a safe trip home,",
      waLink:  "The list of things to do before you leave (cleaning, keys, basement):"
    },
    it: {
      title:   "Scheda di check-out",
      subject: "La sua partenza da Montgenèvre – Maison Jacques & Cécile",
      hello:   "Buongiorno",
      intro:   "Il suo soggiorno alla Maison Jacques & Cécile sta per concludersi. Ecco che cosa fare prima di partire.",
      leave:   "La preghiamo di lasciare l’appartamento <strong>{date}</strong>, entro le <strong>10:00</strong>.",
      apts:    { rdc: "Appartamento al piano terra", "2eme": "Appartamento al 2° piano" },
      cleanTitle: "Pulizie",
      cleanText:  "Se non ha richiesto le pulizie a {menage} all’inizio della settimana, la preghiamo di lasciare l’appartamento pulito:",
      clean: ["Frigorifero: non lasciare nulla all’interno e pulirlo.",
              "Pavimenti: passare l’aspirapolvere e lavare.",
              "Letti: lasciare piumoni e cuscini su ogni materasso, con il suo coprimaterasso.",
              "Lavelli, doccia e vasca: lasciarli puliti.",
              "Persiane: chiuderle."],
      cleanRdc: "Sci: svuotare l’acqua dalla vaschetta raccogligocce degli sci.",
      keyTitle: "Chiavi",
      keys: {
        rdc:    ["Lasci le 2 chiavi appese al chiodo accanto alla porta della cucina.",
                 "Uscendo, è sufficiente tirare la porta dell’appartamento per chiuderla."],
        "2eme": ["Lasci una chiave appesa al chiodo all’ingresso delle scale.",
                 "Chiuda la porta dell’appartamento con la seconda chiave, poi lasci questa chiave nella cassetta portachiavi sul pianerottolo del 1° piano."]
      },
      street: ["Chiuda la porta d’ingresso della casa con la chiave che si trova nella cassetta portachiavi, nel vano di questa porta, sulla strada.",
               "<strong>Rimetta poi la chiave nella cassetta e richiuda la cassetta.</strong>"],
      cellarTitle: "Seminterrato",
      cellar:  "Lasci chiusa la porta del seminterrato.",
      contact: "Una domanda o un problema da segnalare? Ci contatti:",
      signoff: "Grazie del suo soggiorno e buon rientro,",
      waLink:  "L’elenco delle cose da fare prima di partire (pulizie, chiavi, seminterrato):"
    }
  };

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));

  const normalize = d => ({ ...d, lang: Object.hasOwn(TEXTS, d.lang ?? "") ? d.lang : "fr", nom: String(d.nom ?? "").trim() });

  const isValid = d => !!d && Object.hasOwn(TEXTS.fr.apts, d.apt ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(d.end || "")
                    && !isNaN(new Date(d.end + "T12:00:00"));

  const formatDate = (iso, lang) => new Date(iso + "T12:00:00").toLocaleDateString(LOCALES[lang],
    { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // Lien de la fiche : aucune donnée personnelle du locataire
  function url(data) {
    const d = normalize(data);
    return `${SITE_URL}/pages/checkout.html?${new URLSearchParams({ apt: d.apt, d: d.end, lang: d.lang })}`;
  }

  // Fiche en HTML, styles en ligne pour convenir aussi aux messageries
  function render(data) {
    const d = normalize(data), t = TEXTS[d.lang];
    const link = (href, label) => `<a href="${esc(href)}" style="color:#2C4A6E;text-decoration:underline;">${esc(label)}</a>`;
    const fill = s => s.replace("{date}", () => esc(formatDate(d.end, d.lang)))
                       .replace("{menage}", () => link(MENAGE.url, MENAGE.nom));
    const p    = s => `<p style="margin:0 0 8px;color:#2A1F15;">${fill(s)}</p>`;
    const list = items => `<ul style="margin:0 0 8px;padding-left:22px;list-style:disc;color:#2A1F15;">${
      items.map(s => `<li style="margin:0 0 6px;">${s}</li>`).join("")}</ul>`;
    let n = 0;
    const section = (title, body) =>
      `<div style="border-top:1px solid #E8D5B0;padding:16px 0 8px;">
<h3 style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:18px;font-weight:bold;color:#5C4A32;">${++n}. ${esc(title)}</h3>
${body}</div>`;

    return `<div lang="${d.lang}" style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#2A1F15;max-width:640px;margin:0 auto;">
<h2 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:bold;color:#5C4A32;">${esc(t.title)}</h2>
${p(`<strong>${t.apts[d.apt]}</strong>`)}
${p(`${esc(t.hello)}${d.nom ? " " + esc(d.nom) : ""},`)}
${p(esc(t.intro))}
<p style="margin:0 0 16px;color:#2A1F15;">${fill(t.leave)}</p>
${section(t.cleanTitle, p(t.cleanText) + list(d.apt === "rdc" ? [...t.clean, t.cleanRdc] : t.clean))}
${section(t.keyTitle, list([...t.keys[d.apt], ...t.street]))}
${section(t.cellarTitle, p(t.cellar))}
<div style="border-top:1px solid #E8D5B0;padding:16px 0 0;">${p(t.contact)}
<p style="margin:0 0 8px;">${link("tel:" + TEL.replace(/\s/g, ""), TEL)} · ${link(WHATSAPP, "WhatsApp")} · ${link("mailto:" + EMAIL, EMAIL)}</p></div>
<p style="margin:16px 0 0;color:#2A1F15;">${esc(t.signoff)}<br>Christophe<br>${link(SITE_URL, "maison-jacques-cecile.fr")}</p>
</div>`
      // style.css part d'une graisse 300 : sans valeur explicite, <strong> n'y paraît pas gras
      .replaceAll("<strong>", '<strong style="font-weight:bold;">');
  }

  // Message WhatsApp : date de départ + lien vers la fiche
  function whatsappText(data) {
    const d = normalize(data), t = TEXTS[d.lang];
    return [
      `${t.hello}${d.nom ? " " + d.nom : ""},`,
      t.leave.replace("{date}", () => formatDate(d.end, d.lang)).replace(/<\/?strong>/g, "*"),
      "",
      t.waLink,
      url(d),
      "",
      t.signoff,
      "Christophe"
    ].join("\n");
  }

  window.CheckoutTemplate = {
    isValid, url, render, whatsappText,
    title:   lang => normalizeText(lang).title,
    subject: lang => normalizeText(lang).subject
  };
  function normalizeText(lang) { return TEXTS[normalize({ lang }).lang]; }
})();
