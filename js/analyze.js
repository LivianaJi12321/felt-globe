// Looks at a tiny copy of the photo and decides which brick "floor" it becomes.
// Runs in the browser, no model download. Replace the inside later for smarter recognition.
const LEGO = ['#d9503f', '#e8943a', '#f2c85b', '#a9d176', '#5f9a55', '#4fa9c6', '#4a86b8',
  '#8b6bb0', '#d9647c', '#e8dfc8', '#a7784a', '#f5f3ec', '#a9aeae', '#3f5f5a'];
const LEGO_RGB = LEGO.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));

function snap(r, g, b) {
  let best = 0, bestD = Infinity;
  LEGO_RGB.forEach(([R, G, B], i) => {
    const d = (R - r) ** 2 + (G - g) ** 2 + (B - b) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  });
  return LEGO[best];
}

export function analyze(bitmap) {
  const S = 48, N = S * S;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, S, S);
  const d = ctx.getImageData(0, 0, S, S).data;

  const c = { sky: 0, water: 0, green: 0, sand: 0, warm: 0, snow: 0 };
  const lum = new Float32Array(N), bins = new Map();
  let bright = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b), v = max / 255, s = max ? (max - min) / max : 0;
    let h = 0;
    if (max !== min) {
      const k = max - min;
      h = (max === r ? ((g - b) / k + 6) % 6 : max === g ? (b - r) / k + 2 : (r - g) / k + 4) * 60;
    }
    lum[y * S + x] = 0.299 * r + 0.587 * g + 0.114 * b;
    bright += v;
    if (s > 0.15 && h > 170 && h < 260 && v > 0.35) (y < S / 2 ? c.sky++ : c.water++);
    else if (s > 0.2 && h > 70 && h < 165 && v > 0.2) c.green++;
    else if (s > 0.25 && h > 35 && h < 60 && v > 0.55) c.sand++;
    else if (s > 0.25 && (h < 35 || h > 330) && v > 0.3) c.warm++;
    else if (s < 0.15 && v > 0.6) c.snow++;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bin = bins.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    bin.n++; bin.r += r; bin.g += g; bin.b += b;
    bins.set(key, bin);
  }
  for (const k in c) c[k] /= N;
  const meanV = bright / N;

  // straight vertical lines (towers, buildings) vs horizontal ones
  let vert = 0, horiz = 0;
  for (let y = 0; y < S - 1; y++) for (let x = 0; x < S - 1; x++) {
    vert += Math.abs(lum[y * S + x + 1] - lum[y * S + x]);
    horiz += Math.abs(lum[(y + 1) * S + x] - lum[y * S + x]);
  }
  const lines = Math.max(0, vert / (horiz + 1) - 1);
  const portrait = bitmap.height > bitmap.width * 1.15 ? 0.25 : 0;

  const score = {
    house: 0.35,
    tree: c.green * 2.2,
    lighthouse: c.water * 2.2 + c.sky * 0.6,
    beach: c.sand * 2.4,
    mountain: c.snow * 1.6,
    cafe: c.warm * 2 - c.sky * 1.5,
    tower: lines * 0.5 * (c.sky > 0.1 ? 1.3 : 0.6) + portrait,
    night: Math.max(0, 0.3 - meanV) * 6,
  };
  const kind = Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];

  const palette = [];
  for (const bin of [...bins.values()].sort((a, b) => b.n - a.n)) {
    const colour = snap(bin.r / bin.n, bin.g / bin.n, bin.b / bin.n);
    if (!palette.includes(colour)) palette.push(colour);
    if (palette.length === 3) break;
  }
  const spare = ['#e8dfc8', '#a9aeae', '#f5f3ec'];
  while (palette.length < 3) palette.push(spare[palette.length]);
  return { kind, palette };
}
