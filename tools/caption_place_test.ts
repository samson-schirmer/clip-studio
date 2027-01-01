import assert from 'node:assert/strict';
import {captionPlace, wrap, zones} from '../src/clip/layout.ts';

const TIKTOK = {left: 120, right: 780, top: 1060, bottom: 1244, width: 660};
const BASE = 58;
const MIN = BASE * 0.55;
const LH = 1.26;
const PILL_VERT_EM = 0.12;
const CHAR_W = 32;

const width = (s: string) => s.length * CHAR_W;

function lineWidth(words: string[]): number {
  return words.reduce((a, w) => a + width(w), 0) + Math.max(0, words.length - 1) * width(' ');
}

function pagesOf(words: string[], maxW: number) {
  const pages: {lines: string[][]; size: number}[] = [];
  let i = 0;
  while (i < words.length) {
    let n = 0, best: string[][] = [];
    for (let j = i; j < words.length; j++) {
      const trial = wrap(words.slice(i, j + 1), maxW, width);
      if (trial.length > 2) break;
      n = j - i + 1; best = trial;
    }
    if (n === 0) { n = 1; best = [[words[i]]]; }
    const widest = Math.max(...best.map(lineWidth));
    const size = Math.max(MIN, BASE * Math.min(1, maxW / widest));
    pages.push({lines: best, size});
    i += n;
  }
  return pages;
}

function blockBox(place: ReturnType<typeof captionPlace>, lines: number, size: number, frameH: number) {
  const lineH = Math.max(size * LH, size * (1 + PILL_VERT_EM));
  const height = lines * lineH;
  const bottom = place.bottom !== undefined ? frameH - place.bottom : NaN;
  return {left: place.left, right: place.left + place.width, top: bottom - height, bottom, height};
}

function assertInside(box: ReturnType<typeof blockBox>, label: string) {
  assert.ok(box.left >= TIKTOK.left && box.right <= TIKTOK.right, `${label} x ${box.left}-${box.right} outside ${TIKTOK.left}-${TIKTOK.right}`);
  assert.ok(box.top >= TIKTOK.top && box.bottom <= TIKTOK.bottom, `${label} y ${box.top}-${box.bottom} outside ${TIKTOK.top}-${TIKTOK.bottom}`);
}

const z = zones(1080, 1920, 'social');
const tiktok = captionPlace(z, 'lower', 'tiktok');
assert.equal(tiktok.left, TIKTOK.left);
assert.equal(tiktok.width, TIKTOK.width);
assert.equal(tiktok.maxW, TIKTOK.width);
assert.equal(tiktok.left + tiktok.width, TIKTOK.right);
assert.equal(1920 - (tiktok.bottom ?? 0), TIKTOK.bottom);

const exampleWords = ['I', 'thought', 'the', 'hard', 'part', 'was', 'starting'];
const examplePages = pagesOf(exampleWords, tiktok.maxW);
assert.equal(examplePages.length, 1);
assert.ok(examplePages[0].lines.length <= 2);
assertInside(blockBox(tiktok, examplePages[0].lines.length, examplePages[0].size, 1920), 'example');

const longWords = 'internationalization extraordinarily complicated circumstances surrounding the original announcement'.split(' ');
const longPages = pagesOf(longWords, tiktok.maxW);
assert.ok(longPages.length >= 2, 'long caption should break across pages or shrink inside 660 px');
for (const [i, page] of longPages.entries()) {
  assert.ok(page.lines.length <= 2, `long page ${i} has ${page.lines.length} lines`);
  assert.ok(page.size >= MIN - 1e-6, `long page ${i} shrank below 55%`);
  for (const line of page.lines) {
    const w = lineWidth(line) * (page.size / BASE);
    assert.ok(w <= tiktok.maxW + 0.5 || page.size === MIN, `long page ${i} line width ${w} exceeds ${tiktok.maxW}`);
  }
  assertInside(blockBox(tiktok, page.lines.length, page.size, 1920), `long page ${i}`);
}

assertInside(blockBox(tiktok, 2, BASE, 1920), 'two lines at base size');
assertInside(blockBox(tiktok, 2, MIN, 1920), 'two lines at min size');

const reels = captionPlace(z, 'lower', 'reels');
assert.equal(reels.left, 0);
assert.equal(reels.width, 1080);
assert.equal(reels.maxW, 1080 - 2 * z.side);
assert.equal(reels.bottom, 1920 - z.bottom + 64);

const plain = captionPlace(z, 'lower', null);
assert.equal(plain.maxW, reels.maxW);
assert.equal(plain.bottom, reels.bottom);

console.log('caption place tests passed');
console.log(JSON.stringify({
  tiktok,
  exampleLines: examplePages[0].lines.map(l => l.join(' ')),
  exampleBox: blockBox(tiktok, examplePages[0].lines.length, examplePages[0].size, 1920),
  longPageCount: longPages.length,
  longPages: longPages.map(p => ({size: p.size, lines: p.lines.map(l => l.join(' '))})),
}, null, 2));
