// One stop: a question or an exercise on each screen, and leaving is always one tap away.
const begin = targetId => go(`flow/${encodeURIComponent(targetId)}`);

function startFlow(targetId, code) {
  const opened = triggerTarget(state.targets, targetId);
  const target = opened || state.targets.find(t => t.id === targetId);
  const pass = why => { flow = { target, code, opened: true, [why]: true, i: 0, steps: ['continued'] }; };
  // The shortcut cannot know my settings, so a place that is off now goes straight to the pass and is not logged.
  if (opened && !stopsNow(target)) return pass('off');
  // Continuing is always allowed, so a missed pass never leads to a second stop.
  if (opened && passMissed(state.events, code, target.allow)) return pass('missed');
  const found = target ? signs(state, target) : [];
  const ev = newEvent({ target: target?.name, code, signs: found });
  // Only the settings page opens a place by its own id, to try the stop. That was no urge, so it is not logged.
  const trial = !!target && !opened;
  // Logged as abandoned first. The answer updates it, so closing the page needs no handler.
  if (!trial) state.events.push(ev);
  save();
  flow = { target, ev, code, trial, opened: !!opened, i: 0, reason: state.events.length, steps: flowSteps(state, target, found) };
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
  // Known only now, because a plan can wait for a feeling.
  if (flow.steps[flow.i] === 'plan' && !matchingPlan()) flow.steps.splice(flow.i, 1);
  showStep();
}
function finish(outcome) {
  flow.ev.outcome = outcome;
  save();
  flow.steps = [outcome];
  flow.i = 0;
  showStep();
}
function showStep() {
  reset();
  STEPS[flow.steps[flow.i]]();
}
// The sea starts as rough as the urge and settles a little with every step.
const settle = () => (flow.ev.before ?? 4) / 10 * .7 * (1 - flow.i / flow.steps.length);
const scenery = () => sea(() => ({ y: Math.min(footY(), innerHeight * .74), storm: settle(), sun: 1.3 * flow.i / flow.steps.length - .2, r: 44 }));

// The buttons stay in one place, so a double tap would also press the next step.
let shown = 0;
root.addEventListener('click', e => { if (flow && Date.now() - shown < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
function step(main, foot, still) {
  shown = Date.now();
  const n = flow.steps.length, at = i => `${i / n * 100}%`;
  mount(n > 1 && h('div', { class: 'flow-top above', role: 'img', 'aria-label': `שלב ${flow.i + 1} מתוך ${n}` }, h('i', { '--from': at(flow.i), '--at': at(flow.i + 1) })),
    h('main', { class: `flow-main ${still ? 'still' : ''}` }, main), h('footer', { class: 'foot' }, foot));
}

// ---------- Buttons ----------
const leave = () => btn('primary', 'אני יוצא', () => finish('left'));
const cheer = () => { const list = CHEERS[flow.steps[flow.i]]; return h('p', { class: 'cheer', role: 'status' }, list[state.events.length % list.length]); };
const exits = (quiet, onquiet) => [leave(), btn('quiet', quiet, onquiet)];
const onward = (quiet, onquiet) => [leave(), cheer(), btn('quiet', quiet, onquiet)];
// Skipping takes a wait and a second tap, but it always works.
const skips = () => onward('דילוג', e => {
  const b = e.currentTarget, { until } = b.dataset;
  if (until) return Date.now() >= until && next();
  b.dataset.until = Date.now() + 3000;
  b.textContent = 'לדלג בכל זאת';
  b.previousSibling.textContent = SKIPS[(state.events.length + flow.i) % SKIPS.length];
});

// ---------- Questions and cards ----------
const quote = text => h('h1', { class: `reason above${text.length > 90 ? ' long' : ''}`, tabindex: -1 }, text);
const lead = (...kids) => h('p', { class: 'lead above' }, kids);
function ask(q, list, onpick, glyphs) {
  step([title(q), h('div', { class: 'choices above' }, list.map(o => h('button', { type: 'button', class: glyphs ? 'plain glyph' : 'plain', onclick: () => onpick(o) }, glyphs && draw(GLYPHS[o], 48), o)))], skips());
  sea(() => ({ y: footY(), storm: settle(), sun: -.4, r: 40 }));
}
const choice = (q, list, key, glyphs) => ask(q, list, o => { flow.ev[key] = o; save(); next(); }, glyphs);
function showTruth(...kids) {
  step(kids, exits('הלאה', next));
  scenery();
}
const truthText = ({ text, more, by }) => [quote(text), lead(more), by && h('p', { class: 'small above', dir: 'ltr' }, by)];
// I name it, and it gets an answer.
const reply = (q, list) => ask(q, list.map(([said]) => said), picked => {
  const [said, text, more] = list.find(x => x[0] === picked);
  showTruth(lead(said), quote(text), lead(more));
});
const EXERCISES = {
  argue: () => reply('מה הראש אומר עכשיו?', EXCUSES),
  shape: () => reply('אם הדחף היה משהו אחר, מה הוא היה?', SHAPES),
  // A good moment that is clear and close pulls against the urge.
  tomorrow: () => ask('מה יהיה טוב מחר בבוקר?', GOODS, good => {
    showTruth(lead('מחר בבוקר'), quote(good), lead('איפה אני? מה רואים, מה שומעים? להישאר שם עד שהשמש עולה.'));
    const rise = sun => ({ y: footY(), storm: 0, sun, r: 60, x: 1 });
    Sea.set(rise(-1.2), 0);
    sea(() => rise(1.4), 15000, 'breath');
  }),
  friend() {
    const send = e => {
      flow.ev.note = values(e).text.trim();
      save();
      showTruth(lead('ועכשיו זה כתוב אליי'), quote(flow.ev.note), lead('אם אצא מכאן, המשפט הזה יחזור אליי בעצירה אחרת.'));
    };
    step([title('חבר כותב לי עכשיו'), h('p', { class: 'bubble above' }, 'יש לי דחף חזק. מה אתה אומר לי?'),
      h('form', { class: 'stack above', onsubmit: send }, h('textarea', { name: 'text', rows: 2, maxlength: 200, required: true, 'aria-label': 'מה אני עונה לו' }), h('button', { class: 'plain' }, 'לענות לו'))], skips());
    scenery();
  },
};

const strength = v => v === 0 ? 'אין דחף' : v <= 3 ? 'קל' : v <= 6 ? 'מורגש' : v <= 8 ? 'חזק' : 'חזק מאוד';
function rating(value, before, onpick) {
  const big = h('b', { class: 'num' }), word = h('span', {});
  const input = h('input', { type: 'range', min: 0, max: 10, step: 1, 'aria-label': 'עוצמת הדחף, 0 עד 10', oninput: () => pick(Number(input.value)) });
  const grip = h('div', { class: 'grip', 'aria-hidden': 'true' }, icon('grip'));
  const box = h('div', { class: 'rate above' }, input, h('div', { class: 'scale', 'aria-hidden': 'true' }, Array.from({ length: 11 }, () => h('i'))),
    before != null && h('div', { class: 'was', '--at': `${before * 10}%` }, h('span', {}, `קודם ${before}`)), h('output', {}, big, word), grip);
  const level = () => { const r = box.getBoundingClientRect(), v = input.value / 10; return { y: r.bottom - r.height * v, storm: v ** 1.4, sun: Math.max(-1.3, .9 - v * 3), r: 40 }; };
  function set(v) {
    input.value = v;
    input.setAttribute('aria-valuetext', `${v}, ${strength(v)}`);
    big.textContent = v;
    word.textContent = strength(v);
    grip.style.setProperty('--at', `${v * 10}%`);
  }
  let picked = null;
  function pick(v) {
    if (v === picked) return;
    picked = v;
    set(v); sea(level, 350); onpick(v);
  }
  set(value);
  const drag = e => {
    const r = box.getBoundingClientRect();
    pick(Math.round(Math.min(1, Math.max(0, (r.bottom - e.clientY) / r.height)) * 10));
  };
  box.addEventListener('pointerdown', e => { box.setPointerCapture(e.pointerId); drag(e); });
  box.addEventListener('pointermove', e => { if (box.hasPointerCapture(e.pointerId)) drag(e); });
  return { box, level };
}

// ---------- Steps ----------
const STEPS = {
  breathe() {
    const word = h('b', { role: 'status' }), rest = h('small', { class: 'num', 'aria-hidden': 'true' });
    step([h('h1', { class: 'lead above', tabindex: -1 }, flow.target ? `רגע לפני ${flow.target.name}` : 'טוב שעצרתי'),
      flow.ev.signs.length > 0 && h('p', { class: 'small above' }, `סימנים עכשיו: ${signText(flow.ev)}`), orb('div', { class: 'breath' }, word, rest)], [leave(), cheer()], true);
    // The sun takes the room between the words and the buttons.
    const at = full => {
      const y = footY(), r = Math.max(36, Math.min(innerWidth * .3, (y - rectOf('.orb-area').top) / 2.4));
      onOrb({}, r);
      return { y: y - 14 * full, r: r * (.72 + .28 * full), sun: .8 + .45 * full, x: 1, storm: .12 * full };
    };
    // Longer when it is harder, because the wait is one of the parts that work.
    const began = Date.now(), total = state.breath * (flow.ev.signs.some(s => s === 'hour' || s === 'repeat') ? 2 : 1);
    const pattern = BREATHS[state.events.length % BREATHS.length];
    let phase;
    const tick = () => {
      const t = (Date.now() - began) / 1000;
      if (t >= total) return next();
      let left = t % 10;
      const now = pattern.find(p => (left -= p[1]) < 0);
      if (now !== phase) {
        phase = now;
        word.textContent = now[0];
        if (!calm.matches) Sea.set(at(now[2]), -left * 1000, 'breath');
      }
      rest.textContent = Math.ceil(total - t);
    };
    Sea.set(at(0), calm.matches ? 0 : 400);
    tick();
    const id = setInterval(tick, 100), turn = () => { phase = null; };
    addEventListener('resize', turn);
    cleanup = () => { clearInterval(id); removeEventListener('resize', turn); };
  },
  urge() {
    const { ev } = flow, onwards = () => onward('הלאה', next);
    const r = rating(ev.before ?? 5, null, v => { const first = ev.before == null; ev.before = v; save(); if (first) root.querySelector('.foot').replaceChildren(...onwards()); });
    // The feeling is known here only when it has just made a short stop longer.
    const grew = ev.signs.includes('feeling') ? 'ההרגשה הזאת חזרה לפני מעידות, אז נשארים עוד רגע. ' : ev.signs.includes('again') && 'כבר מחקתי את זה פעם, אז נשארים עוד רגע. ';
    step([title('כמה חזק הדחף?'), lead(grew || '', 'להזיז את הים לגובה המתאים.'), r.box], ev.before == null ? skips() : onwards());
    sea(r.level);
  },
  want() { choice('מה באתי להוריד?', WANTS, 'want'); },
  feeling() { choice('מה ההרגשה עכשיו?', FEELINGS, 'feeling', true); },
  trigger() { choice('מה קרה רגע לפני?', TRIGGERS, 'trigger'); },
  plan() {
    const p = matchingPlan();
    showTruth(lead(p.tonight ? 'מה שהחלטתי להלילה' : 'התוכנית שכתבתי לרגע כזה'), quote(p.text));
  },
  // Picked once for each stop, so going on does not swap it.
  truth() {
    flow.truth ??= pickTruth(state.events, flow.ev, flow.target?.type);
    flow.ev.truth = flow.truth.id;
    save();
    flow.truth.ask ? EXERCISES[flow.truth.id]() : showTruth(truthText(flow.truth));
  },
  reason() {
    const r = state.reasons[flow.reason % state.reasons.length];
    showTruth(r.photo && h('img', { class: 'reason-photo above', src: r.photo, alt: r.text ? '' : 'התמונה שבחרתי' }), lead('למה זה חשוב לי'), quote(r.text),
      state.reasons.length > 1 && h('p', { class: 'above' }, btn('link', 'סיבה אחרת', () => { flow.reason++; showStep(); })));
  },
  task() {
    flow.drills ??= drillOrder(state.events, state.tasks, flow.ev.feeling);
    const t = flow.drills[0], call = contactLink(state.contact), fall = helps(state.events).find(([id]) => id === t.id)?.[1];
    flow.ev.drill = t.id;
    save();
    const pills = h('div', { class: 'pills above' }, flow.drills.length > 1 && btn('plain', 'משהו אחר', () => { flow.drills.push(flow.drills.shift()); showStep(); }), call && link('plain', `לדבר עם ${state.contact.name || 'מישהו'}`, call));
    (ON_SCREEN[t.id] || bodyTask)(pills, t, fall ? `בפעמים הקודמות זה הוריד לי את הדחף ב-${fall} בממוצע.` : '');
  },
  decide() {
    const { ev } = flow, foot = exits('להמשיך בכל זאת', () => finish('continued'));
    if (ev.before == null) {
      const t = pickTruth(state.events, ev, flow.target?.type, Date.now(), true);
      ev.truth ||= t.id;
      save();
      step(truthText(t), foot);
      return scenery();
    }
    const change = h('p', { class: 'lead above', role: 'status' });
    const tell = v => {
      const d = ev.before - v;
      change.textContent = d > 0 ? `ירד ב-${d} מאז שעצרתי.` : d < 0 ? 'התחזק קצת. זה קורה, וזה עובר.' : 'נשאר אותו דבר. אפשר לצאת גם ככה.';
    };
    const r = rating(ev.after ?? ev.before, ev.before, v => { ev.after = v; save(); tell(v); });
    ev.after == null ? change.textContent = 'להזיז שוב את הים.' : tell(ev.after);
    step([title('ועכשיו, כמה חזק?'), change, r.box], foot);
    sea(r.level);
  },
  left() {
    const { ev, trial } = flow, n = state.events.filter(avoided).length, some = plainTruths.map((_, i) => plainTruths[(n * 3 + i) % plainTruths.length]).slice(0, 3);
    step([orb('div', { class: 'breath' }, h('h1', { tabindex: -1 }, 'יצאתי')),
      lead(ev.after != null && ev.after < ev.before ? `הדחף ירד מ-${ev.before} ל-${ev.after}. ` : '', trial ? 'זה היה ניסיון, אז הוא לא נרשם.' : n === 1 ? 'הניצוץ הראשון על המים.' : `${n} יציאות עד היום. כל אחת היא ניצוץ על המים.`),
      ev.signs.includes('hour') && lead('הצעד הבא: הטלפון לטעינה, מחוץ לחדר.')], btn('primary', 'סיום', () => go('home')), true);
    const note = group('משפט לעצמי, לפעם הבאה', h('form', { class: 'stack', onsubmit: e => {
      ev.note = values(e).text.trim();
      save();
      note.replaceChildren(h('h2', {}, 'נשמר'), h('p', { class: 'card' }, 'המשפט יחזור אליי באחת העצירות הבאות.'));
    } }, h('textarea', { name: 'text', rows: 2, maxlength: 200, required: true, 'aria-label': 'משפט לעצמי, לפעם הבאה' }), h('button', { class: 'plain' }, 'לשמור')));
    root.append(sheet([group('חשוב לזכור', h('ul', { class: 'rows' }, some.map(t => h('li', {}, h('b', {}, t.text)))), h('div', {}, link('link', 'לכל המשפטים', '#know'))), !trial && !ev.note && note,
      !trial && h('div', {}, btn('link', 'נכנסתי בטעות, למחוק מהספירה', () => remove('events', ev, () => go('home'))))]));
    sea(() => onOrb({ sun: .9, storm: 0 }), 2600, 'breath');
  },
  continued() {
    const { target, off, missed } = flow, allow = target && mins(target.allow);
    step([h('h1', { class: 'above', tabindex: -1 }, off || missed ? 'בלי עצירה' : 'ממשיכים'),
      lead(off ? 'לפי ההגדרות שלי, עכשיו לא עוצרים כאן.' : missed ? 'כבר בחרתי להמשיך, אבל האייפון לא קלט את זה. אם זה חוזר שוב, מוחקים את pause-stop באפליקציה קיצורים והכול נפתח כרגיל.' : target ? `לא תהיה כאן עצירה נוספת במשך ${allow}. גם באמצע אפשר לסגור.` : 'אפשר לחזור לכאן בכל רגע.')],
    flow.opened ? link('primary', `לפתוח ל${target.allow === 1 ? '' : '-'}${allow}`, passLink(target, flow.code)) : btn('primary', 'סיום', () => go('home')));
    sea(() => ({ y: innerHeight * .66, storm: .1, sun: .2, r: Math.min(innerWidth * .19, 84) }), 1800);
  },
};

// ---------- Something to do ----------
function drilled(text, more) {
  flow.ev.done = true;
  save();
  reset();
  step([orb('div', { class: 'breath' }, h('h1', { tabindex: -1 }, text)), lead(more)], onward('הלאה', next), true);
  sea(() => onOrb({ sun: .7, storm: 0 }), 1600);
}
function bodyTask(pills, t, fall) {
  step([lead(fall || 'משהו קטן לעשות עכשיו'), title(t.text), orb('button', { type: 'button', onclick: () => runTask(t) }, h('b', {}, 'להתחיל'), h('small', {}, mins(t.min))), pills], skips());
  sea(() => onOrb({ storm: settle() }));
}
function runTask(t) {
  reset();
  const end = Date.now() + t.min * 60000, time = h('b', { class: 'time num', role: 'timer' });
  step([lead('יש זמן'), title(t.text), orb('div', {}, time)], onward('סיימתי', () => { flow.ev.done = true; save(); next(); }));
  // The sun goes down with the water while the time runs out.
  const from = onOrb({ storm: settle() }), low = Math.max(from.y, footY());
  Sea.set(from, 500);
  const drain = setTimeout(() => Sea.set({ ...from, y: low, storm: 0 }, Math.max(0, end - Date.now()), 'linear'), 550);
  const tick = () => {
    const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!s) { clearInterval(id); drilled('עבר', 'הזמן עבר, ואני עדיין כאן.'); }
  };
  const id = setInterval(tick, 250);
  cleanup = () => { clearInterval(id); clearTimeout(drain); };
  tick();
}
const ON_SCREEN = {
  // One wave from start to end, with a finger on the sun. Letting go only stops the clock.
  wave(pills, t, fall) {
    const say = h('p', { class: 'lead above', role: 'status' }, fall, ' אצבע על השמש, ולא עוזבים עד שהגל נשבר.'), word = h('b', {}, 'להחזיק'), total = 30;
    step([title(t.text), say, orb('button', { type: 'button', class: 'hold' }, word), pills], skips());
    const b = root.querySelector('.orb'), rest = onOrb({ storm: .1 });
    let on = false, held = 0, last = Date.now();
    const hold = v => { on = v; word.textContent = v ? 'ככה' : 'להחזיק'; };
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); hold(true); });
    for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, () => hold(false));
    b.addEventListener('contextmenu', e => e.preventDefault());
    // A keyboard or a screen reader cannot hold, so one press starts and another stops.
    b.addEventListener('click', e => { if (!e.detail) hold(!on); });
    Sea.set(rest, 600);
    const id = setInterval(() => {
      const now = Date.now();
      if (on) {
        held += (now - last) / 1000;
        const p = held / total, high = Math.sin(Math.PI * Math.min(1, p));
        if (p >= 1) return drilled('נשבר', 'לא עשיתי כלום, והגל עבר מתחתיי.');
        say.textContent = p < .35 ? 'הוא עולה. לא עושים כלום.' : p < .6 ? 'זה השיא. רק להחזיק.' : 'הוא יורד. לבד.';
        Sea.set({ ...rest, y: rest.y - high * 56, storm: .1 + high * .8 }, 200, 'linear');
      }
      last = now;
    }, 100);
    cleanup = () => clearInterval(id);
  },
  // Holding an order in mind leaves less room for the urge.
  lights(pills, t, fall) {
    const say = h('p', { class: 'lead above', role: 'status' }, fall, ' לזכור את הסדר, ואז להקיש אחריו.');
    const lamps = Array.from({ length: 6 }, (_, i) => h('button', { class: 'lamp', type: 'button', 'aria-label': `אור ${i + 1}`, onclick: () => tap(i) }));
    const timers = [], later = (f, ms) => timers.push(setTimeout(f, ms)), order = [];
    let at = -1; // while the lights play, taps do not count
    const flash = (i, ms) => { lamps[i].classList.add('on'); later(() => lamps[i].classList.remove('on'), ms); };
    const add = () => { let n; do n = Math.floor(Math.random() * 6); while (n === order.at(-1)); order.push(n); };
    function play() {
      at = -1;
      order.forEach((n, k) => later(() => flash(n, 430), 900 + k * 650));
      later(() => { at = 0; say.textContent = 'עכשיו אני.'; }, 900 + order.length * 650);
    }
    function tap(i) {
      if (at < 0) return;
      flash(i, 200);
      if (i !== order[at]) { say.textContent = 'כמעט. עוד פעם, לאט.'; return play(); }
      if (++at < order.length) return;
      if (order.length === 5) return drilled('חמישה', 'כמה רגעים הראש היה עסוק במשהו אחר. זה אפשרי.');
      say.textContent = 'נכון. עכשיו עם עוד אחד.';
      add(); play();
    }
    step([title(t.text), say, h('div', { class: 'lamps above' }, lamps), pills], skips());
    scenery();
    add(); add(); add(); play();
    cleanup = () => timers.forEach(clearTimeout);
  },
  // Five things I see, four I feel, three I hear. Every one calms the water a little.
  senses(pills, t, fall) {
    const head = title(''), left = h('b', { class: 'time num' }), all = SENSES.reduce((n, [k]) => n + k, 0);
    let round = 0, n = SENSES[0][0], found = 0;
    const paint = () => { head.textContent = `${SENSES[round][0]} ${SENSES[round][1]}`; left.textContent = n; };
    const water = () => onOrb({ storm: .7 * (1 - found / all) });
    step([lead(fall || 'לאט. להסתכל באמת, ולהקיש על כל אחד.'), head, orb('button', { type: 'button', onclick: () => {
      found++;
      if (!--n) { if (++round === SENSES.length) return drilled('אני כאן', 'בחדר הזה, עכשיו. לא בתוך הדחף.'); n = SENSES[round][0]; }
      paint(); sea(water, 700);
    } }, left, h('small', {}, 'מצאתי')), pills], skips());
    paint(); sea(water);
  },
};
