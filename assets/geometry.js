// A swept tube around a (2, 3) torus knot. Both renderers use the same surface.
const TAU = 2 * Math.PI;

function normalize(x, y, z) {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

export function makeSurface(rings, sides) {
  const vertices = [];
  const faces = [];
  for (let i = 0; i < rings; i++) {
    const t = TAU * i / rings;
    const radial = 1 + 0.49 * Math.cos(3 * t);
    const dr = -1.47 * Math.sin(3 * t);
    const c = Math.cos(2 * t), s = Math.sin(2 * t);
    const [tx, ty, tz] = normalize(dr * c - 2 * radial * s, dr * s + 2 * radial * c, 1.56 * Math.cos(3 * t));
    const [bx, by, bz] = normalize(-ty, tx, 0);
    // Cross the tangent with its horizontal perpendicular to complete the frame.
    const ax = -tz * by, ay = tz * bx, az = tx * by - ty * bx;
    const radius = 0.224 + 0.048 * Math.cos(3 * t + 0.8);
    for (let j = 0; j < sides; j++) {
      const v = TAU * j / sides + 2 * t;
      const cos = Math.cos(v), sin = Math.sin(v);
      const nx = bx * cos + ax * sin, ny = by * cos + ay * sin, nz = bz * cos + az * sin;
      vertices.push({x: radial * c + radius * nx, y: radial * s + radius * ny, z: 0.52 * Math.sin(3 * t) + radius * nz,
        nx, ny, nz, t});
      const a = i * sides + j, b = ((i + 1) % rings) * sides + j;
      const c1 = ((i + 1) % rings) * sides + (j + 1) % sides;
      const d = i * sides + (j + 1) % sides;
      const seed = Math.sin(i * 17.7 + j * 71.3) * 5431.6;
      faces.push({a, b, c:c1, d, i, j, seed:seed - Math.floor(seed)});
    }
  }
  return {vertices, faces};
}

export function projectSurface(mesh, out, time, scale, cx, cy, pointer, scroll) {
  const yaw = -0.38 + 0.12 * Math.sin(time * 0.12) + pointer.x * 0.12 + scroll * 0.32;
  const pitch = 0.78 + 0.045 * Math.sin(time * 0.16) + pointer.y * 0.12 - scroll * 0.10;
  const roll = -0.44 + 0.04 * Math.sin(time * 0.175) - scroll * 0.08;
  const sy = Math.sin(yaw), cyaw = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const sr = Math.sin(roll), cr = Math.cos(roll);
  for (let k = 0; k < mesh.vertices.length; k++) {
    const v = mesh.vertices[k], p = out[k];
    const breathe = 0.022 * Math.sin(3 * v.t - time * 0.56);
    const x = v.x + v.nx * breathe, y = v.y + v.ny * breathe, z = v.z + v.nz * breathe;
    const u = x * cyaw - y * sy, v1 = x * sy + y * cyaw;
    p.z = v1 * sp + z * cp;
    const h = v1 * cp - z * sp;
    const perspective = scale / (1 - p.z * 0.075);
    p.x = cx + (u * cr - h * sr) * perspective;
    p.y = cy + (u * sr + h * cr) * perspective;
    const normalY = v.nx * sy + v.ny * cyaw;
    p.front = normalY * sp + v.nz * cp;
    const normalX = v.nx * cyaw - v.ny * sy;
    p.light = Math.max(0, -0.44 * normalX - 0.56 * (normalY * cp - v.nz * sp) + 0.7 * p.front);
  }
  for (const face of mesh.faces) face.depth = out[face.a].z + out[face.c].z;
  mesh.faces.sort((a, b) => a.depth - b.depth);
}

export function ink(light, depth) {
  const t = Math.max(0, Math.min(1, 0.1 + 0.58 * light + 0.22 * (depth / 3 + 0.5)));
  return Math.min(15, Math.floor(t * 16));
}

export const colors = Array.from({length:16}, (_, i) => {
  const k = i / 15;
  const mix = (low, high) => Math.round(low + (high - low) * k);
  return {
    fill: 'rgb(' + [mix(7,24),mix(20,74),mix(39,117)] + ')',
    wire: 'rgb(' + [mix(19,123),mix(49,205),mix(84,242)] + ')',
    dust: 'rgb(' + [mix(49,208),mix(98,241),mix(152,255)] + ')'
  };
});
