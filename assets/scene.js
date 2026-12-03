import {makeSurface, projectSurface, ink, colors} from './geometry.js';

const hero = document.querySelector('#home');
const canvas = document.querySelector('#scene');
const ctx = canvas?.getContext('2d', {alpha: true});
if (hero && ctx) mountScene(hero, canvas, ctx);

function mountScene(hero, canvas, ctx) {
  const events = new AbortController();
  const options = {signal:events.signal, passive:true};
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointerAvailable = matchMedia('(hover: hover) and (pointer: fine)');
  const target = {x:0, y:0};
  const pointer = {x:0, y:0};
  let width = 0, height = 0, mesh, points, small, scale, centerX, centerY;
  let rings = 0, sides = 0;
  let visible = false, raf = 0, time = 0, previous = 0, scroll = 0;
  let slowFrames = 0, budget = 0;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    small = width < 700;
    const density = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    const detail = small || budget ? 0 : width < 1000 ? 1 : 2;
    rings = [70,98,134][detail];
    sides = [12,16,20][detail];
    mesh = makeSurface(rings, sides);
    points = mesh.vertices.map(() => ({}));
    scale = small ? Math.min(width * 0.268, height * 0.21) : Math.min(width * 0.185, height * 0.33);
    centerX = width * (small ? 0.57 : 0.71);
    centerY = height * (small ? 0.36 : 0.46);
    if (visible) paint();
  }

  function line(a, b) {
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }

  // Sparse drifting filaments lift from the same knot, behind its opaque surface.
  function field(cx, cy) {
    ctx.lineWidth = 0.7;
    const strands = small || budget ? 3 : 7;
    for (let strand = 0; strand < strands; strand++) {
      let lastX = 0, lastY = 0;
      const offset = time * 0.48 + strand * 3.3;
      for (let i = 0; i < rings; i += 2) {
        const column = (Math.floor(offset) + strand * 2) % sides;
        const a = points[i * sides + column];
        const b = points[i * sides + (column + 1) % sides];
        const blend = offset % 1;
        const phase = 2 * Math.PI * i / rings + strand;
        const lift = 1.07 + 0.03 * strand + 0.045 * Math.sin(phase * 2 + time * 0.32);
        const x = cx + (a.x + (b.x-a.x) * blend - cx) * lift;
        const y = cy + (a.y + (b.y-a.y) * blend - cy) * lift;
        const proximity = Math.sin(phase * 3 - time * 0.37);
        if (i && proximity > 0.3) {
          ctx.strokeStyle = 'rgba(75,158,213,' + (0.22 * proximity) + ')';
          ctx.beginPath(); ctx.moveTo(lastX,lastY); ctx.lineTo(x,y); ctx.stroke();
        }
        ctx.fillStyle = proximity > 0.7 ? '#71aed1' : '#294962';
        ctx.fillRect(x,y,1,1);
        lastX=x; lastY=y;
      }
    }
  }

  function paint() {
    if (!mesh) return;
    ctx.clearRect(0,0,width,height);
    const cx = centerX + pointer.x * 5;
    const cy = centerY + pointer.y * 3 + scroll * height * 0.19;
    projectSurface(mesh,points,time,scale,cx,cy,pointer,scroll);
    field(cx,cy);
    for (const f of mesh.faces) {
      const a=points[f.a], b=points[f.b], c=points[f.c], d=points[f.d];
      if (a.front + c.front < -0.16) continue;
      const color = colors[ink((a.light + c.light) * 0.5, f.depth)];
      ctx.fillStyle = color.fill;
      ctx.beginPath();
      ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = color.wire;
      ctx.lineWidth = small ? 0.53 : 0.72;
      ctx.beginPath(); line(a,b);
      if (f.i % 2 === 0) line(a,d);
      ctx.stroke();

      // Advection in surface coordinates keeps the moving grains attached to the mesh.
      ctx.fillStyle = color.dust;
      const grains = small || budget ? 1 : 3;
      for (let n=0; n<grains; n++) {
        const u=(f.seed + n * 0.377 + time * (0.19 + f.j * 0.004)) % 1;
        const v=(0.19 + f.seed * 1.3 + n * 0.46) % 1;
        const x = (a.x + u*(b.x-a.x))*(1-v) + (d.x + u*(c.x-d.x))*v;
        const y = (a.y + u*(b.y-a.y))*(1-v) + (d.y + u*(c.y-d.y))*v;
        const size = n===0 && f.seed>0.977 ? 2.1 : small ? 0.68 : 0.92;
        ctx.fillRect(x,y,size,size);
      }
    }
    hero.dataset.rendered = 'true';
  }

  function active() {
    return visible && !document.hidden && !motion.matches && hero.dataset.paused !== 'true';
  }

  function frame(now) {
    raf = 0;
    if (!active()) return;
    const delta = now - previous;
    if (!previous || delta >= 30) {
      time += previous ? Math.min(delta, 80) / 1000 : 0;
      previous = now;
      pointer.x += (target.x - pointer.x) * 0.12;
      pointer.y += (target.y - pointer.y) * 0.12;
      const started = performance.now();
      paint();
      if (!small && !budget && performance.now() - started > 19) {
        if (++slowFrames >= 12) { budget = 1; resize(); }
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; previous = 0;
    if (visible && !document.hidden) paint();
    if (active()) raf = requestAnimationFrame(frame);
  }

  function updateScroll() {
    if (visible) scroll = Math.max(0, Math.min(1, -hero.getBoundingClientRect().top / Math.max(1,height)));
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting; updateScroll(); sync();
  });
  observer.observe(hero);
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(canvas);
  hero.addEventListener('pointermove', e => {
    if (!pointerAvailable.matches || !active()) return;
    const bounds = hero.getBoundingClientRect();
    target.x = (e.clientX - bounds.left) / width * 2 - 1;
    target.y = (e.clientY - bounds.top) / height * 2 - 1;
  }, options);
  hero.addEventListener('pointerleave', () => {target.x=0; target.y=0;}, options);
  window.addEventListener('scroll',updateScroll,options);
  document.addEventListener('visibilitychange',sync,options);
  motion.addEventListener('change',sync,options);
  hero.addEventListener('scene:motion',sync,options);
  window.addEventListener('pagehide', e => {
    if (e.persisted) return;
    cancelAnimationFrame(raf);
    events.abort();
    observer.disconnect(); sizeObserver.disconnect();
  },options);
  resize();
}
