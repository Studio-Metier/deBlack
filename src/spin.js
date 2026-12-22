import '/vendor/number-flow/group.mjs';

// Slices in clockwise order, starting just right of the pointer.
const SLICES = [10, 40, 15, 10, 60, 10, 30, 15, 80, 10, 50, 15, 10, 30, 70, 10];

// Chance of each discount, in percent (totals 100). Averages about 17% off.
const ODDS = { 10: 50, 15: 30, 30: 12, 40: 4, 50: 2, 60: 1, 70: 0.7, 80: 0.3 };

// The ticket's words, in the page's language (Khmer on /km/spin/).
const KHMER = document.documentElement.lang === 'km';
const TEXT = KHMER ? {
  prize: percent => `បញ្ចុះ <strong>${percent}%</strong> លើភេសជ្ជៈមួយកែវ`,
  valid: (date, time) => `ប្រើបានថ្ងៃនេះ ${date} រហូតដល់ម៉ោង ${time}`,
  closed: 'យើងបិទហើយសម្រាប់ថ្ងៃនេះ។ ត្រឡប់មកបង្វិលវិញនៅថ្ងៃស្អែក។',
  period: hours => hours < 12 ? 'ព្រឹក' : hours < 17 ? 'រសៀល' : 'ល្ងាច'
} : {
  prize: percent => `<strong>${percent}%</strong> off one drink`,
  valid: (date, time) => `Valid today, ${date}, until ${time}`,
  closed: 'We’re closed for today. Come back tomorrow to spin.',
  period: hours => hours < 12 ? 'AM' : 'PM'
};

const STORAGE_KEY = 'deblack.spin';
const CLOSING_TIME = '18:30';
const SPIN_MS = 4500;
const HOLD_MS = 800; // New Year: the prize stays lit on the wheel this long before the cup comes
const SLICE_ANGLE = 360 / SLICES.length;

const wheel = document.querySelector('.wheel-face');
const message = document.querySelector('.spin-message');
const ticket = document.querySelector('.spin-ticket');
const pointer = document.querySelector('.wheel-pointer');
const wheelBox = document.querySelector('.wheel');
const SETTLE = getComputedStyle(document.documentElement).getPropertyValue('--ease-settle').trim();

// The café's own date and time, whatever the phone's time zone is set to.
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Phnom_Penh',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23'
});

function now() {
  const parts = Object.fromEntries(clock.formatToParts(new Date()).map(part => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}:${parts.second}` };
}

let saved = null;
let spinning = false;

function loadSpin() {
  try {
    const spin = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (spin && SLICES[spin.slice] !== undefined) return spin;
  } catch {
    // Storage is unavailable or unreadable; fall back to this page view.
  }
  return saved;
}

function saveSpin(spin) {
  saved = spin;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(spin));
  } catch {
    // The result still shows for this page view.
  }
}

function point(angle, radius) {
  const radians = angle * Math.PI / 180;
  return `${(Math.sin(radians) * radius).toFixed(3)} ${(-Math.cos(radians) * radius).toFixed(3)}`;
}

function drawWheel() {
  const slices = SLICES.map((value, index) => {
    const start = index * SLICE_ANGLE;
    return `<g class="wheel-slice" data-value="${value}">
      <path d="M0 0 L${point(start, 96)} A96 96 0 0 1 ${point(start + SLICE_ANGLE, 96)} Z"/>
      <text y="-74" dominant-baseline="central">${value}%</text>
    </g>`;
  });
  wheel.innerHTML = `${slices.join('')}<circle class="wheel-rim" r="96"/><circle class="wheel-hub" r="16"/>`;
  orientLabels(0);
}

// Labels that would end up on the bottom half of the wheel are turned the right way up.
// Set for where the wheel stops, so nothing flips once it has stopped.
function orientLabels(rotation) {
  wheel.querySelectorAll('.wheel-slice text').forEach((label, index) => {
    const middle = (index + 0.5) * SLICE_ANGLE;
    const onScreen = ((middle + rotation) % 360 + 360) % 360;
    const flip = onScreen > 90 && onScreen < 270 ? ' rotate(180 0 -74)' : '';
    label.setAttribute('transform', `rotate(${middle})${flip}`);
  });
}

function pickSlice() {
  let roll = Math.random() * 100;
  const value = Number(Object.keys(ODDS).find(key => (roll -= ODDS[key]) < 0) ?? 10);
  const matches = SLICES.map((slice, index) => slice === value ? index : -1).filter(index => index >= 0);
  return matches[Math.floor(Math.random() * matches.length)];
}

function turnTo(slice, turns) {
  const rotation = turns * 360 - (slice + 0.5) * SLICE_ANGLE;
  wheel.style.transform = `rotate(${rotation}deg)`;
  orientLabels(rotation);
}

// "22:00" → "10:00 PM" (Khmer: "10:00 ល្ងាច"); "2026-12-09" → "Wed 9 Dec" (Khmer: "ពុធ 9 ធ្នូ").
function formatTime(time) {
  const [hours, ...rest] = time.split(':');
  return `${(Number(hours) + 11) % 12 + 1}:${rest.join(':')} ${TEXT.period(Number(hours))}`;
}
// Khmer names written out: Chrome's Intl has no Khmer and would fall back to English.
const KHMER_DAYS = ['អាទិត្យ', 'ច័ន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'];
const KHMER_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
function formatDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  const utc = Date.UTC(year, month - 1, day);
  if (KHMER) return `${KHMER_DAYS[new Date(utc).getUTCDay()]} ${day} ${KHMER_MONTHS[month - 1]}`;
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(utc).replace(',', '');
}

// The pointer flicks back each time a slice passes under it.
function tickPointer() {
  let last = null;
  (function frame() {
    if (!spinning) return;
    const [a, b] = getComputedStyle(wheel).transform.match(/-?[\d.e-]+/g)?.map(Number) ?? [1, 0];
    const angle = (360 - Math.atan2(b, a) * 180 / Math.PI) % 360;
    const slice = Math.floor(angle / SLICE_ANGLE);
    if (last !== null && slice !== last) {
      pointer.animate([{ rotate: '-16deg' }, { rotate: '0deg' }], { duration: 120, easing: SETTLE });
    }
    last = slice;
    requestAnimationFrame(frame);
  })();
}

// The clock uses NumberFlow (src/vendor/number-flow): digits roll to their next value.
// Minutes and seconds keep two digits and roll forward from 59 to 00.
const clockParts = Object.fromEntries([...ticket.querySelectorAll('.spin-clock [data-part]')].map(part => [part.dataset.part, part]));
for (const name of ['hours', 'minutes', 'seconds']) {
  const flow = clockParts[name];
  flow.trend = 1;
  flow.transformTiming = { duration: 500, easing: SETTLE };
  flow.opacityTiming = { duration: 250, easing: 'ease-out' };
  if (name !== 'hours') {
    flow.format = { minimumIntegerDigits: 2 };
    flow.digits = { 1: { max: 5 } };
  }
}
function setClock(time) {
  const [hours, minutes, seconds] = time.split(':').map(Number);
  clockParts.hours.update((hours + 11) % 12 + 1);
  clockParts.minutes.update(minutes);
  clockParts.seconds.update(seconds);
  clockParts.period.textContent = TEXT.period(hours);
}

// The prize's slice turns white and the others fade; no slice, no light.
function lightSlice(winner) {
  wheel.querySelectorAll('.wheel-slice').forEach((slice, index) => slice.classList.toggle('is-winner', index === winner));
}

function render() {
  if (spinning) return;
  const { date, time } = now();
  const spin = loadSpin();
  const today = spin?.date === date ? spin : null;
  const closed = time >= CLOSING_TIME;

  lightSlice(closed ? undefined : today?.slice);
  // The wheel is the spin button; it says so ("SPIN" on the hub, a nudge now and then) while a spin is free.
  const ready = !closed && !today;
  wheelBox.disabled = !ready;
  wheelBox.classList.toggle('is-ready', ready);
  ticket.hidden = closed || !today;

  // The ticket already says it's today's spin, so a message is only needed when closed.
  const text = closed ? TEXT.closed : '';
  if (message.textContent !== text) message.textContent = text;

  if (!ticket.hidden) {
    turnTo(today.slice, 0);
    const prize = TEXT.prize(SLICES[today.slice]);
    const heading = ticket.querySelector('h2');
    if (heading.innerHTML !== prize) heading.innerHTML = prize;
    ticket.querySelector('.spin-validity').textContent = TEXT.valid(formatDate(today.date), formatTime(CLOSING_TIME));
    setClock(time);
  }
}

wheelBox.addEventListener('click', () => {
  const { date, time } = now();
  if (time >= CLOSING_TIME || loadSpin()?.date === date) return render();

  // Saved before the animation so reloading mid-spin cannot re-roll.
  const slice = pickSlice();
  saveSpin({ date, slice });
  spinning = true;
  wheelBox.disabled = true;
  wheelBox.classList.remove('is-ready');

  const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (animate) wheel.style.transition = `transform ${SPIN_MS}ms var(--ease-spin)`;
  turnTo(slice, 6);
  if (animate) tickPointer();

  // New Year's cup takes its time, about 2s in all: the lit slice, the cup, its
  // printed sleeve, then the rest (.is-fresh in seasons.css). Only right after a spin: opening the page again shows the prize quickly.
  const slow = animate && document.documentElement.classList.contains('is-new-year');
  ticket.classList.toggle('is-fresh', slow);

  const showPrize = () => {
    spinning = false;
    wheel.style.transition = '';
    const before = wheelBox.getBoundingClientRect();
    render();
    if (ticket.hidden) return;
    if (animate) {
      // First the wheel slides down and shrinks into its new place below the ticket,
      // then the ticket lands above it like a stamp. About 0.4s, no bounce.
      const after = wheelBox.getBoundingClientRect();
      const scale = before.width / after.width;
      wheelBox.animate([
        { transformOrigin: 'top left', transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${scale})` },
        { transformOrigin: 'top left', transform: 'none' }
      ], { duration: slow ? 400 : 300, easing: 'cubic-bezier(.4, 0, .2, 1)' });
      ticket.animate([{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'none' }], { duration: 200, delay: 200, easing: SETTLE, fill: 'backwards' });
    }
    ticket.focus({ preventScroll: true });
    ticket.scrollIntoView({ block: 'nearest', behavior: animate ? 'smooth' : 'instant' });
  };
  setTimeout(() => {
    lightSlice(slice);
    if (slow) setTimeout(showPrize, HOLD_MS);
    else showPrize();
  }, animate ? SPIN_MS : 0);
});

drawWheel();
render();

// Tick just after each real second starts, so the clock never skips or doubles a second.
(function tick() {
  setTimeout(() => { render(); tick(); }, 1000 - Date.now() % 1000 + 10);
})();
