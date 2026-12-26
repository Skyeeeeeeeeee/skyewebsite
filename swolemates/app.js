'use strict';
const KEY = 'swolemates';
const LB = 0.45359237; // weights are always stored in kg and shown in each person's unit
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Test mode works on its own copy of everything, with a clock you can skip forward. Real data is never touched.
const TEST_KEY = 'swolemates-test', CLOCK_KEY = 'swolemates-test-clock';
let skip = localStorage.getItem(CLOCK_KEY); // ms skipped ahead, or null when not testing
const testing = () => skip !== null;
const now = () => Date.now() + (+skip || 0);
let db = load();
let tab = 'workout';
let draft = null;       // routine being edited
let chartId = null;     // exercise shown on Progress
let onPick = null;
let step = 0;           // page of the intro
let days = null;        // days being picked

function load() {
  try { return clean(JSON.parse(localStorage.getItem(testing() ? TEST_KEY : KEY))); } catch { return { people: [], current: null }; }
}
function save() {
  try { localStorage.setItem(testing() ? TEST_KEY : KEY, JSON.stringify(db)); }
  catch { toast('Couldn’t save. Your phone’s storage may be full.'); }
}
// Checks the shape of saved or imported data; throws if it isn't ours.
function clean(d) {
  if (!d || !Array.isArray(d.people)) throw new Error('bad data');
  const num = v => v === '' || v == null || !Number.isFinite(+v) ? '' : +v;
  const sets = a => a.map(s => ({ w: num(s.w), r: num(s.r), done: !!s.done }));
  const work = s => ({ id: String(s.id), name: String(s.name), start: +s.start || 0, end: +s.end || 0, restEnd: +s.restEnd || 0,
    items: s.items.map(i => ({ ex: String(i.ex), sets: sets(i.sets), found: i.found == null ? null : +i.found || 0, find: i.find ? { w: num(i.find.w), tries: +i.find.tries || 0 } : null, n: +i.n || 3, lo: +i.lo || 8, hi: +i.hi || 12 })) });
  const people = d.people.filter(p => Object.hasOwn(NAMES, p.id)).map(p => ({
    id: p.id, unit: p.unit === 'lb' ? 'lb' : 'kg', rest: +p.rest || 90, ready: !!p.ready, joined: +p.joined || now(),
    time: /^\d\d:\d\d$/.test(p.time) ? p.time : '17:00', paused: (p.paused || []).map(Number),
    plan: (p.plan || []).map(x => ({ from: +x.from || 0, days: x.days.map(Number).filter(d => d >= 0 && d < 7) })),
    custom: p.custom.map(c => ({ id: String(c.id), name: String(c.name), group: 'Your own', type: ['body', 'time'].includes(c.type) ? c.type : 'weight', tip: '' })),
    routines: p.routines.map(r => ({ id: String(r.id), name: String(r.name), items: r.items.map(i => ({ ex: String(i.ex), n: +i.n || 3, lo: +i.lo || 8, hi: +i.hi || 12 })) })),
    sessions: p.sessions.map(work), active: p.active ? work(p.active) : null,
  }));
  return { people, current: people.some(p => p.id === d.current) ? d.current : null };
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
  document.body.classList.toggle('who-screen', !p);
  $('#testbar').hidden = !testing();
  if (testing()) $('#testbar b').textContent = 'Test mode: ' + date(now());
  $('#tabs').hidden = !p || !!draft || !p.ready;
  if (!p) { $('#view').innerHTML = whoAreYou(); return drawRest(); }
  $('#tabs').innerHTML = [['workout', 'Workout'], ['progress', 'Progress'], ['history', 'History'], ['guide', 'Guide']]
    .map(([id, n]) => `<button data-do="tab" data-id="${id}" ${tab === id ? 'aria-current="page"' : ''}>${n}</button>`).join('');
  $('#view').innerHTML = !p.ready ? intro() : draft ? editor() : tab === 'progress' ? progress() : tab === 'history' ? history() : tab === 'guide' ? guide() : p.active ? workout() : home();
  drawRest();
}
const header = (title, sub = '') => `<header class="top"><div><h1>${esc(title)}</h1>${sub && `<p class="mute">${esc(sub)}</p>`}</div><button class="who" data-do="settings" aria-label="${NAMES[me().id]}, settings">${face(me().id, 'normal')}</button></header>`;

function whoAreYou() {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return `<h1 class="shout">WHO<br>R U?</h1><div class="pickme">${Object.entries(NAMES).map(([id, n]) => `<button data-do="i-am" data-id="${id}">${face(id, 'normal')}<b>${n}</b></button>`).join('')}</div>
  ${Object.keys(faces).length ? '' : '<div class="card stack"><h2>These aren’t our real faces</h2><p class="mute">Add the private faces file once and it stays on this phone.</p><button class="btn main wide" data-do="add-faces">Add our faces</button></div>'}
  ${installed ? '' : `<div class="card"><h2>Add it to your phone first</h2><p class="mute"><b>iPhone:</b> in Safari, tap Share, then Add to Home Screen.<br><b>Android:</b> in Chrome, tap the ⋮ menu, then Add to Home screen.<br>Then open it from the new icon so everything saves there.</p></div>`}
  ${testing() ? '' : '<button class="btn wide" data-do="test-on">Just testing? Use test mode</button>'}
  ${db.people.length ? '' : '<button class="btn wide" style="margin-top:10px" data-do="import">I have a backup file</button>'}`;
}

// ---------- First time ----------
const dayPicker = () => `<div class="days" role="group" aria-label="Gym days">${DAYS.map(([d, n]) => `<button data-do="day" data-id="${d}" aria-pressed="${days.includes(d)}">${n}</button>`).join('')}</div><p class="mute" id="advice">${dayAdvice(days)}</p>`;
function intro() {
  const p = me(), bro = other(p.id);
  days ||= [1, 3, 5];
  const pages = [
    ['The goal', 'happy', 'We’re gonna get strong. And look good. And climb stairs without dying.', `
      <div class="card stack"><h2>What we’re doing</h2>
      <p>You’ll <b>get stronger</b>, <b>build muscle everywhere</b> and <b>get fitter</b>. Legs, back, chest, shoulders, arms, core. Everything.</p>
      <h2>How it works</h2><ol><li>Train your whole body about 3 days a week.</li><li>Lift a tiny bit more over time. The app tells you when.</li><li>Eat, sleep and rest. That’s when muscle grows.</li></ol>
      <p class="mute">Confused by anything? The Guide tab explains it all in normal words.</p></div>`, 'Got it'],
    ['Pick your days', 'normal', 'Pick the same days as me. I’m not going alone.', `
      <div class="card stack">${dayPicker()}</div>
      <div class="card stack"><h2>Your streak</h2><p>Every workout adds 1. Rest days never break it. Miss a day? Make it up by Sunday and you’re safe.</p></div>`, 'Those are my days'],
    ['Your first two workouts', 'stare', 'No showing off. We start light.', `
      <div class="card stack"><h2>The app finds your level</h2><p>Nobody knows their weights on day one, so for each exercise:</p>
      <ol><li>You do 10 slow reps with something light.</li><li>You tap how it felt.</li><li>The app gives you the next weight, until it’s <b>just right</b>.</li></ol>
      <p>After two workouts it knows your weights for everything, and picks them for you from then on.</p></div>
      <div class="card stack"><h2>Stay safe</h2><p>Never push to your absolute max. Stop an exercise if you feel sharp pain. If you feel dizzy, faint or have chest pain, stop and get help. If you have an injury or health condition, ask a doctor first.</p></div>`, 'Let’s go'],
  ];
  const [title, mood, quote, body, btn] = pages[step];
  return `<p class="mute">${step + 1} of ${pages.length}</p><h1 class="shout introh">${title}</h1>${says(bro, mood, quote)}${body}
    <button class="btn main wide" data-do="intro-next">${btn}</button><button class="btn bad wide" data-do="intro-back">Back</button>`;
}
function guide() {
  return header('Guide', 'For people who have no idea what they’re doing') + `<div class="card qa">${GUIDE.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
}

function weekCard() {
  const p = me(), s = streak(p), done = trained(p), plan = planDays(p), today = dayStart(now()), left = s.goal - s.did;
  const msg = s.paused ? 'This week is paused. Your streak is safe.' : left > 0 ? `${left} more by Sunday to keep it going.` : s.did ? 'Week complete. Legend.' : 'Your streak starts with your first workout.';
  return `<section class="card"><div class="row"><div><p class="big">${s.count}</p><p class="mute">workout streak${s.top > s.count ? `, best ${s.top}` : ''}</p></div><button class="link" data-do="schedule">Change days</button></div>
    <div class="week">${DAYS.map(([d, n], i) => { const t = dayStart(s.week, i), did = done.has(t), on = plan.includes(d);
      return `<div class="${on ? 'on' : ''} ${t === today ? 'today' : ''}" role="img" aria-label="${LONG[d]}: ${did ? 'trained' : on ? 'gym day' : 'rest'}"><span>${n[0]}</span><i>${did ? face(p.id, 'happy') : ''}</i></div>`; }).join('')}</div>
    <p class="mute">${msg}</p></section>`;
}

function home() {
  const p = me(), last = p.sessions.at(-1);
  const i = last ? p.routines.findIndex(r => r.name === last.name) : -1;
  const next = p.routines[(i + 1) % p.routines.length];
  const ago = last ? (now() - last.start) / 864e5 : 0, kind = !last ? 'first' : ago > 4 ? 'late' : 'hello';
  const n = nextDay(p), doneToday = trained(p).has(dayStart(now()));
  const when = n === 0 ? 'Gym day!' : `${doneToday ? 'Done for today' : 'Rest day'}. Next: ${n === null ? 'pick your days' : n === 1 ? 'tomorrow' : LONG[new Date(dayStart(now(), n)).getDay()]}`;
  const card = r => { const fresh = r.items.filter(x => !past(x.ex).length).length;
    return `<section class="card"><div class="row"><h2>${esc(r.name)}</h2><button class="link" data-do="edit" data-id="${esc(r.id)}" aria-label="Edit ${esc(r.name)}">Edit</button></div>
    ${r === next && p.routines.length > 1 ? '<p class="mute">Up next</p>' : ''}
    <ul class="exlist">${r.items.map(x => `<li>${esc(ex(x.ex).name)}</li>`).join('')}</ul>
    ${fresh ? `<p class="hint">We’ll find your level for ${plural(fresh, 'exercise')} in this one.</p>` : ''}
    <button class="btn wide ${r === next && n === 0 ? 'main' : ''}" data-do="start" data-id="${esc(r.id)}">Start ${esc(r.name)}</button></section>`; };
  return header('Workout', when) + says(other(p.id), kind === 'late' ? 'stop' : 'happy', line(kind, p.id, (new Date(now()).getDate() % 7) / 7)) + weekCard() +
    (next ? card(next) : '') + p.routines.filter(r => r !== next).map(card).join('') +
    '<button class="btn wide" data-do="edit" data-id="">Make a new routine</button>';
}

function finder(it, i, e) {
  const unit = e.type === 'time' ? 'seconds' : 'reps', top = `<section class="card"><div class="row"><h2>${esc(e.name)}</h2><button class="link" data-do="remove-ex" data-i="${i}" aria-label="Remove ${esc(e.name)}">Remove</button></div>${e.tip ? `<p class="mute">${esc(e.tip)}</p>` : ''}`;
  if (e.type !== 'weight') return `${top}<p class="findh">Let’s see what you’ve got</p><p>Do as many good ${unit} as you can. Stop when your form slips.</p>
    <label style="margin:12px 0">How many ${unit}?<input inputmode="numeric" autocomplete="off" id="max-${i}"></label><button class="btn main wide" data-do="found-max" data-i="${i}">That’s my number</button></section>`;
  return `${top}<p class="findh">${it.find.tries ? `Try ${it.find.tries + 1}: ` : ''}Do 10 slow reps</p>
    <label>Weight (${me().unit})<input inputmode="decimal" autocomplete="off" data-find="${i}" value="${show(it.find.w)}"></label><p class="mute">Use the closest one your gym has and change the number to match.</p>
    <p style="margin:14px 0 8px"><b>How many more could you have done?</b></p><div class="feels">${FEELS.map(([id, a, b]) => `<button class="btn" data-do="feel" data-i="${i}" data-id="${id}">${a}<span class="mute">${b}</span></button>`).join('')}</div></section>`;
}

function workout() {
  const a = me().active;
  return header(a.name, `Started ${new Date(a.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`) +
    `<details class="card"><summary>Warm up first</summary><p class="mute">5 minutes of easy walking, cycling or rowing, then one light set of your first exercise.</p></details>` +
    a.items.map((it, i) => {
      const e = ex(it.ex);
      if (it.find) return finder(it, i, e);
      const prev = past(it.ex)[0], unit = e.type === 'time' ? 'sec' : 'reps';
      const plan = it.found != null ? { text: e.type === 'weight' ? `Found it: ${bestText(it.found, 'weight')} is your weight. ${it.sets.every(s => s.done) ? 'All done here.' : 'Finish the sets below with it.'}` : `Your best is ${bestText(it.found, e.type)}. The sets below are about 70% of that.` } : prescribe(it);
      const field = (s, j, k, label) => `<td><input inputmode="${k === 'w' ? 'decimal' : 'numeric'}" autocomplete="off" data-set="${i},${j},${k}" value="${k === 'w' ? show(s.w) : s.r}" aria-label="${esc(e.name)} set ${j + 1} ${label}"></td>`;
      return `<section class="card"><div class="row"><h2>${esc(e.name)}</h2><button class="link" data-do="remove-ex" data-i="${i}" aria-label="Remove ${esc(e.name)}">Remove</button></div>
      <p class="hint">${plan ? plan.text : `Aim for ${it.lo} to ${it.hi} ${unit}.`}</p>
      ${e.tip ? `<details><summary>How to do it</summary><p class="mute">${esc(e.tip)}</p></details>` : ''}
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
  if (!ids.length) return header('Progress') + says(other(p.id), 'stare', 'Nothing here yet. Finish a workout and your best lifts will show up.');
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
  const W = 340, H = 180, L = 44, R = 14, T = 40, B = 28;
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
    <image href="${faceSrc(me().id, 'happy')}" x="${x(last) - 30}" y="${Math.max(0, y(vals.at(-1)) - 42)}" width="38" height="38"/>
    ${pts.map((p, i) => { const s = `${date(p.t)}: ${bestText(p.v, type)}`; return `<circle class="hit" cx="${x(p)}" cy="${y(vals[i])}" r="18" tabindex="0" role="img" aria-label="${esc(s)}" data-tip="${esc(s)}"/>`; }).join('')}</svg>
    <p class="mute" id="tip" role="status">${date(last.t)}: ${bestText(last.v, type)}. Tap a dot for that day.</p>`;
}

function history() {
  const list = [...me().sessions].reverse();
  return header('History') + (list.length ? list.map(s => `<section class="card"><div class="row"><div><h2>${esc(s.name)}</h2><p class="mute">${date(s.start)}, ${Math.max(1, Math.round((s.end - s.start) / 60000))} min</p></div><button class="link" data-do="delete-session" data-id="${esc(s.id)}" aria-label="Delete ${esc(s.name)} from ${date(s.start)}">Delete</button></div>
    ${s.items.map(i => { const e = ex(i.ex); return `<p style="margin-top:10px"><b>${esc(e.name)}</b>${e.type === 'weight' ? ` <span class="mute">(${me().unit})</span>` : ''}<br><span class="mute">${i.sets.map(x => setText(x, e.type)).join(', ')}</span></p>`; }).join('')}</section>`).join('')
    : says(other(me().id), 'stare', 'No workouts yet. Suspicious.'));
}

function settings() {
  const p = me();
  openDialog(`<div class="stack"><div class="row"><h2>Settings</h2><button class="link" data-do="close">Done</button></div>
  <div class="row"><b>You’re ${NAMES[p.id]}</b><button class="btn" data-do="switch">I’m not ${NAMES[p.id]}</button></div>
  <button class="btn wide" data-do="schedule">Gym days and reminders</button>
  <label>Weights in<select id="set-unit"><option value="kg" ${p.unit === 'kg' ? 'selected' : ''}>Kilograms (kg)</option><option value="lb" ${p.unit === 'lb' ? 'selected' : ''}>Pounds (lb)</option></select></label>
  <label>Rest between sets<select id="set-rest">${[...new Set([30, 60, 90, 120, 180, p.rest])].sort((a, b) => a - b).map(s => `<option value="${s}" ${p.rest === s ? 'selected' : ''}>${s} seconds</option>`).join('')}</select></label>
  <h3>Testing</h3>${testing() ? '<button class="btn wide" data-do="test-menu">Try the funny stuff</button>' : '<p class="mute">Try anything on a copy of your data. Your real workouts and streak stay safe.</p><button class="btn wide" data-do="test-on">Turn on test mode</button>'}
  <h3>Faces</h3><p class="mute">${Object.keys(faces).length ? 'Our faces are on this phone. They aren’t part of backups, so keep the faces file.' : 'Add the private faces file. It stays on this phone.'}</p>
  <button class="btn wide" data-do="add-faces">${Object.keys(faces).length ? 'Replace our faces' : 'Add our faces'}</button>
  <h3>Backup</h3><p class="mute">Workouts are saved only on this phone. Save a backup now and then so you can’t lose them. If you’re both on this phone, it includes you both.</p>
  <button class="btn wide" data-do="export">Save a backup file</button><button class="btn wide" data-do="import">Restore from a backup</button>
  <button class="btn bad wide" data-do="delete-person">Delete ${NAMES[p.id]}’s data</button></div>`);
}

function schedule() {
  const p = me(), s = streak(p);
  days = [...planDays(p)];
  openDialog(`<div class="stack"><div class="row"><h2>Gym days</h2><button class="link" data-do="close">Cancel</button></div>${dayPicker()}
    <label>Time<input type="time" id="gym-time" value="${p.time}"></label>
    <button class="btn main wide" data-do="save-days">Save</button><button class="btn wide" data-do="calendar">Save and add to my calendar</button>
    <p class="mute">The calendar reminds you 30 minutes before. If you change your days later, delete the old calendar event first.</p>
    <h3>Sick, hurt or away?</h3><button class="btn wide" data-do="pause">${s.paused ? 'Unpause this week' : 'Pause this week'}</button><p class="mute">A paused week can’t break your streak. Rest up.</p></div>`);
}
function saveDays() {
  if (!days.length) { toast('Pick at least one day.'); return false; }
  const p = me(), t = $('#gym-time')?.value;
  if (t) p.time = t;
  if (String([...days].sort()) !== String([...planDays(p)].sort())) p.plan.push({ from: now(), days: [...days] });
  save(); return true;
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
  me().active.restEnd = now() + me().rest * 1000;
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
  const left = Math.ceil((a.restEnd - now()) / 1000);
  if (left <= 0) {
    // Stay quiet if the rest ended long ago, e.g. the app was closed.
    if (left > -10) { beep(); toast('Rest is over. Next set!'); phoenix('restOver'); }
    a.restEnd = 0; save(); letSleep(); box.hidden = true; return;
  }
  const phase = left <= 10 ? 'restEnd' : left <= me().rest / 2 ? 'restMid' : 'rest';
  if (box.hidden || box.dataset.phase !== phase) {
    box.dataset.phase = phase;
    box.innerHTML = `${face(other(me().id), { rest: 'normal', restMid: 'stare', restEnd: 'stop' }[phase])}<div><b></b><span>${line(phase, me().id)}</span></div><button data-do="more-rest">+30 sec</button><button data-do="skip-rest">Skip</button>`;
  }
  box.hidden = false;
  box.querySelector('b').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
setInterval(drawRest, 250);
document.addEventListener('visibilitychange', () => { if (!document.hidden && me()?.active?.restEnd) keepAwake(); });

// ---------- Actions ----------
function newItem({ ex: id, n, lo, hi }) {
  const it = { ex: id, n, lo, hi, sets: [], find: null, found: null }, plan = prescribe(it);
  if (plan) it.sets = Array.from({ length: n }, () => ({ w: plan.w, r: plan.r, done: false }));
  else it.find = { w: ex(id).type === 'weight' ? firstGuess(id) : '', tries: 0 };
  return it;
}
const blankItem = id => ({ ex: id, n: 3, lo: ex(id).type === 'time' ? 20 : 8, hi: ex(id).type === 'time' ? 40 : 12 });

function finish() {
  const p = me(), a = p.active;
  const items = a.items.map(i => ({ ...i, find: null, found: i.find && i.sets.length ? Math.min(i.sets.at(-1).w, i.find.w) : i.found, sets: i.sets.filter(s => s.done) })).filter(i => i.sets.length);
  if (!items.length) return toast('Tick off at least one set first.');
  const done = () => {
    const prs = items.filter(i => { const old = past(i.ex), t = ex(i.ex).type; return old.length && best(i.sets, t) > Math.max(...old.map(o => best(o.sets, t))); });
    p.sessions.push({ ...a, items, end: now(), restEnd: 0 });
    p.active = null; tab = 'workout'; letSleep(); save(); render(); scrollTo(0, 0);
    const run = streak(p).count, ups = items.filter(i => i.found == null && ex(i.ex).type === 'weight').map(i => [i, prescribe(i)]).filter(([, x]) => x?.up);
    const names = [...new Set(prs.map(i => esc(ex(i.ex).name)))].join(', ');
    openDialog(`<div class="stack party"><div class="duo">${face(p.id, 'happy')}${face(other(p.id), 'happy')}</div>
      <h2 class="shout">${prs.length ? line('pr', p.id) : 'WORKOUT DONE'}</h2>${prs.length ? `<p><b>New personal best:</b> ${names}</p>` : ''}
      <p class="streak">${run} workout streak</p>
      ${ups.length ? `<p><b>Going up next time:</b> ${ups.map(([i, x]) => `${esc(ex(i.ex).name)} to ${bestText(x.w, 'weight')}`).join(', ')}</p>` : ''}
      <p>${line('done', p.id)}</p>${says('phoenix', 'normal', phoenixLine('done'))}<button class="btn main wide" data-do="close">Swole</button></div>`);
    if (prs.length || [3, 10, 25, 50, 100].includes(run)) faceRain(p.id);
  };
  const left = a.items.flatMap(i => i.sets).filter(s => !s.done).length + a.items.filter(i => i.find).length;
  left ? ask('Finish now?', 'Some of it isn’t done yet. Only the sets you finished are saved.', 'Finish workout', done) : done();
}

async function sendFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function pickFile(use, wrong) {
  const f = document.createElement('input');
  f.type = 'file'; f.accept = '.json,application/json';
  f.onchange = async () => { try { use(await f.files[0].text()); } catch { toast(wrong); } };
  f.click();
}

function setTest(on) {
  letSleep();
  $('#rest').hidden = true;
  if ($('#dialog').open) closeDialog();
  if (on) { localStorage.setItem(TEST_KEY, JSON.stringify(db)); skip = '0'; localStorage.setItem(CLOCK_KEY, skip); }
  else { localStorage.removeItem(CLOCK_KEY); localStorage.removeItem(TEST_KEY); skip = null; }
  db = load(); draft = null; days = null; step = 0; tab = 'workout';
  render(); scrollTo(0, 0);
  toast(on ? 'Test mode on. Go wild.' : 'Back to your real workouts.');
}
const TRY = {
  'Phoenix pops up': () => phoenix('peek'),
  'Your swolemate pops up': () => peek(other(me().id), 'happy', line('peek', me().id)),
  'Personal best face rain': () => faceRain(me().id),
  'Rest timer, last 12 seconds': () => {
    if (!me().active) return toast('Start a workout first, then try this one.');
    me().active.restEnd = now() + 12000; save(); drawRest();
  },
  'Rest is over': () => { beep(); toast('Rest is over. Next set!'); phoenix('restOver'); },
};
const actions = {
  'test-on': () => setTest(true),
  'test-off': () => setTest(false),
  'test-day': () => { skip = String(dayStart(now(), 1) - dayStart(now()) + +skip); localStorage.setItem(CLOCK_KEY, skip); if (me()?.active) me().active.restEnd = 0; save(); render(); },
  'test-menu': () => me() ? openDialog(`<div class="stack"><div class="row"><h2>Try the funny stuff</h2><button class="link" data-do="close">Close</button></div>${Object.keys(TRY).map(n => `<button class="btn wide" data-do="try" data-id="${n}">${n}</button>`).join('')}</div>`) : toast('Pick who you are first.'),
  try: d => { closeDialog(); try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {} TRY[d.id](); },
  'intro-next': () => {
    if (step === 1 && !days.length) return toast('Pick at least one day.');
    if (step < 2) step++;
    else { const p = me(); p.joined = now(); p.plan = [{ from: p.joined, days: [...days] }]; p.ready = true; save(); }
    render(); scrollTo(0, 0);
  },
  'intro-back': () => { if (step) { step--; render(); scrollTo(0, 0); } else actions.switch(); },
  day: d => {
    const n = +d.id;
    days = days.includes(n) ? days.filter(x => x !== n) : [...days, n];
    document.querySelectorAll('.days button').forEach(b => b.setAttribute('aria-pressed', days.includes(+b.dataset.id)));
    $('#advice').textContent = dayAdvice(days);
  },
  schedule,
  'save-days': () => { if (saveDays()) { closeDialog(); render(); toast('Days saved.'); } },
  calendar: async () => {
    if (!saveDays()) return;
    closeDialog(); render();
    await sendFile(new File([calendarFile(me())], 'swolemates.ics', { type: 'text/calendar' }));
  },
  pause: () => { const p = me(), w = weekStart(now()); p.paused = p.paused.includes(w) ? p.paused.filter(x => x !== w) : [...p.paused, w]; save(); closeDialog(); render(); },
  feel: d => {
    const it = me().active.items[d.i];
    if (it.find.w === '') return toast('Type the weight you used first.');
    tryWeight(it, d.id); startRest(); save(); render();
    if (it.found != null) peek(other(me().id), 'happy', `${bestText(it.found, 'weight')}. That’s your number!`);
    else if (d.id === 'hard') phoenix('hard');
  },
  'found-max': d => {
    const v = Math.round(+$('#max-' + d.i).value);
    if (!(v > 0)) return toast('Type how many you did.');
    found(me().active.items[d.i], v); startRest(); save(); render();
    peek(other(me().id), 'happy', line('peek', me().id));
  },
  tab: d => { tab = d.id; render(); scrollTo(0, 0); },
  close: closeDialog,
  settings,
  start: d => {
    const r = me().routines.find(x => x.id === d.id);
    me().active = { id: uid(), name: r.name, start: now(), end: 0, restEnd: 0, items: r.items.map(newItem) };
    save(); render(); scrollTo(0, 0); phoenix('start');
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
      if (it.sets.every(x => x.done)) Math.random() < .5 ? phoenix('peek') : peek(other(me().id), 'happy', line('peek', me().id));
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
  discard: () => ask('Discard this workout?', 'Nothing from it will be saved.', 'Discard', () => { me().active = null; letSleep(); save(); render(); peek(me().id, 'pain', 'We don’t talk about this one.'); }),
  'more-rest': () => { me().active.restEnd += 30000; save(); drawRest(); Math.random() < .5 ? phoenix('more') : toast(line('more', me().id)); },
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
  'i-am': d => {
    if (!db.people.some(p => p.id === d.id)) db.people.push({ id: d.id, unit: 'lb', rest: 90, custom: [], sessions: [], active: null, ready: false, joined: now(), time: '17:00', paused: [], plan: [],
      routines: STARTER_ROUTINES.map(([n, items]) => ({ id: uid(), name: n, items: items.map(([id, sets, lo, hi]) => ({ ex: id, n: sets, lo, hi })) })) });
    db.current = d.id; tab = 'workout'; step = 0; days = null;
    navigator.storage?.persist?.().catch(() => {});
    save(); render(); scrollTo(0, 0);
  },
  switch: () => { closeDialog(); letSleep(); db.current = null; draft = null; save(); render(); scrollTo(0, 0); },
  'add-faces': () => pickFile(text => {
    const f = cleanFaces(JSON.parse(text));
    try { localStorage.setItem(FACES_KEY, JSON.stringify({ faces: f })); } catch { return toast('Not enough space to save the faces.'); }
    faces = f; $('#rest').hidden = true;
    if ($('#dialog').open) closeDialog();
    render(); toast('There we are. Gorgeous.');
  }, 'That isn’t the Swolemates faces file.'),
  'delete-person': () => ask(`Delete ${NAMES[me().id]}’s data?`, 'All their workouts and routines will be gone. This can’t be undone.', 'Delete everything', () => {
    db.people = db.people.filter(p => p.id !== db.current); db.current = null; draft = null; tab = 'workout'; letSleep(); save(); render();
  }),
  export: async () => {
    if (testing()) return toast('Leave test mode first, so you back up your real workouts.');
    const name = `swolemates-backup-${new Date().toISOString().slice(0, 10)}.json`, text = JSON.stringify(db);
    const file = new File([text], name, { type: 'application/json' });
    await sendFile(file);
  },
  import: () => pickFile(text => {
    const data = clean(JSON.parse(text));
    if (!data.people.length) throw new Error('empty');
    const go = () => { letSleep(); db = data; draft = null; tab = 'workout'; save(); render(); toast('Backup restored.'); };
    if (!db.people.length) return go();
    ask('Replace everything on this phone?', `The backup has data for ${data.people.map(p => NAMES[p.id]).join(', ')}. It replaces all workouts saved here now.`, 'Replace', go);
  }, 'That isn’t a Swolemates backup file.'),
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
  } else if (t.dataset.find) {
    const v = parseFloat(t.value.replace(',', '.'));
    me().active.items[t.dataset.find].find.w = v >= 0 ? toKg(v) : ''; save();
  } else if (t.dataset.draft) { const [i, k] = t.dataset.draft.split(','); draft.items[i][k] = t.value; }
  else if (t.id === 'rname') draft.name = t.value;
  else if (t.id === 'search') results(t.value);
});
document.addEventListener('focusin', e => { if (e.target.dataset?.set || e.target.dataset?.find) e.target.select(); });

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'chart-ex') { chartId = t.value; return render(); }
  if (t.id === 'set-unit') me().unit = t.value;
  else if (t.id === 'set-rest') me().rest = +t.value;
  else return;
  save(); render(); settings();
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target)), name = f.name.trim();
  if (!name) return toast('Type a name first.');
  if (e.target.id === 'custom') {
    const c = { id: uid(), name, group: 'Your own', type: f.type, tip: '' };
    me().custom.push(c); save(); actions.pick({ id: c.id });
  }
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
