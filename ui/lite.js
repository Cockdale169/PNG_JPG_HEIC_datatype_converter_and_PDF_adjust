/* QuC Lite UI Controller — Minimal DOM bindings powered by window.QuC */
(function () {
  'use strict';

  const { utils, io, image, pdf } = window.QuC;
  const $ = id => document.getElementById(id);
  const fmt = utils.formatSize;
  const esc = utils.escapeHtml;

  pdf.initPdfWorker('vendor/pdf.worker.min.js');
  if (!io.hasDirPicker() && $('opt_p2i_dir')) $('opt_p2i_dir').remove();

  let statCount = 0;
  let statSaved = 0;
  function msg(t) { $('status_msg').textContent = t; }
  function addStats(n, bytes) {
    statCount += n;
    statSaved += Math.max(0, bytes || 0);
    $('stat_line').textContent = `已處理 ${statCount} 檔 · 節省 ${fmt(statSaved)}`;
  }
  function bindDrop(el, fn) {
    ['dragenter', 'dragover'].forEach(e => el.addEventListener(e, ev => { ev.preventDefault(); el.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(e => el.addEventListener(e, ev => { ev.preventDefault(); el.classList.remove('over'); }));
    el.addEventListener('drop', ev => fn(ev.dataTransfer.files));
  }
  function switchTab(btn) {
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === btn.dataset.tab));
  }

  /* ==================== 1. IMAGE CONVERTER ==================== */
  let imgs = [];
  let ratio = null;
  let imgSid = 0;
  let thumbQ = Promise.resolve();
  let heicQ = Promise.resolve();

  bindDrop($('img_drop'), handleImages);
  $('t_img').addEventListener('dragover', e => e.preventDefault());
  $('t_img').addEventListener('drop', e => { e.preventDefault(); if (!e.target.closest('#img_drop')) handleImages(e.dataTransfer.files); });
  $('img_in').addEventListener('change', e => { handleImages(e.target.files); e.target.value = ''; });
  document.addEventListener('paste', e => {
    if ($('t_img').classList.contains('active')) {
      const f = Array.from(e.clipboardData?.files || []);
      if (f.length) handleImages(f);
    }
  });

  function onResizeChange() {
    const custom = $('img_rm').value === 'custom';
    $('cw_wrap').classList.toggle('hide', !custom);
    if (custom && !$('cw').value) {
      const f = imgs.find(i => i.w);
      if (f) { $('cw').value = f.w; $('ch').value = f.h; ratio = f.w / f.h; }
    }
  }
  function onLockChange() { if ($('lock_r').checked) { const w = +$('cw').value, h = +$('ch').value; if (w && h) ratio = w / h; } }
  function onCW() { if ($('lock_r').checked && ratio && +$('cw').value) $('ch').value = Math.round(+$('cw').value / ratio); }
  function onCH() { if ($('lock_r').checked && ratio && +$('ch').value) $('cw').value = Math.round(+$('ch').value * ratio); }

  function handleImages(list) {
    const files = Array.from(list || []).filter(f => /\.(heic|heif|png|jpe?g|webp|bmp)$/i.test(f.name) || f.type.startsWith('image/'));
    if (!files.length) return;
    const sid = imgSid;
    const added = [];
    for (const f of files) {
      const it = {
        id: 'i' + Math.random().toString(36).slice(2, 9),
        file: f, name: f.name, size: f.size,
        heic: /\.(heic|heif)$/i.test(f.name),
        st: 'ready', out: null, outW: 0, outH: 0, w: 0, h: 0,
        thumb: '', heicBlob: null, miss: false, dl: false
      };
      imgs.push(it);
      added.push(it);
    }
    renderImgTable();
    msg(`已載入 ${added.length} 張圖片（清單共 ${imgs.length} 張）`);
    for (const it of added) {
      const task = async () => {
        if (sid !== imgSid || !imgs.includes(it) || !it.file) return;
        try {
          let src = it.file;
          if (it.heic) {
            const b = await image.decodeHeic(it.file, 0.92);
            if (sid !== imgSid || !imgs.includes(it)) return;
            it.heicBlob = src = b;
          }
          const r = await image.makeSmallThumb(src, 120, 0.72);
          if (sid !== imgSid || !imgs.includes(it)) { URL.revokeObjectURL(r.url); return; }
          if (it.thumb) URL.revokeObjectURL(it.thumb);
          it.thumb = r.url; it.w = r.w; it.h = r.h;
          updateImgRow(it);
        } catch (_) {}
      };
      if (it.heic) heicQ = heicQ.then(task); else thumbQ = thumbQ.then(task);
    }
  }

  function imgRowHtml(it) {
    const orig = `${it.w ? it.w + '×' + it.h + ' · ' : ''}${fmt(it.size)}${it.heic ? ' [HEIC]' : ''}`;
    let res = '待處理';
    if (it.st === 'busy') res = '處理中...';
    else if (it.st === 'err') res = '<span class="err-txt">失敗</span>';
    else if (it.st === 'done') {
      const sv = Math.round((1 - it.out.size / it.size) * 100);
      res = `<span class="ok-txt">${it.outW}×${it.outH} · ${fmt(it.out.size)} (${sv >= 0 ? '-' + sv : '+' + (-sv)}%)</span>${it.miss ? ' <span class="err-txt">未達上限</span>' : ''}`;
    }
    const th = it.thumb ? `<img class="thumb" src="${it.thumb}" alt="" title="點擊預覽原圖/結果" onclick="openImgPreview('${it.id}')">` : '<div class="thumb"></div>';
    const act = (it.out ? `<button type="button" onclick="openCompare('${it.id}')">對比</button> <button type="button" onclick="dlOneImg('${it.id}')">${it.dl ? '已下載' : '下載'}</button> ` : '') + `<button type="button" class="del" onclick="rmImg('${it.id}')">移除</button>`;
    return `<td>${th}</td><td>${esc(it.name)}</td><td class="mono">${orig}</td><td class="mono">${res}</td><td>${act}</td>`;
  }
  function syncImgDlBtns() {
    const hasOut = imgs.some(i => i.out);
    $('btn_dl_all').classList.toggle('hide', !hasOut);
    $('btn_dl_dir').classList.toggle('hide', !(hasOut && io.hasDirPicker()));
    $('btn_zip').classList.toggle('hide', !hasOut);
  }
  function renderImgTable() {
    const tb = $('img_tbody');
    tb.innerHTML = '';
    for (const it of imgs) {
      const tr = document.createElement('tr');
      tr.id = 'r_' + it.id;
      tr.innerHTML = imgRowHtml(it);
      tb.appendChild(tr);
    }
    $('img_tbl').classList.toggle('hide', !imgs.length);
    $('btn_conv').disabled = $('btn_i2p').disabled = !imgs.length;
    syncImgDlBtns();
  }
  function updateImgRow(it) {
    const tr = $('r_' + it.id);
    if (tr) tr.innerHTML = imgRowHtml(it);
  }
  function revokeImg(it) {
    if (it.thumb) { URL.revokeObjectURL(it.thumb); it.thumb = ''; }
    it.file = it.out = it.heicBlob = null;
  }
  function rmImg(id) {
    const it = imgs.find(i => i.id === id);
    if (it) revokeImg(it);
    imgs = imgs.filter(i => i.id !== id);
    renderImgTable();
  }
  function clearImages() {
    if (!imgs.length) return;
    imgSid++; thumbQ = heicQ = Promise.resolve();
    imgs.forEach(revokeImg); imgs = [];
    renderImgTable();
    msg('已清空圖片清單並釋放記憶體。');
  }

  async function processAllImages() {
    const sid = imgSid;
    const mime = $('img_fmt').value;
    const quality = +$('img_q').value / 100;
    const resizeMode = $('img_rm').value;
    const customW = parseInt($('cw').value, 10) || null;
    const customH = parseInt($('ch').value, 10) || null;
    const lockRatio = $('lock_r').checked;
    const szMode = $('img_sz').value;
    const customMb = $('sz_custom').value;

    const btn = $('btn_conv'), pbox = $('img_prog'), pbar = $('img_prog_bar'), ptxt = $('img_prog_txt');
    btn.disabled = true; pbox.style.display = 'block'; pbar.value = 0;
    let done = 0;
    let saved = 0;
    for (let i = 0; i < imgs.length; i++) {
      if (sid !== imgSid) break;
      const it = imgs[i];
      if (!it?.file) continue;
      it.st = 'busy'; updateImgRow(it);
      ptxt.textContent = `轉檔中 (${i + 1}/${imgs.length})：${it.name}`;
      try {
        let src = it.file;
        if (it.heic) src = it.heicBlob || (it.heicBlob = await image.decodeHeic(it.file, 0.95));
        const targetBytes = utils.getTargetBytes(szMode, it.size, customMb);
        const out = await image.convertImageBlob(src, { mime, quality, resizeMode, customW, customH, lockRatio, targetBytes });
        if (sid !== imgSid) break;
        it.out = out; it.outW = out.outW; it.outH = out.outH;
        it.miss = !!(targetBytes && out.size > targetBytes * 1.02);
        it.st = 'done'; it.dl = false;
        try {
          const r = await image.makeSmallThumb(out, 120, 0.72);
          if (sid === imgSid) { if (it.thumb) URL.revokeObjectURL(it.thumb); it.thumb = r.url; } else URL.revokeObjectURL(r.url);
        } catch (_) {}
        done++; saved += Math.max(0, it.size - out.size);
      } catch (_) { it.st = 'err'; }
      pbar.value = Math.round(((i + 1) / imgs.length) * 100);
      updateImgRow(it);
    }
    pbox.style.display = 'none'; btn.disabled = !imgs.length;
    if (done && sid === imgSid) {
      syncImgDlBtns();
      addStats(done, saved);
      msg(`完成 ${done} 張圖片轉檔。可直接單張下載、逐檔下載全部${io.hasDirPicker() ? '或存入資料夾' : ''}。`);
    }
  }

  function buildImgEntries() {
    const ext = utils.mimeToExt($('img_fmt').value);
    const used = new Set();
    return imgs.filter(i => i.out).map(it => ({
      item: it,
      blob: it.out,
      name: utils.uniqueFileName(it.name.replace(/\.[^.]+$/, '') + '_converted', ext, used)
    }));
  }
  function dlOneImg(id) {
    const it = imgs.find(i => i.id === id);
    if (!it?.out) return;
    io.triggerDownload(it.out, `${it.name.replace(/\.[^.]+$/, '')}_converted.${utils.mimeToExt($('img_fmt').value)}`);
    it.dl = true; updateImgRow(it);
  }
  async function downloadAllFiles() {
    const entries = buildImgEntries();
    if (!entries.length) return;
    const btn = $('btn_dl_all'); btn.disabled = true;
    try {
      await io.downloadFilesSequentially(entries, (i, total, name, item) => {
        item.dl = true; updateImgRow(item);
        msg(`正在逐檔下載 (${i + 1}/${total})：${name}`);
      });
      msg(`已觸發 ${entries.length} 個圖檔下載（若瀏覽器攔截，請允許本站下載多個檔案）。`);
    } finally { btn.disabled = false; }
  }
  async function saveAllToFolder() {
    const entries = buildImgEntries();
    if (!entries.length) return;
    const btn = $('btn_dl_dir'); btn.disabled = true;
    try {
      const dirName = await io.saveFilesToFolder(entries, (i, total, name, item) => {
        item.dl = true; updateImgRow(item);
        msg(`正在寫入資料夾 (${i + 1}/${total})：${name}`);
      });
      if (dirName) msg(`已將 ${entries.length} 張圖片直接存入資料夾「${dirName}」。`);
    } catch (e) { msg('寫入資料夾失敗：' + e.message); }
    finally { btn.disabled = false; }
  }
  async function downloadAllZip() {
    const entries = buildImgEntries();
    if (!entries.length) return;
    const blob = await io.buildZipBlob(entries);
    io.triggerDownload(blob, `Images_${new Date().toISOString().slice(0, 10)}.zip`);
    msg('ZIP 已開始下載。');
  }
  async function exportImagesToPdf() {
    if (!imgs.length) return;
    const btn = $('btn_i2p'), pbox = $('img_prog'), pbar = $('img_prog_bar'), ptxt = $('img_prog_txt');
    btn.disabled = true; pbox.style.display = 'block'; pbar.value = 0;
    try {
      const payload = imgs.map(it => ({ name: it.name, isHeic: it.heic, file: it.file, blob: it.out || (it.heic ? it.heicBlob : it.file) }));
      const pdfBlob = await image.mergeImagesToPdf(payload, (i, total, name) => {
        ptxt.textContent = `合併 PDF (${i + 1}/${total})：${name}`;
        pbar.value = Math.round(((i + 1) / total) * 95);
      });
      io.triggerDownload(pdfBlob, `Images_${new Date().toISOString().slice(0, 10)}.pdf`);
      addStats(imgs.length, 0);
      msg(`已將 ${imgs.length} 張圖片合併為 PDF。`);
    } catch (e) { msg('合併失敗：' + e.message); }
    finally { btn.disabled = !imgs.length; pbox.style.display = 'none'; }
  }

  /* ==================== 2. PDF PAGE MANAGER ==================== */
  let pages = [];
  let sortInst = null;
  let chunkSz = 0;
  let chunkIdx = 0;
  let activeR = 0;
  const liveT = new Map();
  const visIds = new Set();
  const rQueue = [];
  const pdfDocs = new Set();
  const grid = $('pdf_grid');

  const obs = new IntersectionObserver(es => {
    for (const e of es) {
      const id = e.target.dataset.pid;
      if (!id) continue;
      if (e.isIntersecting) { visIds.add(id); enqThumb(id); } else visIds.delete(id);
    }
  }, { rootMargin: '300px 0px' });

  bindDrop($('pdf_drop'), async fs => {
    const list = Array.from(fs).filter(f => /\.pdf$/i.test(f.name));
    if (list.length) { await loadPdf(list[0]); if (list.length > 1) await appendPdfFiles(list.slice(1)); }
  });
  $('t_pdf').addEventListener('dragover', e => e.preventDefault());
  $('t_pdf').addEventListener('drop', async e => {
    e.preventDefault();
    if (e.target.closest('#pdf_drop')) return;
    const list = Array.from(e.dataTransfer.files).filter(f => /\.pdf$/i.test(f.name));
    if (!list.length) return;
    if (!pages.length) { await loadPdf(list[0]); if (list.length > 1) await appendPdfFiles(list.slice(1)); }
    else await appendPdfFiles(list);
  });
  $('pdf_in').addEventListener('change', async e => {
    const list = Array.from(e.target.files); e.target.value = '';
    if (list.length) { await loadPdf(list[0]); if (list.length > 1) await appendPdfFiles(list.slice(1)); }
  });

  function enqThumb(id) {
    const p = pages.find(x => x.id === id);
    if (!p || p.el || p.q) return;
    p.q = true; rQueue.push(p); pumpQ();
  }
  function pumpQ() {
    while (activeR < 2 && rQueue.length) {
      const p = rQueue.shift();
      if (!p || !visIds.has(p.id)) { if (p) p.q = false; continue; }
      activeR++;
      (async () => {
        try {
          const pv = grid.querySelector(`.p-prev[data-pid="${p.id}"]`);
          if (!pv) return;
          const pg = await p.pdfDoc.getPage(p.pageIndex + 1);
          const c = await pdf.renderThumbCanvas(pg, p.rotation, 180);
          pg.cleanup();
          if (!pv.isConnected) { c.width = c.height = 0; return; }
          p.el = c; pv.replaceChildren(c);
          liveT.delete(p.id); liveT.set(p.id, p);
          evictT();
        } catch (_) {}
        finally { p.q = false; activeR--; pumpQ(); }
      })();
    }
  }
  function dropThumb(p) { if (p?.el) { p.el.width = p.el.height = 0; p.el.remove(); p.el = null; } liveT.delete(p.id); }
  function evictT() {
    const cap = pages.length > 200 ? 32 : 64;
    if (liveT.size <= cap) return;
    for (const [id, p] of liveT) {
      if (liveT.size <= cap) break;
      if (visIds.has(id)) continue;
      const pv = grid.querySelector(`.p-prev[data-pid="${id}"]`);
      dropThumb(p);
      if (pv) pv.innerHTML = `<span class="p-ph">P.${p.pageNum}</span>`;
    }
  }
  function destroyDocs() { pdfDocs.forEach(d => { try { d.cleanup?.(); d.destroy(); } catch (_) {} }); pdfDocs.clear(); }

  async function loadPdf(file) {
    liveT.forEach(dropThumb); liveT.clear(); visIds.clear(); rQueue.length = 0; destroyDocs();
    pages = []; chunkIdx = 0; chunkSz = 0;
    await appendPdf(file);
    $('pdf_bar').classList.remove('hide'); $('pdf_tools').classList.remove('hide'); $('pdf_adv').classList.remove('hide');
    if (pages.length > 150) { chunkSz = 100; $('pdf_chunk').value = '100'; renderGrid(); }
    if (sortInst) sortInst.destroy();
    sortInst = new window.Sortable(grid, {
      animation: 120, ghostClass: 'ghost',
      onEnd: e => {
        const { start } = utils.getChunkRange(pages.length, chunkSz, chunkIdx);
        pages.splice(start + e.newIndex, 0, pages.splice(start + e.oldIndex, 1)[0]);
        updateNums();
      }
    });
  }
  async function appendPdfFiles(list) { $('pdf_add').value = ''; for (const f of Array.from(list)) await appendPdf(f); }
  async function appendPdf(file) {
    const doc = await pdf.loadPdfDocument(file);
    pdfDocs.add(doc);
    for (let i = 1; i <= doc.numPages; i++) {
      pages.push({
        id: 'p' + Math.random().toString(36).slice(2, 9),
        srcFile: file, pageIndex: i - 1, rotation: 0, el: null, q: false, pageNum: i, pdfDoc: doc
      });
    }
    if (pages.length > 150 && !chunkSz) { chunkSz = 100; $('pdf_chunk').value = '100'; }
    renderGrid();
    msg(`已載入 ${file.name}（${doc.numPages} 頁，總計 ${pages.length} 頁）`);
  }
  function setChunk(sz) { chunkSz = sz; chunkIdx = 0; renderGrid(); }
  function stepChunk(d) {
    if (!chunkSz) return;
    const { maxIdx } = utils.getChunkRange(pages.length, chunkSz, chunkIdx);
    chunkIdx = Math.max(0, Math.min(maxIdx, chunkIdx + d));
    renderGrid();
  }

  function renderGrid() {
    obs.disconnect(); visIds.clear(); rQueue.length = 0; liveT.forEach(dropThumb); liveT.clear();
    const { start, end, idx, maxIdx } = utils.getChunkRange(pages.length, chunkSz, chunkIdx);
    chunkIdx = idx;
    const frag = document.createDocumentFragment();
    for (let i = start; i < end; i++) {
      const p = pages[i], d = document.createElement('div');
      d.className = 'p-card'; d.id = p.id; d.title = `${p.srcFile.name} · 第 ${p.pageNum} 頁`;
      d.innerHTML = `<div class="p-prev" data-pid="${p.id}" title="點擊高解析預覽" onclick="openPdfPreview('${p.id}')"><span class="p-ph">P.${p.pageNum}</span></div><div class="p-foot"><span class="mono" id="pn_${p.id}">#${i + 1}</span><span><button type="button" onclick="rotPage('${p.id}',90)" title="旋轉">↻</button> <button type="button" class="del" onclick="delPage('${p.id}')" title="刪除">✕</button></span></div>`;
      obs.observe(d.querySelector('.p-prev'));
      frag.appendChild(d);
    }
    grid.replaceChildren(frag);
    const paged = chunkSz > 0 && pages.length > chunkSz;
    $('chunk_nav').classList.toggle('hide', !paged);
    if (paged) {
      $('c_info').textContent = `${start + 1}-${end}/${pages.length}`;
      $('c_prev').disabled = chunkIdx <= 0;
      $('c_next').disabled = chunkIdx >= maxIdx;
    }
    updateNums();
  }
  function updateNums() {
    const { start, end } = utils.getChunkRange(pages.length, chunkSz, chunkIdx);
    for (let i = start; i < end; i++) { const el = $('pn_' + pages[i].id); if (el) el.textContent = '#' + (i + 1); }
    $('pdf_sum').textContent = `共 ${pages.length} 頁`;
  }
  async function reRenderPage(p) {
    if (!p.el?.parentNode) return;
    const pg = await p.pdfDoc.getPage(p.pageIndex + 1);
    const c = await pdf.renderThumbCanvas(pg, p.rotation, 180);
    pg.cleanup(); p.el.width = p.el.height = 0; p.el.replaceWith(c); p.el = c;
  }
  async function rotPage(id, a) { const p = pages.find(x => x.id === id); if (p) { p.rotation = (p.rotation + a) % 360; await reRenderPage(p); } }
  async function rotateAll(a) { for (const p of pages) { p.rotation = (p.rotation + a) % 360; if (p.el) await reRenderPage(p); } msg(`已將全部 ${pages.length} 頁旋轉 90°。`); }
  function delPage(id) {
    const p = pages.find(x => x.id === id); if (p) dropThumb(p);
    pages = pages.filter(x => x.id !== id);
    if (!pages.length) return resetPdf();
    if (chunkSz > 0) renderGrid(); else { $(id)?.remove(); updateNums(); }
  }
  function resetPdf() {
    obs.disconnect(); if (sortInst) { sortInst.destroy(); sortInst = null; }
    grid.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; });
    liveT.forEach(dropThumb); liveT.clear(); visIds.clear(); rQueue.length = 0;
    pages.forEach(p => { p.srcFile = p.pdfDoc = p.el = null; });
    destroyDocs(); pages = []; grid.replaceChildren();
    $('pdf_bar').classList.add('hide'); $('pdf_tools').classList.add('hide'); $('pdf_adv').classList.add('hide');
    msg('已清空 PDF 編排區並釋放記憶體。');
  }
  function jumpPage() {
    const n = parseInt($('pdf_jump').value, 10);
    if (!n || n < 1 || n > pages.length) return msg(`請輸入 1 ～ ${pages.length}`);
    if (chunkSz > 0) { const ci = Math.floor((n - 1) / chunkSz); if (ci !== chunkIdx) { chunkIdx = ci; renderGrid(); } }
    requestAnimationFrame(() => {
      const el = $(pages[n - 1].id);
      if (!el) return;
      el.scrollIntoView({ block: 'center' });
      el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 900);
    });
  }
  async function batchRotate() {
    const idx = utils.parsePageRanges($('pdf_rng').value, pages.length);
    if (!idx.length) return msg('請輸入有效區間，例如 1-10, 25');
    for (const i of idx) { pages[i].rotation = (pages[i].rotation + 90) % 360; if (pages[i].el) await reRenderPage(pages[i]); }
    msg(`已旋轉 ${idx.length} 頁。`);
  }
  function batchDelete() {
    const idx = utils.parsePageRanges($('pdf_rng').value, pages.length);
    if (!idx.length) return msg('請輸入有效區間，例如 1-10, 25');
    const rm = new Set(idx);
    pages = pages.filter((p, i) => { if (!rm.has(i)) return true; dropThumb(p); return false; });
    if (!pages.length) return resetPdf();
    renderGrid(); msg(`已刪除 ${idx.length} 頁。`);
  }
  async function exportRange() {
    const idx = utils.parsePageRanges($('pdf_rng').value, pages.length);
    if (!idx.length) return msg('請輸入有效區間，例如 1-10, 25');
    await runExportPages(idx.map(i => pages[i]), `Extract_${idx.length}p_${new Date().toISOString().slice(0, 10)}.pdf`);
  }
  async function exportEditedPdf() {
    if (!pages.length) return;
    await runExportPages(pages, `Reordered_${new Date().toISOString().slice(0, 10)}.pdf`);
  }
  let savedSignature = null;
  function getPdfExportOptions() {
    const wmText = ($('wm_text')?.value || '').trim();
    return {
      splitSpreads: !!$('split_spreads')?.checked,
      stripMetadata: !!$('strip_meta')?.checked,
      crop: {
        top: +($('crop_t')?.value || 0),
        bottom: +($('crop_b')?.value || 0),
        left: +($('crop_l')?.value || 0),
        right: +($('crop_r')?.value || 0)
      },
      watermark: wmText ? {
        text: wmText,
        color: $('wm_color')?.value || '#cc0000',
        opacity: (+($('wm_op')?.value || 22)) / 100,
        angle: +($('wm_ang')?.value ?? -30),
        tiled: !!$('wm_tile')?.checked
      } : null,
      pageNumbers: $('pn_on')?.checked ? {
        enabled: true,
        position: $('pn_pos')?.value || 'bottom-center',
        format: $('pn_fmt')?.value || 'slash',
        skipFirst: !!$('pn_skip')?.checked
      } : null,
      signature: savedSignature
    };
  }
  async function runExportPages(list, name) {
    const btn = $('btn_pexp'), pbox = $('pdf_prog'), pbar = $('pdf_prog_bar'), ptxt = $('pdf_prog_txt');
    btn.disabled = true; pbox.style.display = 'block'; pbar.value = 0;
    try {
      const blob = await pdf.exportPdfPages(list, (done, total) => {
        pbar.value = Math.round((done / total) * 95);
        ptxt.textContent = `封裝 PDF：${done} / ${total} 頁`;
      }, getPdfExportOptions());
      io.triggerDownload(blob, name);
      addStats(1, 0); msg(`已匯出 ${name}（共 ${list.length} 頁）。`);
    } catch (e) { msg('匯出失敗：' + e.message); }
    finally { btn.disabled = false; pbox.style.display = 'none'; }
  }
  async function splitEveryN() {
    if (!pages.length) return;
    const n = Math.max(1, parseInt($('pdf_split_n').value, 10) || 1);
    const mode = $('p2i_mode').value;
    const btn = $('btn_split_n'), pbox = $('pdf_prog'), pbar = $('pdf_prog_bar'), ptxt = $('pdf_prog_txt');
    btn.disabled = true; pbox.style.display = 'block'; pbar.value = 0;
    try {
      const res = await pdf.splitPdfEveryN(pages, n, mode, (cur, total, fname) => {
        ptxt.textContent = `拆分 PDF (${cur}/${total})：${fname}`;
        pbar.value = Math.round((cur / total) * 95);
      }, getPdfExportOptions());
      if (res.cancelled) return;
      if (res.zipBlob) io.triggerDownload(res.zipBlob, `Split_PDFs_${new Date().toISOString().slice(0, 10)}.zip`);
      addStats(res.count, 0);
      msg(res.dirName ? `已拆分 ${res.count} 份 PDF 存入資料夾「${res.dirName}」。` : res.zipBlob ? `已拆分 ${res.count} 份 PDF 並打包 ZIP。` : `已拆分並逐檔下載 ${res.count} 份 PDF。`);
    } catch (e) { msg('拆分失敗：' + e.message); }
    finally { btn.disabled = false; pbox.style.display = 'none'; }
  }
  async function extractText() {
    if (!pages.length) return;
    const btn = $('btn_ext_txt'), pbox = $('pdf_prog'), pbar = $('pdf_prog_bar'), ptxt = $('pdf_prog_txt');
    btn.disabled = true; pbox.style.display = 'block'; pbar.value = 0;
    try {
      const text = await pdf.extractPdfText(pages, (cur, total) => {
        ptxt.textContent = `抽取文字：第 ${cur} / ${total} 頁`;
        pbar.value = Math.round((cur / total) * 95);
      });
      io.triggerDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), `Extracted_Text_${new Date().toISOString().slice(0, 10)}.txt`);
      addStats(1, 0);
      msg(`已抽取 ${pages.length} 頁純文字並下載 .txt。`);
    } catch (e) { msg('抽取文字失敗：' + e.message); }
    finally { btn.disabled = false; pbox.style.display = 'none'; }
  }
  async function exportPdfImages() {
    if (!pages.length) return;
    const mode = $('p2i_mode').value;
    const btn = $('btn_p2i'), pbox = $('pdf_prog'), pbar = $('pdf_prog_bar'), ptxt = $('pdf_prog_txt');
    btn.disabled = true; pbox.style.display = 'block'; pbar.value = 0;
    try {
      const res = await pdf.exportPdfAsImages(pages, mode, (cur, total) => {
        ptxt.textContent = `渲染圖片：${cur} / ${total} 頁`;
        pbar.value = Math.round((cur / total) * 95);
      });
      if (res.cancelled) return;
      if (res.zipBlob) io.triggerDownload(res.zipBlob, `PDF_Images_${new Date().toISOString().slice(0, 10)}.zip`);
      addStats(1, 0);
      msg(res.dirName ? `已將 ${res.total} 頁 JPG 存入資料夾「${res.dirName}」。` : res.zipBlob ? `已打包 ${res.total} 頁 JPG 為 ZIP。` : `已逐檔下載 ${res.total} 頁 JPG。`);
    } catch (e) { msg('匯出圖片失敗：' + e.message); }
    finally { btn.disabled = false; pbox.style.display = 'none'; }
  }

  /* ==================== 3. PDF COMPRESS ==================== */
  let cmpFile = null;
  let cmpUrl = '';
  bindDrop($('cmp_drop'), fs => { if (fs.length) loadCmp(fs[0]); });
  $('t_cmp').addEventListener('dragover', e => e.preventDefault());
  $('t_cmp').addEventListener('drop', e => { e.preventDefault(); if (!e.target.closest('#cmp_drop') && e.dataTransfer.files.length) loadCmp(e.dataTransfer.files[0]); });
  $('cmp_in').addEventListener('change', e => { if (e.target.files.length) loadCmp(e.target.files[0]); e.target.value = ''; });

  function loadCmp(f) {
    if (cmpUrl) { URL.revokeObjectURL(cmpUrl); cmpUrl = ''; }
    cmpFile = f;
    $('cmp_bar').classList.remove('hide'); $('cmp_res').classList.add('hide');
    $('cmp_info').textContent = `${f.name} (${fmt(f.size)})`;
    msg(`已載入待壓縮 PDF：${f.name}`);
  }
  async function startCompress() {
    if (!cmpFile) return;
    const prof = $('cmp_prof').value;
    const colorMode = $('cmp_color')?.value || 'color';
    const btn = $('btn_cmp'), pbox = $('cmp_prog'), pbar = $('cmp_prog_bar'), ptxt = $('cmp_prog_txt');
    btn.disabled = true; pbox.style.display = 'block'; $('cmp_res').classList.add('hide'); pbar.value = 0;
    try {
      const blob = await pdf.compressPdf(cmpFile, prof, (cur, total) => {
        ptxt.textContent = `壓縮中：第 ${cur} / ${total} 頁`;
        pbar.value = Math.round((cur / total) * 95);
      }, colorMode);
      const sv = Math.max(0, Math.round(((cmpFile.size - blob.size) / cmpFile.size) * 100));
      if (cmpUrl) URL.revokeObjectURL(cmpUrl);
      cmpUrl = URL.createObjectURL(blob);
      $('cmp_stat').textContent = `原始 ${fmt(cmpFile.size)} → 壓縮後 ${fmt(blob.size)}（節省 ${sv}%）`;
      const dl = $('cmp_dl'); dl.href = cmpUrl; dl.download = `Compressed_${cmpFile.name}`;
      $('cmp_res').classList.remove('hide');
      addStats(1, Math.max(0, cmpFile.size - blob.size));
      msg(`PDF 壓縮完成，節省 ${sv}%。`);
    } catch (e) { msg('壓縮失敗：' + e.message); }
    finally { btn.disabled = false; pbox.style.display = 'none'; }
  }

  /* ==================== 4. PREVIEW & COMPARE DIALOGS ==================== */
  let prevUrl = '';
  let prevPdfId = null;
  let cmpBeforeUrl = '';
  let cmpAfterUrl = '';

  function cleanupPrevDlg() {
    if (prevUrl) { URL.revokeObjectURL(prevUrl); prevUrl = ''; }
    $('prev_img').removeAttribute('src'); $('prev_img').classList.add('hide');
    const cv = $('prev_cv'); cv.width = cv.height = 0; cv.classList.add('hide');
    $('prev_pdf_bar').classList.add('hide'); prevPdfId = null;
  }
  function openImgPreview(id) {
    const it = imgs.find(i => i.id === id);
    const blob = it?.out || it?.heicBlob || (!it?.heic ? it?.file : null);
    if (!blob) return;
    cleanupPrevDlg();
    prevUrl = URL.createObjectURL(blob);
    const dims = it.out ? `${it.outW}×${it.outH} · ${fmt(it.out.size)} (轉檔後)` : `${it.w ? it.w + '×' + it.h + ' · ' : ''}${fmt(it.size)} (原圖)`;
    $('prev_title').textContent = `${it.name} — ${dims}`;
    $('prev_img').src = prevUrl; $('prev_img').classList.remove('hide');
    $('dlg_prev').showModal();
  }
  async function openPdfPreview(id) {
    const idx = pages.findIndex(x => x.id === id);
    if (idx < 0) return;
    const p = pages[idx];
    cleanupPrevDlg(); prevPdfId = p.id;
    $('prev_title').textContent = `#${idx + 1} / ${pages.length} — ${p.srcFile.name} (原第 ${p.pageNum} 頁)`;
    $('prev_pdf_meta').textContent = `旋轉：${p.rotation}°`;
    $('prev_pdf_bar').classList.remove('hide');
    const cv = $('prev_cv'); cv.classList.remove('hide');
    if (!$('dlg_prev').open) $('dlg_prev').showModal();
    try {
      const pg = await p.pdfDoc.getPage(p.pageIndex + 1);
      const rot = ((pg.rotate || 0) + p.rotation) % 360;
      const base = pg.getViewport({ scale: 1, rotation: rot });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const fit = Math.min((window.innerWidth * 0.84) / Math.max(base.width, 1), (window.innerHeight * 0.7) / Math.max(base.height, 1));
      const vp = pg.getViewport({ scale: Math.max(0.5, fit * dpr), rotation: rot });
      cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
      const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
      await pg.render({ canvasContext: x, viewport: vp }).promise; pg.cleanup();
    } catch (e) { msg('預覽渲染失敗：' + e.message); }
  }
  function stepPrevPdf(d) {
    const idx = pages.findIndex(x => x.id === prevPdfId);
    if (idx < 0) return;
    const next = pages[idx + d];
    if (next) openPdfPreview(next.id);
  }
  async function rotPrevPdf() { if (prevPdfId) { await rotPage(prevPdfId, 90); await openPdfPreview(prevPdfId); } }
  function delPrevPdf() {
    const idx = pages.findIndex(x => x.id === prevPdfId);
    if (idx < 0) return;
    delPage(prevPdfId);
    if (!pages.length) { $('dlg_prev').close(); return; }
    openPdfPreview(pages[Math.min(idx, pages.length - 1)].id);
  }

  function cleanupCmpDlg() {
    if (cmpBeforeUrl) { URL.revokeObjectURL(cmpBeforeUrl); cmpBeforeUrl = ''; }
    if (cmpAfterUrl) { URL.revokeObjectURL(cmpAfterUrl); cmpAfterUrl = ''; }
    $('cmp_before').removeAttribute('src'); $('cmp_after').removeAttribute('src');
  }
  function setCmpSplit(v) {
    $('cmp_after').style.clipPath = `inset(0 0 0 ${v}%)`;
    $('cmp_line').style.left = v + '%';
  }
  function openCompare(id) {
    const it = imgs.find(i => i.id === id);
    const beforeBlob = it?.heic ? it.heicBlob : it?.file;
    if (!it?.out || !beforeBlob) return;
    cleanupCmpDlg();
    cmpBeforeUrl = URL.createObjectURL(beforeBlob);
    cmpAfterUrl = URL.createObjectURL(it.out);
    $('cmp_dlg_title').textContent = `前後對比：${it.name}`;
    $('cmp_before').src = cmpBeforeUrl;
    $('cmp_after').src = cmpAfterUrl;
    $('cmp_before_lbl').textContent = `左：原圖 ${it.w ? it.w + '×' + it.h + ' · ' : ''}${fmt(it.size)}`;
    $('cmp_after_lbl').textContent = `右：轉檔後 ${it.outW}×${it.outH} · ${fmt(it.out.size)}`;
    $('cmp_slider').value = 50; setCmpSplit(50);
    $('dlg_cmp').showModal();
  }

  /* ==================== 5. SIGNATURE PAD ==================== */
  const sigCv = $('sig_canvas');
  const sigCtx = sigCv ? sigCv.getContext('2d') : null;
  let sigDrawing = false;
  let sigHasInk = false;
  if (sigCv && sigCtx) {
    const pt = e => {
      const r = sigCv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (sigCv.width / r.width), y: (e.clientY - r.top) * (sigCv.height / r.height) };
    };
    sigCv.addEventListener('pointerdown', e => {
      sigDrawing = true; sigHasInk = true;
      sigCv.setPointerCapture(e.pointerId);
      const p = pt(e);
      sigCtx.beginPath(); sigCtx.moveTo(p.x, p.y);
      sigCtx.strokeStyle = $('sig_color').value; sigCtx.lineWidth = 3; sigCtx.lineCap = 'round'; sigCtx.lineJoin = 'round';
    });
    sigCv.addEventListener('pointermove', e => {
      if (!sigDrawing) return;
      const p = pt(e); sigCtx.lineTo(p.x, p.y); sigCtx.stroke();
    });
    ['pointerup', 'pointercancel'].forEach(ev => sigCv.addEventListener(ev, () => { sigDrawing = false; }));
  }
  function openSignDlg() { $('dlg_sign').showModal(); }
  function clearSigPad() { if (sigCtx) { sigCtx.clearRect(0, 0, sigCv.width, sigCv.height); sigHasInk = false; } }
  function loadSigImage(file) {
    if (!file || !sigCtx) return;
    $('sig_file_in').value = '';
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => {
      URL.revokeObjectURL(u);
      sigCtx.clearRect(0, 0, sigCv.width, sigCv.height);
      const sc = Math.min(sigCv.width / Math.max(im.width, 1), sigCv.height / Math.max(im.height, 1));
      const dw = im.width * sc, dh = im.height * sc;
      sigCtx.drawImage(im, (sigCv.width - dw) / 2, (sigCv.height - dh) / 2, dw, dh);
      sigHasInk = true;
    };
    im.src = u;
  }
  function saveSig() {
    if (!sigHasInk) return msg('請先手寫或上傳簽名圖。');
    const pNum = parseInt($('sig_page').value, 10) || 0;
    savedSignature = {
      pngBytes: utils.dataUrlToU8(sigCv.toDataURL('image/png')),
      pageIndex: pNum <= 0 ? -1 : pNum - 1,
      position: $('sig_pos').value,
      widthRatio: (+$('sig_size').value || 25) / 100
    };
    $('sig_status').textContent = `已套用簽名（${pNum <= 0 ? '末頁' : '第 ' + pNum + ' 頁'}）`;
    $('dlg_sign').close();
    msg('已套用簽名，匯出 PDF 時會自動蓋上。');
  }
  function removeSig() {
    savedSignature = null;
    clearSigPad();
    $('sig_status').textContent = '尚未加入簽名';
    $('dlg_sign').close();
  }

  /* Expose inline HTML handlers */
  Object.assign(window, {
    $, switchTab, onResizeChange, onLockChange, onCW, onCH,
    processAllImages, exportImagesToPdf, downloadAllFiles, saveAllToFolder, downloadAllZip, clearImages,
    dlOneImg, rmImg, openImgPreview, openCompare, setCmpSplit, cleanupCmpDlg,
    appendPdfFiles, rotateAll, resetPdf, exportPdfImages, exportEditedPdf,
    splitEveryN, extractText, openSignDlg, clearSigPad, loadSigImage, saveSig, removeSig,
    setChunk, stepChunk, jumpPage, batchRotate, batchDelete, exportRange,
    rotPage, delPage, openPdfPreview, stepPrevPdf, rotPrevPdf, delPrevPdf, cleanupPrevDlg,
    startCompress
  });
})();
