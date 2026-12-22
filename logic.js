// Pure rules, no DOM. Checked by check.html.
const FEELINGS = ['שעמום', 'לחץ', 'בדידות', 'עייפות', 'כעס', 'אחר'];
const TRIGGERS = ['דחיתי משימה', 'סיימתי משהו', 'קיבלתי הודעה', 'נכנסתי למיטה', 'הייתה שיחה קשה', 'בלי סיבה ברורה'];
// iOS cannot report a download, so the store asks. The first answer is a sign.
const WANTS = ['משהו שכבר מחקתי', 'משהו חדש', 'עדכון', 'סתם להסתכל'];
// Names for a stop that a shortcut opened when no single marked place fits.
const PLACES = { app: 'האפליקציה', site: 'האתר', store: 'חנות האפליקציות', browser: 'הדפדפן' };
const TYPES = Object.keys(PLACES);
// Opening a marked place is one sign by itself. Each of these is one more.
const SIGNS = {
  hour: 'שעה קשה', repeat: 'כמה עצירות ברצף', around: 'מיד אחרי עצירה במקום אחר',
  past: 'שעה שחזרה לפני מעידות', feeling: 'הרגשה שחזרה לפני מעידות', again: 'הורדה חוזרת',
};
// Shown right before the choice: hard on the urge and its excuses, never on me. "on" ties a card to the moment.
const TRUTHS = [
  { id: 'next', on: c => c.fresh, text: 'מעידה אחת לא מחייבת עוד אחת.', more: 'המשפט "כבר נפלתי, אז לא משנה" הוא מה שהופך מעידה אחת לרצף. הוא לא נכון, ולא עובדים לפיו.', by: 'Larimer, Palmer & Marlatt, 1999', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6760427' },
  { id: 'night', on: c => c.signs.includes('hour'), text: 'ההחלטה כבר התקבלה. עכשיו רק מקיימים אותה.', more: 'השעות האלה סומנו מראש כקשות. לא פותחים את הדיון מחדש בכל לילה. מניחים את הטלפון.' },
  { id: 'door', on: c => c.signs.includes('repeat') || c.signs.includes('around'), text: 'זה לא במקרה. הדחף מחפש דלת אחרת.', more: 'כמה עצירות ברצף הן סימן לקום, לא לנסות שוב. הטלפון נשאר כאן, ואני עובר לחדר אחר.' },
  { id: 'first', on: c => ['store', 'browser'].includes(c.type), text: '"רק לבדוק" זה הצעד הראשון.', more: 'מעידות נבנות מהחלטות קטנות שנראות לא קשורות: להוריד, להיכנס רגע, רק לראות. כאן הכי קל לעצור.', by: 'Larimer, Palmer & Marlatt, 1999', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6760427' },
  { id: 'mine', on: c => c.drop, text: c => `אצלי הדחף כבר ירד מ-${c.drop[0]} ל-${c.drop[1]}.`, more: 'זה הממוצע שלי, לפני ואחרי העצירות שמדדתי. שווה לחכות גם הפעם.' },
  { id: 'feeling', on: c => c.feeling && c.feeling !== 'אחר', text: 'זו הרגשה, לא הוראה.', more: 'אפשר להרגיש את זה ולא לעשות עם זה כלום. מעידה לא פותרת את מה שיש מתחת.' },
  { id: 'want', text: 'הדחף מבטיח יותר ממה שהוא נותן.', more: 'במוח, לרצות וליהנות הם שני מנגנונים נפרדים. אפשר לרצות בכל הכוח משהו שכבר כמעט לא נהנים ממנו.', by: 'Berridge & Robinson, 2016', url: 'https://doi.org/10.1037/amp0000059' },
  { id: 'excuse', text: '"רק הפעם" נשמע נכון בכל פעם.', more: 'אם המשפט הזה כבר הופיע לפני מעידה, הוא לא נימוק. הוא הדפוס.' },
  { id: 'wave', text: 'הדחף לא חייב להיעלם כדי שלא אפעל לפיו.', more: 'בניסוי, מעשנים שלמדו רק להתבונן בדחף הרגישו אותו באותה עוצמה, ובכל זאת עישנו פחות בשבוע שאחרי.', by: 'Bowen & Marlatt, 2009', url: 'https://doi.org/10.1037/a0017127' },
  { id: 'bill', text: 'את המחיר משלמים מחר בבוקר.', more: 'איך ארגיש חמש דקות אחרי שזה ייגמר? לענות ביושר, ורק אז לבחור.' },
  { id: 'third', text: 'לצאת עכשיו זה נפוץ יותר ממה שנדמה.', more: 'במחקר על אפליקציה דומה, בערך שליש מהניסיונות נגמרו ביציאה אחרי השהיה קצרה.', by: 'Grüning, Riedel & Lorenz-Spreen, 2023', url: 'https://doi.org/10.1073/pnas.2213114120' },
];
// Shown beside the buttons while breathing, answering and doing a task.
const CHEERS = [
  'כבר עצרתי. זה כבר משהו.', 'אני מחליט, לא הדחף.', 'אפשר להרגיש את זה ולא לפעול.', 'לא חייבים לנצח את הדחף. מספיק לא לציית לו.',
  'אני יכול להישאר כאן עוד רגע.', 'מחר אשמח שעצרתי כאן.', 'הדחף לוחץ. אני לא ממהר.',
];
const NIGHTS = ['הטלפון נטען מחוץ לחדר', 'במיטה בלי טלפון', 'לישון עד חצות', 'ספר במקום מסך'];
const MIN_EVENTS = 10;
const DAY = 24 * 60 * 60 * 1000;

const minutes = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// Empty or equal bounds mean all day. The end is exclusive. A range may cross midnight.
function inHours(from, to, date) {
  if (!from || !to || from === to) return true;
  const now = date.getHours() * 60 + date.getMinutes();
  const a = minutes(from), b = minutes(to);
  return a < b ? now >= a && now < b : now >= a || now < b;
}

const planMatches = (plan, feeling, date) =>
  inHours(plan.from, plan.to, date) && (!plan.feeling || plan.feeling === feeling);

// "noted" is what I wrote down myself, a lapse or an urge that passed. It was never a stop.
const stops = events => events.filter(e => e.outcome !== 'noted');
const avoided = e => !e.lapse && (e.outcome === 'left' || e.outcome === 'noted');

// The card that fits now and was shown longest ago. Cards tied to the moment come first in the list, so they win a tie.
function pickTruth(events, ev, type, now = Date.now()) {
  const { before, after } = insights(events, now);
  const c = {
    type, signs: ev.signs, feeling: ev.feeling, fresh: events.some(e => e.lapse && now - e.at < DAY),
    drop: events.filter(e => e.before != null && e.after != null).length >= 3 && after < before && [before, after],
  };
  const last = id => events.findLastIndex(e => e.truth === id);
  const t = TRUTHS.filter(t => !t.on || t.on(c)).sort((a, b) => last(a.id) - last(b.id))[0];
  return { ...t, text: typeof t.text === 'function' ? t.text(c) : t.text };
}

// A night belongs to the evening it began in, so its day ends with the hard hours.
const sameNight = (risk, a, b) => startOfDay(a - minutes(risk.to) * 60000) === startOfDay(b - minutes(risk.to) * 60000);
const decided = (s, now = Date.now()) => s.risk.from && s.risk.to && s.tonight.text && sameNight(s.risk, s.tonight.at, now) ? s.tonight.text : '';
// Four hours ahead, while deciding is still easy.
function eveningNow(risk, date = new Date()) {
  if (!risk.from || !risk.to) return false;
  const h = (Number(risk.from.slice(0, 2)) + 20) % 24;
  return inHours(risk.from, risk.to, date) || inHours(String(h).padStart(2, '0') + risk.from.slice(2), risk.from, date);
}

// Only lapses the user marked count, and only from the last two months.
const lapses = (events, now) => events.filter(e => e.lapse && now - e.at < 60 * DAY);

function signs(s, target, now = Date.now()) {
  const recent = stops(s.events).filter(e => now - e.at < DAY / 48);
  const minute = t => new Date(t).getHours() * 60 + new Date(t).getMinutes();
  const sameHour = e => { const d = Math.abs(minute(e.at) - minute(now)); return Math.min(d, 1440 - d) <= 60; };
  return [
    s.risk.from && s.risk.to && inHours(s.risk.from, s.risk.to, new Date(now)) && 'hour',
    recent.length >= 2 && 'repeat',
    ['store', 'browser'].includes(target.type) && recent.some(e => e.target !== target.name) && 'around',
    lapses(s.events, now).filter(sameHour).length >= 2 && 'past',
  ].filter(Boolean);
}

// Known only once the feeling is picked, so it can turn a short stop into a full one.
const feelingSign = (events, feeling, now = Date.now()) =>
  !!feeling && lapses(events, now).filter(e => e.feeling === feeling).length >= 2;

// Short when opening the place is the only sign. Without a target I asked for the stop myself, so it is full.
function flowSteps(s, target, found) {
  const on = target?.steps || { checkin: true, reason: true, task: true };
  const start = ['breathe', ...(on.checkin && target?.type === 'store' ? ['want'] : [])];
  if (target && !found.length) return [...start, ...(on.checkin ? ['feeling'] : []), 'plan', 'decide'];
  return [...start, ...(on.checkin ? ['urge', 'feeling', 'trigger'] : []), 'plan',
    'truth', ...(on.reason && s.reasons.length ? ['reason'] : []), ...(on.task && s.tasks.length ? ['task'] : []), 'decide'];
}

// A sign found in the middle of a short stop: keep what was shown, then add everything else.
function growFlow(s, target, steps, i, sign) {
  const shown = steps.slice(0, i + 1);
  return [...shown, ...flowSteps(s, target, [sign]).filter(step => !shown.includes(step))];
}

// The place's own switch and hours. A general place has neither, so it always stops.
const stopsNow = (t, date = new Date()) => t.enabled !== false && inHours(t.from, t.to, date);

// Shortcuts open #flow/<type>, so no app name is ever in a link or in browser history.
function triggerTarget(targets, type) {
  if (!TYPES.includes(type)) return;
  const own = targets.filter(t => t.type === type);
  return own.length === 1 ? own[0] : { type, name: PLACES[type], allow: 5 };
}
// Gives the shortcut every minute of the pass as yyyyMMddHHmm, so it only has to find the current one in the text.
// Only the store can be opened again without naming an app.
// The code says which app it is for. The shortcut makes it from the name, so the name itself never gets here.
function passLink(t, code = '', now = new Date()) {
  const two = n => String(n).padStart(2, '0');
  const minutes = Array.from({ length: t.allow + 1 }, (_, i) => new Date(+now + i * 60000))
    .map(d => d.getFullYear() + [d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()].map(two).join(''));
  return `shortcuts://x-callback-url/run-shortcut?name=pause-stop&input=text&text=pass%20${[code, ...minutes].filter(Boolean).join('%20')}${t.type === 'store' ? '&x-success=itms-apps%3A%2F%2F' : ''}`;
}
// I already chose to continue and the pass should still be open. A stop now means the phone missed it.
const passMissed = (events, code, allow, now = Date.now()) => events.some(e => e.outcome === 'continued' && (e.code || '') === code && e.at <= now && now - e.at < allow * 60000);

const startOfDay = t => new Date(t).setHours(0, 0, 0, 0);

const countBy = (events, key) => {
  const counts = new Map();
  for (const e of events) if (e[key]) counts.set(e[key], (counts.get(e[key]) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
};

function insights(all, now = Date.now()) {
  const events = stops(all);
  const left = events.filter(e => e.outcome === 'left').length;
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(startOfDay(now));
    d.setDate(d.getDate() - 13 + i);
    const own = events.filter(e => startOfDay(e.at) === d.getTime());
    const l = own.filter(e => e.outcome === 'left').length;
    return { at: d.getTime(), left: l, other: own.length - l };
  });
  const hours = Array(24).fill(0);
  for (const e of events) hours[new Date(e.at).getHours()]++;
  const rated = events.filter(e => e.before != null && e.after != null);
  const mean = key => rated.length ? Math.round(rated.reduce((sum, e) => sum + e[key], 0) / rated.length * 10) / 10 : null;
  return {
    before: mean('before'), after: mean('after'),
    enough: events.length >= MIN_EVENTS, total: events.length, left,
    share: events.length ? Math.round(left / events.length * 100) : 0,
    days, hours, feelings: countBy(events, 'feeling'), triggers: countBy(events, 'trigger'),
  };
}

// Lapses next to the ones avoided, for the last eight weeks. The newest week ends today.
function record(events, now = Date.now()) {
  const day = back => { const d = new Date(startOfDay(now)); d.setDate(d.getDate() - back); return d.getTime(); };
  return Array.from({ length: 8 }, (_, i) => {
    const from = day(7 * (7 - i) + 6), to = day(7 * (7 - i) - 1), own = events.filter(e => e.at >= from && e.at < to);
    return { from, avoided: own.filter(avoided).length, lapses: own.filter(e => e.lapse).length };
  });
}

const emptyState = () => ({
  version: 1, theme: 'auto', breath: 10, lastExport: 0,
  targets: [], reasons: [], plans: [], events: [], risk: { from: '22:00', to: '06:00' }, nights: true, tonight: { at: 0, text: '' }, contact: { name: '', phone: '', via: 'tel' },
  tasks: [
    { id: 't1', text: 'לשתות כוס מים', min: 1 }, { id: 't2', text: 'לצאת מהחדר', min: 2 },
    { id: 't3', text: '10 סקוואטים', min: 1 }, { id: 't4', text: 'לשטוף פנים', min: 1 },
    { id: 't5', text: 'לצאת רגע החוצה', min: 3 },
  ],
});

// Rebuilds imported data field by field, so a damaged or edited file cannot break the app.
function cleanImport(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.events) || !Array.isArray(raw.targets)) throw new Error('bad file');
  const base = emptyState();
  const str = (v, max = 500) => typeof v === 'string' ? v.slice(0, max) : '';
  const num = (v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
  const rate = v => Number.isFinite(v) ? num(v, 0, 10, null) : null;
  const time = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '';
  const pick = (v, list, d) => list.includes(v) ? v : d;
  const list = (v, f) => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object').map((x, i) => ({ id: str(x.id, 60) || `i${i}`, ...f(x) }));
  const c = raw.contact || {};
  return {
    ...base,
    theme: pick(raw.theme, ['auto', 'light', 'dark'], 'auto'),
    breath: pick(raw.breath, [10, 20, 30], 10),
    lastExport: num(raw.lastExport, 0, Infinity, 0),
    contact: { name: str(c.name, 60), phone: str(c.phone, 30), via: pick(c.via, ['tel', 'wa'], 'tel') },
    // Data from before the default hours gets them once. After that, hours I clear stay clear.
    risk: raw.nights || raw.risk?.from || raw.risk?.to ? { from: time(raw.risk?.from), to: time(raw.risk?.to) } : base.risk,
    tonight: { at: num(raw.tonight?.at, 0, 8e15, 0), text: str(raw.tonight?.text, 120) },
    targets: list(raw.targets, t => ({
      type: pick(t.type, TYPES, 'app'), name: str(t.name, 80), enabled: t.enabled !== false,
      from: time(t.from), to: time(t.to), allow: num(t.allow, 1, 60, 5),
      steps: { checkin: t.steps?.checkin !== false, reason: t.steps?.reason !== false, task: t.steps?.task !== false },
    })),
    reasons: list(raw.reasons, r => ({ text: str(r.text), photo: /^data:image\/(jpeg|png|webp);base64,/.test(r.photo) ? r.photo : '' })),
    tasks: list(raw.tasks, t => ({ text: str(t.text, 120), min: num(t.min, 1, 3, 2) })),
    plans: list(raw.plans, p => ({ from: time(p.from), to: time(p.to), feeling: pick(p.feeling, FEELINGS, ''), text: str(p.text) })),
    events: list(raw.events, e => ({
      at: num(e.at, 0, 8e15, 0), target: str(e.target, 80), code: str(e.code, 64), outcome: pick(e.outcome, ['left', 'continued', 'abandoned', 'noted'], 'abandoned'),
      before: rate(e.before), after: rate(e.after), feeling: pick(e.feeling, FEELINGS, ''), trigger: pick(e.trigger, TRIGGERS, ''), want: pick(e.want, WANTS, ''),
      helped: str(e.helped, 120), lapse: typeof e.lapse === 'boolean' ? e.lapse : null, note: str(e.note), truth: pick(e.truth, TRUTHS.map(t => t.id), ''), signs: Object.keys(SIGNS).filter(k => Array.isArray(e.signs) && e.signs.includes(k)),
    })),
  };
}

const contactLink = c => {
  const digits = c.phone.replace(/[^\d+]/g, '');
  if (!digits) return '';
  return c.via === 'wa' ? `https://wa.me/${digits.replace(/^\+/, '').replace(/^0/, '972')}` : `tel:${digits}`;
};

// Earlier versions opened with invented data. This keeps only what the user added.
function dropSample(s) {
  const own = list => list.filter(x => !/^(demo-.*|d\d+|r1|r2|p1)$/.test(x.id));
  const sampleRisk = s.risk.from === '22:00' && s.risk.to === '02:00';
  return { ...s, demo: false, lastExport: 0, events: own(s.events), targets: own(s.targets), reasons: own(s.reasons), plans: own(s.plans), risk: sampleRisk ? { from: '', to: '' } : s.risk };
}
