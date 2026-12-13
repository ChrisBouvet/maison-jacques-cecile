// ══════════════════════════════════════════════════
//  PAGE CONTRAT (locataire) — pages/contrat.html?t={jeton}
//  Affiche le contrat figé par l'admin, le fait passer de « envoye » à « ouvert »,
//  puis recueille l'adresse, le nom et la signature dessinée du locataire.
//  Les modifications permises au locataire sont limitées par firestore.rules.
//  Avec &apercu=1 (lien ouvert depuis l'admin), rien n'est modifié.
// ══════════════════════════════════════════════════
import { getContrat, markContratOpened, signContrat } from "./firebase-db.js";
import { sendEmail } from "./calendar-firebase.js";

const EMAILJS_GENERIC_TEMPLATE_ID = "template_fi0ik6n";   // modèle générique : {{sujet}} / {{{contenu}}}
const SITE_URL = "https://maison-jacques-cecile.fr";

// ── Textes de la page, dans la langue du contrat ──
const TXT = {
  fr: {
    loading:    "Chargement du contrat…",
    invalid:    "Ce lien n'est pas valide. Vérifiez qu'il a été copié en entier, ou contactez-nous en répondant à l'email reçu.",
    cancelled:  "Ce contrat a été annulé et n'est plus valable. Si vous avez reçu un nouveau lien, utilisez celui-ci.",
    error:      "Impossible de charger le contrat. Vérifiez votre connexion et rechargez la page.",
    intro:      "Merci de lire attentivement le contrat ci-dessous, puis de le compléter et de le signer en bas de la page.",
    apercu:     "Aperçu propriétaire : le formulaire de signature est masqué et le contrat n'est pas marqué comme ouvert.",
    signed:     d => `Contrat signé le ${d}. Merci ! Une copie vous a été envoyée par email ; vous pouvez aussi l'imprimer ou l'enregistrer en PDF.`,
    justSigned: "Merci, votre contrat est signé ! Une confirmation vous a été envoyée par email.",
    print:      "🖨 Imprimer / enregistrer en PDF",
    formTitle:  "Compléter et signer",
    adr1:       "Votre adresse (numéro et rue)",
    adr2:       "Code postal, ville, pays",
    accept:     "J'ai lu le contrat et j'en accepte les conditions.",
    name:       "Vos nom et prénom",
    sign:       "Votre signature (à la souris ou au doigt, dans le cadre)",
    clear:      "Effacer",
    submit:     "✍ Signer le contrat",
    signing:    "Signature en cours…",
    errAdr:     "Merci d'indiquer votre adresse.",
    errAccept:  "Merci de cocher la case d'acceptation du contrat.",
    errName:    "Merci d'indiquer vos nom et prénom.",
    errSig:     "Merci de signer dans le cadre.",
    errSave:    "La signature n'a pas pu être enregistrée. Rechargez la page et réessayez, ou contactez-nous.",
    confirmSign:"Confirmez-vous la signature du contrat ? Il ne pourra plus être modifié.",
    mailSubject:"Votre contrat de location signé – Maison Jacques & Cécile",
    mailIntro:  (s, e) => `Merci d'avoir signé votre contrat de location pour votre séjour du ${s} au ${e}. Vous pouvez le consulter, l'imprimer ou l'enregistrer en PDF à tout moment :`,
    mailButton: "Voir le contrat signé",
    greeting:   "Bonjour", signoff: "À très bientôt,"
  },
  en: {
    loading:    "Loading the contract…",
    invalid:    "This link is not valid. Please check it was copied in full, or contact us by replying to the email you received.",
    cancelled:  "This contract has been cancelled and is no longer valid. If you received a new link, please use that one.",
    error:      "The contract could not be loaded. Please check your connection and reload the page.",
    intro:      "Please read the contract below carefully, then complete and sign it at the bottom of the page.",
    apercu:     "Owner preview: the signature form is hidden and the contract is not marked as opened.",
    signed:     d => `Contract signed on ${d}. Thank you! A copy has been sent to you by email; you can also print it or save it as a PDF.`,
    justSigned: "Thank you, your contract is signed! A confirmation has been sent to you by email.",
    print:      "🖨 Print / save as PDF",
    formTitle:  "Complete and sign",
    adr1:       "Your address (number and street)",
    adr2:       "Postcode, town, country",
    accept:     "I have read the contract and accept its terms.",
    name:       "Your full name",
    sign:       "Your signature (with the mouse or your finger, inside the box)",
    clear:      "Clear",
    submit:     "✍ Sign the contract",
    signing:    "Signing…",
    errAdr:     "Please enter your address.",
    errAccept:  "Please tick the box to accept the contract.",
    errName:    "Please enter your full name.",
    errSig:     "Please sign inside the box.",
    errSave:    "The signature could not be saved. Please reload the page and try again, or contact us.",
    confirmSign:"Do you confirm signing the contract? It can no longer be changed afterwards.",
    mailSubject:"Your signed rental contract – Maison Jacques & Cécile",
    mailIntro:  (s, e) => `Thank you for signing your rental contract for your stay from ${s} to ${e}. You can view it, print it or save it as a PDF at any time:`,
    mailButton: "View the signed contract",
    greeting:   "Hello", signoff: "See you soon,"
  },
  it: {
    loading:    "Caricamento del contratto…",
    invalid:    "Questo link non è valido. Verifichi che sia stato copiato per intero, oppure ci contatti rispondendo all'email ricevuta.",
    cancelled:  "Questo contratto è stato annullato e non è più valido. Se ha ricevuto un nuovo link, utilizzi quello.",
    error:      "Impossibile caricare il contratto. Verifichi la connessione e ricarichi la pagina.",
    intro:      "La preghiamo di leggere attentamente il contratto qui sotto, poi di completarlo e firmarlo in fondo alla pagina.",
    apercu:     "Anteprima del proprietario: il modulo di firma è nascosto e il contratto non viene segnato come aperto.",
    signed:     d => `Contratto firmato il ${d}. Grazie! Una copia le è stata inviata per email; può anche stamparlo o salvarlo in PDF.`,
    justSigned: "Grazie, il suo contratto è firmato! Le è stata inviata una conferma per email.",
    print:      "🖨 Stampare / salvare in PDF",
    formTitle:  "Completare e firmare",
    adr1:       "Il suo indirizzo (numero e via)",
    adr2:       "CAP, città, paese",
    accept:     "Ho letto il contratto e ne accetto le condizioni.",
    name:       "Nome e cognome",
    sign:       "La sua firma (con il mouse o con il dito, nel riquadro)",
    clear:      "Cancellare",
    submit:     "✍ Firmare il contratto",
    signing:    "Firma in corso…",
    errAdr:     "La preghiamo di indicare il suo indirizzo.",
    errAccept:  "La preghiamo di spuntare la casella di accettazione del contratto.",
    errName:    "La preghiamo di indicare nome e cognome.",
    errSig:     "La preghiamo di firmare nel riquadro.",
    errSave:    "Non è stato possibile registrare la firma. Ricarichi la pagina e riprovi, oppure ci contatti.",
    confirmSign:"Conferma la firma del contratto? Non potrà più essere modificato.",
    mailSubject:"Il suo contratto di locazione firmato – Maison Jacques & Cécile",
    mailIntro:  (s, e) => `Grazie per aver firmato il contratto di locazione per il suo soggiorno dal ${s} al ${e}. Può consultarlo, stamparlo o salvarlo in PDF in qualsiasi momento:`,
    mailButton: "Vedere il contratto firmato",
    greeting:   "Buongiorno", signoff: "A presto,"
  }
};

const $ = id => document.getElementById(id);
let lang = "fr";
const t = () => TXT[lang];

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
const fmt = d => d ? d.split("-").reverse().join("/") : "";

function showMessage(text, kind = "") {
  const el = $("ctpMessage");
  el.textContent = text;
  el.className = "ctp-message no-print" + (kind ? " ctp-message--" + kind : "");
  el.style.display = "block";
}

// ── Empreinte SHA-256 du contrat signé ──
// Calculée sur le texte du contrat rendu avec l'adresse du locataire, sans les éléments
// ajoutés par la signature (mention horodatée, image, empreinte elle-même) : on peut donc
// la recalculer plus tard à partir du document Firestore pour vérifier qu'il n'a pas changé.
function contratText(c) {
  const html = ContratTemplate.render({ ...c, tenantSignedAt: null, tenantSignatureImg: null, hash: null });
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent.replace(/\s+/g, " ").trim();
}
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// ── Zone de signature (souris, doigt ou stylet) ──
function createSignaturePad(canvas) {
  const ctx = canvas.getContext("2d");
  let drawing = false, empty = true, last = null, sizedWidth = 0;

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width  = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    sizedWidth = r.width;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = ctx.fillStyle = "#1a1a2e";
    empty = true;
  }
  const pos = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  canvas.addEventListener("pointerdown", e => {
    if (canvas.getBoundingClientRect().width !== sizedWidth) resize();
    drawing = true; last = pos(e);
    canvas.setPointerCapture(e.pointerId);
    ctx.beginPath(); ctx.arc(last.x, last.y, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
    empty = false;
    e.preventDefault();
  });
  canvas.addEventListener("pointermove", e => {
    if (!drawing) return;
    const p = pos(e);
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p;
  });
  const stop = () => { drawing = false; };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);

  resize();
  return {
    isEmpty: () => empty,
    clear: resize,
    // PNG transparent recadré au plus près du tracé (format imposé par firestore.rules)
    toDataURL() {
      const { width: w, height: h } = canvas;
      const px = ctx.getImageData(0, 0, w, h).data;
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (px[(y * w + x) * 4 + 3]) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      if (x1 < 0) return null;
      const m = 8;
      x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m);
      x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
      const out = document.createElement("canvas");
      out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
      out.getContext("2d").drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
      return out.toDataURL("image/png");
    }
  };
}

// ── Affichage ──
function renderDoc(c) {
  $("ctpDoc").innerHTML = ContratTemplate.render(c);
  $("ctpDoc").style.display = "block";
}

function showSigned(c, justSigned = false) {
  const when = new Intl.DateTimeFormat(ContratTemplate.T[lang].locale,
    { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(c.tenantSignedAt));
  showMessage(justSigned ? t().justSigned : t().signed(when), "ok");
  $("ctpForm").style.display = "none";
  renderDoc(c);
  $("ctpPrint").style.display = "flex";
}

// Email de confirmation au locataire (les propriétaires sont en copie dans le modèle EmailJS)
function sendSignedEmail(c) {
  const url = `${SITE_URL}/pages/contrat.html?t=${encodeURIComponent(c.id)}`;
  const contenu = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222;">
<p>${esc(t().greeting)}${c.nom ? " " + esc(c.nom) : ""},</p>
<p>${esc(t().mailIntro(fmt(c.start), fmt(c.end)))}</p>
<p style="margin:24px 0;"><a href="${esc(url)}" style="background:#5C4A32;color:#fff;text-decoration:none;padding:12px 22px;border-radius:4px;display:inline-block;">${esc(t().mailButton)}</a></p>
<p style="font-size:13px;color:#666;"><a href="${esc(url)}">${esc(url)}</a></p>
<p>${esc(t().signoff)}<br>Christophe<br><a href="${SITE_URL}">maison-jacques-cecile.fr</a></p>
</div>`;
  return sendEmail(EMAILJS_GENERIC_TEMPLATE_ID, { to_email: c.email, sujet: t().mailSubject, contenu });
}

function setupForm(c, token) {
  const form = $("ctpForm");
  form.querySelectorAll("[data-t]").forEach(el => { el.textContent = t()[el.dataset.t]; });
  if (!$("ctpName").value) $("ctpName").value = c.nom || "";
  form.style.display = "block";
  const pad = createSignaturePad($("ctpPad"));
  $("ctpClear").addEventListener("click", () => pad.clear());

  // L'adresse apparaît dans le contrat au fur et à mesure de la saisie
  const live = () => renderDoc({ ...c, adresse1: $("ctpAdr1").value.trim(), adresse2: $("ctpAdr2").value.trim() });
  $("ctpAdr1").addEventListener("input", live);
  $("ctpAdr2").addEventListener("input", live);

  const err = $("ctpError");
  const fail = msg => { err.textContent = msg; err.style.display = "block"; };

  form.addEventListener("submit", async e => {
    e.preventDefault();
    err.style.display = "none";
    const adresse1   = $("ctpAdr1").value.trim().slice(0, 200);
    const adresse2   = $("ctpAdr2").value.trim().slice(0, 200);
    const tenantName = $("ctpName").value.trim().slice(0, 200);
    if (!adresse1)                 return fail(t().errAdr);
    if (!$("ctpAccept").checked)   return fail(t().errAccept);
    if (!tenantName)               return fail(t().errName);
    const img = pad.isEmpty() ? null : pad.toDataURL();
    if (!img)                      return fail(t().errSig);
    if (img.length > 300000)       return fail(t().errSig);
    if (!confirm(t().confirmSign)) return;

    const btn = $("ctpSubmit");
    btn.disabled = true; btn.textContent = t().signing;
    try {
      const hash = await sha256Hex(contratText({ ...c, adresse1, adresse2 }));
      await signContrat(token, {
        adresse1, adresse2, tenantName, tenantSignatureImg: img, hash,
        userAgent: navigator.userAgent.slice(0, 500)
      });
      const signed = await getContrat(token);
      showSigned(signed, true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      sendSignedEmail(signed).catch(e2 => console.warn("EmailJS error :", e2));
    } catch (e2) {
      console.error(e2);
      fail(t().errSave);
      btn.disabled = false; btn.textContent = t().submit;
    }
  });
}

// ── Démarrage ──
async function init() {
  const params = new URLSearchParams(location.search);
  const token = params.get("t") || "";
  const apercu = params.get("apercu") === "1";
  // Langue provisoire (avant lecture du contrat) : celle choisie sur le site, sinon français
  const stored = localStorage.getItem("lang");
  lang = TXT[stored] ? stored : "fr";
  showMessage(t().loading);

  if (!/^[0-9a-f-]{36}$/i.test(token)) { showMessage(t().invalid, "warn"); return; }

  let c;
  try { c = await getContrat(token); }
  catch (e) { console.error(e); showMessage(t().error, "warn"); return; }
  if (!c) { showMessage(t().invalid, "warn"); return; }

  lang = TXT[c.lang] ? c.lang : "fr";
  document.documentElement.lang = lang;
  $("ctpPrintBtn").textContent = t().print;
  $("ctpPrintBtn").addEventListener("click", () => window.print());

  if (c.statut === "annule") { showMessage(t().cancelled, "warn"); return; }
  if (c.statut === "signe")  { showSigned(c); return; }

  renderDoc(c);
  $("ctpPrint").style.display = "flex";
  if (apercu) { showMessage(t().apercu, "warn"); return; }

  showMessage(t().intro);
  if (c.statut === "envoye") markContratOpened(token).catch(e => console.warn("ouverture :", e));
  setupForm(c, token);
}

init();
