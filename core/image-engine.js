/* QuC Core Image Engine — HEIC, Thumbnails, Resize, Binary-Search Size Cap, Images-to-PDF */
(function (root) {
  'use strict';

  async function decodeHeic(file, quality = 0.92) {
    let b = await root.heic2any({ blob: file, toType: 'image/jpeg', quality });
    if (Array.isArray(b)) b = b[0];
    return b;
  }

  async function makeSmallThumb(blob, maxDim = 240, quality = 0.74) {
    const c = document.createElement('canvas');
    try {
      let w = 0;
      let h = 0;
      if (typeof root.createImageBitmap === 'function') {
        const bmp = await root.createImageBitmap(blob);
        try {
          w = bmp.width;
          h = bmp.height;
          const sc = Math.min(1, maxDim / Math.max(w, h, 1));
          c.width = Math.max(1, Math.round(w * sc));
          c.height = Math.max(1, Math.round(h * sc));
          const ctx = c.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(bmp, 0, 0, c.width, c.height);
        } finally {
          bmp.close();
        }
      } else {
        await new Promise((res, rej) => {
          const im = new Image();
          const u = URL.createObjectURL(blob);
          im.onload = () => {
            URL.revokeObjectURL(u);
            w = im.width;
            h = im.height;
            const sc = Math.min(1, maxDim / Math.max(w, h, 1));
            c.width = Math.max(1, Math.round(w * sc));
            c.height = Math.max(1, Math.round(h * sc));
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            im.onload = im.onerror = null;
            im.removeAttribute('src');
            res();
          };
          im.onerror = e => { URL.revokeObjectURL(u); rej(e); };
          im.src = u;
        });
      }
      const tb = await new Promise(r => c.toBlob(r, 'image/jpeg', quality));
      if (!tb) throw new Error('thumb toBlob failed');
      return { url: URL.createObjectURL(tb), w, h };
    } finally {
      c.width = c.height = 0;
    }
  }

  function convertImageBlob(blob, opts) {
    const { mime, quality, resizeMode, customW, customH, lockRatio, targetBytes } = opts;
    const { computeResizeDims } = root.QuC.utils;

    return new Promise((res, rej) => {
      const img = new Image();
      const u = URL.createObjectURL(blob);
      img.onload = async () => {
        URL.revokeObjectURL(u);
        const { w, h } = computeResizeDims(img.width, img.height, resizeMode, customW, customH, lockRatio);
        const c = document.createElement('canvas');
        const render = sc => {
          c.width = Math.max(1, Math.round(w * sc));
          c.height = Math.max(1, Math.round(h * sc));
          const x = c.getContext('2d');
          if (mime === 'image/jpeg') {
            x.fillStyle = '#fff';
            x.fillRect(0, 0, c.width, c.height);
          }
          x.imageSmoothingEnabled = true;
          x.imageSmoothingQuality = 'high';
          x.drawImage(img, 0, 0, c.width, c.height);
          return { ow: c.width, oh: c.height };
        };
        const toB = ql => new Promise(r => c.toBlob(r, mime, ql));
        const fin = (b, ow, oh) => {
          c.width = c.height = 0;
          if (!b) return rej(new Error('Canvas 轉檔失敗'));
          b.outW = ow;
          b.outH = oh;
          res(b);
        };
        try {
          let dims = render(1);
          const best = await toB(quality);
          if (!targetBytes || best.size <= targetBytes) return fin(best, dims.ow, dims.oh);
          if (mime === 'image/png') {
            let lo = 0.05;
            let hi = 1;
            let bb = null;
            let bw = 0;
            let bh = 0;
            for (let i = 0; i < 9; i++) {
              const mid = (lo + hi) / 2;
              const d = render(mid);
              const b2 = await toB(1);
              if (b2.size <= targetBytes) {
                bb = b2; bw = d.ow; bh = d.oh; lo = mid;
              } else {
                hi = mid;
              }
            }
            if (bb) return fin(bb, bw, bh);
            const dMin = render(0.05);
            return fin(await toB(1), dMin.ow, dMin.oh);
          }
          const qMin = Math.min(0.4, quality);
          for (let sc = 1, rd = 0; rd < 14; rd++, sc *= 0.85) {
            dims = render(sc);
            const atMin = await toB(qMin);
            if (atMin.size <= targetBytes) {
              let lo = qMin;
              let hi = quality;
              let b2 = atMin;
              for (let i = 0; i < 7; i++) {
                const mid = (lo + hi) / 2;
                const bb = await toB(mid);
                if (bb.size <= targetBytes) { b2 = bb; lo = mid; } else hi = mid;
              }
              return fin(b2, dims.ow, dims.oh);
            }
            if (sc <= 0.1) return fin(atMin, dims.ow, dims.oh);
          }
          fin(await toB(qMin), dims.ow, dims.oh);
        } catch (e) {
          c.width = c.height = 0;
          rej(e);
        }
      };
      img.onerror = e => { URL.revokeObjectURL(u); rej(e); };
      img.src = u;
    });
  }

  async function mergeImagesToPdf(items, onProgress) {
    const { dataUrlToU8 } = root.QuC.utils;
    const out = await root.PDFLib.PDFDocument.create();
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d');
    try {
      const total = items.length;
      for (let i = 0; i < total; i++) {
        const item = items[i];
        if (onProgress) onProgress(i, total, item.name);
        let src = item.blob;
        if (!src && item.isHeic && item.file) src = await decodeHeic(item.file, 0.92);
        if (!src) continue;
        let w = 0;
        let h = 0;
        if (typeof root.createImageBitmap === 'function') {
          const bmp = await root.createImageBitmap(src);
          w = bmp.width; h = bmp.height;
          cv.width = w; cv.height = h;
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(bmp, 0, 0, w, h);
          bmp.close();
        } else {
          await new Promise((res, rej) => {
            const im = new Image();
            const u = URL.createObjectURL(src);
            im.onload = () => {
              URL.revokeObjectURL(u);
              w = im.width; h = im.height;
              cv.width = w; cv.height = h;
              ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
              ctx.drawImage(im, 0, 0, w, h);
              im.onload = im.onerror = null;
              im.removeAttribute('src');
              res();
            };
            im.onerror = e => { URL.revokeObjectURL(u); rej(e); };
            im.src = u;
          });
        }
        const embedded = await out.embedJpg(dataUrlToU8(cv.toDataURL('image/jpeg', 0.92)));
        const sc = Math.min(1, 842 / Math.max(w, h, 1));
        const pw = Math.max(1, Math.round(w * sc));
        const ph = Math.max(1, Math.round(h * sc));
        out.addPage([pw, ph]).drawImage(embedded, { x: 0, y: 0, width: pw, height: ph });
        await new Promise(r => setTimeout(r, 0));
      }
      const bytes = await out.save();
      return new Blob([bytes], { type: 'application/pdf' });
    } finally {
      cv.width = cv.height = 0;
    }
  }

  const api = {
    decodeHeic,
    makeSmallThumb,
    convertImageBlob,
    mergeImagesToPdf
  };

  root.QuC = root.QuC || {};
  root.QuC.image = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
