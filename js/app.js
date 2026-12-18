/*
 * App-Logik: Ansichten (Heute, Einstellungen), Logging, Pausen-Timer.
 * Der Trainingsplan steht in js/plan.js, das Speichern in js/store.js.
 */

const APP_VERSION = '0.4.0';

const App = {
  tab: 'today',
  date: todayKey(),
  lastSeenToday: todayKey(),
  calcD: 2,   // Scheibenrechner: 1 oder 2 Hanteln
  calcW: '',
  foodEdit: false // Essen: Vorlagen-Bearbeitung offen
};

const TYPE_TITLES = {
  A: 'Kraft A',
  B: 'Kraft B',
  cardioMobility: 'Ergometer + Mobility',
  mobilityCore: 'Mobility + Core',
  cardio: 'Ergometer',
  rest: 'Pause',
  before: 'Noch nicht gestartet'
};

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/* ---------- kleine Helfer ---------- */

const $ = (sel, root = document) => root.querySelector(sel);

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmt(n) {
  if (n === null || n === undefined || n === '') return '';
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

function parseNum(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function longDate(key) {
  const d = parseKey(key);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
}

function shortDate(key) {
  const d = parseKey(key);
  return `${WEEKDAYS[d.getDay()].slice(0, 2)}, ${d.getDate()}.${d.getMonth() + 1}.`;
}

function toast(msg) {
  const old = $('.toast');
  if (old) old.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

/* ---------- Plan-Logik ---------- */

// Was steht an einem Datum an?
function dayInfo(key) {
  const s = Store.data.settings;
  const before = key < s.startDate;
  const week = Math.floor(daysBetween(mondayOf(s.startDate), key) / 7) + 1;
  const wd = parseKey(key).getDay();
  const day = Store.data.workouts[key];

  let planType;
  if (before) {
    planType = 'before';
  } else {
    planType = PLAN.weekdays[wd];
    if (planType === 'strength') {
      // Krafteinheiten fortlaufend zählen: gerade = A, ungerade = B
      const pos = { 1: 0, 3: 1, 5: 2 }[wd];
      planType = ((week - 1) * 3 + pos) % 2 === 0 ? 'A' : 'B';
    }
  }
  const type = (day && day.override) || planType;
  return { key, week: Math.max(1, week), before, wd, type, planType };
}

function isStrength(type) {
  return type === 'A' || type === 'B';
}

function sessionKey(type) {
  return isStrength(type) ? type : type;
}

function exerciseIds(type) {
  const ses = PLAN.sessions[sessionKey(type)];
  return ses ? ses.exercises : [];
}

function setCount(exId, info) {
  const ex = PLAN.exercises[exId];
  if (ex.fixedSets || !isStrength(info.type)) return ex.sets;
  return PLAN.strengthSets(info.week);
}

function targetText(exId, info) {
  const ex = PLAN.exercises[exId];
  const n = setCount(exId, info);
  const side = ex.perSide ? ' pro Seite' : '';
  if (ex.kind === 'cardio') {
    const min = PLAN.ergoMinutes(info.week);
    return isIntervalDay(info) ? `${min} min mit Intervallen` : `${min} min locker`;
  }
  if (ex.kind === 'check') return '';
  const range = ex.max === null ? 'max' : (ex.min === ex.max ? `${ex.min}` : `${ex.min}–${ex.max}`);
  const unit = ex.kind === 'time' ? ' s' : '';
  return `${n} × ${range}${unit}${side}`;
}

function isIntervalDay(info) {
  return info.type === 'cardio' && info.wd === 6 && info.week >= PLAN.intervalsFromWeek;
}

function getDay(key, create) {
  let d = Store.data.workouts[key];
  if (!d && create) {
    d = { ex: {}, warmup: [] };
    Store.data.workouts[key] = d;
  }
  return d;
}

function getEntry(key, exId, create) {
  const d = getDay(key, create);
  if (!d) return null;
  if (!d.ex) d.ex = {};
  if (!d.ex[exId] && create) d.ex[exId] = { sets: [] };
  return d.ex[exId] || null;
}

// Letzter Eintrag einer Übung vor einem Datum (mit mindestens einem erledigten Satz)
function lastEntry(exId, beforeKey) {
  const keys = Object.keys(Store.data.workouts).filter(k => k < beforeKey).sort().reverse();
  for (const k of keys) {
    const e = Store.data.workouts[k].ex && Store.data.workouts[k].ex[exId];
    if (e && e.sets && e.sets.some(s => s && s.done)) return { date: k, entry: e };
  }
  return null;
}

function lastText(exId, last) {
  const ex = PLAN.exercises[exId];
  const sets = last.entry.sets.filter(s => s && s.done);
  let txt;
  if (ex.kind === 'weight') {
    const ws = [...new Set(sets.map(s => s.w))];
    if (ws.length === 1 && ws[0] !== null && ws[0] !== undefined) {
      txt = `<b>${fmt(ws[0])} kg</b> × ${sets.map(s => fmt(s.r)).join(' · ')}`;
    } else {
      txt = sets.map(s => `<b>${s.w != null ? fmt(s.w) + ' kg' : '–'}</b> × ${fmt(s.r)}`).join(' · ');
    }
  } else if (ex.kind === 'time') {
    txt = sets.map(s => `<b>${fmt(s.r)} s</b>`).join(' · ');
  } else if (ex.kind === 'cardio') {
    txt = `<b>${fmt(sets[0].r)} min</b>`;
  } else if (ex.kind === 'check') {
    txt = '<b>erledigt</b>';
  } else {
    txt = sets.map(s => `<b>${fmt(s.r)}</b>`).join(' · ');
  }
  if (last.entry.variant) txt += ` <span>(${esc(last.entry.variant)})</span>`;
  return `Letztes Mal (${shortDate(last.date)}): ${txt}`;
}

// Fortschritt eines Tages: [erledigte Sätze, alle Sätze]
function dayProgress(info) {
  const ids = exerciseIds(info.type);
  let done = 0, total = 0;
  for (const id of ids) {
    const n = setCount(id, info);
    const e = getEntry(info.key, id, false);
    total += n;
    if (e) done += e.sets.slice(0, n).filter(s => s && s.done).length;
  }
  return [done, total];
}

function updateDoneFlag(info) {
  const d = getDay(info.key, false);
  if (!d) return false;
  const [done, total] = dayProgress(info);
  const wasDone = !!d.done;
  d.done = (total > 0 && done === total) || !!d.manualDone;
  return !wasDone && d.done;
}

/* ---------- Scheibenrechner ---------- */

// Alle möglichen Hantelgewichte. dumbbells = wie viele Hanteln gleichzeitig beladen werden (1 oder 2).
// Jede Hantel hat 2 Seiten, also bekommt jede Seite höchstens Stückzahl / (2 × Hanteln) Scheiben jeder Sorte.
function plateOptions(dumbbells) {
  const s = Store.data.settings;
  const types = Object.keys(s.plates).map(Number).filter(t => t > 0).sort((a, b) => b - a);
  const avail = types.map(t => Math.floor((s.plates[String(t)] || 0) / (2 * dumbbells)));
  const maxSide = s.maxPlatesPerSide || 3;
  const byLoad = new Map();

  (function walk(idx, plates) {
    if (idx === types.length) {
      const load = Math.round(plates.reduce((a, b) => a + b, 0) * 100) / 100;
      const old = byLoad.get(load);
      if (!old || plates.length < old.length) byLoad.set(load, plates.slice());
      return;
    }
    for (let n = 0; n <= avail[idx] && plates.length + n <= maxSide; n++) {
      walk(idx + 1, plates.concat(Array(n).fill(types[idx])));
    }
  })(0, []);

  const grip = s.gripWeight || 0;
  return [...byLoad.entries()]
    .map(([load, plates]) => ({ total: Math.round((grip + 2 * load) * 100) / 100, plates }))
    .sort((a, b) => a.total - b.total);
}

function platesFor(weight, dumbbells) {
  if (weight == null) return null;
  return plateOptions(dumbbells).find(o => Math.abs(o.total - weight) < 0.01) || null;
}

function nextStep(weight, dumbbells) {
  return plateOptions(dumbbells).find(o => o.total > weight + 0.01) || null;
}

function nearestStep(weight, dumbbells) {
  const opts = plateOptions(dumbbells);
  return opts.reduce((best, o) => (Math.abs(o.total - weight) < Math.abs(best.total - weight) ? o : best), opts[0]);
}

function platesText(opt) {
  return opt.plates.length ? opt.plates.map(fmt).join(' + ') : 'keine (nur Griff)';
}

/* ---------- Progression ---------- */

// Vorschlag fürs nächste Mal, wenn beim letzten Mal in allen Sätzen die obere Wdh.-Zahl geschafft wurde
function progression(exId, info) {
  const ex = PLAN.exercises[exId];
  const last = lastEntry(exId, info.key);
  if (!last) return null;
  const top = ex.progressAt || ex.max;
  if (top == null || ex.kind === 'check' || ex.kind === 'cardio') return null;

  const done = last.entry.sets.filter(s => s && s.done);
  const needed = setCount(exId, dayInfo(last.date));
  if (done.length < needed) return null;
  if (!done.every(s => (s.r || 0) >= top)) return null;

  const reason = ex.kind === 'time'
    ? `Letztes Mal in allen Sätzen ${top} s geschafft.`
    : `Letztes Mal in allen Sätzen ${top} Wdh. geschafft.`;

  if (ex.kind === 'weight') {
    const w = Math.max(...done.map(s => s.w || 0));
    const nxt = nextStep(w, ex.dumbbells || 2);
    if (nxt) return { type: 'weight', weight: nxt.total, from: w, plates: nxt, reason };
    return { type: 'hint', reason, text: 'Mehr geht mit deinen Scheiben nicht. Langsamer absenken (3 s) oder 1–2 Wdh. mehr.' };
  }
  if (ex.variants) {
    const idx = ex.variants.indexOf(last.entry.variant);
    if (idx >= 0 && idx < ex.variants.length - 1) {
      return { type: 'variant', variant: ex.variants[idx + 1], reason };
    }
  }
  if (ex.progressHint) return { type: 'hint', reason, text: ex.progressHint };
  return null;
}

function progressionHtml(p) {
  if (!p) return '';
  let what;
  if (p.type === 'weight') {
    what = `Steigern: <b>${fmt(p.from)} → ${fmt(p.weight)} kg</b>`;
  } else if (p.type === 'variant') {
    what = `Nächste Stufe: <b>${esc(p.variant)}</b>`;
  } else {
    what = esc(p.text);
  }
  return `<div class="prog"><span class="prog-ico">⬆</span><div>${what}<span class="prog-why">${esc(p.reason)}</span></div></div>`;
}

// Zeile "Scheiben pro Seite" unter einer Gewichtsübung
function plateLine(exId, weight) {
  const ex = PLAN.exercises[exId];
  if (ex.kind !== 'weight' || weight == null) return '';
  const d = ex.dumbbells || 2;
  const hanteln = d === 1 ? '1 Hantel' : '2 Hanteln';
  const opt = platesFor(weight, d);
  if (opt) return `${fmt(weight)} kg (${hanteln}) → pro Seite: <b>${esc(platesText(opt))}</b>`;
  const near = nearestStep(weight, d);
  return `${fmt(weight)} kg geht nicht genau. Am nächsten: <b>${fmt(near.total)} kg</b> (pro Seite: ${esc(platesText(near))})`;
}

/* ---------- Ansicht: Heute ---------- */

function renderToday() {
  const info = dayInfo(App.date);
  const day = getDay(App.date, false) || { ex: {}, warmup: [] };
  const isToday = App.date === todayKey();

  let html = `
    <header class="head">
      <div class="head-date">
        <div>
          <div class="sub">${isToday ? 'Heute' : (App.date < todayKey() ? 'Vergangener Tag' : 'Vorschau')}</div>
          <h1>${esc(longDate(App.date))}</h1>
        </div>
        <div class="daynav">
          <button class="iconbtn" data-act="prev" aria-label="Tag zurück">‹</button>
          <button class="iconbtn" data-act="next" aria-label="Tag vor">›</button>
        </div>
      </div>
      <div class="badges">
        ${info.before && !day.override ? '' : `<span class="badge accent">${esc(TYPE_TITLES[info.type])}</span>`}
        ${info.before ? '' : `<span class="badge">Woche ${info.week}</span>`}
        ${isIntervalDay(info) ? '<span class="badge">Intervalle</span>' : ''}
        ${!isToday ? '<button class="badge" data-act="today" style="border:0">↩ zu heute</button>' : ''}
      </div>
    </header>`;

  html += backupHint();
  html += foodSummary();

  if (info.type === 'before') {
    html += `
      <div class="empty">
        <div class="big">🗓️</div>
        <p>Dein Plan startet am <b>${esc(longDate(Store.data.settings.startDate))}</b>.</p>
        <p>Du kannst das Startdatum in den Einstellungen ändern oder unten trotzdem ein Programm wählen.</p>
      </div>`;
    html += overrideSelect(info, day);
    return html;
  }

  if (info.type === 'rest') {
    html += `
      <div class="empty">
        <div class="big">🛌</div>
        <p><b>Pausentag.</b> Muskeln wachsen in der Erholung – gut essen und schlafen.</p>
        <p>Die Pause zählt nicht als Unterbrechung deiner Serie.</p>
      </div>`;
    if (info.wd === 0) html += reportCard();
    html += overrideSelect(info, day);
    return html;
  }

  const [done, total] = dayProgress(info);
  const pct = total ? Math.round(done / total * 100) : 0;

  if (day.done) {
    html += `
      <div class="banner">
        <h2>Erledigt 💪</h2>
        <p>${done} von ${total} Sätzen. Stark – denk ans Essen und Trinken.</p>
      </div>`;
  }

  html += `
    <div class="card">
      <div class="card-head"><h2>Fortschritt heute</h2><span class="target">${done} / ${total} Sätze</span></div>
      <div class="progress"><div style="width:${pct}%"></div></div>
      ${isStrength(info.type) ? `<p class="hint">${info.week <= 1 ? 'Woche 1: nur 2 Sätze pro Übung. ' : ''}Satzpause 60–90 s, jeder Satz mit 1–3 Wiederholungen Reserve.</p>` : ''}
    </div>`;

  if (isStrength(info.type)) html += warmupCard(day);

  for (const id of exerciseIds(info.type)) html += exerciseCard(id, info, day);

  html += `<button class="btn ${day.done ? 'secondary' : ''}" data-act="toggle-done">
      ${day.done ? (day.manualDone ? 'Doch nicht erledigt' : 'Erledigt ✓') : 'Training als erledigt markieren'}
    </button>`;

  html += overrideSelect(info, day);
  return html;
}

function warmupCard(day) {
  const w = day.warmup || [];
  const allDone = PLAN.warmup.every((_, i) => w[i]);
  return `
    <div class="card ${allDone ? 'is-done' : ''}">
      <div class="card-head"><h2>Aufwärmen</h2><span class="target">ca. 8 min</span></div>
      <ul class="checklist">
        ${PLAN.warmup.map((t, i) => `
          <li><button class="${w[i] ? 'on' : ''}" data-act="warmup" data-i="${i}">
            <span class="box">${w[i] ? '✓' : ''}</span><span class="txt">${esc(t)}</span>
          </button></li>`).join('')}
      </ul>
    </div>`;
}

function exerciseCard(id, info, day) {
  const ex = PLAN.exercises[id];
  if (!ex) return `<div class="card">Unbekannte Übung: ${esc(id)}</div>`;
  const n = setCount(id, info);
  const entry = (day.ex && day.ex[id]) || { sets: [] };
  const last = lastEntry(id, info.key);
  const lastSets = last ? last.entry.sets.filter(s => s && s.done) : [];
  const doneCount = entry.sets.slice(0, n).filter(s => s && s.done).length;
  const prog = progression(id, info);

  let variantHtml = '';
  if (ex.variants) {
    const current = entry.variant || (prog && prog.type === 'variant' && prog.variant)
      || (last && last.entry.variant) || ex.variants[ex.defaultVariant || 0];
    variantHtml = `
      <div class="variant">
        <select data-act="variant" data-ex="${id}" aria-label="Variante">
          ${ex.variants.map(v => `<option ${v === current ? 'selected' : ''}>${esc(v)}</option>`).join('')}
        </select>
      </div>`;
  }

  let rows = '';
  for (let i = 0; i < n; i++) {
    const s = entry.sets[i] || {};
    const ref = lastSets[i] || lastSets[lastSets.length - 1] || {};
    const on = s.done ? 'on' : '';
    const checkBtn = `<button class="check ${on}" data-act="set" data-ex="${id}" data-i="${i}" aria-label="Satz ${i + 1} abhaken">✓</button>`;

    if (ex.kind === 'check') {
      rows += `<div class="set no-field ${on}"><span class="set-no">Satz ${i + 1}</span>${checkBtn}</div>`;
      continue;
    }

    const label = ex.kind === 'cardio' ? '' : `Satz ${i + 1}`;
    let fields = '';
    if (ex.kind === 'weight') {
      // Vorschlag: Gewicht des vorigen Satzes heute, sonst vom letzten Mal
      const prev = i > 0 ? entry.sets[i - 1] : null;
      const startW = prog && prog.type === 'weight' ? prog.weight : ref.w;
      const wRef = prev && prev.w != null ? prev.w : startW;
      const wPh = wRef != null ? fmt(wRef) : '';
      fields += field(id, i, 'w', s.w, wPh, 'kg', 'decimal');
    }
    let rPh;
    if (ex.kind === 'cardio') rPh = PLAN.ergoMinutes(info.week);
    else if (prog && ex.max !== null) rPh = ex.min; // nach dem Steigern wieder unten anfangen
    else if (ref.r != null) rPh = ref.r;
    else rPh = ex.max !== null ? ex.min : '';
    const unit = ex.kind === 'time' ? 's' : ex.kind === 'cardio' ? 'min' : 'Wdh';
    fields += field(id, i, 'r', s.r, fmt(rPh), unit, 'numeric');

    const cls = ex.kind === 'weight' ? '' : 'one-field';
    rows += `<div class="set ${cls} ${on}"><span class="set-no">${label}</span>${fields}${checkBtn}</div>`;
  }

  return `
    <div class="card ${doneCount === n ? 'is-done' : ''}" id="ex-${id}">
      <div class="card-head"><h2>${esc(ex.name)}</h2><span class="target">${esc(targetText(id, info))}</span></div>
      ${last ? `<div class="last">${lastText(id, last)}</div>` : ''}
      ${progressionHtml(prog)}
      ${variantHtml}
      ${ex.kind === 'weight' ? `<div class="plates" data-plates="${id}">${plateLine(id, currentWeight(id, entry, prog, lastSets))}</div>` : ''}
      <div class="sets">${rows}</div>
      <details class="howto"><summary>So geht's</summary>
        <ul>${ex.howto.map(h => `<li>${esc(h)}</li>`).join('')}</ul>
      </details>
    </div>`;
}

// Gewicht, für das die Scheiben angezeigt werden: eingetragen > Vorschlag > letztes Mal
function currentWeight(id, entry, prog, lastSets) {
  const typed = entry.sets.find(s => s && s.w != null);
  if (typed) return typed.w;
  if (prog && prog.type === 'weight') return prog.weight;
  const l = lastSets.find(s => s.w != null);
  return l ? l.w : null;
}

function field(id, i, key, value, placeholder, unit, mode) {
  return `
    <label class="field">
      <input type="text" inputmode="${mode}" enterkeyhint="done" autocomplete="off"
        data-field="${key}" data-ex="${id}" data-i="${i}"
        value="${value != null ? esc(fmt(value)) : ''}" placeholder="${esc(placeholder)}"
        aria-label="${unit} Satz ${i + 1}">
      <span class="unit">${unit}</span>
    </label>`;
}

function overrideSelect(info, day) {
  const opts = [
    ['', `Nach Plan${info.planType !== 'before' ? ' (' + TYPE_TITLES[info.planType] + ')' : ''}`],
    ['A', 'Kraft A'], ['B', 'Kraft B'],
    ['cardioMobility', 'Ergometer + Mobility'], ['mobilityCore', 'Mobility + Core'],
    ['cardio', 'Ergometer'], ['rest', 'Pause']
  ];
  return `
    <div class="card">
      <div class="card-head"><h2>Anderes Programm?</h2></div>
      <p class="hint">Falls du heute etwas anderes machen willst. Der A/B-Wechsel im Plan bleibt gleich.</p>
      <div class="variant">
        <select data-act="override" aria-label="Programm wählen">
          ${opts.map(([v, t]) => `<option value="${v}" ${(day.override || '') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}
        </select>
      </div>
    </div>`;
}

// Kleine Essens-Übersicht auf der Heute-Seite (nur für heute)
function foodSummary() {
  if (App.date !== todayKey()) return '';
  const s = Store.data.settings;
  const t = Nutrition.totals(App.date);
  const advice = Nutrition.weightAdvice();
  return `
    <button class="card food-mini" data-tab="food">
      <span>🍽 Essen heute</span>
      <span><b>${num(t.kcal)}</b> / ${num(s.kcalGoal)} kcal · <b>${num(t.protein)}</b> / ${num(s.proteinGoal)} g</span>
    </button>
    ${advice.status === 'stall' ? Nutrition.adviceCard() : ''}`;
}

function reportCard() {
  return `
    <div class="card">
      <div class="card-head"><h2>Wochenbericht</h2></div>
      <p class="hint">Fasst deine Woche zusammen. Kopieren, in Claude oder ChatGPT einfügen – die KI passt deinen Plan an.</p>
      <button class="btn" data-act="report-open">Wochenbericht erstellen</button>
    </div>`;
}

function backupHint() {
  const count = Object.keys(Store.data.workouts).length;
  if (count < 3) return '';
  const last = Store.data.lastExport;
  if (last && daysBetween(last, todayKey()) < 7) return '';
  return `
    <div class="card">
      <div class="card-head"><h2>Daten sichern</h2></div>
      <p class="hint">${last ? `Letzte Sicherung: ${esc(shortDate(last))}.` : 'Noch keine Sicherung.'}
        Deine Daten liegen nur auf diesem iPhone. Einmal pro Woche sichern.</p>
      <button class="btn secondary" data-act="export">Jetzt sichern</button>
    </div>`;
}

/* ---------- Ansicht: Einstellungen ---------- */

function renderSettings() {
  const s = Store.data.settings;
  const startWd = parseKey(s.startDate).getDay();
  const row = (key, label, help, type, value, attrs = '') => `
    <div class="form-row">
      <label for="set-${key}">${label}${help ? `<span class="help">${help}</span>` : ''}</label>
      <input id="set-${key}" data-setting="${key}" type="${type}" value="${esc(value)}" ${attrs}>
    </div>`;

  return `
    <header class="head"><h1>Einstellungen</h1></header>

    <div class="card">
      <h2>Plan</h2>
      ${row('startDate', 'Startdatum', startWd === 1 ? 'Woche 1 beginnt hier' : '⚠︎ Am besten ein Montag', 'date', s.startDate)}
      ${row('restSeconds', 'Satzpause', 'Sekunden (60–90)', 'text', s.restSeconds, 'inputmode="numeric"')}
    </div>

    <div class="card">
      <h2>Hanteln</h2>
      ${row('gripWeight', 'Griffgewicht', 'kg pro Kurzhantelgriff', 'text', fmt(s.gripWeight), 'inputmode="decimal"')}
      ${row('plate-1.25', 'Scheiben 1,25 kg', 'Stück gesamt', 'text', s.plates['1.25'], 'inputmode="numeric"')}
      ${row('plate-2', 'Scheiben 2 kg', 'Stück gesamt', 'text', s.plates['2'], 'inputmode="numeric"')}
      ${row('plate-2.5', 'Scheiben 2,5 kg', 'Stück gesamt', 'text', s.plates['2.5'], 'inputmode="numeric"')}
      ${row('maxPlatesPerSide', 'Max. Scheiben pro Seite', '', 'text', s.maxPlatesPerSide, 'inputmode="numeric"')}
    </div>

    <div class="card">
      <h2>Scheibenrechner</h2>
      <div class="seg">
        <button class="${App.calcD === 1 ? 'on' : ''}" data-act="calc-d" data-d="1">1 Hantel</button>
        <button class="${App.calcD === 2 ? 'on' : ''}" data-act="calc-d" data-d="2">2 Hanteln</button>
      </div>
      <div class="form-row" style="border-top:0">
        <label for="calc-w">Wunschgewicht<span class="help">kg pro Hantel</span></label>
        <input id="calc-w" data-calc="w" type="text" inputmode="decimal" value="${esc(App.calcW)}" placeholder="z. B. 8">
      </div>
      <div class="calc-result" id="calc-result">${calcResult()}</div>
      <p class="hint">Alle möglichen Gewichte pro Hantel:</p>
      <div class="steps">${plateOptions(App.calcD).map(o => `<span>${fmt(o.total)}</span>`).join('')}</div>
    </div>

    <div class="card">
      <h2>Ernährung</h2>
      ${row('kcalGoal', 'Kalorienziel', 'kcal pro Tag', 'text', s.kcalGoal, 'inputmode="numeric"')}
      ${row('proteinGoal', 'Eiweißziel', 'g pro Tag (110–140)', 'text', s.proteinGoal, 'inputmode="numeric"')}
    </div>

    ${reportCard()}

    <div class="card">
      <h2>Datensicherung</h2>
      <p class="hint">Deine Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei
        (z. B. in „Dateien“ → iCloud Drive).
        ${Store.data.lastExport ? `<br>Letzte Sicherung: <b>${esc(shortDate(Store.data.lastExport))}</b>` : ''}</p>
      <button class="btn" data-act="export">Daten exportieren</button>
      <button class="btn secondary" data-act="import">Sicherung importieren</button>
      <input type="file" id="import-file" accept="application/json,.json" hidden>
    </div>

    <p class="small-print">Trainings-App ${APP_VERSION} · ${Object.keys(Store.data.workouts).length} Tage gespeichert</p>`;
}

function saveSetting(key, raw) {
  const s = Store.data.settings;
  if (key === 'startDate') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return;
    s.startDate = raw;
  } else if (key.startsWith('plate-')) {
    const n = parseNum(raw);
    if (n === null || n < 0) return;
    s.plates[key.slice(6)] = Math.round(n);
  } else {
    const n = parseNum(raw);
    if (n === null || n < 0) return;
    s[key] = n;
  }
  Store.save();
}

function calcResult() {
  const w = parseNum(App.calcW);
  if (w === null) return '<span class="hint">Gewicht eingeben, dann siehst du die Scheiben pro Seite.</span>';
  const exact = platesFor(w, App.calcD);
  if (exact) return `Pro Seite: <b>${esc(platesText(exact))}</b>`;
  const near = nearestStep(w, App.calcD);
  return `${fmt(w)} kg geht nicht genau. Am nächsten: <b>${fmt(near.total)} kg</b><br>Pro Seite: ${esc(platesText(near))}`;
}

/* ---------- Export / Import ---------- */

async function exportData() {
  Store.data.lastExport = todayKey();
  Store.save();
  const json = Store.exportJSON();
  const name = `training-sicherung-${todayKey()}.json`;
  const file = new File([json], name, { type: 'application/json' });

  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Trainings-Sicherung' });
      toast('Sicherung erstellt');
      render();
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return; // Teilen abgebrochen
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('Sicherung heruntergeladen');
  render();
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      if (!confirm('Alle aktuellen Daten werden durch die Sicherung ersetzt. Fortfahren?')) return;
      Store.importJSON(reader.result);
      toast('Sicherung importiert');
      render();
    } catch (e) {
      alert('Import fehlgeschlagen: ' + e.message);
    }
  };
  reader.readAsText(file);
}

/* ---------- Pausen-Timer ---------- */

const Timer = {
  endAt: 0,
  total: 0,
  tick: null,
  audio: null,

  unlockAudio() {
    // iOS erlaubt Töne nur nach einer Berührung – deshalb hier vorbereiten
    if (this.audio) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.audio = new Ctx();
    } catch (e) { /* kein Ton */ }
  },

  start(seconds) {
    this.total = seconds;
    this.endAt = Date.now() + seconds * 1000;
    const el = $('#timer');
    el.hidden = false;
    document.body.classList.add('timer-on');
    el.classList.remove('finished');
    clearInterval(this.tick);
    this.tick = setInterval(() => this.update(), 250);
    this.update();
  },

  add(sec) {
    if (!this.endAt) return;
    this.endAt += sec * 1000;
    this.total = Math.max(this.total + sec, 1);
    $('#timer').classList.remove('finished');
    if (!this.tick) this.tick = setInterval(() => this.update(), 250);
    this.update();
  },

  stop() {
    clearInterval(this.tick);
    this.tick = null;
    this.endAt = 0;
    $('#timer').hidden = true;
    document.body.classList.remove('timer-on');
  },

  update() {
    const el = $('#timer');
    const left = Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000));
    $('.timer-time', el).textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $('.timer-fill', el).style.width = `${Math.min(100, left / this.total * 100)}%`;
    if (left === 0) {
      clearInterval(this.tick);
      this.tick = null;
      el.classList.add('finished');
      $('.timer-label', el).textContent = 'Weiter geht’s!';
      this.beep();
      setTimeout(() => { if (!this.tick && this.endAt) this.stop(); }, 8000);
    } else {
      $('.timer-label', el).textContent = 'Satzpause';
    }
  },

  beep() {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    const ctx = this.audio;
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      [0, 0.25, 0.5].forEach(t => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.18);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + t);
        o.stop(ctx.currentTime + t + 0.2);
      });
    } catch (e) { /* egal */ }
  }
};

/* ---------- Aktionen ---------- */

function toggleSet(exId, i, row) {
  const info = dayInfo(App.date);
  const ex = PLAN.exercises[exId];
  const entry = getEntry(App.date, exId, true);
  const s = entry.sets[i] || (entry.sets[i] = {});

  if (!s.done) {
    // Leere Felder mit dem Vorschlag (grauer Text) füllen
    row.querySelectorAll('input[data-field]').forEach(inp => {
      const k = inp.dataset.field;
      const val = parseNum(inp.value);
      s[k] = val !== null ? val : parseNum(inp.placeholder);
    });
    if (ex.variants && !entry.variant) {
      const sel = $(`select[data-ex="${exId}"]`);
      if (sel) entry.variant = sel.value;
    }
    s.done = true;
  } else {
    s.done = false;
  }

  const justFinished = updateDoneFlag(info);
  Store.save();
  render();

  if (s.done) {
    if (justFinished) {
      Timer.stop();
      toast('Training erledigt! 💪');
    } else if (ex.kind !== 'cardio' && ex.kind !== 'check') {
      Timer.start(Store.data.settings.restSeconds || PLAN.restSeconds);
    }
  }
}

function onClick(e) {
  const t = e.target.closest('[data-act], [data-tab], [data-timer]');
  if (!t) return;
  Timer.unlockAudio();

  if (t.dataset.tab) {
    App.tab = t.dataset.tab;
    if (App.tab !== 'settings') App.date = todayKey();
    App.foodEdit = false;
    render();
    window.scrollTo(0, 0);
    return;
  }

  if (t.dataset.timer) {
    const v = t.dataset.timer;
    if (v === 'stop') Timer.stop();
    else Timer.add(Number(v));
    return;
  }

  const act = t.dataset.act;
  if (/^(food|bw)-/.test(act) && Nutrition.click(act, t)) return;
  if (/^report-/.test(act) && Report.click(act)) return;
  if (act === 'prev' || act === 'next') {
    App.date = addDays(App.date, act === 'prev' ? -1 : 1);
    render();
  } else if (act === 'today') {
    App.date = todayKey();
    render();
  } else if (act === 'set') {
    toggleSet(t.dataset.ex, Number(t.dataset.i), t.closest('.set'));
  } else if (act === 'warmup') {
    const d = getDay(App.date, true);
    d.warmup = d.warmup || [];
    const i = Number(t.dataset.i);
    d.warmup[i] = !d.warmup[i];
    Store.save();
    render();
  } else if (act === 'toggle-done') {
    const d = getDay(App.date, true);
    if (d.done) {
      d.manualDone = false;
    } else {
      d.manualDone = true;
    }
    updateDoneFlag(dayInfo(App.date));
    if (d.done) toast('Als erledigt markiert 💪');
    Store.save();
    render();
  } else if (act === 'calc-d') {
    App.calcD = Number(t.dataset.d);
    render();
  } else if (act === 'export') {
    exportData();
  } else if (act === 'import') {
    $('#import-file').click();
  }
}

function onInput(e) {
  const t = e.target;
  if (Report.input(t)) return;
  if (t.dataset.calc) {
    App.calcW = t.value;
    $('#calc-result').innerHTML = calcResult();
    return;
  }
  if (t.dataset.field) {
    const entry = getEntry(App.date, t.dataset.ex, true);
    const i = Number(t.dataset.i);
    const s = entry.sets[i] || (entry.sets[i] = {});
    s[t.dataset.field] = parseNum(t.value);
    Store.save();
    if (t.dataset.field === 'w') {
      const line = document.querySelector(`[data-plates="${t.dataset.ex}"]`);
      const w = s.w != null ? s.w : parseNum(t.placeholder);
      if (line) line.innerHTML = plateLine(t.dataset.ex, w);
    }
  }
}

function onChange(e) {
  const t = e.target;
  if (Nutrition.change(t)) return;
  if (t.dataset.setting) {
    saveSetting(t.dataset.setting, t.value);
    toast('Gespeichert');
    if (t.dataset.setting !== 'restSeconds') render();
  } else if (t.dataset.act === 'variant') {
    getEntry(App.date, t.dataset.ex, true).variant = t.value;
    Store.save();
  } else if (t.dataset.act === 'override') {
    const d = getDay(App.date, true);
    if (t.value) d.override = t.value; else delete d.override;
    updateDoneFlag(dayInfo(App.date));
    Store.save();
    render();
  } else if (t.id === 'import-file' && t.files && t.files[0]) {
    importData(t.files[0]);
    t.value = '';
  }
}

/* ---------- Start ---------- */

function render() {
  const view = $('#view');
  view.innerHTML = App.tab === 'settings' ? renderSettings()
    : App.tab === 'food' ? Nutrition.render()
    : App.tab === 'report' ? Report.render()
    : renderToday();
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === App.tab));
}

function init() {
  Store.load();
  Nutrition.seed();
  Store.requestPersist();

  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);

  // Enter auf der Tastatur schließt die Tastatur
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('input')) e.target.blur();
  });

  // App war im Hintergrund: Datum aktualisieren, Timer nachziehen
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const today = todayKey();
    if (today !== App.lastSeenToday) {
      if (App.date === App.lastSeenToday) App.date = today;
      App.lastSeenToday = today;
      render();
    }
    if (Timer.tick) Timer.update();
  });

  render();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service Worker:', err));
  }
}

init();
