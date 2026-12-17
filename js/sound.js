// Small sound effects, made in the browser with Web Audio (no audio files, nothing to license or download).
// Each recipe only describes the sound: (audio context, output, start time, options).
const noiseCache = new WeakMap();
function noise(ctx) {
  if (!noiseCache.has(ctx)) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, buffer);
  }
  return noiseCache.get(ctx);
}

/**
 * Touching felt: a fingertip sliding over wool. Like a hand stroking a wool sweater: a quiet, soft "fff",
 * no sharp start, no clicks, no high scratch, no pitch.
 */
function touch(ctx, out, at, { length = 0.3, peak = 1, centre = 900 } = {}) {
  const source = ctx.createBufferSource();
  source.buffer = noise(ctx);
  const light = ctx.createBiquadFilter();
  light.type = 'highpass'; light.frequency.value = 400; // no heavy rumble
  const warm = ctx.createBiquadFilter();
  warm.type = 'lowpass'; warm.frequency.value = 2400; warm.Q.value = 0.3; // soft and woolly, no sharp hiss
  const body = ctx.createBiquadFilter();
  body.type = 'bandpass'; body.Q.value = 0.5;
  body.frequency.setValueAtTime(centre * 0.8, at);
  body.frequency.linearRampToValueAtTime(centre * 1.15, at + length); // the finger moves along
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + length * 0.5); // slow in…
  gain.gain.linearRampToValueAtTime(0, at + length);          // …slow out, so nothing ever clicks
  source.connect(light).connect(warm).connect(body).connect(gain).connect(out);
  source.start(at, Math.random() * 0.4);
  source.stop(at + length + 0.02);
}

const lastTouch = new WeakMap();

export const recipes = {
  /** A landmark is made: two small soft pats on a sweater. */
  build(ctx, out, at) {
    for (let i = 0; i < 2; i++) touch(ctx, out, at + i * 0.16, { length: 0.16, peak: 0.35, centre: 1000 });
  },
  /**
   * The globe turns: ONE gentle stroke over a sweater for each swipe.
   * The globe sends many ticks while it turns; only the first tick after a pause makes a sound.
   */
  tick(ctx, out, at, { strength = 0.5 } = {}) {
    const last = lastTouch.get(ctx) ?? -1;
    lastTouch.set(ctx, at);
    if (at - last < 0.45) return; // still the same swipe
    touch(ctx, out, at, { length: 0.42, peak: 0.22 + 0.15 * strength, centre: 1100 });
  },
  /** The pointer touches a landmark: one light brush over a sweater. */
  hover(ctx, out, at) {
    touch(ctx, out, at, { length: 0.32, peak: 0.25, centre: 1100 });
  },
  /** A landmark is chosen: a soft pat, then a slow stroke. */
  open(ctx, out, at) {
    touch(ctx, out, at, { length: 0.16, peak: 0.35, centre: 1000 });
    touch(ctx, out, at + 0.12, { length: 0.5, peak: 0.2, centre: 1200 });
  },
};

const KEY = 'sound-off';
let off = false;
try { off = !!localStorage.getItem(KEY); } catch { /* storage blocked */ }
let ctx, master;

export const isMuted = () => off;
export function setMuted(value) {
  off = value;
  if (master) master.gain.value = off ? 0 : 0.5;
  try { off ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

/** Only call this after the user has done something: browsers block sound before that. */
export function play(name, options) {
  if (off) return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    const start = () => recipes[name](ctx, master, ctx.currentTime + 0.01, options);
    if (ctx.state === 'running') start();
    else ctx.resume().then(start, () => {});
  } catch (err) { console.warn('sound', err); } // a missing sound should never break the app
}
