# dom-exporter

> A universal, zero-config library for exporting HTML/DOM elements to **PDF** or **Image**, with optional **server upload** support.

Works in all modern browsers. Compatible with vanilla JS, React, Vue, Angular, Laravel, and any other framework.

---

## ✨ Features

- 📄 **HTML → PDF** — Single page or multi-page, auto-sized or preset (A4, Letter, etc.)
- 🖼️ **HTML → Image** — PNG, JPEG, or WebP output
- ☁️ **Upload to server** — Send the exported file via FormData to any API endpoint
- 🔗 **Base64 image conversion** — Fixes CORS issues with external images before rendering
- 📐 **Custom page sizes** — A3, A4, A5, Letter, Legal, or fully custom dimensions
- 🔄 **Multi-page PDF** — Automatically splits long content across pages
- ⬇️ **Download helper** — Trigger a browser file download with one call
- 📦 **Framework-agnostic** — Vanilla JS, React, Vue, Angular, Laravel Blade, etc.
- 🌐 **CDN or npm** — Use via `<script>` tag or `import`

---

## 📦 Installation

### Option 1 — npm / yarn

```bash
npm install dom-exporter
# or
yarn add dom-exporter
```

Also install peer dependencies:

```bash
npm install html2canvas jspdf
```

### Option 2 — CDN (no build step needed)

```html
<!-- Peer dependencies -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>

<!-- dom-exporter -->
<script src="https://cdn.jsdelivr.net/npm/dom-exporter/dist/dom-exporter.js"></script>
```

---

## 🚀 Quick Start

### Export to PDF and download

```html
<div id="my-report">
  <h1>Monthly Report</h1>
  <p>Some content here...</p>
</div>

<button onclick="savePdf()">Download PDF</button>

<script>
async function savePdf() {
  const element = document.getElementById('my-report');

  const result = await DomExporter.exportToPdf(element, {
    pageSize: 'a4',
    filename: 'monthly-report.pdf',
  });

  DomExporter.downloadBlob(result.blob, result.filename);
}
</script>
```

### Export to Image and download

```js
const result = await DomExporter.exportToImage(element, {
  format: 'png',
  filename: 'screenshot.png',
});

DomExporter.downloadBlob(result.blob, result.filename);
```

### Export PDF and upload to server

```js
const { result, upload } = await DomExporter.exportPdfAndUpload(
  document.getElementById('invoice'),
  {
    pageSize: 'a4',
    filename: 'invoice-99.pdf',
  },
  {
    url: '/api/save-pdf',
    fieldName: 'pdf_file',
    fields: {
      invoice_id: '99',
      _token: document.querySelector('meta[name=csrf-token]').content,
    },
  }
);

if (upload.success) {
  console.log('Saved!', upload.data);
} else {
  console.error('Upload failed:', upload.error);
}
```

---

## 📖 API Reference

### `exportToPdf(element, options?)`

Renders a DOM element to a PDF Blob.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `pageSize` | `'auto' \| 'a3' \| 'a4' \| 'a5' \| 'letter' \| 'legal' \| { width, height }` | `'auto'` | Page size. `'auto'` matches the element's size exactly |
| `orientation` | `'portrait' \| 'landscape'` | `'portrait'` | Page orientation |
| `multiPage` | `boolean` | `false` | Split content across multiple pages |
| `pageMargin` | `number` | `40` | Page margin in pts (used when `multiPage: true`) |
| `filename` | `string` | `'export.pdf'` | Output filename |
| `scale` | `number` | `2` | Canvas render scale (2 = retina quality) |
| `backgroundColor` | `string` | `'#ffffff'` | Background color |
| `imageFormat` | `'jpeg' \| 'png'` | `'jpeg'` | Internal image format |
| `imageQuality` | `number` | `0.95` | Image quality (0–1) |
| `convertImagesToBase64` | `boolean` | `true` | Fix CORS issues with images |
| `onProgress` | `(step, percent) => void` | — | Progress callback |

**Returns:** `Promise<{ blob: Blob, dataUrl: string, filename: string }>`

---

### `exportToImage(element, options?)`

Renders a DOM element to an image Blob.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `format` | `'png' \| 'jpeg' \| 'webp'` | `'png'` | Output image format |
| `filename` | `string` | `'export.png'` | Output filename |
| + all options from `exportToPdf` | | | |

**Returns:** `Promise<{ blob: Blob, dataUrl: string, filename: string }>`

---

### `uploadToServer(blob, filename, options)`

Uploads a Blob to a server via FormData fetch.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `url` | `string` | *(required)* | Server endpoint URL |
| `fieldName` | `string` | `'file'` | FormData field name for the file |
| `fields` | `Record<string, string>` | `{}` | Extra FormData fields |
| `method` | `'POST' \| 'PUT'` | `'POST'` | HTTP method |
| `headers` | `Record<string, string>` | `{}` | Custom request headers |
| `timeout` | `number` | `30000` | Request timeout in ms |

**Returns:** `Promise<{ success: boolean, status: number, data: unknown, error?: string }>`

---

### `exportPdfAndUpload(element, pdfOptions, uploadOptions)`

Convenience: export to PDF then upload in one call.

**Returns:** `Promise<{ result: ExportResult, upload: UploadResult }>`

---

### `exportImageAndUpload(element, imageOptions, uploadOptions)`

Convenience: export to image then upload in one call.

---

### `convertImagesToBase64(container)`

Converts all `<img>` tags inside `container` to base64 data URIs (fixes CORS issues).

**Returns:** `Promise<void>`

---

### `downloadBlob(blob, filename)`

Triggers a browser file download for any Blob.

---

## 🧩 Framework Examples

### React

```jsx
import DomExporter from 'dom-exporter';
import { useRef } from 'react';

export default function ReportPage() {
  const ref = useRef(null);

  const handleDownload = async () => {
    const result = await DomExporter.exportToPdf(ref.current, {
      pageSize: 'a4',
      filename: 'report.pdf',
      onProgress: (step, pct) => console.log(step, pct + '%'),
    });
    DomExporter.downloadBlob(result.blob, result.filename);
  };

  return (
    <>
      <div ref={ref}>
        <h1>My Report</h1>
        <p>Content here...</p>
      </div>
      <button onClick={handleDownload}>Download PDF</button>
    </>
  );
}
```

### Vue 3

```vue
<template>
  <div ref="reportEl">
    <h1>My Report</h1>
  </div>
  <button @click="download">Download PDF</button>
</template>

<script setup>
import { ref } from 'vue';
import DomExporter from 'dom-exporter';

const reportEl = ref(null);

async function download() {
  const result = await DomExporter.exportToPdf(reportEl.value, {
    pageSize: 'a4',
    filename: 'report.pdf',
  });
  DomExporter.downloadBlob(result.blob, result.filename);
}
</script>
```

### Laravel Blade

```blade
@push('scripts')
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/dom-exporter/dist/dom-exporter.js"></script>
<script>
async function saveDietPlan() {
  const { result, upload } = await DomExporter.exportPdfAndUpload(
    document.getElementById('diet-plan'),
    { pageSize: 'a4', filename: 'diet-plan.pdf' },
    {
      url: '{{ route("admin.diet.save.file") }}',
      fieldName: 'pdf_file',
      fields: {
        customer_id: '{{ $data["customer_id"] }}',
        diet_id: '{{ $data["dietId"] }}',
        _token: '{{ csrf_token() }}',
      },
    }
  );

  if (upload.success) {
    alert('Diet plan saved!');
  }
}
</script>
@endpush
```

---

## 📊 Progress Tracking

```js
const result = await DomExporter.exportToPdf(element, {
  onProgress: (step, percent) => {
    document.getElementById('progress-bar').style.width = percent + '%';
    document.getElementById('progress-label').textContent = step;
  },
});
```

Progress steps: `Converting images…` (10%) → `Rendering element…` (40%) → `Canvas ready` (70%) → `Generating PDF…` (80%) → `Done!` (100%)

---

## 🔧 TypeScript

Full TypeScript types are included:

```ts
import DomExporter, {
  PdfOptions,
  ImageExportOptions,
  UploadOptions,
  ExportResult,
  UploadResult,
} from 'dom-exporter';
```

---

## 🌐 Browser Support

| Browser | Support |
|---------|---------|
| Chrome 80+ | ✅ |
| Firefox 75+ | ✅ |
| Safari 14+ | ✅ |
| Edge 80+ | ✅ |
| iOS Safari 14+ | ✅ |

---

## 📜 License

MIT © Your Name

---

## 🤝 Contributing

Pull requests are welcome! Please open an issue first to discuss major changes.

```bash
git clone https://github.com/your-org/dom-exporter
cd dom-exporter
npm install
npm run build
```
