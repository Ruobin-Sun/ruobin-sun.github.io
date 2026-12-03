const nav = document.querySelector('#navigation');
const menu = document.querySelector('.menu');
const navLinks = [...nav.querySelectorAll('a')];
const sections = [...document.querySelectorAll('main > section[id]')];
const hero = document.querySelector('#home');
const motion = document.querySelector('#motion');
const identity = document.querySelector('#identity');
const names = [...document.querySelectorAll('.topic-name')].map(item => item.textContent);
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const compact = window.matchMedia('(max-width: 720px)');
const events = new AbortController();
const options = {signal: events.signal};
let identityTimer;
let switchTimer;
let visible = true;
let position = 0;
let scrollFrame = 0;

function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
  nav.classList.remove('open');
}
function syncMenu() {
  closeMenu();
  menu.hidden = !compact.matches;
}
menu.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menu.setAttribute('aria-expanded', String(open));
}, options);
nav.addEventListener('click', closeMenu, options);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    closeMenu();
    menu.focus();
  }
}, options);
compact.addEventListener('change', syncMenu, options);
document.documentElement.classList.add('enhanced');
syncMenu();

function activeSection() {
  scrollFrame = 0;
  const current = sections.filter(section => section.getBoundingClientRect().top <= innerHeight * .42).pop();
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const id = atEnd ? 'contact' : current?.id;
  for (const link of navLinks) {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', () => {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(activeSection);
}, {...options, passive: true});
activeSection();

function syncIdentity() {
  clearInterval(identityTimer);
  clearTimeout(switchTimer);
  identity.classList.remove('changing');
  motion.hidden = reduce.matches;
  if (reduce.matches) {
    position = 0;
    identity.textContent = names[0];
  }
  if (reduce.matches || hero.dataset.paused === 'true' || !visible || document.hidden) return;
  identityTimer = setInterval(() => {
    identity.classList.add('changing');
    switchTimer = setTimeout(() => {
      position = (position + 1) % names.length;
      identity.textContent = names[position];
      identity.classList.remove('changing');
    }, 300);
  }, 4300);
}
motion.addEventListener('click', () => {
  const paused = hero.dataset.paused !== 'true';
  hero.dataset.paused = String(paused);
  motion.setAttribute('aria-pressed', String(paused));
  motion.setAttribute('aria-label', paused ? 'Resume motion' : 'Pause motion');
  motion.firstElementChild.textContent = paused ? '▷' : 'Ⅱ';
  hero.dispatchEvent(new Event('scene:motion'));
  syncIdentity();
}, options);
const observer = new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  syncIdentity();
});
observer.observe(hero);
document.addEventListener('visibilitychange', syncIdentity, options);
reduce.addEventListener('change', syncIdentity, options);
syncIdentity();
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  events.abort();
  observer.disconnect();
  cancelAnimationFrame(scrollFrame);
  clearInterval(identityTimer);
  clearTimeout(switchTimer);
}, options);
