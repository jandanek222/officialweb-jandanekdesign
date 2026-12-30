/* Kopie inline skriptů homepage (index.html) pro ostatní stránky – při úpravě změň obě místa:
   portfolio-buttons (ťuknutí na dotyku, bez magnetického uhýbání), portfolio-footer-top (Zpátky nahoru),
   portfolio-contact (poptávka po krocích). */
// Tlačítka bez magnetického uhýbání (celý web; kopie v site-sections.js).
(() => {
  'use strict';
  // Dotyk (mobil, tablet): ťuknutí přehraje animaci najetí myší tam a zpět – třída na dobu nájezdu (CSS):
  // tlačítko se swapem 700 ms, dock tlačítka (hero, Další/Odeslat, Prolomit ledy, Potvrdit) 900 ms, šipka karty a šipky carouselu prací.
  // I podle pointer: coarse – některé telefony (Samsung) hlásí hover, přestože ho nemají, a animace by se nepřehrála vůbec.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const touchHover = window.matchMedia('(hover: none), (pointer: coarse)');
  const TAP = [['.swap-button', 'is-swapped', 700], ['.hero-button, .showcase-button, .seq-card, .project-carousel__arrow:not([aria-disabled="true"])', 'is-tapped', 900]];
  // Tlačítko, které stránku hned posune nebo opustí, s tím počká WAIT ms – animace je vidět dřív, než zmizí z obrazovky.
  const LEAVE = 'a.hero-button, a.showcase-button, a.swap-button, .swap-button[data-scroll-top], [data-cookie-confirm]', WAIT = 420;
  let replay = null;
  window.addEventListener('click', event => {
    if (!touchHover.matches || calm.matches || replay) return;
    for (const [selector, name, ms] of TAP) {
      const button = event.target.closest?.(selector);
      if (!button) continue;
      button.classList.add(name);
      clearTimeout(button.tapTimer);
      button.tapTimer = setTimeout(() => button.classList.remove(name), ms);
    }
    const leaving = event.target.closest?.(LEAVE);
    if (!leaving || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    clearTimeout(leaving.leaveTimer);
    leaving.leaveTimer = setTimeout(() => {
      replay = leaving;
      leaving.click();
      replay = null;
    }, WAIT);
  }, true);
})();
  

// Tlačítko „Zpátky nahoru“ v patičce: plynulý posun na začátek stránky.
(() => {
  'use strict';
  // „Zpátky nahoru“ i odkaz „Domů“ v patičce
  const buttons = document.querySelectorAll('[data-scroll-top]');
  if (!buttons.length) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  buttons.forEach(button => button.addEventListener('click', event => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
    document.getElementById('hlavni-obsah')?.focus({ preventScroll: true });
  }));
})();

// Poptávka po krocích: 3 nepovinné otázky, e-mail, potvrzení. Graf vedle nadpisu ukazuje,
// kolik z formuláře je vyplněno (každá otázka i platný e-mail po 25 %, odesláno 100 %). Odeslání přes AJAX endpoint FormSubmit; potvrzení se ukáže až po
// potvrzení služby: text tlačítka zmizí, bílé kolečko se protáhne a šipka se změní ve fajfku. Po chvíli se formulář objeví
// znovu (prázdný, 1. krok), aby šlo poslat další poptávku.
(() => {
  'use strict';
  const form = document.getElementById('contact-form');
  if (!form?.querySelector('[data-contact-step]')) return;
  const steps = [...form.querySelectorAll('[data-contact-step]')];
  const submit = form.querySelector('[data-contact-submit]');
  const back = form.querySelector('[data-contact-back]');
  const status = form.querySelector('[data-contact-status]');
  const source = form.querySelector('[data-contact-url]');
  const label = form.querySelector('[data-contact-label]');
  const email = form.querySelector('#contact-email');
  let check = form.querySelector('[data-contact-check]');
  const progress = document.querySelector('[data-contact-progress]');
  const bar = progress.querySelector('[data-contact-bar]');
  const percent = progress.querySelector('[data-contact-percent]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = window.DanekMotionCurve?.css || 'cubic-bezier(0.16, 1, 0.3, 1)';
  const curve = window.DanekMotionCurve?.value || (t => 1 - (1 - t) ** 3);
  const EASE_IN = 'cubic-bezier(0.7, 0, 0.84, 0)';   // odchod jako u prací: rychle, ease-in
  const CHECK = 'M9.5 17L19 7.5M5 12.5L9.5 17L19 7.5', ARROW = check.parentNode.getAttribute('d');
  const RESTART = 4000;   // ms: jak dlouho po odeslání zůstane potvrzení, než se formulář objeví znovu
  const EMAIL = steps.length - 2, DONE = steps.length - 1;
  const chosen = {};   // vybraná možnost každé otázky – opětovné kliknutí výběr zruší
  let step = 0, shown = 0, frame = 0, moving = false, sending = false, sent = false;
  let rolling = Promise.resolve();
  steps.forEach(item => { item.inert = !item.classList.contains('is-active'); });

  const still = () => reduced.matches || typeof document.documentElement.animate !== 'function';
  const filled = () => Object.values(chosen).filter(Boolean).length + (email.checkValidity() ? 1 : 0);
  const update = () => setProgress(sent ? 100 : Math.round(filled() / (EMAIL + 1) * 100));
  const parts = index => [...steps[index].querySelectorAll('.contact-question, .contact-option, .contact-email')];
  const caption = index => index === EMAIL ? 'Odeslat' : 'Další';

  function clearStatus() {
    if (sending) return;
    status.hidden = true;
    status.textContent = '';
  }
  function showStatus(message) {
    status.textContent = message;
    status.hidden = false;
  }
  // Oblouk grafu a číslo jedou spolu stejnou křivkou jako zbytek webu.
  function setProgress(target) {
    cancelAnimationFrame(frame);
    progress.setAttribute('aria-valuenow', target);
    const from = shown, start = performance.now(), duration = still() ? 0 : 1400;
    const tick = now => {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      shown = from + (target - from) * curve(t);
      bar.style.strokeDashoffset = String(100 - shown);
      percent.textContent = `${Math.round(shown)}\u00a0%`;
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    tick(start);
  }
  // Svislé protočení textu uvnitř tlačítka; tělo tlačítka se nemění.
  function roll(text) {
    const current = label.firstElementChild;
    if (current.textContent === text) return Promise.resolve();
    const next = document.createElement('span');
    next.textContent = text;
    if (still()) { current.replaceWith(next); return Promise.resolve(); }
    const from = label.getBoundingClientRect().width;
    next.className = 'is-entering';
    label.append(next);
    const to = next.getBoundingClientRect().width;
    const timing = { duration: 720, easing: EASE, fill: 'both' };
    label.animate([{ width: `${from}px` }, { width: `${to}px` }], timing);
    current.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-115%)' }], timing);
    return next.animate([{ transform: 'translateY(115%)' }, { transform: 'translateY(0)' }], timing).finished.then(() => {
      current.remove();
      next.className = '';
      [label, next].forEach(node => node.getAnimations().forEach(animation => animation.cancel()));
    });
  }
  // Odchod rychle a najednou (klesnou a vyprchají), příchod postupně jako zbytek webu.
  function leave(elements) {
    if (still()) return Promise.resolve();
    const animations = elements.map((element, i) => element.animate(
      [{ opacity: 0, transform: 'translateY(0.75rem)' }],
      { duration: 380, delay: i * 30, easing: EASE_IN, fill: 'forwards' }));
    return Promise.all(animations.map(animation => animation.finished.catch(() => {})));
  }
  function enter(elements) {
    if (still()) return;
    elements.forEach((element, i) => element.animate(
      [{ opacity: 0, transform: 'translateY(2rem)' }, { opacity: 1, transform: 'none' }],
      { duration: 1400, delay: i * 90, easing: EASE, fill: 'backwards' }));
  }
  // Odeslání: text zmizí, bílé kolečko se protáhne přes tělo a šipka se přetvoří ve fajfku.
  function morph() {
    const face = submit.querySelector('.button-face');
    const arrow = submit.querySelector('.showcase-button__arrow');
    face.style.width = `${face.offsetWidth}px`;
    submit.classList.add('is-sent');
    const from = arrow.offsetWidth;   // až po is-sent: kapsle po najetí (kolečko je jinak v klidu ořezané clip-path)
    const to = face.clientWidth - 2 * arrow.offsetTop;
    if (still() || typeof check.beginElementAt !== 'function') {
      arrow.style.width = `${to}px`;
      label.style.opacity = '0';
      check.parentNode.setAttribute('d', CHECK);
      return;
    }
    label.animate([{ opacity: 0, transform: 'translateY(-0.75rem)' }], { duration: 380, easing: EASE_IN, fill: 'forwards' });
    arrow.animate([{ width: `${from}px` }, { width: `${to}px` }], { duration: 1400, delay: 200, easing: EASE, fill: 'forwards' });
    check.beginElementAt(0.35);
  }
  // Tlačítko zpět do výchozího stavu (je přitom neviditelné): text Další, kolečko se šipkou.
  function unmorph() {
    const face = submit.querySelector('.button-face');
    const arrow = submit.querySelector('.showcase-button__arrow');
    [submit, label, arrow].forEach(node => node.getAnimations().forEach(animation => animation.cancel()));
    submit.classList.remove('is-sent');
    face.style.width = arrow.style.width = label.style.opacity = '';
    label.replaceChildren(Object.assign(document.createElement('span'), { textContent: caption(0) }));
    const fresh = check.cloneNode();   // fajfka zpět na šipku (animace cesty drží konečný stav)
    check.replaceWith(fresh);
    check = fresh;
    check.parentNode.setAttribute('d', ARROW);
    submit.removeAttribute('aria-label');
    submit.disabled = false;
  }
  // Po potvrzení se formulář objeví znovu: zpráva i tlačítko odejdou, výběr, e-mail a graf se vynulují a nastoupí 1. krok.
  async function restart() {
    if (!sent || moving) return;
    sent = false;
    Object.keys(chosen).forEach(name => { chosen[name] = null; });
    form.reset();
    update();
    const out = leave([submit]);
    await go(0);
    await out;
    unmorph();
    enter([submit]);
  }

  async function go(next) {
    if (moving || next === step) return;
    moving = true;
    const prev = step, focused = form.contains(document.activeElement);
    // Nástup stránky (page-motion) předá části kroků: jinak by po návratu zůstaly skryté.
    // i řádek tlačítek: na telefonu je Zpět v něm umístěné vůči formuláři a běžící nástup by ho posunul
    window.dispatchEvent(new CustomEvent('danek:motion-finish', { detail: parts(prev).concat(parts(next), back.parentElement) }));
    step = next;
    clearStatus();
    if (next === DONE) { update(); morph(); }
    else if (caption(prev) !== caption(next)) rolling = rolling.then(() => roll(caption(next)));
    const backOut = !back.hidden && (next === 0 || next === DONE);
    await leave(parts(prev).concat(backOut ? [back] : []));
    // Nejdřív zrušit všechny animace částí obou kroků, pak přepnout krok a přepočítat styly, a teprve potom nástup:
    // Chrome animovaným prvkům jinak občas nepřepočítá zděděný stav kroku – krok po návratu zůstal prázdný a neovladatelný.
    parts(prev).concat(parts(next), back).forEach(element => element.getAnimations().forEach(animation => animation.cancel()));
    steps[prev].classList.remove('is-active');
    steps[next].classList.add('is-active');
    steps[prev].inert = true;
    steps[next].inert = false;
    // Chrome částem kroku občas nepřepočítá zděděné inert (vypadají normálně, ale nejdou kliknout ani zaměřit) –
    // změna jejich vlastního stylu přepočet vynutí.
    parts(prev).concat(parts(next)).forEach(element => element.style.setProperty('--contact-step', next));
    if (backOut) back.hidden = true;
    const backIn = back.hidden && next > 0 && next < DONE;
    if (backIn) back.hidden = false;
    void form.offsetHeight;
    enter(parts(next).concat(backIn ? [back] : []));
    moving = false;
    // Čtečka i klávesnice pokračují v novém kroku (u telefonu rovnou v poli).
    if (focused) (next === EMAIL ? email : steps[next].querySelector('.contact-question')).focus({ preventScroll: true });
  }

  form.addEventListener('click', event => {
    const input = event.target;
    if (!input.matches?.('.contact-option__input') || chosen[input.name] !== input) return;
    input.checked = false;
    chosen[input.name] = null;
    update();
  });
  form.addEventListener('change', event => {
    if (event.target.matches('.contact-option__input')) { chosen[event.target.name] = event.target; update(); }
    clearStatus();
  });
  form.addEventListener('input', event => {
    if (event.target === email) update();
    clearStatus();
  });
  back.addEventListener('click', () => { if (!sending && !sent && step > 0) go(step - 1); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (moving || sending || sent) return;
    if (step < EMAIL) { go(step + 1); return; }
    if (!email.reportValidity()) return;
    if (!/^https?:$/.test(window.location.protocol)) {
      showStatus('Z místní kopie webu nelze poptávku odeslat. Otevřete web na jeho internetové adrese, nebo napište na design.danek@gmail.com.');
      return;
    }
    if (window.navigator.onLine === false) {
      showStatus('Jste bez připojení k internetu. Vyplněné údaje zůstaly zachované; po připojení můžete poptávku odeslat znovu.');
      return;
    }
    source.value = window.location.origin + window.location.pathname;
    source.disabled = false;
    const data = new FormData(form);
    sending = true;
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    showStatus('Odesílám poptávku…');
    const endpoint = form.action.replace('formsubmit.co/', 'formsubmit.co/ajax/');
    fetch(endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: data, signal: AbortSignal.timeout?.(20000) })
      .then(response => response.json().catch(() => ({})).then(result => {
        // Úspěch jen při skutečném potvrzení služby (např. neaktivovaný formulář vrací success: false).
        if (!response.ok || String(result.success) !== 'true') throw new Error(result.message || `HTTP ${response.status}`);
      }))
      .then(() => {
        sending = false;
        sent = true;
        clearStatus();
        submit.setAttribute('aria-label', 'Odesláno');
        go(DONE).then(() => setTimeout(restart, RESTART));
      })
      .catch(() => {
        showStatus('Poptávku se nepodařilo odeslat. Vyplněné údaje zůstaly zachované; zkuste to prosím znovu, nebo napište na design.danek@gmail.com.');
      })
      .finally(() => {
        sending = false;
        submit.disabled = sent;
        source.disabled = true;
        form.removeAttribute('aria-busy');
      });
  });
  window.addEventListener('pageshow', () => {
    sending = false;
    submit.disabled = sent;
    form.removeAttribute('aria-busy');
    clearStatus();
  });
})();
