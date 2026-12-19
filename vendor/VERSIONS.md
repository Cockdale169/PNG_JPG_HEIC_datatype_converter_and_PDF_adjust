# Offline Vendor Dependencies (`vendor/`)

All runtime third-party libraries are vendored locally so QuC runs 100% offline with zero CDN requests.

| File | Library | Purpose | License |
| --- | --- | --- | --- |
| `heic2any.min.js` | [heic2any](https://github.com/alexcorvi/heic2any) | Client-side HEIC/HEIF decoding | MIT |
| `jszip.min.js` | [JSZip](https://stuk.github.io/jszip/) | Optional ZIP archive packaging | MIT / GPLv3 |
| `pdf-lib.min.js` | [pdf-lib](https://pdf-lib.js.org/) | PDF creation, page copy, merge, rotation & export | MIT |
| `pdf.min.js` | [PDF.js](https://mozilla.github.io/pdf.js/) | PDF page rendering & thumbnail generation | Apache-2.0 |
| `pdf.worker.min.js` | [PDF.js Worker](https://mozilla.github.io/pdf.js/) | Background thread PDF parsing/rendering | Apache-2.0 |
| `sortable.min.js` | [SortableJS](https://sortablejs.github.io/Sortable/) | Drag-and-drop PDF page reordering | MIT |

## Maintenance Policy
- When upgrading any library, update both `pdf.min.js` and `pdf.worker.min.js` as a matched pair.
- Run `npm run test:e2e` after any vendor update to verify image conversion, PDF page reordering, and PDF compression in real Chromium.
