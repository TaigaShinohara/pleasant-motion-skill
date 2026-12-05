#!/usr/bin/env node
// Spring metrics, platform conversions and CSS linear() easing generator. No dependencies.
//
//   node spring-metrics.mjs --presets            table for all tokens
//   node spring-metrics.mjs 22 0.8               one spring (w z)
//   node spring-metrics.mjs 22 0.8 --css-linear  also print a CSS linear() easing
//   node spring-metrics.mjs --json               machine-readable (all presets)
import { stepSpring, SPRING } from '../assets/spring.mjs';

/** Step response from 0 to 1 sampled at fixed dt (analytic, so dt does not affect accuracy). */
export function analyze(w, z, { dt = 1 / 1000, horizon = 5, band = 0.02 } = {}) {
  let x = 0, v = 0, peak = 0, settle = 0, lastBand = 0;
  const out = {};
  const peaks = []; // successive local maxima/minima of the error, for ringing detection
  let prevErr = -1, prevDir = 0;
  for (let i = 1; i <= horizon / dt; i++) {
    stepSpring(x, v, 1, w, z, dt, out);
    x = out.x; v = out.v;
    const t = i * dt;
    peak = Math.max(peak, x);
    if (Math.abs(x - 1) > band) settle = t;
    if (Math.abs(x - 1) > 0.001) lastBand = t;
    const err = x - 1;
    const dir = Math.sign(err - prevErr);
    if (prevDir !== 0 && dir !== 0 && dir !== prevDir) peaks.push(Math.abs(prevErr));
    if (dir !== 0) prevDir = dir;
    prevErr = err;
  }
  const overshoot = Math.max(0, peak - 1);
  // Second extremum of the error = first "bounce back" after the overshoot.
  const second = peaks.length > 1 ? peaks[1] : 0;
  return {
    w, z,
    overshootPct: +(overshoot * 100).toFixed(2),
    secondPeakPct: +(second * 100).toFixed(3),
    settle2Ms: Math.round(settle * 1000),     // last time |error| > 2%  (the number SKILL.md budgets)
    settle01Ms: Math.round(lastBand * 1000),  // last time |error| > 0.1% (visually at rest)
  };
}

/** Unit mass. Compose/Android stiffness = w^2; Flutter damping = 2*z*w; SwiftUI response = 2*pi/w. */
export function convert(w, z) {
  return {
    composeStiffness: +(w * w).toFixed(1),
    composeDampingRatio: z,
    flutterStiffness: +(w * w).toFixed(1),
    flutterDamping: +(2 * z * w).toFixed(2),
    swiftUIResponse: +((2 * Math.PI) / w).toFixed(3),
    swiftUIDampingFraction: z,
  };
}

/**
 * CSS linear() easing that approximates the spring step response over its settle time.
 * Returns { duration (ms), easing }. Note: CSS cannot carry velocity across an interruption.
 */
export function cssLinear(w, z, { points = 40 } = {}) {
  const { settle01Ms } = analyze(w, z);
  const T = settle01Ms / 1000;
  const out = {};
  let x = 0, v = 0;
  const samples = [0];
  const dt = T / (points - 1);
  for (let i = 1; i < points; i++) {
    stepSpring(x, v, 1, w, z, dt, out); x = out.x; v = out.v;
    samples.push(+x.toFixed(4));
  }
  samples[samples.length - 1] = 1;
  return { duration: Math.round(T * 1000), easing: `linear(${samples.join(', ')})` };
}

function table(rows) {
  const cols = Object.keys(rows[0]);
  const wd = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c]).length)));
  const line = (r) => cols.map((c, i) => String(r[c]).padEnd(wd[i])).join('  ');
  return [line(Object.fromEntries(cols.map((c) => [c, c]))), ...rows.map(line)].join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const nums = args.filter((a) => !a.startsWith('--')).map(Number);
  const flag = (f) => args.includes(f);
  if (flag('--json')) {
    console.log(JSON.stringify(Object.fromEntries(Object.entries(SPRING).map(([n, { w, z }]) => [n, { ...analyze(w, z), ...convert(w, z) }])), null, 2));
  } else if (nums.length >= 2) {
    const [w, z] = nums;
    if (!(w > 0) || !(z >= 0)) { console.error('need w > 0 and z >= 0'); process.exit(2); }
    console.log(table([{ ...analyze(w, z), ...convert(w, z) }]));
    if (flag('--css-linear')) { const c = cssLinear(w, z); console.log(`\nduration: ${c.duration}ms\neasing: ${c.easing}`); }
  } else {
    console.log(table(Object.entries(SPRING).map(([name, { w, z }]) => ({ name, ...analyze(w, z), ...convert(w, z) }))));
  }
}
