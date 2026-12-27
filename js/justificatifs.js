// ══════════════════════════════════════════════════
//  JUSTIFICATIFS DES OPÉRATIONS DU COMPTE (admin → Finances → Compte)
//  Factures, tickets et autres documents, envoyés dans le Google Drive de l'indivision :
//    « Justificatifs – Maison Jacques & Cécile » / {année de l'opération} / {date libellé montant}
//  Portée drive.file : le site ne voit que les fichiers et dossiers qu'il a créés.
//  L'opération ne garde que la référence : documents: [{ id, nom, type, lien, ajoute }].
//
//  Module sans import : Firebase (jeton Google, enregistrement) est fourni par pages/admin.html.
// ══════════════════════════════════════════════════
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

const API = "https://www.googleapis.com/drive/v3/files";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,webViewLink";
const FOLDER = "application/vnd.google-apps.folder";
const ROOT_NAME = "Justificatifs – Maison Jacques & Cécile";
const MAX_SIZE = 25 * 1024 * 1024;
const PHOTO_MAX = 2200;                    // plus grand côté d'une photo, en pixels
const TOKEN_LIFE = 55 * 60 * 1000;         // le jeton Google dure une heure

// ── Accès à Google Drive ──
let _token = null, _tokenEnd = 0;
export const setDriveToken = t => { _token = t; _tokenEnd = t ? Date.now() + TOKEN_LIFE : 0; };
export const driveReady = () => !!_token && Date.now() < _tokenEnd;

async function drive(url, options = {}) {
  if (!driveReady()) throw new Error("La connexion à Google Drive a expiré : reconnectez-vous.");
  const res = await fetch(url, { ...options, headers: { ...options.headers, Authorization: "Bearer " + _token } });
  if (res.ok) return res;
  const err = (await res.json().catch(() => null))?.error;
  const detail = JSON.stringify(err || "");
  console.error("Google Drive", res.status, err);
  let msg = `Google Drive a refusé la demande (erreur ${res.status}).`;
  if (res.status === 401) { setDriveToken(null); msg = "La connexion à Google Drive a expiré : reconnectez-vous."; }
  else if (/accessNotConfigured|SERVICE_DISABLED/.test(detail)) msg = "L'API Google Drive n'est pas activée dans le projet Google Cloud.";
  else if (/insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT/.test(detail)) {
    setDriveToken(null);
    msg = "L'accès à Google Drive n'a pas été autorisé : reconnectez-vous en cochant la case Google Drive.";
  }
  else if (/storageQuotaExceeded/.test(detail)) msg = "Votre espace Google Drive est plein.";
  throw Object.assign(new Error(msg), { status: res.status });
}

const jsonBody = (method, data) => ({ method, headers: { "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify(data) });

// Les dossiers sont retrouvés par une étiquette et non par leur nom : ils peuvent être renommés ou déplacés dans Drive
async function folder(tag, name, parent) {
  const q = `appProperties has { key='mjc' and value='${tag}' } and mimeType='${FOLDER}' and trashed=false`;
  const found = (await (await drive(`${API}?${new URLSearchParams({ q, fields: "files(id)", orderBy: "createdTime", pageSize: "1" })}`)).json()).files;
  if (found?.length) return found[0].id;
  const meta = { name, mimeType: FOLDER, appProperties: { mjc: tag }, ...(parent && { parents: [parent] }) };
  return (await (await drive(`${API}?fields=id`, jsonBody("POST", meta))).json()).id;
}

export async function uploadDocument(blob, nom, annee) {
  const root = await folder("justificatifs", ROOT_NAME);
  const parent = await folder("justificatifs-" + annee, annee, root);
  const type = blob.type || "application/octet-stream";
  const start = await drive(UPLOAD, jsonBody("POST", { name: nom, mimeType: type, parents: [parent] }));
  const f = await (await drive(start.headers.get("Location"), { method: "PUT", headers: { "Content-Type": type }, body: blob })).json();
  return { id: f.id, nom: f.name, type: f.mimeType, lien: f.webViewLink, ajoute: new Date().toISOString().slice(0, 10) };
}

// Met le fichier à la corbeille de Drive (récupérable 30 jours) ; déjà supprimé de Drive : rien à faire
export async function trashDocument(id) {
  try { await drive(`${API}/${encodeURIComponent(id)}`, jsonBody("PATCH", { trashed: true })); }
  catch (e) { if (e.status !== 404) throw e; }
}

// ── Préparation des fichiers ──
// Photo réduite et convertie en JPEG ; en cas d'échec (format non lu par le navigateur) on garde l'original
async function shrinkPhoto(file) {
  if (!file.type.startsWith("image/")) return file;
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, PHOTO_MAX / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    img.close();
    const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.8));
    return blob && blob.size < file.size ? blob : file;
  } catch (e) { console.warn("Photo gardée telle quelle :", e); return file; }
}

export function documentName(op, blob, originalName, rang) {
  const ext = blob.type === "image/jpeg" ? "jpg" : blob.type === "application/pdf" ? "pdf"
    : (/\.([a-z0-9]{1,5})$/i.exec(originalName || "")?.[1] || blob.type.split("/")[1] || "bin").toLowerCase();
  const libelle = (op.libelle || "Opération").replace(/[\\/:*?"<>|\s]+/g, " ").trim().slice(0, 60);
  const montant = Math.abs(op.montant || 0).toFixed(2).replace(".", ",");
  return `${op.date} ${libelle} ${montant} €${rang > 1 ? ` (${rang})` : ""}.${ext}`;
}

// ── Fenêtre des justificatifs d'une opération ──
//  getOperation(id) : opération à jour ; describe(op) : titre ; connect() : promesse d'un jeton Google ;
//  account : compte Google du Drive, avec lequel ouvrir les documents ;
//  addDocument(id, document), removeDocument(id, document) : enregistrement dans l'opération
export function initJustificatifs({ getOperation, describe, connect, account, addDocument, removeDocument }) {
  const dlg = document.createElement("dialog");
  dlg.className = "docs-dialog";
  dlg.setAttribute("aria-labelledby", "docsTitle");
  dlg.innerHTML = `
    <h4 id="docsTitle">Justificatifs</h4>
    <p class="docs-op"></p>
    <ul class="docs-list"></ul>
    <div class="docs-actions">
      <button type="button" class="btn btn--or" data-docs="connect">Connecter Google Drive</button>
      <button type="button" class="btn btn--or docs-camera" data-docs="photo">📷 Prendre une photo</button>
      <button type="button" class="btn btn--or" data-docs="file">📁 Choisir une photo ou un fichier</button>
      <button type="button" class="btn btn--outline" data-docs="close">Fermer</button>
    </div>
    <input type="file" accept="image/*" capture="environment" data-input="photo" hidden>
    <input type="file" accept="image/*,application/pdf" multiple data-input="file" hidden>
    <p class="docs-status" role="status"></p>`;
  document.body.appendChild(dlg);
  const $ = s => dlg.querySelector(s);
  let opId = null, busy = false;

  const status = (msg = "", error = false) => {
    $(".docs-status").textContent = msg;
    $(".docs-status").classList.toggle("docs-status--error", error);
  };

  function render() {
    if (!dlg.open) return;
    const op = getOperation(opId);
    if (!op) { if (!busy) dlg.close(); return; }
    $(".docs-op").textContent = describe(op);
    const docs = op.documents || [];
    $(".docs-list").replaceChildren(...(docs.length ? docs.map(d => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      const url = new URL(d.lien);
      url.searchParams.set("authuser", account);
      a.href = url.href; a.target = "_blank"; a.rel = "noopener";
      a.textContent = `${d.type?.startsWith("image/") ? "🖼" : "📄"} ${d.nom}`;
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn-action btn-delete"; b.textContent = "🗑";
      b.title = "Supprimer ce justificatif"; b.dataset.docDel = d.id; b.disabled = busy;
      li.append(a, b);
      return li;
    }) : [Object.assign(document.createElement("li"), { className: "docs-empty", textContent: "Aucun justificatif pour cette opération." })]));
    const ready = driveReady();
    $('[data-docs="connect"]').hidden = ready;
    $('[data-docs="photo"]').hidden = $('[data-docs="file"]').hidden = !ready;
    dlg.querySelectorAll("[data-docs]").forEach(b => { b.disabled = busy; });
  }

  // Une seule action à la fois ; la fenêtre reste ouverte jusqu'à la fin
  async function run(action) {
    if (busy) return;
    busy = true; render();
    try { await action(); }
    catch (e) { console.error(e); status(e.message || "Erreur.", true); }
    finally { busy = false; render(); }
  }

  async function send(files) {
    const id = opId;
    for (const [i, file] of files.entries()) {
      status(`Envoi${files.length > 1 ? ` ${i + 1}/${files.length}` : ""} vers Google Drive…`);
      const blob = await shrinkPhoto(file);
      if (blob.size > MAX_SIZE) throw new Error(`« ${file.name} » est trop lourd (25 Mo au plus).`);
      const op = getOperation(id);
      if (!op) throw new Error("Cette opération n'existe plus.");
      const d = await uploadDocument(blob, documentName(op, blob, file.name, (op.documents || []).length + 1), op.date.slice(0, 4));
      try { await addDocument(id, d); }
      catch (e) { await trashDocument(d.id).catch(console.error); throw new Error("Le justificatif n'a pas pu être enregistré."); }
    }
    status(files.length > 1 ? `${files.length} justificatifs ajoutés.` : "Justificatif ajouté.");
  }

  dlg.addEventListener("cancel", e => { if (busy) e.preventDefault(); });
  dlg.addEventListener("change", e => {
    if (!e.target.dataset.input) return;
    const files = [...e.target.files];
    e.target.value = "";
    if (files.length) run(() => send(files));
  });
  dlg.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const action = b.dataset.docs;
    if (action === "close") dlg.close();
    else if (action === "connect") run(async () => {
      status("Autorisation dans la fenêtre Google…");
      setDriveToken(await connect());
      status();
    });
    else if (action) {
      // Jeton expiré pendant que la fenêtre était ouverte : on repropose la connexion
      if (!driveReady()) { status("La connexion à Google Drive a expiré : reconnectez-vous.", true); render(); return; }
      $(`[data-input="${action}"]`).click();
    }
    else if (b.dataset.docDel) {
      const d = getOperation(opId)?.documents?.find(x => x.id === b.dataset.docDel);
      if (!d) return;
      if (!driveReady()) { status("Connectez Google Drive pour supprimer un justificatif.", true); render(); return; }
      if (!confirm("Supprimer ce justificatif ? Le fichier ira dans la corbeille de Google Drive.")) return;
      run(async () => {
        status("Suppression…");
        await trashDocument(d.id);
        await removeDocument(opId, d);
        status("Justificatif supprimé.");
      });
    }
  });

  return {
    open(id) { opId = id; status(); dlg.showModal(); render(); },
    refresh: render,
  };
}
