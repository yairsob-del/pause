// The living sea behind every screen. Two canvases, so floating buttons can sit between the waves.
const Sea = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const back = document.getElementById('sea-back'), front = document.getElementById('sea-front');
  const b = back.getContext('2d'), f = front.getContext('2d');
  // The last wave color equals --deep in style.css, so the sticky footer blends in.
  const THEMES = {
    light: { sky: ['#F5F5F0', '#F8EDE0', '#FBDCC2'], waves: ['#B5E0E6', '#8CD0DB', '#5CBACB', '#35A6BE'], shallow: '#4DB3C8', sun: '#F9B582', halo: '249,181,130', foam: 'rgba(255,255,255,.55)' },
    dark: { sky: ['#0B1122', '#14203F', '#2C3A63'], waves: ['#2A6178', '#1E4F66', '#143E54', '#0C2C40'], shallow: '#12384D', sun: '#EADDBB', halo: '234,221,187', foam: 'rgba(210,235,240,.28)' },
  };
  // By day the light sky follows the hour. The top color never changes, so the status bar still blends in.
  const HOURS = {
    dawn: { sky: ['#F5F5F0', '#F9ECE8', '#F7CFCB'], sun: '#F39C8F', halo: '243,156,143' },
    noon: { sky: ['#F5F5F0', '#E9F2F0', '#C9E6EC'], sun: '#F8CB74', halo: '248,203,116' },
  };
  const skyNow = hour => hour >= 5 && hour < 9 ? HOURS.dawn : hour >= 9 && hour < 16 ? HOURS.noon : {};
  const stars = Array.from({ length: 46 }, (_, i) => [(i * 0.618) % 1, (i * 0.377) % 1, 0.5 + (i % 5) * 0.2]);
  const cur = { y: innerHeight * .6, storm: 0, sun: 0, r: 46, x: 0 };
  const EASE = { out: p => 1 - (1 - p) ** 4, breath: p => (1 - Math.cos(Math.PI * p)) / 2, linear: p => p };
  let move = null, W = 0, H = 0, phase = 0, last = 0;

  function resize() {
    const k = Math.min(devicePixelRatio || 1, 2);
    W = back.clientWidth; H = back.clientHeight;
    for (const c of [back, front]) { c.width = W * k; c.height = H * k; c.getContext('2d').setTransform(k, 0, 0, k, 0, 0); }
    draw();
  }

  // Calm water is a slow sine. A storm sharpens the crests, raises them and speeds them up.
  function wave(x, i) {
    const s = cur.storm, amp = (4 + s * 34) * (1 - i * .12);
    const a = (.011 + i * .0035) * (1 + s * .6) * x + phase * (1 + i * .25) * (i % 2 ? -1 : 1) + i * 1.9;
    const shape = Math.sin(a) * (1 - s) + (1 - 2 * Math.abs(Math.sin(a / 2))) * s + Math.sin(a * 2.3 + i) * .22;
    return cur.y + i * (9 + s * 7) - amp * shape;
  }

  function layer(ctx, i, t) {
    ctx.beginPath();
    ctx.moveTo(0, wave(0, i));
    for (let x = 4; x <= W + 4; x += 4) ctx.lineTo(x, wave(x, i));
    ctx.strokeStyle = t.foam; ctx.lineWidth = 1.5 + cur.storm * 1.5; ctx.stroke();
    ctx.lineTo(W + 4, H); ctx.lineTo(0, H); ctx.closePath();
    // Light falls into the front wave and fades to the flat --deep color.
    const depth = ctx.createLinearGradient(0, cur.y + 20, 0, cur.y + 200);
    depth.addColorStop(0, t.shallow); depth.addColorStop(1, t.waves[3]);
    ctx.fillStyle = i === 3 ? depth : t.waves[i]; ctx.fill();
  }

  function draw() {
    const dark = document.documentElement.dataset.theme === 'dark';
    const t = dark ? THEMES.dark : { ...THEMES.light, ...skyNow(new Date().getHours()) };
    // With very large text the sun would sit behind words, so it steps back.
    const quiet = parseFloat(getComputedStyle(document.documentElement).fontSize) > 22 ? .2 : 1;
    const col = Math.min(W, 480), side = W / 2 - col / 2 + Math.max(col * .2, cur.r + 28), sx = side + (W / 2 - side) * cur.x, sy = cur.y + cur.r * 1.3 - cur.sun * cur.r * 3;

    const sky = b.createLinearGradient(0, 0, 0, Math.max(1, cur.y));
    sky.addColorStop(0, t.sky[0]); sky.addColorStop(.55, t.sky[1]); sky.addColorStop(1, t.sky[2]);
    b.fillStyle = sky; b.fillRect(0, 0, W, H);
    if (dark) {
      b.fillStyle = '#F5F5F0';
      for (const [x, y, r] of stars) { b.globalAlpha = .18 + r * .25; b.beginPath(); b.arc(x * W, y * cur.y * .85, r, 0, 7); b.fill(); }
      b.globalAlpha = 1;
    }
    const halo = b.createRadialGradient(sx, sy, cur.r * .6, sx, sy, cur.r * 4);
    halo.addColorStop(0, `rgba(${t.halo},${.5 * quiet})`); halo.addColorStop(1, `rgba(${t.halo},0)`);
    b.fillStyle = halo; b.fillRect(0, 0, W, H);
    b.globalAlpha = quiet; b.fillStyle = t.sun; b.beginPath(); b.arc(sx, sy, cur.r, 0, 7); b.fill(); b.globalAlpha = 1;
    layer(b, 0, t); layer(b, 1, t);

    f.clearRect(0, 0, W, H);
    layer(f, 2, t); layer(f, 3, t);
    f.strokeStyle = t.sun; f.lineWidth = 3; f.lineCap = 'round';
    for (let n = 0; n < 8; n++) {
      const y = wave(sx, 3) + 12 + n * 12, half = cur.r * (.85 - n * .08) * (.7 + .3 * Math.sin(phase * 2 + n * 1.7));
      f.globalAlpha = .5 * cur.sun * (1 - n / 8) * quiet;
      f.beginPath(); f.moveTo(sx - half, y); f.lineTo(sx + half, y); f.stroke();
    }
    f.globalAlpha = 1;

    const buoy = document.querySelector('.buoy');
    if (buoy) {
      const c = W / 2, drift = buoy.dataset.y ? cur.y - buoy.dataset.y : 0;
      const bob = still.matches ? 0 : (wave(c, 2) - cur.y - 18) * .6, tilt = still.matches ? 0 : (wave(c + 40, 2) - wave(c - 40, 2)) * .25;
      buoy.style.transform = `translateY(${(drift + bob).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;
    }
  }

  function advance(now) {
    if (!move) return;
    const p = Math.min(1, (now - move.t0) / move.ms), e = move.ease(p);
    for (const k in move.to) cur[k] = move.from[k] + (move.to[k] - move.from[k]) * e;
    if (p === 1) move = null;
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (!still.matches) { phase += dt * (.55 + cur.storm * 1.5); advance(now); draw(); }
    requestAnimationFrame(frame);
  }

  function set(to, ms = 1100, ease = 'out') {
    move = null;
    to = { x: 0, ...to }; // x: 0 keeps the sun at the side, 1 puts it in the middle
    if (!ms || still.matches) { Object.assign(cur, to); draw(); return; }
    move = { from: { ...cur }, to, t0: performance.now(), ms, ease: EASE[ease] };
  }
  addEventListener('resize', resize);
  return { set, draw, start() { resize(); requestAnimationFrame(frame); } };
})();
