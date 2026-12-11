#!/usr/bin/env node
/**
 * Visual parity harness — U0 Auth row (M1).
 *
 * CI-gated (requires an Android emulator + a seeded backend + Playwright).
 * Not runnable in a bare sandbox — reported as not-run in .github/pr-body.md.
 *
 * Steps:
 *  1. Boot the PWA (`pnpm --filter @stackbluff/pwa dev` + seeded backend) and
 *     capture /login at 390×844 CSS px with Playwright, dumping computed
 *     styles for the title, panel, labels, inputs and CTA.
 *  2. Boot the Nitro app on the emulator (examples/auth-fixture.tsx entry,
 *     `bun run android`), capture `adb exec-out screencap -p`.
 *  3. Mask system bars and dynamic text regions on the Nitro capture.
 *  4. Pixel-diff (pixelmatch) — budget ≤ 1.5% mismatched pixels.
 *  5. Write docs/parity/u0-auth/report.json + screenshots.
 *
 * Exit 0 iff the diff budget is met. `--pwa-only` captures just the web side
 * (used to refresh the reference computed styles in docs/parity/u0-auth/).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname; // frontend/apps/mobile-nitro
const OUT_DIR = join(ROOT, 'docs', 'parity', 'u0-auth');
const VIEWPORT = { width: 390, height: 844 };
const DIFF_BUDGET_RATIO = 0.015;

mkdirSync(OUT_DIR, { recursive: true });

async function capturePwa() {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  await page.goto(process.env.PWA_URL ?? 'http://localhost:5173/login', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400); // fonts / framer-motion settle

  const computed = await page.evaluate(() => {
    const pick = (el) => {
      if (!el) return null;
      const s = getComputedStyle(el);
      return {
        background: s.background.slice(0, 160),
        color: s.color,
        fontFamily: s.fontFamily,
        fontSize: s.fontSize,
        fontWeight: s.fontWeight,
        lineHeight: s.lineHeight,
        letterSpacing: s.letterSpacing,
        padding: s.padding,
        borderRadius: s.borderRadius,
        border: s.border,
        boxShadow: s.boxShadow,
        backdropFilter: s.backdropFilter,
        opacity: s.opacity,
        transition: s.transition,
      };
    };
    const q = (sel) => pick(document.querySelector(sel));
    return {
      pageBackground: getComputedStyle(document.body).background.slice(0, 200),
      title: q('h1'),
      panel: q('[class*="backdrop-blur-2xl"]'),
      label: q('label'),
      input: q('input'),
      submit: q('button[type="submit"]'),
      link: q('a[href="/forgot-password"]'),
    };
  });
  await page.screenshot({ path: join(OUT_DIR, 'pwa-login-390x844.png') });
  writeFileSync(join(OUT_DIR, 'pwa-computed-styles.json'), JSON.stringify(computed, null, 2));
  await browser.close();
  return computed;
}

async function captureNitro() {
  const { execSync } = await import('node:child_process');
  // examples/auth-fixture.tsx must be the registered entry (see its header).
  execSync('adb wait-for-device', { stdio: 'inherit' });
  const png = execSync('adb exec-out screencap -p');
  writeFileSync(join(OUT_DIR, 'nitro-login-390x844.png'), png);
  return join(OUT_DIR, 'nitro-login-390x844.png');
}

async function diff() {
  const { PNG } = await import('pngjs');
  const pixelmatch = (await import('pixelmatch')).default;
  const web = PNG.sync.read(readFileSync(join(OUT_DIR, 'pwa-login-390x844.png')));
  const native = PNG.sync.read(readFileSync(join(OUT_DIR, 'nitro-login-390x844.png')));
  const { width, height } = web;
  const mask = { topBar: 32, bottomBar: 24, textRegions: [[0, 90, width, 130]] };
  const out = new PNG({ width, height });
  const mismatched = pixelmatch(
    stripBars(web, mask), stripBars(native, mask), out.data, width, height, { threshold: 0.1 },
  );
  const ratio = mismatched / (width * height);
  const report = {
    viewport: VIEWPORT,
    diffBudget: DIFF_BUDGET_RATIO,
    mismatchedPixels: mismatched,
    mismatchRatio: Number(ratio.toFixed(4)),
    masked: mask,
    pass: ratio <= DIFF_BUDGET_RATIO,
  };
  writeFileSync(join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  writeFileSync(join(OUT_DIR, 'diff.png'), PNG.sync.write(out));
  return report;
}

function stripBars(png, mask) {
  for (let y = 0; y < mask.topBar; y++) fillRow(png, y);
  for (let y = png.height - mask.bottomBar; y < png.height; y++) fillRow(png, y);
  return png;
}
function fillRow(png, y) {
  for (let x = 0; x < png.width; x++) {
    const i = (png.width * y + x) << 2;
    png.data[i] = 128; png.data[i + 1] = 128; png.data[i + 2] = 128;
  }
}

const mode = process.argv[2];
if (mode === '--pwa-only') {
  const computed = await capturePwa();
  console.log(JSON.stringify(computed, null, 2));
} else {
  await capturePwa();
  await captureNitro();
  const report = await diff();
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
}
