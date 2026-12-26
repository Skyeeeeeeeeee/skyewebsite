// Faces, jokes and silliness. Change any of the lines below to your own inside jokes.
// Photos are never in this repo: they're loaded from a private file and kept on the phone.
const FACES_KEY = 'swolemates-faces';
const NAMES = { skye: 'Skye', allan: 'Allan' };
const other = who => who === 'skye' ? 'allan' : 'skye';
const MOODS = {
  skye: { happy: 'skye_happy', normal: 'skye_blank', stare: 'skye_close', stop: 'skye_stop', pain: 'skye_pain' },
  allan: { happy: 'allan_happy', normal: 'allan_smirk', stare: 'allan_side', stop: 'allan_mad', pain: 'allan_mad' },
  phoenix: { normal: 'phoenix' },
};

// {me} is whoever is training, {bro} is the other one
const LINES = {
  first: ['Day one. Nobody look at us.', 'We have no idea what we’re doing. Let’s go.'],
  hello: ['Oh good, you’re here. Carry the heavy ones.', 'Today we lift. Tomorrow we can’t use stairs.', 'I believe in you. Legally I have to.', 'Less scrolling, more rolling (your shoulders).'],
  late: ['Oh, look who remembered the gym.', '{me}?? I thought you moved away.', 'The dumbbells were asking about you.'],
  rest: ['Breathe, {me}.', 'Hydrate or diedrate.', 'Nice. Sit.'],
  restMid: ['I’m watching you.', 'Put the phone down.', 'You good?'],
  restEnd: ['GET UP.', 'UP. UP. UP.', 'No more sitting.'],
  more: ['Another 30?? Cozy.', '{bro} saw that.', 'Want a blanket too?'],
  peek: ['LIGHT WEIGHT!', 'Who IS that?!', 'Ok I see you, {me}.', 'That looked almost easy.'],
  done: ['Two newbies walked into a gym. Two swolemates walked out.', 'Go eat something. That’s an order.', 'Certified slightly less newbie.', 'Tell {bro} you did double.'],
  pr: ['STRONGEST {me} EVER RECORDED', 'SOMEBODY STOP {me}', '{bro} is shaking right now'],
};

// Phoenix from VALORANT. Real voice lines only, word for word, from
// https://wiki.playvalorant.com/en-us/Phoenix/Quotes (Riot Games). Don't make any up!
const PHOENIX = {
  start: ['Let’s make this quick bro, I got things to do.', 'Yes, yes, it’s me, autographs if we survive, yeah?', 'Keep a healthy distance! I burn hot!', 'You want me serious? You got it!', 'Let’s go!'],
  peek: ['Keep it hot!', 'I got you, bruv!', 'That was easy!', 'Y’all better keep up!', 'Hey that’s not bad.', 'Oh, okay! We back in it now!'],
  more: ['Look, don’t start restin’. There’s still work to do.'],
  restOver: ['I’m twitchy here, let’s go already.', 'Look, don’t start restin’. There’s still work to do.', 'Let’s go!'],
  hard: ['Knock me down, I’ll get right back up.', 'Let’s turn this around, squad!'],
  done: ['And that’s how it gets done!', 'Oh man I was just getting warmed up!', 'Feels good to stretch my wings.', 'That was easy!', 'Okay I’m feelin’ good about that.', 'Oh, okay! We back in it now!'],
};
let lastLine;
function phoenixLine(kind) {
  const l = PHOENIX[kind].filter(x => x !== lastLine || PHOENIX[kind].length === 1);
  return lastLine = l[Math.floor(Math.random() * l.length)];
}
const phoenix = kind => peek('phoenix', 'normal', phoenixLine(kind));

let faces = {};
try { faces = cleanFaces(JSON.parse(localStorage.getItem(FACES_KEY))); } catch {}
function cleanFaces(d) {
  const ok = {};
  for (const id of new Set(Object.values(MOODS).flatMap(Object.values))) {
    if (/^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(d.faces[id])) ok[id] = d.faces[id];
  }
  if (!Object.keys(ok).length) throw new Error('no faces');
  return ok;
}

// Shown until the faces file is added
const CARTOON = {
  skye: `<g fill="#1d1a1a"><circle cx="50" cy="26" r="20"/><circle cx="28" cy="34" r="17"/><circle cx="72" cy="34" r="17"/><circle cx="19" cy="52" r="14"/><circle cx="81" cy="52" r="14"/></g><ellipse cx="50" cy="58" rx="27" ry="32" fill="#e0a878"/><g fill="#1d1a1a"><circle cx="35" cy="32" r="10"/><circle cx="50" cy="29" r="10"/><circle cx="65" cy="32" r="10"/></g><g fill="none" stroke="#1d1a1a" stroke-width="3"><circle cx="38" cy="56" r="9"/><circle cx="62" cy="56" r="9"/><path d="M47 56h6M43 76q7 5 14 0"/></g><circle cx="38" cy="56" r="2.5"/><circle cx="62" cy="56" r="2.5"/>`,
  allan: `<path d="M18 58Q12 10 50 10T82 58L74 62V40H26V62Z" fill="#1d1a1a"/><ellipse cx="50" cy="58" rx="27" ry="32" fill="#e8b98c"/><path d="M50 18Q26 22 21 58Q34 50 50 26Q66 50 79 58Q74 22 50 18Z" fill="#1d1a1a"/><circle cx="39" cy="58" r="3"/><circle cx="61" cy="58" r="3"/><path d="M40 74q10 9 20 0" fill="none" stroke="#1d1a1a" stroke-width="3"/>`,
};
CARTOON.phoenix = '<path d="M52 5Q58 28 74 42Q88 60 78 78Q68 95 50 95Q30 95 21 77Q13 58 29 42Q32 54 40 56Q36 28 52 5Z" fill="#f4772e"/><path d="M52 46Q66 62 63 76Q59 88 50 88Q39 87 37 75Q37 66 45 60Q50 56 52 46Z" fill="#ffd25e"/>';
const cartoonSrc = who => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${CARTOON[who]}</svg>`);
const faceSrc = (who, mood) => faces[MOODS[who][mood]] || faces[MOODS[who].normal] || cartoonSrc(who);
const face = (who, mood, cls = '') => `<img class="face ${cls}" src="${faceSrc(who, mood)}" alt="">`;
const line = (kind, who, seed = Math.random()) => {
  const l = LINES[kind];
  return l[Math.floor(seed * l.length) % l.length].replaceAll('{me}', NAMES[who]).replaceAll('{bro}', NAMES[other(who)]);
};
const says = (who, mood, text) => `<div class="says">${face(who, mood)}<p>${text}</p></div>`;

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function faceRain(who) {
  if (calm()) return;
  const box = document.createElement('div');
  box.className = 'rain';
  box.innerHTML = Array.from({ length: 26 }, (_, i) => `<img src="${faceSrc(i % 3 ? who : other(who), 'happy')}" alt="" style="left:${Math.random() * 90}%;width:${44 + Math.random() * 50}px;animation-delay:${Math.random() * 1.8}s;--spin:${Math.random() * 720 - 360}deg">`).join('');
  document.body.append(box);
  box.showPopover?.call(Object.assign(box, { popover: 'manual' })); // sit above the pop-up
  setTimeout(() => box.remove(), 5000);
}
let peekTimer;
function peek(who, mood, text) {
  $('#peek')?.remove(); clearTimeout(peekTimer);
  const p = document.createElement('div');
  p.id = 'peek';
  if (who === 'phoenix') p.className = 'left';
  p.innerHTML = `<p>${text}</p>${face(who, mood)}`;
  document.body.append(p);
  peekTimer = setTimeout(() => p.remove(), 3000);
}
