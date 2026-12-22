// The living sea behind every screen. Two canvases, so words on the sun sit between the waves.
const Sea = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const back = document.getElementById('sea-back'), front = document.getElementById('sea-front');
  const b = back.getContext('2d'), f = front.getContext('2d');
  // Waves go from far to near, each as [crest, body]. The last body equals --deep in style.css, so the sticky footer blends in.
  const THEMES = {
    light: {
      sky: ['#F5F5F0', '#FBE9D4', '#F9C79E'], sun: ['#FFD794', '#F79A68'], halo: '250,170,110', glint: '#FFF4E0',
      waves: [['#C3E4E6', '#8CCBD5'], ['#8FCDD7', '#5CB3C4'], ['#66BACA', '#3C9FB6'], ['#48A9BE', '#2A97B0']],
    },
    dark: {
      sky: ['#0B1122', '#14203F', '#2C3A63'], sun: ['#FBF3DC', '#DCC994'], halo: '234,221,187', glint: '#FBF3DC',
      waves: [['#36728A', '#235468'], ['#28596F', '#1A4659'], ['#1D4A5F', '#12384B'], ['#164055', '#0C2C40']],
    },
  };
  // By day the light sky follows the hour. The top color never changes, so the status bar still blends in.
  const HOURS = {
    dawn: { sky: ['#F5F5F0', '#FAE7E1', '#F6BDB6'], sun: ['#FFC9B0', '#EF8577'], halo: '243,150,135' },
    noon: { sky: ['#F5F5F0', '#E3F0EF', '#B5DDE6'], sun: ['#FFE39A', '#F8BE5A'], halo: '252,208,120' },
  };
  const skyNow = hour => hour >= 5 && hour < 9 ? HOURS.dawn : hour >= 9 && hour < 16 ? HOURS.noon : {};
  const stars = Array.from({ length: 46 }, (_, i) => [(i * 0.618) % 1, (i * 0.377) % 1, 0.5 + (i % 5) * 0.2]);
  // y is the water line, sun is how many of its radiuses the sun stands above it, x is 0 at the side and 1 in the middle.
  const cur = { y: innerHeight * .6, storm: 0, sun: -1, r: 46, x: 1 };
  const EASE = { out: p => 1 - (1 - p) ** 4, breath: p => (1 - Math.cos(Math.PI * p)) / 2, linear: p => p };
  let move = null, W = 0, H = 0, big = false, phase = 0, last = 0, glints = 0;

  function resize() {
    const k = Math.min(devicePixelRatio || 1, 2), w = back.clientWidth, hgt = back.clientHeight;
    big = parseFloat(getComputedStyle(document.documentElement).fontSize) > 22;
    // Phones fire this whenever the address bar moves. Clearing the canvas then would flicker.
    if (w !== W || hgt !== H || back.width !== Math.round(w * k)) {
      W = w; H = hgt;
      for (const c of [back, front]) { c.width = Math.round(W * k); c.height = Math.round(H * k); c.getContext('2d').setTransform(k, 0, 0, k, 0, 0); }
    }
    draw();
  }

  // Calm water is a slow sine. A storm sharpens the crests, raises them and speeds them up.
  function wave(x, i) {
    const s = cur.storm, amp = (4 + s * 34) * (1 - i * .12);
    const a = (.011 + i * .0035) * (1 + s * .6) * x + phase * (1 + i * .25) * (i % 2 ? -1 : 1) + i * 1.9;
    const shape = Math.sin(a) * (1 - s) + (1 - 2 * Math.abs(Math.sin(a / 2))) * s + Math.sin(a * 2.3 + i) * .22;
    return cur.y + i * (10 + s * 7) - amp * shape;
  }
  function shade(ctx, from, to, colors) {
    const g = ctx.createLinearGradient(0, from, 0, to);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  }
  function layer(ctx, i, t) {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 4; x += 4) ctx.lineTo(x, wave(x, i));
    ctx.lineTo(W + 4, H);
    const top = cur.y + i * 10;
    ctx.fillStyle = shade(ctx, top - 6 - cur.storm * 20, top + (i === 3 ? 190 : 46), t.waves[i]);
    ctx.fill();
  }

  function draw() {
    const dark = document.documentElement.dataset.theme === 'dark', orb = document.querySelector('.orb');
    const t = dark ? THEMES.dark : { ...THEMES.light, ...skyNow(new Date().getHours()) };
    // With very large text the sun would sit behind words, so it steps back.
    const quiet = big && !orb ? .2 : 1, { r } = cur;
    const col = Math.min(W, 480), side = W / 2 - col / 2 + Math.max(col * .2, r + 28), sx = side + (W / 2 - side) * cur.x;
    const bob = orb && !still.matches ? (wave(W / 2, 2) - cur.y - 20) * .5 : 0, sy = cur.y - cur.sun * r + bob;

    b.fillStyle = shade(b, 0, Math.max(1, cur.y), t.sky); b.fillRect(0, 0, W, H);
    if (dark) {
      b.fillStyle = '#F5F5F0';
      for (const [x, y, size] of stars) { b.globalAlpha = .18 + size * .25; b.beginPath(); b.arc(x * W, y * cur.y * .85, size, 0, 7); b.fill(); }
      b.globalAlpha = 1;
    }
    const halo = b.createRadialGradient(sx, sy, r * .8, sx, sy, r * 3);
    halo.addColorStop(0, `rgba(${t.halo},${(dark ? .34 : .5) * quiet})`); halo.addColorStop(1, `rgba(${t.halo},0)`);
    b.fillStyle = halo; b.fillRect(0, 0, W, H);
    b.globalAlpha = quiet; b.fillStyle = shade(b, sy - r, sy + r, t.sun); b.beginPath(); b.arc(sx, sy, r, 0, 7); b.fill(); b.globalAlpha = 1;
    layer(b, 0, t); layer(b, 1, t);

    f.clearRect(0, 0, W, H);
    layer(f, 2, t); layer(f, 3, t);
    // One glint for every time I chose to leave, in the path of light under the sun.
    f.fillStyle = t.glint;
    for (let k = 0; k < glints; k++) {
      const far = ((k + 1) * .618034) % 1, away = Math.sin((k + 1) * 78.233);
      f.globalAlpha = (.25 + .7 * Math.abs(Math.sin(phase * 1.4 + k * 2.1))) * (1 - far * .5) * quiet;
      f.beginPath(); f.ellipse(sx + away * r * (.45 + far * .75), wave(sx, 3) + 14 + far * 80, 3 + far * 8, 1.1 + far * 1.3, 0, 0, 7); f.fill();
    }
    f.globalAlpha = 1;
    if (orb) orb.style.transform = `translateY(${(sy - orb.dataset.y || 0).toFixed(1)}px) scale(${(r / orb.dataset.r || 1).toFixed(3)})`;
  }

  function advance(now) {
    if (!move) return;
    const p = Math.min(1, Math.max(0, (now - move.t0) / move.ms)), e = move.ease(p);
    for (const k in move.to) cur[k] = move.from[k] + (move.to[k] - move.from[k]) * e;
    if (p === 1) move = null;
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    // On a long page the sheet covers the sea, and there is nothing to draw.
    const seen = document.body.classList.contains('in-flow') || scrollY < cur.y + 60;
    if (!still.matches) { phase += dt * (.55 + cur.storm * 1.5); advance(now); if (seen) draw(); }
    requestAnimationFrame(frame);
  }

  function set(to, ms = 1100, ease = 'out') {
    advance(performance.now()); // start from where the last move really is, also after a slow frame
    move = null;
    to = { x: 0, ...to };
    if (!ms || still.matches) { Object.assign(cur, to); draw(); return; }
    move = { from: { ...cur }, to, t0: performance.now(), ms, ease: EASE[ease] };
  }
  addEventListener('resize', resize);
  return { set, draw, glints(n) { glints = Math.min(n, 150); }, start() { resize(); requestAnimationFrame(frame); } };
})();
