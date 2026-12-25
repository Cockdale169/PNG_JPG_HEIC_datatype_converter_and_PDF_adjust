/* QuC Core PDF Engine — Load, Thumbnails, Batch Export, Split, Watermark, Page Numbers, Crop, Sign, Metadata Strip, Text Extract, Compress */
(function (root) {
  'use strict';

  function initPdfWorker(workerSrc = 'vendor/pdf.worker.min.js') {
    if (typeof root.pdfjsLib !== 'undefined') {
      root.pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
    }
  }

  async function loadPdfDocument(file) {
    const data = new Uint8Array(await file.arrayBuffer());
    return root.pdfjsLib.getDocument({ data }).promise;
  }

  async function renderThumbCanvas(page, extraRot, targetWidth = 220) {
    const rot = ((page.rotate || 0) + (extraRot || 0)) % 360;
    const base = page.getViewport({ scale: 1, rotation: rot });
    const vp = page.getViewport({ scale: targetWidth / Math.max(base.width, 1), rotation: rot });
    const c = document.createElement('canvas');
    c.width = Math.floor(vp.width);
    c.height = Math.floor(vp.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return c;
  }

  function renderTextToPngBytes(text, opts = {}) {
    const { fontSize = 36, color = '#444444', bold = true, padding = 14 } = opts;
    const scale = 2;
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const font = `${bold ? '700 ' : ''}${fontSize * scale}px system-ui, "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif`;
    ctx.font = font;
    const metrics = ctx.measureText(text);
    const w = Math.max(8, Math.ceil(metrics.width + padding * 2 * scale));
    const h = Math.max(8, Math.ceil(fontSize * 1.45 * scale + padding * 2 * scale));
    c.width = w;
    c.height = h;
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
    const bytes = root.QuC.utils.dataUrlToU8(c.toDataURL('image/png'));
    c.width = c.height = 0;
    return { bytes, width: w / scale, height: h / scale };
  }

  function stripDocMetadata(pdfDoc) {
    pdfDoc.setTitle('');
    pdfDoc.setAuthor('');
    pdfDoc.setSubject('');
    pdfDoc.setKeywords([]);
    pdfDoc.setProducer('');
    pdfDoc.setCreator('');
    try {
      const epoch = new Date(0);
      pdfDoc.setCreationDate(epoch);
      pdfDoc.setModificationDate(epoch);
    } catch (_) {}
  }

  async function applyPostProcess(out, options) {
    if (!options) return;
    const pdfPages = out.getPages();
    const total = pdfPages.length;
    if (!total) return;

    // 1. Margin crop (lossless MediaBox/CropBox adjustment)
    const crop = options.crop;
    if (crop && (crop.top || crop.right || crop.bottom || crop.left)) {
      for (const pg of pdfPages) {
        const box = pg.getCropBox() || pg.getMediaBox();
        const nb = root.QuC.utils.computeCropBox(box, crop);
        pg.setCropBox(nb.x, nb.y, nb.width, nb.height);
        pg.setMediaBox(nb.x, nb.y, nb.width, nb.height);
      }
    }

    // 2. Unicode/CJK Watermark via embedded transparent PNG
    const wm = options.watermark;
    if (wm && wm.text && wm.text.trim()) {
      const { bytes, width: tw, height: th } = renderTextToPngBytes(wm.text.trim(), {
        fontSize: wm.fontSize || 34,
        color: wm.color || '#cc0000',
        bold: true
      });
      const wmImg = await out.embedPng(bytes);
      const opacity = Math.max(0.05, Math.min(1, parseFloat(wm.opacity) || 0.22));
      const angle = root.PDFLib.degrees(parseFloat(wm.angle ?? -30));
      for (const pg of pdfPages) {
        const box = pg.getCropBox() || pg.getMediaBox();
        if (wm.tiled) {
          const stepX = Math.max(tw * 1.45, box.width / 2.2);
          const stepY = Math.max(th * 2.4, box.height / 3.2);
          for (let y = box.y + stepY * 0.35; y < box.y + box.height; y += stepY) {
            for (let x = box.x + stepX * 0.2; x < box.x + box.width; x += stepX) {
              pg.drawImage(wmImg, { x, y, width: tw, height: th, opacity, rotate: angle });
            }
          }
        } else {
          pg.drawImage(wmImg, {
            x: box.x + (box.width - tw) / 2,
            y: box.y + (box.height - th) / 2,
            width: tw,
            height: th,
            opacity,
            rotate: angle
          });
        }
      }
    }

    // 3. Page Numbers (supports ASCII and CJK)
    const pn = options.pageNumbers;
    if (pn && pn.enabled) {
      const skipFirst = !!pn.skipFirst;
      const pos = pn.position || 'bottom-center';
      const fmtType = pn.format || 'slash';
      for (let i = 0; i < total; i++) {
        if (skipFirst && i === 0) continue;
        const num = i + 1;
        const label = fmtType === 'zh' ? `第 ${num} 頁` : fmtType === 'num' ? `${num}` : `${num} / ${total}`;
        const { bytes, width: lw, height: lh } = renderTextToPngBytes(label, { fontSize: 12, color: '#333333', bold: false, padding: 4 });
        const img = await out.embedPng(bytes);
        const pg = pdfPages[i];
        const box = pg.getCropBox() || pg.getMediaBox();
        const pad = 18;
        let x = box.x + (box.width - lw) / 2;
        let y = box.y + pad;
        if (pos === 'bottom-right') x = box.x + box.width - lw - pad;
        else if (pos === 'top-right') { x = box.x + box.width - lw - pad; y = box.y + box.height - lh - pad; }
        pg.drawImage(img, { x, y, width: lw, height: lh, opacity: 0.9 });
      }
    }

    // 4. Signature Stamp (transparent PNG on target page)
    const sig = options.signature;
    if (sig && sig.pngBytes && sig.pngBytes.length) {
      const sigImg = await out.embedPng(sig.pngBytes);
      const targetIdx = sig.pageIndex === -1 ? total - 1 : Math.max(0, Math.min(total - 1, sig.pageIndex || 0));
      const pg = pdfPages[targetIdx];
      const box = pg.getCropBox() || pg.getMediaBox();
      const ratio = Math.max(0.08, Math.min(0.6, parseFloat(sig.widthRatio) || 0.26));
      const drawW = box.width * ratio;
      const drawH = (sigImg.height / Math.max(sigImg.width, 1)) * drawW;
      const pad = 28;
      let x = box.x + box.width - drawW - pad;
      let y = box.y + pad;
      if (sig.position === 'bottom-left') x = box.x + pad;
      else if (sig.position === 'center') { x = box.x + (box.width - drawW) / 2; y = box.y + (box.height - drawH) / 2; }
      pg.drawImage(sigImg, { x, y, width: drawW, height: drawH });
    }

    // 5. Strip Privacy Metadata
    if (options.stripMetadata) stripDocMetadata(out);
  }

  async function exportPdfPages(pages, onProgress, options = {}) {
    const out = await root.PDFLib.PDFDocument.create();
    const cache = new Map();
    const total = pages.length;
    const BATCH = 40;
    const splitSpreads = !!options.splitSpreads;

    for (let i = 0; i < total;) {
      const refFile = pages[i].srcFile;
      const batch = [];
      while (i < total && batch.length < BATCH && pages[i].srcFile === refFile) batch.push(pages[i++]);
      let src = cache.get(refFile);
      if (!src) {
        src = await root.PDFLib.PDFDocument.load(await refFile.arrayBuffer());
        cache.set(refFile, src);
      }

      if (splitSpreads) {
        for (const item of batch) {
          const [leftPg, rightPg] = await out.copyPages(src, [item.pageIndex, item.pageIndex]);
          const rot = item.rotation || 0;
          [leftPg, rightPg].forEach(cp => {
            if (rot) cp.setRotation(root.PDFLib.degrees((cp.getRotation().angle + rot) % 360));
          });
          const box = leftPg.getCropBox() || leftPg.getMediaBox();
          const halfW = box.width / 2;
          leftPg.setCropBox(box.x, box.y, halfW, box.height);
          leftPg.setMediaBox(box.x, box.y, halfW, box.height);
          rightPg.setCropBox(box.x + halfW, box.y, halfW, box.height);
          rightPg.setMediaBox(box.x + halfW, box.y, halfW, box.height);
          out.addPage(leftPg);
          out.addPage(rightPg);
        }
      } else {
        const copied = await out.copyPages(src, batch.map(p => p.pageIndex));
        copied.forEach((cp, idx) => {
          const rot = batch[idx].rotation || 0;
          if (rot) cp.setRotation(root.PDFLib.degrees((cp.getRotation().angle + rot) % 360));
          out.addPage(cp);
        });
      }

      if (onProgress) onProgress(i, total);
      await new Promise(r => setTimeout(r, 0));
    }

    await applyPostProcess(out, options);
    const bytes = await out.save();
    return new Blob([bytes], { type: 'application/pdf' });
  }

  async function splitPdfEveryN(pages, everyN, mode, onProgress, options = {}) {
    const io = root.QuC.io;
    const chunks = root.QuC.utils.computeSplitChunks(pages.length, everyN);
    if (!chunks.length) return { cancelled: true, count: 0 };

    let dir = null;
    if (mode === 'dir') {
      if (!io.hasDirPicker()) throw new Error('此瀏覽器不支援直接存入資料夾，請改選逐檔下載');
      try {
        dir = await root.showDirectoryPicker({ mode: 'readwrite' });
      } catch (_) {
        return { cancelled: true, count: 0 };
      }
    }

    const zip = mode === 'zip' ? new root.JSZip() : null;
    for (let i = 0; i < chunks.length; i++) {
      const { start, end } = chunks[i];
      const slice = pages.slice(start, end);
      const label = start + 1 === end ? `P${String(start + 1).padStart(3, '0')}` : `P${String(start + 1).padStart(3, '0')}-${String(end).padStart(3, '0')}`;
      const fname = `Split_${String(i + 1).padStart(2, '0')}_${label}.pdf`;
      if (onProgress) onProgress(i + 1, chunks.length, fname);
      const blob = await exportPdfPages(slice, null, options);
      if (zip) zip.file(fname, blob);
      else if (dir) await io.writeBlobToDir(dir, fname, blob);
      else {
        io.triggerDownload(blob, fname);
        if (i + 1 < chunks.length) await new Promise(r => setTimeout(r, 220));
      }
    }

    if (zip) {
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      return { cancelled: false, count: chunks.length, zipBlob };
    }
    return { cancelled: false, count: chunks.length, dirName: dir ? dir.name : null };
  }

  async function extractPdfText(pages, onProgress) {
    const parts = [];
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      if (onProgress) onProgress(i + 1, pages.length);
      const pg = await p.pdfDoc.getPage(p.pageIndex + 1);
      const tc = await pg.getTextContent();
      pg.cleanup();
      let line = '';
      let lastY = null;
      const lines = [];
      for (const item of tc.items) {
        const str = item.str || '';
        const y = item.transform ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          lines.push(line.trimEnd());
          line = str;
        } else {
          line += (line && str && !line.endsWith(' ') ? ' ' : '') + str;
        }
        if (y !== null) lastY = y;
      }
      if (line.trim()) lines.push(line.trimEnd());
      parts.push(`===== 第 ${i + 1} 頁 (${p.srcFile.name} #${p.pageNum}) =====\n${lines.join('\n')}`);
    }
    return parts.join('\n\n');
  }

  async function exportPdfAsImages(pages, mode, onProgress) {
    const io = root.QuC.io;
    let dir = null;
    if (mode === 'dir') {
      if (!io.hasDirPicker()) throw new Error('此瀏覽器不支援直接存入資料夾，請改選逐檔下載');
      try {
        dir = await root.showDirectoryPicker({ mode: 'readwrite' });
      } catch (_) {
        return { cancelled: true };
      }
    }
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d');
    const zip = mode === 'zip' ? new root.JSZip() : null;
    try {
      const total = pages.length;
      for (let i = 0; i < total; i++) {
        const p = pages[i];
        const fname = `Page_${String(i + 1).padStart(3, '0')}.jpg`;
        if (onProgress) onProgress(i + 1, total, fname);
        const pg = await p.pdfDoc.getPage(p.pageIndex + 1);
        const rot = ((pg.rotate || 0) + (p.rotation || 0)) % 360;
        const vp = pg.getViewport({ scale: 2, rotation: rot });
        cv.width = Math.floor(vp.width);
        cv.height = Math.floor(vp.height);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        pg.cleanup();
        const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92));
        if (zip) zip.file(fname, blob);
        else if (dir) await io.writeBlobToDir(dir, fname, blob);
        else {
          io.triggerDownload(blob, fname);
          if (i + 1 < total) await new Promise(r => setTimeout(r, 200));
        }
        await new Promise(r => setTimeout(r, 0));
      }
      if (zip) {
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        return { cancelled: false, zipBlob, total };
      }
      return { cancelled: false, dirName: dir ? dir.name : null, total };
    } finally {
      cv.width = cv.height = 0;
    }
  }

  function applyColorFilter(ctx, w, h, colorMode) {
    if (!colorMode || colorMode === 'color') return;
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    if (colorMode === 'gray') {
      for (let i = 0; i < d.length; i += 4) {
        const g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
        d[i] = d[i + 1] = d[i + 2] = g;
      }
    } else if (colorMode === 'bw') {
      // Scan enhancement: push gray paper background to crisp white & darken ink
      for (let i = 0; i < d.length; i += 4) {
        const g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
        const v = g > 195 ? 255 : g < 95 ? 0 : Math.min(255, Math.max(0, Math.round((g - 95) * 2.55)));
        d[i] = d[i + 1] = d[i + 2] = v;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  async function compressPdf(file, profile, onProgress, colorMode = 'color') {
    const { dataUrlToU8 } = root.QuC.utils;
    const [dpi, q] = profile === 'balanced' ? [1.25, 0.78] : profile === 'print' ? [1.6, 0.88] : [0.9, 0.6];
    let doc = null;
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d');
    try {
      doc = await loadPdfDocument(file);
      const out = await root.PDFLib.PDFDocument.create();
      for (let i = 1; i <= doc.numPages; i++) {
        if (onProgress) onProgress(i, doc.numPages);
        const pg = await doc.getPage(i);
        const vp = pg.getViewport({ scale: dpi });
        const orig = pg.getViewport({ scale: 1 });
        cv.width = Math.floor(vp.width);
        cv.height = Math.floor(vp.height);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        pg.cleanup();
        applyColorFilter(ctx, cv.width, cv.height, colorMode);
        const img = await out.embedJpg(dataUrlToU8(cv.toDataURL('image/jpeg', q)));
        out.addPage([orig.width, orig.height]).drawImage(img, { x: 0, y: 0, width: orig.width, height: orig.height });
      }
      const bytes = await out.save();
      return new Blob([bytes], { type: 'application/pdf' });
    } finally {
      cv.width = cv.height = 0;
      if (doc) {
        try { doc.destroy(); } catch (_) {}
      }
    }
  }

  const api = {
    initPdfWorker,
    loadPdfDocument,
    renderThumbCanvas,
    exportPdfPages,
    splitPdfEveryN,
    extractPdfText,
    exportPdfAsImages,
    compressPdf
  };

  root.QuC = root.QuC || {};
  root.QuC.pdf = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
