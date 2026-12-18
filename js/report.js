/*
 * Wochenbericht für die KI: fasst eine Woche (Mo–So) als Text zusammen.
 * Der Text wird kopiert/geteilt und in Claude oder ChatGPT eingefügt,
 * die KI schlägt dann Anpassungen für js/plan.js vor.
 */

const Report = {
  // Standard: am Sonntag die laufende Woche, sonst die letzte abgeschlossene
  defaultWeek() {
    const today = todayKey();
    const mon = mondayOf(today);
    return parseKey(today).getDay() === 0 ? mon : addDays(mon, -7);
  },

  note(mon) {
    return (Store.data.weekNotes || {})[mon] || '';
  },

  setNote(mon, text) {
    if (!Store.data.weekNotes) Store.data.weekNotes = {};
    if (text.trim()) Store.data.weekNotes[mon] = text;
    else delete Store.data.weekNotes[mon];
    Store.save();
  },

  // Sätze einer Übung als Klartext, z. B. "8 kg × 12, 12, 11 (Mit Band)"
  setsText(exId, entry) {
    const ex = PLAN.exercises[exId];
    const sets = (entry.sets || []).filter(s => s && s.done);
    if (!sets.length) return null;
    let txt;
    if (ex.kind === 'weight') {
      const ws = [...new Set(sets.map(s => s.w))];
      txt = ws.length === 1
        ? `${ws[0] != null ? fmt(ws[0]) + ' kg' : 'ohne kg'} × ${sets.map(s => fmt(s.r)).join(', ')}`
        : sets.map(s => `${s.w != null ? fmt(s.w) : '?'} kg × ${fmt(s.r)}`).join(', ');
    } else if (ex.kind === 'time') {
      txt = sets.map(s => `${fmt(s.r)} s`).join(', ');
    } else if (ex.kind === 'cardio') {
      txt = `${fmt(sets[0].r)} min`;
    } else if (ex.kind === 'check') {
      txt = 'erledigt';
    } else {
      txt = sets.map(s => fmt(s.r)).join(', ') + ' Wdh.';
    }
    if (entry.variant) txt += ` (${entry.variant})`;
    return txt;
  },

  // Bester Satz: höchstes Gewicht, dann meiste Wdh.
  best(entry) {
    const sets = (entry.sets || []).filter(s => s && s.done);
    if (!sets.length) return null;
    return sets.reduce((b, s) => ((s.w || 0) > (b.w || 0) || ((s.w || 0) === (b.w || 0) && (s.r || 0) > (b.r || 0)) ? s : b));
  },

  build(mon) {
    const sun = addDays(mon, 6);
    const s = Store.data.settings;
    const today = todayKey();
    const info0 = dayInfo(mon);
    const L = [];

    L.push(`# Trainings-Wochenbericht ${info0.before ? '(vor Planstart)' : 'Woche ' + info0.week}`);
    L.push(`${shortDate(mon)} – ${shortDate(sun)}${parseKey(sun).getFullYear()}`);
    L.push('');
    L.push('Kontext: Muskelaufbau/Zunehmen, untrainiert, Training zu Hause mit Kurzhanteln, Klimmzugstange, Band, Ergometer.');
    L.push(`Plan: Mo/Mi/Fr Kraft A/B im Wechsel, Di Ergo+Mobility, Do Mobility+Core, Sa Ergo, So Pause. Ziele: ${num(s.kcalGoal)} kcal, ${num(s.proteinGoal)} g Eiweiß, +0,25–0,5 kg/Woche.`);
    L.push(`Griffgewicht ${fmt(s.gripWeight)} kg; mögliche Gewichte pro Hantel (2 Hanteln): ${plateOptions(2).map(o => fmt(o.total)).join(', ')} kg; (1 Hantel): ${plateOptions(1).map(o => fmt(o.total)).join(', ')} kg.`);

    // ---------- Training ----------
    L.push('');
    L.push('## Training');
    let planned = 0, done = 0;
    const weekEx = {}; // Übung -> Eintrag dieser Woche (letzter)

    for (let i = 0; i < 7; i++) {
      const key = addDays(mon, i);
      const info = dayInfo(key);
      const day = Store.data.workouts[key];
      const title = TYPE_TITLES[info.type] || info.type;
      const changed = day && day.override ? ` (statt ${TYPE_TITLES[info.planType]})` : '';

      if (info.type === 'rest' || info.type === 'before') {
        L.push(`- ${shortDate(key)} ${title}${changed}`);
        continue;
      }
      planned++;
      if (key > today) { L.push(`- ${shortDate(key)} ${title}: liegt in der Zukunft`); continue; }

      const [d, total] = dayProgress(info);
      let status;
      if (day && day.done) { status = d === total ? 'erledigt' : `als erledigt markiert (${d}/${total} Sätze)`; done++; }
      else if (d > 0) status = `teilweise (${d}/${total} Sätze)`;
      else status = key === today ? 'heute, noch offen' : 'NICHT gemacht';
      L.push(`- ${shortDate(key)} ${title}${changed}: ${status}`);

      if (!day) continue;
      if (isStrength(info.type)) {
        const w = day.warmup || [];
        L.push(`  - Aufwärmen: ${PLAN.warmup.filter((_, j) => w[j]).length}/${PLAN.warmup.length}`);
      }
      for (const id of exerciseIds(info.type)) {
        const e = day.ex && day.ex[id];
        const txt = e && this.setsText(id, e);
        L.push(`  - ${PLAN.exercises[id].name} [Ziel ${targetText(id, info)}]: ${txt || '–'}`);
        if (txt) weekEx[id] = e;
      }
    }
    L.push(`Einheiten erledigt: ${done} von ${planned} geplanten.`);

    // ---------- Vergleich mit vorher ----------
    const comp = [];
    for (const id of Object.keys(weekEx)) {
      const ex = PLAN.exercises[id];
      if (ex.kind !== 'weight' && ex.kind !== 'reps') continue;
      const before = lastEntry(id, mon);
      if (!before) continue;
      const a = this.best(before.entry), b = this.best(weekEx[id]);
      if (!a || !b) continue;
      const fa = ex.kind === 'weight' ? `${fmt(a.w || 0)} kg × ${fmt(a.r)}` : `${fmt(a.r)} Wdh.`;
      const fb = ex.kind === 'weight' ? `${fmt(b.w || 0)} kg × ${fmt(b.r)}` : `${fmt(b.r)} Wdh.`;
      if (fa !== fb) comp.push(`- ${ex.name}: bester Satz ${fa} → ${fb}`);
    }
    if (comp.length) {
      L.push('');
      L.push('## Veränderung zur Zeit davor');
      L.push(...comp);
    }

    // ---------- Offene Steigerungen ----------
    const next = { key: addDays(mon, 7) };
    const prog = [];
    const ids = new Set([...PLAN.sessions.A.exercises, ...PLAN.sessions.B.exercises]);
    for (const id of ids) {
      const p = progression(id, next);
      if (!p) continue;
      const what = p.type === 'weight' ? `${fmt(p.from)} → ${fmt(p.weight)} kg`
        : p.type === 'variant' ? `nächste Variante: ${p.variant}` : p.text;
      prog.push(`- ${PLAN.exercises[id].name}: ${what}`);
    }
    if (prog.length) {
      L.push('');
      L.push('## Steigerung fällig (laut App)');
      L.push(...prog);
    }

    // ---------- Ernährung ----------
    L.push('');
    L.push('## Ernährung');
    let sumK = 0, sumP = 0, days = 0;
    for (let i = 0; i < 7; i++) {
      const key = addDays(mon, i);
      if (!Nutrition.entries(key).length) continue;
      const t = Nutrition.totals(key);
      sumK += t.kcal; sumP += t.protein; days++;
      L.push(`- ${shortDate(key)}: ${num(t.kcal)} kcal, ${num(t.protein)} g Eiweiß`);
    }
    if (days) {
      L.push(`Durchschnitt (${days} Tage erfasst): ${num(sumK / days)} kcal, ${num(sumP / days)} g Eiweiß (Ziel ${num(s.kcalGoal)} kcal / ${num(s.proteinGoal)} g).`);
    } else {
      L.push('Nichts erfasst.');
    }

    // ---------- Körpergewicht ----------
    L.push('');
    L.push('## Körpergewicht');
    const ws = Nutrition.weights();
    const inWeek = ws.filter(w => w.date >= mon && w.date <= sun);
    const recent = ws.filter(w => w.date <= sun).slice(-5);
    if (recent.length) {
      L.push(`Letzte Werte: ${recent.map(w => `${shortDate(w.date)} ${fmt(w.kg)} kg`).join(' · ')}`);
      const a = Nutrition.weightAdvice();
      if (a.status !== 'few') {
        const pw = `${a.perWeek >= 0 ? '+' : ''}${fmt(Math.round(a.perWeek * 100) / 100)} kg/Woche`;
        const label = { stall: 'stagniert', fast: 'schneller als geplant', ok: 'im Plan' }[a.status];
        L.push(`Trend (seit ${shortDate(a.ref.date)}): ${pw} – ${label}.`);
      }
      if (!inWeek.length) L.push('Diese Woche nicht gewogen.');
    } else {
      L.push('Noch nie gewogen.');
    }

    // ---------- Notiz ----------
    const note = this.note(mon).trim();
    L.push('');
    L.push('## Meine Notiz');
    L.push(note || '(keine)');

    L.push('');
    L.push('---');
    L.push('Bitte: Bewerte meine Woche kurz und schlag konkrete Anpassungen vor (Übungen, Sätze, Wiederholungen, Gewichte, Varianten, kcal). Achte auf meine Beschwerden (unterer Rücken, Schultern, Füße). Wenn du Zugriff auf das Projekt hast: Passe js/plan.js an und aktualisiere PROJECT.md.');

    return L.join('\n');
  },

  /* ---------- Ansicht ---------- */

  render() {
    const mon = App.reportWeek || this.defaultWeek();
    App.reportWeek = mon;
    const text = this.build(mon);
    const info = dayInfo(mon);
    return `
      <header class="head">
        <div class="head-date">
          <div>
            <div class="sub"><button class="linkbtn" data-act="report-back">‹ Zurück</button></div>
            <h1>Wochenbericht</h1>
          </div>
          <div class="daynav">
            <button class="iconbtn" data-act="report-prev" aria-label="Woche zurück">‹</button>
            <button class="iconbtn" data-act="report-next" aria-label="Woche vor">›</button>
          </div>
        </div>
        <div class="badges">
          <span class="badge accent">${info.before ? 'vor Planstart' : 'Woche ' + info.week}</span>
          <span class="badge">${esc(shortDate(mon))} – ${esc(shortDate(addDays(mon, 6)))}</span>
        </div>
      </header>

      <div class="card">
        <h2>Wie lief die Woche?</h2>
        <p class="hint">Schmerzen, Müdigkeit, was leicht/schwer war, Wünsche. Kommt mit in den Bericht.</p>
        <textarea id="report-note" class="note" rows="4" placeholder="z. B. Rudern war leicht, Schulter zwickt bei Flys, wenig geschlafen …">${esc(this.note(mon))}</textarea>
      </div>

      <button class="btn" data-act="report-copy">Bericht kopieren</button>
      ${navigator.share ? '<button class="btn secondary" data-act="report-share">Bericht teilen …</button>' : ''}
      <p class="hint" style="text-align:center">Dann in Claude oder ChatGPT einfügen und abschicken.</p>

      <div class="card">
        <div class="card-head"><h2>Vorschau</h2></div>
        <pre class="report" id="report-text">${esc(text)}</pre>
      </div>`;
  },

  async copy() {
    const text = this.build(App.reportWeek);
    try {
      await navigator.clipboard.writeText(text);
      toast('Bericht kopiert ✓');
    } catch (e) {
      // Ersatzweg für ältere Browser
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      toast(ok ? 'Bericht kopiert ✓' : 'Kopieren ging nicht – Text in der Vorschau markieren');
    }
  },

  async share() {
    try {
      await navigator.share({ title: 'Trainings-Wochenbericht', text: this.build(App.reportWeek) });
    } catch (e) { /* abgebrochen */ }
  },

  click(act) {
    if (act === 'report-open') {
      App.prevTab = App.tab;
      App.tab = 'report';
      App.reportWeek = this.defaultWeek();
      render();
      window.scrollTo(0, 0);
    } else if (act === 'report-back') {
      App.tab = App.prevTab || 'today';
      render();
    } else if (act === 'report-prev' || act === 'report-next') {
      App.reportWeek = addDays(App.reportWeek, act === 'report-prev' ? -7 : 7);
      render();
    } else if (act === 'report-copy') {
      this.copy();
    } else if (act === 'report-share') {
      this.share();
    } else {
      return false;
    }
    return true;
  },

  // Notiz beim Tippen speichern und Vorschau aktualisieren
  input(t) {
    if (t.id !== 'report-note') return false;
    this.setNote(App.reportWeek, t.value);
    const pre = $('#report-text');
    if (pre) pre.textContent = this.build(App.reportWeek);
    return true;
  }
};
