// ══════════════════════════════════════════════════
//  PAGE CONTRAT (locataire) — pages/contrat.html?t={jeton}
//  Affiche le contrat figé par l'admin, le fait passer de « envoye » à « ouvert »,
//  puis recueille l'adresse et le nom du locataire, et fait valider la signature par un
//  code à usage unique envoyé à l'email du contrat. Le code est généré et vérifié dans la
//  page (pas de serveur) : c'est une preuve simple, pas un contrôle de sécurité.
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
    codeIntro:  "Pour signer, nous allons vous envoyer un code à 6 chiffres par email, à l'adresse indiquée dans le contrat.",
    sendCode:   "✉ Recevoir mon code par email",
    sending:    "Envoi du code…",
    codeSent:   e => `Un code vous a été envoyé à ${e} (pensez à regarder dans les courriers indésirables). Il est valable 30 minutes.`,
    codeLabel:  "Code reçu par email",
    resend:     "Renvoyer un code",
    resendWait: n => `Renvoyer un code (dans ${n} s)`,
    submit:     "✍ Signer le contrat",
    signing:    "Signature en cours…",
    errAdr:     "Merci d'indiquer votre adresse.",
    errAccept:  "Merci de cocher la case d'acceptation du contrat.",
    errName:    "Merci d'indiquer vos nom et prénom.",
    errCode:    "Ce code n'est pas le bon. Vérifiez le dernier email reçu, ou demandez un nouveau code.",
    errNoEmail: "Aucune adresse email n'est indiquée dans ce contrat : merci de nous contacter pour qu'il vous soit renvoyé.",
    errExpired: "Ce code a expiré. Merci de demander un nouveau code.",
    errSend:    "Le code n'a pas pu être envoyé. Vérifiez votre connexion et réessayez, ou contactez-nous.",
    codeMailSubject: "Votre code de signature – Maison Jacques & Cécile",
    codeMailIntro:   "Voici votre code pour signer votre contrat de location :",
    codeMailNote:    "Il est valable 30 minutes. Si vous n'avez pas demandé ce code, ignorez simplement cet email.",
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
    codeIntro:  "To sign, we will send you a 6-digit code by email, to the address shown in the contract.",
    sendCode:   "✉ Get my code by email",
    sending:    "Sending the code…",
    codeSent:   e => `A code has been sent to ${e} (please also check your spam folder). It is valid for 30 minutes.`,
    codeLabel:  "Code received by email",
    resend:     "Send a new code",
    resendWait: n => `Send a new code (in ${n} s)`,
    submit:     "✍ Sign the contract",
    signing:    "Signing…",
    errAdr:     "Please enter your address.",
    errAccept:  "Please tick the box to accept the contract.",
    errName:    "Please enter your full name.",
    errCode:    "This code is not correct. Please check the latest email received, or ask for a new code.",
    errNoEmail: "No email address is given in this contract: please contact us so that it can be sent to you again.",
    errExpired: "This code has expired. Please ask for a new code.",
    errSend:    "The code could not be sent. Please check your connection and try again, or contact us.",
    codeMailSubject: "Your signature code – Maison Jacques & Cécile",
    codeMailIntro:   "Here is your code to sign your rental contract:",
    codeMailNote:    "It is valid for 30 minutes. If you did not request this code, simply ignore this email.",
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
    codeIntro:  "Per firmare, le invieremo un codice di 6 cifre per email, all'indirizzo indicato nel contratto.",
    sendCode:   "✉ Ricevere il codice per email",
    sending:    "Invio del codice…",
    codeSent:   e => `Un codice è stato inviato a ${e} (controlli anche la posta indesiderata). È valido 30 minuti.`,
    codeLabel:  "Codice ricevuto per email",
    resend:     "Inviare un nuovo codice",
    resendWait: n => `Inviare un nuovo codice (tra ${n} s)`,
    submit:     "✍ Firmare il contratto",
    signing:    "Firma in corso…",
    errAdr:     "La preghiamo di indicare il suo indirizzo.",
    errAccept:  "La preghiamo di spuntare la casella di accettazione del contratto.",
    errName:    "La preghiamo di indicare nome e cognome.",
    errCode:    "Questo codice non è corretto. Verifichi l'ultima email ricevuta, oppure chieda un nuovo codice.",
    errNoEmail: "Nessun indirizzo email è indicato in questo contratto: ci contatti per ricevere un nuovo contratto.",
    errExpired: "Questo codice è scaduto. La preghiamo di chiederne uno nuovo.",
    errSend:    "Non è stato possibile inviare il codice. Verifichi la connessione e riprovi, oppure ci contatti.",
    codeMailSubject: "Il suo codice di firma – Maison Jacques & Cécile",
    codeMailIntro:   "Ecco il suo codice per firmare il contratto di locazione:",
    codeMailNote:    "È valido 30 minuti. Se non ha richiesto questo codice, ignori semplicemente questa email.",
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
  const html = ContratTemplate.render({ ...c, tenantSignedAt: null, tenantSignatureImg: null, codeEmail: null, hash: null });
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent.replace(/\s+/g, " ").trim();
}
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// ── Code à usage unique envoyé par email ──
// Gardé dans sessionStorage avec la saisie du formulaire : sur mobile, aller lire l'email
// peut faire recharger la page, et le locataire ne doit pas avoir à tout recommencer.
const CODE_VALIDITY_MS = 30 * 60 * 1000;
const RESEND_DELAY_S   = 30;
const storeKey = token => "contrat-code-" + token;
function loadState(token) {
  try { return JSON.parse(sessionStorage.getItem(storeKey(token))) || {}; } catch { return {}; }
}
function saveState(token, state) {
  try { sessionStorage.setItem(storeKey(token), JSON.stringify(state)); } catch {}
}
function newCode() {
  return String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
}

function sendCodeEmail(c, code) {
  const contenu = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222;">
<p>${esc(t().greeting)}${c.nom ? " " + esc(c.nom) : ""},</p>
<p>${esc(t().codeMailIntro)}</p>
<p style="margin:24px 0;font-size:28px;font-weight:bold;letter-spacing:6px;">${esc(code)}</p>
<p style="font-size:13px;color:#666;">${esc(t().codeMailNote)}</p>
<p>${esc(t().signoff)}<br>Christophe<br><a href="${SITE_URL}">maison-jacques-cecile.fr</a></p>
</div>`;
  return sendEmail(EMAILJS_GENERIC_TEMPLATE_ID, { to_email: c.email, sujet: t().codeMailSubject, contenu });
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
  const state = loadState(token);
  $("ctpAdr1").value = state.adresse1 ?? $("ctpAdr1").value;
  $("ctpAdr2").value = state.adresse2 ?? $("ctpAdr2").value;
  $("ctpAccept").checked = !!state.accept;
  $("ctpName").value = state.tenantName || $("ctpName").value || c.nom || "";
  form.style.display = "block";
  if (!c.email) {   // pas d'email dans le contrat : impossible d'envoyer le code
    $("ctpSendCode").disabled = true;
    $("ctpError").textContent = t().errNoEmail;
    $("ctpError").style.display = "block";
  }

  const fields = () => ({
    adresse1:   $("ctpAdr1").value.trim().slice(0, 200),
    adresse2:   $("ctpAdr2").value.trim().slice(0, 200),
    tenantName: $("ctpName").value.trim().slice(0, 200),
    accept:     $("ctpAccept").checked
  });
  const remember = () => saveState(token, { ...loadState(token), ...fields() });

  // L'adresse apparaît dans le contrat au fur et à mesure de la saisie
  const live = () => renderDoc({ ...c, adresse1: $("ctpAdr1").value.trim(), adresse2: $("ctpAdr2").value.trim() });
  ["ctpAdr1", "ctpAdr2", "ctpName", "ctpAccept"].forEach(id => $(id).addEventListener("input", remember));
  $("ctpAdr1").addEventListener("input", live);
  $("ctpAdr2").addEventListener("input", live);
  live();

  const err = $("ctpError");
  const fail = msg => { err.textContent = msg; err.style.display = "block"; };
  const check = f => {
    if (!f.adresse1)   return t().errAdr;
    if (!f.accept)     return t().errAccept;
    if (!f.tenantName) return t().errName;
    return "";
  };

  // Bouton « Renvoyer un code » désactivé pendant RESEND_DELAY_S secondes après un envoi
  let timer = null;
  function updateResend() {
    const left = Math.ceil(((loadState(token).sentAt || 0) + RESEND_DELAY_S * 1000 - Date.now()) / 1000);
    const btn = $("ctpResend");
    btn.disabled = left > 0;
    btn.textContent = left > 0 ? t().resendWait(left) : t().resend;
    if (left <= 0) { clearInterval(timer); timer = null; }
  }
  function showCodeStep() {
    $("ctpSendCode").parentElement.style.display = "none";
    $("ctpCodeStep").style.display = "block";
    $("ctpCodeSent").textContent = t().codeSent(c.email);
    updateResend();
    if (!timer) timer = setInterval(updateResend, 1000);
  }

  async function requestCode(btn) {
    err.style.display = "none";
    const msg = check(fields());
    if (msg) return fail(msg);
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = t().sending;
    const code = newCode();
    try {
      await sendCodeEmail(c, code);
      saveState(token, { ...fields(), code, sentAt: Date.now() });
      $("ctpCode").value = "";
      showCodeStep();
      $("ctpCode").focus();
    } catch (e) {
      console.error("EmailJS error :", e);
      fail(t().errSend);
      btn.disabled = false; btn.textContent = label;
    }
  }
  $("ctpSendCode").addEventListener("click", e => requestCode(e.currentTarget));
  $("ctpResend").addEventListener("click", e => requestCode(e.currentTarget));

  // Code déjà envoyé avant un rechargement de la page
  if (state.code && Date.now() - state.sentAt < CODE_VALIDITY_MS) showCodeStep();

  form.addEventListener("submit", async e => {
    e.preventDefault();
    err.style.display = "none";
    const f = fields();
    const msg = check(f);
    if (msg) return fail(msg);
    const st = loadState(token);
    // Touche Entrée avant l'envoi du code : on envoie le code
    if (!st.code || $("ctpCodeStep").style.display === "none") return requestCode($("ctpSendCode"));
    if (Date.now() - st.sentAt > CODE_VALIDITY_MS) return fail(t().errExpired);
    if ($("ctpCode").value.replace(/\D/g, "") !== st.code) return fail(t().errCode);
    if (!confirm(t().confirmSign)) return;

    const btn = $("ctpSubmit");
    btn.disabled = true; btn.textContent = t().signing;
    try {
      const { adresse1, adresse2, tenantName } = f;
      const hash = await sha256Hex(contratText({ ...c, adresse1, adresse2 }));
      await signContrat(token, {
        adresse1, adresse2, tenantName, codeEmail: c.email, hash,
        userAgent: navigator.userAgent.slice(0, 500)
      });
      try { sessionStorage.removeItem(storeKey(token)); } catch {}
      clearInterval(timer);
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
