import {createGeometry, field, project, traceStyle} from './geometry.js';

const hero = document.querySelector('#home');
const canvas = document.querySelector('#scene');
const context = canvas?.getContext('2d');
if (hero && context) mountScene(hero, canvas, context);

function mountScene(hero, canvas, ctx) {
  const events = new AbortController();
  const options = {signal: events.signal, passive: true};
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const particle = {};
  let width = 0, height = 0, mesh = [], styles = [], gradient, compact;
  let visible = false, phase = 0.7, tilt = 0, targetTilt = 0, scroll = 0;
  let animation = 0, previous = 0;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    compact = width < 470;
    const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.75);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const scale = Math.min(canvas.width / field.width, canvas.height / field.height);
    ctx.setTransform(scale, 0, 0, scale,
      (canvas.width - field.width * scale) / 2, (canvas.height - field.height * scale) / 2);
    mesh = createGeometry(compact ? 28 : 52, compact ? 59 : 85);
    styles = mesh.map((_, row) => traceStyle(row, mesh.length));
    gradient = ctx.createLinearGradient(55, 380, 701, 115);
    gradient.addColorStop(0, '#596fa5');
    gradient.addColorStop(0.32, '#8a9dff');
    gradient.addColorStop(0.61, '#dcf8ff');
    gradient.addColorStop(0.84, '#77d6ff');
    gradient.addColorStop(1, '#576df0');
    if (visible && !document.hidden) draw();
  }

  function stroke(points) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let column = 1; column < points.length; column++) {
      ctx.lineTo(points[column].x, points[column].y);
    }
    ctx.stroke();
  }

  function draw() {
    if (!mesh.length) return;
    ctx.clearRect(0, 0, field.width, field.height);
    ctx.strokeStyle = gradient;
    for (const [index, row] of mesh.entries()) {
      for (const point of row) project(point.u, point.v, phase, tilt, scroll, point);
      ctx.globalAlpha = styles[index].opacity;
      ctx.lineWidth = styles[index].width;
      stroke(row);
    }

    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 0.64;
    const step = compact ? 7 : 8;
    for (let column = 0; column < mesh[0].length; column += step) {
      ctx.beginPath();
      ctx.moveTo(mesh[0][column].x, mesh[0][column].y);
      for (let row = 1; row < mesh.length; row++) ctx.lineTo(mesh[row][column].x, mesh[row][column].y);
      ctx.stroke();
    }

    ctx.fillStyle = '#c2efff';
    const count = compact ? 20 : 61;
    for (let index = 0; index < count; index++) {
      const v = 2 * ((index * 0.618034) % 1) - 1;
      const u = 2 * ((index * 0.38197 + phase * (0.05 + (index % 4) * 0.009)) % 1) - 1;
      project(u, v, phase, tilt, scroll, particle);
      ctx.globalAlpha = (1 - Math.abs(u)) * (index % 9 === 0 ? 0.88 : 0.48);
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, index % 9 === 0 ? 1.75 : 0.88, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    hero.dataset.rendered = 'true';
  }

  function isMoving() {
    return visible && !document.hidden && !reducedMotion.matches && hero.dataset.paused !== 'true';
  }

  function frame(now) {
    animation = 0;
    if (!isMoving()) return;
    const elapsed = now - previous;
    if (!previous || elapsed >= 30) {
      phase += previous ? Math.min(elapsed, 70) * 0.00034 : 0;
      previous = now;
      tilt += (targetTilt - tilt) * 0.09;
      draw();
    }
    animation = requestAnimationFrame(frame);
  }

  function sync() {
    cancelAnimationFrame(animation);
    animation = 0;
    previous = 0;
    if (visible && !document.hidden) draw();
    if (isMoving()) animation = requestAnimationFrame(frame);
  }

  function updateScroll() {
    const bounds = hero.getBoundingClientRect();
    scroll = Math.max(0, Math.min(1, -bounds.top / bounds.height));
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateScroll();
    sync();
  });
  observer.observe(canvas);
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(canvas);
  hero.addEventListener('pointermove', event => {
    if (!finePointer.matches || !isMoving()) return;
    targetTilt = 2 * (event.clientX / hero.clientWidth) - 1;
  }, options);
  hero.addEventListener('pointerleave', () => {targetTilt = 0;}, options);
  window.addEventListener('scroll', updateScroll, options);
  document.addEventListener('visibilitychange', sync, options);
  reducedMotion.addEventListener('change', sync, options);
  hero.addEventListener('scene:motion', sync, options);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelAnimationFrame(animation);
    events.abort();
    observer.disconnect();
    sizeObserver.disconnect();
  }, options);
  resize();
}
