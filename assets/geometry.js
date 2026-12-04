export const field = {width: 760, height: 510};

export function project(u, v, phase, tilt, scroll, point) {
  // Two modulated waves intersect on a skewed sampling plane.
  const a = u + 0.35 * v + 0.08 * tilt;
  const b = v - 0.3 * u;
  const envelope = Math.exp(-1.4 * u * u - 0.95 * v * v);
  const wave = Math.sin(6.3 * a + 0.8 * phase) * 0.62
    + Math.cos(5.3 * b - phase) * 0.32;
  const height = envelope * wave * (144 - 40 * scroll);

  point.x = 380 + 236 * u + (93 + tilt * 10) * v;
  point.y = 264 + 63 * u - 112 * v - height + 21 * scroll;
}

export function createGeometry(rows, columns) {
  return Array.from({length: rows}, (_, row) =>
    Array.from({length: columns}, (_, column) => ({
      u: column * 2 / (columns - 1) - 1,
      v: row * 2 / (rows - 1) - 1,
      x: 0,
      y: 0
    }))
  );
}

export function traceStyle(row, rows) {
  const middle = Math.sin(Math.PI * row / (rows - 1));
  const accent = row % Math.round(rows / 5) === 0;
  return {
    opacity: (accent ? 0.31 : 0.14) + middle * (accent ? 0.56 : 0.39),
    width: accent ? 1.3 : 0.8
  };
}
