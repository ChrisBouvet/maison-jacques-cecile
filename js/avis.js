// ══════════════════════════════════════════════════
//  AVIS DES HÔTES (extraits d'avis Google)
//  Contenu : img/{appartement}/avis.json. Section masquée s'il n'y a aucun avis.
// ══════════════════════════════════════════════════

const LANGS = ["fr", "en", "it"];

const T = {
  lien:    { fr: "Lire les avis complets sur Google", en: "Read the full reviews on Google", it: "Leggi le recensioni complete su Google" },
  sejour:  { fr: "Séjour en", en: "Stayed in", it: "Soggiorno a" },
  extrait: { fr: "extrait d'un avis Google", en: "excerpt from a Google review", it: "estratto di una recensione Google" },
  note:    { fr: "Note : {n} sur 5", en: "Rating: {n} out of 5", it: "Voto: {n} su 5" },
  traduit: {
    fr: { fr: "traduit du français", en: "translated from French", it: "tradotto dal francese" },
    en: { fr: "traduit de l'anglais", en: "translated from English", it: "tradotto dall'inglese" },
    it: { fr: "traduit de l'italien", en: "translated from Italian", it: "tradotto dall'italiano" }
  }
};

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

// "2026-12" → "décembre 2026" / "December 2026" / "dicembre 2026"
function mois(ym, lang) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(lang, { month: "long", year: "numeric" });
}

function carte(a, lang) {
  const bloc = el("figure", "avis-carte");

  const etoiles = el("div", "avis-etoiles", "★".repeat(a.note) + "☆".repeat(5 - a.note));
  etoiles.setAttribute("role", "img");
  etoiles.setAttribute("aria-label", T.note[lang].replace("{n}", a.note));

  const legende = el("figcaption", "avis-auteur");
  legende.append(el("strong", "", a.nom));
  const details = [`${T.sejour[lang]} ${mois(a.sejour, lang)}`, T.extrait[lang]];
  if (a[lang] && a.langue !== lang) details.push(T.traduit[a.langue][lang]);
  legende.append(el("span", "", details.join(" · ")));

  const [ouvre, ferme] = lang === "en" ? ["“", "”"] : lang === "it" ? ["«", "»"] : ["«\u00a0", "\u00a0»"];
  bloc.append(etoiles, el("blockquote", "avis-texte", ouvre + (a[lang] || a[a.langue]) + ferme), legende);
  return bloc;
}

export async function initAvis() {
  const section = document.getElementById("avisSection");
  if (!section) return;

  let data;
  try {
    const res = await fetch(`../img/${section.dataset.folder}/avis.json`);
    if (!res.ok) return;
    data = await res.json();
  } catch { return; }
  if (!data.avis?.length) return;

  // Une version par langue : setLang() (main.js) gère ensuite l'affichage
  const active = localStorage.getItem("lang") || "fr";
  const liste = section.querySelector(".avis-liste");
  LANGS.forEach(lang => {
    const groupe = el("div");
    groupe.dataset.lang = lang;
    groupe.style.display = lang === active ? "" : "none";
    data.avis.forEach(a => groupe.append(carte(a, lang)));
    if (data.lien) {
      const lien = el("a", "avis-lien", T.lien[lang]);
      lien.href = data.lien;
      lien.target = "_blank";
      lien.rel = "noopener";
      groupe.append(lien);
    }
    liste.append(groupe);
  });
  section.style.display = "";
}
