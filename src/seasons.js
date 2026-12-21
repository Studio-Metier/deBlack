// Seasonal looks, switched on and off by the date in Phnom Penh, every year (styles in seasons.css).
// Christmas: colored lights, snow, snowy headlines, Santa hats, a red and green wheel.
// New Year: the cup is the zero of the new year (a ring behind it, the other digits beside it), the
// year on the menu title and on the prize ticket, fireworks, and aqua instead of white. Loaded in <head> without defer, so the page is
// dressed before it is first drawn and nothing jumps. A block: classic scripts share one scope with
// app.js.
//
// To see a look on any day, open a page with ?season=christmas, ?season=new-year or ?season=none.
// It lasts until the tab is closed, or ?season=auto.
{
  // First and last day, both included. A season may run over the end of the year.
  const SEASONS = {
    christmas: { from: '12-01', to: '12-26', lights: ['red', 'gold', 'green', 'white'] },
    'new-year': { from: '12-27', to: '01-03' }
  };
  const SNOW_IN = '.hero, .menu-page main, .spin-page, .not-found';
  const FIREWORKS_IN = '.hero, .spin-page, .not-found';
  const SNOWY_HEADINGS = '.hero h1, .menu-intro h1'; // snow on the letters
  const FLAKE_AREA = 6500; // one flake per this many square pixels: smaller = heavier snow
  const MAX_FLAKES = 130;
  const SPARKLE = ['--ny-aqua', '--ny-aqua', '--ny-champagne', '--ny-frost']; // fireworks: Aqua twice, so it leads
  const ROCKET_EVERY = 1700; // milliseconds between fireworks

  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  const today = `${parts.month}-${parts.day}`;
  const season = chosenSeason() ?? Object.keys(SEASONS).find(name => {
    const { from, to } = SEASONS[name];
    return from <= to ? today >= from && today <= to : today >= from || today <= to;
  });

  if (season in SEASONS) {
    document.documentElement.classList.add('is-festive', `is-${season}`);
    document.addEventListener('DOMContentLoaded', () => {
      if (season === 'christmas') {
        hangLights(SEASONS.christmas.lights);
        layDrifts();
        document.fonts.ready.then(() => document.querySelectorAll(SNOWY_HEADINGS).forEach(heading =>
          new ResizeObserver(() => dressLetters(heading)).observe(heading)));
        document.querySelectorAll(SNOW_IN).forEach(letItSnow);
      } else {
        showYear();
        document.querySelectorAll(FIREWORKS_IN).forEach(fireworks);
      }
    });
  }

  // The ?season= preview, kept for the tab so it survives clicking around.
  function chosenSeason() {
    try {
      const asked = new URLSearchParams(location.search).get('season');
      if (asked === 'auto') sessionStorage.removeItem('deblack.season');
      else if (asked) sessionStorage.setItem('deblack.season', asked);
      return sessionStorage.getItem('deblack.season');
    } catch {
      return null; // storage is blocked: go by the date
    }
  }

  // New Year: the year, in December the one about to start. Its second digit, the zero, is a ring: in
  // the hero it stands behind the cup, with the other digits on both sides. On the menu title and the
  // prize ticket the year is one mark. Khmer pages use Khmer digits.
  function showYear() {
    let year = String(Number(parts.year) + (parts.month === '12' ? 1 : 0));
    if (document.documentElement.lang === 'km') year = year.replace(/\d/g, digit => '០១២៣៤៥៦៧៨៩'[digit]);
    const mark = `<span class="year-mark" aria-hidden="true">${year[0]}<i></i>${year.slice(2)}</span>`;
    document.querySelector('.menu-intro')?.insertAdjacentHTML('beforeend', mark);
    document.querySelector('.spin-greeting[data-season="new-year"]')?.insertAdjacentHTML('afterbegin', mark);
    document.querySelector('.hero-cups')?.insertAdjacentHTML('afterbegin', '<span class="hero-ring" aria-hidden="true"></span>');
    document.querySelector('.hero-inner')?.insertAdjacentHTML('beforeend',
      `<span class="hero-year" aria-hidden="true">${year[0]}</span><span class="hero-year is-end" aria-hidden="true">${year.slice(2)}</span>`);
  }

  // Christmas, homepage hero: drifts at the cup's foot (the pine branches are CSS).
  function layDrifts() {
    const hero = document.querySelector('.hero');
    if (!hero) return;
    const drift = (name, path) => `<svg class="hero-drift ${name}" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${name}" x2="0" y2="1"><stop offset=".15" stop-color="var(--drift)"/><stop offset="1" stop-color="var(--color-bg)"/></linearGradient></defs>
      <path fill="url(#${name})" d="${path}"/></svg>`;
    hero.querySelector('.hero-inner').insertAdjacentHTML('beforeend',
      drift('drift-back', 'M0 34C130 6 250 4 400 22S600 20 720 16S930 4 1060 16S1300 34 1440 10V90H0Z')
      + drift('drift-front', 'M0 22C110 22 220 46 350 48S520 30 590 42S680 56 740 54S850 36 920 40S1080 58 1190 46S1350 18 1440 30V90H0Z'));
  }

  // Snow on top of a heading, and on the homepage a hat on its first letter: draws the same letters
  // unseen, finds their top edge column by column, and lays a soft cap on each stretch that is flat
  // enough to hold snow. Works for any words, language or size. Canvas and hat are inside the
  // heading, so they move with it.
  function dressLetters(heading) {
    heading.querySelector('.letter-snow')?.remove();
    const style = getComputedStyle(heading);
    const size = parseFloat(style.fontSize);
    const ratio = Math.min(devicePixelRatio, 2);
    const pad = Math.ceil(size * 0.3); // room above the letters
    const box = heading.getBoundingClientRect();
    const width = Math.ceil(box.width * ratio);
    const height = Math.ceil((box.height + 2 * pad) * ratio);
    const newCanvas = () => Object.assign(document.createElement('canvas'), { width, height });

    // One entry per line of text: where each letter starts, and the baseline.
    const texts = [];
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) if (walker.currentNode.data.trim()) texts.push(walker.currentNode);
    const lines = new Map();
    const range = document.createRange();
    for (const text of texts) {
      const probe = document.createElement('span'); // an empty inline-block sits on the baseline
      probe.style.cssText = 'display:inline-block;width:0;height:0';
      text.before(probe);
      const baseline = probe.getBoundingClientRect().bottom - box.top + pad;
      probe.remove();
      range.selectNodeContents(text);
      const top = range.getBoundingClientRect().top;
      // Khmer letters join up, so that line is drawn whole; Latin letters go one by one, which keeps
      // the tracking right in browsers whose canvas has none.
      const pieces = document.documentElement.lang === 'km' ? [[text.data, 0]] : [...text.data].map((letter, i) => [letter, i]);
      for (const [piece, start] of pieces) {
        range.setStart(text, start);
        range.setEnd(text, start + piece.length);
        const rect = range.getBoundingClientRect();
        if (!piece.trim()) continue;
        const lineTop = Math.round(rect.top - top);
        const key = `${texts.indexOf(text)}:${lineTop}`;
        if (!lines.has(key)) lines.set(key, []);
        lines.get(key).push({ piece: style.textTransform === 'uppercase' ? piece.toUpperCase() : piece, x: rect.left - box.left, y: baseline + lineTop });
      }
    }

    // Where the hat goes: the first letter.
    range.setStart(texts[0], 0);
    range.setEnd(texts[0], 1);
    const first = range.getBoundingClientRect();
    const firstX = first.left - box.left;
    let hatY = null;

    const snow = newCanvas();
    const ink = snow.getContext('2d');
    for (const letters of lines.values()) {
      const pen = newCanvas().getContext('2d', { willReadFrequently: true });
      pen.scale(ratio, ratio);
      pen.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
      for (const { piece, x, y } of letters) pen.fillText(piece, x, y);
      const pixels = pen.getImageData(0, 0, width, height).data;
      const tops = Array.from({ length: width }, (_, x) => {
        for (let y = 0; y < height; y++) if (pixels[(y * width + x) * 4 + 3] > 127) return y;
        return -1;
      });
      hatY ??= Math.min(...tops.slice(Math.floor(firstX * ratio), Math.ceil((firstX + first.width) * ratio)).filter(top => top >= 0)) / ratio - pad;
      let start = 0;
      for (let x = 1; x <= width; x++) {
        // Compared a few pixels apart, so the steps of a curve don't read as cliffs.
        const ends = x === width || tops[x] < 0 || tops[start] < 0 || Math.abs(tops[x] - tops[x - 1]) > 2 * ratio
          || (x - start > 3 && Math.abs(tops[x] - tops[x - 3]) > 3);
        if (!ends) continue;
        if (tops[start] >= 0 && x - start > size * ratio * 0.07) cap(start, x - 1);
        start = x;
      }
      function cap(from, to) {
        const thick = Math.min(size * 0.085 * ratio, (to - from) * 0.4);
        const lump = x => 0.82 + 0.18 * Math.sin(x / (size * ratio) * 17 + from);
        const round = x => Math.sqrt(Math.max(0, 1 - Math.abs((x - from) / (to - from) * 2 - 1) ** 5));
        ink.beginPath();
        ink.moveTo(from, tops[from]);
        for (let x = from; x <= to; x++) ink.lineTo(x, tops[x] - thick * round(x) * lump(x));
        for (let x = to; x >= from; x--) ink.lineTo(x, tops[x] + thick * 0.45 * round(x) * (0.6 + 0.4 * Math.sin(x / (size * ratio) * 26 + from)));
        ink.closePath();
        ink.fill();
      }
    }
    snow.className = 'letter-snow';
    snow.setAttribute('aria-hidden', 'true');
    snow.style.cssText = `top:${-pad}px;height:${height / ratio}px`;
    ink.globalCompositeOperation = 'source-in';
    ink.fillStyle = '#fff';
    ink.fillRect(0, 0, width, height);
    heading.append(snow);

    if (!heading.closest('.hero')) return;
    const hat = heading.querySelector('.letter-hat') ?? document.createElement('span');
    hat.className = 'letter-hat';
    hat.setAttribute('aria-hidden', 'true');
    hat.style.left = `${firstX + first.width * 0.3}px`;
    hat.style.top = `${hatY}px`;
    heading.append(hat);
  }

  // Swags of cord with five bulbs each, enough for a 2,880px window; the header clips the rest.
  function hangLights(colors) {
    const header = document.querySelector('.site-header');
    if (!header) return;
    const SWAG = 240;
    const bulbs = Object.fromEntries(colors.map(color => [color, '']));
    let cord = 'M0 1';
    for (let swag = 0; swag < 12; swag++) {
      cord += ` q${SWAG / 2} 34 ${SWAG} 0`;
      for (let i = 0; i < 5; i++) {
        const t = (i + 0.5) / 5;
        const x = (swag + t) * SWAG;
        const y = 1 + 2 * t * (1 - t) * 34;
        bulbs[colors[(swag * 5 + i) % colors.length]] += `<g transform="translate(${x} ${y.toFixed(1)}) rotate(${((t - 0.5) * 24).toFixed(1)})">
          <circle class="light-glow" cy="10" r="15"/><path class="light-bulb" d="M-2.6 4C-6 9-4.5 15 0 18C4.5 15 6 9 2.6 4Z"/><path class="light-cap" d="M-2.6-.5h5.2v5h-5.2z"/></g>`;
      }
    }
    header.insertAdjacentHTML('beforeend', `<div class="lights" aria-hidden="true"><svg width="${SWAG * 12}" height="48">
      <defs>${colors.map(color => `<radialGradient id="glow-${color}" class="light-${color}"><stop stop-color="currentColor" stop-opacity=".55"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>`).join('')}</defs>
      <path class="lights-cord" d="${cord}"/>
      ${colors.map(color => `<g class="light-${color}">${bulbs[color]}</g>`).join('')}</svg></div>`);
  }

  // Any one of New Year's colors.
  function sparkle() {
    const token = SPARKLE[Math.floor(Math.random() * SPARKLE.length)];
    return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  }

  // Christmas: slow snowflakes behind the section's words and pictures.
  function letItSnow(section) {
    // x and y are 0..1 of the section, so a resize keeps the flakes spread out.
    const flakes = Array.from({ length: MAX_FLAKES }, () => {
      const near = Math.random() ** 2; // most flakes are far away: small, faint and slow
      return { x: Math.random(), y: Math.random(), radius: 0.9 + near * 2.3, speed: 16 + near * 32, alpha: 0.3 + near * 0.5, sway: Math.random() * Math.PI * 2 };
    });
    backdrop(section, ({ context, width, height, time, seconds }) => {
      for (const flake of flakes) {
        flake.y += flake.speed * seconds / height;
        if (flake.y > 1) { flake.y = 0; flake.x = Math.random(); }
      }
      const count = Math.min(MAX_FLAKES, Math.round(width * height / FLAKE_AREA));
      for (const flake of flakes.slice(0, count)) {
        const x = flake.x * width + Math.sin(time / 1800 + flake.sway) * 10;
        const y = flake.y * (height + 10) - 5;
        context.globalAlpha = flake.alpha;
        context.beginPath();
        context.arc(x, y, flake.radius, 0, Math.PI * 2);
        context.fill();
      }
    });
  }

  // New Year: one firework at a time in the sky behind everything
  // else. Soft and unhurried: a thin trail up, a burst of sparks that slows, falls and fades.
  function fireworks(section) {
    const RISE = 0.8; // seconds
    const GLOW = 2.4;
    let rockets = [];
    let next = 0;
    const launch = (time, width, height) => {
      const reach = Math.min(170, Math.max(70, width * 0.11)) * (0.7 + Math.random() * 0.5);
      const sky = Math.min(height, innerHeight);
      return {
        time, x: width * (0.06 + Math.random() * 0.88), y: sky * (0.16 + Math.random() * 0.38), color: sparkle(),
        sparks: Array.from({ length: 54 }, (_, i) => {
          const angle = i / 54 * Math.PI * 2 + Math.random() * 0.1;
          const speed = reach * (i % 3 ? 0.85 + Math.random() * 0.15 : 0.45 + Math.random() * 0.15);
          return { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed, fade: 0.75 + Math.random() * 0.25 };
        })
      };
    };
    backdrop(section, ({ context, width, height, time, still }) => {
      if (still) {
        // Three bursts, frozen half open.
        rockets = [0.1, 0.8, 0.94].map((x, i) => Object.assign(launch(time - 1500, width, height), { x: width * x, y: Math.min(height, innerHeight) * [0.3, 0.22, 0.48][i] }));
      } else if (time >= next) {
        rockets.push(launch(time, width, height));
        next = time + ROCKET_EVERY * (0.7 + Math.random() * 0.6);
      }
      rockets = rockets.filter(rocket => time - rocket.time < (RISE + GLOW) * 1000);
      context.lineCap = 'round';
      for (const rocket of rockets) {
        const age = (time - rocket.time) / 1000;
        context.strokeStyle = rocket.color;
        if (age < RISE) {
          const climb = t => rocket.y + Math.min(height, innerHeight) * 0.16 * (1 - Math.min(1, t / RISE)) ** 2;
          context.globalAlpha = 0.5 * (1 - age / RISE) + 0.15;
          context.lineWidth = 1.5;
          context.beginPath();
          context.moveTo(rocket.x, climb(Math.max(0, age - 0.09)));
          context.lineTo(rocket.x, climb(age));
          context.stroke();
          continue;
        }
        const t = age - RISE;
        const spread = at => 1 - Math.exp(-2.6 * Math.max(0, at)); // fast at first, then drag
        const drop = at => 16 * Math.max(0, at) ** 2;
        context.lineWidth = 1.8;
        for (const spark of rocket.sparks) {
          context.globalAlpha = 0.85 * Math.max(0, 1 - t / (GLOW * spark.fade)) ** 1.3;
          context.beginPath();
          context.moveTo(rocket.x + spark.x * spread(t - 0.13), rocket.y + spark.y * spread(t - 0.13) + drop(t - 0.13));
          context.lineTo(rocket.x + spark.x * spread(t), rocket.y + spark.y * spread(t) + drop(t));
          context.stroke();
        }
      }
    });
  }

  // A canvas behind everything in a section; paint() draws each frame. Pauses off screen and in a
  // hidden tab. With reduced motion it is drawn once and hangs still.
  function backdrop(section, paint) {
    const canvas = document.createElement('canvas');
    canvas.className = 'backdrop';
    canvas.setAttribute('aria-hidden', 'true');
    section.append(canvas);
    const context = canvas.getContext('2d');
    const color = getComputedStyle(canvas).color;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0, height = 0, frame = 0, last = 0, onScreen = false;

    function draw(time, seconds) {
      context.clearRect(0, 0, width, height);
      context.fillStyle = color;
      paint({ context, width, height, time, seconds, still: reduced.matches });
    }
    function step(time) {
      const seconds = Math.min((time - last) / 1000, 0.05); // no leap after a pause
      last = time;
      draw(time, seconds);
      frame = requestAnimationFrame(step);
    }
    function update() {
      const run = onScreen && height > 0 && !document.hidden && !reduced.matches;
      if (run && !frame) frame = requestAnimationFrame(step);
      if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
      if (reduced.matches && height > 0) draw(last, 0);
    }

    new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (height > 0) draw(last, 0);
      update();
    }).observe(canvas);
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); }).observe(canvas);
    document.addEventListener('visibilitychange', update);
    reduced.addEventListener('change', update);
  }
}
