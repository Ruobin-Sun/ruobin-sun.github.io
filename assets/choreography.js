const root = document.documentElement;
const hero = document.querySelector('#home');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

if (hero && 'IntersectionObserver' in window && 'animate' in Element.prototype) {
  choreograph();
} else {
  delete root.dataset.intro;
}

function choreograph() {
  const events = new AbortController();
  const listeners = {signal: events.signal};
  const movement = new Map();
  const steps = new Map();
  const triggers = new IntersectionObserver(entries => {
    // Resolve titles first when a heading and its first card enter together.
    const entering = entries.filter(entry => entry.isIntersecting)
      .map(entry => steps.get(entry.target))
      .sort((a, b) => a.order - b.order);
    for (const step of entering) reveal(step);
  });
  const rise = 'cubic-bezier(.18,.72,.19,1)';
  const wipe = 'cubic-bezier(.76,0,.31,1)';
  const narrow = matchMedia('(max-width: 720px)').matches;
  let opening = false;

  function play(target, frames, duration, delay = 0, easing = rise, intro = false) {
    if (!target) return;
    const animation = target.animate(frames, {duration, delay, easing, fill: 'both'});
    movement.set(animation, {target, intro});
    if (intro) opening = true;
    animation.onfinish = () => {
      movement.delete(animation);
      animation.cancel();
      if (intro) opening = [...movement.values()].some(part => part.intro);
    };
  }

  function cancelMotion(match) {
    for (const [animation, part] of movement) {
      if (!match(part)) continue;
      animation.cancel();
      movement.delete(animation);
    }
    opening = [...movement.values()].some(part => part.intro);
  }

  function revealText(target, distance, duration, delay, compression, intro = false) {
    play(target, [
      {transform: 'translateY(' + distance + '%) scale(' + compression + ')'},
      {transform: 'none'}
    ], duration, delay, rise, intro);
  }

  function revealArt(frame, delay, intro) {
    play(frame, [
      {clipPath: 'polygon(0 0, 0 0, -14% 100%, 0 100%)'},
      {clipPath: 'polygon(0 0, 114% 0, 100% 100%, 0 100%)'}
    ], intro ? 1380 : 1060, delay, wipe, intro);
    const media = frame.querySelector('[data-motion-media]') ?? frame.querySelector('img, canvas');
    play(media,
      [{transform: 'translateX(5%) scale(1.1)'}, {transform: 'none'}],
      intro ? 1570 : 1280, delay, rise, intro);
  }

  function supportingText(target, delay, intro) {
    play(target, [{transform: 'translateY(22px)', opacity: 0}, {transform: 'none', opacity: 1}],
      870, delay, rise, intro);
  }

  function startOpening() {
    const start = root.dataset.intro === 'ready' && !reduced.matches && !location.hash && !scrollY;
    if (start) {
      play(hero.querySelector('.opening-curtain'),
        [{transform: 'scaleY(1)'}, {transform: 'scaleY(0)'}], 1080, 115, wipe, true);
      play(document.querySelector('.bar'),
        [{transform: 'translateY(-18px)', opacity: 0}, {transform: 'none', opacity: 1}],
        880, 505, rise, true);
      revealArt(hero.querySelector('.hero-art'), 465, true);
      hero.querySelectorAll('h1 .motion-glyph').forEach((glyph, index) =>
        revealText(glyph, 130, 1250, 460 + index * 124, '.9,.86', true)
      );
      supportingText(hero.querySelector('.hero-type .eyebrow'), 515, true);
      supportingText(hero.querySelector('.identity'), 840, true);
      supportingText(hero.querySelector('.hero-school'), 940, true);
      supportingText(hero.querySelector('.hero-floor'), 1070, true);
    }
    delete root.dataset.intro;
  }

  function maskHeading(heading) {
    const mask = document.createElement('span');
    mask.className = 'motion-mask';
    const glyph = document.createElement('span');
    glyph.className = 'motion-glyph';
    glyph.append(...heading.childNodes);
    mask.append(glyph);
    heading.append(mask);
    return glyph;
  }

  function registerSections() {
    for (const section of document.querySelectorAll('.section')) {
      const title = section.querySelector('h2');
      if (!title) continue;
      const sequence = {title: null, started: null, nextItemAt: 0};
      const heading = {target: title, glyph: maskHeading(title), sequence, order: -1, seen: false};
      sequence.title = heading;
      steps.set(title, heading);
      section.querySelectorAll('[data-motion-item]').forEach((target, order) => {
        steps.set(target, {target, sequence, order, seen: false});
      });
    }
  }

  function stopWaiting(step) {
    step.target.classList.remove('motion-waiting');
    triggers.unobserve(step.target);
    step.seen = true;
  }

  function reveal(step) {
    if (step.seen || !step.target.classList.contains('motion-waiting')) return;
    stopWaiting(step);
    if (step.glyph) {
      step.sequence.started = performance.now();
      revealText(step.glyph, 128, narrow ? 940 : 1080, 0, '.96,.86');
      return;
    }

    const sequence = step.sequence;
    if (!sequence.title.seen) {
      if (sequence.title.target.getBoundingClientRect().bottom <= 0) stopWaiting(sequence.title);
      else reveal(sequence.title);
    }
    const lead = narrow ? 235 : 320;
    const now = performance.now();
    const titleLead = sequence.started === null ? 0 : sequence.started + lead;
    const start = Math.max(now, titleLead, sequence.nextItemAt);
    sequence.nextItemAt = start + (narrow ? 72 : 96);
    const delay = start - now;
    if (step.target.dataset.motionItem === 'image') {
      revealArt(step.target, delay, false);
    } else {
      play(step.target, [
        {clipPath: 'inset(100% 0 0 0)', transform: 'translateY(36px)'},
        {clipPath: 'inset(0 -2px -2px)', transform: 'none'}
      ], narrow ? 790 : 970, delay);
    }
  }

  function syncSections() {
    const enabled = !reduced.matches && hero.dataset.paused !== 'true';
    if (!enabled) {
      delete root.dataset.intro;
      cancelMotion(() => true);
      triggers.disconnect();
      for (const step of steps.values()) step.target.classList.remove('motion-waiting');
      return;
    }
    for (const step of steps.values()) {
      if (step.seen) continue;
      if (step.target.getBoundingClientRect().top < innerHeight * .97) {
        stopWaiting(step);
      } else {
        step.target.classList.add('motion-waiting');
        triggers.observe(step.target);
      }
    }
  }

  document.addEventListener('focusin', event => {
    if (opening) cancelMotion(part => part.intro);
    for (const step of steps.values()) {
      if (!step.target.contains(event.target)) continue;
      stopWaiting(step.sequence.title);
      stopWaiting(step);
      cancelMotion(part => step.target.contains(part.target) || part.target === step.sequence.title.glyph);
      break;
    }
  }, listeners);
  window.addEventListener('scroll', () => {
    if (opening && scrollY > 40) cancelMotion(part => part.intro);
  }, {...listeners, passive: true});
  reduced.addEventListener('change', syncSections, listeners);
  hero.addEventListener('scene:motion', syncSections, listeners);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    events.abort();
    triggers.disconnect();
    cancelMotion(() => true);
  }, listeners);

  registerSections();
  syncSections();
  startOpening();
}
