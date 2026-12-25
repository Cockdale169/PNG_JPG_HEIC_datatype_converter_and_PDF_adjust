import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PDFLib = require('../../vendor/pdf-lib.min.js');

// Valid 1x1 red PNG bytes (generated once, zero binary repo bloat)
const TINY_PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function createFixtures() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quc-e2e-'));
  const img1 = path.join(dir, 'sample1.png');
  const img2 = path.join(dir, 'sample2.png');
  fs.writeFileSync(img1, Buffer.from(TINY_PNG_B64, 'base64'));
  fs.writeFileSync(img2, Buffer.from(TINY_PNG_B64, 'base64'));

  const doc = await PDFLib.PDFDocument.create();
  doc.setAuthor('Secret Test Author');
  doc.setTitle('Secret Test Title');
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  for (let i = 0; i < 3; i++) {
    const page = doc.addPage([200, 260]);
    page.drawRectangle({ x: 20, y: 20, width: 160, height: 220 });
    page.drawText(`Hello QuC Page ${i + 1}`, { x: 30, y: 120, size: 14, font });
  }
  const pdfPath = path.join(dir, 'sample3p.pdf');
  fs.writeFileSync(pdfPath, Buffer.from(await doc.save()));
  return { dir, img1, img2, pdfPath };
}

let fixtures;
test.beforeAll(async () => {
  fixtures = await createFixtures();
});
test.afterAll(() => {
  if (fixtures?.dir) fs.rmSync(fixtures.dir, { recursive: true, force: true });
});

test('lite.html: image convert, compare dialog, individual download, PDF organize & compress with 0 errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto('/lite.html');
  await expect(page.locator('h1')).toContainText('QuC Lite');

  // 1. Image convert + compare + single download
  await page.setInputFiles('#img_in', [fixtures.img1, fixtures.img2]);
  await expect(page.locator('#img_tbody tr')).toHaveCount(2);
  await page.click('#btn_conv');
  await expect(page.locator('#btn_dl_all')).toBeVisible();
  await expect(page.locator('#btn_zip')).toBeVisible();

  // Open compare dialog
  await page.locator('#img_tbody tr').first().getByRole('button', { name: '對比' }).click();
  await expect(page.locator('#dlg_cmp')).toBeVisible();
  await page.locator('#dlg_cmp').getByRole('button', { name: /關閉/ }).click();
  await expect(page.locator('#dlg_cmp')).toBeHidden();

  // Single download triggers real file download
  const [dlImg] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#img_tbody tr').first().getByRole('button', { name: '下載' }).click()
  ]);
  expect(dlImg.suggestedFilename()).toMatch(/_converted\.jpg$/);

  // Merge images to PDF
  const [dlMergedPdf] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#btn_i2p')
  ]);
  expect(dlMergedPdf.suggestedFilename()).toMatch(/\.pdf$/);

  // 2. PDF Page Organizer
  await page.getByRole('button', { name: /PDF 頁面編排/ }).click();
  await page.setInputFiles('#pdf_in', fixtures.pdfPath);
  await expect(page.locator('#pdf_sum')).toHaveText('共 3 頁');
  await expect(page.locator('#pdf_grid .p-card')).toHaveCount(3);

  // Click thumbnail preview dialog
  await page.locator('#pdf_grid .p-prev').first().click();
  await expect(page.locator('#dlg_prev')).toBeVisible();
  await page.locator('#dlg_prev').getByRole('button', { name: /關閉/ }).click();

  // Range delete page 2 -> 2 pages left
  await page.fill('#pdf_rng', '2');
  await page.locator('#pdf_tools').getByRole('button', { name: '刪除' }).click();
  await expect(page.locator('#pdf_sum')).toHaveText('共 2 頁');

  // Open advanced tools: extract text, watermark (CJK), page numbers, crop + split spreads, signature, metadata strip
  await page.locator('#pdf_adv summary').click();

  const [dlTxt] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#btn_ext_txt')
  ]);
  const txtPath = await dlTxt.path();
  const extracted = fs.readFileSync(txtPath, 'utf8');
  expect(extracted).toContain('Hello QuC Page 1');
  expect(extracted).toContain('Hello QuC Page 3');

  // Signature pad draw & save
  await page.getByRole('button', { name: '手寫 / 上傳簽名' }).click();
  await expect(page.locator('#dlg_sign')).toBeVisible();
  const box = await page.locator('#sig_canvas').boundingBox();
  await page.mouse.move(box.x + 20, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 80);
  await page.mouse.up();
  await page.getByRole('button', { name: '套用簽名' }).click();
  await expect(page.locator('#sig_status')).toContainText('已套用簽名');

  // Watermark + Page Numbers + Crop + Split Spreads (2 pages -> 4 pages) + Strip Metadata
  await page.fill('#wm_text', '僅供內部審閱');
  await page.check('#pn_on');
  await page.selectOption('#pn_fmt', 'zh');
  await page.fill('#crop_t', '5');
  await page.check('#split_spreads');
  await page.check('#strip_meta');

  // Export edited PDF & verify 4 pages and stripped metadata
  const [dlPdf] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#btn_pexp')
  ]);
  expect(dlPdf.suggestedFilename()).toMatch(/^Reordered_.*\.pdf$/);
  const outDoc = await PDFLib.PDFDocument.load(fs.readFileSync(await dlPdf.path()));
  expect(outDoc.getPageCount()).toBe(4);
  expect(outDoc.getAuthor() || '').toBe('');
  expect(outDoc.getTitle() || '').toBe('');

  // Split every 1 page into ZIP
  await page.uncheck('#split_spreads');
  await page.selectOption('#p2i_mode', 'zip');
  await page.fill('#pdf_split_n', '1');
  const [dlSplitZip] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#btn_split_n')
  ]);
  expect(dlSplitZip.suggestedFilename()).toMatch(/^Split_PDFs_.*\.zip$/);

  // 3. PDF Compress (High-contrast B&W scan enhancement)
  await page.getByRole('button', { name: /PDF 瘦身壓縮/ }).click();
  await page.setInputFiles('#cmp_in', fixtures.pdfPath);
  await page.selectOption('#cmp_color', 'bw');
  await page.click('#btn_cmp');
  await expect(page.locator('#cmp_res')).toBeVisible();
  await expect(page.locator('#cmp_dl')).toHaveAttribute('download', /Compressed_sample3p\.pdf/);

  expect(errors).toEqual([]);
});

test('index.html (Pro): image convert, individual download, PDF organize & compress with 0 errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto('/index.html');
  await expect(page.locator('h1')).toContainText('QuC');

  // 1. Image convert
  await page.setInputFiles('#img_file_input', [fixtures.img1, fixtures.img2]);
  await expect(page.locator('#img_list .item-card')).toHaveCount(2);
  await page.click('#btn_convert_all');
  await expect(page.locator('#btn_dl_all_files')).toBeVisible();

  const [dlImg] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#img_list .item-card').first().getByRole('button', { name: '下載' }).click()
  ]);
  expect(dlImg.suggestedFilename()).toMatch(/_converted\.jpg$/);

  // 2. PDF Page Organizer
  await page.locator('.tab-btn[data-tab="tab_pdf_pages"]').click();
  await page.setInputFiles('#pdf_file_input', fixtures.pdfPath);
  await expect(page.locator('#pdf_summary')).toContainText('3');
  const [dlPdf] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#btn_export_pdf')
  ]);
  expect(dlPdf.suggestedFilename()).toMatch(/^Reordered_.*\.pdf$/);

  // 3. PDF Compress
  await page.locator('.tab-btn[data-tab="tab_pdf_compress"]').click();
  await page.setInputFiles('#pdf_compress_input', fixtures.pdfPath);
  await page.click('#btn_start_pdf_compress');
  await expect(page.locator('#compress_result_card')).toBeVisible();

  expect(errors).toEqual([]);
});
