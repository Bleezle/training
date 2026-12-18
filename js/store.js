/*
 * Speicher: alle Daten liegen als ein JSON-Objekt im localStorage des iPhones.
 * Aufbau siehe PROJECT.md, Abschnitt "Datenmodell".
 */

const STORE_KEY = 'trainingsapp';
const DATA_VERSION = 1;

function defaultData() {
  return {
    version: DATA_VERSION,
    settings: {
      startDate: '2026-12-14',
      gripWeight: 2.0,
      plates: { '1.25': 4, '2': 4, '2.5': 4 },
      maxPlatesPerSide: 3,
      restSeconds: 90,
      kcalGoal: 3000,
      proteinGoal: 120
    },
    workouts: {},
    bodyWeight: [],
    nutrition: {},
    foodTemplates: []
  };
}

// Fehlende Felder (z. B. nach einem Update) mit Standardwerten auffüllen
function mergeDefaults(data) {
  const def = defaultData();
  const out = Object.assign({}, def, data);
  out.settings = Object.assign({}, def.settings, data.settings || {});
  out.settings.plates = Object.assign({}, def.settings.plates, (data.settings || {}).plates || {});
  out.version = DATA_VERSION;
  return out;
}

const Store = {
  data: null,

  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      this.data = raw ? mergeDefaults(JSON.parse(raw)) : defaultData();
    } catch (e) {
      console.error('Laden fehlgeschlagen', e);
      this.data = defaultData();
    }
    return this.data;
  },

  save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.data));
      return true;
    } catch (e) {
      console.error('Speichern fehlgeschlagen', e);
      alert('Speichern fehlgeschlagen. Bitte Daten exportieren!');
      return false;
    }
  },

  // Bittet iOS, die Daten nicht automatisch zu löschen
  async requestPersist() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        return await navigator.storage.persist();
      }
    } catch (e) { /* egal */ }
    return false;
  },

  exportJSON() {
    return JSON.stringify(this.data, null, 2);
  },

  importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !parsed.settings || !parsed.workouts) {
      throw new Error('Das ist keine Sicherung dieser App.');
    }
    this.data = mergeDefaults(parsed);
    this.save();
  }
};

/* ---------- Datums-Helfer (immer lokale Zeit, nie UTC) ---------- */

function dateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // Mittag: keine Probleme mit Zeitumstellung
}

function addDays(key, n) {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

function daysBetween(fromKey, toKey) {
  return Math.round((parseKey(toKey) - parseKey(fromKey)) / 86400000);
}

function mondayOf(key) {
  const d = parseKey(key);
  const wd = (d.getDay() + 6) % 7; // Mo = 0
  d.setDate(d.getDate() - wd);
  return dateKey(d);
}

function todayKey() {
  return dateKey(new Date());
}
