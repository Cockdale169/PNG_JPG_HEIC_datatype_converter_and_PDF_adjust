/* QuC Core File I/O — Download, Folder Write (FS Access API), ZIP */
(function (root) {
  'use strict';

  const hasDirPicker = () => typeof root.showDirectoryPicker === 'function';

  function triggerDownload(blob, filename) {
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  }

  async function writeBlobToDir(dirHandle, filename, blob) {
    const fh = await dirHandle.getFileHandle(filename, { create: true });
    const w = await fh.createWritable();
    await w.write(blob);
    await w.close();
  }

  async function downloadFilesSequentially(entries, onEach, delayMs = 220) {
    for (let i = 0; i < entries.length; i++) {
      const { blob, name, item } = entries[i];
      triggerDownload(blob, name);
      if (onEach) onEach(i, entries.length, name, item);
      if (i + 1 < entries.length) await new Promise(r => setTimeout(r, delayMs));
    }
  }

  async function saveFilesToFolder(entries, onEach) {
    if (!hasDirPicker()) throw new Error('此瀏覽器不支援直接存入資料夾');
    let dir;
    try {
      dir = await root.showDirectoryPicker({ mode: 'readwrite' });
    } catch (_) {
      return null;
    }
    for (let i = 0; i < entries.length; i++) {
      const { blob, name, item } = entries[i];
      await writeBlobToDir(dir, name, blob);
      if (onEach) onEach(i, entries.length, name, item);
    }
    return dir.name;
  }

  async function buildZipBlob(entries) {
    const zip = new root.JSZip();
    for (const { name, blob } of entries) zip.file(name, blob);
    return zip.generateAsync({ type: 'blob' });
  }

  const api = {
    hasDirPicker,
    triggerDownload,
    writeBlobToDir,
    downloadFilesSequentially,
    saveFilesToFolder,
    buildZipBlob
  };

  root.QuC = root.QuC || {};
  root.QuC.io = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
