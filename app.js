'use strict';

/* ---------- Konstanten ---------- */

const STORAGE_KEY = 'habit-tracker-v1';
// Diese Habits sind immer da und können nicht entfernt werden.
const CORE = ['morgen', 'besvakit', 'kuran'];
const DEFAULT_HABITS = [
  { id: 'morgen', name: 'Morgenroutine', type: 'x', pts: 10 },
  { id: 'besvakit', name: 'Beş Vakit', type: 'xk', pts: 15, ptsK: 10 },
  { id: 'kuran', name: 'Kuran-ı Kerim', type: 'x', pts: 5 },
  { id: 'liegestuetze', name: '60 Liegestütze', type: 'x', pts: 5 },
  { id: 'situps', name: '20 Sit-Ups', type: 'x', pts: 5 },
  { id: 'yoga', name: 'Yoga', type: 'x', pts: 10 },
];
const WD = ['SO', 'MO', 'DI', 'MI', 'DO', 'FR', 'SA'];
const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MON_SHORT = ['JAN', 'FEB', 'MRZ', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];
const ROW_H = 36;   // Zeilenhöhe im Monatsblatt (muss zu styles.css passen)
const CHART_W = 72; // Breite der Kurven-Spalte

// Handgezeichnet wirkendes X
const X_SVG = '<svg class="x" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5c4 4.6 9.5 10.8 14 15.2M18.6 4.2C13.8 9 9 14 5.3 19.6"/></svg>';

/* ---------- Daten ---------- */

let db = load();

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (d && d.version === 1) return d;
  } catch { /* leer */ }
  return { version: 1, months: {}, entries: {} };
}
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); }

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ymOf = (s) => s.slice(0, 7);
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const todayStr = () => ymd(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const addMonths = (ym, n) => { const d = parse(ym + '-01'); d.setMonth(d.getMonth() + n); return ymd(d).slice(0, 7); };
const monthLabel = (ym) => { const d = parse(ym + '-01'); return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Habits eines Monats: gespeichert, sonst vom nächsten früheren Monat geerbt
// (gibt es keinen, vom nächsten späteren, sonst die Standard-Habits).
function monthHabits(ym) {
  if (db.months[ym]) return db.months[ym].habits;
  const keys = Object.keys(db.months).sort();
  const src = keys.filter((k) => k < ym).pop() || keys.find((k) => k > ym);
  return src ? db.months[src].habits : DEFAULT_HABITS;
}
function ensureMonth(ym) {
  if (!db.months[ym]) db.months[ym] = { habits: structuredClone(monthHabits(ym)) };
  return db.months[ym].habits;
}

const getVal = (date, id) => db.entries[date]?.[id] || '';
function setVal(date, id, v) {
  ensureMonth(ymOf(date));
  const e = db.entries[date] || (db.entries[date] = {});
  if (v) e[id] = v; else delete e[id];
  if (!Object.keys(e).length) delete db.entries[date];
  save();
}
const nextVal = (h, v) => (h.type === 'xk' ? (v === '' ? 'X' : v === 'X' ? 'K' : '') : (v ? '' : 'X'));
const habitPts = (h, v) => (v === 'X' ? h.pts : v === 'K' ? (h.ptsK || 0) : 0);
const dayScore = (date) => monthHabits(ymOf(date)).reduce((s, h) => s + habitPts(h, getVal(date, h.id)), 0);
const maxScore = (ym) => monthHabits(ym).reduce((s, h) => s + h.pts, 0);
function isPerfect(date) {
  const hs = monthHabits(ymOf(date));
  return hs.length > 0 && hs.every((h) => getVal(date, h.id) === 'X');
}

/* ---------- Zustand ---------- */

const state = {
  view: 'today',
  date: todayStr(),
  month: todayStr().slice(0, 7),
  setMonth: todayStr().slice(0, 7),
};

/* ---------- Heute ---------- */

function renderToday() {
  const d = state.date;
  const date = parse(d);
  const ym = ymOf(d);
  const hs = monthHabits(ym);
  const score = dayScore(d);
  const max = maxScore(ym);
  const perfect = isPerfect(d);
  const today = todayStr();
  const done = hs.filter((h) => getVal(d, h.id)).length;
  return `
    <header class="day-head">
      <button class="nav" data-act="day-prev" aria-label="Vorheriger Tag">‹</button>
      <div class="day-title">
        <div class="wd">${d === today ? 'Heute' : WD_LONG[date.getDay()]}</div>
        <div class="dt">${date.getDate()}. ${MONTHS[date.getMonth()]} ${date.getFullYear()}</div>
      </div>
      <button class="nav" data-act="day-next" aria-label="Nächster Tag" ${d >= today ? 'disabled' : ''}>›</button>
    </header>
    ${d !== today ? '<button class="link center" data-act="day-today">Zurück zu heute</button>' : ''}
    <section class="score ${perfect ? 'perfect' : ''}">
      <div class="score-num"><span>${score}</span> / ${max} Punkte</div>
      <div class="bar"><i style="width:${max ? (score / max) * 100 : 0}%"></i></div>
      <div class="score-msg">${perfect ? '★ Alle Habits erledigt!' : `${done} von ${hs.length} erledigt`}</div>
    </section>
    <ul class="cards">${hs.map((h) => card(h, d)).join('')}</ul>`;
}

function card(h, d) {
  const v = getVal(d, h.id);
  if (h.type === 'xk') {
    const opts = [
      ['X', 'Pünktlich', h.pts],
      ['K', 'Kaza', h.ptsK],
      ['', 'Nicht', 0],
    ];
    return `<li class="card xk ${v ? 'done' : ''}">
      <div class="card-main"><div class="name">${esc(h.name)}</div><div class="pts">X = ${h.pts} · K = ${h.ptsK} Punkte</div></div>
      <div class="seg">${opts.map(([val, lab, p]) => `
        <button class="${v === val ? 'on' : ''}" data-act="set" data-h="${h.id}" data-v="${val}">
          <b>${val === 'X' ? X_SVG : val || '–'}</b><small>${lab}${p ? ` · ${p}` : ''}</small>
        </button>`).join('')}
      </div>
    </li>`;
  }
  return `<li><button class="card ${v ? 'done' : ''}" data-act="toggle" data-h="${h.id}">
      <div class="card-main"><div class="name">${esc(h.name)}</div><div class="pts">${h.pts} Punkte</div></div>
      <div class="mark">${v ? X_SVG : ''}</div>
    </button></li>`;
}

/* ---------- Monatsblatt ---------- */

function renderMonth() {
  const ym = state.month;
  const [y, m] = ym.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const hs = monthHabits(ym);
  const max = maxScore(ym) || 1;
  const today = todayStr();
  const tpl = `50px repeat(${hs.length}, minmax(30px, 1fr)) 32px ${CHART_W}px`;

  let total = 0, perfectDays = 0, counted = 0;
  const pts = [];
  const rows = [];
  for (let i = 1; i <= days; i++) {
    const ds = `${ym}-${pad(i)}`;
    const dow = parse(ds).getDay();
    const future = ds > today;
    const score = dayScore(ds);
    const perfect = isPerfect(ds);
    if (!future) {
      total += score; counted++;
      if (perfect) perfectDays++;
      pts.push([6 + (score / max) * (CHART_W - 12), (i - 0.5) * ROW_H]);
    }
    const cls = ['row', perfect && 'perfect', ds === today && 'today', dow === 0 && 'sun', future && 'future'].filter(Boolean).join(' ');
    rows.push(`<div class="${cls}">
      <button class="dlabel" data-act="open-day" data-d="${ds}"><b>${i}</b> ${WD[dow]}</button>
      ${hs.map((h) => {
        const v = getVal(ds, h.id);
        return `<button class="cell" data-act="cell" data-d="${ds}" data-h="${h.id}" ${future ? 'disabled' : ''}>${v === 'X' ? X_SVG : v === 'K' ? '<span class="k">K</span>' : ''}</button>`;
      }).join('')}
      <div class="sum">${future ? '' : score}</div>
      <div></div>
    </div>`);
  }

  const chart = `<svg class="chart" width="${CHART_W}" height="${days * ROW_H}" viewBox="0 0 ${CHART_W} ${days * ROW_H}">
      ${pts.length > 1 ? `<polyline points="${pts.map((p) => p.join(',')).join(' ')}"/>` : ''}
      ${pts.map(([x, yy]) => `<circle cx="${x}" cy="${yy}" r="4"/>`).join('')}
    </svg>`;

  return `
    <header class="month-head">
      <button class="nav" data-act="month-prev" aria-label="Vorheriger Monat">‹</button>
      <div class="month-box">${MON_SHORT[m - 1]} ${y}</div>
      <button class="nav" data-act="month-next" aria-label="Nächster Monat">›</button>
    </header>
    <div class="month-stats">
      <span><b>${total}</b> Punkte</span>
      <span><b>${counted ? Math.round(total / counted) : 0}</b> Ø pro Tag</span>
      <span><b>${perfectDays}</b> perfekte${perfectDays === 1 ? 'r Tag' : ' Tage'}</span>
    </div>
    <div class="sheet-wrap">
      <div class="sheet" style="--tpl:${tpl}">
        <div class="row head">
          <div></div>
          ${hs.map((h) => `<div class="hcell"><span class="hname">${esc(h.name)}</span><sup>${h.type === 'xk' ? `${h.pts}/${h.ptsK}` : h.pts}</sup></div>`).join('')}
          <div class="hcell"><span class="hname muted">Punkte</span></div>
          <div class="hcell chart-h"><span class="muted">0 – ${max}</span></div>
        </div>
        <div class="body">${rows.join('')}${chart}</div>
      </div>
    </div>
    <button class="link center" data-act="edit-month">Habits für ${monthLabel(ym)} bearbeiten</button>`;
}

/* ---------- Einstellungen ---------- */

function renderSettings() {
  const ym = state.setMonth;
  const hs = monthHabits(ym);
  const stored = !!db.months[ym];
  return `
    <h1>Einstellungen</h1>
    <section class="panel">
      <h2>Habits</h2>
      <div class="month-pick">
        <button class="nav sm" data-act="set-prev">‹</button>
        <b>${monthLabel(ym)}</b>
        <button class="nav sm" data-act="set-next">›</button>
      </div>
      <p class="hint">${stored ? 'Diese Habits gelten für diesen Monat.' : 'Dieser Monat übernimmt die Habits automatisch. Sobald du hier etwas änderst, gilt die Liste fest für diesen Monat.'}
      Neue Monate übernehmen die Habits des Vormonats.</p>
      <ul class="hedit">
        ${hs.map((h, i) => `
          <li>
            <div class="order">
              <button data-act="h-up" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben">▲</button>
              <button data-act="h-down" data-i="${i}" ${i === hs.length - 1 ? 'disabled' : ''} aria-label="Nach unten">▼</button>
            </div>
            <input class="hn" data-f="name" data-i="${i}" value="${esc(h.name)}" aria-label="Name">
            <label class="pt">${h.type === 'xk' ? 'X' : 'Pkt'}<input type="number" min="0" inputmode="numeric" data-f="pts" data-i="${i}" value="${h.pts}"></label>
            ${h.type === 'xk' ? `<label class="pt">K<input type="number" min="0" inputmode="numeric" data-f="ptsK" data-i="${i}" value="${h.ptsK}"></label>` : ''}
            ${CORE.includes(h.id)
              ? '<span class="lock" title="Fester Habit">🔒</span>'
              : `<button class="del" data-act="h-del" data-i="${i}" aria-label="Entfernen">✕</button>`}
          </li>`).join('')}
      </ul>
      <form class="hadd" data-form="add">
        <input name="name" placeholder="Neuer Habit" required>
        <input name="pts" type="number" min="0" inputmode="numeric" value="5" aria-label="Punkte">
        <button type="submit">Hinzufügen</button>
      </form>
    </section>
    <section class="panel">
      <h2>Daten</h2>
      <p class="hint">Deine Daten liegen nur auf diesem Gerät. Exportiere regelmäßig ein Backup.</p>
      <div class="btns">
        <button data-act="export">Backup exportieren</button>
        <button data-act="import" data-mode="merge">Daten hinzufügen</button>
        <button data-act="import" data-mode="replace" class="secondary">Backup wiederherstellen</button>
      </div>
      <p class="hint"><b>Daten hinzufügen</b> übernimmt Monate aus einer Datei (z. B. aus deinem Journal) und lässt alles andere unverändert.
      <b>Backup wiederherstellen</b> ersetzt alle Daten auf diesem Gerät.</p>
    </section>`;
}

function editHabits(fn) {
  const hs = ensureMonth(state.setMonth);
  fn(hs);
  save();
  render();
}

function slug(name) {
  const base = name.toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'habit';
  return `${base}-${Date.now().toString(36)}`;
}

// Gibt es einen Habit gleichen Namens schon in einem anderen Monat, wird dessen ID
// wiederverwendet, damit er über Monate hinweg derselbe Habit bleibt.
function findHabitIdByName(name) {
  const n = name.trim().toLowerCase();
  for (const m of [{ habits: DEFAULT_HABITS }, ...Object.values(db.months)]) {
    const h = m.habits.find((x) => x.name.trim().toLowerCase() === n);
    if (h) return h;
  }
  return null;
}

/* ---------- Export / Import ---------- */

function exportData() {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `habits-backup-${todayStr()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

let importMode = 'merge';

document.getElementById('importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
    if (data.version !== 1 || typeof data.months !== 'object' || typeof data.entries !== 'object') throw new Error();
  } catch {
    alert('Diese Datei ist keine gültige Habit-Datei.');
    return;
  }
  if (importMode === 'replace') {
    if (!confirm('Backup wiederherstellen? Alle aktuellen Daten auf diesem Gerät werden ersetzt.')) return;
    db = data;
  } else {
    // Zusammenführen: Nur die Tage aus der Datei werden ersetzt (ein leerer Tag in der Datei
    // leert den Tag). Habits eines Monats kommen nur aus der Datei, wenn der Monat auf diesem
    // Gerät noch keine eigenen Habits hat. Alles andere bleibt unverändert.
    const days = Object.keys(data.entries).sort();
    const months = [...new Set(days.map(ymOf))];
    const fmt = (d) => { const x = parse(d); return `${x.getDate()}. ${MONTHS[x.getMonth()]} ${x.getFullYear()}`; };
    const range = days.length ? `${fmt(days[0])} bis ${fmt(days[days.length - 1])}` : 'keine Tage';
    if (!confirm(`${days.length} Tage aus ${months.length} Monat(en) hinzufügen?\n\n${range}\n\nVorhandene Einträge an genau diesen Tagen werden durch die Datei ersetzt, alle anderen Tage bleiben unverändert.`)) return;
    for (const [ym, m] of Object.entries(data.months)) if (!db.months[ym]) db.months[ym] = m;
    for (const d of days) {
      const e = data.entries[d];
      if (e && Object.keys(e).length) db.entries[d] = e; else delete db.entries[d];
    }
  }
  save();
  render();
});

/* ---------- Rendering & Events ---------- */

const app = document.getElementById('app');

function render() {
  app.className = `view-${state.view}`;
  app.innerHTML = state.view === 'today' ? renderToday() : state.view === 'month' ? renderMonth() : renderSettings();
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.view === state.view));
  if (state.view === 'month' && state.scrollToday) {
    state.scrollToday = false;
    app.querySelector('.row.today')?.scrollIntoView({ block: 'center' });
  }
}

const buzz = () => navigator.vibrate?.(12);

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const { act } = b.dataset;
  switch (act) {
    case 'view':
      state.view = b.dataset.view;
      if (state.view === 'month') state.scrollToday = true;
      window.scrollTo(0, 0);
      break;
    case 'day-prev': state.date = addDays(state.date, -1); break;
    case 'day-next': if (state.date < todayStr()) state.date = addDays(state.date, 1); break;
    case 'day-today': state.date = todayStr(); break;
    case 'toggle': {
      const h = monthHabits(ymOf(state.date)).find((x) => x.id === b.dataset.h);
      setVal(state.date, h.id, nextVal(h, getVal(state.date, h.id)));
      buzz();
      break;
    }
    case 'set': setVal(state.date, b.dataset.h, b.dataset.v); buzz(); break;
    case 'cell': {
      const ds = b.dataset.d;
      const h = monthHabits(ymOf(ds)).find((x) => x.id === b.dataset.h);
      setVal(ds, h.id, nextVal(h, getVal(ds, h.id)));
      buzz();
      const y = window.scrollY;
      const sx = app.querySelector('.sheet-wrap')?.scrollLeft || 0;
      render();
      window.scrollTo(0, y);
      const w = app.querySelector('.sheet-wrap'); if (w) w.scrollLeft = sx;
      return;
    }
    case 'open-day': state.date = b.dataset.d; state.view = 'today'; window.scrollTo(0, 0); break;
    case 'month-prev': state.month = addMonths(state.month, -1); break;
    case 'month-next': state.month = addMonths(state.month, 1); break;
    case 'edit-month': state.setMonth = state.month; state.view = 'settings'; window.scrollTo(0, 0); break;
    case 'set-prev': state.setMonth = addMonths(state.setMonth, -1); break;
    case 'set-next': state.setMonth = addMonths(state.setMonth, 1); break;
    case 'h-up': case 'h-down': {
      const i = +b.dataset.i, j = act === 'h-up' ? i - 1 : i + 1;
      editHabits((hs) => { [hs[i], hs[j]] = [hs[j], hs[i]]; });
      return;
    }
    case 'h-del': {
      const h = monthHabits(state.setMonth)[+b.dataset.i];
      if (!confirm(`„${h.name}“ aus ${monthLabel(state.setMonth)} entfernen?`)) return;
      editHabits((hs) => hs.splice(+b.dataset.i, 1));
      return;
    }
    case 'export': exportData(); return;
    case 'import': importMode = b.dataset.mode; document.getElementById('importFile').click(); return;
    default: return;
  }
  render();
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (!el.dataset.f) return;
  const i = +el.dataset.i, f = el.dataset.f;
  editHabits((hs) => {
    if (f === 'name') hs[i].name = el.value.trim() || hs[i].name;
    else hs[i][f] = Math.max(0, parseInt(el.value, 10) || 0);
  });
});

document.addEventListener('submit', (e) => {
  if (e.target.dataset.form !== 'add') return;
  e.preventDefault();
  const fd = new FormData(e.target);
  const name = String(fd.get('name')).trim();
  if (!name) return;
  const pts = Math.max(0, parseInt(fd.get('pts'), 10) || 0);
  const known = findHabitIdByName(name);
  editHabits((hs) => {
    if (known && hs.some((h) => h.id === known.id)) { alert('Dieser Habit ist in diesem Monat schon vorhanden.'); return; }
    hs.push({ id: known ? known.id : slug(name), name, type: 'x', pts });
  });
});

// Beim Zurückkehren in die App (z. B. am nächsten Morgen) auf den neuen Tag springen.
let lastToday = todayStr();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const t = todayStr();
  if (t !== lastToday) {
    if (state.date === lastToday) state.date = t;
    lastToday = t;
    render();
  }
});

render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.();
