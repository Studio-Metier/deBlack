// Seasonal looks, switched on and off by the date in Phnom Penh, every year (styles in seasons.css).
// Christmas: colored lights, snow, snowy headlines, Santa hats, a red and green wheel.
// New Year: the year around the cup, "20" and "27", and a curve that dips, turns and climbs past it; the
// year on the menu title, the prize on a cup sleeve, fireworks on the wheel and 404 pages, and aqua
// instead of white.
// Loaded in <head> without defer, so the page is dressed before it is first drawn and nothing jumps.
// A block: classic scripts share one scope with app.js.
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
  const FIREWORKS_IN = '.spin-page, .not-found';
  const SNOWY_HEADINGS = '.hero h1, .menu-intro h1'; // snow on the letters
  const FLAKE_AREA = 6500; // one flake per this many square pixels: smaller = heavier snow
  const MAX_FLAKES = 130;
  const SPARKLE = ['--ny-aqua', '--ny-aqua', '--ny-crema', '--ny-frost']; // fireworks: Aqua twice, so it leads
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
        drawCurve();
        drawMenuCurve();
        sleevePrize();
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

  // New Year: the year, in December the one about to start. In the hero half of it stands on each side
  // of the cup; on the menu title it is in one piece. Khmer pages use Khmer digits.
  // The hero opens on last year: each digit that changes rolls over (seasons.css), 2026 to 2027.
  function showYear() {
    const number = Number(parts.year) + (parts.month === '12' ? 1 : 0);
    const write = n => document.documentElement.lang === 'km' ? String(n).replace(/\d/g, digit => '០១២៣៤៥៦៧៨៩'[digit]) : String(n);
    const year = write(number);
    const last = write(number - 1);
    const digits = [...year].map((digit, i) => digit === last[i] ? digit
      : `<span class="year-roll"><span class="year-last">${last[i]}</span><span class="year-next">${digit}</span></span>`);
    const mark = `<span class="year-mark" aria-hidden="true">${year}</span>`;
    document.querySelector('.menu-intro')?.insertAdjacentHTML('beforeend', mark);
    document.querySelector('.hero-inner')?.insertAdjacentHTML('beforeend',
      `<span class="hero-year" aria-hidden="true">${digits.slice(0, 2).join('')}</span><span class="hero-year is-end" aria-hidden="true">${digits.slice(2).join('')}</span>`);
  }

  // New Year, homepage hero: growth that isn't a straight line. A curve goes down, turns beside the
  // cup, passes behind it and climbs out on the other side. Like a pen stroke it is thin at its ends
  // and heavy in the middle. Placed from the cup, the headline and the digits, so it is redrawn when
  // the hero changes size.
  // On arrival a pen draws it (seasons.css): a mask, the same path as one thick line, uncovers it.
  // While the page scrolls the dip sinks with the cup and the hook at the end opens and climbs away.
  function drawCurve() {
    const hero = document.querySelector('.hero');
    const cup = hero?.querySelector('.hero-cups');
    if (!cup) return;
    const ink = penStroke(hero);
    const moves = matchMedia('(prefers-reduced-motion: no-preference)');
    const cupSinks = CSS.supports('animation-timeline: scroll()'); // without it the cup stands still, so the curve does too
    const words = document.createRange();
    // 0 at the top of the page, 1 once it has scrolled this share of the window's height.
    const scrolled = share => moves.matches && cupSinks ? Math.min(1, Math.max(0, scrollY / (innerHeight * share))) : 0;
    const draw = () => {
      const sink = scrolled(.7); // as far as the cup's own sinking (styles.css)
      const open = scrolled(.35); // sooner: the tip is the first to leave the screen
      const toward = (from, to) => from + (to - from) * open;
      let left = 0, top = 0;
      for (let box = cup; box && box !== hero; box = box.offsetParent) { left += box.offsetLeft; top += box.offsetTop; }
      const size = cup.offsetWidth;
      const side = Math.min(left, size * 1.15); // room beside the cup; no wider on wide screens
      const right = left + size;

      const digits = hero.querySelector('.hero-year');
      const ground = digits.offsetTop + digits.offsetHeight * .9; // just under them, where the curve starts
      // The color changes behind the middle of the cup, so the blend itself is never seen.
      const blend = [left + size * .35, left + size * .65];

      // Three Bezier pieces, each going on in the direction the last one ended: down into the turn,
      // up behind the cup and out between headline and digits, over the top.
      const rise = Math.min(size, side * 1.2); // lower where there is less room beside the cup
      words.selectNodeContents(hero.querySelector('h1'));
      const wordsEnd = words.getBoundingClientRect().right - hero.getBoundingClientRect().left;
      const start = left - side * .2 + size * .06; // clear of the hours on small windows
      const turn = [left + size * .16, top + size * (.92 + .1 * sink)];
      const climb = [Math.min(right + side * .36, Math.max(right + side * .25, wordsEnd + size * .13)), top - rise * .113];
      const slope = [side * .2, rise * -.23];
      const pieces = [
        [[start, ground], [start, ground + (turn[1] - ground) * .7], [left - side * .02, turn[1]], turn],
        [turn, [left + size * .6, turn[1]], [climb[0] - slope[0] * 1.3, climb[1] - slope[1] * 1.3], climb],
        [climb, [climb[0] + slope[0], climb[1] + slope[1]],
          [right + side * toward(.83, .95), top - rise * toward(.62, .85)], [right + side * toward(.88, 1.3), top - rise * toward(.28, 1.15)]]
      ];
      ink(pieces, size * .085, blend);
    };
    new ResizeObserver(draw).observe(hero);
    let frame = 0, drawnAt = 0;
    addEventListener('scroll', () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        const at = scrolled(.7);
        if (at !== drawnAt) draw();
        drawnAt = at;
      });
    }, { passive: true });
  }

  // The same curve in the menu's title strip: it dips after the title, climbs behind the year and
  // out of the strip's top corner. Drawn once on arrival; it doesn't move with the page.
  function drawMenuCurve() {
    const strip = document.querySelector('.menu-intro');
    if (!strip) return;
    const ink = penStroke(strip);
    const words = document.createRange();
    words.selectNodeContents(strip.querySelector('h1'));
    new ResizeObserver(() => {
      const box = strip.getBoundingClientRect();
      const start = words.getBoundingClientRect().right - box.left + box.height * .16;
      const end = box.width;
      const room = end - start;
      const tall = box.height;
      const turn = [start + room * .16, tall * .8];
      const climb = [start + room * .62, tall * .4];
      const slope = [room * .16, tall * -.17];
      ink([
        [[start, tall * .3], [start, tall * .6], [start + room * .06, tall * .8], turn],
        [turn, [start + room * .32, tall * .8], [climb[0] - slope[0], climb[1] - slope[1]], climb],
        [climb, [climb[0] + slope[0], climb[1] + slope[1]], [end - room * .08, tall * .05], [end + tall * .1, tall * -.2]]
      ], tall * .13, [start + room * .3, start + room * .5]);
    }).observe(strip);
  }

  // The spin page's prize: no ticket, but the hero's cup with a paper sleeve that has the logo and the
  // prize on it, and everything staff need beside it (below it on phones). The cup's own
  // prints are covered (blankCup). spin.js still fills in the heading, kept for screen readers;
  // the sleeve copies its words.
  function sleevePrize() {
    const ticket = document.querySelector('.spin-ticket');
    if (!ticket) return;
    ticket.classList.remove('surface-paper');
    const heading = ticket.querySelector('h2');
    const khmer = document.documentElement.lang === 'km';
    const info = document.createElement('div');
    info.className = 'prize-info';
    info.append(...[...ticket.children].filter(part => part !== heading));
    ticket.insertAdjacentHTML('afterbegin', `<div class="prize-cup" aria-hidden="true"><img src="/img/hero-cup.webp" width="986" height="1355" alt="">
      <canvas width="986" height="1355"></canvas><canvas class="prize-sleeve" width="986" height="1355"></canvas></div>`);
    ticket.append(info);
    const [cup, blank, sleeve] = ticket.querySelector('.prize-cup').children;
    cup.decode().then(() => blankCup(cup, blank), () => {});
    const font = getComputedStyle(ticket).getPropertyValue('--font-display');
    const logo = new Image(1533, 202);
    logo.src = '/img/logo/black-white.svg';

    const print = async () => {
      const number = heading.querySelector('strong');
      if (!number) return; // no prize yet
      const percent = number.textContent;
      const [before, after] = heading.textContent.split(percent).map(part => part.trim());
      // [words, size, baseline from the sleeve's top edge]
      const lines = khmer
        ? [[before, 42, 194], [percent, 114, 327], [after, 42, 400]]
        : [[percent, 150, 301], [after.toUpperCase(), 43, 403]];
      // Without the logo or the fonts the prize still shows.
      await Promise.allSettled([logo.decode(), document.fonts.load(`700 50px ${font}`, lines.join(''))]);
      if (number !== heading.querySelector('strong')) return; // a newer prize is on its way
      // The label, flat, as it would come from the printer. Only its ink counts, not the color.
      const label = document.createElement('canvas');
      label.width = Math.ceil(Math.PI * CUP.flat);
      label.height = 500;
      const ink = label.getContext('2d', { willReadFrequently: true });
      if (logo.naturalWidth) ink.drawImage(logo, label.width / 2 - 252, 58, 504, 66);
      ink.textAlign = 'center';
      for (const [text, size, y] of lines) {
        ink.font = `700 ${size}px ${font}`;
        ink.fillText(text, label.width / 2, y);
      }
      wrapSleeve(sleeve, ink.getImageData(0, 0, label.width, label.height));
    };
    print();
    new MutationObserver(print).observe(heading, { childList: true });
  }

  // The cup in hero-cup.webp, measured from the photo, in its pixels. Seen from above, every level of the
  // cup is an ellipse; `y` is its middle. Lower levels are narrower and, as the camera looks down on them
  // more, rounder. The light only changes around the cup, not down it: one value every 10 degrees from
  // the left edge to the right, 1 is the brightest.
  const CUP = {
    middle: y => 494.2 - .0138 * y,
    radius: y => 488.2 - .1436 * y,
    round: y => .336 + .000143 * y, // the ellipse's height for its width
    light: [1, 1, .99, .975, .96, .925, .885, .845, .81, .785, .768, .762, .76, .764, .768, .785, .8, .81, .81],
    flat: 385 // the radius the flat label is made for
  };
  const SLEEVE = { top: 520, bottom: 996 };

  // The cup's own logo and old phone number, in the photo's pixels: left, top, right, bottom.
  const PRINTS = [[155, 690, 824, 872], [305, 1066, 672, 1150]];

  // Covers both prints, so the sleeve's logo is the only one while it slides on. A layer over the photo:
  // each column runs from the white just above the print to the white just below it.
  function blankCup(cup, canvas) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(cup, 0, 0, canvas.width, canvas.height);
    const patches = PRINTS.map(([left, top, right, bottom]) => {
      const patch = ctx.getImageData(left, top, right - left, bottom - top);
      const { width, height, data } = patch;
      const EDGE = 6; // rows and columns to each side averaged, against the photo's grain
      const white = (x, from, channel) => {
        let sum = 0, count = 0;
        for (let i = Math.max(0, x - EDGE); i <= Math.min(width - 1, x + EDGE); i++) {
          for (let y = from; y < from + EDGE; y++, count++) sum += data[(y * width + i) * 4 + channel];
        }
        return sum / count;
      };
      const ends = Array.from({ length: width }, (_, x) => [0, 1, 2].map(channel => [white(x, 0, channel), white(x, height - EDGE, channel)]));
      ends.forEach((channels, x) => channels.forEach(([above, below], channel) => {
        for (let y = 0; y < height; y++) data[(y * width + x) * 4 + channel] = above + (below - above) * y / (height - 1);
      }));
      return patch;
    });
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    patches.forEach((patch, i) => ctx.putImageData(patch, PRINTS[i][0], PRINTS[i][1]));
  }

  // Wraps the label around the cup. For every pixel: which level of the cup is it on, how far around, and
  // what does the flat label have there? So the logo and the words lean and narrow toward the sides, as
  // print on a real cup does, in any script.
  function wrapSleeve(canvas, label) {
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const image = ctx.createImageData(width, height);
    const color = name => getComputedStyle(canvas).getPropertyValue(name).trim().match(/[\da-f]{2}/gi).map(hex => parseInt(hex, 16));
    const paper = color('--ny-aqua'), black = color('--carbon');
    // The label's ink at a point between its pixels: a mix of the four around it.
    const row = label.width * 4;
    const inkAt = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y);
      if (i < 0 || j < 0 || i > label.width - 2 || j > label.height - 2) return 0;
      const at = j * row + i * 4 + 3, a = label.data[at], b = label.data[at + 4], c = label.data[at + row], d = label.data[at + row + 4];
      if (!(a | b | c | d)) return 0;
      const above = a + (b - a) * (x - i), below = c + (d - c) * (x - i);
      return (above + (below - above) * (y - j)) / 255;
    };
    // How far around and how light, looked up by the place between the sleeve's left and right edge.
    // Softer than on the white cup (the power): the full shadow turned the aqua gray.
    const FINE = 2000;
    const turned = new Float32Array(FINE + 1), lit = new Float32Array(FINE + 1);
    for (let i = 0; i <= FINE; i++) {
      turned[i] = Math.asin(i / FINE * 2 - 1);
      const step = Math.max(0, turned[i] / Math.PI + .5) * (CUP.light.length - 1); // rounding can dip below 0
      const from = Math.min(CUP.light.length - 2, Math.floor(step));
      lit[i] = (CUP.light[from] + (CUP.light[from + 1] - CUP.light[from]) * (step - from)) ** .65;
    }
    const { top, bottom } = SLEEVE;
    const front = y => y + CUP.round(y) * CUP.radius(y); // where a level crosses the middle of the cup
    const start = front(top);
    // How far below its middle a level's ellipse is, at this x.
    const drop = (y, x, radius) => CUP.round(y) * Math.sqrt(Math.max(0, radius * radius - (x - CUP.middle(y)) * (x - CUP.middle(y))));

    // Only the color, a little past the sleeve's edges: cutSleeve() gives it its shape.
    for (let x = 0; x < width; x++) {
      let level = top;
      for (let y = Math.floor(top + drop(top, x, CUP.radius(top))) - 2; y < bottom + drop(bottom, x, CUP.radius(bottom)) + 16; y++) {
        for (let i = 0; i < 2; i++) level = y - drop(level, x, CUP.radius(level));
        const place = Math.min(1, Math.max(0, (x - CUP.middle(level)) / CUP.radius(level) / 2 + .5)) * FINE;
        const near = Math.min(FINE - 1, Math.floor(place));
        const around = turned[near] + (turned[near + 1] - turned[near]) * (place - near);
        const ink = inkAt(label.width / 2 + around * CUP.flat, front(level) - start);
        const pixel = (y * width + x) * 4;
        for (let i = 0; i < 3; i++) image.data[pixel + i] = (paper[i] + (black[i] - paper[i]) * ink) * lit[near];
        image.data[pixel + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    cutSleeve(ctx);
  }

  // Gives the sleeve its shape: the front of its top edge, the front of its bottom edge and straight sides
  // between them. The path, not the pixels, so the browser smooths it; not the photo's own outline, which
  // has small dents.
  function cutSleeve(ctx) {
    const lean = .065; // radians: the cup narrows, so its sides touch each ellipse a little below its ends
    const shape = new Path2D();
    for (const [y, from, to] of [[SLEEVE.top, Math.PI - lean, lean], [SLEEVE.bottom, lean, Math.PI - lean]]) {
      const radius = CUP.radius(y); // and a pixel more, over the soft edge of the photo
      shape.ellipse(CUP.middle(y), y, radius + 1, CUP.round(y) * radius, 0, from, to, from > to);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fill(shape);
    ctx.restore();
  }

  // Adds an empty curve to a section and returns the function that draws it: along Bezier pieces, thin
  // at both ends and `heavy` in the middle, Aqua turning to Crema between two x positions. The pen
  // uncovers it on arrival; once it is drawn the mask goes, so there is none to repaint on scroll.
  function penStroke(section) {
    section.insertAdjacentHTML('beforeend', '<svg class="curve" aria-hidden="true"><linearGradient id="curve-color" gradientUnits="userSpaceOnUse"><stop class="curve-in"/><stop class="curve-out" offset="1"/></linearGradient><mask id="curve-mask"><path class="curve-pen" pathLength="1"/></mask><path class="curve-stroke" mask="url(#curve-mask)"/></svg>');
    const [color, mask, stroke] = section.querySelector('.curve').children;
    const pen = mask.firstChild;
    pen.addEventListener('animationend', () => stroke.removeAttribute('mask'));
    return (pieces, heavy, [from, to]) => {
      const edges = [[], []];
      pieces.forEach((p, piece) => {
        for (let i = piece ? 1 : 0; i <= 24; i++) {
          const t = i / 24, u = 1 - t;
          const [x, y] = [0, 1].map(k => u ** 3 * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t ** 3 * p[3][k]);
          const [dx, dy] = [0, 1].map(k => u * u * (p[1][k] - p[0][k]) + 2 * u * t * (p[2][k] - p[1][k]) + t * t * (p[3][k] - p[2][k]));
          const half = heavy * (.14 + Math.sin(Math.PI * (piece + t) / pieces.length) ** 1.6) / 2;
          const length = Math.hypot(dx, dy);
          edges[0].push([x - dy / length * half, y + dx / length * half]);
          edges[1].unshift([x + dy / length * half, y - dx / length * half]);
        }
      });
      stroke.setAttribute('d', `M${edges.flat().map(point => point.map(n => n.toFixed(1)).join(' ')).join('L')}Z`);
      pen.setAttribute('d', `M${pieces[0][0].join(' ')}${pieces.map(p => `C${p.slice(1).flat().join(' ')}`).join('')}`);
      pen.style.strokeWidth = heavy * 1.8; // wider than the stroke at its heaviest
      color.setAttribute('x1', from);
      color.setAttribute('x2', to);
    };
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
