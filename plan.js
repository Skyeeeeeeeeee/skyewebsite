// The coaching brain: starting weights, what to lift next, schedule and streaks.

// ---------- Weights ----------
// [first guess in lb, kind]. Guesses are light on purpose: it's quicker and safer to work up.
const START = {
  'goblet-squat': [15, 'db'], 'leg-press': [50, 'mc'], 'back-squat': [45, 'bb'], rdl: [15, 'db'], deadlift: [45, 'bb'],
  'leg-curl': [30, 'mc'], 'leg-extension': [30, 'mc'], lunge: [10, 'db'], 'calf-raise': [10, 'db'], 'chest-press': [30, 'mc'],
  'db-bench': [15, 'db'], bench: [45, 'bb'], 'lat-pulldown': [40, 'mc'], 'cable-row': [40, 'mc'], 'db-row': [15, 'db'],
  'shoulder-press': [10, 'db'], 'lateral-raise': [5, 'db'], 'bicep-curl': [10, 'db'], 'tricep-pushdown': [20, 'mc'], 'cable-crunch': [30, 'mc'],
};
const STEP = { lb: { db: 5, mc: 10, bb: 5 }, kg: { db: 2, mc: 5, bb: 2.5 } };
const stepOf = id => STEP[me().unit][START[id]?.[1] || 'db'];
const inUnit = kg => me().unit === 'lb' ? kg / LB : kg;
// Nearest weight a gym is likely to have, never below one step. Takes and returns kg.
const snap = (id, kg) => { const s = stepOf(id); return toKg(Math.max(1, Math.round(inUnit(kg) / s)) * s); };
const nudge = (id, kg, steps) => { const s = stepOf(id); return toKg(Math.max(steps < 0 ? Math.min(s, inUnit(kg)) : 0, +(inUnit(kg) + steps * s).toFixed(2))); };
const firstGuess = id => snap(id, (START[id]?.[0] || 10) * LB);

// What to do for an exercise today, worked out from the last time it was done. null = never done it.
function prescribe({ ex: id, lo, hi }) {
  const prev = past(id)[0], type = ex(id).type;
  if (!prev) return null;
  if (type !== 'weight') {
    const u = type === 'time' ? 'seconds' : 'reps', more = type === 'time' ? 5 : 1;
    if (prev.found != null) { const r = Math.max(1, Math.round(prev.found * .7)); return { w: '', r, text: `Aim for ${r} ${u} each set. That’s about 70% of your best.` }; }
    const r = Math.min(...prev.sets.map(s => s.r));
    return { w: '', r, text: `Try for ${r + more} ${u} each set, a little more than last time.` };
  }
  const range = `${lo} to ${hi} reps`;
  if (prev.found != null) return { w: prev.found, r: Math.min(hi, Math.max(lo, 10)), text: `Use ${bestText(prev.found, type)}, the weight you found. Aim for ${range}.` };
  const w = prev.sets.at(-1).w;
  if (prev.sets.length >= prev.n && prev.sets.every(s => s.w === w && s.r >= hi)) {
    const up = nudge(id, w, 1);
    return { w: up, r: lo, up: true, text: `Go up to ${bestText(up, type)}! You hit ${hi} on every set. Fewer reps today is normal. Aim for ${range}.` };
  }
  if (prev.sets.every(s => s.r < lo)) {
    const down = nudge(id, w, -1);
    if (down < w) return { w: down, r: lo, text: `Drop to ${bestText(down, type)} and build back up. Aim for ${range}.` };
  }
  return { w, r: prev.sets.at(-1).r, text: `Stay at ${bestText(w, type)}. Aim for ${range}, and try to beat last time by a rep.` };
}

const FEELS = [
  ['way', 'Way too easy', 'I had 6 or more left'],
  ['easy', 'A bit easy', 'I had 4 or 5 left'],
  ['right', 'Just right', 'I had 2 or 3 left'],
  ['hard', 'Too hard', '1 or none left, or it got sloppy'],
];
// One try while finding a weight. Changes the item in place.
function tryWeight(it, feel) {
  const f = it.find, w = f.w;
  if (feel !== 'hard') it.sets.push({ w, r: 10, done: true });
  f.tries++;
  if (feel === 'way') f.w = Math.max(nudge(it.ex, w, 2), snap(it.ex, w * 1.25));
  else if (feel === 'easy') f.w = nudge(it.ex, w, 1);
  else if (feel === 'right') found(it, w);
  else if (it.sets.length) found(it, it.sets.at(-1).w);
  else {
    const less = Math.min(nudge(it.ex, w, -1), snap(it.ex, w * .8));
    less < w ? f.w = less : found(it, w); // already the lightest there is
  }
}
function found(it, v) {
  const weight = ex(it.ex).type === 'weight';
  it.found = v; it.find = null;
  if (!weight) it.sets.push({ w: '', r: v, done: true });
  while (it.sets.length < it.n) it.sets.push(weight ? { w: v, r: 10, done: false } : { w: '', r: Math.max(1, Math.round(v * .7)), done: false });
}

// ---------- Schedule and streak ----------
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dayStart = (t, add = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + add).getTime(); };
const weekStart = t => dayStart(t, -((new Date(t).getDay() + 6) % 7));
const planDays = p => p.plan.at(-1)?.days || [];
const trained = p => new Set(p.sessions.map(s => dayStart(s.start)));

// A week counts if you trained as many days as you planned, on any days. Rest days never hurt a streak,
// and the streak only ends once a week is over. Paused weeks can't end it.
function streak(p, now = Date.now()) {
  const days = trained(p), first = Math.min(p.joined, ...days), thisWeek = weekStart(now);
  let count = 0, top = 0, info;
  for (let w = weekStart(first); w <= thisWeek; w = dayStart(w, 7)) {
    const end = dayStart(w, 7), plan = (p.plan.filter(x => x.from < end).at(-1) || p.plan[0])?.days || [];
    const did = [...days].filter(d => d >= w && d < end).length;
    // In the very first week, only days from when you joined are expected
    const goal = DAYS.filter(([d], i) => plan.includes(d) && dayStart(w, i) >= dayStart(first)).length;
    const paused = p.paused.includes(w);
    count = w < thisWeek && !paused && did < goal ? 0 : count + did;
    top = Math.max(top, count);
    info = { goal, did, paused, week: w };
  }
  return { count, top, ...info };
}
function nextDay(p, now = Date.now()) {
  const days = planDays(p), done = trained(p).has(dayStart(now));
  for (let i = done ? 1 : 0; i < 8; i++) if (days.includes(new Date(dayStart(now, i)).getDay())) return i;
  return null;
}
function dayAdvice(days) {
  if (!days.length) return 'Pick at least one day.';
  const back = days.some(d => days.includes((d + 1) % 7));
  if (days.length > 4) return 'That’s a lot for starting out. Muscles grow on rest days, so 3 is the sweet spot.';
  if (back) return 'Some of these are back to back. Each workout uses your whole body, so leave a day between if you can.';
  if (days.length < 3) return 'Good start. 3 days works even better if you can fit it in.';
  return 'Perfect. 3 days with rest in between is ideal for beginners.';
}
function calendarFile(p) {
  const pad = n => String(n).padStart(2, '0'), [h, m] = p.time.split(':');
  const days = planDays(p), at = new Date();
  while (!days.includes(at.getDay())) at.setDate(at.getDate() + 1);
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Swolemates//EN', 'BEGIN:VEVENT', `UID:swolemates-${p.id}-${stamp}`, `DTSTAMP:${stamp}`,
    `DTSTART:${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}T${h}${m}00`, 'DURATION:PT1H',
    `RRULE:FREQ=WEEKLY;BYDAY=${days.map(d => LONG[d].slice(0, 2).toUpperCase()).join(',')}`, 'SUMMARY:Gym with your swolemate',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Gym time', 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

// ---------- Words for people who have never done this ----------
const GUIDE = [
  ['What are we trying to do?', `Three goals: <b>get stronger</b>, <b>build muscle everywhere</b>, and <b>get fitter</b>. You train your whole body each time, so every muscle gets worked 2 or 3 times a week. That suits beginners better than a separate “arm day” or “leg day”.`],
  ['How does that build muscle?', `You lift something a bit challenging, then eat and sleep, and your body builds back slightly stronger. Then you lift slightly more. The app keeps track of the “slightly more” part.`],
  ['What are reps and sets?', `A <b>rep</b> is doing the move once. A <b>set</b> is a group of reps without stopping. “3 sets of 10” means 10 reps, rest, 10 reps, rest, 10 reps.`],
  ['How hard should it feel?', `Stop when you could do 2 or 3 more good reps. The last few should be slow, but not ugly. You don’t need to go until you can’t move.`],
  ['When do we go up in weight?', `When you hit the top number of reps on every set, the app bumps the weight next time. You’ll do fewer reps at the new weight, then build back up. If it’s too heavy, it brings you back down.`],
  ['What does each workout cover?', `<b>Full body A:</b> front of legs, chest, back, back of legs, biceps, core.<br><b>Full body B:</b> legs, shoulders, back, hamstrings and butt, triceps, core.<br>You swap between A and B each time.`],
  ['How do we warm up?', `5 minutes of easy walking, cycling or rowing. Then do one light set of your first exercise before the real sets.`],
  ['What about cardio?', `For fitness, add 20 to 30 minutes on 1 or 2 rest days: a brisk walk, bike, swim or a sport you like. You should be able to talk while you do it.`],
  ['What should we eat?', `Eat enough, and have some protein at each meal, like eggs, chicken, fish, tofu, beans or yogurt. Drink water. You don’t need supplements.`],
  ['Why rest days?', `Muscle is built while you recover, not while you lift. Aim for 8 or more hours of sleep.`],
  ['When will we see results?', `Weeks 1 to 4: moves feel easier and weights go up fast. Around weeks 8 to 12: you may start to see it. Everyone’s different, so compare yourself with your last workout, not with each other.`],
  ['Is being sore normal?', `Yes, especially in the first 2 weeks, and it’s often worst 1 or 2 days later. Light movement helps. You don’t need to be sore for it to be working.`],
  ['When should we stop?', `Stop the exercise if you feel sharp or sudden pain. Stop the workout and get help if you feel dizzy, faint or have chest pain. If you have an injury or health condition, check with a doctor before you start.`],
  ['What if we don’t know how a machine works?', `Ask the staff. It’s their job and they get asked all day. Most machines also have a picture showing how to use them.`],
];
