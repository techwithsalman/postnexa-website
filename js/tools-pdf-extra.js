/**
 * PostNexa Tools — PDF to JPG & PDF to Word (.docx) Converters
 * Lazy-loads pdfjs-dist (ESM) and JSZip for 100% client-side PDF rendering and OOXML DOCX generation.
 */
(function () {
  'use strict';

  var PDFJS_ESM = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs';
  var PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs';
  var JSZIP_CDN = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';

  var pdfjsPromise = null;
  function getPdfJs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import(PDFJS_ESM).then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        return lib;
      });
    }
    return pdfjsPromise;
  }

  function parsePageRange(str, max) {
    if (!str || !str.trim() || str.trim().toLowerCase() === 'all') {
      return Array.from({ length: max }, function (_, i) { return i + 1; });
    }
    var set = new Set();
    str.split(',').forEach(function (part) {
      var t = part.trim();
      if (t.indexOf('-') !== -1) {
        var bounds = t.split('-');
        var s = parseInt(bounds[0], 10);
        var e = parseInt(bounds[1], 10);
        if (!isNaN(s) && !isNaN(e)) {
          for (var p = Math.max(1, s); p <= Math.min(max, e); p++) set.add(p);
        }
      } else {
        var n = parseInt(t, 10);
        if (!isNaN(n) && n >= 1 && n <= max) set.add(n);
      }
    });
    return Array.from(set).sort(function (a, b) { return a - b; });
  }

  // ==========================================
  // 1. PDF TO JPG CONVERTER
  // ==========================================
  function initPdfToJpg() {
    var dropzone = document.getElementById('pdfToJpgDropzone');
    var fileInput = document.getElementById('pdfToJpgFileInput');
    var controls = document.getElementById('pdfToJpgControls');
    var docInfo = document.getElementById('pdfToJpgInfo');
    var rangeInput = document.getElementById('pdfToJpgRange');
    var scaleSelect = document.getElementById('pdfToJpgScale');
    var renderBtn = document.getElementById('pdfToJpgActionBtn');
    var zipBtn = document.getElementById('pdfToJpgZipBtn');
    var resetBtn = document.getElementById('pdfToJpgResetBtn');
    var gridEl = document.getElementById('pdfToJpgGrid');
    var progressWrap = document.getElementById('pdfToJpgProgressWrap');
    var progressBar = document.getElementById('pdfToJpgProgressBar');
    var progressLabel = document.getElementById('pdfToJpgProgressLabel');
    var errorEl = document.getElementById('pdfToJpgError');

    if (!dropzone || !fileInput) return;

    var currentPdf = null;
    var currentName = 'document';
    var renderedPages = [];

    async function handleFiles(files) {
      var file = files[0];
      if (!file) return;
      var sigOk = await PostNexaTools.validateFileSignature(file, ['pdf']);
      if (!sigOk && !file.name.toLowerCase().endsWith('.pdf')) {
        PostNexaTools.showError(errorEl, 'Please upload a valid PDF file.');
        return;
      }
      PostNexaTools.showError(errorEl, '');
      PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 10, 'Loading PDF...');
      try {
        var pdfjs = await getPdfJs();
        var buf = await file.arrayBuffer();
        currentPdf = await pdfjs.getDocument({ data: buf }).promise;
        currentName = file.name.replace(/\.pdf$/i, '') || 'document';
        docInfo.textContent = file.name + ' — ' + currentPdf.numPages + ' page(s) (' + PostNexaTools.formatBytes(file.size) + ')';
        rangeInput.value = '1-' + currentPdf.numPages;
        renderedPages = [];
        gridEl.innerHTML = '';
        zipBtn.style.display = 'none';
        dropzone.style.display = 'none';
        controls.style.display = 'block';
        PostNexaTools.hideProgress(progressWrap);
      } catch (err) {
        PostNexaTools.hideProgress(progressWrap);
        PostNexaTools.showError(errorEl, 'Could not read PDF. It may be password-protected or corrupted.');
      }
    }

    PostNexaTools.bindDropzone({ dropzone: dropzone, input: fileInput, onFiles: handleFiles });

    renderBtn.addEventListener('click', async function () {
      if (!currentPdf) return;
      var pages = parsePageRange(rangeInput.value, currentPdf.numPages);
      if (pages.length === 0) {
        PostNexaTools.showError(errorEl, 'Enter a valid page range between 1 and ' + currentPdf.numPages + '.');
        return;
      }

      PostNexaTools.showError(errorEl, '');
      renderBtn.disabled = true;
      renderedPages = [];
      gridEl.innerHTML = '';
      zipBtn.style.display = 'none';

      try {
        var scale = parseFloat(scaleSelect.value || '2');
        for (var i = 0; i < pages.length; i++) {
          var pNum = pages[i];
          var pct = Math.round(((i + 0.5) / pages.length) * 100);
          PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, pct, 'Rendering page ' + pNum + ' of ' + currentPdf.numPages + '...');

          var page = await currentPdf.getPage(pNum);
          var viewport = page.getViewport({ scale: scale });
          var canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: viewport }).promise;

          var blob = await new Promise(function (resolve) {
            canvas.toBlob(resolve, 'image/jpeg', 0.92);
          });
          var filename = currentName + '_page_' + pNum + '.jpg';
          var url = URL.createObjectURL(blob);
          renderedPages.push({ page: pNum, blob: blob, filename: filename, url: url });

          var card = document.createElement('div');
          card.className = 'th-preview-box';
          card.innerHTML =
            '<div class="th-preview-header">' +
            '<span class="th-preview-title">Page ' + pNum + '</span>' +
            '<span class="th-preview-size">' + PostNexaTools.formatBytes(blob.size) + '</span>' +
            '</div>' +
            '<div class="th-preview-viewport" style="padding:10px;"><img src="' + url + '" alt="Page ' + pNum + '" class="th-preview-img"></div>' +
            '<div style="padding:12px;text-align:center;"><button type="button" class="th-btn th-btn-success th-pdfjpg-dl" data-idx="' + (renderedPages.length - 1) + '" style="padding:8px 16px;font-size:13px;">⬇ Download JPG</button></div>';
          gridEl.appendChild(card);
        }

        gridEl.querySelectorAll('.th-pdfjpg-dl').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var idx = parseInt(btn.getAttribute('data-idx'), 10);
            var item = renderedPages[idx];
            if (item) PostNexaTools.downloadBlob(item.blob, item.filename);
          });
        });

        PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 100, 'Rendered ' + renderedPages.length + ' page(s) to JPG.');
        if (renderedPages.length > 0) zipBtn.style.display = 'inline-flex';
      } catch (err) {
        PostNexaTools.hideProgress(progressWrap);
        PostNexaTools.showError(errorEl, 'Failed to render PDF pages: ' + (err.message || 'Unknown error.'));
      } finally {
        renderBtn.disabled = false;
      }
    });

    zipBtn.addEventListener('click', async function () {
      if (renderedPages.length === 0) return;
      zipBtn.disabled = true;
      try {
        await PostNexaTools.loadScript(JSZIP_CDN);
        var zip = new window.JSZip();
        renderedPages.forEach(function (p) { zip.file(p.filename, p.blob); });
        var zipBlob = await zip.generateAsync({ type: 'blob' });
        PostNexaTools.downloadBlob(zipBlob, currentName + '_pages_jpg.zip');
      } catch (err) {
        PostNexaTools.showError(errorEl, 'ZIP creation failed.');
      } finally {
        zipBtn.disabled = false;
      }
    });

    resetBtn.addEventListener('click', function () {
      renderedPages.forEach(function (p) { URL.revokeObjectURL(p.url); });
      renderedPages = [];
      currentPdf = null;
      fileInput.value = '';
      gridEl.innerHTML = '';
      zipBtn.style.display = 'none';
      PostNexaTools.hideProgress(progressWrap);
      PostNexaTools.showError(errorEl, '');
      controls.style.display = 'none';
      dropzone.style.display = 'block';
    });
  }

  // ==========================================
  // 2. PDF TO WORD (.DOCX) CONVERTER
  // ==========================================
  function xmlEsc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  }

  async function buildDocxBlob(pagesParagraphs) {
    await PostNexaTools.loadScript(JSZIP_CDN);
    var zip = new window.JSZip();

    zip.file('[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>'
    );

    zip.folder('_rels').file('.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>'
    );

    var bodyXml = '';
    pagesParagraphs.forEach(function (paras, pageIdx) {
      if (pageIdx > 0) {
        bodyXml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      }
      paras.forEach(function (pText) {
        bodyXml += '<w:p><w:r><w:t xml:space="preserve">' + xmlEsc(pText) + '</w:t></w:r></w:p>';
      });
    });

    zip.folder('word').file('document.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:body>' + bodyXml + '<w:sectPr/></w:body></w:document>'
    );

    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  function initPdfToWord() {
    var dropzone = document.getElementById('pdfToWordDropzone');
    var fileInput = document.getElementById('pdfToWordFileInput');
    var controls = document.getElementById('pdfToWordControls');
    var docInfo = document.getElementById('pdfToWordInfo');
    var previewArea = document.getElementById('pdfToWordPreview');
    var convertBtn = document.getElementById('pdfToWordActionBtn');
    var resetBtn = document.getElementById('pdfToWordResetBtn');
    var progressWrap = document.getElementById('pdfToWordProgressWrap');
    var progressBar = document.getElementById('pdfToWordProgressBar');
    var progressLabel = document.getElementById('pdfToWordProgressLabel');
    var errorEl = document.getElementById('pdfToWordError');

    if (!dropzone || !fileInput) return;

    var currentPdf = null;
    var currentName = 'document';
    var extractedPages = [];

    function groupItemsToParagraphs(items) {
      var lines = [];
      var currentLine = '';
      var lastY = null;
      items.forEach(function (item) {
        if (!item.str) return;
        var y = item.transform ? Math.round(item.transform[5]) : 0;
        if (lastY !== null && Math.abs(y - lastY) > 6) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = item.str;
        } else {
          currentLine += (currentLine && !currentLine.endsWith(' ') && !item.str.startsWith(' ') ? ' ' : '') + item.str;
        }
        lastY = y;
      });
      if (currentLine.trim()) lines.push(currentLine.trim());
      return lines;
    }

    async function handleFiles(files) {
      var file = files[0];
      if (!file) return;
      var sigOk = await PostNexaTools.validateFileSignature(file, ['pdf']);
      if (!sigOk && !file.name.toLowerCase().endsWith('.pdf')) {
        PostNexaTools.showError(errorEl, 'Please upload a valid PDF document.');
        return;
      }

      PostNexaTools.showError(errorEl, '');
      PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 10, 'Extracting text from PDF...');

      try {
        var pdfjs = await getPdfJs();
        var buf = await file.arrayBuffer();
        currentPdf = await pdfjs.getDocument({ data: buf }).promise;
        currentName = file.name.replace(/\.pdf$/i, '') || 'document';
        extractedPages = [];

        for (var p = 1; p <= currentPdf.numPages; p++) {
          var pct = Math.round((p / currentPdf.numPages) * 90);
          PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, pct, 'Reading page ' + p + ' of ' + currentPdf.numPages + '...');
          var page = await currentPdf.getPage(p);
          var content = await page.getTextContent();
          var paras = groupItemsToParagraphs(content.items || []);
          extractedPages.push(paras);
        }

        var flatText = extractedPages.map(function (ps, i) {
          return '--- Page ' + (i + 1) + ' ---\n' + ps.join('\n');
        }).join('\n\n');

        previewArea.value = flatText.trim() || '(No selectable text layer found. If this is a scanned PDF, convert pages to JPG and use Image to Text OCR.)';
        docInfo.textContent = file.name + ' — ' + currentPdf.numPages + ' page(s) extracted';
        PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 100, 'PDF text extracted. Ready to download .docx');
        dropzone.style.display = 'none';
        controls.style.display = 'block';
      } catch (err) {
        PostNexaTools.hideProgress(progressWrap);
        PostNexaTools.showError(errorEl, 'Could not extract text from PDF: ' + (err.message || 'File may be encrypted.'));
      }
    }

    PostNexaTools.bindDropzone({ dropzone: dropzone, input: fileInput, onFiles: handleFiles });

    convertBtn.addEventListener('click', async function () {
      if (extractedPages.length === 0) return;
      convertBtn.disabled = true;
      try {
        var blob = await buildDocxBlob(extractedPages);
        PostNexaTools.downloadBlob(blob, currentName + '.docx');
      } catch (err) {
        PostNexaTools.showError(errorEl, 'Failed to build .docx file: ' + (err.message || 'Unknown error.'));
      } finally {
        convertBtn.disabled = false;
      }
    });

    resetBtn.addEventListener('click', function () {
      currentPdf = null;
      extractedPages = [];
      fileInput.value = '';
      previewArea.value = '';
      PostNexaTools.hideProgress(progressWrap);
      PostNexaTools.showError(errorEl, '');
      controls.style.display = 'none';
      dropzone.style.display = 'block';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initPdfToJpg();
    initPdfToWord();
  });
})();
