// State, small DOM helpers and layouts. The stop is in flow.js, the pages are in app.js.
const KEY = 'pause-design';
const root = document.getElementById('app');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const night = matchMedia('(prefers-color-scheme: dark)');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const newEvent = more => ({
  id: uid(), at: Date.now(), target: '', code: '', outcome: 'abandoned', before: null, after: null, feeling: '', trigger: '', want: '',
  helped: '', lapse: null, note: '', truth: '', drill: '', done: false, felt: '', signs: [], ...more,
});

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
  if (flow?.ev && !flow.trial && !state.events.includes(flow.ev)) state.events.push(flow.ev);
  // A page with fields stays as it is, so nothing typed is erased.
  if (!flow && !root.querySelector('textarea, input:not([type=checkbox])')) render();
}
addEventListener('storage', e => { if (e.key === KEY) sync(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
// Once per phone: everything counted before the first real use was a trial.
try {
  if (!localStorage.getItem(`${KEY}-reset`)) {
    // Only what came before the reset was released, so a late update never takes a real record.
    state.events = state.events.filter(e => e.at > Date.parse('2026-12-22T17:26:00+02:00'));
    if (save()) localStorage.setItem(`${KEY}-reset`, '1');
  }
} catch { /* no storage, so nothing was counted */ }
// The record is kept for good, so the browser is asked not to clear it when space runs low.
navigator.storage?.persist?.().catch(() => {});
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
  check: 'M5 12.5 10 17.5 19.5 7', next: 'M14 6l-6 6 6 6', back: 'M10 6l6 6-6 6', grip: 'M7 9.5 12 4.5l5 5M7 14.5l5 5 5-5',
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

const rectOf = sel => root.querySelector(sel).getBoundingClientRect();
const footY = () => rectOf('.foot').top - 34;

// Remembers how the sea fits this screen, so a rotation, a resize or a late font can fit it again.
let fit = null;
const refit = () => { if (fit) Sea.set(fit(), 0); };
function sea(where, ms, ease) { fit = where; Sea.set(where(), ms, ease); }
addEventListener('resize', refit);
// In a stop the sea stays in place and the words scroll.
addEventListener('scroll', () => { if (flow) refit(); }, { passive: true });
document.fonts.ready.then(() => dispatchEvent(new Event('resize')));

// Words on the sun: the home button, the breath, a clock. Sea moves them together with it.
const orb = (tag, attrs, ...kids) => h('div', { class: 'orb-area' }, h(tag, { ...attrs, class: `orb ${attrs.class || ''}` }, kids));
function onOrb(more, r) {
  const el = root.querySelector('.orb');
  if (r) el.style.setProperty('--r', `${r}px`);
  el.style.transform = '';
  const box = el.getBoundingClientRect();
  el.dataset.r = box.height / 2;
  el.dataset.y = box.top + box.height / 2 + (flow ? 0 : scrollY);
  return { y: Number(el.dataset.y) + box.height * .17, r: box.height / 2, sun: .34, x: 1, storm: .06, ...more };
}

// ---------- Layouts ----------
function mount(...nodes) {
  document.body.classList.toggle('in-flow', !!flow);
  root.replaceChildren(...nodes.filter(Boolean));
  Sea.glints(state.events.filter(avoided).length);
  scrollTo(0, 0);
  root.querySelector('h1')?.focus({ preventScroll: true });
}
const TABS = [['home', 'בית'], ['insights', 'תובנות'], ['plans', 'תוכניות'], ['setup', 'הגדרות']];
const tabBar = tab => h('nav', { class: 'tabs', 'aria-label': 'ראשי' }, TABS.map(([id, text]) => h('a', { href: `#${id}`, 'aria-current': id === tab && 'page' }, icon(id), text)));
const sheet = kids => h('div', { class: 'sheet above' }, h('div', {}, kids));

function page(name, lead, kids, { back, tab } = {}) {
  mount(h('header', { class: 'hero above' }, back && h('a', { class: 'back', href: back }, icon('back'), 'חזרה'), h('h1', { tabindex: -1 }, name), lead && h('p', {}, lead)),
    sheet(kids), tabBar(tab || 'setup'));
  sea(() => ({ y: rectOf('.sheet').top + scrollY - 44, storm: 0, sun: .2, r: 28 }), 900);
}
const card = (...kids) => h('section', { class: 'card' }, kids);
const group = (name, ...kids) => h('section', { class: 'group' }, h('h2', {}, name), h('div', { class: 'card' }, kids));
const choices = (list, onpick) => h('div', { class: 'pair' }, list.map(text => btn('plain', text, () => onpick(text))));

const bar = document.getElementById('toast');
let barTimer;
function toast(text, undo) {
  bar.replaceChildren(h('p', {}, text), undo ? btn('link', 'לבטל', () => { bar.replaceChildren(); undo(); }) : '');
  clearTimeout(barTimer);
  barTimer = setTimeout(() => bar.replaceChildren(), 7000);
}
function remove(list, item, then = render) {
  const at = state[list].findIndex(x => x.id === item.id);
  if (at < 0) return then(); // already removed in another tab
  state[list].splice(at, 1);
  save(); then();
  toast('הוסר.', () => { state[list].splice(at, 0, item); save(); render(); });
}
