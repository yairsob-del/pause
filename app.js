const KEY = 'pause-design';
const root = document.getElementById('app');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const night = matchMedia('(prefers-color-scheme: dark)');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- State ----------
// shortcut: localStorage holds about 5 MB, move the photos to IndexedDB if that fills up
let raw = null, full = false;
let state = load();
let flow = null;
let cleanup = () => {};
let notice = '';
// A newer version is ready. It loads on the way home, so it never cuts a stop or a form.
let stale = false;

// Rebuilt field by field like a backup file, so damaged data cannot leave an empty screen.
function load() {
  try {
    raw = localStorage.getItem(KEY);
    const saved = JSON.parse(raw);
    return saved ? cleanImport(saved.demo ? dropSample(saved) : saved) : emptyState();
  } catch {
    try { if (raw) localStorage.setItem(`${KEY}-damaged`, raw); } catch { /* nothing more to do */ }
    return emptyState();
  }
}
function save() {
  const text = JSON.stringify(state);
  try { localStorage.setItem(KEY, text); raw = text; full = false; } catch { full = true; }
  return !full;
}
// Every stop opens a new tab. Without this an old tab would save its old copy over the newer stops.
function sync() {
  try { if (localStorage.getItem(KEY) === raw) return; } catch { return; }
  // The open page still holds the old objects, so they are updated and not replaced. Otherwise its next change is lost.
  const old = state;
  state = load();
  for (const k of ['contact', 'risk']) state[k] = Object.assign(old[k], state[k]);
  for (const k of ['events', 'targets', 'reasons', 'tasks', 'plans']) state[k] = state[k].map(x => Object.assign(old[k].find(o => o.id === x.id) || {}, x));
  if (flow?.ev && !state.events.includes(flow.ev)) state.events.push(flow.ev);
  // A page with fields stays as it is, so nothing typed is erased.
  if (!flow && !root.querySelector('textarea, input:not([type=checkbox])')) render();
}
addEventListener('storage', e => { if (e.key === KEY) sync(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
function applyTheme() {
  const dark = state.theme === 'dark' || (state.theme === 'auto' && night.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  // Same as the top of the sky in sea.js, so the status bar blends in.
  document.querySelector('meta[name="theme-color"]').content = dark ? '#0B1122' : '#F5F5F0';
  Sea.draw();
}

// ---------- DOM helpers ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k.startsWith('--')) el.style.setProperty(k, v);
    else if (k === 'value' || k === 'checked') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return el;
}
const btn = (cls, text, onclick) => h('button', { class: cls, type: 'button', onclick }, text);
const link = (cls, text, href) => h('a', { class: cls, href }, text);
const title = text => h('h1', { tabindex: -1, class: 'above' }, text);
const go = hash => { location.hash === `#${hash}` ? render() : location.hash = hash; };
const times = n => n === 1 ? 'פעם אחת' : `${n} פעמים`;
const mins = n => n === 1 ? 'דקה' : n === 2 ? '2 דקות' : `${n} דקות`;
const clock = t => new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
const when = t => {
  const days = Math.round((startOfDay(Date.now()) - startOfDay(t)) / DAY);
  return `${days === 0 ? 'היום' : days === 1 ? 'אתמול' : new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })}, ${clock(t)}`;
};
// The isolate marks keep an English name from pulling the date to its side.
const stopLine = e => `\u2068${e.target || 'עצירה ידנית'}\u2069, ${when(e.at)}`;

function svg(tag, attrs, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}
const draw = (d, w = 24, hgt = 24) => svg('svg', { viewBox: `0 0 ${w} ${hgt}`, width: w, height: hgt, 'aria-hidden': 'true' }, svg('path', { d }));
const ICONS = {
  home: 'M2 9c3-4 6-4 9 0s7 4 11 0M2 16c3-4 6-4 9 0s7 4 11 0',
  insights: 'M4 20V12M10 20V5M16 20V9M21 20V14',
  plans: 'M12 21V13M12 13C12 8 6 9 6 4M12 13C12 8 18 9 18 4M3.5 6.5 6 4l2.5 2.5M15.5 6.5 18 4l2.5 2.5',
  setup: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M8 14.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5',
  next: 'M14 6l-6 6 6 6', back: 'M10 6l6 6-6 6', grip: 'M7 9.5 12 4.5l5 5M7 14.5l5 5 5-5',
  app: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M11 18h2',
  site: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  store: 'M5 8h14l1 11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2L5 8M8.5 11V7a3.5 3.5 0 0 1 7 0v4',
  browser: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M3 9h18M6.5 6.5h.01M9.5 6.5h.01',
  heart: 'M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20',
  task: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2',
  person: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c1-5 4-6 8-6s7 1 8 6',
  data: 'M12 3v11M7.5 9.5 12 14l4.5-4.5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
};
const icon = name => draw(ICONS[name]);
// Each feeling is drawn as its own kind of water.
const GLYPHS = {
  'שעמום': 'M4 12H44', 'לחץ': 'M4 12l4-7 6 14 6-14 6 14 6-14 6 14 4-7', 'בדידות': 'M4 19H44M24 5a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  'עייפות': 'M4 5C17 5 17 19 30 19H44', 'כעס': 'M4 20H13L19 3l6 17 6-12 5 12h8', 'אחר': 'M4 12c6-9 12-9 20 0s14 9 20 0',
};

const top$ = sel => root.querySelector(sel).getBoundingClientRect();
const footY = () => top$('.foot').top - 34;

// Remembers how the sea fits this screen, so a rotation or resize can fit it again.
let fit = null;
function sea(where, ms, ease) { fit = where; Sea.set(where(), ms, ease); }
addEventListener('resize', () => { if (fit) Sea.set(fit(), 0); });

// ---------- Layouts ----------
function mount(...nodes) {
  document.body.classList.toggle('in-flow', !!flow);
  root.replaceChildren(...nodes.filter(Boolean));
  scrollTo(0, 0);
  root.querySelector('h1')?.focus({ preventScroll: true });
}
const TABS = [['home', 'בית'], ['insights', 'תובנות'], ['plans', 'תוכניות'], ['setup', 'הגדרות']];
const tabBar = tab => h('nav', { class: 'tabs', 'aria-label': 'ראשי' }, TABS.map(([id, text]) => h('a', { href: `#${id}`, 'aria-current': id === tab && 'page' }, icon(id), text)));
const sheet = kids => h('div', { class: 'sheet above' }, h('div', {}, kids));

function page(name, lead, kids, { back, tab } = {}) {
  mount(h('header', { class: 'hero above' }, back && h('a', { class: 'back', href: back }, icon('back'), 'חזרה'), h('h1', { tabindex: -1 }, name), lead && h('p', {}, lead)),
    sheet(kids), tabBar(tab || 'setup'));
  sea(() => ({ y: top$('.sheet').top + scrollY - 44, storm: 0, sun: .45, r: 26 }), 900);
}
const card = (...kids) => h('section', { class: 'card' }, kids);
const group = (name, ...kids) => h('section', { class: 'group' }, h('h2', {}, name), h('div', { class: 'card' }, kids));

// ---------- Intervention flow ----------
const begin = targetId => go(`flow/${encodeURIComponent(targetId)}`);

function startFlow(targetId, code) {
  const opened = triggerTarget(state.targets, targetId);
  const target = opened || state.targets.find(t => t.id === targetId);
  // The shortcut cannot know my settings, so a place that is off now goes straight to the pass and is not logged.
  if (opened && !stopsNow(target)) { flow = { target, code, opened: true, off: true, i: 0, steps: ['continued'] }; return; }
  // Continuing is always allowed, so a missed pass never leads to a second stop.
  if (opened && passMissed(state.events, code, target.allow)) { flow = { target, code, opened: true, missed: true, i: 0, steps: ['continued'] }; return; }
  const found = target ? signs(state, target) : [];
  // Logged as abandoned first. The answer updates it, so closing the page needs no handler.
  const ev = { id: uid(), at: Date.now(), target: target?.name || '', code, outcome: 'abandoned', before: null, after: null, feeling: '', trigger: '', helped: '', lapse: null, note: '', truth: '', signs: found };
  state.events.push(ev);
  save();
  const seen = state.events.length;
  flow = {
    target, ev, code, opened: !!opened, i: 0, reason: seen % (state.reasons.length || 1), task: seen % (state.tasks.length || 1),
    steps: flowSteps(state, target, found),
  };
}
const signText = e => (e.signs || []).map(k => SIGNS[k]).join(', ');
const matchingPlan = () => {
  const text = flow.ev.signs.includes('hour') && decided(state);
  return text ? { text, tonight: true } : state.plans.find(p => planMatches(p, flow.ev.feeling, new Date()));
};
function next() {
  const { ev, target } = flow, now = flow.steps[flow.i];
  const sign = now === 'feeling' && target && feelingSign(state.events, ev.feeling) ? 'feeling' : now === 'want' && ev.want === WANTS[0] && 'again';
  if (sign) {
    if (!ev.signs.length) flow.steps = growFlow(state, target, flow.steps, flow.i, sign);
    ev.signs.push(sign);
    save();
  }
  flow.i++;
  if (flow.steps[flow.i] === 'plan' && !matchingPlan()) flow.i++;
  showStep();
}
function finish(outcome) {
  flow.ev.outcome = outcome;
  save();
  flow.steps = [outcome];
  flow.i = 0;
  showStep();
}
// The sea starts as rough as the urge and settles a little with every step.
const settle = () => (flow.ev.before ?? 4) / 10 * .7 * (1 - flow.i / flow.steps.length);

// The buttons stay in one place, so a double tap would also press the next step.
let shown = 0;
root.addEventListener('click', e => { if (flow && Date.now() - shown < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
function step(main, foot) {
  shown = Date.now();
  mount(flow.steps.length > 1 && h('div', { class: 'flow-top above', role: 'img', 'aria-label': `שלב ${flow.i + 1} מתוך ${flow.steps.length}` }, flow.steps.map((_, i) => h('i', { class: i <= flow.i && 'done' }))),
    h('main', { class: 'flow-main' }, main), h('footer', { class: 'foot' }, foot));
}
const exits = (quiet, onquiet, cheer) => [btn('primary', 'אני יוצא', () => finish('left')),
  cheer && h('p', { class: 'cheer', role: 'status' }, CHEERS[(state.events.length + flow.i) % CHEERS.length]), !!quiet && btn('quiet', quiet, onquiet)].filter(Boolean);
// Skipping takes a wait and a second tap, but it always works.
const skips = () => exits('דילוג', e => {
  const b = e.currentTarget;
  if (b.dataset.asked) return next();
  b.dataset.asked = 1;
  b.disabled = true;
  b.textContent = 'לדלג בכל זאת';
  root.querySelector('.cheer').textContent = 'לדלג זה בדיוק מה שהדחף רוצה.';
  setTimeout(() => { b.disabled = false; }, 3000);
}, true);

const strength = v => v === 0 ? 'אין דחף' : v <= 3 ? 'קל' : v <= 6 ? 'מורגש' : v <= 8 ? 'חזק' : 'חזק מאוד';
function rating(value, before, onpick) {
  const big = h('b', { class: 'num' }), word = h('span', {});
  const input = h('input', { type: 'range', min: 0, max: 10, step: 1, 'aria-label': 'עוצמת הדחף, 0 עד 10', oninput: () => set(Number(input.value), true) });
  const grip = h('div', { class: 'grip', 'aria-hidden': 'true' }, icon('grip'));
  const box = h('div', { class: 'rate above' }, input, h('div', { class: 'scale', 'aria-hidden': 'true' }, Array.from({ length: 11 }, () => h('i'))),
    before != null && h('div', { class: 'was', '--at': `${before * 10}%` }, h('span', {}, `קודם ${before}`)), h('output', {}, big, word), grip);
  function place(ms) {
    const r = box.getBoundingClientRect(), v = input.value / 10;
    Sea.set({ y: r.bottom - r.height * v, storm: v ** 1.4, sun: Math.max(0, .75 - v), r: 40 }, ms);
  }
  function set(v, picked) {
    input.value = v;
    input.setAttribute('aria-valuetext', `${v}, ${strength(v)}`);
    big.textContent = v;
    word.textContent = strength(v);
    grip.style.setProperty('--at', `${v * 10}%`);
    if (picked) { place(350); onpick(v); }
  }
  set(value);
  const drag = e => {
    const r = box.getBoundingClientRect();
    set(Math.round(Math.min(1, Math.max(0, (r.bottom - e.clientY) / r.height)) * 10), true);
  };
  box.addEventListener('pointerdown', e => { box.setPointerCapture(e.pointerId); drag(e); });
  box.addEventListener('pointermove', e => { if (box.hasPointerCapture(e.pointerId)) drag(e); });
  const follow = () => place(0);
  addEventListener('resize', follow);
  addEventListener('scroll', follow, { passive: true });
  cleanup = () => { removeEventListener('resize', follow); removeEventListener('scroll', follow); };
  return { box, place };
}

// Picked once for each stop, so going on does not swap it.
function truth() {
  if (!flow.truth) { flow.truth = pickTruth(state.events, flow.ev, flow.target?.type); flow.ev.truth = flow.truth.id; save(); }
  const { text, more, by } = flow.truth;
  return [quote(text), h('p', { class: 'lead above' }, more), by && h('p', { class: 'small muted above', dir: 'ltr' }, by)];
}
const quote = text => h('h1', { class: `reason above${text.length > 90 ? ' long' : ''}`, tabindex: -1 }, text);
const STEPS = {
  breathe() {
    const word = h('p', { class: 'breath above', role: 'status' }, 'לשאוף');
    const rest = h('p', { class: 'lead num above', 'aria-hidden': 'true' }, '\u00a0');
    step([h('h1', { class: 'lead above', tabindex: -1 }, flow.target ? `רגע לפני ${flow.target.name}` : 'טוב שעצרתי'),
      flow.ev.signs.length > 0 && h('p', { class: 'above' }, `סימנים עכשיו: ${signText(flow.ev)}`), word, rest], exits('', null, true));
    root.querySelector('.flow-main').classList.add('still');
    // At its highest the sun reaches 2.25 radiuses above the sea, so this keeps it clear of the words.
    const size = () => {
      const y = Math.min(innerHeight * .66, footY()), big = Math.max(8, Math.min(innerWidth * .28, (y - 46 - rest.getBoundingClientRect().bottom) / 2.25));
      return { y, big, r: big * .8 };
    };
    const { y, r } = size();
    Sea.set({ y, storm: .12, sun: .1, r, x: 1 }, 0);
    // Longer when it is harder, because the wait is one of the parts that work.
    const began = Date.now(), total = state.breath * (flow.ev.signs.some(s => s === 'hour' || s === 'repeat') ? 2 : 1);
    let phase = '';
    const tick = () => {
      const t = (Date.now() - began) / 1000;
      if (t >= total) return next();
      const now = t % 10 < 4 ? 'in' : 'out';
      if (now !== phase) {
        phase = now;
        word.textContent = now === 'in' ? 'לשאוף' : 'לנשוף';
        const { y, r, big } = size();
        if (!calm.matches) Sea.set(now === 'in' ? { y: y - 26, sun: .85, storm: .12, r: big, x: 1 } : { y, sun: .1, storm: 0, r, x: 1 }, now === 'in' ? 4000 : 6000, 'breath');
      }
      rest.textContent = `עוד ${Math.ceil(total - t)} שניות`;
    };
    requestAnimationFrame(tick);
    const id = setInterval(tick, 100), turn = () => { phase = ''; };
    addEventListener('resize', turn);
    cleanup = () => { clearInterval(id); removeEventListener('resize', turn); };
  },
  urge() {
    const r = rating(flow.ev.before ?? 5, null, v => { flow.ev.before = v; save(); root.querySelector('.foot').replaceChildren(...exits('הלאה', next, true)); });
    // The feeling is known here only when it has just made a short stop longer.
    const grew = flow.ev.signs.includes('feeling') ? 'ההרגשה הזאת חזרה לפני מעידות, אז נשארים עוד רגע. ' : flow.ev.signs.includes('again') && 'כבר מחקתי את זה פעם, אז נשארים עוד רגע. ';
    step([title('כמה חזק הדחף?'), h('p', { class: 'lead above' }, grew, 'להזיז את הים לגובה המתאים.'), r.box], flow.ev.before == null ? skips() : exits('הלאה', next, true));
    r.place(1100);
  },
  want() { choice('מה באתי להוריד?', WANTS, 'want'); },
  feeling() { choice('מה ההרגשה עכשיו?', FEELINGS, 'feeling', true); },
  trigger() { choice('מה קרה רגע לפני?', TRIGGERS, 'trigger'); },
  plan() {
    const p = matchingPlan();
    step([h('p', { class: 'lead above' }, p.tonight ? 'מה שהחלטתי להלילה' : 'התוכנית שכתבתי לרגע כזה'), quote(p.text)], exits('הלאה', next));
    scenery();
  },
  truth() {
    step(truth(), exits('הלאה', next));
    scenery();
  },
  reason() {
    const r = state.reasons[flow.reason % state.reasons.length];
    step([r.photo && h('img', { class: 'reason-photo above', src: r.photo, alt: r.text ? '' : 'התמונה שבחרתי' }),
      h('p', { class: 'lead above' }, 'למה זה חשוב לי'), quote(r.text),
      state.reasons.length > 1 && h('p', { class: 'above' }, btn('link', 'סיבה אחרת', () => { flow.reason++; showStep(); }))], exits('הלאה', next));
    scenery();
  },
  task() {
    const t = state.tasks[flow.task % state.tasks.length];
    const call = contactLink(state.contact);
    step([h('p', { class: 'lead above' }, 'משהו קטן לעשות עכשיו'), title(t.text),
      h('div', { class: 'float-area' }, h('button', { class: 'buoy', type: 'button', onclick: () => runTask(t) }, h('span', { class: 'disc' }, 'להתחיל', h('small', {}, mins(t.min))))),
      h('div', { class: 'pills above' }, state.tasks.length > 1 && btn('plain', 'משהו אחר', () => { flow.task++; showStep(); }), call && link('plain', `לדבר עם ${state.contact.name || 'מישהו'}`, call))], skips());
    sea(() => ({ y: top$('.buoy').top + top$('.buoy').height * .66, storm: settle(), sun: .3, r: 40 }));
  },
  decide() {
    const { ev } = flow;
    if (ev.before == null) {
      step(flow.truth ? [title('מה עכשיו?'), h('p', { class: 'lead above' }, 'שתי האפשרויות פתוחות.')] : truth(), exits('להמשיך בכל זאת', () => finish('continued')));
      return scenery();
    }
    const change = h('p', { class: 'lead above', role: 'status' });
    const tell = v => {
      const d = ev.before - v;
      change.textContent = d > 0 ? `ירד ב-${d} מאז שעצרתי.` : d < 0 ? 'התחזק קצת. זה קורה, וזה עובר.' : 'נשאר אותו דבר.';
    };
    const r = rating(ev.after ?? ev.before, ev.before, v => { ev.after = v; save(); tell(v); });
    ev.after == null ? change.textContent = 'להזיז שוב את הים.' : tell(ev.after);
    step([title('ועכשיו, כמה חזק?'), change, r.box], exits('להמשיך בכל זאת', () => finish('continued')));
    r.place(1100);
  },
  left() {
    const n = state.events.filter(avoided).length;
    step([h('h1', { class: 'breath above', tabindex: -1 }, 'יצאתי'), h('p', { class: 'lead above' }, n === 1 ? 'זו הפעם הראשונה שבחרתי לצאת.' : `בחרתי לצאת ${times(n)} עד היום.`),
      flow.ev.signs.includes('hour') && h('p', { class: 'lead above' }, 'הצעד הבא: הטלפון לטעינה, מחוץ לחדר.')], btn('primary', 'סיום', () => go('home')));
    root.append(sheet([group('חשוב לדעת', h('ul', { class: 'rows' }, plainTruths.map(t => h('li', {}, h('b', {}, t.text)))))]));
    root.querySelector('.flow-main').classList.add('still');
    sea(() => ({ y: innerHeight * .68, storm: 0, sun: 1, r: Math.min(innerWidth * .26, innerHeight * .13), x: 1 }), 3200, 'breath');
  },
  continued() {
    step([h('h1', { class: 'breath above', tabindex: -1 }, flow.off || flow.missed ? 'בלי עצירה' : 'ממשיכים'), h('p', { class: 'lead above' }, flow.off ? 'לפי ההגדרות שלי, עכשיו לא עוצרים כאן.' : flow.missed ? 'כבר בחרתי להמשיך, אבל האייפון לא קלט את זה. אם זה חוזר שוב, מוחקים את pause-stop באפליקציה קיצורים והכול נפתח כרגיל.' : flow.target ? `לא תהיה כאן עצירה נוספת במשך ${mins(flow.target.allow)}.` : 'אפשר לחזור לכאן בכל רגע.')],
      flow.opened ? link('primary', `לפתוח ל${flow.target.allow === 1 ? '' : '-'}${mins(flow.target.allow)}`, passLink(flow.target, flow.code)) : btn('primary', 'סיום', () => go('home')));
    sea(() => ({ y: innerHeight * .66, storm: .1, sun: .5, r: Math.min(innerWidth * .19, 84) }), 1800);
  },
};
const scenery = () => sea(() => ({ y: Math.min(footY(), innerHeight * .74), storm: settle(), sun: .35 + .4 * flow.i / flow.steps.length, r: 44 }));

function choice(q, options, key, glyphs) {
  step([title(q), h('div', { class: 'choices above' }, options.map(o => h('button', { type: 'button', class: glyphs ? 'plain glyph' : 'plain', onclick: () => { flow.ev[key] = o; save(); next(); } }, glyphs && draw(GLYPHS[o], 48), o)))], skips());
  sea(() => ({ y: footY(), storm: settle(), sun: .3, r: 40 }));
}

function runTask(t) {
  reset();
  const end = Date.now() + t.min * 60000;
  const time = h('span', { class: 'time num', role: 'timer' });
  step([h('p', { class: 'lead above' }, 'יש זמן'), title(t.text), h('div', { class: 'float-area' }, h('div', { class: 'buoy' }, h('span', { class: 'disc' }, time)))], exits('סיימתי', next, true));
  // The button floats down with the water while the time runs out.
  const buoy = root.querySelector('.buoy'), area = top$('.float-area');
  const high = area.top + buoy.offsetHeight * .66, low = Math.max(high, area.bottom - buoy.offsetHeight * .34);
  buoy.dataset.y = high;
  Sea.set({ y: high, storm: settle(), sun: .3, r: 40 }, 500);
  const drain = setTimeout(() => Sea.set({ y: low, storm: 0, sun: .9, r: 40 }, Math.max(0, end - Date.now()), 'linear'), 550);
  const tick = () => {
    const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!s) { clearInterval(id); root.querySelector('h1').textContent = 'הזמן עבר'; root.querySelector('.foot .quiet').textContent = 'הלאה'; }
  };
  const id = setInterval(tick, 250);
  tick();
  cleanup = () => { clearInterval(id); clearTimeout(drain); };
}

// ---------- Home ----------
const legend = (solid = 'יצאתי', hollow = 'המשכתי או נסגר') => h('div', { class: 'legend small' }, h('span', {}, h('i', { class: 'dot' }), solid), h('span', {}, h('i', { class: 'dot other' }), hollow));

function weekCard() {
  const days = insights(state.events).days.slice(-7);
  return group('השבוע שלי', h('ul', { class: 'week' }, days.map((d, i) => {
    const name = new Date(d.at).toLocaleDateString('he-IL', { weekday: 'long' });
    const dots = [...Array(d.left).fill('dot'), ...Array(d.other).fill('dot other')];
    return h('li', { class: i === 6 && 'now' }, h('div', { role: 'img', 'aria-label': `${name}, עצירות: ${d.left + d.other}, יציאות: ${d.left}` },
      dots.slice(0, dots.length > 5 ? 4 : 5).map(c => h('i', { class: c })), dots.length > 5 && h('span', { class: 'small num' }, `+${dots.length - 4}`)),
      h('span', { class: 'small', 'aria-hidden': 'true' }, 'אבגדהוש'[new Date(d.at).getDay()] + '׳'));
  })), legend());
}

// What is still missing before Pause can help by itself. Disappears once everything is done.
function prepare() {
  const rows = [
    !state.events.some(e => e.target) && navRow('app', 'לחבר לאייפון', 'כדי ש-Pause ייפתח לבד', 'install.html'),
    !state.reasons.length && navRow('heart', 'לכתוב סיבה אחת', 'היא תופיע ברגע הנכון', '#reasons'),
    !(state.risk.from && state.risk.to) && navRow('task', 'לסמן שעות קשות', 'אז העצירה תהיה ארוכה יותר', '#setup'),
  ].filter(Boolean);
  return rows.length > 0 && group('להכין מראש', h('ul', { class: 'rows' }, rows));
}

function nightCard() {
  const now = decided(state), set = text => { state.tonight = { at: Date.now(), text }; save(); render(); };
  if (now) return group('ההחלטה להלילה', h('p', { class: 'plan-then' }, now), h('div', {}, btn('link', 'לשנות', () => set(''))));
  return group('מה ההחלטה להלילה?', h('p', { class: 'muted small' }, inHours(state.risk.from, state.risk.to, new Date()) ? 'זה יופיע בכל עצירה עד הבוקר.' : `מחליטים עכשיו, לא אחרי ${state.risk.from}. זה יופיע בעצירה.`), h('div', { class: 'pair' }, NIGHTS.map(o => btn('plain', o, () => set(o)))));
}

// ---------- Writing down ----------
function log(kind) {
  const lapse = kind === 'lapse', local = t => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const pickOne = (label, name, list) => field(label, h('select', { name }, options([['', 'לא בטוח'], ...list.map(x => [x, x])], '')));
  page(lapse ? 'לרשום מעידה' : 'לרשום דחף שעבר', lapse ? 'בלי ציון ובלי נזיפה. רק מה שיעזור לזהות את הפעם הבאה.' : 'גם מה שלא קרה נספר.', [
    card(h('form', { class: 'stack', onsubmit: e => {
      const v = values(e), at = Math.min(Date.now(), new Date(v.at).getTime() || Date.now());
      state.events.push({ id: uid(), at, target: '', code: '', outcome: 'noted', before: null, after: null, feeling: v.feeling, trigger: v.trigger, want: '', helped: '', lapse, note: v.note.trim(), truth: '', signs: [] });
      state.events.sort((a, b) => a.at - b.at);
      save();
      go(lapse ? 'after' : 'insights');
    } }, field('מתי', h('input', { type: 'datetime-local', name: 'at', value: local(Date.now()), max: local(Date.now()), required: true })),
      pickOne('מה הרגשתי', 'feeling', FEELINGS), pickOne('מה קרה רגע לפני', 'trigger', TRIGGERS),
      field(lapse ? 'מה היה הצעד הראשון לשם?' : 'מה עזר?', h('textarea', { name: 'note', rows: 2, maxlength: 500 })), h('button', { class: 'primary' }, 'לשמור'))),
  ], { back: '#home', tab: 'home' });
}

// The hour after a lapse decides more than the lapse itself.
function after() {
  const call = contactLink(state.contact);
  page('נרשם. כאן זה נגמר.', '', [
    card(h('p', { class: 'plan-then' }, 'המשפט הבא יהיה "כבר נפלתי, אז לא משנה". הוא לא נכון.'), h('p', {}, 'מעידה אחת היא אירוע. מה שקורה בשעה הקרובה הוא החלטה, והיא עוד פתוחה.')),
    group('עכשיו', h('ol', { class: 'signs' }, ['לסגור את מה שפתוח ולהניח את הטלפון', 'לקום, לשתות מים, לעבור חדר', 'לכתוב מה עושים בפעם הבאה באותו מצב'].map(x => h('li', {}, x))),
      h('div', { class: 'pair' }, link('plain', 'לכתוב תוכנית', '#plans'), call && link('plain', `לדבר עם ${state.contact.name || 'מישהו'}`, call))),
    link('primary', 'סיום', '#home'),
  ], { tab: 'home' });
}

const plainTruths = TRUTHS.filter(t => typeof t.text === 'string');
function know() {
  const item = (text, more, by, url) => card(h('h2', {}, text), h('p', {}, more), by && h('p', { class: 'small', dir: 'ltr' }, link('link', by, url)));
  page('חשוב לדעת', 'רוב המחקרים נעשו על עישון, אלכוהול ושימוש בטלפון. הם לא מבטיחים מה יעבוד אצלי.', [
    plainTruths.map(t => item(t.text, t.more, t.by, t.url)),
    item('למה לרשום', 'ב-138 מחקרים, מי שעקב אחרי ההתקדמות שלו הגיע ליעד יותר ממי שלא עקב.', 'Harkin et al., 2016', 'https://doi.org/10.1037/bul0000025'),
    item('למה קשוח, אבל בלי נזיפות', 'סקירה של ארבעה עשורים לא מצאה ניסוי שבו עימות עזר בגמילה. בושה דווקא נקשרה לחזרה לשתייה. לכן הקשיחות כאן היא נגד התירוצים, לא נגדי.', 'White & Miller, 2007. Randles & Tracy, 2013', 'https://www.chestnut.org/Resources/849ce299-9728-4e63-9c0a-68012b87e745/2007-Confrontation-in-Addiction-Treatment.pdf'),
  ], { back: '#setup' });
}

function home() {
  const left = state.events.filter(avoided).length;
  const today = stops(state.events).filter(e => startOfDay(e.at) === startOfDay(Date.now()));
  const todayLeft = today.filter(e => e.outcome === 'left').length;
  const ask = state.events.findLast(e => !avoided(e) && !e.helped && e.lapse !== false && Date.now() - e.at < 2 * DAY);
  const answer = text => { ask.helped = text; save(); render(); };
  const body = [
    // The installed app and the browser do not share data, and shortcuts open the browser.
    navigator.standalone && card(h('h2', {}, 'העצירות נשמרות ב-Chrome'), h('p', { class: 'muted small' }, 'לאייקון הזה יש זיכרון נפרד, ולכן הן לא מופיעות כאן.'), link('primary', 'לפתוח ב-Chrome', `googlechromes://${location.host}${location.pathname}`)),
    ask?.lapse === null && card(h('h2', {}, 'איך זה נגמר?'), h('p', { class: 'muted small' }, stopLine(ask)),
      h('div', { class: 'pair' }, btn('plain', 'הייתה מעידה', () => { ask.lapse = true; save(); go('after'); }), btn('plain', 'לא הייתה', () => { ask.lapse = false; save(); render(); })),
      h('div', {}, btn('link', 'לא עכשיו', () => answer('-')))),
    eveningNow(state.risk) && nightCard(),
    ask?.lapse && card(h('h2', {}, 'מה היה עוזר בפעם הקודמת?'), h('p', { class: 'muted small' }, stopLine(ask)),
      h('div', { class: 'pair' }, ['עוד קצת זמן', 'מישהו לדבר איתו', 'משימה אחרת', 'כלום, זה בסדר'].map(o => btn('plain', o, () => answer(o)))),
      h('div', {}, btn('link', 'לא עכשיו', () => answer('-')))),
    group('לרשום', h('div', { class: 'pair' }, link('plain', 'הייתה מעידה', '#log/lapse'), link('plain', 'דחף שעבר', '#log/passed'))),
    stops(state.events).length > 0 && weekCard(),
    full && card(h('p', {}, 'הדפדפן לא מאפשר לשמור כרגע. מה שנעשה עכשיו לא יישמר.')),
    prepare(),
    state.events.length > 0 && Date.now() - Math.max(state.lastExport, state.events[0].at) > 7 * DAY && card(h('div', { class: 'row' }, h('span', { class: 'badge' }, icon('data')),
      h('p', { class: 'text small' }, h('b', {}, 'הגיע הזמן לגבות'), h('span', { class: 'muted' }, 'עבר יותר משבוע בלי גיבוי.')), link('link', 'לגיבוי', '#data'))),
  ];
  mount(h('main', { class: 'home-scene' },
    h('h1', { class: 'above', tabindex: -1 }, left ? [h('span', { class: 'total num' }, String(left)), left === 1 ? 'פעם שבחרתי לצאת' : 'פעמים שבחרתי לצאת'] : 'כאן עוצרים לרגע'),
    h('button', { class: 'buoy', type: 'button', onclick: () => begin('now') }, h('span', { class: 'disc' }, 'יש לי', h('br'), 'דחף עכשיו')),
    h('p', { class: 'today above' }, today.length ? `היום עצרתי ${times(today.length)}, ${todayLeft ? `ויצאתי ${times(todayLeft)}` : 'ועוד לא יצאתי'}` : 'היום עוד לא הייתה עצירה')),
  sheet(body), tabBar('home'));
  sea(() => ({ y: top$('.buoy').top + scrollY + top$('.buoy').height * .66, storm: .06, sun: .8, r: 38 }));
}

// ---------- Insights ----------
// One slider under each chart: drag, tap or arrow keys move between the marks.
function scrub(chart, count, first, label, onpick) {
  const input = h('input', { type: 'range', min: 0, max: count - 1, step: 1, 'aria-label': label, oninput: () => set(Number(input.value)) });
  const box = h('div', { class: 'scrub' }, chart, input);
  function set(i) { input.value = i; input.setAttribute('aria-valuetext', onpick(i, box)); }
  const move = e => {
    const r = box.getBoundingClientRect();
    set(Math.min(count - 1, Math.max(0, Math.floor((r.right - e.clientX) / r.width * count))));
  };
  box.addEventListener('pointerdown', move);
  box.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'mouse') move(e); });
  set(first);
  return box;
}

// Solid is the choice to stop, hollow is the rest.
function barsChart(name, days, label, say, since, key) {
  const max = Math.max(1, ...days.map(d => d.left + d.other));
  const read = h('p', { class: 'read' });
  const cols = days.map(d => h('div', {}, d.other > 0 && h('i', { class: 'other', '--h': `${d.other / max * 92}%` }), d.left > 0 && h('i', { '--h': `${d.left / max * 92}%` })));
  return group(name, read, scrub(h('div', { class: 'bars' }, cols), days.length, days.length - 1, label, i => {
    cols.forEach((c, n) => c.classList.toggle('on', n === i));
    return read.textContent = say(days[i]);
  }), h('div', { class: 'axis small muted', 'aria-hidden': 'true' }, h('span', {}, since), h('span', {}, 'היום')), key);
}
const daysChart = days => barsChart('שבועיים אחרונים', days, 'עצירות לפי יום', d => `${new Date(d.at).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' })}. עצירות: ${d.left + d.other}, יציאות: ${d.left}`, 'לפני שבועיים', legend());

function recordCards() {
  const weeks = record(state.events), sum = (list, k) => list.reduce((n, w) => n + w[k], 0), last = weeks.slice(-4);
  const slips = lapses(state.events, Date.now()), hard = slips.filter(e => state.risk.from && state.risk.to && inHours(state.risk.from, state.risk.to, new Date(e.at))).length;
  const tile = (n, text) => h('p', {}, h('b', { class: 'count num' }, String(n)), text);
  return [
    group('ארבעה שבועות אחרונים', h('div', { class: 'pair' }, tile(sum(last, 'avoided'), 'נמנעו'), tile(sum(last, 'lapses'), 'מעידות')),
      h('p', { class: 'muted small' }, 'נמנעה: יצאתי מעצירה, או רשמתי דחף שעבר.'), h('div', { class: 'pair' }, link('plain', 'הייתה מעידה', '#log/lapse'), link('plain', 'דחף שעבר', '#log/passed'))),
    weeks.some(w => w.avoided || w.lapses) && barsChart('שבוע אחרי שבוע', weeks.map(w => ({ from: w.from, left: w.avoided, other: w.lapses })), 'מעידות לפי שבוע',
      w => `שבוע מ-${new Date(w.from).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })}. נמנעו: ${w.left}, מעידות: ${w.other}`, 'לפני 8 שבועות', legend('נמנעו', 'מעידות')),
    slips.length >= 3 && [hard > 0 && card(h('h2', {}, `${hard} מתוך ${slips.length} מעידות היו בשעות הקשות`), h('p', { class: 'muted small' }, 'בחודשיים האחרונים. ההחלטה מתקבלת לפני שהשעות מתחילות.')),
      rankChart('מה הרגשתי לפני מעידות', countBy(slips, 'feeling')), rankChart('מה קרה לפני מעידות', countBy(slips, 'trigger'))],
  ];
}

function hoursChart(hours) {
  const max = Math.max(1, ...hours), peak = hours.indexOf(max);
  // Midnight sits on the right, to read with the Hebrew text.
  const pts = hours.map((n, i) => [(23.5 - i) * 10, 96 - n / max * 84]);
  const curve = pts.map(([x, y], i) => i ? `C${x + 5} ${pts[i - 1][1]} ${x + 5} ${y} ${x} ${y}` : `M240 ${y}H${x}`).join('') + 'H0';
  const chart = svg('svg', { class: 'day-wave', viewBox: '0 0 240 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    svg('path', { class: 'night', d: 'M180 0H240V100H180ZM0 0H30V100H0Z' }), svg('path', { class: 'area', d: `${curve}V100H240Z` }), svg('path', { class: 'crest', d: curve }));
  const read = h('p', { class: 'read num' }), pin = h('span', { class: 'pin' }), hour = i => `${String(i).padStart(2, '0')}:00`;
  return group(`השעה הנפוצה ביותר: ${hour(peak)}`, read, scrub(h('div', {}, chart, pin), 24, peak, 'עצירות לפי שעה', i => {
    pin.style.setProperty('--x', `${(i + .5) / 24 * 100}%`);
    return read.textContent = `${hour(i)} עד ${hour((i + 1) % 24)}. עצירות: ${hours[i]}`;
  }), h('div', { class: 'axis small muted num', 'aria-hidden': 'true' }, ['00', '06', '12', '18', '23'].map(t => h('span', {}, t))));
}

const rankChart = (heading, rows) => rows.length > 0 && group(heading, h('ul', { class: 'hbars' }, rows.map(([name, n]) =>
  h('li', {}, h('span', {}, name), h('b', { class: 'num' }, String(n)), h('div', { class: 'track' }, h('i', { '--h': `${n / rows[0][1] * 100}%` }))))));

function changeChart(before, after) {
  const lo = Math.min(before, after), len = Math.abs(before - after);
  return group(after < before ? 'הדחף יורד בזמן העצירה' : 'הדחף לפני ואחרי', h('p', { class: 'muted small' }, 'ממוצע העוצמה, מ-0 עד 10'),
    h('div', { class: 'change' }, h('i', { '--from': `${lo * 10}%`, '--len': `${len * 10}%` }),
      h('span', { class: 'from', '--at': `${before * 10}%` }, h('b', { class: 'num' }, `לפני ${before}`)), h('span', { class: 'to', '--at': `${after * 10}%` }, h('b', { class: 'num' }, `אחרי ${after}`))));
}

function insightsPage() {
  const s = insights(state.events);
  const outcomes = { left: 'יצאתי', continued: 'המשכתי', abandoned: 'נסגר באמצע' };
  const recent = state.events.slice(-12).reverse();
  const list = recent.length > 0 && group('רישום אחרון', h('p', { class: 'muted small' }, 'רק אני מחליט אם משהו היה מעידה.'),
    h('ul', { class: 'rows' }, recent.map(e => h('li', {}, h('span', { class: 'text' }, h('b', {}, e.outcome !== 'noted' ? outcomes[e.outcome] : e.lapse ? 'מעידה שרשמתי' : 'דחף שעבר'), h('span', { class: 'muted small' }, e.outcome === 'noted' ? when(e.at) : stopLine(e)), e.note && h('span', { class: 'small' }, e.note), signText(e) && h('span', { class: 'muted small' }, signText(e))),
      e.outcome === 'noted' ? removeBtn('events', e, when(e.at)) : h('label', { class: 'lapse small' }, h('span', {}, 'מעידה'), h('input', { type: 'checkbox', checked: e.lapse, onchange: ev => { e.lapse = ev.target.checked; save(); render(); } }))))));
  if (!s.enough) return page('עוד מוקדם לראות דפוס', `אחרי ${MIN_EVENTS} עצירות יופיעו כאן השעות וההרגשות שחוזרות.`, [recordCards(), card(h('h2', {}, `${s.total} מתוך ${MIN_EVENTS}`),
    h('div', { class: 'ten', 'aria-hidden': 'true' }, Array.from({ length: MIN_EVENTS }, (_, i) => h('i', { class: i < s.total ? 'dot' : 'dot other' })))), list], { tab: 'insights' });
  page(`ב-${s.share}% מהעצירות בחרתי לצאת`, '', [
    recordCards(),
    s.before != null && changeChart(s.before, s.after), daysChart(s.days), hoursChart(s.hours),
    rankChart('מה הרגשתי', s.feelings), rankChart('מה קרה רגע לפני', s.triggers), list], { tab: 'insights' });
}

// ---------- Forms ----------
const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);
const options = (list, value) => list.map(([v, t]) => { const o = h('option', { value: v }, t); o.selected = v === value; return o; });
const removeBtn = (list, item, name) => h('button', { class: 'link', type: 'button', 'aria-label': `להסיר: ${name}`, onclick: () => { state[list] = state[list].filter(x => x.id !== item.id); save(); render(); } }, 'להסיר');
const values = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
const adder = (label, open, form) => h('details', { open }, h('summary', { class: 'plain' }, label), h('div', { class: 'card' }, h('h2', {}, label), form));
const toggle = (label, get, set) => h('li', {}, h('label', { class: 'check' }, h('span', {}, label), h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked: get, onchange: e => { set(e.target.checked); save(); } })));

const hours = (o, from, to) => h('div', { class: 'pair' }, [['from', from], ['to', to]].map(([k, text]) => field(text, h('input', { type: 'time', value: o[k], onchange: e => { o[k] = e.target.value; save(); } }))));
function addTarget(type, name) {
  const t = { id: uid(), type, name, enabled: true, from: '', to: '', allow: 5, steps: { checkin: true, reason: true, task: true } };
  state.targets.push(t); save(); go(`target/${t.id}`);
}

function plans() {
  const say = p => [p.from && p.to && `השעה בין ${p.from} ל-${p.to}`, p.feeling && `ההרגשה היא ${p.feeling}`].filter(Boolean).join(' ו');
  page('תוכניות', 'מה אעשה ברגע מסוים, כתוב מראש. זה יופיע בעצירה המתאימה.', [
    state.plans.map(p => card(h('p', { class: 'plan-if' }, say(p) ? `אם ${say(p)}` : 'בכל עצירה'), h('p', { class: 'plan-then' }, p.text), h('div', {}, removeBtn('plans', p, p.text)))),
    adder('תוכנית חדשה', !state.plans.length, h('form', { class: 'stack', onsubmit: e => {
      const v = values(e);
      if (!v.text.trim()) return;
      state.plans.push({ id: uid(), from: v.from, to: v.to, feeling: v.feeling, text: v.text.trim() });
      save(); render();
    } }, h('div', { class: 'pair' }, field('אם השעה אחרי', h('input', { type: 'time', name: 'from' })), field('ולפני', h('input', { type: 'time', name: 'to' }))),
      field('וההרגשה היא', h('select', { name: 'feeling' }, options([['', 'לא משנה'], ...FEELINGS.map(f => [f, f])], ''))),
      field('אז אני', h('textarea', { name: 'text', rows: 3, required: true, maxlength: 500 })), h('button', { class: 'primary' }, 'לשמור'))),
  ], { tab: 'plans' });
}

const navRow = (name, text, hint, href) => h('li', {}, h('a', { class: 'row', href }, h('span', { class: 'badge' }, icon(name)), h('span', { class: 'text' }, h('b', {}, text), h('span', { class: 'muted small' }, hint)), icon('next')));

function setup() {
  page('הגדרות', '', [
    h('section', { class: 'group' }, h('h2', {}, 'איפה לעצור אותי'),
      h('div', { class: 'card' }, h('ul', { class: 'rows' }, navRow('app', 'לחבר לאייפון', 'קיצור אחד שפותח את Pause לבד', 'install.html'),
        state.targets.map(t => navRow(t.type, t.name, t.enabled === false ? 'כבוי' : t.from && t.to ? `${t.from} עד ${t.to}` : 'כל היום', `#target/${encodeURIComponent(t.id)}`)))),
      adder('להתאים עצירה למקום מסוים', false, h('form', { class: 'stack', onsubmit: e => {
        const v = values(e), name = v.name.trim();
        if (name) addTarget(v.type, name);
      } }, h('p', { class: 'muted small' }, 'השם יופיע בעצירה, ואפשר לבחור מה יהיה בה. החיבור עצמו נעשה בקיצור.'),
        field('סוג', h('select', { name: 'type' }, options([['app', 'אפליקציה'], ['store', 'חנות אפליקציות'], ['site', 'אתר'], ['browser', 'דפדפן']], 'app'))),
        field('שם', h('input', { name: 'name', required: true, maxlength: 80, autocomplete: 'off', autocapitalize: 'off' })), h('button', { class: 'primary' }, 'להוסיף')))),
    group('השעות הקשות שלי', h('p', { class: 'muted small' }, 'בשעות האלה העצירה ארוכה יותר והנשימה כפולה. ארבע שעות לפני כן תופיע בבית השאלה מה ההחלטה להלילה. צריך למלא את שתיהן, ואפשר לעבור את חצות.'), hours(state.risk, 'קשה לי משעה', 'עד שעה')),
    adder('מה עוד מאריך עצירה', false, h('ul', { class: 'signs' }, ['באתי להוריד משהו שכבר מחקתי', 'זו עצירה שלישית בתוך חצי שעה', 'חנות או דפדפן נפתחו מיד אחרי עצירה במקום אחר', 'השעה או ההרגשה חזרו לפני מעידות שסימנתי'].map(x => h('li', {}, x)))),
    group('מה יופיע בעצירה', h('ul', { class: 'rows' },
      navRow('heart', 'הסיבות שלי', state.reasons.length ? `כרטיסים: ${state.reasons.length}` : 'עוד אין', '#reasons'),
      navRow('task', 'משימות קצרות', `ברשימה: ${state.tasks.length}`, '#tasks'),
      navRow('person', 'למי לפנות', state.contact.name || 'עוד לא נבחר', '#contact'))),
    card(field('זמן נשימה', h('select', { onchange: e => { state.breath = Number(e.target.value); save(); } }, options([[10, '10 שניות'], [20, '20 שניות'], [30, '30 שניות']], state.breath))),
      field('מראה', h('select', { onchange: e => { state.theme = e.target.value; save(); applyTheme(); } }, options([['auto', 'לפי הטלפון'], ['light', 'יום'], ['dark', 'לילה']], state.theme)))),
    card(h('ul', { class: 'rows' }, navRow('heart', 'חשוב לדעת', 'מה המחקר אומר על דחפים ומעידות', '#know'), navRow('data', 'הנתונים שלי', 'גיבוי, שחזור ומחיקה', '#data'))),
    h('p', { class: 'muted small' }, 'Pause הוא כלי לעזרה עצמית, לא טיפול.'),
  ], { tab: 'setup' });
}

function targetPage(id) {
  const t = state.targets.find(x => x.id === id);
  if (!t) return go('setup');
  page(t.name, '', [
    card(h('ul', { class: 'rows' }, toggle('לעצור אותי כאן', t.enabled, v => { t.enabled = v; }))),
    group('באילו שעות', h('p', { class: 'muted small' }, 'בלי שעות, העצירה פעילה כל היום. אפשר גם לעבור את חצות.'),
      hours(t, 'משעה', 'עד שעה')),
    group('מה יופיע', h('p', { class: 'muted small' }, 'הסיבה והמשימה מופיעות רק כשיש סימן נוסף, למשל שעה קשה.'), h('ul', { class: 'rows' }, toggle('שאלות קצרות', t.steps.checkin, v => { t.steps.checkin = v; }), toggle('סיבה שלי', t.steps.reason, v => { t.steps.reason = v; }), toggle('משימה קצרה', t.steps.task, v => { t.steps.task = v; }))),
    group('אם המשכתי', field('לא לעצור שוב במשך', h('select', { onchange: e => { t.allow = Number(e.target.value); save(); } }, options([...new Set([2, 5, 10, 15, 30, t.allow])].sort((a, b) => a - b).map(n => [n, mins(n)]), t.allow)))),
    btn('primary', 'לנסות את העצירה', () => begin(t.id)),
    h('div', {}, btn('link', 'להסיר מהרשימה', () => { state.targets = state.targets.filter(x => x.id !== t.id); save(); go('setup'); })),
  ], { back: '#setup' });
}

async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1000 / Math.max(img.width, img.height));
  const c = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .8);
}

function reasons() {
  const msg = h('p', { role: 'status' });
  page('הסיבות שלי', 'משפט או תמונה שיזכירו לי למה עצרתי.', [
    state.reasons.map(r => card(h('div', { class: 'row' }, r.photo && h('img', { class: 'thumb', src: r.photo, alt: '' }), h('p', { class: 'plan-then text' }, r.text || 'תמונה')), h('div', {}, removeBtn('reasons', r, r.text || 'תמונה')))),
    adder('כרטיס חדש', !state.reasons.length, h('form', { class: 'stack', onsubmit: async e => {
      const v = values(e);
      let photo = '';
      try { if (v.photo.size) photo = await shrink(v.photo); } catch { msg.textContent = 'לא הצלחתי לפתוח את התמונה. אפשר לנסות תמונה אחרת.'; return; }
      if (!v.text.trim() && !photo) { msg.textContent = 'צריך משפט או תמונה.'; return; }
      state.reasons.push({ id: uid(), text: v.text.trim(), photo });
      if (!save()) { state.reasons.pop(); msg.textContent = 'אין מספיק מקום לתמונה הזאת.'; return; }
      render();
    } }, field('משפט שלי', h('textarea', { name: 'text', rows: 3, maxlength: 500 })), field('תמונה', h('input', { type: 'file', name: 'photo', accept: 'image/*' })), msg, h('button', { class: 'primary' }, 'לשמור'))),
  ], { back: '#setup' });
}

function tasks() {
  page('משימות קצרות', 'דברים שאפשר לעשות מיד, עד שלוש דקות.', [
    state.tasks.length > 0 && card(h('ul', { class: 'rows' }, state.tasks.map(t => h('li', {}, h('span', { class: 'text' }, h('b', {}, t.text), h('span', { class: 'muted small' }, mins(t.min))), removeBtn('tasks', t, t.text))))),
    adder('משימה חדשה', !state.tasks.length, h('form', { class: 'stack', onsubmit: e => {
      const v = values(e);
      if (!v.text.trim()) return;
      state.tasks.push({ id: uid(), text: v.text.trim(), min: Number(v.min) });
      save(); render();
    } }, field('מה לעשות', h('input', { name: 'text', required: true, maxlength: 120 })), field('כמה זמן', h('select', { name: 'min' }, options([[1, 'דקה'], [2, '2 דקות'], [3, '3 דקות']], 2))), h('button', { class: 'primary' }, 'לשמור'))),
  ], { back: '#setup' });
}

function contact() {
  const c = state.contact, set = k => e => { c[k] = e.target.value.trim(); save(); };
  page('למי לפנות', 'אדם אחד שנעים לדבר איתו. הכפתור יופיע ליד המשימה הקצרה.', [
    card(field('שם', h('input', { value: c.name, maxlength: 60, oninput: set('name') })), field('טלפון', h('input', { type: 'tel', dir: 'ltr', value: c.phone, maxlength: 30, oninput: set('phone') })),
      field('איך', h('select', { onchange: set('via') }, options([['tel', 'שיחת טלפון'], ['wa', 'WhatsApp']], c.via))))], { back: '#setup' });
}

function data() {
  const msg = h('p', { role: 'status' }, notice);
  notice = '';
  const wipe = h('div', { class: 'stack' }, h('div', {}, btn('link', 'למחוק הכול', () => wipe.replaceChildren(
    h('p', {}, 'כל הנתונים יימחקו מהטלפון. אי אפשר לשחזר בלי קובץ גיבוי.'),
    btn('primary', 'כן, למחוק הכול', () => { state = emptyState(); save(); applyTheme(); notice = 'הכול נמחק.'; render(); }), btn('quiet', 'לבטל', () => render())))));
  page('הנתונים שלי', 'הכול נשמר רק בטלפון הזה.', [
    group('גיבוי', h('p', { class: 'muted small' }, 'הדפדפן עלול למחוק נתונים, ולכן כדאי לגבות פעם בשבוע.'), h('p', {}, state.lastExport ? `גיבוי אחרון: ${when(state.lastExport)}` : 'עוד לא היה גיבוי.'),
      btn('primary', 'לשמור גיבוי', async () => {
        const at = Date.now();
        const file = new File([JSON.stringify({ ...state, lastExport: at }, null, 1)], `pause-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
        // Downloads are unreliable in an installed iOS web app, so use the share sheet there.
        if (navigator.standalone && navigator.canShare?.({ files: [file] })) {
          try { await navigator.share({ files: [file] }); } catch { msg.textContent = 'הגיבוי לא נשמר.'; return; }
        } else {
          const url = URL.createObjectURL(file);
          h('a', { href: url, download: file.name }).click();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        }
        state.lastExport = at; save();
        msg.textContent = 'קובץ הגיבוי נוצר.';
      }), msg),
    group('שחזור', field('קובץ גיבוי. מחליף את מה שיש כאן.', h('input', { type: 'file', accept: '.json,application/json', onchange: async e => {
      const old = state;
      try {
        state = cleanImport(JSON.parse(await e.target.files[0].text()));
        if (!save()) throw new Error('full');
        applyTheme(); notice = 'הנתונים שוחזרו.'; render();
      } catch { state = old; msg.textContent = 'הקובץ לא מתאים. שום דבר לא השתנה.'; }
    } }))), wipe], { back: '#setup' });
}

// ---------- Routing ----------
const ROUTES = { home, insights: insightsPage, plans, setup, target: targetPage, reasons, tasks, contact, data, log, after, know };
function reset() {
  cleanup();
  cleanup = () => {};
  fit = null;
}
function showStep() {
  reset();
  STEPS[flow.steps[flow.i]]();
}
function render() {
  let [name, arg = '', code = ''] = location.hash.slice(1).split('/');
  try { arg = decodeURIComponent(arg); } catch { arg = ''; }
  if (name === 'flow') {
    startFlow(arg, /^[\w-]{1,64}$/.test(code) ? code : '');
    // Browsers reload old tabs. With another address that leads home and does not log a stop that never happened.
    history.replaceState(null, '', '#stop');
    return showStep();
  }
  reset();
  flow = null;
  const show = Object.hasOwn(ROUTES, name) ? ROUTES[name] : home;
  if (stale && show === home) return location.reload();
  show(arg);
}
addEventListener('hashchange', render);
night.addEventListener('change', applyTheme);
applyTheme();
Sea.start();
render();
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  let controlled = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    // The first install also fires this, and there is nothing newer to load then.
    stale = controlled;
    controlled = true;
    if (stale && root.querySelector('.home-scene')) location.reload();
  });
  // Browsers check for a new version late, and an installed app is resumed more often than loaded.
  const check = reg => reg.update().catch(() => {});
  sw.register('sw.js').then(reg => {
    check(reg);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(reg); });
  }).catch(() => {}); // without it the app still works, only not offline
}
// Asks the browser not to clear the log when space runs low.
navigator.storage?.persist?.();
