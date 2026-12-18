/*
 * STANDARD-ESSENSVORLAGEN (nur Daten)
 * Werden beim ersten Start einmalig in die eigenen Vorlagen übernommen.
 * Danach kannst du sie in der App unter Essen → "Vorlagen bearbeiten" ändern oder löschen.
 */

const DEFAULT_FOODS = [
  {
    id: 'shake',
    name: 'Zunehm-Shake',
    kcal: 900,
    protein: 30,
    note: '500 ml Vollmilch, Banane, 2 EL Erdnussbutter, 40 g Haferflocken'
  },
  {
    id: 'oats',
    name: 'Haferflocken-Frühstück',
    kcal: 690,
    protein: 25,
    note: ''
  },
  {
    id: 'skyr',
    name: 'Skyr + Nüsse',
    kcal: 350,
    protein: 33,
    note: ''
  }
];

// Zunahme-Ziel pro Woche in kg (für den Hinweis "mehr essen")
const WEIGHT_GAIN_TARGET = { min: 0.25, max: 0.5 };
