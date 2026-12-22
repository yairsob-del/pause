// Pure rules, no DOM. Checked by check.html.
const FEELINGS = ['שעמום', 'לחץ', 'בדידות', 'עייפות', 'כעס', 'אחר'];
const TRIGGERS = ['דחיתי משימה', 'סיימתי משהו', 'קיבלתי הודעה', 'נכנסתי למיטה', 'הייתה שיחה קשה', 'בלי סיבה ברורה'];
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

const startOfDay = t => new Date(t).setHours(0, 0, 0, 0);

const countBy = (events, key) => {
  const counts = new Map();
  for (const e of events) if (e[key]) counts.set(e[key], (counts.get(e[key]) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
};

function insights(events, now = Date.now()) {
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

const emptyState = () => ({
  version: 1, demo: false, theme: 'auto', breath: 10, lastExport: 0,
  targets: [], reasons: [], plans: [], events: [], contact: { name: '', phone: '', via: 'tel' },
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
    targets: list(raw.targets, t => ({
      type: pick(t.type, ['app', 'site'], 'app'), name: str(t.name, 80), enabled: t.enabled !== false,
      from: time(t.from), to: time(t.to), allow: num(t.allow, 1, 60, 5),
      steps: { checkin: t.steps?.checkin !== false, reason: t.steps?.reason !== false, task: t.steps?.task !== false },
    })),
    reasons: list(raw.reasons, r => ({ text: str(r.text), photo: /^data:image\/(jpeg|png|webp);base64,/.test(r.photo) ? r.photo : '' })),
    tasks: list(raw.tasks, t => ({ text: str(t.text, 120), min: num(t.min, 1, 3, 2) })),
    plans: list(raw.plans, p => ({ from: time(p.from), to: time(p.to), feeling: pick(p.feeling, FEELINGS, ''), text: str(p.text) })),
    events: list(raw.events, e => ({
      at: num(e.at, 0, 8e15, 0), target: str(e.target, 80), outcome: pick(e.outcome, ['left', 'continued', 'abandoned'], 'abandoned'),
      before: rate(e.before), after: rate(e.after), feeling: pick(e.feeling, FEELINGS, ''), trigger: pick(e.trigger, TRIGGERS, ''),
      helped: str(e.helped, 120), lapse: e.lapse === true,
    })),
  };
}

const contactLink = c => {
  const digits = c.phone.replace(/[^\d+]/g, '');
  if (!digits) return '';
  return c.via === 'wa' ? `https://wa.me/${digits.replace(/^\+/, '').replace(/^0/, '972')}` : `tel:${digits}`;
};

// Invented history, so the finished screens can be seen before real use.
function demoState(now = Date.now()) {
  const s = emptyState();
  s.demo = true;
  s.lastExport = now - 9 * DAY;
  const steps = { checkin: true, reason: true, task: true };
  s.targets = [
    { id: 'demo-app', type: 'app', name: 'אפליקציה לדוגמה', enabled: true, from: '', to: '', allow: 5, steps: { ...steps } },
    { id: 'demo-site', type: 'site', name: 'example.com', enabled: true, from: '21:00', to: '06:00', allow: 5, steps: { ...steps } },
  ];
  s.reasons = [
    { id: 'r1', text: 'בבוקר אני רוצה לקום עם ראש שקט.', photo: '' },
    { id: 'r2', text: 'הערב הזה שלי. אני בוחר מה לעשות איתו.', photo: '' },
  ];
  s.plans = [{ id: 'p1', from: '23:00', to: '05:00', feeling: 'שעמום', text: 'הטלפון עובר לסלון ואני לוקח ספר למיטה.' }];
  const hours = [23, 22, 14, 23, 0, 21, 23, 17, 22, 23, 9, 23];
  for (let i = 0; i < 34; i++) {
    const at = new Date(now - (i * 0.4 + 0.3) * DAY);
    at.setHours(hours[i % hours.length], i * 17 % 60, 0, 0);
    if (at.getTime() > now) at.setDate(at.getDate() - 1);
    const outcome = i % 4 === 1 ? 'continued' : i % 13 === 6 ? 'abandoned' : 'left';
    const before = 5 + i % 5;
    s.events.push({
      id: `d${i}`, at: at.getTime(), target: s.targets[i % 3 ? 0 : 1].name, outcome, before,
      after: outcome === 'left' ? before - 1 - i % 4 : before, feeling: FEELINGS[[0, 3, 0, 1, 0, 2][i % 6]],
      trigger: TRIGGERS[[3, 0, 3, 5, 1][i % 5]], helped: '', lapse: false,
    });
  }
  s.events.sort((a, b) => a.at - b.at);
  return s;
}
