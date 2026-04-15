/*!
 * dom-exporter v1.0.0
 * A universal library for exporting HTML/DOM elements to PDF or Image
 * with optional server upload support.
 * https://github.com/your-org/dom-exporter
 * MIT License
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type ImageFormat = 'jpeg' | 'png' | 'webp';
export type Orientation = 'portrait' | 'landscape';
export type Unit = 'pt' | 'mm' | 'cm' | 'in';

export interface PageSize {
  width: number;
  height: number;
}

export type PredefinedPageSize = 'a4' | 'a3' | 'a5' | 'letter' | 'legal' | 'auto';

export interface ExportOptions {
  /** Scale factor for canvas rendering (default: 2 for retina) */
  scale?: number;
  /** Background color (default: '#ffffff') */
  backgroundColor?: string;
  /** Image format for internal canvas rendering (default: 'jpeg') */
  imageFormat?: ImageFormat;
  /** Image quality 0–1 (default: 0.95) */
  imageQuality?: number;
  /** Timeout in ms for image loading (default: 20000) */
  imageTimeout?: number;
  /** Convert all images to base64 before rendering (default: true) */
  convertImagesToBase64?: boolean;
  /** Callback fired with progress info */
  onProgress?: (step: string, percent: number) => void;
}

export interface PdfOptions extends ExportOptions {
  /** Page size preset or 'auto' to match element (default: 'auto') */
  pageSize?: PredefinedPageSize | PageSize;
  /** Page orientation (default: 'portrait') */
  orientation?: Orientation;
  /** Unit for dimensions (default: 'pt') */
  unit?: Unit;
  /** Whether to split into multiple pages (default: false) */
  multiPage?: boolean;
  /** Page margin in pts when multiPage is true (default: 40) */
  pageMargin?: number;
  /** Output filename for download (default: 'export.pdf') */
  filename?: string;
}

export interface ImageExportOptions extends ExportOptions {
  /** Output image format (default: 'png') */
  format?: ImageFormat;
  /** Output filename for download (default: 'export.png') */
  filename?: string;
}

export interface UploadOptions {
  /** Server endpoint URL */
  url: string;
  /** Field name for the file in FormData (default: 'file') */
  fieldName?: string;
  /** Additional FormData fields to include */
  fields?: Record<string, string>;
  /** HTTP method (default: 'POST') */
  method?: 'POST' | 'PUT';
  /** Custom headers */
  headers?: Record<string, string>;
  /** Timeout in ms (default: 30000) */
  timeout?: number;
}

export interface UploadResult {
  success: boolean;
  status: number;
  data: unknown;
  error?: string;
}

export interface ExportResult {
  blob: Blob;
  dataUrl: string;
  filename: string;
}

// ─── Page size presets (in pts) ───────────────────────────────────────────────

const PAGE_SIZES: Record<string, PageSize> = {
  a3:     { width: 841.89,  height: 1190.55 },
  a4:     { width: 595.28,  height: 841.89  },
  a5:     { width: 419.53,  height: 595.28  },
  letter: { width: 612,     height: 792     },
  legal:  { width: 612,     height: 1008    },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Converts all <img> elements inside a container to base64 data URIs.
 * Required for html2canvas to render cross-origin images correctly.
 */
export async function convertImagesToBase64(container: HTMLElement): Promise<void> {
  const images = Array.from(container.querySelectorAll<HTMLImageElement>('img'));

  await Promise.all(
    images.map(async (img) => {
      try {
        if (img.src.startsWith('data:')) return; // already base64

        const response = await fetch(img.src, { mode: 'cors' });
        const blob = await response.blob();

        await new Promise<void>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            img.src = reader.result as string;
            resolve();
          };
          reader.readAsDataURL(blob);
        });
      } catch {
        console.warn('[dom-exporter] Skipped image (CORS or network error):', img.src);
      }
    })
  );
}

/**
 * Renders an HTML element to an HTMLCanvasElement using html2canvas.
 */
async function renderToCanvas(
  element: HTMLElement,
  options: ExportOptions = {}
): Promise<HTMLCanvasElement> {
  const {
    scale = 2,
    backgroundColor = '#ffffff',
    imageTimeout = 20000,
    convertImagesToBase64: doConvert = true,
    onProgress,
  } = options;

  if (typeof window === 'undefined') {
    throw new Error('[dom-exporter] renderToCanvas requires a browser environment.');
  }

  if (!(window as any).html2canvas) {
    throw new Error(
      '[dom-exporter] html2canvas is not loaded. ' +
      'Add <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script> ' +
      'or install via npm: npm install html2canvas'
    );
  }

  onProgress?.('Converting images…', 10);

  if (doConvert) {
    await convertImagesToBase64(element);
  }

  onProgress?.('Rendering element…', 40);

  // Temporarily fix width for stable rendering
  const prevWidth     = element.style.width;
  const prevTransform = element.style.transform;
  element.style.width     = `${element.scrollWidth}px`;
  element.style.transform = 'scale(1)';

  const canvas = await (window as any).html2canvas(element, {
    scale,
    useCORS: true,
    allowTaint: false,
    backgroundColor,
    imageTimeout,
    logging: false,
    scrollX: 0,
    scrollY: -window.scrollY,
  });

  element.style.width     = prevWidth;
  element.style.transform = prevTransform;

  onProgress?.('Canvas ready', 70);
  return canvas;
}

// ─── PDF Export ───────────────────────────────────────────────────────────────

/**
 * Exports an HTML element to a PDF Blob.
 *
 * @example
 * const result = await exportToPdf(document.getElementById('report'), {
 *   pageSize: 'a4',
 *   orientation: 'portrait',
 *   filename: 'report.pdf',
 * });
 * // Download it:
 * downloadBlob(result.blob, result.filename);
 */
export async function exportToPdf(
  element: HTMLElement,
  options: PdfOptions = {}
): Promise<ExportResult> {
  const {
    pageSize    = 'auto',
    orientation = 'portrait',
    unit        = 'pt',
    multiPage   = false,
    pageMargin  = 40,
    filename    = 'export.pdf',
    imageFormat = 'jpeg',
    imageQuality = 0.95,
    onProgress,
    ...rest
  } = options;

  if (!(window as any).jspdf?.jsPDF) {
    throw new Error(
      '[dom-exporter] jsPDF is not loaded. ' +
      'Add <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script> ' +
      'or install via npm: npm install jspdf'
    );
  }

  const canvas = await renderToCanvas(element, { ...rest, onProgress });
  onProgress?.('Generating PDF…', 80);

  const { jsPDF } = (window as any).jspdf;
  const imgData   = canvas.toDataURL(`image/${imageFormat}`, imageQuality);

  // ── Determine page dimensions ──────────────────────────────────────────────
  let pageW: number, pageH: number;

  if (pageSize === 'auto') {
    // Match canvas size exactly (convert px → pt)
    pageW = canvas.width  * 0.75;
    pageH = canvas.height * 0.75;
  } else if (typeof pageSize === 'string') {
    const preset = PAGE_SIZES[pageSize];
    if (!preset) throw new Error(`[dom-exporter] Unknown page size: "${pageSize}"`);
    pageW = orientation === 'landscape' ? preset.height : preset.width;
    pageH = orientation === 'landscape' ? preset.width  : preset.height;
  } else {
    pageW = (pageSize as PageSize).width;
    pageH = (pageSize as PageSize).height;
  }

  // ── Single page ────────────────────────────────────────────────────────────
  if (!multiPage || pageSize === 'auto') {
    const pdf = new jsPDF({
      orientation,
      unit: 'pt',
      format: [pageW, pageH],
    });
    pdf.addImage(imgData, imageFormat.toUpperCase(), 0, 0, pageW, pageH);
    const blob = pdf.output('blob');
    onProgress?.('Done!', 100);
    return { blob, dataUrl: URL.createObjectURL(blob), filename };
  }

  // ── Multi-page ─────────────────────────────────────────────────────────────
  const pdf          = new jsPDF({ orientation, unit: 'pt', format: [pageW, pageH] });
  const imgAspect    = canvas.height / canvas.width;
  const printableW   = pageW - pageMargin * 2;
  const printableH   = pageH - pageMargin * 2;
  const fullImgH     = printableW * imgAspect;   // total height when scaled to fit width
  let   yOffset      = 0;
  let   isFirstPage  = true;

  while (yOffset < fullImgH) {
    if (!isFirstPage) pdf.addPage();
    isFirstPage = false;

    pdf.addImage(
      imgData,
      imageFormat.toUpperCase(),
      pageMargin,
      pageMargin - yOffset,
      printableW,
      fullImgH
    );

    yOffset += printableH;
  }

  const blob = pdf.output('blob');
  onProgress?.('Done!', 100);
  return { blob, dataUrl: URL.createObjectURL(blob), filename };
}

// ─── Image Export ─────────────────────────────────────────────────────────────

/**
 * Exports an HTML element to an image Blob (PNG, JPEG, or WebP).
 *
 * @example
 * const result = await exportToImage(document.getElementById('card'), {
 *   format: 'png',
 *   filename: 'card.png',
 * });
 * downloadBlob(result.blob, result.filename);
 */
export async function exportToImage(
  element: HTMLElement,
  options: ImageExportOptions = {}
): Promise<ExportResult> {
  const {
    format       = 'png',
    filename     = `export.${format}`,
    imageQuality = 0.95,
    onProgress,
    ...rest
  } = options;

  const canvas  = await renderToCanvas(element, { ...rest, onProgress });
  const dataUrl = canvas.toDataURL(`image/${format}`, imageQuality);

  onProgress?.('Creating blob…', 85);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => b ? resolve(b) : reject(new Error('[dom-exporter] Failed to create image blob')),
      `image/${format}`,
      imageQuality
    );
  });

  onProgress?.('Done!', 100);
  return { blob, dataUrl, filename };
}

// ─── Upload ───────────────────────────────────────────────────────────────────

/**
 * Uploads a Blob to a server endpoint via FormData / fetch.
 *
 * @example
 * const upload = await uploadToServer(result.blob, result.filename, {
 *   url: '/api/upload',
 *   fieldName: 'pdf_file',
 *   fields: { user_id: '42' },
 * });
 */
export async function uploadToServer(
  blob: Blob,
  filename: string,
  options: UploadOptions
): Promise<UploadResult> {
  const {
    url,
    fieldName = 'file',
    fields    = {},
    method    = 'POST',
    headers   = {},
    timeout   = 30000,
  } = options;

  const formData = new FormData();
  formData.append(fieldName, blob, filename);

  for (const [key, value] of Object.entries(fields)) {
    formData.append(key, value);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timer);

    let data: unknown;
    const contentType = response.headers.get('content-type') ?? '';

    try {
      data = contentType.includes('application/json')
        ? await response.json()
        : await response.text();
    } catch {
      data = null;
    }

    return {
      success: response.ok,
      status:  response.status,
      data,
      error:   response.ok ? undefined : `HTTP ${response.status}`,
    };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      success: false,
      status:  0,
      data:    null,
      error:   err?.name === 'AbortError' ? 'Request timed out' : err?.message ?? 'Unknown error',
    };
  }
}

// ─── Convenience: Export + Upload in one call ─────────────────────────────────

/**
 * Export an element to PDF and immediately upload it to a server.
 *
 * @example
 * const { result, upload } = await exportPdfAndUpload(
 *   document.getElementById('invoice'),
 *   { pageSize: 'a4', filename: 'invoice.pdf' },
 *   { url: '/api/save-pdf', fields: { invoice_id: '99' } }
 * );
 */
export async function exportPdfAndUpload(
  element: HTMLElement,
  pdfOptions: PdfOptions = {},
  uploadOptions: UploadOptions
): Promise<{ result: ExportResult; upload: UploadResult }> {
  const result = await exportToPdf(element, pdfOptions);
  const upload = await uploadToServer(result.blob, result.filename, uploadOptions);
  return { result, upload };
}

/**
 * Export an element to an image and immediately upload it to a server.
 */
export async function exportImageAndUpload(
  element: HTMLElement,
  imageOptions: ImageExportOptions = {},
  uploadOptions: UploadOptions
): Promise<{ result: ExportResult; upload: UploadResult }> {
  const result = await exportToImage(element, imageOptions);
  const upload = await uploadToServer(result.blob, result.filename, uploadOptions);
  return { result, upload };
}

// ─── Utility: trigger browser download ───────────────────────────────────────

/**
 * Triggers a file download in the browser from a Blob.
 *
 * @example
 * downloadBlob(result.blob, 'my-report.pdf');
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url  = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href     = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// ─── Default export (all-in-one object) ──────────────────────────────────────

const DomExporter = {
  exportToPdf,
  exportToImage,
  uploadToServer,
  exportPdfAndUpload,
  exportImageAndUpload,
  convertImagesToBase64,
  downloadBlob,
};

export default DomExporter;
