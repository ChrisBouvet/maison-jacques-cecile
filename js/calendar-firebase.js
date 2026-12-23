// ══════════════════════════════════════════════════
//  CALENDRIER connecté à Firebase
// ══════════════════════════════════════════════════
import { subscribeReservations, addReservation, subscribePeriodesFermees, getPeriodesFermees } from "./firebase-db.js";
import { loadVacances, zonesForDate } from "./vacances-scolaires.js";

const MONTHS = {
  fr: ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"],
  en: ["January","February","March","April","May","June","July","August","September","October","November","December"],
  it: ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"]
};

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = (h << 5) - h + str.charCodeAt(i); h |= 0; }
  return Math.abs(h);
}

function fmtShort(dateStr) {
  if (!dateStr) return "";
  const [, m, d] = dateStr.split("-");
  return `${d}/${m}`;
}

const STATUS_LABELS = {
  fr: { en_attente: "En attente", confirmee: "Non disponible", refusee: "Refusée", annulee: "Annulée", ferme: "Non encore ouvert à la location" },
  en: { en_attente: "Pending",    confirmee: "Not available",  refusee: "Refused", annulee: "Cancelled",  ferme: "Not yet open for booking" },
  it: { en_attente: "In attesa",  confirmee: "Non disponibile", refusee: "Rifiutata", annulee: "Annullata", ferme: "Non ancora aperto alle prenotazioni" }
};

function statusLabel(statut) {
  const lang = localStorage.getItem("lang") || "fr";
  return (STATUS_LABELS[lang] || STATUS_LABELS.fr)[statut] || statut || "";
}

const APT_SHORT_LABELS = {
  fr: { rdc: "rdc", famille: "1er", "2eme": "2eme" },
  en: { rdc: "ground", famille: "1st", "2eme": "2nd" },
  it: { rdc: "pt", famille: "1°", "2eme": "2°" }
};

const COMBINED_STATUS_LABELS = {
  fr: { booked: "non disponible", pending: "en attente", famille: "non disponible", free: "libre", ferme: "non encore ouvert", "ferme-pending": "non encore ouvert — en attente" },
  en: { booked: "not available",  pending: "pending",    famille: "not available",   free: "free",  ferme: "not yet open",    "ferme-pending": "not yet open — pending" },
  it: { booked: "non disponibile", pending: "in attesa", famille: "non disponibile", free: "libero", ferme: "non ancora aperto", "ferme-pending": "non ancora aperto — in attesa" }
};

// ══════════════════════════════════════════════════
//  STORE PARTAGÉ — réservations + périodes fermées
// ══════════════════════════════════════════════════
const _store = { data: [], loaded: false, listeners: new Set(), unsub: null };
const _storeFerme = { data: [], loaded: false, listeners: new Set(), unsub: null };

function _ensureStore() {
  if (!_store.unsub) {
    _store.unsub = subscribeReservations(resas => {
      _store.data = resas;
      _store.loaded = true;
      _store.listeners.forEach(fn => fn(resas));
    });
  }
  if (!_storeFerme.unsub) {
    _storeFerme.unsub = subscribePeriodesFermees(periodes => {
      _storeFerme.data = periodes;
      _storeFerme.loaded = true;
      _storeFerme.listeners.forEach(fn => fn(periodes));
      // Re-déclenche aussi les listeners de réservations pour re-rendre les calendriers
      _store.listeners.forEach(fn => fn(_store.data));
    });
  }
}

export function subscribeAll(callback) {
  _ensureStore();
  _store.listeners.add(callback);
  if (_store.loaded) callback(_store.data);
  return () => _store.listeners.delete(callback);
}

export function subscribePeriodesStore(callback) {
  _ensureStore();
  _storeFerme.listeners.add(callback);
  if (_storeFerme.loaded) callback(_storeFerme.data);
  return () => _storeFerme.listeners.delete(callback);
}

// Retourne la période fermée qui couvre dateStr pour un apt donné (ou null)
export function getPeriodeFermeeForDate(apt, dateStr) {
  return _storeFerme.data.find(p =>
    p.start <= dateStr && p.end >= dateStr &&
    (p.apt === apt || p.apt === "all")
  ) || null;
}

// Vérifie si un intervalle [start, end] chevauche une période fermée pour un apt
export function isRangeFermee(apt, start, end) {
  return _storeFerme.data.some(p =>
    (p.apt === apt || p.apt === "all") &&
    p.start <= end && p.end >= start
  );
}

// ══════════════════════════════════════════════════
//  CALENDRIER PAR APPARTEMENT
// ══════════════════════════════════════════════════
export class FirebaseCalendar {
  constructor(el, options = {}) {
    this.el        = el;
    this.apt       = options.apt || null;        // null = tous (vue famille)
    this.showNames = options.showNames || false; // afficher noms (page famille uniquement)
    this.current   = new Date();
    this.current.setDate(1);
    this.reservations = [];
    this.unsubscribe = subscribeAll(resas => {
      const active = resas.filter(r => r.statut !== "refusee" && r.statut !== "annulee");
      this.reservations = this.apt ? active.filter(r => r.apt === this.apt) : active;
      this._variantMap = null;
      this.render();
    });
  }

  destroy() { if (this.unsubscribe) this.unsubscribe(); }

  // Construit une map id→variante garantissant que deux réservations
  // consécutives qui se touchent ont toujours des variantes de luminosité différentes.
  // Variantes 1&3 = foncé, 2&4 = clair — on alterne entre les deux groupes.
  _buildVariantMap() {
    const sorted = [...this.reservations].sort((a, b) =>
      (a.start || "").localeCompare(b.start || "")
    );
    const map = {};
    for (let i = 0; i < sorted.length; i++) {
      const r    = sorted[i];
      const prev = sorted[i - 1];
      if (prev && map[prev.id] !== undefined && prev.end >= r.start) {
        // Alterne entre groupe foncé (1,3) et clair (2,4)
        const prevV = map[prev.id];
        const prevIsDark = (prevV === 1 || prevV === 3);
        // Choisit dans le groupe opposé
        map[r.id] = prevIsDark ? 2 : 1;
      } else {
        map[r.id] = (hashStr(String(r.id || r.start + r.end)) % 2 === 0) ? 1 : 2;
      }
    }
    return map;
  }

  _variantFor(resa) {
    if (!this._variantMap) this._variantMap = this._buildVariantMap();
    return this._variantMap[resa.id] || 1;
  }

  render() {
    const grid  = this.el.querySelector(".calendar-grid");
    const title = this.el.querySelector(".calendar-nav h4");
    if (!grid || !title) return;

    const lang  = localStorage.getItem("lang") || "fr";
    const year  = this.current.getFullYear();
    const month = this.current.getMonth();
    title.textContent = (MONTHS[lang]?.[month] || MONTHS.fr[month]) + " " + year;

    const firstDay    = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today       = new Date();
    const startOffset = (firstDay + 6) % 7;

    // Garde les en-têtes (7 premiers enfants), retire les jours
    const headers = Array.from(grid.children).filter(c => c.classList.contains("calendar-day-name"));
    grid.innerHTML = "";
    headers.forEach(h => grid.appendChild(h));

    for (let i = 0; i < startOffset; i++) {
      const e = document.createElement("div");
      e.className = "calendar-day empty";
      grid.appendChild(e);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      const cell    = document.createElement("div");
      cell.className = "calendar-day";
      const isToday = today.getDate()===d && today.getMonth()===month && today.getFullYear()===year;
      if (isToday) cell.classList.add("today");

      const resa = this.reservations.find(r =>
        r.start <= dateStr && r.end >= dateStr &&
        (this.apt === null || r.apt === this.apt)
      );

      // Période fermée (peut coexister avec une réservation en attente)
      const fermee = getPeriodeFermeeForDate(this.apt || "all", dateStr) ||
                     (this.apt ? getPeriodeFermeeForDate("all", dateStr) : null);

      const lang = localStorage.getItem("lang") || "fr";
      const lblFerme   = STATUS_LABELS[lang]?.ferme   || "Non ouvert";
      const lblAttente = STATUS_LABELS[lang]?.en_attente || "En attente";

      if (fermee || resa) {
        if (fermee) {
          // Période fermée — prime sur tout, y compris en attente
          cell.classList.add("ferme");
          if (fermee.start === dateStr) cell.classList.add("resa-start");
          if (fermee.end   === dateStr) cell.classList.add("resa-end");
        } else if (resa) {
          // Pas de période fermée : affichage normal selon statut
          if (resa.statut === "en_attente") {
            cell.classList.add("pending");
          } else if (resa.type === "famille" || resa.apt === "famille") {
            cell.classList.add("reserved-family");
          } else {
            cell.classList.add("booked");
          }
          const variant = this._variantFor(resa);
          cell.classList.add(`variant-${variant}`);
          if (resa.start === dateStr) cell.classList.add("resa-start");
          if (resa.end   === dateStr) cell.classList.add("resa-end");
        }

        const dot = document.createElement("span");
        dot.className = "day-dot";
        cell.appendChild(dot);

        // Tooltip et libellé visible
        if (fermee) {
          // Période fermée : tooltip simple, pas de nom locataire
          cell.title = lblFerme;
        } else if (this.showNames && resa) {
          const name  = (resa.tenant || resa.nom || "").trim();
          const range = `${fmtShort(resa.start)} → ${fmtShort(resa.end)}`;

          if (name) {
            const label = document.createElement("span");
            label.className = "day-tenant";
            label.textContent = name.split(/\s+/)[0];
            cell.appendChild(label);
          }
          const status = statusLabel(resa.statut);
          cell.title = (name ? `${name} (${range})` : range) + (status ? ` — ${status}` : "");
        } else if (resa) {
          cell.title = `${fmtShort(resa.start)} → ${fmtShort(resa.end)}`;
        }
      }

      const num = document.createElement("span");
      num.className = "day-num";
      num.textContent = d;
      cell.appendChild(num);
      grid.appendChild(cell);
    }
  }

  prev() { this.current.setMonth(this.current.getMonth()-1); this.render(); }
  next() { this.current.setMonth(this.current.getMonth()+1); this.render(); }
}

// ══════════════════════════════════════════════════
//  CALENDRIER COMBINÉ (3 appartements en un seul)
// ══════════════════════════════════════════════════
const APT_ORDER = ["rdc", "famille", "2eme"];

export class CombinedCalendar {
  constructor(el) {
    this.el = el;
    this.current = new Date();
    this.current.setDate(1);
    this.reservations = [];
    loadVacances().then(() => this.render());
    this.unsubscribe = subscribeAll(resas => {
      this.reservations = resas.filter(r => r.statut !== "refusee" && r.statut !== "annulee");
      this.render();
    });
  }

  destroy() { if (this.unsubscribe) this.unsubscribe(); }

  _resaFor(apt, dateStr) {
    return this.reservations.find(r =>
      r.apt === apt && r.start <= dateStr && r.end >= dateStr
    );
  }

  _statusFor(apt, dateStr) {
    const fermee = getPeriodeFermeeForDate(apt, dateStr) ||
                   getPeriodeFermeeForDate("all", dateStr);
    if (fermee) return "ferme"; // fermé prime sur tout, y compris en_attente
    const resa = this._resaFor(apt, dateStr);
    if (!resa) return "free";
    if (resa.statut === "en_attente") return "pending";
    if (apt === "famille" || resa.type === "famille") return "famille";
    return "booked";
  }

  render() {
    const grid  = this.el.querySelector(".calendar-grid");
    const title = this.el.querySelector(".calendar-nav h4");
    if (!grid || !title) return;

    const lang  = localStorage.getItem("lang") || "fr";
    const year  = this.current.getFullYear();
    const month = this.current.getMonth();
    title.textContent = (MONTHS[lang]?.[month] || MONTHS.fr[month]) + " " + year;

    const firstDay    = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today       = new Date();
    const startOffset = (firstDay + 6) % 7;

    const headers = Array.from(grid.children).filter(c => c.classList.contains("calendar-day-name"));
    grid.innerHTML = "";
    headers.forEach(h => grid.appendChild(h));

    for (let i = 0; i < startOffset; i++) {
      const e = document.createElement("div");
      e.className = "calendar-day combined empty";
      grid.appendChild(e);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      const cell = document.createElement("div");
      cell.className = "calendar-day combined";
      const isToday = today.getDate()===d && today.getMonth()===month && today.getFullYear()===year;
      if (isToday) cell.classList.add("today");

      const num = document.createElement("span");
      num.className = "day-num";
      num.textContent = d;
      cell.appendChild(num);

      const bars = document.createElement("div");
      bars.className = "combined-bars";

      const lang2 = localStorage.getItem("lang") || "fr";
      const aptLabels    = APT_SHORT_LABELS[lang2] || APT_SHORT_LABELS.fr;
      const statusLabels = COMBINED_STATUS_LABELS[lang2] || COMBINED_STATUS_LABELS.fr;

      const tooltips = [];
      APT_ORDER.forEach(apt => {
        const status = this._statusFor(apt, dateStr);
        const bar = document.createElement("div");
        bar.className = `combined-bar bar-${apt} status-${status}`;
        bars.appendChild(bar);

        const resa = this._resaFor(apt, dateStr);
        const name = (resa?.tenant || resa?.nom || "").trim();
        const suffix = (status !== "ferme" && name) ? ` — ${name}` : "";
        tooltips.push(`${aptLabels[apt]}: ${statusLabels[status] || status}${suffix}`);
      });
      cell.title = tooltips.join("\n");

      cell.appendChild(bars);

      const zones = zonesForDate(dateStr);
      if (zones.length) {
        const vacRow = document.createElement("div");
        vacRow.className = "vac-zones";
        zones.forEach(z => {
          const dot = document.createElement("span");
          dot.className = `vac-dot vac-${z}`;
          vacRow.appendChild(dot);
        });
        cell.appendChild(vacRow);

        const vacLabels = { A: "Zone A", B: "Zone B", C: "Zone C" };
        cell.title += (cell.title ? "\n" : "") + "Vacances scolaires : " + zones.map(z => vacLabels[z]).join(", ");
      }

      grid.appendChild(cell);
    }
  }

  prev() { this.current.setMonth(this.current.getMonth()-1); this.render(); }
  next() { this.current.setMonth(this.current.getMonth()+1); this.render(); }
}

// ══════════════════════════════════════════════════
//  INIT DE TOUS LES CALENDRIERS SUR LA PAGE
// ══════════════════════════════════════════════════
export function initCalendars() {
  const cals = {};
  document.querySelectorAll("[data-calendar]").forEach(el => {
    const key = el.dataset.calendar;
    let cal;
    if (key === "combined") {
      cal = new CombinedCalendar(el);
    } else {
      const apt = key === "all" ? null : key;
      const showNames = el.dataset.showNames === "true";
      cal = new FirebaseCalendar(el, { apt, showNames });
    }
    cals[key] = cal;
    el.querySelector(".cal-prev")?.addEventListener("click", () => cal.prev());
    el.querySelector(".cal-next")?.addEventListener("click", () => cal.next());
  });
  window.calendars = cals;
  return cals;
}

// ══════════════════════════════════════════════════
//  CONTRAINTE DE DATES — la date de départ ne peut
//  pas être antérieure à la date d'arrivée
// ══════════════════════════════════════════════════
export function linkArrivalDeparture(arrivalInput, departureInput) {
  if (!arrivalInput || !departureInput) return;
  const sync = () => {
    if (arrivalInput.value) {
      departureInput.min = arrivalInput.value;
      if (departureInput.value && departureInput.value < arrivalInput.value) {
        departureInput.value = "";
      }
    } else {
      departureInput.removeAttribute("min");
    }
  };
  arrivalInput.addEventListener("change", sync);
  sync();
}

// ══════════════════════════════════════════════════
//  FORMULAIRE DE DEMANDE (locataires & famille)
// ══════════════════════════════════════════════════
// ══════════════════════════════════════════════════
//  NOTIFICATIONS EMAIL via EmailJS
// ══════════════════════════════════════════════════
const EMAILJS_SERVICE_ID  = "service_th3liip";
const EMAILJS_TEMPLATE_ID = "template_4xpi1jz";
const EMAILJS_PUBLIC_KEY  = "-Kzua-LjISLCYvD79";

let _emailjsReady = false;

function loadEmailJS() {
  if (_emailjsReady) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (window.emailjs) { _emailjsReady = true; resolve(); return; }
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js";
    script.onload = () => {
      window.emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
      _emailjsReady = true;
      resolve();
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

// Envoi générique, utilisé aussi par la page admin (email de confirmation)
export async function sendEmail(templateId, params) {
  await loadEmailJS();
  return window.emailjs.send(EMAILJS_SERVICE_ID, templateId, params);
}

const APT_NAMES = {
  rdc:    "Appartement RDC",
  famille:"1er étage – Famille",
  "2eme": "Appartement 2ème étage"
};

async function sendResaNotification({ apt, nom, email, phone, start, end, adults, children, pets, message, ccEmail }) {
  try {
    await loadEmailJS();
    const fmtDate = d => d ? d.split("-").reverse().join("/") : "—";
    await window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      apt_label:  APT_NAMES[apt] || apt,
      nom,
      email:      email || "Non renseigné",
      phone:      phone || "Non renseigné",
      arrival:    fmtDate(start),
      departure:  fmtDate(end),
      adults,
      children,
      pets:       pets ? "Oui" : "Non",
      message:    message || "—",
      // Copie au locataire : le champ CC du template EmailJS doit valoir {{cc_email}}
      cc_email:   ccEmail || "",
    });
    console.log("Notification email envoyée.");
  } catch (err) {
    // La notification est non bloquante — la réservation est déjà enregistrée
    console.warn("EmailJS error (non bloquant) :", err);
  }
}

export function initResaForms() {
  document.querySelectorAll("form.resa-form").forEach(form => {
    const arrivalInput   = form.querySelector("[name='arrival']");
    const departureInput = form.querySelector("[name='departure']");
    linkArrivalDeparture(arrivalInput, departureInput);

    form.addEventListener("submit", async e => {
      e.preventDefault();
      const lang = localStorage.getItem("lang") || "fr";

      const aptSelect = form.querySelector("[name='apt']");
      const apt = aptSelect ? aptSelect.value : form.dataset.apt;

      const nom      = form.querySelector("[name='name']").value.trim();
      const email    = form.querySelector("[name='email']").value.trim();
      const phone    = form.querySelector("[name='phone']")?.value.trim() || "";
      const start    = arrivalInput.value;
      const end      = departureInput.value;
      const adults   = form.querySelector("[name='adults']")?.value || "1";
      const children = form.querySelector("[name='children']")?.value || "0";
      const pets     = form.querySelector("[name='pets']")?.checked || false;
      const message  = form.querySelector("[name='message']")?.value || "";

      const btns = form.querySelectorAll("[type='submit']");
      btns.forEach(b => b.disabled = true);

      // Vérifie si les dates chevauchent une période fermée
      // (ignoré pour le formulaire de la page famille)
      if (!form.dataset.bypassFerme && isRangeFermee(apt, start, end)) {
        const msgs = {
          fr: "Ces dates ne sont pas encore ouvertes à la réservation. Contactez-nous pour plus d'informations.",
          en: "These dates are not yet open for booking. Please contact us for more information.",
          it: "Queste date non sono ancora aperte alle prenotazioni. Contattateci per ulteriori informazioni."
        };
        showToast(msgs[lang] || msgs.fr, "error");
        btns.forEach(b => b.disabled = false);
        return;
      }

      try {
        await addReservation({
          apt, nom, email, phone, start, end, adults, children, pets, message,
          statut: "en_attente",
          // Formulaire de la page famille (data-type="famille") : séjour de la famille
          type: form.dataset.type === "famille" ? "famille" : "locataire",
          origine: form.dataset.type === "famille" ? "" : "site web",
          lang
        });

        // Notification email (non bloquante)
        // Le locataire est mis en copie uniquement depuis les pages appartement (rdc/2eme)
        const ccEmail = form.dataset.apt ? email : "";
        sendResaNotification({ apt, nom, email, phone, start, end, adults, children, pets, message, ccEmail });

        const msgs = { fr: "Demande envoyée ! Nous vous répondrons au plus vite.", en: "Request sent! We'll get back to you as soon as possible.", it: "Richiesta inviata! Vi risponderemo al più presto." };
        showToast(msgs[lang] || msgs.fr, "success");
        form.reset();
        departureInput.removeAttribute("min");
      } catch {
        const msgs = { fr: "Erreur d'envoi. Contactez-nous par email.", en: "Send error. Please contact us by email.", it: "Errore. Contattateci per email." };
        showToast(msgs[lang] || msgs.fr, "error");
      } finally {
        btns.forEach(b => b.disabled = false);
      }
    });
  });
}
