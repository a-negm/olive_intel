import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8');

function tokens(block) {
  return Object.fromEntries(
    [...block.matchAll(/--c-([\w-]+):\s*(\d+) (\d+) (\d+);/g)].map(([, name, r, g, b]) => [name, [+r, +g, +b]]),
  );
}

const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const themes = { light: tokens(css.slice(0, darkStart)), dark: tokens(css.slice(darkStart)) };

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const blend = (top, under, alpha) => top.map((v, i) => v * alpha + under[i] * (1 - alpha));

test('light and dark define the same colour tokens', () => {
  assert.ok(Object.keys(themes.light).length > 0);
  assert.deepEqual(Object.keys(themes.light), Object.keys(themes.dark));
});

for (const [name, t] of Object.entries(themes)) {
  test(`${name}: text meets 4.5:1 on every background`, () => {
    for (const text of ['ink', 'body', 'quiet', 'faint', 'brand', 'up', 'down', 'warn']) {
      for (const bg of ['page', 'surface', 'field', 'raised']) {
        const ratio = contrast(t[text], t[bg]);
        assert.ok(ratio >= 4.5, `${text} on ${bg}: ${ratio.toFixed(2)}`);
      }
    }
    for (const tone of ['brand', 'up', 'down', 'warn']) {
      for (const bg of ['page', 'surface']) {
        const ratio = contrast(t[tone], blend(t[`${tone}-fill`], t[bg], 0.15));
        assert.ok(ratio >= 4.5, `${tone} tag on ${bg}: ${ratio.toFixed(2)}`);
      }
    }
  });

  test(`${name}: control borders and chart marks meet 3:1`, () => {
    for (const mark of ['control', 'brand-fill', 'chart-current', 'chart-prior', 'up', 'down', 'quiet']) {
      const ratio = contrast(t[mark], t.surface);
      assert.ok(ratio >= 3, `${mark} on surface: ${ratio.toFixed(2)}`);
    }
    assert.ok(contrast(t['chart-current'], t['chart-prior']) >= 3, 'the two bar colours are distinct');
  });
}

test('components use theme tokens, not fixed colours', () => {
  const files = ['./App.jsx'];
  for (const dir of ['./components/dashboard/', './components/grove/']) {
    for (const file of readdirSync(new URL(dir, import.meta.url))) if (file.endsWith('.jsx')) files.push(dir + file);
  }
  for (const file of files) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    const fixed = source.match(/\b(?:bg|text|border|ring|decoration)-(?:zinc|gray|amber|red|green|orange)-\d+|['"]#[0-9a-fA-F]{6}['"]/);
    assert.equal(fixed, null, `${file} uses ${fixed?.[0]}`);
  }
});
