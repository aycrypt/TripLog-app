// TripLog - a small hash-routed prototype. Data lives in the browser (localStorage).
const $app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['May', 'June', 'July'];
const PLACES = ['Gas Azadi', 'Azadi Park', 'Azadi High School'];

const SEED = {
  logs: [
    { id: 'azadi-park', place: 'Azadi Park', rating: 5, date: '14/06/2026', text: 'Quiet and green. Great for a walk in the evening, and the lake view is lovely.' },
    { id: 'today-restaurant', place: 'Today Restaurant', rating: 4, date: '15/06/2026', text: 'Friendly staff and tasty food. Good for lunch, but it gets busy around noon.' },
  ],
  plans: [
    { id: 'p1', day: 'Thu 12', time: '9:00 – 5:30 pm', place: 'Peshmerga Park', note: 'Meet with the president of NYC and UKH' },
    { id: 'p2', day: 'Thu 12', time: '12:00 – 3:30 pm', place: 'Lunch at Daya Gawra', note: 'Catch up with the game development team' },
  ],
};
function load() { try { return JSON.parse(localStorage.getItem('triplog-v1')) || structuredClone(SEED); } catch (e) { return structuredClone(SEED); } }
function save() { try { localStorage.setItem('triplog-v1', JSON.stringify(data)); } catch (e) {} }
let data = load();
let ui = { month: 'June', day: 'Thu 12', query: '', draftLog: null, draftPlan: null, error: '' };
let timer = null, lastDepth = 0;

const ICON_STAR = '<svg class="star %C" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
const starRow = (n, big) => `<span class="stars${big ? ' big' : ''}" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5].map((i) => ICON_STAR.replace('%C', i <= n ? 'on' : '')).join('')}</span>`;
const today = () => { const d = new Date(); return [String(d.getDate()).padStart(2, '0'), String(d.getMonth() + 1).padStart(2, '0'), d.getFullYear()].join('/'); };
const monthOf = (dmy) => { const m = +dmy.split('/')[1]; return ['', '', '', '', '', 'May', 'June', 'July'][m] || null; };
function validDate(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s.trim()); if (!m) return false;
  const d = new Date(+m[3], +m[2] - 1, +m[1]); return d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1];
}

const DEPTH = { welcome: 0, logs: 1, plans: 1, search: 2, pick: 3, rate: 4, details: 5, saving: 6, added: 7, log: 2, create: 2, review: 3, 'plan-saving': 4, 'plan-added': 5 };
const nav = (page, active) => `<nav class="nav" aria-label="Main"><button data-go="logs" ${active === 'logs' ? 'aria-current="page"' : ''}>Logs</button><button data-go="plans" ${active === 'plans' ? 'aria-current="page"' : ''}>Plans</button></nav>`;
const topbar = (backTo) => `<div class="topbar"><button class="back-btn" data-go="${backTo}" aria-label="Back">‹ Back</button></div>`;

const views = {
  welcome: () => `<div class="scroll" style="display:flex;flex-direction:column;justify-content:center">
    <div class="hero"><h1>TripLog</h1><p>Remember every journey, plan the next one.</p></div>
    <p class="sub" style="margin-bottom:20px">Log and review the places you visit, and plan your next trip, all in one app.</p>
    <button class="btn primary" data-go="logs">Get started</button></div>`,

  logs: () => {
    const items = data.logs.filter((l) => monthOf(l.date) === ui.month);
    const chips = MONTHS.map((m) => `<button class="chip" aria-pressed="${m === ui.month}" data-month="${m}">${m}</button>`).join('');
    const body = items.length ? items.map((l) => `<button class="card" data-log="${esc(l.id)}"><div class="row"><div><h2>${esc(l.place)}</h2><p class="sub">${esc(l.date)}</p></div>${starRow(l.rating)}</div></button>`).join('')
      : `<div class="empty"><div class="ico" aria-hidden="true">🧭</div><h2>No logs in ${ui.month} yet</h2><p>Places you log will show up here, so you can look back on them.</p><button class="btn primary" data-go="search">Log a place</button></div>`;
    return `<div class="scroll"><h1>Your Logs</h1><p class="sub">Places you have visited</p><div class="chips" role="group" aria-label="Month">${chips}</div>${body}</div>
      <button class="fab" data-go="search" aria-label="Log a place">+</button>${nav('', 'logs')}`;
  },

  log: (id) => {
    const l = data.logs.find((x) => x.id === id); if (!l) return views.logs();
    return `${topbar('logs')}<div class="scroll"><h1>${esc(l.place)}</h1>
      <label>Rating</label>${starRow(l.rating, true)}
      <label>Description</label><textarea readonly aria-label="Description">${esc(l.text)}</textarea>
      <label>Date</label><input readonly value="${esc(l.date)}" aria-label="Date">
      <p class="readonly-note">Saved logs can only be viewed.</p></div>`;
  },

  search: () => `${topbar('logs')}<div class="scroll"><h1>Search place</h1><p class="sub search-hint">Which place would you like to log?</p>
    <label for="q">Place</label><input id="q" placeholder="e.g. Azadi" value="${esc(ui.query)}" autocomplete="off">
    <div class="actions"><button class="btn primary" data-go="pick">Search</button></div></div>`,

  pick: () => {
    const q = ui.query.trim().toLowerCase();
    const res = PLACES.filter((p) => !q || p.toLowerCase().includes(q));
    return `${topbar('search')}<div class="scroll"><h1>Pick place</h1><p class="sub" style="margin-bottom:16px">Choose the right place from the results</p>
      ${res.length ? res.map((p) => `<button class="card" data-pick="${esc(p)}"><h2>${esc(p)}</h2><p class="sub">Erbil</p></button>`).join('') : '<div class="empty"><h2>No matches</h2><p>Try a shorter name, like "Azadi".</p></div>'}</div>`;
  },

  rate: () => `${topbar('pick')}<div class="scroll"><h1>${esc(ui.draftLog.place)}</h1><p class="sub">How was it?</p>
    <div class="rate-row" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((i) => `<button class="star-btn" role="radio" aria-checked="${ui.draftLog.rating === i}" aria-label="${i} star${i > 1 ? 's' : ''}" data-star="${i}">${ICON_STAR.replace('%C', i <= ui.draftLog.rating ? 'on' : '')}</button>`).join('')}</div>
    ${ui.error ? `<div class="error" role="alert">⚠ ${esc(ui.error)}</div>` : ''}
    <div class="actions"><button class="btn primary" data-act="rate-next">Next</button><button class="btn ghost" data-act="discard-log">Discard</button></div></div>`,

  details: () => `${topbar('rate')}<div class="scroll"><h1>Write details</h1><p class="sub">${esc(ui.draftLog.place)} · ${starRow(ui.draftLog.rating)}</p>
    <label for="desc">Description</label><textarea id="desc" placeholder="What do you want to remember?">${esc(ui.draftLog.text)}</textarea>
    <label for="date">Date</label><input id="date" inputmode="numeric" placeholder="DD/MM/YYYY" value="${esc(ui.draftLog.date)}" class="${ui.error ? 'err-field' : ''}">
    ${ui.error ? `<div class="error" role="alert">⚠ ${esc(ui.error)}</div>` : ''}
    <div class="actions"><button class="btn primary" data-act="save-log">Save log</button><button class="btn ghost" data-act="discard-log">Discard</button></div></div>`,

  saving: () => `<div class="center"><div class="spinner" role="status" aria-label="Saving"></div><h2>Saving your log…</h2><p class="sub">This only takes a moment.</p><button class="btn ghost" style="max-width:200px;margin-top:16px" data-act="cancel-save">Cancel</button></div>`,

  added: () => `<div class="center"><div class="tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><h1>Log added!</h1><p class="sub">Your log for ${esc(ui.lastLog || 'the place')} is saved.</p>
    <button class="btn primary" style="max-width:240px;margin-top:16px" data-go="logs">View my logs</button></div>`,

  plans: () => {
    const days = ['Thu 12', 'Fri 13'];
    const items = data.plans.filter((p) => p.day === ui.day);
    const chips = days.map((d) => `<button class="chip" aria-pressed="${d === ui.day}" data-day="${d}">${d}</button>`).join('');
    const body = items.length ? items.map((p) => `<div class="card" style="cursor:default"><p class="time">${esc(p.time)}</p><h2>${esc(p.place)}</h2><p class="sub">${esc(p.note)}</p></div>`).join('')
      : `<div class="empty"><div class="ico" aria-hidden="true">🗓️</div><h2>Nothing planned for ${ui.day}</h2><p>Add a plan to get there more prepared.</p></div>`;
    return `<div class="scroll"><h1>Your Plans</h1><p class="sub">Your schedule</p><div class="chips" role="group" aria-label="Day">${chips}</div>${body}</div>
      <button class="fab" data-act="new-plan" aria-label="Create a plan">+</button>${nav('', 'plans')}`;
  },

  create: () => { const d = ui.draftPlan, bad = ui.error;
    return `${topbar('plans')}<div class="scroll"><h1>Create a plan</h1>
    <label for="p-date">Date</label><input id="p-date" inputmode="numeric" placeholder="DD/MM/YYYY" value="${esc(d.date)}" class="${bad ? 'err-field' : ''}" ${bad ? 'aria-invalid="true"' : ''}>
    ${bad ? `<div class="error" role="alert">⚠ ${esc(bad)}</div>` : ''}
    <label for="p-time">Time</label><input id="p-time" placeholder="e.g. 7 pm" value="${esc(d.time)}">
    <label for="p-place">Place</label><input id="p-place" placeholder="Where are you going?" value="${esc(d.place)}">
    <label for="p-note">Description</label><input id="p-note" placeholder="What is the plan?" value="${esc(d.note)}">
    <div class="actions"><button class="btn primary" data-act="plan-next">Confirm</button><button class="btn ghost" data-act="discard-plan">Discard</button></div></div>`; },

  review: () => { const d = ui.draftPlan;
    return `${topbar('create')}<div class="scroll"><h1>Plan details</h1><p class="sub" style="margin-bottom:16px">Check everything before you confirm</p>
    <div class="card" style="cursor:default"><p class="time">${esc(d.date)} · ${esc(d.time || 'Any time')}</p><h2>${esc(d.place)}</h2><p class="sub">${esc(d.note || 'No description')}</p></div>
    <div class="actions"><button class="btn primary" data-act="confirm-plan">Confirm</button><button class="btn ghost" data-act="discard-plan">Discard</button></div></div>`; },

  'plan-saving': () => `<div class="center"><div class="spinner" role="status" aria-label="Saving"></div><h2>Saving your plan…</h2><button class="btn ghost" style="max-width:200px;margin-top:16px" data-act="cancel-plan-save">Cancel</button></div>`,
  'plan-added': () => `<div class="center"><div class="tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><h1>Plan added!</h1><p class="sub">It is on your schedule.</p>
    <button class="btn primary" style="max-width:240px;margin-top:16px" data-go="plans">View my plans</button></div>`,
};

function route() {
  clearTimeout(timer);
  const [page, arg] = (location.hash.replace(/^#\/?/, '') || 'welcome').split('/');
  const name = views[page] ? page : 'welcome';
  if ((name === 'rate' || name === 'details' || name === 'saving') && !ui.draftLog) return go('logs');
  if ((name === 'review' || name === 'plan-saving') && !ui.draftPlan) return go('plans');
  if (name === 'create' && !ui.draftPlan) ui.draftPlan = { date: '', time: '', place: '', note: '' };
  const depth = DEPTH[name] ?? 0, back = depth < lastDepth; lastDepth = depth;
  $app.innerHTML = `<section class="screen${back ? ' back' : ''}" aria-label="${name}">${views[name](arg)}</section>`;
  const first = $app.querySelector('input:not([hidden]):not([readonly]),textarea:not([readonly])'); if (first && name !== 'create' && name !== 'details') first.focus({ preventScroll: true });
  if (name === 'saving') timer = setTimeout(finishLog, 1400);
  if (name === 'plan-saving') timer = setTimeout(finishPlan, 1400);
}
const go = (p) => { ui.error = ''; location.hash = '#/' + p; };

function finishLog() {
  const d = ui.draftLog; if (!d) return go('logs');
  const id = 'log-' + Date.now(); data.logs.unshift({ id, place: d.place, rating: d.rating, date: d.date, text: d.text }); save();
  ui.month = monthOf(d.date) || ui.month; ui.lastLog = d.place; ui.draftLog = null; go('added');
}
function finishPlan() {
  const d = ui.draftPlan; if (!d) return go('plans');
  const [dd] = d.date.split('/'); const day = (dd === '13') ? 'Fri 13' : 'Thu 12';
  data.plans.push({ id: 'p' + Date.now(), day, time: d.time || 'Any time', place: d.place, note: d.note }); save();
  ui.day = day; ui.draftPlan = null; go('plan-added');
}

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') ui.query = t.value;
  if (t.id === 'desc') ui.draftLog.text = t.value;
  if (t.id === 'date') ui.draftLog.date = t.value;
  if (ui.draftPlan && /^p-/.test(t.id)) ui.draftPlan[t.id.slice(2)] = t.value;
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'q') go('pick'); });

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-go],[data-month],[data-day],[data-log],[data-pick],[data-star],[data-act]'); if (!el) return;
  const d = el.dataset;
  if (d.go !== undefined) { if (d.go === 'search') ui.query = ''; return go(d.go); }
  if (d.month) { ui.month = d.month; return route(); }
  if (d.day) { ui.day = d.day; return route(); }
  if (d.log) return go('log/' + d.log);
  if (d.pick) { ui.draftLog = { place: d.pick, rating: 0, text: '', date: today() }; return go('rate'); }
  if (d.star) { ui.draftLog.rating = +d.star; ui.error = ''; return route(); }
  switch (d.act) {
    case 'rate-next': if (!ui.draftLog.rating) { ui.error = 'Please tap a star to rate this place.'; return route(); } return go('details');
    case 'save-log': {
      const l = ui.draftLog; if (!validDate(l.date)) { ui.error = 'Please enter the date as DD/MM/YYYY, for example 14/06/2026.'; return route(); }
      return go('saving'); }
    case 'cancel-save': return go('details');
    case 'discard-log': ui.draftLog = null; return go('logs');
    case 'new-plan': ui.draftPlan = { date: '', time: '', place: '', note: '' }; return go('create');
    case 'plan-next': {
      const p = ui.draftPlan; if (!validDate(p.date)) { ui.error = 'Please enter the date as DD/MM/YYYY, for example 12/12/2026.'; return route(); }
      if (!p.place.trim()) { ui.error = 'Please say where you are going.'; return route(); }
      return go('review'); }
    case 'confirm-plan': return go('plan-saving');
    case 'cancel-plan-save': return go('review');
    case 'discard-plan': ui.draftPlan = null; return go('plans');
  }
});
window.addEventListener('hashchange', route);
route();
