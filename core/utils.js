/* QuC Core Utilities — Zero-build UMD (Browser globalThis.QuC.utils + Node CommonJS) */
(function (root) {
  'use strict';

  function formatSize(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const i = Math.min(3, Math.floor(Math.log(bytes) / Math.log(1024)));
    return (bytes / Math.pow(1024, i)).toFixed(i ? 2 : 0) + ' ' + ['B', 'KB', 'MB', 'GB'][i];
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function dataUrlToU8(dataUrl) {
    const bin = atob(dataUrl.split(',')[1]);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function uniqueFileName(stem, ext, usedSet) {
    const safeStem = stem || 'file';
    let name = `${safeStem}.${ext}`;
    let k = 1;
    while (usedSet.has(name.toLowerCase())) {
      name = `${safeStem}_${++k}.${ext}`;
    }
    usedSet.add(name.toLowerCase());
    return name;
  }

  function parsePageRanges(str, max) {
    const set = new Set();
    if (!max || max < 1) return [];
    for (const part of String(str || '').split(/[,，\s]+/).filter(Boolean)) {
      const m = part.match(/^(\d+)(?:-(\d+))?$/);
      if (!m) continue;
      let a = +m[1];
      let b = m[2] ? +m[2] : a;
      if (a > b) [a, b] = [b, a];
      for (let i = Math.max(1, a); i <= Math.min(max, b); i++) set.add(i - 1);
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  function getTargetBytes(mode, origSize, customMb) {
    if (!mode || mode === 'none') return null;
    if (mode.startsWith('pct_')) return Math.max(1024, origSize * parseInt(mode.slice(4), 10) / 100);
    if (mode.startsWith('mb_')) return parseInt(mode.slice(3), 10) * 1048576;
    if (mode.startsWith('kb_')) return parseInt(mode.slice(3), 10) * 1024;
    if (mode === 'custom') return Math.max(10240, (parseFloat(customMb) || 1) * 1048576);
    return null;
  }

  function computeResizeDims(origW, origH, resizeMode, customW, customH, lockRatio) {
    let w = origW;
    let h = origH;
    if (resizeMode === 'custom' && customW && customH) {
      if (lockRatio) {
        const f = Math.min(customW / w, customH / h);
        w = Math.max(1, Math.round(w * f));
        h = Math.max(1, Math.round(h * f));
      } else {
        w = Math.max(1, Math.round(customW));
        h = Math.max(1, Math.round(customH));
      }
    } else if (resizeMode === 'custom' && customW) {
      h = Math.max(1, Math.round((h * customW) / w));
      w = Math.max(1, Math.round(customW));
    } else if (resizeMode === 'scale_75') {
      w = Math.max(1, Math.round(w * 0.75));
      h = Math.max(1, Math.round(h * 0.75));
    } else if (resizeMode === 'scale_50') {
      w = Math.max(1, Math.round(w * 0.5));
      h = Math.max(1, Math.round(h * 0.5));
    } else if (resizeMode && resizeMode !== 'original') {
      const mw = parseInt(resizeMode, 10);
      if (mw > 0 && w > mw) {
        h = Math.max(1, Math.round((h * mw) / w));
        w = mw;
      }
    }
    return { w, h };
  }

  function getChunkRange(total, chunkSize, chunkIdx) {
    if (!chunkSize || total <= chunkSize) return { start: 0, end: total, idx: 0, maxIdx: 0 };
    const maxIdx = Math.max(0, Math.ceil(total / chunkSize) - 1);
    const idx = Math.max(0, Math.min(chunkIdx, maxIdx));
    const start = idx * chunkSize;
    return { start, end: Math.min(total, start + chunkSize), idx, maxIdx };
  }

  function mimeToExt(mime) {
    return String(mime || 'image/jpeg').split('/')[1].replace('jpeg', 'jpg');
  }

  function computeSplitChunks(total, everyN) {
    const n = Math.max(1, parseInt(everyN, 10) || 1);
    if (!total || total < 1) return [];
    const chunks = [];
    for (let start = 0; start < total; start += n) {
      chunks.push({ start, end: Math.min(total, start + n) });
    }
    return chunks;
  }

  function computeCropBox(box, margins) {
    const clamp = v => Math.max(0, Math.min(45, parseFloat(v) || 0)) / 100;
    const round2 = v => Math.round(v * 100) / 100;
    const t = clamp(margins?.top);
    const r = clamp(margins?.right);
    const b = clamp(margins?.bottom);
    const l = clamp(margins?.left);
    const nx = round2(box.x + box.width * l);
    const ny = round2(box.y + box.height * b);
    const nw = Math.max(10, round2(box.width * (1 - l - r)));
    const nh = Math.max(10, round2(box.height * (1 - t - b)));
    return { x: nx, y: ny, width: nw, height: nh };
  }

  const api = {
    formatSize,
    escapeHtml,
    dataUrlToU8,
    uniqueFileName,
    parsePageRanges,
    getTargetBytes,
    computeResizeDims,
    getChunkRange,
    mimeToExt,
    computeSplitChunks,
    computeCropBox
  };

  root.QuC = root.QuC || {};
  root.QuC.utils = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
