#!/usr/bin/env node
// Self-checks for assets/spring.mjs and scripts/spring-metrics.mjs. Run: node scripts/test-spring.mjs
import assert from 'node:assert/strict';
import { stepSpring, createSpring, SPRING } from '../assets/spring.mjs';
import { analyze, convert } from './spring-metrics.mjs';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok -', name); };
const run = (w, z, T, steps, x0 = 0, v0 = 0, target = 1) => {
  let x = x0, v = v0; const o = {};
  for (let i = 0; i < steps; i++) { stepSpring(x, v, target, w, z, T / steps, o); x = o.x; v = o.v; }
  return { x, v };
};

ok('frame-rate independence (30/60/240/1000 fps) for all three regimes', () => {
  for (const [w, z] of [[22, 0.8], [32, 1], [20, 1.6], [17, 0.58]]) {
    const ref = run(w, z, 0.3, 1);
    for (const steps of [9, 18, 72, 300]) {
      const r = run(w, z, 0.3, steps);
      assert.ok(Math.abs(r.x - ref.x) < 1e-9 && Math.abs(r.v - ref.v) < 1e-7, `w=${w} z=${z} steps=${steps}`);
    }
  }
});

ok('matches a fine semi-implicit Euler reference (independent check)', () => {
  for (const [w, z] of [[22, 0.8], [32, 1], [20, 1.6]]) {
    let x = 0, v = 0; const dt = 1e-5;
    for (let i = 0; i < 0.25 / dt; i++) { v += (-w * w * (x - 1) - 2 * z * w * v) * dt; x += v * dt; }
    const r = run(w, z, 0.25, 1);
    assert.ok(Math.abs(r.x - x) < 2e-3, `w=${w} z=${z}: ${r.x} vs ${x}`);
  }
});

ok('continuous across regimes at z = 1 (no jump just below/above)', () => {
  const a = run(22, 1 - 1e-7, 0.2, 1), b = run(22, 1, 0.2, 1), c = run(22, 1 + 1e-7, 0.2, 1);
  assert.ok(Math.abs(a.x - b.x) < 1e-5 && Math.abs(c.x - b.x) < 1e-5);
});

ok('interruption carries position and velocity (no jump on retarget)', () => {
  const s = createSpring(0, SPRING.snappy);
  s.target = 100;
  for (let i = 0; i < 6; i++) s.step(1 / 60);
  const x = s.value, v = s.velocity;
  s.target = 0; // interrupt mid-flight
  assert.equal(s.value, x); assert.equal(s.velocity, v);
  s.step(1 / 240);
  assert.ok(Math.abs(s.value - x) < Math.abs(v) / 240 + 1e-6 + Math.abs(x) * 0.2, 'continuous');
});

ok('rests exactly on target and reports not-moving', () => {
  const s = createSpring(0, { ...SPRING.snappy, precision: 0.5 }); s.target = 300;
  let moving = true, frames = 0;
  while (moving && frames < 600) { moving = s.step(1 / 60); frames++; }
  assert.equal(s.value, 300); assert.equal(s.velocity, 0); assert.ok(frames < 120);
});

ok('invalid parameters are rejected, bad dt is a no-op', () => {
  assert.throws(() => createSpring(0, { w: 0, z: 0.8 }), RangeError);
  assert.throws(() => createSpring(0, { w: 22, z: -1 }), RangeError);
  const s = createSpring(0); s.target = 1;
  for (const dt of [0, -1, NaN, Infinity]) { assert.equal(s.step(dt), true); assert.equal(s.value, 0); }
});

ok('token metrics: every daily spring settles within 400ms (2% band) and respects overshoot budget', () => {
  for (const name of ['snappy', 'soft', 'firm']) {
    const m = analyze(SPRING[name].w, SPRING[name].z);
    assert.ok(m.settle2Ms <= 400, `${name} settle2=${m.settle2Ms}`);
    assert.ok(m.overshootPct <= 2, `${name} overshoot=${m.overshootPct}`);
    assert.ok(m.secondPeakPct < 0.5, `${name} second peak=${m.secondPeakPct}`);
  }
  assert.ok(analyze(SPRING.bouncy.w, SPRING.bouncy.z).overshootPct > 5, 'bouncy is meant to bounce');
});

ok('platform conversions', () => {
  const c = convert(22, 0.8);
  assert.equal(c.composeStiffness, 484); assert.equal(c.flutterDamping, 35.2); assert.equal(c.swiftUIResponse, 0.286);
});

console.log(`\n${n} checks passed`);
