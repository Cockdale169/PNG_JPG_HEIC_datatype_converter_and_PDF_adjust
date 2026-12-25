import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const utils = require('../../core/utils.js');

test('formatSize formats bytes, KB, MB cleanly', () => {
  assert.equal(utils.formatSize(0), '0 B');
  assert.equal(utils.formatSize(-5), '0 B');
  assert.equal(utils.formatSize(512), '512 B');
  assert.equal(utils.formatSize(1024), '1.00 KB');
  assert.equal(utils.formatSize(1536), '1.50 KB');
  assert.equal(utils.formatSize(2 * 1048576), '2.00 MB');
});

test('escapeHtml escapes special HTML chars', () => {
  assert.equal(utils.escapeHtml('<script>"a&b"</script>'), '&lt;script&gt;&quot;a&amp;b&quot;&lt;/script&gt;');
});

test('uniqueFileName deduplicates case-insensitively', () => {
  const used = new Set();
  assert.equal(utils.uniqueFileName('photo', 'jpg', used), 'photo.jpg');
  assert.equal(utils.uniqueFileName('Photo', 'jpg', used), 'Photo_2.jpg');
  assert.equal(utils.uniqueFileName('photo', 'jpg', used), 'photo_2.jpg'.replace('_2', '_3'));
});

test('parsePageRanges parses ranges, single pages, reversed ranges and clamps to max', () => {
  assert.deepEqual(utils.parsePageRanges('1-3, 5, 10-8, 999', 10), [0, 1, 2, 4, 7, 8, 9]);
  assert.deepEqual(utils.parsePageRanges('1，3 2', 5), [0, 1, 2]);
  assert.deepEqual(utils.parsePageRanges('invalid', 10), []);
  assert.deepEqual(utils.parsePageRanges('1-5', 0), []);
});

test('getTargetBytes handles percentage, MB, KB and custom caps', () => {
  assert.equal(utils.getTargetBytes('none', 500000), null);
  assert.equal(utils.getTargetBytes('pct_50', 100000), 50000);
  assert.equal(utils.getTargetBytes('pct_10', 500), 1024);
  assert.equal(utils.getTargetBytes('kb_500', 999999), 500 * 1024);
  assert.equal(utils.getTargetBytes('mb_2', 999999), 2 * 1048576);
  assert.equal(utils.getTargetBytes('custom', 999999, '1.5'), 1.5 * 1048576);
});

test('computeResizeDims preserves ratio and respects modes', () => {
  assert.deepEqual(utils.computeResizeDims(4000, 2000, 'original'), { w: 4000, h: 2000 });
  assert.deepEqual(utils.computeResizeDims(4000, 2000, '1920'), { w: 1920, h: 960 });
  assert.deepEqual(utils.computeResizeDims(800, 600, '1920'), { w: 800, h: 600 });
  assert.deepEqual(utils.computeResizeDims(1000, 500, 'scale_50'), { w: 500, h: 250 });
  assert.deepEqual(utils.computeResizeDims(1000, 500, 'custom', 400, 400, true), { w: 400, h: 200 });
  assert.deepEqual(utils.computeResizeDims(1000, 500, 'custom', 400, 400, false), { w: 400, h: 400 });
});

test('getChunkRange calculates chunk windows safely', () => {
  assert.deepEqual(utils.getChunkRange(250, 100, 0), { start: 0, end: 100, idx: 0, maxIdx: 2 });
  assert.deepEqual(utils.getChunkRange(250, 100, 2), { start: 200, end: 250, idx: 2, maxIdx: 2 });
  assert.deepEqual(utils.getChunkRange(250, 100, 99), { start: 200, end: 250, idx: 2, maxIdx: 2 });
  assert.deepEqual(utils.getChunkRange(50, 0, 0), { start: 0, end: 50, idx: 0, maxIdx: 0 });
});

test('computeSplitChunks splits page count into every-N slices', () => {
  assert.deepEqual(utils.computeSplitChunks(5, 2), [{ start: 0, end: 2 }, { start: 2, end: 4 }, { start: 4, end: 5 }]);
  assert.deepEqual(utils.computeSplitChunks(3, 1), [{ start: 0, end: 1 }, { start: 1, end: 2 }, { start: 2, end: 3 }]);
  assert.deepEqual(utils.computeSplitChunks(0, 2), []);
});

test('computeCropBox trims percentage margins safely', () => {
  assert.deepEqual(utils.computeCropBox({ x: 0, y: 0, width: 200, height: 100 }, { top: 10, bottom: 10, left: 5, right: 5 }), {
    x: 10, y: 10, width: 180, height: 80
  });
  assert.deepEqual(utils.computeCropBox({ x: 0, y: 0, width: 200, height: 100 }, {}), {
    x: 0, y: 0, width: 200, height: 100
  });
});
