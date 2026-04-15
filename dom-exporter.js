/*!
 * dom-exporter v1.0.0
 * A universal library for exporting HTML/DOM elements to PDF or Image
 * MIT License | https://github.com/your-org/dom-exporter
 *
 * Dependencies (load before this script):
 *   - html2canvas >= 1.4.1
 *   - jspdf >= 2.5.1  (only needed for PDF export)
 */
(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined'
    ? factory(exports)
    : typeof define === 'function' && define.amd
    ? define(['exports'], factory)
    : factory((global.DomExporter = {}));
})(this, function (exports) {
  'use strict';

  // ─── Page size presets (in pts) ─────────────────────────────────────────────
  var PAGE_SIZES = {
    a3:     { width: 841.89,  height: 1190.55 },
    a4:     { width: 595.28,  height: 841.89  },
    a5:     { width: 419.53,  height: 595.28  },
    letter: { width: 612,     height: 792     },
    legal:  { width: 612,     height: 1008    },
  };

  // ─── convertImagesToBase64 ───────────────────────────────────────────────────
  async function convertImagesToBase64(container) {
    var images = Array.from(container.querySelectorAll('img'));
    await Promise.all(images.map(async function (img) {
      try {
        if (img.src.startsWith('data:')) return;
        var response = await fetch(img.src, { mode: 'cors' });
        var blob = await response.blob();
        await new Promise(function (resolve) {
          var reader = new FileReader();
          reader.onloadend = function () { img.src = reader.result; resolve(); };
          reader.readAsDataURL(blob);
        });
      } catch (e) {
        console.warn('[dom-exporter] Skipped image:', img.src);
      }
    }));
  }

  // ─── renderToCanvas ──────────────────────────────────────────────────────────
  async function renderToCanvas(element, options) {
    options = options || {};
    var scale           = options.scale           || 2;
    var backgroundColor = options.backgroundColor || '#ffffff';
    var imageTimeout    = options.imageTimeout    || 20000;
    var doConvert       = options.convertImagesToBase64 !== false;
    var onProgress      = options.onProgress      || function () {};

    if (typeof window === 'undefined') throw new Error('[dom-exporter] Browser environment required.');
    if (!window.html2canvas) throw new Error('[dom-exporter] html2canvas not found. Load it before dom-exporter.');

    onProgress('Converting images…', 10);
    if (doConvert) await convertImagesToBase64(element);

    onProgress('Rendering element…', 40);
    var prevWidth     = element.style.width;
    var prevTransform = element.style.transform;
    element.style.width     = element.scrollWidth + 'px';
    element.style.transform = 'scale(1)';

    var canvas = await window.html2canvas(element, {
      scale, useCORS: true, allowTaint: false,
      backgroundColor, imageTimeout, logging: false,
      scrollX: 0, scrollY: -window.scrollY,
    });

    element.style.width     = prevWidth;
    element.style.transform = prevTransform;
    onProgress('Canvas ready', 70);
    return canvas;
  }

  // ─── exportToPdf ────────────────────────────────────────────────────────────
  async function exportToPdf(element, options) {
    options = options || {};
    var pageSize    = options.pageSize    || 'auto';
    var orientation = options.orientation || 'portrait';
    var multiPage   = options.multiPage   || false;
    var pageMargin  = options.pageMargin  || 40;
    var filename    = options.filename    || 'export.pdf';
    var imgFmt      = options.imageFormat || 'jpeg';
    var imgQuality  = options.imageQuality !== undefined ? options.imageQuality : 0.95;
    var onProgress  = options.onProgress  || function () {};

    if (!window.jspdf || !window.jspdf.jsPDF)
      throw new Error('[dom-exporter] jsPDF not found. Load it before dom-exporter.');

    var canvas  = await renderToCanvas(element, Object.assign({}, options, { onProgress }));
    var imgData = canvas.toDataURL('image/' + imgFmt, imgQuality);
    onProgress('Generating PDF…', 80);

    var jsPDF = window.jspdf.jsPDF;
    var pageW, pageH;

    if (pageSize === 'auto') {
      pageW = canvas.width  * 0.75;
      pageH = canvas.height * 0.75;
    } else if (typeof pageSize === 'string') {
      var preset = PAGE_SIZES[pageSize];
      if (!preset) throw new Error('[dom-exporter] Unknown page size: "' + pageSize + '"');
      pageW = orientation === 'landscape' ? preset.height : preset.width;
      pageH = orientation === 'landscape' ? preset.width  : preset.height;
    } else {
      pageW = pageSize.width;
      pageH = pageSize.height;
    }

    if (!multiPage || pageSize === 'auto') {
      var pdf = new jsPDF({ orientation: orientation, unit: 'pt', format: [pageW, pageH] });
      pdf.addImage(imgData, imgFmt.toUpperCase(), 0, 0, pageW, pageH);
      var blob = pdf.output('blob');
      onProgress('Done!', 100);
      return { blob: blob, dataUrl: URL.createObjectURL(blob), filename: filename };
    }

    // Multi-page
    var mpdf       = new jsPDF({ orientation: orientation, unit: 'pt', format: [pageW, pageH] });
    var imgAspect  = canvas.height / canvas.width;
    var printableW = pageW - pageMargin * 2;
    var printableH = pageH - pageMargin * 2;
    var fullImgH   = printableW * imgAspect;
    var yOffset    = 0;
    var isFirst    = true;

    while (yOffset < fullImgH) {
      if (!isFirst) mpdf.addPage();
      isFirst = false;
      mpdf.addImage(imgData, imgFmt.toUpperCase(), pageMargin, pageMargin - yOffset, printableW, fullImgH);
      yOffset += printableH;
    }

    var mpBlob = mpdf.output('blob');
    onProgress('Done!', 100);
    return { blob: mpBlob, dataUrl: URL.createObjectURL(mpBlob), filename: filename };
  }

  // ─── exportToImage ───────────────────────────────────────────────────────────
  async function exportToImage(element, options) {
    options = options || {};
    var format      = options.format       || 'png';
    var filename    = options.filename     || ('export.' + format);
    var imgQuality  = options.imageQuality !== undefined ? options.imageQuality : 0.95;
    var onProgress  = options.onProgress   || function () {};

    var canvas  = await renderToCanvas(element, Object.assign({}, options, { onProgress }));
    var dataUrl = canvas.toDataURL('image/' + format, imgQuality);
    onProgress('Creating blob…', 85);

    var blob = await new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) {
        b ? resolve(b) : reject(new Error('[dom-exporter] Failed to create blob'));
      }, 'image/' + format, imgQuality);
    });

    onProgress('Done!', 100);
    return { blob: blob, dataUrl: dataUrl, filename: filename };
  }

  // ─── uploadToServer ──────────────────────────────────────────────────────────
  async function uploadToServer(blob, filename, options) {
    var url       = options.url;
    var fieldName = options.fieldName || 'file';
    var fields    = options.fields    || {};
    var method    = options.method    || 'POST';
    var headers   = options.headers   || {};
    var timeout   = options.timeout   || 30000;

    var formData = new FormData();
    formData.append(fieldName, blob, filename);
    Object.keys(fields).forEach(function (k) { formData.append(k, fields[k]); });

    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeout);

    try {
      var response = await fetch(url, { method: method, headers: headers, body: formData, signal: controller.signal });
      clearTimeout(timer);

      var data;
      try {
        var ct = response.headers.get('content-type') || '';
        data = ct.includes('application/json') ? await response.json() : await response.text();
      } catch (e) { data = null; }

      return { success: response.ok, status: response.status, data: data, error: response.ok ? undefined : 'HTTP ' + response.status };
    } catch (err) {
      clearTimeout(timer);
      return { success: false, status: 0, data: null, error: err && err.name === 'AbortError' ? 'Request timed out' : (err && err.message) || 'Unknown error' };
    }
  }

  // ─── Combo helpers ───────────────────────────────────────────────────────────
  async function exportPdfAndUpload(element, pdfOptions, uploadOptions) {
    var result = await exportToPdf(element, pdfOptions);
    var upload = await uploadToServer(result.blob, result.filename, uploadOptions);
    return { result: result, upload: upload };
  }

  async function exportImageAndUpload(element, imageOptions, uploadOptions) {
    var result = await exportToImage(element, imageOptions);
    var upload = await uploadToServer(result.blob, result.filename, uploadOptions);
    return { result: result, upload: upload };
  }

  // ─── downloadBlob ────────────────────────────────────────────────────────────
  function downloadBlob(blob, filename) {
    var url  = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url; link.download = filename; link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }

  // ─── Exports ─────────────────────────────────────────────────────────────────
  exports.convertImagesToBase64 = convertImagesToBase64;
  exports.exportToPdf           = exportToPdf;
  exports.exportToImage         = exportToImage;
  exports.uploadToServer        = uploadToServer;
  exports.exportPdfAndUpload    = exportPdfAndUpload;
  exports.exportImageAndUpload  = exportImageAndUpload;
  exports.downloadBlob          = downloadBlob;
  exports.default               = exports; // default export compat
});
