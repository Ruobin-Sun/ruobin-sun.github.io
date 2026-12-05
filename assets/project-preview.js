const WIDTH = 1080;
const HEIGHT = 232;
// Schematic Aries figure, from Bharani through Hamal and Sheratan to Mesarthim.
const ARIES = [
  [61, 64, 4],
  [214, 108, 6],
  [259, 143, 4.6],
  [265, 165, 3.7]
];
const TRACK = ARIES.slice(1).map(([x, y], index) => {
  const [fromX, fromY] = ARIES[index];
  return {x: fromX, y: fromY, dx: x - fromX, dy: y - fromY, length: Math.hypot(x - fromX, y - fromY)};
});
const TRACK_LENGTH = TRACK.reduce((total, segment) => total + segment.length, 0);
const ROWS = 9;
const COLUMNS = 29;

for (const visual of document.querySelectorAll('[data-project-animation]')) {
  const canvas = visual.querySelector('canvas');
  const context = canvas?.getContext('2d');
  if (context && 'IntersectionObserver' in window && 'ResizeObserver' in window) {
    mountPreview(visual, canvas, context);
  }
}

function mountPreview(visual, canvas, ctx) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('#home');
  const events = new AbortController();
  const options = {signal: events.signal};
  const grid = makeGrid();
  const background = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, '#111d32');
  background.addColorStop(0.6, '#152239');
  background.addColorStop(1, '#191e37');
  let visible = false;
  let elapsed = 0;
  let lastFrame = 0;
  let frameId = 0;

  function draw() {
    if (!canvas.clientWidth) return;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    drawGuides(ctx);
    drawAries(ctx, elapsed);
    drawSurface(ctx, grid, elapsed);
    visual.dataset.rendered = 'true';
  }

  function resize() {
    const width = visual.clientWidth;
    const height = visual.clientHeight;
    if (!width || !height || reduced.matches || !visible || document.hidden) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    draw();
  }

  function canDraw() {
    return visible && !document.hidden && !reduced.matches;
  }

  function canMove() {
    return canDraw() && hero?.dataset.paused !== 'true';
  }

  function frame(now) {
    frameId = 0;
    if (!canMove()) return;
    const delta = now - lastFrame;
    if (!lastFrame || delta >= 37) {
      elapsed += lastFrame ? Math.min(delta, 75) / 1000 : 0;
      lastFrame = now;
      draw();
    }
    frameId = requestAnimationFrame(frame);
  }

  function sync() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrame = 0;
    if (canDraw()) resize();
    if (canMove()) frameId = requestAnimationFrame(frame);
  }

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  visibility.observe(visual);
  const size = new ResizeObserver(resize);
  size.observe(visual);
  hero?.addEventListener('scene:motion', sync, options);
  reduced.addEventListener('change', sync, options);
  document.addEventListener('visibilitychange', sync, options);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelAnimationFrame(frameId);
    visibility.disconnect();
    size.disconnect();
    events.abort();
  }, options);
}

function drawGuides(ctx) {
  ctx.beginPath();
  for (let x = 24; x < WIDTH; x += 24) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
  }
  for (let y = 24; y < HEIGHT; y += 24) {
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
  }
  ctx.strokeStyle = 'rgba(164,183,228,.09)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(30, 32);
  ctx.lineTo(1050, 32);
  ctx.moveTo(30, 200);
  ctx.lineTo(1050, 200);
  ctx.moveTo(310, 32);
  ctx.lineTo(310, 200);
  ctx.strokeStyle = 'rgba(170,187,234,.15)';
  ctx.stroke();
}

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawAries(ctx, time) {
  ctx.beginPath();
  ctx.moveTo(ARIES[0][0], ARIES[0][1]);
  for (const {x, y, dx, dy} of TRACK) ctx.lineTo(x + dx, y + dy);
  ctx.strokeStyle = 'rgba(163,192,254,.76)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#9fb6e5';
  ctx.font = '16px monospace';
  ctx.fillText('A R I E S', 61, 177);

  for (const [x, y, radius] of ARIES) {
    dot(ctx, x, y, radius + 3.6, 'rgba(125,182,255,.17)');
    dot(ctx, x, y, radius, '#e3efff');
  }

  const [hamalX, hamalY] = ARIES[1];
  const pulse = (time / 3.8) % 1;
  ctx.beginPath();
  ctx.arc(hamalX, hamalY, 8 + 11 * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(138,203,255,' + (0.44 * (1 - pulse)) + ')';
  ctx.stroke();

  const signal = (time * 48) % (TRACK_LENGTH + 44);
  for (let i = 5; i >= 0; i--) {
    let distance = signal - i * 3.4;
    if (distance < 0 || distance >= TRACK_LENGTH) continue;
    for (const segment of TRACK) {
      if (distance < segment.length) {
        const progress = distance / segment.length;
        const light = 1 - i / 6;
        dot(ctx, segment.x + segment.dx * progress, segment.y + segment.dy * progress,
          1.6 + 3 * light, 'rgba(174,229,255,' + (0.85 * light) + ')');
        break;
      }
      distance -= segment.length;
    }
  }
}

function makeGrid() {
  return Array.from({length: ROWS}, (_, row) =>
    Array.from({length: COLUMNS}, (_, column) => {
      const u = column / (COLUMNS - 1);
      const v = row / (ROWS - 1);
      return {
        x: 341 + 540 * u + 166 * v,
        base: 99 + 88 * v - 44 * u,
        envelope: Math.sin(Math.PI * u) * Math.sin(Math.PI * v),
        phase: 7.5 * u + 3.2 * v,
        y: 0
      };
    })
  );
}

function drawSurface(ctx, grid, time) {
  const phase = time * 0.75;
  const highlight = 410 + ((time * 39 + 170) % 550);
  const color = ctx.createLinearGradient(330, 0, 1050, 0);
  const center = (highlight - 330) / 720;
  color.addColorStop(0, 'rgba(110,135,206,.31)');
  color.addColorStop(Math.max(0.01, center - 0.095), 'rgba(151,172,242,.53)');
  color.addColorStop(center, '#b7e5ff');
  color.addColorStop(Math.min(0.99, center + 0.095), 'rgba(142,170,237,.59)');
  color.addColorStop(1, 'rgba(113,131,211,.37)');
  ctx.beginPath();
  for (const row of grid) {
    for (const point of row) {
      point.y = point.base - point.envelope * (24 + 22 * Math.sin(point.phase - phase));
    }
    ctx.moveTo(row[0].x, row[0].y);
    for (const point of row.slice(1)) ctx.lineTo(point.x, point.y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.35;
  ctx.stroke();

  ctx.beginPath();
  for (let column = 0; column < COLUMNS; column += 2) {
    ctx.moveTo(grid[0][column].x, grid[0][column].y);
    for (let row = 1; row < ROWS; row++) ctx.lineTo(grid[row][column].x, grid[row][column].y);
  }
  ctx.lineWidth = 0.88;
  ctx.globalAlpha = 0.56;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
