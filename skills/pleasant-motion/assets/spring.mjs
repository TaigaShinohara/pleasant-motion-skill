// Closed-form damped spring + a single-rAF driver. Zero dependencies (ES module).
//
// The closed-form step (stepSpring) follows the standard analytic solution of the
// damped harmonic oscillator (underdamped / critically damped / overdamped), the same
// formulation used by Fluid's @usefluid/motion (MIT, Copyright (c) 2026 Willian
// Figueiredo, https://github.com/useFluid/fluidui). See THIRD_PARTY_NOTICES.md at the
// repository root for the full notice; keep it together with this file if you copy it.

const CRITICAL_EPS = 1e-9;

/**
 * Advance a spring analytically by dt seconds (unit mass; w = natural frequency in
 * rad/s, z = damping ratio). Frame-rate independent: the result for a given total
 * time does not depend on how it is split into steps.
 * Writes into `out` (default: new object) to avoid per-frame allocation.
 */
export function stepSpring(x, v, target, w, z, dt, out = {}) {
  const d = x - target;
  if (z < 1 - CRITICAL_EPS) {
    const wd = w * Math.sqrt(1 - z * z);
    const e = Math.exp(-z * w * dt);
    const c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    const b = (v + z * w * d) / wd;
    out.x = target + e * (d * c + b * s);
    out.v = e * (v * c - ((z * w * v + w * w * d) / wd) * s);
  } else if (z <= 1 + CRITICAL_EPS) {
    const e = Math.exp(-w * dt);
    const b = v + w * d;
    out.x = target + e * (d + b * dt);
    out.v = e * (v - w * b * dt);
  } else {
    const k = w * Math.sqrt(z * z - 1);
    const r1 = -z * w + k, r2 = -z * w - k;
    const a = (v - r2 * d) / (r1 - r2), b = d - a;
    const e1 = Math.exp(r1 * dt), e2 = Math.exp(r2 * dt);
    out.x = target + a * e1 + b * e2;
    out.v = a * r1 * e1 + b * r2 * e2;
  }
  return out;
}

/** Motion tokens (see SKILL.md). w in rad/s, z = damping ratio. */
export const SPRING = Object.freeze({
  snappy: { w: 22, z: 0.8 },
  soft: { w: 13, z: 0.86 },
  firm: { w: 32, z: 1.0 },
  bouncy: { w: 17, z: 0.58 }, // rewards / characters only
});

/**
 * One spring per value. Change `target` freely; position AND velocity carry over,
 * which is what makes interruption feel continuous.
 * `precision` is expressed in the value's own units: pass e.g. 0.5 for pixels (rest when
 * within half a pixel), 0.001 for opacity/scale. Defaults suit 0..1-ish values.
 */
export function createSpring(initial, { w = 22, z = 0.8, precision = 0.001 } = {}) {
  if (!(w > 0) || !(z >= 0) || !Number.isFinite(w) || !Number.isFinite(z)) {
    throw new RangeError(`createSpring: need w > 0 and z >= 0 (got w=${w}, z=${z})`);
  }
  const vPrecision = precision * 10; // velocity threshold, units/second
  const tmp = {};
  const s = {
    value: initial,
    velocity: 0,
    target: initial,
    /** Returns true while still moving. */
    step(dt) {
      if (!(dt > 0) || !Number.isFinite(dt)) return s.value !== s.target;
      stepSpring(s.value, s.velocity, s.target, w, z, dt, tmp);
      s.value = tmp.x;
      s.velocity = tmp.v;
      if (Math.abs(s.value - s.target) < precision && Math.abs(s.velocity) < vPrecision) {
        s.value = s.target;
        s.velocity = 0;
        return false;
      }
      return true;
    },
    /** Jump to a value with no animation (reduced motion, first paint). */
    snap(value = s.target) {
      s.value = s.target = value;
      s.velocity = 0;
    },
  };
  return s;
}

/**
 * One requestAnimationFrame loop for all springs. It idles (no rAF scheduled) when every
 * spring is at rest, pauses while the page is hidden, and snaps to the target when the
 * user prefers reduced motion. `onFrame` runs after each step: write your styles there.
 */
export function createMotionLoop(onFrame, { maxDt = 1 / 20 } = {}) {
  const springs = new Set();
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let raf = 0, last = 0;

  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, maxDt); // clamp after tab switches / long frames
    last = now;
    let moving = false;
    for (const sp of springs) {
      if (mq && mq.matches) { sp.snap(); } else if (sp.step(dt)) { moving = true; }
    }
    onFrame();
    if (moving) raf = requestAnimationFrame(frame);
  }

  function wake() {
    if (raf || (typeof document !== 'undefined' && document.hidden)) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  if (typeof document !== 'undefined') {
    // rAF already pauses in hidden tabs; this makes the restart explicit and resets dt.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (raf) cancelAnimationFrame(raf), (raf = 0); }
      else wake();
    });
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', wake);

  return {
    add(spring) { springs.add(spring); return spring; },
    remove(spring) { springs.delete(spring); },
    /** Call after changing any spring's target. */
    wake,
    get running() { return raf !== 0; },
  };
}
