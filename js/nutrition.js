/*
 * Ernährung: kcal/Eiweiß pro Tag, Schnell-Erfassung mit Vorlagen, Körpergewicht,
 * Hinweis "mehr essen", wenn das Gewicht 2 Wochen nicht steigt.
 * Nutzt Helfer aus store.js und app.js (esc, fmt, parseNum, toast, render, App).
 */

function num(n) {
  return Math.round(n).toLocaleString('de-DE');
}

function newId() {
  return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const Nutrition = {
  // Standard-Vorlagen einmalig übernehmen
  seed() {
    if (Store.data.templatesSeeded) return;
    const have = new Set(Store.data.foodTemplates.map(t => t.id));
    DEFAULT_FOODS.forEach(f => { if (!have.has(f.id)) Store.data.foodTemplates.push(Object.assign({}, f)); });
    Store.data.templatesSeeded = true;
    Store.save();
  },

  entries(key) {
    return Store.data.nutrition[key] || [];
  },

  totals(key) {
    return this.entries(key).reduce((t, e) => ({ kcal: t.kcal + (e.kcal || 0), protein: t.protein + (e.protein || 0) }),
      { kcal: 0, protein: 0 });
  },

  // Durchschnitt der letzten 7 Tage (nur Tage mit Einträgen, ohne heute)
  weekAverage(key) {
    let sum = 0, days = 0;
    for (let i = 1; i <= 7; i++) {
      const k = addDays(key, -i);
      if (this.entries(k).length) { sum += this.totals(k).kcal; days++; }
    }
    return days ? { kcal: sum / days, days } : null;
  },

  add(key, item) {
    if (!Store.data.nutrition[key]) Store.data.nutrition[key] = [];
    Store.data.nutrition[key].push({
      name: item.name, kcal: item.kcal || 0, protein: item.protein || 0, time: nowTime()
    });
    Store.save();
  },

  /* ---------- Körpergewicht ---------- */

  weights() {
    return Store.data.bodyWeight.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  },

  saveWeight(key, kg) {
    Store.data.bodyWeight = Store.data.bodyWeight.filter(w => w.date !== key);
    Store.data.bodyWeight.push({ date: key, kg });
    Store.save();
  },

  // Bewertung der Zunahme: vergleicht den letzten Wert mit einem Wert von vor mind. 14 Tagen
  weightAdvice() {
    const list = this.weights();
    if (list.length < 2) return { status: 'few' };
    const last = list[list.length - 1];
    const older = list.filter(w => daysBetween(w.date, last.date) >= 14);
    if (!older.length) return { status: 'few', last };
    const ref = older[older.length - 1];
    const weeks = daysBetween(ref.date, last.date) / 7;
    const perWeek = (last.kg - ref.kg) / weeks;
    let status = 'ok';
    if (perWeek < WEIGHT_GAIN_TARGET.min * 0.6) status = 'stall';
    else if (perWeek > WEIGHT_GAIN_TARGET.max * 1.6) status = 'fast';
    return { status, perWeek, last, ref };
  },

  /* ---------- Ansicht ---------- */

  render() {
    const key = App.date;
    const s = Store.data.settings;
    const t = this.totals(key);
    const isToday = key === todayKey();
    const kPct = Math.min(100, t.kcal / s.kcalGoal * 100);
    const pPct = Math.min(100, t.protein / s.proteinGoal * 100);
    const kLeft = s.kcalGoal - t.kcal;
    const pLeft = s.proteinGoal - t.protein;
    const avg = this.weekAverage(key);

    let html = `
      <header class="head">
        <div class="head-date">
          <div>
            <div class="sub">Essen · ${isToday ? 'Heute' : 'anderer Tag'}</div>
            <h1>${esc(longDate(key))}</h1>
          </div>
          <div class="daynav">
            <button class="iconbtn" data-act="prev" aria-label="Tag zurück">‹</button>
            <button class="iconbtn" data-act="next" aria-label="Tag vor">›</button>
          </div>
        </div>
        ${!isToday ? '<div class="badges"><button class="badge" data-act="today" style="border:0">↩ zu heute</button></div>' : ''}
      </header>

      <div class="card">
        <div class="meter">
          <div class="meter-head"><span>Kalorien</span><span><b>${num(t.kcal)}</b> / ${num(s.kcalGoal)} kcal</span></div>
          <div class="progress"><div style="width:${kPct}%"></div></div>
        </div>
        <div class="meter">
          <div class="meter-head"><span>Eiweiß</span><span><b>${num(t.protein)}</b> / ${num(s.proteinGoal)} g</span></div>
          <div class="progress"><div style="width:${pPct}%"></div></div>
        </div>
        <p class="hint">${kLeft > 0 ? `Noch <b>${num(kLeft)} kcal</b>` : 'Kalorienziel erreicht 🎉'}${pLeft > 0 ? ` · noch <b>${num(pLeft)} g Eiweiß</b>` : ' · Eiweißziel erreicht'}
          ${avg ? `<br>Ø letzte 7 Tage: ${num(avg.kcal)} kcal (${avg.days} Tage erfasst)` : ''}</p>
      </div>

      ${this.adviceCard()}

      <div class="card">
        <div class="card-head"><h2>Schnell eintragen</h2></div>
        <div class="food-grid">
          ${Store.data.foodTemplates.map(f => `
            <button class="food-btn" data-act="food-add" data-id="${esc(f.id)}">
              <span class="food-name">${esc(f.name)}</span>
              <span class="food-val">${num(f.kcal)} kcal · ${num(f.protein)} g</span>
            </button>`).join('')}
        </div>
        ${Store.data.foodTemplates.length ? '' : '<p class="hint">Noch keine Vorlagen. Unten eigene anlegen.</p>'}
      </div>

      ${this.listCard(key)}
      ${this.customCard()}
      ${this.weightCard(key)}
      ${this.templatesCard()}`;
    return html;
  },

  listCard(key) {
    const list = this.entries(key);
    if (!list.length) {
      return `<div class="card"><div class="card-head"><h2>Gegessen</h2></div>
        <p class="hint">Noch nichts eingetragen. Tipp oben auf eine Vorlage.</p></div>`;
    }
    return `
      <div class="card">
        <div class="card-head"><h2>Gegessen</h2><span class="target">${list.length} Einträge</span></div>
        <ul class="entries">
          ${list.map((e, i) => `
            <li>
              <span class="e-time">${esc(e.time || '')}</span>
              <span class="e-name">${esc(e.name)}</span>
              <span class="e-val">${num(e.kcal)} kcal<br>${num(e.protein)} g</span>
              <button class="e-del" data-act="food-del" data-i="${i}" aria-label="${esc(e.name)} löschen">✕</button>
            </li>`).join('')}
        </ul>
      </div>`;
  },

  customCard() {
    return `
      <div class="card">
        <div class="card-head"><h2>Eigener Eintrag</h2></div>
        <div class="custom">
          <input id="food-name" type="text" placeholder="Was? z. B. Nudeln mit Hack" autocomplete="off">
          <div class="custom-row">
            <label class="field"><input id="food-kcal" type="text" inputmode="numeric" placeholder="0"><span class="unit">kcal</span></label>
            <label class="field"><input id="food-protein" type="text" inputmode="numeric" placeholder="0"><span class="unit">g Eiw.</span></label>
          </div>
          <label class="tick"><input id="food-save" type="checkbox"> Auch als Vorlage speichern</label>
          <button class="btn" data-act="food-custom">Eintragen</button>
        </div>
      </div>`;
  },

  weightCard(key) {
    const list = this.weights();
    const onDay = list.find(w => w.date === key);
    const last = list[list.length - 1];
    const recent = list.slice(-5).reverse();
    return `
      <div class="card">
        <div class="card-head"><h2>Körpergewicht</h2><span class="target">1× pro Woche</span></div>
        <p class="hint">Am besten immer am gleichen Tag morgens, nach dem Klo, vor dem Essen.</p>
        <div class="custom-row" style="margin-top:10px">
          <label class="field"><input id="bw-kg" type="text" inputmode="decimal"
            value="${onDay ? esc(fmt(onDay.kg)) : ''}" placeholder="${last ? esc(fmt(last.kg)) : '68'}"><span class="unit">kg</span></label>
          <button class="btn" style="margin:0" data-act="bw-save">${onDay ? 'Ändern' : 'Speichern'}</button>
        </div>
        ${recent.length ? `<ul class="entries" style="margin-top:8px">
          ${recent.map(w => `<li><span class="e-time">${esc(shortDate(w.date))}</span><span class="e-name">${fmt(w.kg)} kg</span>
            <button class="e-del" data-act="bw-del" data-date="${w.date}" aria-label="Gewicht löschen">✕</button></li>`).join('')}
        </ul>` : ''}
      </div>`;
  },

  adviceCard() {
    const a = this.weightAdvice();
    if (a.status === 'few') return '';
    const pw = `${a.perWeek >= 0 ? '+' : ''}${fmt(Math.round(a.perWeek * 100) / 100)} kg pro Woche`;
    if (a.status === 'stall') {
      return `<div class="prog"><span class="prog-ico">!</span><div>
        <b>Gewicht steigt kaum (${pw}).</b> Iss jeden Tag ca. 300 kcal mehr,
        z. B. zusätzlich Skyr + Nüsse oder einen halben Shake.
        <span class="prog-why">Ziel: +${fmt(WEIGHT_GAIN_TARGET.min)} bis +${fmt(WEIGHT_GAIN_TARGET.max)} kg pro Woche. Verglichen mit ${esc(shortDate(a.ref.date))}</span></div></div>`;
    }
    if (a.status === 'fast') {
      return `<div class="prog"><span class="prog-ico">i</span><div>
        Du nimmst schneller zu als geplant (${pw}). Das ist okay, aber 200 kcal weniger halten es eher bei Muskeln statt Fett.
        <span class="prog-why">Verglichen mit ${esc(shortDate(a.ref.date))}</span></div></div>`;
    }
    return `<div class="prog"><span class="prog-ico">✓</span><div>Zunahme im Plan: <b>${pw}</b>.
      <span class="prog-why">Verglichen mit ${esc(shortDate(a.ref.date))}</span></div></div>`;
  },

  templatesCard() {
    if (!App.foodEdit) {
      return `<button class="btn secondary" data-act="food-edit">Vorlagen bearbeiten</button>`;
    }
    return `
      <div class="card">
        <div class="card-head"><h2>Vorlagen bearbeiten</h2></div>
        <p class="hint">Änderungen werden sofort gespeichert.</p>
        ${Store.data.foodTemplates.map(f => `
          <div class="tpl-row">
            <input type="text" value="${esc(f.name)}" data-tpl="${esc(f.id)}" data-key="name" aria-label="Name">
            <div class="custom-row">
              <label class="field"><input type="text" inputmode="numeric" value="${esc(f.kcal)}" data-tpl="${esc(f.id)}" data-key="kcal"><span class="unit">kcal</span></label>
              <label class="field"><input type="text" inputmode="numeric" value="${esc(f.protein)}" data-tpl="${esc(f.id)}" data-key="protein"><span class="unit">g Eiw.</span></label>
              <button class="e-del" data-act="food-tpl-del" data-id="${esc(f.id)}" aria-label="Vorlage löschen">✕</button>
            </div>
          </div>`).join('')}
        <button class="btn secondary" data-act="food-edit">Fertig</button>
      </div>`;
  },

  /* ---------- Aktionen ---------- */

  click(act, t) {
    const key = App.date;
    if (act === 'food-add') {
      const f = Store.data.foodTemplates.find(x => x.id === t.dataset.id);
      if (!f) return true;
      this.add(key, f);
      toast(`${f.name} eingetragen`);
      render();
    } else if (act === 'food-del') {
      const list = this.entries(key);
      const e = list[Number(t.dataset.i)];
      if (e && confirm(`„${e.name}“ löschen?`)) {
        list.splice(Number(t.dataset.i), 1);
        Store.save();
        render();
      }
    } else if (act === 'food-custom') {
      const name = $('#food-name').value.trim() || 'Eintrag';
      const kcal = parseNum($('#food-kcal').value) || 0;
      const protein = parseNum($('#food-protein').value) || 0;
      if (!kcal && !protein) { toast('Bitte kcal oder Eiweiß eingeben'); return true; }
      this.add(key, { name, kcal, protein });
      if ($('#food-save').checked) {
        Store.data.foodTemplates.push({ id: newId(), name, kcal, protein, note: '' });
        Store.save();
      }
      toast(`${name} eingetragen`);
      render();
    } else if (act === 'food-edit') {
      App.foodEdit = !App.foodEdit;
      render();
    } else if (act === 'food-tpl-del') {
      const f = Store.data.foodTemplates.find(x => x.id === t.dataset.id);
      if (f && confirm(`Vorlage „${f.name}“ löschen? Bereits eingetragenes Essen bleibt.`)) {
        Store.data.foodTemplates = Store.data.foodTemplates.filter(x => x.id !== f.id);
        Store.save();
        render();
      }
    } else if (act === 'bw-save') {
      const kg = parseNum($('#bw-kg').value);
      if (kg === null || kg < 30 || kg > 250) { toast('Bitte Gewicht in kg eingeben'); return true; }
      this.saveWeight(key, kg);
      toast('Gewicht gespeichert');
      render();
    } else if (act === 'bw-del') {
      if (confirm('Diesen Gewichtseintrag löschen?')) {
        Store.data.bodyWeight = Store.data.bodyWeight.filter(w => w.date !== t.dataset.date);
        Store.save();
        render();
      }
    } else {
      return false;
    }
    return true;
  },

  change(t) {
    if (!t.dataset.tpl) return false;
    const f = Store.data.foodTemplates.find(x => x.id === t.dataset.tpl);
    if (!f) return true;
    if (t.dataset.key === 'name') {
      f.name = t.value.trim() || f.name;
    } else {
      const n = parseNum(t.value);
      if (n !== null && n >= 0) f[t.dataset.key] = n;
    }
    Store.save();
    toast('Vorlage gespeichert');
    return true;
  }
};
