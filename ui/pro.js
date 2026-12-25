const $ = id => document.getElementById(id);
let currentLang = 'zh-TW';
const L = (en, zh, es) => currentLang === 'en' ? en : currentLang === 'es' ? (es || en) : zh;

// [AMBIENT] Low-cost 30fps aurora renderer, auto-paused when hidden or reduced-motion
(() => {
  const cv = $('ambient_canvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const darkP = [[[0,113,227],[94,92,230],[41,151,255]],[[165,94,245],[41,151,255],[94,92,230]],[[48,209,88],[0,175,215],[41,151,255]]];
  const lightP = [[[41,151,255],[125,118,250],[100,210,255]],[[180,120,255],[75,165,255],[135,125,255]],[[52,199,89],[64,200,224],[41,151,255]]];
  const sunlitP = [[[255,159,10],[251,191,36],[234,88,12]],[[249,115,22],[245,158,11],[253,186,116]],[[245,158,11],[234,88,12],[251,146,60]]];
  const prideP = [[[255,110,165],[255,210,85],[95,225,170]],[[110,175,255],[205,130,255],[255,120,185]],[[255,165,90],[90,220,210],[190,135,255]]];
  let palIdx = 0, pulse = 0, t = 0, last = 0;
  const cur = darkP[0].map(c => [...c]);
  const m = { x: .5, y: .25, tx: .5, ty: .25 };
  const pts = Array.from({ length: 18 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: .9 + Math.random() * 1.6, vx: (Math.random() - .5) * .00025, vy: -.00014 - Math.random() * .00022, p: Math.random() * 6.28, hue: (i * 20) % 360 }));
  window.setAmbientPalette = i => { palIdx = i; pulse = .65; };
  window.triggerAmbientPulse = () => { pulse = 1; };
  addEventListener('pointermove', e => { m.tx = e.clientX / Math.max(innerWidth, 1); m.ty = e.clientY / Math.max(innerHeight, 1); }, { passive: true });
  const resize = () => { const s = Math.min(devicePixelRatio || 1, 1.25) * .4; cv.width = Math.max(1, Math.floor(innerWidth * s)); cv.height = Math.max(1, Math.floor(innerHeight * s)); };
  resize(); addEventListener('resize', resize, { passive: true });

  const draw = now => {
    if (!document.hidden && now - last >= 33) {
      last = now; t += .011; m.x += (m.tx - m.x) * .06; m.y += (m.ty - m.y) * .06; pulse *= .93;
      const curTheme = document.documentElement.getAttribute('data-theme') || 'dark';
      const isL = curTheme === 'light' || curTheme === 'sunlit' || curTheme === 'pride';
      const tp = (curTheme === 'pride' ? prideP : curTheme === 'sunlit' ? sunlitP : curTheme === 'light' ? lightP : darkP)[palIdx] || darkP[0];
      for (let i = 0; i < 3; i++) for (let c = 0; c < 3; c++) cur[i][c] += (tp[i][c] - cur[i][c]) * .07;
      const cw = cv.width, ch = cv.height, boost = 1 + pulse * .35, maxD = Math.max(cw, ch);
      ctx.clearRect(0, 0, cw, ch);
      ctx.globalCompositeOperation = isL ? 'source-over' : 'screen';
      const ox = [cw * (.22 + Math.sin(t * .9) * .1 + (m.x - .5) * .16), cw * (.78 + Math.cos(t * .8) * .1 - (m.x - .5) * .13), cw * (.5 + Math.sin(t * .55 + 1.5) * .14 + (m.x - .5) * .09)];
      const oy = [ch * (.14 + Math.cos(t * .7) * .08 + (m.y - .5) * .11), ch * (.2 + Math.sin(t * .65) * .08 + (m.y - .5) * .09), ch * (.86 + Math.cos(t * .6) * .08)];
      const or = [maxD * .54, maxD * .48, maxD * .46];
      const oa = [(isL ? .19 : .24) * boost, (isL ? .15 : .18) * boost, (isL ? .12 : .15) * boost];
      for (let i = 0; i < 3; i++) {
        const g = ctx.createRadialGradient(ox[i], oy[i], 0, ox[i], oy[i], or[i]);
        const rgb = `${cur[i][0] | 0},${cur[i][1] | 0},${cur[i][2] | 0}`;
        g.addColorStop(0, `rgba(${rgb},${oa[i]})`); g.addColorStop(.5, `rgba(${rgb},${oa[i] * .34})`); g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
      }
      for (const p of pts) {
        p.x = (p.x + p.vx + 1) % 1; p.y = (p.y + p.vy + 1) % 1;
        const a = (.18 + .2 * Math.sin(t * 2 + p.p)) * (isL ? .45 : .72);
        const px = p.x * cw + (m.x - .5) * 14, py = p.y * ch + (m.y - .5) * 10;
        ctx.beginPath(); ctx.arc(px, py, curTheme === 'pride' ? p.r * 1.25 : p.r, 0, 6.283);
        ctx.fillStyle = curTheme === 'pride' ? `hsla(${p.hue},88%,62%,${(a * 1.25).toFixed(2)})` : isL ? `rgba(0,113,227,${a})` : `rgba(210,232,255,${a})`; ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (!reduced) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();

// [UI] rAF-throttled glass spotlight tracking
let spotRaf = 0, spotEv = null;
document.addEventListener('pointermove', e => {
  spotEv = e;
  if (spotRaf) return;
  spotRaf = requestAnimationFrame(() => {
    spotRaf = 0;
    const el = spotEv.target.closest?.('.liquid-glass');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (spotEv.clientX - r.left) + 'px');
    el.style.setProperty('--my', (spotEv.clientY - r.top) + 'px');
  });
}, { passive: true });

// [UI] Golden-Ratio Fixed-Side Preview (top-safe, zero left/right jumping)
function positionFloatingPreview(el, anchorRect) {
  const GAP = 24, TOP_SAFE = 78, tw = el.offsetWidth || 380, th = el.offsetHeight || 340;
  const onRightCard = anchorRect && typeof anchorRect === 'object' ? (anchorRect.left + anchorRect.width * 0.5) > innerWidth * 0.58 : (anchorRect > innerWidth * 0.58);
  const x = onRightCard ? GAP : Math.max(GAP, innerWidth - tw - GAP);
  const y = Math.max(TOP_SAFE, Math.min(innerHeight - th - GAP, (innerHeight - th) / 2));
  el.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
}

function setImageView(mode) {
  const m = ['list','grid','compact'].includes(mode) ? mode : 'list';
  const list = $('img_list');
  list.classList.remove('view-list','view-grid','view-compact');
  list.classList.add('view-' + m);
  document.querySelectorAll('#img_view_toggle .view-btn').forEach(b => b.classList.toggle('active', b.dataset.view === m));
  try { localStorage.setItem('lfs_img_view', m); } catch (_) {}
}
try { const v = localStorage.getItem('lfs_img_view'); if (v) setImageView(v); } catch (_) {}

// [UI] Custom Frosted Select Popover
const selectPopover = $('ui_select_popover');
let activeSelect = null;
const CHECK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
const CHEV_SVG = `<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;

function closeSelect() {
  selectPopover.classList.remove('open');
  if (activeSelect) { activeSelect.tr.classList.remove('open'); activeSelect.tr.setAttribute('aria-expanded', 'false'); activeSelect = null; }
}
document.querySelectorAll('select.ui-native-select').forEach(sel => {
  const tr = document.createElement('button');
  tr.type = 'button'; tr.className = 'ui-select-trigger'; tr.setAttribute('aria-haspopup', 'listbox'); tr.setAttribute('aria-expanded', 'false');
  const lbl = document.createElement('span');
  const sync = () => { lbl.textContent = sel.options[sel.selectedIndex]?.textContent || ''; };
  sync(); tr.appendChild(lbl); tr.insertAdjacentHTML('beforeend', CHEV_SVG);
  sel.parentNode.insertBefore(tr, sel.nextSibling);
  sel.addEventListener('change', sync);
  tr.addEventListener('click', e => {
    e.stopPropagation();
    if (activeSelect?.sel === sel) return closeSelect();
    closeSelect();
    activeSelect = { sel, tr }; tr.classList.add('open'); tr.setAttribute('aria-expanded', 'true');
    const frag = document.createDocumentFragment();
    for (const opt of sel.options) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ui-select-option' + (opt.value === sel.value ? ' selected' : '');
      b.innerHTML = `<span>${escapeHtml(opt.textContent)}</span>${CHECK_SVG}`;
      b.onclick = ev => { ev.stopPropagation(); sel.value = opt.value; sync(); sel.dispatchEvent(new Event('change', { bubbles: true })); closeSelect(); };
      frag.appendChild(b);
    }
    selectPopover.replaceChildren(frag);
    selectPopover.scrollTop = 0;
    const r = tr.getBoundingClientRect(), pad = 12, gap = 6;
    const spaceBelow = innerHeight - r.bottom - pad - gap, spaceAbove = r.top - pad - gap;
    selectPopover.style.minWidth = Math.max(r.width, 200) + 'px';
    selectPopover.style.maxHeight = '320px';
    const naturalH = Math.min(selectPopover.scrollHeight, 320);
    const openUp = spaceBelow < naturalH && spaceAbove > spaceBelow;
    const avail = Math.max(120, Math.min(320, openUp ? spaceAbove : spaceBelow));
    selectPopover.style.maxHeight = avail + 'px';
    const finalH = Math.min(selectPopover.scrollHeight, avail);
    selectPopover.classList.toggle('flip-up', openUp);
    selectPopover.style.top = (openUp ? Math.max(pad, r.top - finalH - gap) : Math.min(innerHeight - finalH - pad, r.bottom + gap)) + 'px';
    selectPopover.style.left = Math.max(pad, Math.min(r.left, innerWidth - selectPopover.offsetWidth - pad)) + 'px';
    selectPopover.classList.add('open');
  });
});
document.addEventListener('click', closeSelect);
addEventListener('scroll', closeSelect, { passive: true });
addEventListener('resize', closeSelect, { passive: true });

// [UI] Stats, Theme, Tabs, Modals, Toast
let totalProcessed = 0, totalSaved = 0, toastTimer = 0;
function recordStats(n, bytes) {
  totalProcessed += n; totalSaved += Math.max(0, bytes);
  $('stat_processed').textContent = `${totalProcessed} 個檔案`;
  $('stat_saved').textContent = formatSize(totalSaved);
}
function showToast(msg, ok = false) {
  const el = $('toast_island');
  $('toast_text').textContent = msg; el.classList.toggle('success', ok); el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
function applyTheme(t, persist = true) {
  document.documentElement.setAttribute('data-theme', t);
  $('theme_icon_sun').style.display = t === 'dark' ? '' : 'none';
  $('theme_icon_sunlit').style.display = (t === 'light' || t === 'pride') ? '' : 'none';
  $('theme_icon_moon').style.display = t === 'sunlit' ? '' : 'none';
  const egg = $('pride_egg_btn');
  if (egg) egg.classList.toggle('active', t === 'pride');
  const mt = $('meta_theme_color');
  if (mt) mt.setAttribute('content', t === 'pride' ? '#faf7ff' : t === 'sunlit' ? '#fbf5ec' : t === 'light' ? '#f5f5f7' : '#000000');
  if (persist) { try { localStorage.setItem('lfs_theme', t); } catch (_) {} }
}
function togglePrideEgg() {
  const cur = document.documentElement.getAttribute('data-theme') || 'dark';
  if (cur === 'pride') {
    const hr = new Date().getHours();
    const fallback = (hr >= 5 && hr < 12) ? 'light' : (hr >= 12 && hr < 18) ? 'sunlit' : 'dark';
    applyTheme(fallback, true); triggerAmbientPulse();
    showToast(L('Back to standard theme', '已切回日常時段外觀', 'Tema estándar activado'));
  } else {
    applyTheme('pride', true); triggerAmbientPulse();
    showToast('🏳️‍🌈 Pride Aurora Mode!', true);
  }
}
function toggleTheme() {
  const order = ['light', 'sunlit', 'dark'];
  const cur = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  applyTheme(next, true); triggerAmbientPulse();
  const msg = next === 'light' ? L('Morning Light Mode', '已切換至晨間淺色外觀', 'Modo Claro Matinal')
            : next === 'sunlit' ? L('Warm Sunlit Mode', '已切換至陽光暖橘外觀', 'Modo Luz Solar Cálida')
            : L('Night Dark Mode', '已切換至夜晚深色外觀', 'Modo Oscuro Nocturno');
  showToast(msg);
}
(() => {
  let saved = '';
  try { saved = localStorage.getItem('lfs_theme') || ''; } catch (_) {}
  if (saved === 'light' || saved === 'sunlit' || saved === 'dark' || saved === 'pride') applyTheme(saved, false);
  else {
    const now = new Date(), mo = now.getMonth(), hr = now.getHours();
    const auto = mo === 5 ? 'pride' : (hr >= 5 && hr < 12) ? 'light' : (hr >= 12 && hr < 18) ? 'sunlit' : 'dark';
    applyTheme(auto, false);
  }
})();

function updateTabIndicator() {
  const a = document.querySelector('.tab-btn.active'), ind = $('tab_indicator');
  if (a && ind) { ind.style.width = a.offsetWidth + 'px'; ind.style.transform = `translateX(${a.offsetLeft - 5}px)`; }
}
addEventListener('load', updateTabIndicator);
addEventListener('resize', updateTabIndicator);

function updateQualitySlider(s) {
  s.style.setProperty('--slider-pct', ((s.value - s.min) / (s.max - s.min)) * 100 + '%');
  $('img_quality_val').textContent = s.value + '%';
}
updateQualitySlider($('img_quality_slider'));

function showBookmarkTip() { $('bookmark_modal').classList.add('open'); }
function closeBookmarkTip() { $('bookmark_modal').classList.remove('open'); }
function openLegalModal() { $('legal_modal').classList.add('open'); }
function closeLegalModal() { $('legal_modal').classList.remove('open'); }
function openCmdPalette() { $('cmd_modal').classList.add('open'); const i = $('cmd_search_input'); i.value = ''; filterCmdItems(''); setTimeout(() => i.focus(), 50); }
function closeCmdPalette() { $('cmd_modal').classList.remove('open'); }
function runCmd(fn) { closeCmdPalette(); fn(); }
function filterCmdItems(q) {
  const s = (q || '').trim().toLowerCase();
  document.querySelectorAll('#cmd_list .cmd-item').forEach(b => { b.style.display = !s || (b.textContent + ' ' + (b.dataset.kw || '')).toLowerCase().includes(s) ? 'flex' : 'none'; });
}
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdPalette(); }
  else if (e.key === 'Escape') { closeBookmarkTip(); closeLegalModal(); closeCmdPalette(); closeCompareModal(); closeMobilePreview(); closeSelect(); }
});

// [MOBILE] Golden-Ratio Tap Lightbox (zero scroll interference on iOS & Android)
const canHover = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
let mobilePreviewUrl = '', mobilePreviewTok = 0;
function closeMobilePreview() {
  mobilePreviewTok++;
  $('mobile_preview_modal').classList.remove('open');
  const img = $('mobile_preview_img'), cv = $('mobile_preview_canvas');
  img.style.display = 'none'; img.removeAttribute('src');
  cv.style.display = 'none'; cv.width = cv.height = 0;
  if (mobilePreviewUrl) { URL.revokeObjectURL(mobilePreviewUrl); mobilePreviewUrl = ''; }
}
function openMobileImgPreview(item) {
  const srcBlob = item?.convertedBlob || (item?.isHeic ? item.heicBlob : item?.file);
  if (!srcBlob) return;
  closeMobilePreview();
  const img = $('mobile_preview_img');
  mobilePreviewUrl = URL.createObjectURL(srcBlob);
  img.src = mobilePreviewUrl;
  img.style.display = 'block';
  const dims = item.status === 'done' && item.outW ? `${item.outW}×${item.outH}px` : (item.origW ? `${item.origW}×${item.origH}px` : '');
  $('mobile_preview_title').textContent = item.name;
  $('mobile_preview_meta').textContent = `${item.status === 'done' ? '轉檔後' : '原圖'}${dims ? ' · ' + dims : ''} · ${formatSize(item.convertedBlob ? item.convertedSize : item.size)}`;
  $('mobile_preview_modal').classList.add('open');
}
async function openMobilePdfPreview(p) {
  if (!p?.pdfDoc) return;
  closeMobilePreview();
  const tok = ++mobilePreviewTok;
  $('mobile_preview_title').textContent = `第 ${p.pageNum} 頁 · ${p.sourceFileName}`;
  $('mobile_preview_meta').textContent = '渲染中...';
  $('mobile_preview_modal').classList.add('open');
  try {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const page = await p.pdfDoc.getPage(p.pageIndex + 1);
    if (tok !== mobilePreviewTok) { page.cleanup(); return; }
    const rot = ((page.rotate || 0) + p.rotation) % 360;
    const base = page.getViewport({ scale: 1, rotation: rot });
    const maxW = Math.min(innerWidth * 0.84, 460), maxH = Math.min(innerHeight * 0.54, 480);
    const fit = Math.min(maxW / base.width, maxH / base.height);
    const vp = page.getViewport({ scale: fit * dpr, rotation: rot });
    const cv = $('mobile_preview_canvas');
    cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
    cv.style.width = Math.round(vp.width / dpr) + 'px'; cv.style.height = Math.round(vp.height / dpr) + 'px';
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    page.cleanup();
    if (tok !== mobilePreviewTok) { cv.width = cv.height = 0; return; }
    cv.style.display = 'block';
    $('mobile_preview_meta').textContent = `${Math.round(base.width)}×${Math.round(base.height)} pt`;
  } catch (e) { console.warn('手機預覽渲染失敗', e); }
}

// [UI] Before/After Split Compare
const cmpStage = $('compare_stage'), cmpAfter = $('compare_after_wrap'), cmpDiv = $('compare_divider');
let cmpDrag = false;
const setCmp = x => { const r = cmpStage.getBoundingClientRect(), p = Math.max(0, Math.min(100, ((x - r.left) / Math.max(r.width, 1)) * 100)); cmpAfter.style.clipPath = `inset(0 0 0 ${p}%)`; cmpDiv.style.left = p + '%'; };
cmpStage.addEventListener('pointerdown', e => { cmpDrag = true; cmpStage.setPointerCapture(e.pointerId); setCmp(e.clientX); });
cmpStage.addEventListener('pointermove', e => { if (cmpDrag) setCmp(e.clientX); });
cmpStage.addEventListener('pointerup', () => { cmpDrag = false; });
let cmpBeforeUrl = '', cmpAfterUrl = '';
function openCompareModal(id) {
  const item = imageQueue.find(i => i.id === id);
  if (!item?.convertedBlob) return;
  closeCompareModal();
  const origSrc = item.heicBlob || item.file;
  cmpBeforeUrl = origSrc ? URL.createObjectURL(origSrc) : '';
  cmpAfterUrl = URL.createObjectURL(item.convertedBlob);
  $('compare_before_img').src = cmpBeforeUrl;
  $('compare_after_img').src = cmpAfterUrl;
  $('compare_title').textContent = `前後畫質對比 — ${item.name}`;
  $('compare_before_badge').textContent = `原圖 · ${formatSize(item.size)}`;
  $('compare_after_badge').textContent = `轉檔後 · ${formatSize(item.convertedSize)}`;
  cmpAfter.style.clipPath = 'inset(0 0 0 50%)'; cmpDiv.style.left = '50%';
  $('compare_modal').classList.add('open');
}
function closeCompareModal() {
  $('compare_modal').classList.remove('open');
  $('compare_before_img').removeAttribute('src');
  $('compare_after_img').removeAttribute('src');
  if (cmpBeforeUrl) { URL.revokeObjectURL(cmpBeforeUrl); cmpBeforeUrl = ''; }
  if (cmpAfterUrl) { URL.revokeObjectURL(cmpAfterUrl); cmpAfterUrl = ''; }
}
function selectCompressTier(card) {
  document.querySelectorAll('#pdf_tier_grid .tier-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected'); $('pdf_compress_profile').value = card.dataset.profile;
}

if (typeof pdfjsLib !== 'undefined') pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';

function switchTab(btn) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(el => { el.classList.remove('active'); el.setAttribute('aria-selected', 'false'); });
  $(btn.dataset.tab).classList.add('active');
  hideZoomTooltip(); hideImgZoom(); closeSelect();
  btn.classList.add('active'); btn.setAttribute('aria-selected', 'true');
  updateTabIndicator();
  if (btn.dataset.palette !== undefined) setAmbientPalette(+btn.dataset.palette);
}

const ICONS = {
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  unlock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`,
  dl: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  cmp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/></svg>`,
  x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  rot: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4.5 13.5h6.5L10 22l9.5-11.5H13L13 2z"/></svg>`,
  zoom: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`
};

// [IMAGE] Converter Queue & Processing
let imageQueue = [], customAspectRatio = null, isRatioLocked = true, heicChain = Promise.resolve();
const imgDropZone = $('img_drop_zone'), imgFileInput = $('img_file_input');
['dragenter','dragover'].forEach(n => imgDropZone.addEventListener(n, e => { e.preventDefault(); imgDropZone.classList.add('dragover'); }));
['dragleave','drop'].forEach(n => imgDropZone.addEventListener(n, e => { e.preventDefault(); imgDropZone.classList.remove('dragover'); }));
imgDropZone.addEventListener('drop', e => handleImageFiles(e.dataTransfer.files));
imgFileInput.addEventListener('change', e => { handleImageFiles(e.target.files); imgFileInput.value = ''; });
document.addEventListener('paste', e => { if ($('tab_image').classList.contains('active')) { const f = Array.from(e.clipboardData?.files || []); if (f.length) handleImageFiles(f); } });
$('tab_image').addEventListener('dragover', e => e.preventDefault());
$('tab_image').addEventListener('drop', e => { e.preventDefault(); if (!e.target.closest('#img_drop_zone')) handleImageFiles(e.dataTransfer.files); });

function onFormatChange() { $('quality_group').style.opacity = $('img_target_format').value === 'image/png' ? '.38' : '1'; }
function onSizeTargetChange() { $('target_custom_row').style.display = $('img_size_target').value === 'custom' ? '' : 'none'; }
function getTargetBytes(item) {
  return window.QuC.utils.getTargetBytes($('img_size_target').value, item.size, $('target_custom_mb').value);
}
function onResizeModeChange() {
  const mode = $('img_resize_mode').value, row = $('custom_size_row');
  if (mode === 'custom') {
    row.classList.add('visible');
    const first = imageQueue.find(i => i.origW);
    if (first && !$('custom_w').value) { $('custom_w').value = first.origW; $('custom_h').value = first.origH; customAspectRatio = first.origW / first.origH; }
  } else row.classList.remove('visible');
}
function toggleLockRatio() {
  isRatioLocked = !isRatioLocked;
  const b = $('lock_ratio_btn'); b.innerHTML = isRatioLocked ? ICONS.lock : ICONS.unlock; b.classList.toggle('locked', isRatioLocked);
  if (isRatioLocked) { const w = +$('custom_w').value, h = +$('custom_h').value; if (w && h) customAspectRatio = w / h; }
}
function onCustomWChange() { if (isRatioLocked && customAspectRatio) { const w = +$('custom_w').value; if (w) $('custom_h').value = Math.round(w / customAspectRatio); } }
function onCustomHChange() { if (isRatioLocked && customAspectRatio) { const h = +$('custom_h').value; if (h) $('custom_w').value = Math.round(h * customAspectRatio); } }

let imgSessionId = 0, thumbChain = Promise.resolve();
function makeSmallThumb(blob, maxDim = 240) {
  return window.QuC.image.makeSmallThumb(blob, maxDim, 0.78);
}

function updateImageCard(item) {
  const card = $('card_' + item.id);
  if (!card) return;
  card.className = 'item-card liquid-glass' + (item.status !== 'ready' ? ` status-${item.status}` : '');
  const img = card.querySelector('.item-thumb');
  if (img && item.thumbUrl && img.src !== item.thumbUrl) img.src = item.thumbUrl;
  const meta = card.querySelector('.item-meta');
  if (meta) {
    let st = '<span class="tag tag-neutral">待處理</span>';
    if (item.status === 'converting') st = `<span class="tag tag-active"><span class="spinner" style="width:10px;height:10px;border-width:2px"></span>處理中</span>`;
    else if (item.status === 'done') {
      const sv = Math.round((1 - item.convertedSize / item.size) * 100);
      const miss = item.targetBytes && item.convertedSize > item.targetBytes * 1.02;
      st = `<span class="tag tag-success">✓ ${item.outW}×${item.outH}px · ${formatSize(item.convertedSize)}</span><span class="tag ${sv >= 0 ? 'tag-success' : 'tag-active'}">${sv >= 0 ? '縮小 ' + sv + '%' : '變大 ' + (-sv) + '%'}</span>${miss ? '<span class="tag tag-danger">未達目標</span>' : ''}`;
    } else if (item.status === 'error') st = '<span class="tag tag-danger">✕ 失敗</span>';
    meta.innerHTML = `<span>${item.origW ? `${item.origW}×${item.origH}px · ` : ''}${formatSize(item.size)}</span>${item.isHeic ? '<span class="tag tag-heic">HEIC</span>' : ''}${st}`;
  }
  const acts = card.querySelector('.item-actions');
  if (acts) {
    acts.innerHTML = `${item.convertedBlob ? `<button class="btn btn-secondary btn-sm" onclick="openCompareModal('${item.id}')" type="button" title="前後畫質對比">${ICONS.cmp}<span>對比</span></button><button class="btn btn-secondary btn-sm" onclick="downloadSingleImage('${item.id}')" type="button">${ICONS.dl}<span>${item.downloaded ? '已下載' : '下載'}</span></button>` : ''}<button class="icon-btn danger" onclick="removeImage('${item.id}')" title="移除" type="button">${ICONS.x}</button>`;
  }
}

function revokeItemUrls(item) {
  if (!item) return;
  if (item.thumbUrl) { URL.revokeObjectURL(item.thumbUrl); item.thumbUrl = ''; }
  item.file = item.convertedBlob = item.heicBlob = null;
}
async function handleImageFiles(fileList) {
  const files = Array.from(fileList || []).filter(f => /\.(heic|heif|png|jpe?g|webp|bmp)$/i.test(f.name) || f.type.startsWith('image/'));
  if (!files.length) return;
  const sid = imgSessionId;
  const added = [];
  for (const file of files) {
    const isHeic = /\.(heic|heif)$/i.test(file.name);
    const item = { id: 'img_' + Math.random().toString(36).slice(2, 11), file, name: file.name, size: file.size, isHeic, status: 'ready', convertedBlob: null, convertedSize: 0, thumbUrl: '', origW: null, origH: null, heicBlob: null };
    imageQueue.push(item); added.push(item);
  }
  renderImageList(); $('btn_convert_all').disabled = false; $('btn_imgs_to_pdf').disabled = false; triggerAmbientPulse(); showToast(`已載入 ${added.length} 張圖片`);
  for (const item of added) {
    if (!item.isHeic) {
      thumbChain = thumbChain.then(async () => {
        if (sid !== imgSessionId || !imageQueue.includes(item) || !item.file) return;
        try {
          const r = await makeSmallThumb(item.file, 240);
          if (sid !== imgSessionId || !imageQueue.includes(item)) { URL.revokeObjectURL(r.url); return; }
          if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
          item.thumbUrl = r.url; item.origW = r.w; item.origH = r.h;
          updateImageCard(item);
        } catch (e) { console.warn('縮圖產生失敗', item.name, e); }
      });
    } else {
      heicChain = heicChain.then(async () => {
        if (sid !== imgSessionId || !imageQueue.includes(item) || !item.file) return;
        try {
          let b = await heic2any({ blob: item.file, toType: 'image/jpeg', quality: .92 });
          if (Array.isArray(b)) b = b[0];
          if (sid !== imgSessionId || !imageQueue.includes(item)) return;
          item.heicBlob = b;
          const r = await makeSmallThumb(b, 240);
          if (sid !== imgSessionId || !imageQueue.includes(item)) { URL.revokeObjectURL(r.url); return; }
          if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
          item.thumbUrl = r.url; item.origW = r.w; item.origH = r.h;
          updateImageCard(item);
        } catch (e) { console.warn('HEIC 預覽失敗', item.name, e); }
      });
    }
  }
}

const imgZoomTip = $('img_zoom_tooltip'), imgZoomImg = $('img_zoom_img'), imgZoomLabel = $('img_zoom_label');
let imgZoomToken = 0, imgZoomUrl = '';
function hideImgZoom() {
  imgZoomToken++; imgZoomTip.classList.remove('visible');
  imgZoomImg.onload = null; imgZoomImg.removeAttribute('src');
  if (imgZoomUrl) { URL.revokeObjectURL(imgZoomUrl); imgZoomUrl = ''; }
}
function showImgZoom(item, anchorRect) {
  const srcBlob = item?.convertedBlob || item?.heicBlob || (!item?.isHeic ? item?.file : null);
  if (!srcBlob) return;
  hideImgZoom();
  const tok = ++imgZoomToken;
  const u = URL.createObjectURL(srcBlob);
  imgZoomUrl = u;
  imgZoomImg.onload = () => {
    if (tok !== imgZoomToken) return;
    const dims = item.status === 'done' && item.outW ? `${item.outW}×${item.outH}px` : (item.origW ? `${item.origW}×${item.origH}px` : '');
    imgZoomLabel.textContent = `${item.status === 'done' ? '轉檔後' : '原圖'} · ${dims} · ${item.name}`;
    imgZoomTip.classList.add('visible');
    positionFloatingPreview(imgZoomTip, anchorRect);
  };
  imgZoomImg.src = u;
}
const imgListEl = $('img_list');
imgListEl.addEventListener('mouseover', e => {
  if (!canHover()) return;
  const t = e.target.closest('.item-thumb');
  if (t) showImgZoom(imageQueue.find(i => i.id === t.dataset.id), t.getBoundingClientRect());
});
imgListEl.addEventListener('mouseout', e => { if (e.target.closest('.item-thumb')) hideImgZoom(); });
imgListEl.addEventListener('click', e => {
  if (canHover()) return;
  const t = e.target.closest('.item-thumb');
  if (t) { const it = imageQueue.find(i => i.id === t.dataset.id); if (it) openMobileImgPreview(it); }
});

function renderImageList() {
  const frag = document.createDocumentFragment();
  for (const item of imageQueue) {
    const card = document.createElement('div');
    card.className = 'item-card liquid-glass' + (item.status !== 'ready' ? ` status-${item.status}` : '');
    card.id = 'card_' + item.id;
    const thumb = item.thumbUrl || `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='58' height='58'><rect width='58' height='58' fill='%23141418' rx='12'/><text x='29' y='33' text-anchor='middle' font-family='sans-serif' font-weight='600' font-size='11' fill='%2386868b'>${item.isHeic ? 'HEIC' : 'IMG'}</text></svg>`;
    let st = '<span class="tag tag-neutral">待處理</span>';
    if (item.status === 'converting') st = `<span class="tag tag-active"><span class="spinner" style="width:10px;height:10px;border-width:2px"></span>處理中</span>`;
    else if (item.status === 'done') {
      const sv = Math.round((1 - item.convertedSize / item.size) * 100);
      const miss = item.targetBytes && item.convertedSize > item.targetBytes * 1.02;
      st = `<span class="tag tag-success">✓ ${item.outW}×${item.outH}px · ${formatSize(item.convertedSize)}</span><span class="tag ${sv >= 0 ? 'tag-success' : 'tag-active'}">${sv >= 0 ? '縮小 ' + sv + '%' : '變大 ' + (-sv) + '%'}</span>${miss ? '<span class="tag tag-danger">未達目標</span>' : ''}`;
    } else if (item.status === 'error') st = '<span class="tag tag-danger">✕ 失敗</span>';
    card.innerHTML = `<div class="rim-glow"></div><img src="${thumb}" class="item-thumb" data-id="${item.id}" alt=""><div class="item-info"><div class="item-name">${escapeHtml(item.name)}</div><div class="item-meta"><span>${item.origW ? `${item.origW}×${item.origH}px · ` : ''}${formatSize(item.size)}</span>${item.isHeic ? '<span class="tag tag-heic">HEIC</span>' : ''}${st}</div></div><div class="item-actions">${item.convertedBlob ? `<button class="btn btn-secondary btn-sm" onclick="openCompareModal('${item.id}')" type="button" title="前後畫質對比">${ICONS.cmp}<span>對比</span></button><button class="btn btn-secondary btn-sm" onclick="downloadSingleImage('${item.id}')" type="button">${ICONS.dl}<span>${item.downloaded ? '已下載' : '下載'}</span></button>` : ''}<button class="icon-btn danger" onclick="removeImage('${item.id}')" title="移除" type="button">${ICONS.x}</button></div>`;
    frag.appendChild(card);
  }
  imgListEl.replaceChildren(frag);
  const hdr = $('img_list_header');
  hdr.style.display = imageQueue.length ? 'flex' : 'none';
  if (imageQueue.length) $('img_count_badge').textContent = `${imageQueue.length} 張`;
}

function removeImage(id) {
  hideImgZoom(); closeCompareModal();
  const card = $('card_' + id);
  if (card) { const im = card.querySelector('.item-thumb'); if (im) im.removeAttribute('src'); card.remove(); }
  const it = imageQueue.find(i => i.id === id);
  if (it) revokeItemUrls(it);
  imageQueue = imageQueue.filter(i => i.id !== id);
  const hdr = $('img_list_header');
  hdr.style.display = imageQueue.length ? 'flex' : 'none';
  if (imageQueue.length) { $('img_count_badge').textContent = `${imageQueue.length} 張`; syncImgDownloadActions(); }
  else { $('btn_convert_all').disabled = true; $('btn_imgs_to_pdf').disabled = true; syncImgDownloadActions(); }
}
function clearImageList() {
  if (!imageQueue.length) return;
  imgSessionId++;
  thumbChain = Promise.resolve(); heicChain = Promise.resolve();
  hideImgZoom(); closeCompareModal(); closeMobilePreview();
  imgListEl.querySelectorAll('img').forEach(im => im.removeAttribute('src'));
  imageQueue.forEach(revokeItemUrls);
  imageQueue = [];
  imgListEl.replaceChildren();
  $('img_list_header').style.display = 'none';
  $('btn_convert_all').disabled = true; $('btn_imgs_to_pdf').disabled = true; syncImgDownloadActions();
  showToast('已清空圖片清單');
}

async function processAllImages() {
  const sid = imgSessionId;
  const mime = $('img_target_format').value, q = +$('img_quality_slider').value / 100, rm = $('img_resize_mode').value;
  const cw = parseInt($('custom_w').value) || null, ch = parseInt($('custom_h').value) || null;
  const btn = $('btn_convert_all'), strip = $('img_batch_progress'), bar = $('img_batch_bar'), pctEl = $('img_batch_pct'), lbl = $('img_batch_label');
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span><span>轉檔中...</span>';
  const total = imageQueue.length;
  if (total > 1) { strip.classList.add('visible'); bar.style.width = '0%'; pctEl.textContent = '0%'; }
  let done = 0, saved = 0;
  for (let i = 0; i < total; i++) {
    if (sid !== imgSessionId) break;
    const item = imageQueue[i];
    if (!item || !item.file) continue;
    item.status = 'converting'; updateImageCard(item);
    if (total > 1) lbl.textContent = `正在轉檔第 ${i + 1} / ${total} 張：${item.name}`;
    try {
      let src = item.file;
      if (item.isHeic && item.heicBlob) src = item.heicBlob;
      else if (item.isHeic) { src = await heic2any({ blob: item.file, toType: 'image/jpeg', quality: .95 }); if (Array.isArray(src)) src = src[0]; item.heicBlob = src; }
      if (sid !== imgSessionId) break;
      const tb = getTargetBytes(item);
      const out = await convertImageBlob(src, mime, q, rm, cw, ch, isRatioLocked, tb);
      if (sid !== imgSessionId) break;
      item.targetBytes = tb; item.convertedBlob = out; item.convertedSize = out.size; item.outW = out.outW; item.outH = out.outH; item.downloaded = false;
      try {
        const r = await makeSmallThumb(out, 240);
        if (sid !== imgSessionId) { URL.revokeObjectURL(r.url); break; }
        if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
        item.thumbUrl = r.url;
      } catch (_) {}
      item.status = 'done'; done++; saved += Math.max(0, item.size - out.size);
    } catch (e) { console.error('轉檔失敗:', item.name, e); item.status = 'error'; }
    if (total > 1) { const p = Math.round(((i + 1) / total) * 100); bar.style.width = p + '%'; pctEl.textContent = p + '%'; }
    updateImageCard(item);
  }
  btn.disabled = !imageQueue.length; btn.innerHTML = `${ICONS.bolt}<span>開始轉檔</span>`;
  strip.classList.remove('visible');
  if (done && sid === imgSessionId) { recordStats(done, saved); triggerAmbientPulse(); syncImgDownloadActions(); showToast(`已完成 ${done} 張圖片轉檔`, true); }
}

function convertImageBlob(blob, mime, quality, resizeMode, customW, customH, lockRatio, targetBytes) {
  return window.QuC.image.convertImageBlob(blob, { mime, quality, resizeMode, customW, customH, lockRatio, targetBytes });
}

const HAS_DIR_PICKER = window.QuC.io.hasDirPicker();
if (!HAS_DIR_PICKER && $('opt_pdf_img_dir')) $('opt_pdf_img_dir').remove();
const uniqueFileName = window.QuC.utils.uniqueFileName;
const triggerDownload = window.QuC.io.triggerDownload;

function syncImgDownloadActions() {
  const hasOut = imageQueue.some(i => i.convertedBlob);
  $('btn_dl_all_files').style.display = hasOut ? 'inline-flex' : 'none';
  $('btn_save_folder').style.display = (hasOut && HAS_DIR_PICKER) ? 'inline-flex' : 'none';
  $('btn_zip_all').style.display = hasOut ? 'inline-flex' : 'none';
}
function buildConvertedEntries() {
  const ext = window.QuC.utils.mimeToExt($('img_target_format').value);
  const used = new Set();
  return imageQueue.filter(i => i.convertedBlob).map(it => ({
    item: it,
    blob: it.convertedBlob,
    name: uniqueFileName(`${it.name.replace(/\.[^.]+$/, '')}_converted`, ext, used)
  }));
}
function downloadSingleImage(id) {
  const it = imageQueue.find(i => i.id === id);
  if (!it?.convertedBlob) return;
  const ext = window.QuC.utils.mimeToExt($('img_target_format').value);
  triggerDownload(it.convertedBlob, `${it.name.replace(/\.[^.]+$/, '')}_converted.${ext}`);
  it.downloaded = true; updateImageCard(it);
}
async function downloadAllImagesIndividually() {
  const entries = buildConvertedEntries();
  if (!entries.length) return;
  const btn = $('btn_dl_all_files'); btn.disabled = true;
  try {
    await window.QuC.io.downloadFilesSequentially(entries, (_i, _t, _n, it) => { it.downloaded = true; updateImageCard(it); });
    showToast(`已逐檔下載 ${entries.length} 張圖片（若瀏覽器攔截請允許下載多個檔案）`, true);
  } finally { btn.disabled = false; }
}
async function saveAllImagesToFolder() {
  if (!HAS_DIR_PICKER) return;
  const entries = buildConvertedEntries();
  if (!entries.length) return;
  const btn = $('btn_save_folder'); btn.disabled = true;
  try {
    const dirName = await window.QuC.io.saveFilesToFolder(entries, (_i, _t, _n, it) => { it.downloaded = true; updateImageCard(it); });
    if (dirName) showToast(`已將 ${entries.length} 張圖片直接存入資料夾「${dirName}」`, true);
  } catch (e) { showToast('存入資料夾失敗：' + e.message); }
  finally { btn.disabled = false; }
}
async function downloadAllZip() {
  const entries = buildConvertedEntries();
  if (!entries.length) return;
  triggerDownload(await window.QuC.io.buildZipBlob(entries), `Converted_Images_${new Date().toISOString().slice(0, 10)}.zip`);
  showToast('ZIP 壓縮檔已開始下載', true);
}
async function exportImagesToPdf() {
  if (!imageQueue.length) return showToast('請先加入圖片');
  const btn = $('btn_imgs_to_pdf'), strip = $('img_batch_progress'), bar = $('img_batch_bar'), pctEl = $('img_batch_pct'), lbl = $('img_batch_label');
  const origHtml = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span><span>合併中...</span>';
  strip.classList.add('visible'); bar.style.width = '0%'; pctEl.textContent = '0%';
  try {
    const payload = imageQueue.map(item => ({ name: item.name, isHeic: item.isHeic, file: item.file, blob: item.convertedBlob || (item.isHeic ? item.heicBlob : item.file) }));
    const pdfBlob = await window.QuC.image.mergeImagesToPdf(payload, (i, total, name) => {
      lbl.textContent = `正在合併第 ${i + 1} / ${total} 張圖片：${name}`;
      const p = Math.round(((i + 1) / total) * 95);
      bar.style.width = p + '%'; pctEl.textContent = p + '%';
    });
    triggerDownload(pdfBlob, `QuC_Images_${new Date().toISOString().slice(0, 10)}.pdf`);
    recordStats(imageQueue.length, 0); triggerAmbientPulse(); showToast(`已將 ${imageQueue.length} 張圖片合併為 PDF`, true);
  } catch (e) { console.error('圖片合併 PDF 失敗:', e); showToast('合併失敗：' + e.message); }
  finally {
    btn.disabled = !imageQueue.length; btn.innerHTML = origHtml;
    strip.classList.remove('visible');
  }
}

// [PDF-PAGES] 2000-Page Textbook Engine (Lazy IO + LRU Canvas Pool + Chunking + Batch Export)
let pdfPagesList = [], sortableInstance = null, pdfChunkSize = 0, pdfChunkIdx = 0;
const hqThumbCache = new Map(), liveThumbs = new Map(), visibleIds = new Set(), renderQueue = [], loadedPdfDocs = new Set();
const MAX_CONCURRENT_RENDERS = 2;
const getMaxLiveThumbs = () => pdfPagesList.length > 200 ? 36 : 72;
let activeRenders = 0;
const pdfDropZone = $('pdf_drop_zone'), pdfFileInput = $('pdf_file_input'), pdfGrid = $('pdf_pages_grid');
const zoomTooltip = $('pdf_zoom_tooltip'), zoomCanvas = $('pdf_zoom_canvas'), zoomLabel = $('pdf_zoom_label');

const thumbObserver = new IntersectionObserver(entries => {
  for (const en of entries) {
    const id = en.target.dataset.pid;
    if (!id) continue;
    if (en.isIntersecting) { visibleIds.add(id); enqueueThumb(id); }
    else visibleIds.delete(id);
  }
}, { rootMargin: '450px 0px' });

function enqueueThumb(id) {
  const p = pdfPagesList.find(i => i.id === id);
  if (!p || p.canvasThumb || p._queued) return;
  p._queued = true; renderQueue.push(p); pumpThumbQueue();
}
function pumpThumbQueue() {
  while (activeRenders < MAX_CONCURRENT_RENDERS && renderQueue.length) {
    const p = renderQueue.shift();
    if (!p || !visibleIds.has(p.id)) { if (p) p._queued = false; continue; }
    activeRenders++;
    (async () => {
      try {
        const pv = pdfGrid.querySelector(`.page-preview[data-pid="${p.id}"]`);
        if (!pv) return;
        const page = await p.pdfDoc.getPage(p.pageIndex + 1);
        const c = await renderThumb(page, p.rotation);
        page.cleanup();
        if (!pv.isConnected) { c.width = c.height = 0; return; }
        p.canvasThumb = p._thumbEl = c;
        pv.querySelector('.page-placeholder')?.remove();
        pv.prepend(c);
        liveThumbs.delete(p.id); liveThumbs.set(p.id, p);
        evictOldThumbs();
      } catch (e) { console.warn('縮圖渲染失敗', p.pageNum, e); }
      finally { p._queued = false; activeRenders--; pumpThumbQueue(); }
    })();
  }
}
function releaseThumb(p) {
  if (!p) return;
  if (p._thumbEl) { p._thumbEl.width = p._thumbEl.height = 0; p._thumbEl.remove(); }
  p.canvasThumb = p._thumbEl = null;
  liveThumbs.delete(p.id);
}
function evictOldThumbs() {
  const cap = getMaxLiveThumbs();
  if (liveThumbs.size <= cap) return;
  for (const [id, p] of liveThumbs) {
    if (liveThumbs.size <= cap) break;
    if (visibleIds.has(id)) continue;
    const pv = pdfGrid.querySelector(`.page-preview[data-pid="${id}"]`);
    releaseThumb(p);
    if (pv && !pv.querySelector('.page-placeholder')) {
      const ph = document.createElement('div'); ph.className = 'page-placeholder'; ph.textContent = `P.${p.pageNum}`;
      pv.prepend(ph);
    }
  }
}

['dragenter','dragover'].forEach(n => pdfDropZone.addEventListener(n, e => { e.preventDefault(); pdfDropZone.classList.add('dragover'); }));
['dragleave','drop'].forEach(n => pdfDropZone.addEventListener(n, e => { e.preventDefault(); pdfDropZone.classList.remove('dragover'); }));
pdfDropZone.addEventListener('drop', async e => { const fs = Array.from(e.dataTransfer.files).filter(f => /\.pdf$/i.test(f.name)); if (fs.length) { await loadInitialPdf(fs[0]); if (fs.length > 1) await appendPdfFiles(fs.slice(1)); } });
pdfFileInput.addEventListener('change', async e => { const fs = Array.from(e.target.files); pdfFileInput.value = ''; if (fs.length) { await loadInitialPdf(fs[0]); if (fs.length > 1) await appendPdfFiles(fs.slice(1)); } });

function destroyPdfDocs() {
  loadedPdfDocs.forEach(d => { try { d.cleanup?.(); } catch (_) {} try { d.destroy(); } catch (_) {} });
  loadedPdfDocs.clear();
}
async function loadInitialPdf(file) {
  liveThumbs.forEach(releaseThumb); liveThumbs.clear(); visibleIds.clear(); renderQueue.length = 0;
  hqThumbCache.forEach(c => { c.width = c.height = 0; }); hqThumbCache.clear();
  destroyPdfDocs(); pdfPagesList = []; pdfChunkIdx = 0; pdfChunkSize = 0;
  await appendPdfFile(file);
  $('pdf_ctrl_bar').style.display = 'flex';
  $('pdf_power_bar').style.display = 'flex';
  $('pdf_adv_panel').style.display = 'block';
  if (pdfPagesList.length > 150) setPdfChunkSize(100, true);
  initSortable();
}
async function appendPdfFiles(list) { $('pdf_append_input').value = ''; for (const f of Array.from(list)) await appendPdfFile(f); }
async function appendPdfFile(file) {
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  loadedPdfDocs.add(doc);
  for (let i = 1; i <= doc.numPages; i++) {
    pdfPagesList.push({ id: 'p_' + Math.random().toString(36).slice(2, 10), srcFile: file, pageIndex: i - 1, rotation: 0, canvasThumb: null, _thumbEl: null, _queued: false, sourceFileName: file.name, pageNum: i, pdfDoc: doc });
  }
  if (pdfPagesList.length > 150 && pdfChunkSize === 0) pdfChunkSize = 100;
  renderPdfGrid(); triggerAmbientPulse(); showToast(`秒開載入 ${file.name}（共 ${doc.numPages} 頁）`, true);
}
async function renderThumb(page, extraRot) {
  const dpr = Math.min(devicePixelRatio || 1, pdfPagesList.length > 200 ? 1.25 : 1.75);
  const rot = ((page.rotate || 0) + extraRot) % 360;
  const base = page.getViewport({ scale: 1, rotation: rot });
  const vp = page.getViewport({ scale: (240 * dpr) / Math.max(base.width, 1), rotation: rot });
  const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise; return c;
}
function getChunkRange() {
  const n = pdfPagesList.length;
  if (!pdfChunkSize || n <= pdfChunkSize) return [0, n];
  const maxIdx = Math.max(0, Math.ceil(n / pdfChunkSize) - 1);
  pdfChunkIdx = Math.max(0, Math.min(pdfChunkIdx, maxIdx));
  const start = pdfChunkIdx * pdfChunkSize;
  return [start, Math.min(n, start + pdfChunkSize)];
}
function setPdfChunkSize(sz, silent = false) {
  pdfChunkSize = sz; pdfChunkIdx = 0;
  document.querySelectorAll('#pdf_chunk_toggle .view-btn').forEach(b => b.classList.toggle('active', +b.dataset.chunk === sz));
  renderPdfGrid();
  if (!silent) showToast(sz ? `已切換為每區 ${sz} 頁顯示` : '已切換為全部頁面顯示（懶載入模式）');
}
function stepPdfChunk(delta) {
  if (!pdfChunkSize) return;
  const maxIdx = Math.max(0, Math.ceil(pdfPagesList.length / pdfChunkSize) - 1);
  const next = Math.max(0, Math.min(maxIdx, pdfChunkIdx + delta));
  if (next !== pdfChunkIdx) { pdfChunkIdx = next; renderPdfGrid(); pdfGrid.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
function initSortable() {
  if (sortableInstance) sortableInstance.destroy();
  sortableInstance = new Sortable(pdfGrid, {
    animation: 180, delay: 180, delayOnTouchOnly: true, touchStartThreshold: 6,
    ghostClass: 'sortable-ghost', chosenClass: 'sortable-chosen',
    onEnd: e => {
      const [start] = getChunkRange();
      pdfPagesList.splice(start + e.newIndex, 0, pdfPagesList.splice(start + e.oldIndex, 1)[0]);
      updatePageNumbers();
    }
  });
}
function renderPdfGrid() {
  thumbObserver.disconnect(); visibleIds.clear(); renderQueue.length = 0;
  liveThumbs.forEach(releaseThumb); liveThumbs.clear();
  const [start, end] = getChunkRange();
  const isHeavy = pdfPagesList.length > 80;
  pdfGrid.classList.toggle('heavy-mode', isHeavy);
  const frag = document.createDocumentFragment();
  for (let i = start; i < end; i++) {
    const p = pdfPagesList[i];
    const card = document.createElement('div'); card.className = 'page-card liquid-glass'; card.id = p.id;
    card.innerHTML = `${isHeavy ? '' : '<div class="rim-glow"></div>'}<div class="page-preview" data-pid="${p.id}"><div class="page-placeholder">P.${p.pageNum}</div><div class="zoom-hint"><span class="zoom-hint-label">${ICONS.zoom}<span>放大預覽</span></span></div></div><div class="page-card-footer"><span class="page-num" id="pnum_${p.id}">#${i + 1}</span><div class="page-actions"><button class="icon-btn" onclick="rotatePage('${p.id}',90)" title="旋轉 90°" type="button">${ICONS.rot}</button><button class="icon-btn danger" onclick="deletePage('${p.id}')" title="刪除" type="button">${ICONS.trash}</button></div></div>`;
    thumbObserver.observe(card.querySelector('.page-preview'));
    frag.appendChild(card);
  }
  pdfGrid.replaceChildren(frag);
  document.querySelectorAll('#pdf_chunk_toggle .view-btn').forEach(b => b.classList.toggle('active', +b.dataset.chunk === pdfChunkSize));
  const paged = pdfChunkSize > 0 && pdfPagesList.length > pdfChunkSize;
  $('btn_chunk_prev').style.display = $('btn_chunk_next').style.display = $('pdf_chunk_info').style.display = paged ? '' : 'none';
  if (paged) {
    const maxIdx = Math.ceil(pdfPagesList.length / pdfChunkSize) - 1;
    $('pdf_chunk_info').textContent = `${start + 1}–${end} / ${pdfPagesList.length}`;
    $('btn_chunk_prev').disabled = pdfChunkIdx <= 0;
    $('btn_chunk_next').disabled = pdfChunkIdx >= maxIdx;
  }
  updatePageNumbers();
}
function jumpToPdfPage() {
  const n = parseInt($('pdf_jump_input').value);
  if (!n || n < 1 || n > pdfPagesList.length) return showToast(`請輸入 1 ～ ${pdfPagesList.length} 的頁碼`);
  const target = pdfPagesList[n - 1];
  if (pdfChunkSize > 0) {
    const cIdx = Math.floor((n - 1) / pdfChunkSize);
    if (cIdx !== pdfChunkIdx) { pdfChunkIdx = cIdx; renderPdfGrid(); }
  }
  requestAnimationFrame(() => {
    const el = $(target.id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('jump-flash');
    setTimeout(() => el.classList.remove('jump-flash'), 1200);
  });
}
const parsePageRanges = window.QuC.utils.parsePageRanges;
async function batchRotateRange() {
  const idxs = parsePageRanges($('pdf_range_input').value, pdfPagesList.length);
  if (!idxs.length) return showToast('請輸入有效頁碼區間，例如 1-30, 500-520');
  for (const i of idxs) {
    const p = pdfPagesList[i]; p.rotation = (p.rotation + 90) % 360;
    if (p._thumbEl) await applyRotation(p);
  }
  showToast(`已旋轉指定區間共 ${idxs.length} 頁`, true);
}
function batchDeleteRange() {
  const idxs = parsePageRanges($('pdf_range_input').value, pdfPagesList.length);
  if (!idxs.length) return showToast('請輸入有效頁碼區間，例如 1-30, 500-520');
  const rm = new Set(idxs);
  pdfPagesList = pdfPagesList.filter((p, i) => {
    if (!rm.has(i)) return true;
    releaseThumb(p);
    for (const k of hqThumbCache.keys()) if (k.startsWith(p.id + '|')) hqThumbCache.delete(k);
    return false;
  });
  if (!pdfPagesList.length) { resetPdfStudio(); return; }
  renderPdfGrid(); showToast(`已刪除指定區間共 ${idxs.length} 頁`, true);
}
async function exportRangePdf() {
  const idxs = parsePageRanges($('pdf_range_input').value, pdfPagesList.length);
  if (!idxs.length) return showToast('請輸入有效頁碼區間，例如 1-30, 500-520');
  await exportPdfPages(idxs.map(i => pdfPagesList[i]), `Extract_${idxs.length}p_${new Date().toISOString().slice(0, 10)}.pdf`);
}

let zoomToken = 0, activeZoomId = null, activeZoomRect = null;
pdfGrid.addEventListener('mouseover', e => {
  if (!canHover()) return;
  const pv = e.target.closest('.page-preview');
  if (!pv || pv.dataset.pid === activeZoomId) return;
  const p = pdfPagesList.find(i => i.id === pv.dataset.pid);
  if (p) { activeZoomId = p.id; activeZoomRect = pv.getBoundingClientRect(); showZoomTooltip(p, activeZoomRect); }
});
pdfGrid.addEventListener('mouseout', e => {
  const pv = e.target.closest('.page-preview');
  if (pv && !pv.contains(e.relatedTarget)) hideZoomTooltip();
});
pdfGrid.addEventListener('click', e => {
  if (canHover()) return;
  const pv = e.target.closest('.page-preview');
  if (pv) { const p = pdfPagesList.find(i => i.id === pv.dataset.pid); if (p) openMobilePdfPreview(p); }
});
addEventListener('scroll', () => { if (activeZoomId && zoomTooltip.classList.contains('visible')) positionFloatingPreview(zoomTooltip, activeZoomRect); }, { passive: true });

async function showZoomTooltip(p, anchorRect) {
  const tok = ++zoomToken, dpr = Math.min(devicePixelRatio || 1, 2);
  const maxW = Math.min(innerWidth * .28, 412), maxH = Math.min(innerHeight * .38, 336);
  const page = await p.pdfDoc.getPage(p.pageIndex + 1);
  if (tok !== zoomToken) return;
  const rot = ((page.rotate || 0) + p.rotation) % 360;
  const base = page.getViewport({ scale: 1, rotation: rot });
  const fit = Math.min(maxW / base.width, maxH / base.height);
  const key = `${p.id}|${rot}|${Math.round(fit * dpr * 100)}`;
  let hq = hqThumbCache.get(key);
  if (!hq) {
    const vp = page.getViewport({ scale: fit * dpr, rotation: rot });
    hq = document.createElement('canvas'); hq.width = Math.floor(vp.width); hq.height = Math.floor(vp.height);
    const ctx = hq.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, hq.width, hq.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    page.cleanup();
    hqThumbCache.set(key, hq);
    if (hqThumbCache.size > 4) { const fk = hqThumbCache.keys().next().value; const old = hqThumbCache.get(fk); if (old) old.width = old.height = 0; hqThumbCache.delete(fk); }
  }
  if (tok !== zoomToken) return;
  zoomCanvas.width = hq.width; zoomCanvas.height = hq.height;
  zoomCanvas.style.width = Math.round(hq.width / dpr) + 'px'; zoomCanvas.style.height = Math.round(hq.height / dpr) + 'px';
  zoomCanvas.getContext('2d').drawImage(hq, 0, 0);
  zoomLabel.textContent = `第 ${p.pageNum} 頁 · ${p.sourceFileName}`;
  zoomTooltip.classList.add('visible');
  positionFloatingPreview(zoomTooltip, anchorRect);
}
function hideZoomTooltip() { zoomToken++; activeZoomId = null; activeZoomRect = null; zoomTooltip.classList.remove('visible'); zoomCanvas.width = zoomCanvas.height = 0; zoomCanvas.style.width = zoomCanvas.style.height = ''; }

function updatePageNumbers() {
  const [start, end] = getChunkRange();
  for (let i = start; i < end; i++) { const el = $(`pnum_${pdfPagesList[i].id}`); if (el) el.textContent = `#${i + 1}`; }
  $('pdf_summary').textContent = `目前共 ${pdfPagesList.length} 頁`;
}
async function applyRotation(p) {
  if (!p._thumbEl?.parentNode) return;
  const page = await p.pdfDoc.getPage(p.pageIndex + 1);
  const c = await renderThumb(page, p.rotation);
  page.cleanup();
  p._thumbEl.width = p._thumbEl.height = 0;
  p._thumbEl.replaceWith(c); p._thumbEl = p.canvasThumb = c;
}
async function rotatePage(id, a) { const p = pdfPagesList.find(i => i.id === id); if (p) { p.rotation = (p.rotation + a) % 360; await applyRotation(p); } }
async function rotateAllPages(a) {
  for (const p of pdfPagesList) { p.rotation = (p.rotation + a) % 360; if (p._thumbEl) await applyRotation(p); }
  showToast(`已將全部 ${pdfPagesList.length} 頁旋轉 90°`);
}
function deletePage(id) {
  const p = pdfPagesList.find(i => i.id === id);
  if (p) releaseThumb(p);
  pdfPagesList = pdfPagesList.filter(i => i.id !== id);
  for (const k of hqThumbCache.keys()) if (k.startsWith(id + '|')) hqThumbCache.delete(k);
  if (!pdfPagesList.length) { resetPdfStudio(); return; }
  if (pdfChunkSize > 0) renderPdfGrid(); else { $(id)?.remove(); updatePageNumbers(); }
}
function resetPdfStudio() {
  thumbObserver.disconnect();
  if (sortableInstance) { sortableInstance.destroy(); sortableInstance = null; }
  pdfGrid.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; });
  liveThumbs.forEach(releaseThumb); liveThumbs.clear(); visibleIds.clear(); renderQueue.length = 0;
  hqThumbCache.forEach(c => { c.width = c.height = 0; }); hqThumbCache.clear();
  pdfPagesList.forEach(p => { p.srcFile = p.pdfDoc = p.canvasThumb = p._thumbEl = null; });
  destroyPdfDocs(); pdfPagesList = []; pdfGrid.replaceChildren();
  $('pdf_ctrl_bar').style.display = $('pdf_power_bar').style.display = $('pdf_adv_panel').style.display = 'none';
  hideZoomTooltip(); closeMobilePreview(); showToast('已重置 PDF 編排工作台');
}
async function exportEditedPdf() {
  if (!pdfPagesList.length) return showToast('目前沒有任何頁面可匯出');
  await exportPdfPages(pdfPagesList, `Reordered_${new Date().toISOString().slice(0, 10)}.pdf`);
}
async function exportPdfToImagesZip() {
  if (!pdfPagesList.length) return showToast('目前沒有任何頁面可匯出');
  const mode = $('pdf_img_export_mode')?.value || 'files';
  const btn = $('btn_export_pdf_imgs'), strip = $('pdf_export_progress'), bar = $('pdf_export_bar'), pctEl = $('pdf_export_pct'), lbl = $('pdf_export_label');
  const origHtml = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span><span>渲染中...</span>';
  strip.classList.add('visible'); bar.style.width = '0%'; pctEl.textContent = '0%';
  try {
    const res = await window.QuC.pdf.exportPdfAsImages(pdfPagesList, mode, (cur, total) => {
      lbl.textContent = `渲染圖片中：第 ${cur} / ${total} 頁`;
      const pct = Math.round((cur / total) * 95);
      bar.style.width = pct + '%'; pctEl.textContent = pct + '%';
    });
    if (res.cancelled) return;
    if (res.zipBlob) {
      triggerDownload(res.zipBlob, `QuC_PDF_Images_${new Date().toISOString().slice(0, 10)}.zip`);
      showToast(`已將 ${res.total} 頁 PDF 匯出為圖片 ZIP`, true);
    } else if (res.dirName) {
      showToast(`已將 ${res.total} 頁 JPG 直接存入資料夾「${res.dirName}」`, true);
    } else {
      showToast(`已逐檔下載 ${res.total} 頁高畫質 JPG`, true);
    }
    recordStats(1, 0); triggerAmbientPulse();
  } catch (e) { console.error('PDF 轉圖片失敗:', e); showToast('匯出失敗：' + e.message); }
  finally {
    btn.disabled = false; btn.innerHTML = origHtml;
    strip.classList.remove('visible');
  }
}
let proSavedSignature = null;
function getProPdfExportOptions() {
  const wmText = ($('pro_wm_text')?.value || '').trim();
  return {
    splitSpreads: !!$('pro_split_spreads')?.checked,
    stripMetadata: !!$('pro_strip_meta')?.checked,
    crop: {
      top: +($('pro_crop_t')?.value || 0),
      bottom: +($('pro_crop_b')?.value || 0),
      left: +($('pro_crop_l')?.value || 0),
      right: +($('pro_crop_r')?.value || 0)
    },
    watermark: wmText ? {
      text: wmText,
      color: $('pro_wm_color')?.value || '#cc0000',
      opacity: (+($('pro_wm_op')?.value || 22)) / 100,
      angle: +($('pro_wm_ang')?.value ?? -30),
      tiled: !!$('pro_wm_tile')?.checked
    } : null,
    pageNumbers: $('pro_pn_on')?.checked ? {
      enabled: true,
      position: $('pro_pn_pos')?.value || 'bottom-center',
      format: $('pro_pn_fmt')?.value || 'slash',
      skipFirst: !!$('pro_pn_skip')?.checked
    } : null,
    signature: proSavedSignature
  };
}
async function splitPdfEveryNPro() {
  if (!pdfPagesList.length) return showToast('目前沒有任何頁面可拆分');
  const n = Math.max(1, parseInt($('pro_split_n').value, 10) || 1);
  const mode = $('pdf_img_export_mode')?.value || 'files';
  const btn = $('btn_pro_split'), strip = $('pdf_export_progress'), bar = $('pdf_export_bar'), pctEl = $('pdf_export_pct'), lbl = $('pdf_export_label');
  btn.disabled = true; strip.classList.add('visible'); bar.style.width = '0%'; pctEl.textContent = '0%';
  try {
    const res = await window.QuC.pdf.splitPdfEveryN(pdfPagesList, n, mode, (cur, total, fname) => {
      const pct = Math.round((cur / total) * 95);
      bar.style.width = pct + '%'; pctEl.textContent = pct + '%'; lbl.textContent = `拆分 PDF (${cur}/${total})：${fname}`;
    }, getProPdfExportOptions());
    if (res.cancelled) return;
    if (res.zipBlob) triggerDownload(res.zipBlob, `QuC_Split_${new Date().toISOString().slice(0, 10)}.zip`);
    recordStats(res.count, 0); triggerAmbientPulse();
    showToast(res.dirName ? `已拆分 ${res.count} 份 PDF 存入「${res.dirName}」` : res.zipBlob ? `已拆分 ${res.count} 份 PDF 並打包 ZIP` : `已逐檔下載 ${res.count} 份拆分 PDF`, true);
  } catch (e) { showToast('拆分失敗：' + e.message); }
  finally { btn.disabled = false; strip.classList.remove('visible'); }
}
async function extractPdfTextPro() {
  if (!pdfPagesList.length) return showToast('目前沒有任何頁面可抽取文字');
  const btn = $('btn_pro_text'), strip = $('pdf_export_progress'), bar = $('pdf_export_bar'), pctEl = $('pdf_export_pct'), lbl = $('pdf_export_label');
  btn.disabled = true; strip.classList.add('visible'); bar.style.width = '0%'; pctEl.textContent = '0%';
  try {
    const text = await window.QuC.pdf.extractPdfText(pdfPagesList, (cur, total) => {
      const pct = Math.round((cur / total) * 95);
      bar.style.width = pct + '%'; pctEl.textContent = pct + '%'; lbl.textContent = `抽取文字：第 ${cur} / ${total} 頁`;
    });
    triggerDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), `QuC_Text_${new Date().toISOString().slice(0, 10)}.txt`);
    recordStats(1, 0); triggerAmbientPulse(); showToast(`已抽取 ${pdfPagesList.length} 頁純文字`, true);
  } catch (e) { showToast('抽取文字失敗：' + e.message); }
  finally { btn.disabled = false; strip.classList.remove('visible'); }
}
const proSigCv = $('pro_sig_canvas'), proSigCtx = proSigCv ? proSigCv.getContext('2d') : null;
let proSigDrawing = false, proSigHasInk = false;
if (proSigCv && proSigCtx) {
  const pt = e => { const r = proSigCv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (proSigCv.width / r.width), y: (e.clientY - r.top) * (proSigCv.height / r.height) }; };
  proSigCv.addEventListener('pointerdown', e => {
    proSigDrawing = true; proSigHasInk = true; proSigCv.setPointerCapture(e.pointerId);
    const p = pt(e); proSigCtx.beginPath(); proSigCtx.moveTo(p.x, p.y);
    proSigCtx.strokeStyle = $('pro_sig_color').value; proSigCtx.lineWidth = 3; proSigCtx.lineCap = 'round'; proSigCtx.lineJoin = 'round';
  });
  proSigCv.addEventListener('pointermove', e => { if (!proSigDrawing) return; const p = pt(e); proSigCtx.lineTo(p.x, p.y); proSigCtx.stroke(); });
  ['pointerup', 'pointercancel'].forEach(ev => proSigCv.addEventListener(ev, () => { proSigDrawing = false; }));
}
function openSignModal() { $('sign_modal').classList.add('open'); }
function closeSignModal() { $('sign_modal').classList.remove('open'); }
function clearProSig() { if (proSigCtx) { proSigCtx.clearRect(0, 0, proSigCv.width, proSigCv.height); proSigHasInk = false; } }
function loadProSigFile(file) {
  if (!file || !proSigCtx) return;
  $('pro_sig_file').value = '';
  const im = new Image(), u = URL.createObjectURL(file);
  im.onload = () => {
    URL.revokeObjectURL(u); proSigCtx.clearRect(0, 0, proSigCv.width, proSigCv.height);
    const sc = Math.min(proSigCv.width / Math.max(im.width, 1), proSigCv.height / Math.max(im.height, 1));
    proSigCtx.drawImage(im, (proSigCv.width - im.width * sc) / 2, (proSigCv.height - im.height * sc) / 2, im.width * sc, im.height * sc);
    proSigHasInk = true;
  };
  im.src = u;
}
function saveProSig() {
  if (!proSigHasInk) return showToast('請先手寫或上傳簽名圖');
  const pNum = parseInt($('pro_sig_page').value, 10) || 0;
  proSavedSignature = {
    pngBytes: window.QuC.utils.dataUrlToU8(proSigCv.toDataURL('image/png')),
    pageIndex: pNum <= 0 ? -1 : pNum - 1,
    position: $('pro_sig_pos').value,
    widthRatio: (+$('pro_sig_size').value || 25) / 100
  };
  $('pro_sig_status').textContent = `已套用簽名（${pNum <= 0 ? '末頁' : '第 ' + pNum + ' 頁'}）`;
  closeSignModal(); showToast('已套用簽名，匯出 PDF 時會自動蓋上', true);
}
function removeProSig() { proSavedSignature = null; clearProSig(); $('pro_sig_status').textContent = '尚未加入簽名'; closeSignModal(); }
async function exportPdfPages(pages, filename) {
  const btn = $('btn_export_pdf'), strip = $('pdf_export_progress'), bar = $('pdf_export_bar'), pctEl = $('pdf_export_pct'), lbl = $('pdf_export_label');
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span><span>匯出中...</span>';
  strip.classList.add('visible'); bar.style.width = '0%'; pctEl.textContent = '0%';
  try {
    const blob = await window.QuC.pdf.exportPdfPages(pages, (done, total) => {
      const pct = Math.round((done / total) * 95);
      bar.style.width = pct + '%'; pctEl.textContent = pct + '%'; lbl.textContent = `批次封裝中：第 ${done} / ${total} 頁`;
    }, getProPdfExportOptions());
    bar.style.width = '100%'; pctEl.textContent = '100%';
    triggerDownload(blob, filename);
    recordStats(1, 0); triggerAmbientPulse(); showToast(`PDF 匯出成功（共 ${pages.length} 頁）`, true);
  } catch (e) { console.error('PDF 匯出失敗:', e); showToast('匯出失敗：' + e.message); }
  finally { btn.disabled = false; btn.innerHTML = `${ICONS.dl}<span>匯出 PDF</span>`; strip.classList.remove('visible'); }
}

// [PDF-COMPRESS] Re-sampling Compressor
let targetCompressFile = null, lastCompressedUrl = '';
const compressDropZone = $('pdf_compress_drop_zone'), compressInput = $('pdf_compress_input');
['dragenter','dragover'].forEach(n => compressDropZone.addEventListener(n, e => { e.preventDefault(); compressDropZone.classList.add('dragover'); }));
['dragleave','drop'].forEach(n => compressDropZone.addEventListener(n, e => { e.preventDefault(); compressDropZone.classList.remove('dragover'); }));
compressDropZone.addEventListener('drop', e => { if (e.dataTransfer.files.length) loadCompressPdf(e.dataTransfer.files[0]); });
compressInput.addEventListener('change', e => { if (e.target.files.length) loadCompressPdf(e.target.files[0]); compressInput.value = ''; });

function loadCompressPdf(file) {
  if (lastCompressedUrl) { URL.revokeObjectURL(lastCompressedUrl); lastCompressedUrl = ''; }
  targetCompressFile = file; $('pdf_compress_ctrl').style.display = 'flex';
  $('compress_info').textContent = `${file.name} · 原始大小 ${formatSize(file.size)}`;
  $('compress_result_card').style.display = $('compress_progress_box').style.display = 'none';
  triggerAmbientPulse(); showToast(`已載入 ${file.name}`);
}
async function startPdfCompression() {
  if (!targetCompressFile) return;
  const prof = $('pdf_compress_profile').value;
  const colorMode = $('pdf_compress_color')?.value || 'color';
  const box = $('compress_progress_box'), bar = $('compress_progress_bar'), pctEl = $('compress_percent_text'), stEl = $('compress_status_text'), btn = $('btn_start_pdf_compress');
  box.style.display = 'flex'; btn.disabled = true; $('compress_result_card').style.display = 'none';
  try {
    const blob = await window.QuC.pdf.compressPdf(targetCompressFile, prof, (i, total) => {
      const pct = Math.round((i / total) * 100);
      bar.style.width = pct + '%'; pctEl.textContent = pct + '%'; stEl.textContent = `重新渲染壓縮第 ${i} / ${total} 頁...`;
    }, colorMode);
    const origSz = targetCompressFile.size, newSz = blob.size, ratio = Math.max(0, Math.round(((origSz - newSz) / origSz) * 100));
    $('compress_result_card').style.display = 'flex';
    $('compress_stat_summary').innerHTML = `<span>原始 <strong>${formatSize(origSz)}</strong> → 壓縮後 <strong>${formatSize(newSz)}</strong></span><span class="tag tag-success">節省 ${ratio}%</span>`;
    const fg = $('savings_ring_fg'); $('savings_ring_text').textContent = `${ratio}%`; fg.style.strokeDashoffset = 163.36;
    requestAnimationFrame(() => { fg.style.strokeDashoffset = 163.36 * (1 - ratio / 100); });
    if (lastCompressedUrl) URL.revokeObjectURL(lastCompressedUrl);
    lastCompressedUrl = URL.createObjectURL(blob);
    const dl = $('btn_download_compressed_pdf'); dl.href = lastCompressedUrl; dl.download = `Compressed_${targetCompressFile.name}`;
    recordStats(1, Math.max(0, origSz - newSz)); triggerAmbientPulse(); showToast(`PDF 瘦身完成，節省 ${ratio}%`, true);
  } catch (e) { console.error('壓縮失敗:', e); showToast('壓縮失敗：' + e.message); }
  finally {
    btn.disabled = false; box.style.display = 'none';
  }
}

// [UTILS]
const formatSize = window.QuC.utils.formatSize;
const escapeHtml = window.QuC.utils.escapeHtml;

// [I18N] 3-Language System: English ('en'), Español ('es'), Traditional Chinese ('zh-TW')
const I18N_MAP = {
  '100% 本機離線運算': ['100% Local Offline', '100% Local Sin Conexión'],
  '快速指令': ['Commands', 'Comandos'],
  '加入書籤': ['Bookmark', 'Marcador'],
  '極速轉檔與 PDF 編排工作台': ['Instant File Converter & PDF Studio', 'Conversor de Archivos y Estudio PDF'],
  '結合液態玻璃光學介面與本機硬體加速引擎。支援 HEIC 無損轉檔、精準體積瘦身、前後畫質對比與視覺化 PDF 編排。': [
    'Hardware-accelerated local processing in your browser. Convert HEIC, resize & compress images, and organize 2,000+ page PDFs with zero uploads.',
    'Procesamiento local acelerado en tu navegador. Convierte HEIC, redimensiona imágenes y organiza PDFs de más de 2,000 páginas sin subir archivos.'
  ],
  '本機已處理': ['Processed Locally', 'Procesados Localmente'],
  '0 個檔案': ['0 files', '0 archivos'],
  '累計節省空間': ['Space Saved', 'Espacio Ahorrado'],
  '本機運算引擎': ['Local Engine', 'Motor Local'],
  '資料隱私防護': ['Privacy Shield', 'Escudo de Privacidad'],
  '0 Bytes 上傳 · 完全離線': ['0 Bytes Uploaded · Offline', '0 Bytes Subidos · Sin Conexión'],
  '圖片轉檔與壓縮': ['Image Converter', 'Conversor de Imágenes'],
  'PDF 頁面編排': ['PDF Organizer', 'Organizador PDF'],
  'PDF 瘦身壓縮': ['PDF Compressor', 'Compresor PDF'],
  '拖曳圖片至此，或點擊選取': ['Drop images here, or click to browse', 'Arrastra imágenes aquí o toca para elegir'],
  '輸出格式': ['Output Format', 'Formato de Salida'],
  '壓縮品質': ['Quality', 'Calidad'],
  '尺寸調整': ['Resize', 'Tamaño'],
  '自訂尺寸（像素）': ['Custom Size (px)', 'Tamaño Personalizado (px)'],
  '檔案大小瘦身': ['Target File Size', 'Tamaño Objetivo'],
  '每張上限 (MB)': ['Max Size (MB)', 'Límite (MB)'],
  '開始轉檔': ['Convert All', 'Convertir Todo'],
  '合併為 PDF': ['Merge to PDF', 'Unir en PDF'],
  '逐檔下載全部': ['Download All Files', 'Descargar Todos'],
  '存入資料夾': ['Save to Folder', 'Guardar en Carpeta'],
  '逐檔下載 JPG': ['Download JPGs', 'Descargar JPGs'],
  '打包 ZIP': ['Download ZIP', 'Empaquetar ZIP'],
  '打包下載 ZIP': ['Download ZIP', 'Descargar ZIP'],
  '清空': ['Clear', 'Limpiar'],
  '圖片清單': ['Image Queue', 'Lista de Imágenes'],
  '清單': ['List', 'Lista'],
  '網格': ['Grid', 'Cuadrícula'],
  '緊湊': ['Compact', 'Compacto'],
  '拖曳 PDF 至此，或點擊選取': ['Drop PDF files here, or click to browse', 'Arrastra archivos PDF aquí o toca para elegir'],
  '多份 PDF 合併': ['Merge PDFs', 'Unir PDFs'],
  '拖曳排序': ['Drag Reorder', 'Reordenar'],
  '跟隨視角放大預覽': ['Smart Zoom', 'Zoom Inteligente'],
  '90° 旋轉': ['90° Rotate', 'Rotar 90°'],
  '支援千頁教科書秒開懶載入 · 拖曳排序 · 懸停放大': ['Lazy-loading enabled · Drag to reorder · Hover to zoom', 'Carga rápida · Arrastra para ordenar · Toca para ampliar'],
  '插入其他 PDF': ['Insert PDF', 'Insertar PDF'],
  '全部旋轉': ['Rotate All', 'Rotar Todo'],
  '清空重來': ['Reset', 'Reiniciar'],
  '匯出為圖片': ['Export Images', 'Exportar Imágenes'],
  '匯出 PDF': ['Export PDF', 'Exportar PDF'],
  '顯示分區': ['Chunk View', 'Vista por Bloques'],
  '全部': ['All', 'Todo'],
  '50 頁': ['50p', '50 pág.'],
  '100 頁': ['100p', '100 pág.'],
  '跳頁': ['Jump', 'Ir a'],
  '前往': ['Go', 'Ir'],
  '區間批次': ['Batch Range', 'Rango'],
  '旋轉': ['Rotate', 'Rotar'],
  '刪除': ['Delete', 'Eliminar'],
  '僅匯出區間': ['Export Range', 'Exportar Rango'],
  '拖曳要瘦身的 PDF 至此': ['Drop a PDF here to compress', 'Arrastra un PDF aquí para comprimir'],
  '輕量網路版 72 DPI': ['Web 72 DPI', 'Web 72 DPI'],
  '螢幕閱讀版 120 DPI': ['Screen 120 DPI', 'Pantalla 120 DPI'],
  '高解析版 150 DPI': ['Print 150 DPI', 'Impresión 150 DPI'],
  '選擇壓縮等級': ['Compression Profile', 'Nivel de Compresión'],
  '開始壓縮': ['Compress PDF', 'Comprimir PDF'],
  '輕量網路版': ['Web Lightweight', 'Web Ligero'],
  '品質 65% · 極致瘦身，最適合 Email 附件與即時通訊傳送': ['65% quality · Smallest size for email & messaging', 'Calidad 65% · Tamaño mínimo para correo y WhatsApp'],
  '螢幕閱讀版': ['Screen Reading', 'Lectura en Pantalla'],
  '品質 80% · 畫質與體積完美平衡，適合平板與筆電閱讀': ['80% quality · Balanced clarity for tablets & laptops', 'Calidad 80% · Equilibrio ideal para móvil y laptop'],
  '高解析版': ['High Resolution', 'Alta Resolución'],
  '品質 88% · 保留圖表與細字細節，適合存檔與列印': ['88% quality · Preserves fine text & charts for printing', 'Calidad 88% · Conserva texto nítido para imprimir'],
  'PDF 瘦身完成': ['Compression Complete', 'Compresión Completada'],
  '下載瘦身 PDF': ['Download PDF', 'Descargar PDF'],
  'GitHub 開源專案': ['GitHub Open Source', 'Código en GitHub'],
  '隱私條款與開源授權': ['Privacy & Licenses', 'Privacidad y Licencias'],
  '為什麼選擇 QuC？100% 本機瀏覽器運算': ['Why QuC? 100% On-Device Browser Processing', '¿Por qué QuC? 100% Procesamiento Local'],
  '完全免費、無廣告、免註冊帳號。所有圖片轉檔與 PDF 處理都在你自己的裝置記憶體內完成，檔案永不離開你的電腦或手機。': [
    '100% free, ad-free, no sign-up. All image conversions and PDF edits run inside your own device memory — files never leave your computer or phone.',
    '100% gratis, sin anuncios ni registro. Todas las conversiones y ediciones de PDF ocurren en tu dispositivo: tus archivos nunca salen de tu equipo.'
  ],
  '零上傳隱私保護': ['Zero-Upload Privacy', 'Privacidad Cero Subidas'],
  '不同於傳統雲端轉檔網站，QuC 沒有任何上傳伺服器。身分證件、合約、病歷、財務報表與私人照片全程留在你的裝置裡處理，徹底杜絕外流風險。': [
    'Unlike cloud converters, QuC has no upload servers. IDs, contracts, medical records, and private photos stay strictly on your device.',
    'A diferencia de la nube, QuC no tiene servidores de subida. Documentos, contratos y fotos privadas permanecen siempre en tu dispositivo.'
  ],
  '無 100 MB 限制 · 千頁秒開': ['No 100 MB Limit · 2,000+ Pages', 'Sin Límite de 100 MB'],
  '因為不消耗雲端伺服器頻寬，沒有任何檔案大小上限或每日次數限制。內建 240px 輕量縮圖管線、PDF 懶載入與分區跳頁，千頁教科書也能順暢操作。': [
    'Zero server bandwidth means no 100 MB caps or daily limits. Built-in 240px thumbnail pipeline and PDF lazy-loading handle 2,000-page books smoothly.',
    'Sin costos de servidor, no hay límites de 100 MB ni topes diarios. Carga diferida y miniaturas de 240px manejan PDFs enormes con fluidez.'
  ],
  '桌機與手機皆順手': ['Built for Desktop & Mobile', 'Ideal para PC y Móvil'],
  '桌機支援黃金比例側邊放大預覽與拖曳排序；手機（iOS / Android）自動切換為零干擾點按預覽與防誤觸滑動，開源核心引擎（PDF.js、pdf-lib、JSZip）透明可信。': [
    'Desktop gets golden-ratio hover previews and drag sorting; iOS & Android switch to tap-to-preview lightboxes with zero scroll interference.',
    'En PC ofrece vista previa lateral dorada y arrastrar; en iOS y Android cambia a vista táctil sin interferir con el desplazamiento.'
  ],
  '拖曳、選取或 Ctrl + V 貼上': ['Drop, Browse, or Ctrl + V', 'Arrastra, Elige o Ctrl + V'],
  '一次丟入多張圖片（含 iPhone HEIC）或多份 PDF，立刻於本機載入。': [
    'Load multiple images (including iPhone HEIC) or PDFs instantaneously.',
    'Carga múltiples imágenes (incluido HEIC de iPhone) o PDFs al instante.'
  ],
  '即時調整與預覽': ['Adjust & Preview', 'Ajusta y Previsualiza'],
  '指定輸出格式、目標容量（KB/MB）、前後畫質滑動對比，或拖曳旋轉重排 PDF。': [
    'Pick format, target KB/MB, compare before/after quality, or reorder & rotate PDF pages.',
    'Elige formato, tamaño objetivo (KB/MB), compara calidad o reordena páginas PDF.'
  ],
  '一鍵下載並釋放記憶體': ['Download & Clear Memory', 'Descarga y Libera Memoria'],
  '單檔下載或打包成 ZIP；按下「清空」即主動釋放暫存畫布與記憶體。': [
    'Save individual files or export as ZIP; click Clear to immediately release canvas memory.',
    'Guarda archivos o exporta en ZIP; pulsa Limpiar para liberar memoria al instante.'
  ],
  '什麼是「100% 本機運算」？我要怎麼親眼驗證真的沒有上傳檔案？': [
    'What is 100% on-device processing? How can I verify zero uploads?',
    '¿Qué es el procesamiento 100% local y cómo verifico que no sube nada?'
  ],
  '為什麼這裡完全免費、沒有廣告，也沒有 100 MB 檔案大小限制？': [
    'Why is QuC completely free, ad-free, and without a 100 MB limit?',
    '¿Por qué QuC es totalmente gratis, sin anuncios ni límite de 100 MB?'
  ],
  '免安裝就能用，會不會有中毒風險？手機也可以操作嗎？': [
    'Is it virus-free without installing software? Does it work on mobile?',
    '¿Es seguro sin instalar programas? ¿Funciona en teléfonos móviles?'
  ],
  '處理大量高解析度照片或上千頁 PDF 會不會讓瀏覽器越來越卡？': [
    'Will processing many photos or large PDFs slow down my browser?',
    '¿Procesar muchas fotos o PDFs grandes hará lento mi navegador?'
  ],
  '加入瀏覽器書籤': ['Bookmark This Tool', 'Guardar en Marcadores'],
  '知道了': ['Got it', 'Entendido'],
  '關閉': ['Close', 'Cerrar'],
  '前後畫質對比': ['Before / After Compare', 'Comparar Antes / Después'],
  '原圖': ['Original', 'Original'],
  '轉檔後': ['Converted', 'Convertida'],
  '隱私聲明、免責條款與開源授權': ['Privacy, Terms & Open Source Licenses', 'Privacidad, Términos y Licencias'],
  '了解並關閉': ['Close', 'Cerrar'],
  '紀念 1969 石牆事件（Stonewall Riots）': ['In Honor of the 1969 Stonewall Riots', 'En Memoria de Stonewall (1969)'],
  '1969 年 6 月 28 日凌晨，紐約格林威治村的石牆酒吧爆發了改變歷史的抗爭，點燃了現代全球 LGBTQ+ 平權與驕傲月（Pride）運動的起點。點擊展開完整歷史分析。': [
    'On June 28, 1969, at the Stonewall Inn in New York City, a historic uprising sparked the modern global LGBTQ+ rights and Pride movement. Click to read the full historical analysis.',
    'El 28 de junio de 1969, en el Stonewall Inn de Nueva York, un levantamiento histórico dio origen al movimiento moderno por los derechos LGBTQ+ y el Orgullo. Toca para ver el análisis.'
  ],
  '為何爆發（歷史背景）': ['Why It Happened (Context)', 'Por Qué Ocurrió (Contexto)'],
  '1960 年代美國多州仍將同性戀視為違法，警方常無預警臨檢並逮捕酒吧客人。6 月 28 日凌晨的臨檢中，現場群眾首度拒絕沉默配合，連續數夜在克里斯多福街集結抗爭。': [
    'In the 1960s, police routinely raided gay bars and arrested patrons. During the June 28 raid, the crowd refused to stay silent, sparking days of resistance along Christopher Street.',
    'En los años 60, la policía allanaba bares con frecuencia. El 28 de junio la comunidad se negó a callar, iniciando días de resistencia en Christopher Street.'
  ],
  '關鍵轉折（勇敢站出的人）': ['Turning Point (Pioneers)', 'Punto de Inflexión (Pioneras)'],
  '包含 Marsha P. Johnson、Sylvia Rivera 等跨性別女性與無數邊緣社群成員站在最前線，將原本分散的地下求生，轉化為公開且團結的民權運動。': [
    'Transgender women of color like Marsha P. Johnson and Sylvia Rivera, alongside marginalized youth, stood on the front lines — turning quiet survival into an organized civil rights movement.',
    'Mujeres trans como Marsha P. Johnson y Sylvia Rivera lideraron la primera línea, transformando la supervivencia en un movimiento unido por los derechos civiles.'
  ],
  '歷史影響（Pride 驕傲月）': ['Legacy (Pride Month)', 'Legado (Mes del Orgullo)'],
  '隔年 1970 年 6 月 28 日，紐約、洛杉磯與芝加哥舉辦了史上第一場「克里斯多福街解放日」遊行，這正是今日全球每年 6 月「驕傲月（Pride Month）」的由來。': [
    'One year later on June 28, 1970, the first Christopher Street Liberation Day marches took place in NYC, LA, and Chicago — giving birth to modern Pride Month every June.',
    'Un año después, el 28 de junio de 1970, nacieron las primeras marchas del Orgullo en Nueva York, Los Ángeles y Chicago, dando origen al Mes del Orgullo.'
  ]
};
const OPT_MAP = {
  'PNG（無損透明）': ['PNG (Lossless)', 'PNG (Sin pérdida)'],
  'WEBP（極致壓縮）': ['WEBP (Compact)', 'WEBP (Compacto)'],
  '保持原始解析度': ['Original Resolution', 'Resolución Original'],
  '2K QHD（最大寬 2560px）': ['2K QHD (Max 2560px)', '2K QHD (Máx. 2560px)'],
  'Full HD（最大寬 1920px）': ['Full HD (Max 1920px)', 'Full HD (Máx. 1920px)'],
  'HD（最大寬 1280px）': ['HD (Max 1280px)', 'HD (Máx. 1280px)'],
  '網頁縮圖（最大寬 800px）': ['Web Thumb (Max 800px)', 'Miniatura Web (Máx. 800px)'],
  '等比例縮小 75%': ['Scale 75%', 'Escalar al 75%'],
  '等比例縮小 50%': ['Scale 50%', 'Escalar al 50%'],
  '自訂像素寬高...': ['Custom Pixels...', 'Píxeles Personalizados...'],
  '不限制（依品質）': ['No Limit (By Quality)', 'Sin Límite (Por Calidad)'],
  '壓到原檔 70%': ['70% of Original', '70% del Original'],
  '壓到原檔 50%': ['50% of Original', '50% del Original'],
  '壓到原檔 30%': ['30% of Original', '30% del Original'],
  '壓到原檔 10%': ['10% of Original', '10% del Original'],
  '每張不超過 10 MB': ['Max 10 MB each', 'Máx. 10 MB c/u'],
  '每張不超過 5 MB': ['Max 5 MB each', 'Máx. 5 MB c/u'],
  '每張不超過 2 MB': ['Max 2 MB each', 'Máx. 2 MB c/u'],
  '每張不超過 1 MB': ['Max 1 MB each', 'Máx. 1 MB c/u'],
  '每張不超過 500 KB': ['Max 500 KB each', 'Máx. 500 KB c/u'],
  '自訂上限 (MB)...': ['Custom Max (MB)...', 'Límite Personalizado (MB)...']
};

const I18N_KEY = {
  footer_priv: ['100% local browser processing, zero upload risk', '100% 本機瀏覽器運算，零資料上傳風險', '100% procesamiento local, cero riesgo de subida'],
  img_drop_desc: ['Batch drag & drop or paste via <strong>Ctrl + V</strong>. Compare before & after quality with a split slider.', '支援批次拖曳與 <strong>Ctrl + V</strong> 剪貼簿直接貼上；轉檔完成後可點擊「對比」開啟前後滑動檢視', 'Arrastra en lote o pega con <strong>Ctrl + V</strong>. Compara la calidad antes y después con el deslizador.'],
  pdf_drop_desc: ['Lazy-loads <strong>2,000+ page textbooks</strong> smoothly. Drag to reorder, merge, rotate, or delete pages.', '自動高解析渲染每頁縮圖，支援 <strong>拖曳排序、多檔合併、刪頁、旋轉</strong>；懸停縮圖即隨視角放大預覽', 'Carga fluida de <strong>PDFs de más de 2,000 páginas</strong>. Arrastra para ordenar, unir, rotar o eliminar páginas.'],
  cmp_drop_desc: ['Re-samples and optimizes PDF pages locally. Ideal for <strong>mobile scans, slide decks, and large reports</strong>.', '智慧重新採樣頁面影像並重新封裝，特別適合 <strong>手機掃描檔、簡報與高畫質大圖報表</strong>', 'Optimiza páginas PDF localmente. Ideal para <strong>escaneos móviles, presentaciones y reportes pesados</strong>.'],
  footer_cmd: ['Press <strong>Ctrl + K</strong> for quick commands', '按下 <strong>Ctrl + K</strong> 開啟快速指令', 'Presiona <strong>Ctrl + K</strong> para comandos rápidos'],
  faq_a1: [
    'All image encoding and PDF assembly run directly in your browser via Hardware Canvas & WebAssembly. Try the <strong>Airplane Mode Test</strong>: turn off Wi-Fi and convert files — everything works identically. You can also check <code>F12 → Network</code> to confirm zero upload requests.',
    '所有影像編解碼與 PDF 重組都是透過瀏覽器內建的 Canvas 硬體加速與 WebAssembly 在你的裝置裡直接執行。你可以親自做<strong>「飛航模式測試」</strong>：打開本網頁後直接關掉 Wi-Fi 或開啟飛航模式，再拖曳圖片或 PDF 轉檔，依然 100% 正常運作；進階用戶也能按 <code>F12 → Network</code> 確認全程零檔案上傳請求。',
    'Toda la codificación de imágenes y edición PDF ocurre directamente en tu navegador con Canvas y WebAssembly. Haz la <strong>Prueba de Modo Avión</strong>: apaga el Wi-Fi y convierte archivos — todo sigue funcionando igual. Revisa <code>F12 → Network</code> para confirmar cero subidas.'
  ],
  faq_a2: [
    'Traditional cloud sites (like iLovePDF) pay for heavy server bandwidth, so they cap files at 100 MB and push monthly subscriptions. QuC is 100% static client-side with zero server costs, keeping every feature free forever.',
    '傳統免費網站（如 iLovePDF）需要租用昂貴的雲端伺服器來接收與處理你的檔案，所以必須限制 100 MB、插滿廣告並推銷月費訂閱。QuC 採用純前端靜態架構，零伺服器運算成本，因此可以無條件免費開放所有功能。',
    'Los sitios en la nube pagan servidores costosos, por eso limitan a 100 MB y cobran suscripciones. QuC es 100% estático en tu navegador sin costos de servidor, manteniendo todas las funciones gratis.'
  ],
  faq_a3: [
    'QuC runs strictly inside your browser\'s security sandbox — no <code>.exe</code> installer is required and the page cannot access any other files on your drive. Works smoothly on iPhone (Safari) and Android (Chrome).',
    '本工具完全運行於瀏覽器的安全沙盒（Sandbox）內，不需要下載任何 <code>.exe</code> 安裝檔，網頁也無法主動讀取你硬碟裡的其他檔案（只有你手動選取或拖入的檔案才會進入暫存記憶體）。iPhone（Safari）與 Android（Chrome）皆可直接開啟使用。',
    'QuC se ejecuta dentro del sandbox seguro de tu navegador: sin instaladores <code>.exe</code> ni acceso a otros archivos de tu disco. Funciona perfectamente en iPhone (Safari) y Android (Chrome).'
  ],
  faq_a4: [
    'QuC uses a 240px lightweight thumbnail pipeline, single-canvas reuse, PDF viewport lazy-loading (50/100 page chunks), and aggressive memory cleanup whenever you click Clear.',
    'QuC 針對長時批次作業做了深度記憶體最佳化：圖片清單僅保留 240px 輕量縮圖、轉檔重用單一畫布並立即歸零釋放；PDF 採用視窗懶載入與每區 50／100 頁分頁顯示；按下「清空」會強制釋放所有暫存 Blob URL 與畫布記憶體。',
    'QuC usa miniaturas ligeras de 240px, reutilización de un solo canvas, carga diferida de PDF (bloques de 50/100 págs.) y limpieza inmediata de memoria al pulsar Limpiar.'
  ]
};
function setLang(lang) {
  currentLang = (lang === 'en' || lang === 'es') ? lang : 'zh-TW';
  document.documentElement.lang = currentLang;
  document.title = L(
    'QuC — Quick Converter | Free Offline Image & PDF Tool',
    'QuC — Quick Converter | 極速離線圖片轉檔與 PDF 編排',
    'QuC — Quick Converter | Conversor Gratis de Imágenes y PDF'
  );
  const kIdx = currentLang === 'en' ? 0 : currentLang === 'es' ? 2 : 1;
  document.querySelectorAll('[data-i18n]').forEach(el => { const v = I18N_KEY[el.dataset.i18n]; if (v) el.textContent = v[kIdx]; });
  document.querySelectorAll('[data-i18n-html]').forEach(el => { const v = I18N_KEY[el.dataset.i18nHtml]; if (v) el.innerHTML = v[kIdx]; });
  const ey = document.querySelector('.hero-eyebrow');
  if (ey) ey.innerHTML = `<span>${L('On-Device Precision', '本機極速引擎', 'Precisión Local')}</span><span>·</span><span>${L('Zero Upload Privacy', '零上傳隱私', 'Cero Subidas')}</span>`;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!node.__i18nKey) {
      const t = node.nodeValue.trim();
      if (t && I18N_MAP[t]) node.__i18nKey = t;
    }
    const key = node.__i18nKey;
    if (key && I18N_MAP[key]) {
      node.nodeValue = currentLang === 'zh-TW' ? key : I18N_MAP[key][currentLang === 'es' ? 1 : 0];
    }
  }
  document.querySelectorAll('select.ui-native-select option').forEach(o => {
    if (!o.dataset.i18nOrig) o.dataset.i18nOrig = o.textContent.trim();
    const orig = o.dataset.i18nOrig;
    if (OPT_MAP[orig]) o.textContent = currentLang === 'zh-TW' ? orig : OPT_MAP[orig][currentLang === 'es' ? 1 : 0];
  });
  document.querySelectorAll('select.ui-native-select').forEach(s => s.dispatchEvent(new Event('change')));
  $('custom_w').placeholder = L('Width px', '寬 px', 'Ancho px');
  $('custom_h').placeholder = L('Height px', '高 px', 'Alto px');
  $('cmd_search_input').placeholder = L('Search actions or switch workspace...', '搜尋功能或快速切換...', 'Buscar acciones o cambiar herramienta...');
  $('pdf_jump_input').placeholder = L('Page', '頁碼', 'Pág.');
  $('pdf_range_input').placeholder = L('e.g. 1-30, 500-520', '例：1-30, 500-520', 'ej. 1-30, 500-520');
  $('lang_btn_label').textContent = currentLang === 'en' ? 'EN' : currentLang === 'es' ? 'ES' : '繁中';
  if (imageQueue.length) renderImageList();
  if (pdfPagesList.length) updatePageNumbers();
  if (targetCompressFile) $('compress_info').textContent = `${targetCompressFile.name} · ${L('Original', '原始大小', 'Original')} ${formatSize(targetCompressFile.size)}`;
  $('stat_processed').textContent = L(`${totalProcessed} files`, `${totalProcessed} 個檔案`, `${totalProcessed} archivos`);
  updateTabIndicator();
  try { localStorage.setItem('lfs_lang', currentLang); } catch (_) {}
}
function toggleLang() {
  const order = ['en', 'es', 'zh-TW'];
  const next = order[(order.indexOf(currentLang) + 1) % order.length];
  setLang(next);
  showToast(next === 'en' ? 'Language: English' : next === 'es' ? 'Idioma: Español' : '語言：繁體中文');
}
(() => {
  let saved = '';
  try { saved = localStorage.getItem('lfs_lang') || ''; } catch (_) {}
  if (!saved) {
    const nav = (navigator.language || '').toLowerCase();
    saved = nav.startsWith('zh') ? 'zh-TW' : nav.startsWith('es') ? 'es' : 'en';
  }
  setLang(saved);
})();
