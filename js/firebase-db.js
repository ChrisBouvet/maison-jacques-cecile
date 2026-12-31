// ══════════════════════════════════════════════════
//  FIREBASE — configuration Maison Bouvet
// ══════════════════════════════════════════════════
import { initializeApp }    from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore,
         collection, addDoc, getDocs,
         doc, getDoc, updateDoc, deleteDoc, setDoc,
         query, orderBy, where,
         onSnapshot, serverTimestamp, writeBatch, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const FIREBASE_CONFIG = {
  apiKey:            "AIzaSyA9CAebB6SzWUY5jJkpMWRxY3X0GlGtQeU",
  authDomain:        "maison-bouvet.firebaseapp.com",
  projectId:         "maison-bouvet",
  storageBucket:     "maison-bouvet.firebasestorage.app",
  messagingSenderId: "176249623190",
  appId:             "1:176249623190:web:b9ac4a813857c449ea68b7"
};

const app = initializeApp(FIREBASE_CONFIG);
const db  = getFirestore(app);
const COL = "reservations";

// ── ÉCOUTE TEMPS RÉEL ──
export function subscribeReservations(callback) {
  const q = query(collection(db, COL), orderBy("start"));
  return onSnapshot(q, snap => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, err => console.error("Firestore snapshot error:", err));
}

// ── LECTURE UNIQUE (pages publiques) ──
// Note: on trie côté client pour éviter l'index composite apt+start
export async function getReservations(apt = null) {
  try {
    const q = apt
      ? query(collection(db, COL), where("apt", "==", apt))
      : query(collection(db, COL), orderBy("start"));
    const snap = await getDocs(q);
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    // Tri côté client par date de début
    return docs.sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  } catch (e) {
    console.error("Firestore read error:", e);
    return [];
  }
}

// ── AJOUT ──
export async function addReservation(data) {
  const ref = await addDoc(collection(db, COL), {
    ...data,
    createdAt: new Date().toISOString(),
    statut: data.statut || "en_attente"
  });
  return ref.id;
}

// ── MISE À JOUR ──
export async function updateReservation(id, data) {
  await updateDoc(doc(db, COL, id), {
    ...data,
    updatedAt: new Date().toISOString()
  });
}

// ── SUPPRESSION ──
export async function deleteReservation(id) {
  await deleteDoc(doc(db, COL, id));
}

// ══════════════════════════════════════════════════
//  PÉRIODES FERMÉES (non ouvertes à la réservation)
// ══════════════════════════════════════════════════
const COL_FERME = "periodes_fermees";

export function subscribePeriodesFermees(callback) {
  const q = query(collection(db, COL_FERME), orderBy("start"));
  return onSnapshot(q, snap => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, err => console.error("periodes_fermees snapshot error:", err));
}

export async function getPeriodesFermees(apt = null) {
  try {
    const q = apt
      ? query(collection(db, COL_FERME), where("apt", "==", apt))
      : query(collection(db, COL_FERME), orderBy("start"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  } catch (e) {
    console.error("periodes_fermees read error:", e);
    return [];
  }
}

export async function addPeriodeFermee(data) {
  const ref = await addDoc(collection(db, COL_FERME), {
    ...data,
    createdAt: new Date().toISOString()
  });
  return ref.id;
}

export async function deletePeriodeFermee(id) {
  await deleteDoc(doc(db, COL_FERME, id));
}

// ══════════════════════════════════════════════════
//  AUTH CONFIG — mot de passe famille (hash SHA-256)
//  Stocké dans Firestore : config/auth { familleHash }
// ══════════════════════════════════════════════════

// Hash SHA-256 d'un mot de passe (natif navigateur)
export async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0')).join('');
}

// Récupère le hash stocké dans Firestore
export async function getFamilleHash() {
  try {
    const snap = await getDoc(doc(db, "config", "auth"));
    return snap.exists() ? snap.data().familleHash : null;
  } catch (e) {
    console.error("getFamilleHash error:", e);
    return null;
  }
}

// Enregistre un nouveau hash dans Firestore (appelé depuis admin)
export async function setFamilleHash(hash) {
  await setDoc(doc(db, "config", "auth"), { familleHash: hash }, { merge: true });
}

// ══════════════════════════════════════════════════
//  CONFIGURATION PRIVÉE DU PROPRIÉTAIRE (contrats)
//  Stockée dans Firestore : prive/proprietaire { iban, bic, signatureImg, updatedAt }
//  Lisible et modifiable uniquement par l'admin connecté (cf. firestore.rules).
// ══════════════════════════════════════════════════

export async function getProprietaire() {
  const snap = await getDoc(doc(db, "prive", "proprietaire"));
  return snap.exists() ? snap.data() : {};
}

export async function setProprietaire(data) {
  await setDoc(doc(db, "prive", "proprietaire"),
               { ...data, updatedAt: new Date().toISOString() }, { merge: true });
}

// Réglages de la fiche de check-in : prive/checkin { codeBoite, updatedAt } (admin uniquement)
export async function getCheckinConfig() {
  const snap = await getDoc(doc(db, "prive", "checkin"));
  return snap.exists() ? snap.data() : {};
}

export async function setCheckinConfig(data) {
  await setDoc(doc(db, "prive", "checkin"),
               { ...data, updatedAt: new Date().toISOString() }, { merge: true });
}

// Solde de départ du compte bancaire : prive/compte { soldeDate, solde, updatedAt } (admin uniquement)
export async function getCompteConfig() {
  const snap = await getDoc(doc(db, "prive", "compte"));
  return snap.exists() ? snap.data() : {};
}

export async function setCompteConfig(data) {
  await setDoc(doc(db, "prive", "compte"),
               { ...data, updatedAt: new Date().toISOString() }, { merge: true });
}

// ══════════════════════════════════════════════════
//  CONTRATS DE LOCATION
//  Document contrats/{jeton} : le jeton aléatoire est l'identifiant envoyé au locataire.
//  Création, listage et annulation réservés à l'admin (cf. firestore.rules).
// ══════════════════════════════════════════════════
const COL_CONTRATS = "contrats";

// Jeton imprévisible (122 bits d'aléa), utilisé dans le lien pages/contrat.html?t=…
export function newContratToken() {
  return crypto.randomUUID();
}

export async function createContrat(token, data) {
  await setDoc(doc(db, COL_CONTRATS, token), {
    ...data,
    statut: "envoye",
    createdAt: new Date().toISOString()
  });
}

export async function updateContrat(token, data) {
  await updateDoc(doc(db, COL_CONTRATS, token), data);
}

// Les horodatages serveur (openedAt, tenantSignedAt) arrivent en Timestamp Firestore :
// on les convertit en chaînes ISO, comme les autres dates du contrat.
function contratFromDoc(d) {
  const data = { id: d.id, ...d.data() };
  for (const k of ["openedAt", "tenantSignedAt"]) {
    if (data[k] && typeof data[k].toDate === "function") data[k] = data[k].toDate().toISOString();
  }
  return data;
}

// Écoute temps réel de tous les contrats (admin uniquement)
export function subscribeContrats(callback) {
  return onSnapshot(collection(db, COL_CONTRATS), snap => {
    callback(snap.docs.map(contratFromDoc));
  }, err => console.error("Firestore contrats error:", err));
}

// ── Côté locataire (pages/contrat.html) : seules ces deux modifications sont permises ──

// Lecture d'un contrat par son jeton ; null s'il n'existe pas
export async function getContrat(token) {
  const snap = await getDoc(doc(db, COL_CONTRATS, token));
  return snap.exists() ? contratFromDoc(snap) : null;
}

// Premier affichage par le locataire : envoye → ouvert
export async function markContratOpened(token) {
  await updateDoc(doc(db, COL_CONTRATS, token), { statut: "ouvert", openedAt: serverTimestamp() });
}

// Signature : envoye/ouvert → signe, horodatée par le serveur
export async function signContrat(token, { adresse1, adresse2, tenantName, codeEmail, hash, userAgent }) {
  await updateDoc(doc(db, COL_CONTRATS, token), {
    statut: "signe", signatureMethod: "code_email",
    adresse1, adresse2, tenantName, codeEmail, hash, userAgent,
    tenantSignedAt: serverTimestamp()
  });
}

// ══════════════════════════════════════════════════
//  COMPTE BANCAIRE
//  Document operations/{id} : une opération importée d'un relevé CSV de la banque.
//  L'identifiant est calculé à partir de l'opération (cf. pages/admin.html), pour
//  qu'un relevé importé deux fois ne crée pas de doublons. Admin uniquement.
// ══════════════════════════════════════════════════
const COL_OPERATIONS = "operations";

export function subscribeOperations(callback) {
  return onSnapshot(collection(db, COL_OPERATIONS), snap => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, err => console.error("Firestore operations error:", err));
}

// ops : [{ id, ...champs }] ; écrites par lots (500 écritures au plus par lot)
export async function importOperations(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    ops.slice(i, i + 400).forEach(({ id, ...data }) => batch.set(doc(db, COL_OPERATIONS, id), data));
    await batch.commit();
  }
}

export async function updateOperation(id, data) {
  await updateDoc(doc(db, COL_OPERATIONS, id), data);
}

export async function deleteOperation(id) {
  await deleteDoc(doc(db, COL_OPERATIONS, id));
}

// Justificatifs d'une opération : les fichiers sont dans Google Drive (cf. js/justificatifs.js)
export async function addOperationDocument(id, document) {
  await updateDoc(doc(db, COL_OPERATIONS, id), { documents: arrayUnion(document) });
}

export async function removeOperationDocument(id, document) {
  await updateDoc(doc(db, COL_OPERATIONS, id), { documents: arrayRemove(document) });
}
