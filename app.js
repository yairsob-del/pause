// The pages and the routing. Loaded last, because it starts the app.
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
  const half = new Date().getDate() % 2 * 4;
  return group('מה ההחלטה להלילה?', h('p', { class: 'muted small' }, inHours(state.risk.from, state.risk.to, new Date()) ? 'זה יופיע בכל עצירה עד הבוקר.' : `מחליטים עכשיו, לא אחרי ${state.risk.from}. זה יופיע בעצירה.`), choices(NIGHTS.slice(half, half + 4), set),
    h('form', { class: 'line', onsubmit: e => set(values(e).text.trim()) }, h('input', { name: 'text', required: true, maxlength: 120, placeholder: 'או במילים שלי', 'aria-label': 'החלטה אחרת', autocomplete: 'off' }), h('button', { class: 'plain' }, 'לשמור')));
}

function dailyCard() {
  const d = state.daily, done = startOfDay(d.at) === startOfDay(Date.now());
  // The next one comes on a new day, and only after this one was done.
  if (d.at && !done) { d.i++; d.at = 0; }
  const set = more => { Object.assign(state.daily, more); save(); render(); };
  return group('צעד קטן להיום', h('p', { class: 'plan-then' }, SMALL[d.i % SMALL.length]), done ? h('p', { class: 'check-line' }, icon('check'), 'נעשה. מחר יחכה צעד אחר.')
    : h('div', { class: 'pair' }, btn('plain', 'עשיתי', () => set({ at: Date.now() })), btn('quiet', 'צעד אחר', () => set({ i: d.i + 1 }))));
}

// ---------- Writing down ----------
function log(kind) {
  const lapse = kind === 'lapse', local = t => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const pickOne = (label, name, list) => field(label, h('select', { name }, options([['', 'לא בטוח'], ...list.map(x => [x, x])], '')));
  page(lapse ? 'לרשום מעידה' : 'לרשום דחף שעבר', lapse ? 'בלי ציון ובלי נזיפה. רק מה שיעזור לזהות את הפעם הבאה.' : 'גם מה שלא קרה נספר.', [
    card(h('form', { class: 'stack', onsubmit: e => {
      const v = values(e), at = Math.min(Date.now(), new Date(v.at).getTime() || Date.now());
      state.events.push(newEvent({ at, outcome: 'noted', feeling: v.feeling, trigger: v.trigger, lapse, note: v.note.trim() }));
      state.events.sort((a, b) => a.at - b.at);
      save();
      go(lapse ? 'after' : 'insights');
    } }, field('מתי', h('input', { type: 'datetime-local', name: 'at', value: local(Date.now()), max: local(Date.now()), required: true })),
      pickOne('מה הרגשתי', 'feeling', FEELINGS), pickOne('מה קרה רגע לפני', 'trigger', TRIGGERS),
      field(lapse ? 'מה היה הצעד הראשון לשם?' : 'מה עזר?', h('textarea', { name: 'note', rows: 2, maxlength: 500 })), h('button', { class: 'primary' }, 'לשמור'))),
  ], { back: '#home', tab: 'home' });
}

// One tap turns a moment that went wrong, or that keeps coming back, into a plan for the next time.
const planWhen = p => [p.from && p.to && `השעה בין ${p.from} ל-${p.to}`, p.feeling && `ההרגשה היא ${p.feeling}`].filter(Boolean).join(' ו');
function addPlan(p) { state.plans.push({ id: uid(), ...p }); save(); render(); toast('התוכנית נשמרה.'); }
function planFor(heading, p) {
  const saved = state.plans.find(x => x.from === p.from && x.feeling === p.feeling);
  return group(heading, h('p', { class: 'plan-if' }, `אם ${planWhen(p)}, אז:`), saved ? h('p', { class: 'plan-then' }, saved.text) : choices([...(THENS[p.feeling] || []), ...THENS['']].slice(0, 3), text => addPlan({ ...p, text })),
    h('div', {}, link('link', saved ? 'לכל התוכניות' : 'לכתוב במילים שלי', '#plans')));
}

// The hour after a lapse decides more than the lapse itself.
function after() {
  const call = contactLink(state.contact), e = state.events.findLast(x => x.lapse);
  page('נרשם. כאן זה נגמר.', '', [
    card(h('p', { class: 'plan-then' }, 'המשפט הבא יהיה "כבר נפלתי, אז לא משנה". הוא לא נכון.'), h('p', {}, 'מעידה אחת היא אירוע. מה שקורה בשעה הקרובה הוא החלטה, והיא עוד פתוחה.')),
    group('עכשיו', h('ol', { class: 'signs' }, ['לסגור את מה שפתוח ולהניח את הטלפון', 'לקום, לשתות מים, לעבור חדר'].map(x => h('li', {}, x))),
      call && link('plain', `לדבר עם ${state.contact.name || 'מישהו'}`, call)),
    e && !e.felt && group('איך אני מרגיש עכשיו?', h('p', { class: 'muted small' }, 'ביושר. התשובה תחזור אליי בדחף הבא.'), choices(AFTERS, felt => { e.felt = felt; save(); render(); })),
    e && planFor('בפעם הבאה', { ...hoursAround(new Date(e.at).getHours()), feeling: e.feeling }),
    link('primary', 'סיום', '#home'),
  ], { tab: 'home' });
}

const plainTruths = TRUTHS.filter(t => typeof t.text === 'string');
function know() {
  const item = (text, more, by, url) => card(h('h2', {}, text), h('p', {}, more), by && h('p', { class: 'small', dir: 'ltr' }, link('link', by, url)));
  page('חשוב לדעת', 'רוב המחקרים נעשו על עישון, אלכוהול ושימוש בטלפון. הם לא מבטיחים מה יעבוד אצלי.', [
    plainTruths.map(t => item(t.text, t.more, t.by, t.url)),
    item('למה לרשום', 'ב-138 מחקרים, מי שעקב אחרי ההתקדמות שלו הגיע ליעד יותר ממי שלא עקב.', 'Harkin et al., 2016', 'https://doi.org/10.1037/bul0000025'),
    item('למה לכתוב תוכנית מראש', 'ב-94 מחקרים, מי שקבע מראש מתי ומה יעשה הגיע ליעד יותר ממי שרק התכוון.', 'Gollwitzer & Sheeran, 2006', 'https://doi.org/10.1016/S0065-2601(06)38002-1'),
    item('למה קשוח, אבל בלי נזיפות', 'סקירה של ארבעה עשורים לא מצאה ניסוי שבו עימות עזר בגמילה. בושה דווקא נקשרה לחזרה לשתייה. לכן הקשיחות כאן היא נגד התירוצים, לא נגדי.', 'White & Miller, 2007. Randles & Tracy, 2013', 'https://www.chestnut.org/Resources/849ce299-9728-4e63-9c0a-68012b87e745/2007-Confrontation-in-Addiction-Treatment.pdf'),
  ], { back: '#setup' });
}

function home() {
  const left = state.events.filter(avoided).length;
  const today = stops(state.events).filter(e => startOfDay(e.at) === startOfDay(Date.now()));
  const todayLeft = today.filter(e => e.outcome === 'left').length;
  // Only the newest one is asked about, so an evening with many stops does not end in a questionnaire.
  const last = state.events.findLast(e => !avoided(e)), ask = last && !last.helped && last.lapse !== false && Date.now() - last.at < 2 * DAY && last;
  const answer = text => { ask.helped = text; save(); render(); };
  const body = [
    // The installed app and the browser do not share data, and shortcuts open the browser.
    navigator.standalone && card(h('h2', {}, 'העצירות נשמרות ב-Chrome'), h('p', { class: 'muted small' }, 'לאייקון הזה יש זיכרון נפרד, ולכן הן לא מופיעות כאן.'), link('primary', 'לפתוח ב-Chrome', `googlechromes://${location.host}${location.pathname}`)),
    ask?.lapse === null && card(h('h2', {}, 'איך זה נגמר?'), h('p', { class: 'muted small' }, stopLine(ask)),
      h('div', { class: 'pair' }, btn('plain', 'הייתה מעידה', () => { ask.lapse = true; save(); go('after'); }), btn('plain', 'לא הייתה', () => { ask.lapse = false; save(); render(); })),
      h('div', { class: 'pair' }, btn('link', 'לא עכשיו', () => answer('-')), btn('link', 'נכנסתי בטעות', () => remove('events', ask)))),
    ask?.lapse && card(h('h2', {}, 'מה היה עוזר בפעם הקודמת?'), h('p', { class: 'muted small' }, stopLine(ask)),
      choices(['עוד קצת זמן', 'מישהו לדבר איתו', 'משימה אחרת', 'כלום, זה בסדר'], answer),
      h('div', {}, btn('link', 'לא עכשיו', () => answer('-')))),
    eveningNow(state.risk) && nightCard(),
    dailyCard(),
    group('לרשום', h('div', { class: 'pair' }, link('plain', 'הייתה מעידה', '#log/lapse'), link('plain', 'דחף שעבר', '#log/passed'))),
    stops(state.events).length > 0 && weekCard(),
    full && card(h('p', {}, 'הדפדפן לא מאפשר לשמור כרגע. מה שנעשה עכשיו לא יישמר.')),
    prepare(),
    state.events.length > 0 && Date.now() - Math.max(state.lastExport, state.events[0].at) > 7 * DAY && card(h('div', { class: 'row' }, h('span', { class: 'badge' }, icon('data')),
      h('p', { class: 'text small' }, h('b', {}, 'הגיע הזמן לגבות'), h('span', { class: 'muted' }, 'עבר יותר משבוע בלי גיבוי.')), link('link', 'לגיבוי', '#data'))),
  ];
  mount(h('main', { class: 'home-scene' },
    h('h1', { class: 'above', tabindex: -1 }, left ? [h('span', { class: 'total num' }, String(left)), left === 1 ? 'פעם שבחרתי לצאת' : 'פעמים שבחרתי לצאת'] : 'כאן עוצרים לרגע'),
    orb('button', { type: 'button', onclick: () => begin('now') }, h('b', {}, 'יש לי דחף עכשיו')),
    h('p', { class: 'today above' }, today.length ? `היום עצרתי ${times(today.length)}, ${todayLeft ? `ויצאתי ${times(todayLeft)}` : 'ועוד לא יצאתי'}` : 'היום עוד לא הייתה עצירה')),
  sheet(body), tabBar('home'));
  sea(() => onOrb());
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

const OUTCOMES = { left: 'יצאתי', continued: 'המשכתי', abandoned: 'נסגר באמצע' };
const recordRow = e => h('li', {}, h('span', { class: 'text' }, h('b', {}, e.outcome !== 'noted' ? OUTCOMES[e.outcome] : e.lapse ? 'מעידה שרשמתי' : 'דחף שעבר'), h('span', { class: 'muted small' }, e.outcome === 'noted' ? when(e.at) : stopLine(e)), e.note && h('span', { class: 'small' }, e.note), signText(e) && h('span', { class: 'muted small' }, signText(e))),
  e.outcome !== 'noted' && h('label', { class: 'lapse small' }, h('span', {}, 'מעידה'), h('input', { type: 'checkbox', checked: e.lapse, onchange: ev => { e.lapse = ev.target.checked; save(); render(); } })), removeBtn('events', e, when(e.at)));

// The open month (0 is this one) and day stay here, so removing a record does not jump back to today.
let calMonth = 0, calDay = 0;
function calendarCard() {
  const box = h('div', { class: 'stack' });
  const draw = () => {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth() + calMonth;
    const first = new Date(y, m, 1), name = first.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
    const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
      const at = new Date(y, m, i + 1).getTime(), own = state.events.filter(e => startOfDay(e.at) === at);
      return { n: i + 1, at, own, good: own.filter(avoided).length, bad: own.filter(e => e.lapse).length };
    });
    const sum = k => days.reduce((n, d) => n + d[k], 0), open = days.find(d => d.at === calDay);
    const step = (text, by, off) => h('button', { class: 'link', type: 'button', disabled: off, onclick: () => { calMonth += by; draw(); } }, text);
    box.replaceChildren(...[
      h('div', { class: 'row' }, step('הקודם', -1), h('b', { class: 'text', role: 'status' }, name), step('הבא', 1, calMonth === 0)),
      h('div', { class: 'month' }, [...'אבגדהוש'].map(c => h('span', { class: 'muted small', 'aria-hidden': 'true' }, `${c}׳`)),
        Array.from({ length: first.getDay() }, () => h('span')),
        days.map(d => h('button', { type: 'button', class: d.at === startOfDay(Date.now()) && 'now', 'aria-pressed': String(d === open), disabled: d.at > Date.now(),
          'aria-label': `${d.n} ב${name}, נמנעו: ${d.good}, מעידות: ${d.bad}`, onclick: () => { calDay = d.at; draw(); box.querySelector('[aria-pressed="true"]').focus(); } },
          h('span', { class: 'num' }, String(d.n)), h('span', { class: 'marks' }, d.good > 0 && h('i', { class: 'dot' }), d.bad > 0 && h('i', { class: 'dot other' }))))),
      legend('נמנעו', 'מעידות'),
      h('p', { class: 'muted small' }, `בחודש הזה: נמנעו ${sum('good')}, מעידות ${sum('bad')}. לחיצה על יום מציגה את הרישום.`),
      open && (open.own.length ? h('ul', { class: 'rows' }, open.own.map(recordRow)) : h('p', { class: 'small' }, 'אין רישום ביום הזה.')),
    ].filter(Boolean));
  };
  draw();
  return group('לוח שנה', box);
}

function insightsPage() {
  const s = insights(state.events);
  const names = Object.fromEntries([...DRILLS, ...state.tasks].map(d => [d.id, d.text])), moment = pattern(state.events);
  const recent = state.events.slice(-12).reverse();
  const list = recent.length > 0 && group('רישום אחרון', h('p', { class: 'muted small' }, 'רק אני מחליט אם משהו היה מעידה.'),
    h('ul', { class: 'rows' }, recent.map(recordRow)));
  if (!s.enough) return page('עוד מוקדם לראות דפוס', `אחרי ${MIN_EVENTS} עצירות יופיעו כאן השעות וההרגשות שחוזרות.`, [calendarCard(), recordCards(), card(h('h2', {}, `${s.total} מתוך ${MIN_EVENTS}`),
    h('div', { class: 'ten', 'aria-hidden': 'true' }, Array.from({ length: MIN_EVENTS }, (_, i) => h('i', { class: i < s.total ? 'dot' : 'dot other' })))), list], { tab: 'insights' });
  page(`ב-${s.share}% מהעצירות בחרתי לצאת`, '', [
    calendarCard(), recordCards(), moment &&planFor('הרגע שחוזר הכי הרבה', moment),
    rankChart('מה מוריד לי את הדחף, בנקודות', helps(state.events).filter(([id]) => names[id]).map(([id, fall]) => [names[id], fall])),
    s.before != null && changeChart(s.before, s.after), daysChart(s.days), hoursChart(s.hours),
    rankChart('מה הרגשתי', s.feelings), rankChart('מה קרה רגע לפני', s.triggers), list], { tab: 'insights' });
}

// ---------- Forms ----------
const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);
const options = (list, value) => list.map(([v, t]) => { const o = h('option', { value: v }, t); o.selected = v === value; return o; });
const removeBtn = (list, item, name) => h('button', { class: 'link', type: 'button', 'aria-label': `להסיר: ${name}`, onclick: () => remove(list, item) }, 'להסיר');
const values = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
const adder = (label, open, form) => h('details', { open }, h('summary', { class: 'plain' }, label), h('div', { class: 'card' }, h('h2', {}, label), form));
const toggle = (label, get, set) => h('li', {}, h('label', { class: 'check' }, h('span', {}, label), h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked: get, onchange: e => { set(e.target.checked); save(); } })));

const hours = (o, from, to) => h('div', { class: 'pair' }, [['from', from], ['to', to]].map(([k, text]) => field(text, h('input', { type: 'time', value: o[k], onchange: e => { o[k] = e.target.value; save(); } }))));
function addTarget(type, name) {
  const t = { id: uid(), type, name, enabled: true, from: '', to: '', allow: 5, steps: { checkin: true, reason: true, task: true } };
  state.targets.push(t); save(); go(`target/${t.id}`);
}

function plans() {
  const ready = Object.entries(THENS).filter(([feeling, [text]]) => feeling && !state.plans.some(p => p.text === text));
  page('תוכניות', 'מה אעשה ברגע מסוים, כתוב מראש. זה יופיע בעצירה המתאימה.', [
    state.plans.map(p => card(h('p', { class: 'plan-if' }, planWhen(p) ? `אם ${planWhen(p)}` : 'בכל עצירה'), h('p', { class: 'plan-then' }, p.text), h('div', {}, removeBtn('plans', p, p.text)))),
    adder('תוכנית חדשה', !state.plans.length, h('form', { class: 'stack', onsubmit: e => {
      const v = values(e);
      if (!v.text.trim()) return;
      addPlan({ from: v.from, to: v.to, feeling: v.feeling, text: v.text.trim() });
    } }, h('div', { class: 'pair' }, field('אם השעה אחרי', h('input', { type: 'time', name: 'from' })), field('ולפני', h('input', { type: 'time', name: 'to' }))),
      field('וההרגשה היא', h('select', { name: 'feeling' }, options([['', 'לא משנה'], ...FEELINGS.map(f => [f, f])], ''))),
      field('אז אני', h('textarea', { name: 'text', rows: 3, required: true, maxlength: 500 })), h('button', { class: 'primary' }, 'לשמור'))),
    ready.length > 0 && group('תוכניות מוכנות', h('ul', { class: 'rows' }, ready.map(([feeling, [text]]) => h('li', {}, h('span', { class: 'text' }, h('b', {}, text), h('span', { class: 'muted small' }, `אם ההרגשה היא ${feeling}`)), btn('link', 'להוסיף', () => addPlan({ from: '', to: '', feeling, text })))))),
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
    group('מה יופיע', h('p', { class: 'muted small' }, 'הסיבה והתרגיל מופיעים רק כשיש סימן נוסף, למשל שעה קשה.'), h('ul', { class: 'rows' }, toggle('שאלות קצרות', t.steps.checkin, v => { t.steps.checkin = v; }), toggle('סיבה שלי', t.steps.reason, v => { t.steps.reason = v; }), toggle('תרגיל או משימה', t.steps.task, v => { t.steps.task = v; }))),
    group('אם המשכתי', field('לא לעצור שוב במשך', h('select', { onchange: e => { t.allow = Number(e.target.value); save(); } }, options([...new Set([2, 5, 10, 15, 30, t.allow])].sort((a, b) => a - b).map(n => [n, mins(n)]), t.allow)))),
    btn('primary', 'לנסות את העצירה', () => begin(t.id)),
    h('div', {}, btn('link', 'להסיר מהרשימה', () => remove('targets', t, () => go('setup')))),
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
  const ready = REASONS.filter(text => !state.reasons.some(r => r.text === text));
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
    ready.length > 0 && group('משפטים מוכנים', choices(ready, text => { state.reasons.push({ id: uid(), text, photo: '' }); save(); render(); })),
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
  const clear = h('div', { class: 'stack' }, btn('plain', 'לאפס את הספירה', () => clear.replaceChildren(
    h('p', {}, `יימחקו ${state.events.length} רשומות: עצירות, דחפים ומעידות.`),
    btn('primary', 'כן, לאפס', () => {
      const old = state.events;
      state.events = []; save(); render();
      toast('הספירה אופסה.', () => { state.events = [...old, ...state.events]; save(); render(); });
    }), btn('quiet', 'לבטל', () => render()))));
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
    } }))),
    state.events.length > 0 && group('ספירה', h('p', { class: 'muted small' }, 'ההגדרות, הסיבות והתוכניות נשארות. למחיקת רשומה אחת: תובנות, בסוף הדף.'), clear), wipe], { back: '#setup' });
}

// ---------- Routing ----------
const ROUTES = { home, insights: insightsPage, plans, setup, target: targetPage, reasons, tasks, contact, data, log, after, know };
function reset() {
  cleanup();
  cleanup = () => {};
  fit = null;
}
let shownHash = null;
function render() {
  // A change on the same page keeps its place.
  const y = shownHash === location.hash ? scrollY : 0;
  let [name, arg = '', code = ''] = location.hash.slice(1).split('/');
  shownHash = location.hash;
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
  scrollTo(0, y);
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
