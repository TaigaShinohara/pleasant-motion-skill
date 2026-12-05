#!/usr/bin/env node
// Measure a real page's motion against the pleasant-motion-skill quality gates (Playwright).
//
//   node probe-motion.mjs <url|file.html> --trigger "#rand" --watch "#bar"
//   node probe-motion.mjs demo.html --trigger "[data-tab='2']" --watch "#pill" --interrupt "[data-tab='0']" --interrupt-after 80
//   node probe-motion.mjs demo.html --trigger "#rand" --watch "#bar" --reduced      # prefers-reduced-motion: reduce
//   node probe-motion.mjs demo.html --idle                                          # nothing should keep running
//
// Options: --duration 1500 (ms)  --root DIR (served as site root for local files)  --allow-bounce (reward/character motion)  --json
// Local files are served from an in-memory route, so ES-module imports work without a dev server.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : def; };
const flag = (name) => args.includes(name);
const target = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && !['--reduced', '--idle', '--json', '--allow-bounce'].includes(args[i - 1])));
if (!target) { console.error('usage: probe-motion.mjs <url|file.html> [--trigger SEL --watch SEL] [--idle] [--reduced] ...'); process.exit(2); }

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch { console.error('Playwright not found. Install it (npm i -D playwright) or run where it is preinstalled.'); process.exit(2); }

const LAYOUT_PROPS = /^(width|height|top|left|right|bottom|margin|padding|inset|flex|gap|font-size)/;
const MS = { daily: 400, overshootPct: 2, firstMove: 50, jumpPct: 35 };

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ reducedMotion: flag('--reduced') ? 'reduce' : 'no-preference', viewport: { width: 800, height: 700 } });
  const page = await ctx.newPage();

  // Serve local files under a fake origin so <script type=module> imports work.
  let url = target;
  if (!/^https?:\/\//.test(target)) {
    const file = path.resolve(target);
    let root = opt('--root');
    if (!root) { root = path.dirname(file); for (let d = root; d !== path.dirname(d); d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'SKILL.md'))) { root = d; break; } } }
    root = path.resolve(root);
    const mime = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
    await page.route('http://probe.local/**', (route) => {
      const p = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
      if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
      route.fulfill({ status: 200, contentType: mime[path.extname(p)] || 'application/octet-stream', body: fs.readFileSync(p) });
    });
    url = 'http://probe.local/' + path.relative(root, file).split(path.sep).join('/');
  }

  await page.addInitScript(() => {
    window.__raf = 0;
    const orig = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => { window.__raf++; return orig(cb); };
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(300);

  const report = { target, reducedMotion: flag('--reduced'), errors };

  if (flag('--idle')) {
    const r = await page.evaluate(async () => {
      const before = window.__raf; await new Promise((r) => setTimeout(r, 1000));
      return { rafCallsInIdleSecond: window.__raf - before, runningWebAnimations: document.getAnimations().filter((a) => a.playState === 'running').length };
    });
    Object.assign(report, { mode: 'idle', ...r, gate9_idleIsQuiet: r.rafCallsInIdleSecond <= 2 && r.runningWebAnimations === 0 });
    return finish(browser, report);
  }

  const trigger = opt('--trigger'), watch = opt('--watch');
  if (!trigger || !watch) { console.error('--trigger and --watch are required (or use --idle)'); process.exit(2); }
  const duration = Number(opt('--duration', 1500));
  const interrupt = opt('--interrupt'), interruptAfter = Number(opt('--interrupt-after', 0));

  const raw = await page.evaluate(async ({ trigger, watch, duration, interrupt, interruptAfter }) => {
    for (const [label, sel] of [['--watch', watch], ['--trigger', trigger], ['--interrupt', interrupt]]) {
      if (sel && !document.querySelector(sel)) throw new Error(`${label} selector matches nothing: ${sel}`);
    }
    const el = document.querySelector(watch);
    const touched = new Set(), props = new Set();
    const parse = (s) => Object.fromEntries((s || '').split(';').map((x) => x.split(/:(.+)/)).filter((p) => p[0].trim()).map((p) => [p[0].trim(), (p[1] || '').trim()]));
    const mo = new MutationObserver((ms) => ms.forEach((m) => {
      const a = parse(m.oldValue), b = parse(m.target.getAttribute('style'));
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) { props.add(k); touched.add(m.target); }
    }));
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'], attributeOldValue: true });

    const samples = [], webAnims = [];
    let interruptedAt = -1, triggered = false, t0 = 0;
    await new Promise((resolve) => {
      const tick = (now) => {
        if (!triggered) { triggered = true; t0 = now; document.querySelector(trigger).click(); }
        const t = now - t0;
        if (interrupt && interruptedAt < 0 && t >= interruptAfter) { interruptedAt = samples.length; document.querySelector(interrupt).click(); }
        const r = el.getBoundingClientRect();
        samples.push({ t, x: r.left, y: r.top, w: r.width, h: r.height, o: +getComputedStyle(el).opacity });
        webAnims.push(document.getAnimations().length);
        if (t < duration) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
    mo.disconnect();
    return { samples, interruptedAt, maxWebAnimations: Math.max(...webAnims), movingElements: touched.size, animatedProperties: [...props].filter((p) => p !== 'pointer-events') };
  }, { trigger, watch, duration, interrupt, interruptAfter });

  const channels = {};
  const tSeg = raw.interruptedAt > 0 ? raw.samples[raw.interruptedAt].t : 0; // measure from the last input
  for (const [name, key, eps] of [['x', 'x', 0.5], ['y', 'y', 0.5], ['width', 'w', 0.5], ['height', 'h', 0.5], ['opacity', 'o', 0.01]]) {
    // Geometry is only judged while the element is visible: an invisible element may reposition freely.
    const pts = raw.samples.filter((p) => key === 'o' || p.o > 0.02);
    if (pts.length < 3) continue;
    const s = pts.map((p) => p[key]);
    const excursion = Math.max(...s) - Math.min(...s);
    if (excursion < eps) continue; // did not move
    const segStart = Math.max(0, pts.findIndex((p) => p.t >= tSeg));
    const v0 = s[segStart], end = s[s.length - 1], travel = end - v0;
    const ref = Math.abs(travel) >= eps ? Math.abs(travel) : excursion;
    const dir = Math.sign(travel) || 1;
    const seg = s.slice(segStart);
    const over = Math.max(0, ...seg.map((v) => dir * (v - end))) / ref * 100;
    let settle = 0; seg.forEach((v, i) => { if (Math.abs(v - end) > 0.02 * ref) settle = pts[segStart + i].t - tSeg; });
    const firstIdx = seg.findIndex((v) => Math.abs(v - v0) > Math.max(eps / 2, 0.005 * ref));
    const scale = Math.max(excursion, Math.abs(travel));
    const jumps = s.slice(1).map((v, i) => Math.abs(v - s[i]));
    const accepted = raw.interruptedAt > 0 ? Math.abs(travel) >= eps : null; // did the element respond to the mid-flight input?
    channels[name] = {
      travel: +travel.toFixed(2), overshootPct: +over.toFixed(2), settle2Ms: Math.round(settle),
      firstMoveMs: firstIdx < 0 ? null : Math.round(pts[segStart + firstIdx].t - tSeg),
      maxFrameJumpPct: +(Math.max(...jumps) / scale * 100).toFixed(1),
      interruptAccepted: accepted,
    };
  }

  const layoutProps = raw.animatedProperties.filter((p) => LAYOUT_PROPS.test(p));
  const allow = flag('--allow-bounce');
  const checks = [];
  const chk = (gate, pass, detail) => checks.push({ gate, pass, detail });
  const list = Object.entries(channels);
  chk('moved', list.length > 0, list.length ? list.map(([k]) => k).join(',') : 'watched element did not move (check selectors)');
  if (!report.reducedMotion) {
    chk('3 immediate start (<=50ms)', list.every(([, c]) => c.firstMoveMs !== null && c.firstMoveMs <= MS.firstMove), list.map(([k, c]) => `${k}:${c.firstMoveMs}ms`).join(' '));
    chk('4 no bounce/ringing (<=2% overshoot)', allow || list.every(([, c]) => c.overshootPct <= MS.overshootPct), list.map(([k, c]) => `${k}:${c.overshootPct}%`).join(' '));
    chk('7 settles within 400ms of the last input (2% band)', allow || list.every(([, c]) => c.settle2Ms <= MS.daily), list.map(([k, c]) => `${k}:${c.settle2Ms}ms`).join(' '));
    if (interrupt) chk('5 mid-flight input is accepted (not blocked)', list.every(([, c]) => c.interruptAccepted !== false), list.map(([k, c]) => `${k}:${c.interruptAccepted}`).join(' '));
    chk('5 position stays continuous (no frame jump >35% of travel, incl. at the interrupt)', list.every(([, c]) => c.maxFrameJumpPct <= MS.jumpPct), list.map(([k, c]) => `${k}:${c.maxFrameJumpPct}%`).join(' '));
    chk('6 one meaning at a time (informational)', true, `${raw.movingElements} element(s) restyled, ${raw.maxWebAnimations} CSS/WAAPI animation(s) at peak`);
    chk('4b only compositor properties animated (transform/opacity)', layoutProps.length === 0, `animated: ${raw.animatedProperties.join(', ') || '(none via inline style; CSS animations not inspected)'}`);
  } else {
    chk('8 reduced motion: lands at once (<=50ms, no travel animation)', list.filter(([k]) => k !== 'opacity').every(([, c]) => c.settle2Ms <= 50), list.map(([k, c]) => `${k}:${c.settle2Ms}ms`).join(' '));
  }
  chk('no page errors', errors.length === 0, errors.join(' | ') || 'none');
  Object.assign(report, { mode: 'measure', channels, movingElements: raw.movingElements, maxWebAnimations: raw.maxWebAnimations, animatedProperties: raw.animatedProperties, checks });
  return finish(browser, report);
}

async function finish(browser, report) {
  await browser.close();
  if (flag('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`target: ${report.target}  mode: ${report.mode}${report.reducedMotion ? '  (prefers-reduced-motion)' : ''}`);
    if (report.mode === 'idle') {
      console.log(`${report.gate9_idleIsQuiet ? 'PASS' : 'FAIL'}  9 idle is quiet: rAF calls/s=${report.rafCallsInIdleSecond}, running animations=${report.runningWebAnimations}`);
    } else {
      for (const [k, c] of Object.entries(report.channels)) console.log(`  ${k.padEnd(7)} ${JSON.stringify(c)}`);
      for (const c of report.checks) console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.gate}  — ${c.detail}`);
    }
  }
  const failed = report.mode === 'idle' ? !report.gate9_idleIsQuiet : report.checks.some((c) => !c.pass);
  process.exit(failed ? 1 : 0);
}

const guard = setTimeout(() => { console.error('probe timed out'); process.exit(2); }, 60000);
guard.unref();
main().catch((e) => { console.error(String(e.message || e).split('\n')[0]); process.exit(2); });
