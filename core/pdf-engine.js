/* QuC Core PDF Engine — Load, Thumbnails, Batch Export, PDF-to-Images, Compress */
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

  async function exportPdfPages(pages, onProgress) {
    const out = await root.PDFLib.PDFDocument.create();
    const cache = new Map();
    const total = pages.length;
    const BATCH = 40;
    for (let i = 0; i < total;) {
      const refFile = pages[i].srcFile;
      const batch = [];
      while (i < total && batch.length < BATCH && pages[i].srcFile === refFile) batch.push(pages[i++]);
      let src = cache.get(refFile);
      if (!src) {
        src = await root.PDFLib.PDFDocument.load(await refFile.arrayBuffer());
        cache.set(refFile, src);
      }
      const copied = await out.copyPages(src, batch.map(p => p.pageIndex));
      copied.forEach((cp, idx) => {
        const rot = batch[idx].rotation || 0;
        if (rot) cp.setRotation(root.PDFLib.degrees((cp.getRotation().angle + rot) % 360));
        out.addPage(cp);
      });
      if (onProgress) onProgress(i, total);
      await new Promise(r => setTimeout(r, 0));
    }
    const bytes = await out.save();
    return new Blob([bytes], { type: 'application/pdf' });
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

  async function compressPdf(file, profile, onProgress) {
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
        cv.width = vp.width;
        cv.height = vp.height;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        pg.cleanup();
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
    exportPdfAsImages,
    compressPdf
  };

  root.QuC = root.QuC || {};
  root.QuC.pdf = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
