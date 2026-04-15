# Changelog

All notable changes to dom-exporter will be documented in this file.

## [1.0.0] - 2025-04-15

### Added
- `exportToPdf()` — HTML element to PDF blob
- `exportToImage()` — HTML element to PNG/JPEG/WebP blob
- `uploadToServer()` — Upload any blob via FormData/fetch
- `exportPdfAndUpload()` — Export PDF + upload in one call
- `exportImageAndUpload()` — Export image + upload in one call
- `convertImagesToBase64()` — Fix CORS issues with embedded images
- `downloadBlob()` — Trigger browser file download
- Multi-page PDF support with configurable margins
- Page size presets: A3, A4, A5, Letter, Legal, Auto
- Portrait / Landscape orientation
- Custom page dimensions
- Progress callback (`onProgress`)
- Full TypeScript types
- UMD build for CDN / browser `<script>` tag
- ESM build for npm imports
- React, Vue 3, and Laravel Blade examples
