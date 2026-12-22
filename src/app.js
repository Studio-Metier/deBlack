// iPhone Safari only shows :active (the pressed look) once a page listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true });

// Safari only (not Chrome, Firefox or Edge, which also say "Safari"): it can't draw the
// floating button's shadow cleanly, so styles.css drops it there.
if (/safari/i.test(navigator.userAgent) && !/chrome|chromium|crios|fxios|edgios|android/i.test(navigator.userAgent)) {
  document.documentElement.classList.add('is-safari');
}

const menu = document.querySelector('.menu-content');

if (menu) {
  const filters = [...document.querySelectorAll('[data-category]')];
  const search = document.querySelector('.menu-search');
  const input = search.querySelector('input');
  const empty = document.querySelector('#menu-empty');
  const status = document.querySelector('#menu-status');
  const intro = document.querySelector('.menu-intro');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const tokens = getComputedStyle(document.documentElement);
  const ms = name => parseFloat(tokens.getPropertyValue(name)) * 1000;
  let shown = '';
  const sections = [...menu.querySelectorAll('.menu-section')].map(section => ({
    section,
    drinks: [...section.querySelectorAll('.menu-drink')]
  }));

  // Khmer text often holds zero-width spaces (U+200B) between words; they never count.
  function normalize(text) {
    return text.toLowerCase().replace(/\u200b/g, '').replace(/\biced\b/g, 'ice').replace(/\s+/g, ' ').trim();
  }

  function currentCategory() {
    const target = document.getElementById(location.hash.slice(1));
    return target?.closest('.menu-section')?.id ?? '';
  }

  // Which drinks the current filter and search allow, worked out without changing the page.
  function currentState() {
    const category = currentCategory();
    const query = normalize(input.value);
    const terms = query ? query.split(' ') : [];
    const show = new Set();
    for (const { section, drinks } of sections) {
      if (category && section.id !== category) continue;
      for (const drink of drinks) {
        if (terms.every(term => normalize(drink.textContent).includes(term))) show.add(drink);
      }
    }
    return { category, query, show, key: `${category}|${[...show].map(drink => drink.id).join()}` };
  }

  function render({ category, query, show }, jump) {
    for (const { section, drinks } of sections) {
      for (const drink of drinks) drink.hidden = !show.has(drink);
      section.hidden = drinks.every(drink => drink.hidden);
    }
    empty.hidden = show.size > 0;
    const shownText = document.documentElement.lang === 'km' ? `បង្ហាញភេសជ្ជៈ ${show.size}`
      : `${show.size} ${show.size === 1 ? 'drink' : 'drinks'} shown`;
    status.textContent = query || category ? shownText : '';
    // If the reader has scrolled into the menu, start the new list at its top.
    const top = scrollY + intro.getBoundingClientRect().bottom;
    if (jump && scrollY > top) scrollTo({ top, behavior: 'instant' });
  }

  // When the results change, the old list fades out, the new one is put in, then it fades in.
  // Typing during a fade just waits for it and shows the latest results.
  let fadingOut = null;
  let typing;
  function updateMenu({ animate = true } = {}) {
    clearTimeout(typing);
    const state = currentState();
    for (const filter of filters) {
      if (filter.dataset.category === state.category) filter.setAttribute('aria-current', 'true');
      else filter.removeAttribute('aria-current');
    }
    if (state.key === shown) return render(state, false);
    shown = state.key;
    if (!animate || reduceMotion.matches) return render(state, animate);
    if (fadingOut) return;

    fadingOut = menu.animate([{ opacity: 0 }], { duration: ms('--duration-fast'), easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' });
    fadingOut.finished.then(() => {
      fadingOut = null;
      const latest = currentState();
      shown = latest.key;
      render(latest, true);
      const fadeIn = menu.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms('--duration-slow'), easing: 'cubic-bezier(.25, .1, .25, 1)' });
      menu.getAnimations().forEach(animation => animation !== fadeIn && animation.cancel());
    }, () => { fadingOut = null; });
  }

  for (const filter of filters) {
    filter.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      const hash = filter.dataset.category ? filter.hash : '';
      if (location.hash !== hash) history.pushState(null, '', hash || location.pathname + location.search);
      updateMenu();
    });
  }

  // Search waits until typing pauses, so the list changes once, not on every letter.
  // Enter, or clearing the field with its × button, applies it at once.
  input.addEventListener('input', () => {
    clearTimeout(typing);
    typing = setTimeout(updateMenu, input.value ? 400 : 0);
  });
  search.querySelector('.menu-search-clear').addEventListener('click', () => {
    input.value = '';
    updateMenu();
    input.focus();
  });
  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    clearTimeout(typing);
    updateMenu();
  });
  window.addEventListener('hashchange', updateMenu);
  window.addEventListener('popstate', updateMenu);

  document.querySelector('[data-reset-menu]').addEventListener('click', () => {
    input.value = '';
    history.replaceState(null, '', location.pathname + location.search);
    updateMenu();
    input.focus();
  });

  updateMenu({ animate: false });

  // A featured drink link should still land on its row after the filter changes the layout.
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('.menu-drink')) {
    requestAnimationFrame(() => target.scrollIntoView({ block: 'center' }));
  }
}

// Homepage: the spin button waits until the "Most ordered" drinks are well up the window (their top
// past 55% of its height), by which point the first cup has finished rising, so the button never
// covers the hero's "Full menu" and never moves at the same time as the cups. It fades and slides
// in and out (.spin-float.is-managed in styles.css). A block, so these names stay out of the shared
// global scope.
{
  const spinFloat = document.querySelector('.spin-float');
  const popularList = document.querySelector('.home-popular .price-list');
  if (spinFloat && popularList && 'IntersectionObserver' in window) {
    spinFloat.classList.add('is-managed', 'is-waiting');
    new IntersectionObserver(([entry]) => {
      spinFloat.classList.toggle('is-waiting', !entry.isIntersecting && entry.boundingClientRect.top > 0);
    }, { rootMargin: '0px 0px -45% 0px' }).observe(popularList);
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(error => {
      console.warn('Offline menu setup failed.', error);
    });
  });
}
