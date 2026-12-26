'use strict';
const KEY = 'newbie-gains';
const LB = 0.45359237; // weights are always stored in kg and shown in each person's unit
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

let db = load();
let tab = 'workout';
let draft = null;       // routine being edited
let chartId = null;     // exercise shown on Progress
let onPick = null;

function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return { people: [], current: null }; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch { toast('Couldn’t save. Your phone’s storage may be full.'); }
}
// Checks the shape of saved or imported data; throws if it isn't ours.
function clean(d) {
  if (!d || !Array.isArray(d.people)) throw new Error('bad data');
  const num = v => v === '' || v == null || !Number.isFinite(+v) ? '' : +v;
  const sets = a => a.map(s => ({ w: num(s.w), r: num(s.r), done: !!s.done }));
  const work = s => ({ id: String(s.id), name: String(s.name), start: +s.start || 0, end: +s.end || 0, restEnd: +s.restEnd || 0,
    items: s.items.map(i => ({ ex: String(i.ex), sets: sets(i.sets), n: +i.n || 3, lo: +i.lo || 8, hi: +i.hi || 12 })) });
  const people = d.people.map(p => ({
    id: String(p.id), name: String(p.name), unit: p.unit === 'lb' ? 'lb' : 'kg', rest: +p.rest || 90,
    custom: p.custom.map(c => ({ id: String(c.id), name: String(c.name), group: 'Your own', type: ['body', 'time'].includes(c.type) ? c.type : 'weight', tip: '' })),
    routines: p.routines.map(r => ({ id: String(r.id), name: String(r.name), items: r.items.map(i => ({ ex: String(i.ex), n: +i.n || 3, lo: +i.lo || 8, hi: +i.hi || 12 })) })),
    sessions: p.sessions.map(work), active: p.active ? work(p.active) : null,
  }));
  return { people, current: people.some(p => p.id === d.current) ? d.current : people[0]?.id ?? null };
}

const me = () => db.people.find(p => p.id === db.current);
const allEx = () => [...EXERCISES, ...me().custom];
const ex = id => allEx().find(e => e.id === id) || { id, name: 'Unknown exercise', type: 'weight', tip: '' };
const show = kg => kg === '' ? '' : String(+(me().unit === 'lb' ? kg / LB : kg).toFixed(2));
const toKg = v => me().unit === 'lb' ? v * LB : v;
const date = (t, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString(undefined, o);
const setText = (s, type) => type === 'weight' ? `${show(s.w)} × ${s.r}` : type === 'time' ? `${s.r} sec` : `${s.r} reps`;
const best = (sets, type) => Math.max(...sets.map(s => type === 'weight' ? +s.w : +s.r));
const bestText = (v, type) => type === 'weight' ? `${show(v)} ${me().unit}` : type === 'time' ? `${v} sec` : plural(v, 'rep');
// Newest first
const past = id => me().sessions.flatMap(s => s.items.filter(i => i.ex === id).map(i => ({ ...i, t: s.start }))).sort((a, b) => b.t - a.t);

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}
function openDialog(html) {
  const d = $('#dialog');
  d.innerHTML = html;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
const closeDialog = () => $('#dialog').close();
function ask(title, text, yes, fn) {
  openDialog(`<div class="stack"><h2>${esc(title)}</h2><p>${esc(text)}</p><button class="btn main wide" id="yes">${esc(yes)}</button><button class="btn wide" data-do="close">Cancel</button></div>`);
  $('#yes').onclick = () => { closeDialog(); fn(); };
}

// ---------- Screens ----------
function render() {
  const p = me();
  $('#tabs').hidden = !p || !!draft;
  if (!p) { $('#view').innerHTML = welcome(); return drawRest(); }
  $('#tabs').innerHTML = [['workout', 'Workout'], ['progress', 'Progress'], ['history', 'History']]
    .map(([id, n]) => `<button data-do="tab" data-id="${id}" ${tab === id ? 'aria-current="page"' : ''}>${n}</button>`).join('');
  $('#view').innerHTML = draft ? editor() : tab === 'progress' ? progress() : tab === 'history' ? history() : p.active ? workout() : home();
  drawRest();
}
const header = (title, sub = '') => `<header class="top"><div><h1>${esc(title)}</h1>${sub && `<p class="mute">${esc(sub)}</p>`}</div><button class="who" data-do="settings" aria-label="Settings and people">${esc(me().name)}</button></header>`;

const personForm = button => `<form id="person" class="stack">
  <label>Your name<input name="name" maxlength="30" required autocomplete="given-name"></label>
  <label>Weights in<select name="unit"><option value="kg">Kilograms (kg)</option><option value="lb">Pounds (lb)</option></select></label>
  <button class="btn main wide">${button}</button></form>`;

function welcome() {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return `<h1 style="margin:8vh 0 8px">Newbie Gains</h1><p class="mute" style="margin-bottom:20px">Write down what you lift. Do a little more next time.</p>
  ${installed ? '' : `<div class="card"><h2>Add it to your phone first</h2><p class="mute"><b>iPhone:</b> in Safari, tap Share, then Add to Home Screen.<br><b>Android:</b> in Chrome, tap the ⋮ menu, then Add to Home screen.<br>Then open it from the new icon so your workouts save there.</p></div>`}
  <div class="card">${personForm('Start')}</div>
  <button class="link" data-do="import">I have a backup file</button>`;
}

function home() {
  const p = me(), last = p.sessions.at(-1);
  const i = last ? p.routines.findIndex(r => r.name === last.name) : -1;
  const next = p.routines[(i + 1) % p.routines.length];
  return header('Workout', last ? `Last time: ${last.name}, ${date(last.start)}` : 'Pick a routine to start your first one.') +
    p.routines.map(r => `<section class="card"><div class="row"><h2>${esc(r.name)}</h2><button class="link" data-do="edit" data-id="${esc(r.id)}" aria-label="Edit ${esc(r.name)}">Edit</button></div>
    ${r === next && p.routines.length > 1 ? '<p class="mute">Up next</p>' : ''}
    <ul class="exlist">${r.items.map(x => `<li>${esc(ex(x.ex).name)}, ${plural(x.n, 'set')}</li>`).join('')}</ul>
    <button class="btn wide ${r === next ? 'main' : ''}" data-do="start" data-id="${esc(r.id)}">Start ${esc(r.name)}</button></section>`).join('') +
    `<button class="btn wide" data-do="edit" data-id="">Make a new routine</button>
    <h3>How to pick a weight</h3><p class="mute">Start lighter than you think. You should finish each set feeling like you could do 2 or 3 more good reps. When you reach the top of the rep range on every set, go up to the next weight. Take a rest day between full body days.</p>`;
}

function workout() {
  const a = me().active;
  return header(a.name, `Started ${new Date(a.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`) +
    a.items.map((it, i) => {
      const e = ex(it.ex), prev = past(it.ex)[0], unit = e.type === 'time' ? 'sec' : 'reps';
      const ready = prev && prev.sets.length >= it.n && prev.sets.every(s => s.r >= it.hi);
      const field = (s, j, k, label) => `<td><input inputmode="${k === 'w' ? 'decimal' : 'numeric'}" autocomplete="off" data-set="${i},${j},${k}" value="${k === 'w' ? show(s.w) : s.r}" aria-label="${esc(e.name)} set ${j + 1} ${label}"></td>`;
      return `<section class="card"><div class="row"><h2>${esc(e.name)}</h2><button class="link" data-do="remove-ex" data-i="${i}" aria-label="Remove ${esc(e.name)}">Remove</button></div>
      <p class="mute">Aim for ${it.lo} to ${it.hi} ${unit}</p>
      ${e.tip ? `<details><summary>How to do it</summary><p class="mute">${esc(e.tip)}</p></details>` : ''}
      ${ready ? `<p class="hint">You hit ${it.hi} ${unit} on every set last time. ${e.type === 'weight' ? 'Try the next weight up.' : 'Try to beat it today.'}</p>` : ''}
      <table class="sets"><thead><tr><th>Set</th><th>Last time</th>${e.type === 'weight' ? `<th>${me().unit}</th>` : ''}<th>${unit}</th><th>Done</th></tr></thead><tbody>
      ${it.sets.map((s, j) => `<tr><td>${j + 1}</td><td class="prev">${prev?.sets[j] ? setText(prev.sets[j], e.type) : '–'}</td>${e.type === 'weight' ? field(s, j, 'w', me().unit) : ''}${field(s, j, 'r', unit)}<td><button class="tick" data-do="tick" data-i="${i}" data-j="${j}" aria-pressed="${s.done}" aria-label="${esc(e.name)} set ${j + 1} done">✓</button></td></tr>`).join('')}
      </tbody></table><button class="link" data-do="add-set" data-i="${i}">Add set</button>${it.sets.length > 1 ? `<button class="link" data-do="drop-set" data-i="${i}" style="margin-left:16px">Remove last set</button>` : ''}</section>`;
    }).join('') +
    `<div class="stack"><button class="btn wide" data-do="add-ex">Add exercise</button><button class="btn main wide" data-do="finish">Finish workout</button><button class="btn bad wide" data-do="discard">Discard workout</button></div>`;
}

function editor() {
  return `<header class="top"><h1>${draft.id ? 'Edit routine' : 'New routine'}</h1><button class="link" data-do="cancel-edit">Cancel</button></header>
  <div class="card"><label>Routine name<input id="rname" maxlength="40" value="${esc(draft.name)}" placeholder="Leg day"></label></div>` +
    draft.items.map((x, i) => {
      const e = ex(x.ex), u = e.type === 'time' ? 'seconds' : 'reps';
      const f = (k, l) => `<label>${l}<input inputmode="numeric" data-draft="${i},${k}" value="${x[k]}"></label>`;
      return `<section class="card"><div class="row"><h2>${esc(e.name)}</h2><button class="link" data-do="draft-remove" data-i="${i}" aria-label="Remove ${esc(e.name)}">Remove</button></div><div class="edit3">${f('n', 'Sets')}${f('lo', `Min ${u}`)}${f('hi', `Max ${u}`)}</div></section>`;
    }).join('') +
    `<div class="stack"><button class="btn wide" data-do="add-ex">Add exercise</button><button class="btn main wide" data-do="save-routine">Save routine</button>${draft.id ? '<button class="btn bad wide" data-do="delete-routine">Delete routine</button>' : ''}</div>`;
}

function progress() {
  const p = me(), ids = [...new Set(p.sessions.flatMap(s => s.items.map(i => i.ex)))];
  if (!ids.length) return header('Progress') + '<div class="card"><h2>Nothing here yet</h2><p class="mute">Finish a workout and your best lifts will show up here.</p></div>';
  if (!ids.includes(chartId)) chartId = ids[0];
  const e = ex(chartId), pts = past(chartId).reverse().map(i => ({ t: i.t, v: best(i.sets, e.type) }));
  const top = pts.reduce((a, b) => b.v > a.v ? b : a);
  return header('Progress', `${plural(p.sessions.length, 'workout')} done`) +
    `<label style="margin-bottom:12px">Exercise<select id="chart-ex">${ids.map(id => `<option value="${esc(id)}" ${id === chartId ? 'selected' : ''}>${esc(ex(id).name)}</option>`).join('')}</select></label>
    <section class="card"><p class="mute">Personal best</p><p class="big">${bestText(top.v, e.type)}</p><p class="mute">${date(top.t)}</p>
    ${pts.length > 1 ? chart(pts, e.type) : '<p class="mute" style="margin-top:12px">Do this exercise once more to see a chart.</p>'}</section>
    <h3>All personal bests</h3><div class="card">${ids.map(id => { const x = ex(id); return `<div class="row" style="padding:6px 0"><span>${esc(x.name)}</span><b>${bestText(Math.max(...past(id).map(i => best(i.sets, x.type))), x.type)}</b></div>`; }).join('')}</div>`;
}

function chart(pts, type) {
  pts = pts.slice(-20);
  const W = 340, H = 180, L = 44, R = 14, T = 12, B = 28;
  const f = v => type === 'weight' ? +show(v) : v;
  const vals = pts.map(p => f(p.v)), min = Math.min(...vals), max = Math.max(...vals);
  const step = [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find(s => (max - min) / s <= 3) || 1000;
  const lo = Math.max(0, Math.floor(min / step) * step - (min === max ? step : 0));
  const hi = Math.max(lo + step, Math.ceil(max / step) * step);
  const t0 = pts[0].t, t1 = pts.at(-1).t;
  const x = p => L + (p.t - t0) / (t1 - t0 || 1) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let grid = '';
  for (let v = lo; v <= hi + 1e-9; v += step) grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${+v.toFixed(1)}</text>`;
  const d = t => date(t, { day: 'numeric', month: 'short' });
  const last = pts.at(-1);
  return `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Best set per workout">${grid}
    <text x="${L}" y="${H - 6}">${d(t0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${d(t1)}</text>
    <polyline class="ln" points="${pts.map((p, i) => `${x(p)},${y(vals[i])}`).join(' ')}"/>
    ${pts.map((p, i) => `<circle class="dot" cx="${x(p)}" cy="${y(vals[i])}" r="5"/>`).join('')}
    ${pts.map((p, i) => { const s = `${date(p.t)}: ${bestText(p.v, type)}`; return `<circle class="hit" cx="${x(p)}" cy="${y(vals[i])}" r="18" tabindex="0" role="img" aria-label="${esc(s)}" data-tip="${esc(s)}"/>`; }).join('')}</svg>
    <p class="mute" id="tip" role="status">${date(last.t)}: ${bestText(last.v, type)}. Tap a dot for that day.</p>`;
}

function history() {
  const list = [...me().sessions].reverse();
  return header('History') + (list.length ? list.map(s => `<section class="card"><div class="row"><div><h2>${esc(s.name)}</h2><p class="mute">${date(s.start)}, ${Math.max(1, Math.round((s.end - s.start) / 60000))} min</p></div><button class="link" data-do="delete-session" data-id="${esc(s.id)}" aria-label="Delete ${esc(s.name)} from ${date(s.start)}">Delete</button></div>
    ${s.items.map(i => { const e = ex(i.ex); return `<p style="margin-top:10px"><b>${esc(e.name)}</b>${e.type === 'weight' ? ` <span class="mute">(${me().unit})</span>` : ''}<br><span class="mute">${i.sets.map(x => setText(x, e.type)).join(', ')}</span></p>`; }).join('')}</section>`).join('')
    : '<div class="card"><h2>No workouts yet</h2><p class="mute">Finished workouts are listed here.</p></div>');
}

function settings() {
  const p = me();
  openDialog(`<div class="stack"><div class="row"><h2>Settings</h2><button class="link" data-do="close">Done</button></div>
  <label>Who’s training?<select id="set-person">${db.people.map(x => `<option value="${esc(x.id)}" ${x === p ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
  <button class="btn wide" data-do="add-person">Add another person</button>
  <label>Weights in<select id="set-unit"><option value="kg" ${p.unit === 'kg' ? 'selected' : ''}>Kilograms (kg)</option><option value="lb" ${p.unit === 'lb' ? 'selected' : ''}>Pounds (lb)</option></select></label>
  <label>Rest between sets<select id="set-rest">${[...new Set([30, 60, 90, 120, 180, p.rest])].sort((a, b) => a - b).map(s => `<option value="${s}" ${p.rest === s ? 'selected' : ''}>${s} seconds</option>`).join('')}</select></label>
  <h3>Backup</h3><p class="mute">Workouts are saved only on this phone. Save a backup now and then so you can’t lose them. It includes everyone on this phone.</p>
  <button class="btn wide" data-do="export">Save a backup file</button><button class="btn wide" data-do="import">Restore from a backup</button>
  <button class="btn bad wide" data-do="delete-person">Delete ${esc(p.name)}’s data</button></div>`);
}

function picker(fn) {
  onPick = fn;
  openDialog(`<div class="row"><h2>Add exercise</h2><button class="link" data-do="close">Cancel</button></div>
  <label>Search<input id="search" autocomplete="off"></label><div id="results"></div>
  <h3>Can’t find it?</h3><form id="custom" class="stack"><label>Exercise name<input name="name" maxlength="50" required></label>
  <label>What do you track?<select name="type"><option value="weight">Weight and reps</option><option value="body">Reps only</option><option value="time">Seconds</option></select></label><button class="btn wide">Create and add</button></form>`);
  results('');
}
function results(q) {
  const hits = allEx().filter(e => `${e.name} ${e.group}`.toLowerCase().includes(q.trim().toLowerCase()));
  $('#results').innerHTML = hits.map(e => `<button class="pick" data-do="pick" data-id="${esc(e.id)}"><span>${esc(e.name)}</span><span class="mute">${esc(e.group)}</span></button>`).join('') || '<p class="mute" style="padding:12px 0">No matches. You can create it below.</p>';
}

// ---------- Rest timer ----------
let audio, wake;
function startRest() {
  me().active.restEnd = Date.now() + me().rest * 1000;
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {}
  keepAwake();
}
async function keepAwake() {
  try { if (!wake || wake.released) wake = await navigator.wakeLock.request('screen'); } catch {}
  if (!me()?.active?.restEnd) letSleep();
}
function letSleep() { wake?.release().catch(() => {}); wake = null; }
function beep() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  [0, .25, .5].forEach(d => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
    o.frequency.value = 880; g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2);
  });
}
function drawRest() {
  const a = me()?.active, box = $('#rest');
  if (!a?.restEnd) { box.hidden = true; return; }
  const left = Math.ceil((a.restEnd - Date.now()) / 1000);
  if (left <= 0) {
    // Stay quiet if the rest ended long ago, e.g. the app was closed.
    if (left > -10) { beep(); toast('Rest is over. Next set!'); }
    a.restEnd = 0; save(); letSleep(); box.hidden = true; return;
  }
  if (box.hidden || !box.firstChild) box.innerHTML = '<span>Rest</span><b></b><button data-do="more-rest">+30 sec</button><button data-do="skip-rest">Skip</button>';
  box.hidden = false;
  box.querySelector('b').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
setInterval(drawRest, 250);
document.addEventListener('visibilitychange', () => { if (!document.hidden && me()?.active?.restEnd) keepAwake(); });

// ---------- Actions ----------
function newItem({ ex: id, n, lo, hi }) {
  const prev = past(id)[0];
  return { ex: id, n, lo, hi, sets: Array.from({ length: n }, (_, j) => {
    const s = prev?.sets[Math.min(j, prev.sets.length - 1)];
    return { w: s ? s.w : '', r: s ? s.r : '', done: false };
  }) };
}
const blankItem = id => ({ ex: id, n: 3, lo: ex(id).type === 'time' ? 20 : 8, hi: ex(id).type === 'time' ? 40 : 12 });

function finish() {
  const p = me(), a = p.active;
  const items = a.items.map(i => ({ ...i, sets: i.sets.filter(s => s.done) })).filter(i => i.sets.length);
  if (!items.length) return toast('Tick off at least one set first.');
  const done = () => {
    const prs = items.filter(i => { const old = past(i.ex), t = ex(i.ex).type; return old.length && best(i.sets, t) > Math.max(...old.map(o => best(o.sets, t))); });
    p.sessions.push({ ...a, items, end: Date.now(), restEnd: 0 });
    p.active = null; tab = 'history'; letSleep(); save(); render(); scrollTo(0, 0);
    toast(prs.length ? `New personal best: ${[...new Set(prs.map(i => ex(i.ex).name))].join(', ')}!` : 'Workout saved. Nice work!');
  };
  const left = a.items.flatMap(i => i.sets).filter(s => !s.done).length;
  left ? ask('Finish now?', `${plural(left, 'set')} not ticked off. Only ticked sets are saved.`, 'Finish workout', done) : done();
}

const actions = {
  tab: d => { tab = d.id; render(); scrollTo(0, 0); },
  close: closeDialog,
  settings,
  start: d => {
    const r = me().routines.find(x => x.id === d.id);
    me().active = { id: uid(), name: r.name, start: Date.now(), end: 0, restEnd: 0, items: r.items.map(newItem) };
    save(); render(); scrollTo(0, 0);
  },
  tick: d => {
    const it = me().active.items[d.i], s = it.sets[d.j];
    if (!s.done && !(s.r > 0 && (ex(it.ex).type !== 'weight' || s.w !== ''))) {
      return toast(ex(it.ex).type === 'weight' ? 'Fill in the weight and reps first. Use 0 for no weight.' : 'Fill in the number first.');
    }
    s.done = !s.done;
    if (s.done) {
      const next = it.sets[+d.j + 1]; // carry the weight down to an empty next set
      if (next && next.w === '') next.w = s.w;
      startRest();
    }
    save(); render();
    $(`[data-do=tick][data-i="${d.i}"][data-j="${d.j}"]`)?.focus({ preventScroll: true });
  },
  'add-set': d => { const s = me().active.items[d.i].sets; s.push({ w: s.at(-1).w, r: s.at(-1).r, done: false }); save(); render(); },
  'drop-set': d => { me().active.items[d.i].sets.pop(); save(); render(); },
  'remove-ex': d => {
    const a = me().active, go = () => { a.items.splice(d.i, 1); save(); render(); };
    a.items[d.i].sets.some(s => s.done) ? ask('Remove this exercise?', 'You’ll lose the sets you ticked off for it.', 'Remove', go) : go();
  },
  'add-ex': () => picker(id => { draft ? draft.items.push(blankItem(id)) : me().active.items.push(newItem(blankItem(id))); }),
  pick: d => { closeDialog(); onPick(d.id); if (!draft) save(); render(); },
  finish,
  discard: () => ask('Discard this workout?', 'Nothing from it will be saved.', 'Discard', () => { me().active = null; letSleep(); save(); render(); }),
  'more-rest': () => { me().active.restEnd += 30000; save(); drawRest(); },
  'skip-rest': () => { me().active.restEnd = 0; letSleep(); save(); drawRest(); },
  edit: d => { draft = d.id ? structuredClone(me().routines.find(r => r.id === d.id)) : { id: '', name: '', items: [] }; render(); scrollTo(0, 0); },
  'cancel-edit': () => { draft = null; render(); },
  'draft-remove': d => { draft.items.splice(d.i, 1); render(); },
  'save-routine': () => {
    if (!draft.name.trim()) return toast('Give the routine a name.');
    if (!draft.items.length) return toast('Add at least one exercise.');
    const whole = (v, max) => Math.min(max, Math.max(1, Math.round(+v) || 1));
    draft.name = draft.name.trim();
    draft.items.forEach(x => { x.n = whole(x.n, 20); x.lo = whole(x.lo, 999); x.hi = Math.max(x.lo, whole(x.hi, 999)); });
    const list = me().routines, i = list.findIndex(r => r.id === draft.id);
    i < 0 ? list.push({ ...draft, id: uid() }) : list[i] = draft;
    draft = null; save(); render(); scrollTo(0, 0);
  },
  'delete-routine': () => ask('Delete this routine?', 'Workouts you’ve already done stay in your history.', 'Delete', () => { me().routines = me().routines.filter(r => r.id !== draft.id); draft = null; save(); render(); }),
  'delete-session': d => ask('Delete this workout?', 'This can’t be undone.', 'Delete', () => { me().sessions = me().sessions.filter(s => s.id !== d.id); save(); render(); }),
  'add-person': () => openDialog(`<div class="stack"><div class="row"><h2>Add a person</h2><button class="link" data-do="close">Cancel</button></div>${personForm('Add')}</div>`),
  'delete-person': () => ask(`Delete ${me().name}’s data?`, 'All their workouts and routines will be gone. This can’t be undone.', 'Delete everything', () => {
    db.people = db.people.filter(p => p.id !== db.current); db.current = db.people[0]?.id ?? null; draft = null; tab = 'workout'; letSleep(); save(); render();
  }),
  export: async () => {
    const name = `newbie-gains-backup-${new Date().toISOString().slice(0, 10)}.json`, text = JSON.stringify(db);
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
  import: () => {
    const f = document.createElement('input');
    f.type = 'file'; f.accept = '.json,application/json';
    f.onchange = async () => {
      let data;
      try { data = clean(JSON.parse(await f.files[0].text())); if (!data.people.length) throw 0; }
      catch { return toast('That isn’t a Newbie Gains backup file.'); }
      const go = () => { letSleep(); db = data; draft = null; tab = 'workout'; save(); render(); toast('Backup restored.'); };
      if (!db.people.length) return go();
      ask('Replace everything on this phone?', `The backup has data for ${data.people.map(p => p.name).join(', ')}. It replaces all workouts saved here now.`, 'Replace', go);
    };
    f.click();
  },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]');
  if (b) actions[b.dataset.do]({ ...b.dataset });
});
const tip = e => { if (e.target.dataset?.tip) $('#tip').textContent = e.target.dataset.tip; };
['click', 'focusin', 'pointerover'].forEach(n => document.addEventListener(n, tip));

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.set) {
    const [i, j, k] = t.dataset.set.split(','), s = me().active.items[i].sets[j];
    const v = parseFloat(t.value.replace(',', '.'));
    s[k] = !(v >= 0) ? '' : k === 'w' ? toKg(v) : Math.round(v);
    if (s.done && (k === 'r' ? !(s.r > 0) : s.w === '')) { // a ticked set must stay complete
      s.done = false;
      t.closest('tr').querySelector('.tick').setAttribute('aria-pressed', 'false');
    }
    save();
  } else if (t.dataset.draft) { const [i, k] = t.dataset.draft.split(','); draft.items[i][k] = t.value; }
  else if (t.id === 'rname') draft.name = t.value;
  else if (t.id === 'search') results(t.value);
});
document.addEventListener('focusin', e => { if (e.target.dataset?.set) e.target.select(); });

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'chart-ex') { chartId = t.value; return render(); }
  if (t.id === 'set-person') { db.current = t.value; draft = null; letSleep(); }
  else if (t.id === 'set-unit') me().unit = t.value;
  else if (t.id === 'set-rest') me().rest = +t.value;
  else return;
  save(); render(); settings();
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target)), name = f.name.trim();
  if (!name) return toast('Type a name first.');
  if (e.target.id === 'person') {
    const p = { id: uid(), name, unit: f.unit, rest: 90, custom: [], sessions: [], active: null,
      routines: STARTER_ROUTINES.map(([n, items]) => ({ id: uid(), name: n, items: items.map(([id, sets, lo, hi]) => ({ ex: id, n: sets, lo, hi })) })) };
    db.people.push(p); db.current = p.id; tab = 'workout'; draft = null;
    navigator.storage?.persist?.().catch(() => {});
    if ($('#dialog').open) closeDialog();
    save(); render(); scrollTo(0, 0);
  } else if (e.target.id === 'custom') {
    const c = { id: uid(), name, group: 'Your own', type: f.type, tip: '' };
    me().custom.push(c); save(); actions.pick({ id: c.id });
  }
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
