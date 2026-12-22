/**
 * PostNexa Tools — Image to Text OCR (Tesseract.js)
 * Supports English, Urdu, Hindi, and Arabic with Canvas rotation & contrast preprocessing.
 */
(function () {
  'use strict';

  var TESS_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

  function initOcrTool() {
    var dropzone = document.getElementById('ocrDropzone');
    var fileInput = document.getElementById('ocrFileInput');
    var controls = document.getElementById('ocrControls');
    var langSelect = document.getElementById('ocrLangSelect');
    var rotateSelect = document.getElementById('ocrRotateSelect');
    var enhanceCheck = document.getElementById('ocrEnhanceCheck');
    var previewImg = document.getElementById('ocrPreviewImg');
    var runBtn = document.getElementById('ocrRunBtn');
    var resetBtn = document.getElementById('ocrResetBtn');
    var progressWrap = document.getElementById('ocrProgressWrap');
    var progressBar = document.getElementById('ocrProgressBar');
    var progressLabel = document.getElementById('ocrProgressLabel');
    var errorEl = document.getElementById('ocrError');
    var outputArea = document.getElementById('ocrOutput');
    var copyBtn = document.getElementById('ocrCopyBtn');
    var downloadBtn = document.getElementById('ocrDownloadBtn');

    if (!dropzone || !fileInput) return;

    var currentFile = null;
    var previewUrl = null;

    async function handleFiles(files) {
      var file = files[0];
      if (!file) return;
      var validSig = await PostNexaTools.validateFileSignature(file, ['jpg', 'png', 'webp']);
      if (!validSig && !file.type.startsWith('image/')) {
        PostNexaTools.showError(errorEl, 'Please upload a valid JPG, PNG, or WebP image.');
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        PostNexaTools.showError(errorEl, 'Image exceeds the 25MB browser limit.');
        return;
      }
      PostNexaTools.showError(errorEl, '');
      currentFile = file;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(file);
      previewImg.src = previewUrl;
      dropzone.style.display = 'none';
      controls.style.display = 'block';
    }

    function preprocessCanvas(img, deg, enhance) {
      var rad = (deg * Math.PI) / 180;
      var swap = deg === 90 || deg === 270;
      var w = swap ? img.height : img.width;
      var h = swap ? img.width : img.height;
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(rad);
      if (enhance) {
        ctx.filter = 'grayscale(100%) contrast(140%)';
      }
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
      return canvas;
    }

    PostNexaTools.bindDropzone({ dropzone: dropzone, input: fileInput, onFiles: handleFiles });

    runBtn.addEventListener('click', async function () {
      if (!currentFile) return;
      PostNexaTools.showError(errorEl, '');
      runBtn.disabled = true;
      PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 5, 'Loading OCR engine...');

      try {
        await PostNexaTools.loadScript(TESS_CDN);
        var img = new Image();
        await new Promise(function (resolve, reject) {
          img.onload = resolve;
          img.onerror = function () { reject(new Error('Could not decode image.')); };
          img.src = previewUrl;
        });

        var deg = parseInt(rotateSelect.value || '0', 10);
        var enhance = enhanceCheck ? enhanceCheck.checked : false;
        var canvas = preprocessCanvas(img, deg, enhance);
        var lang = langSelect.value || 'eng';

        var worker = await window.Tesseract.createWorker(lang, 1, {
          logger: function (m) {
            if (m && typeof m.progress === 'number') {
              var pct = Math.round(m.progress * 100);
              PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, pct, (m.status || 'Recognizing') + ' (' + pct + '%)');
            }
          }
        });
        var result = await worker.recognize(canvas);
        await worker.terminate();

        var text = (result && result.data && result.data.text ? result.data.text : '').trim();
        outputArea.value = text || '(No readable text detected. Try rotating or enabling contrast enhancement.)';
        PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 100, 'Text extraction complete.');
      } catch (err) {
        PostNexaTools.hideProgress(progressWrap);
        PostNexaTools.showError(errorEl, 'OCR failed: ' + (err.message || 'Unable to process image.'));
      } finally {
        runBtn.disabled = false;
      }
    });

    copyBtn.addEventListener('click', function () {
      PostNexaTools.copyText(outputArea.value, copyBtn);
    });

    downloadBtn.addEventListener('click', function () {
      if (!outputArea.value) return;
      var blob = new Blob([outputArea.value], { type: 'text/plain;charset=utf-8' });
      PostNexaTools.downloadBlob(blob, 'extracted-text.txt');
    });

    resetBtn.addEventListener('click', function () {
      currentFile = null;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = null;
      fileInput.value = '';
      outputArea.value = '';
      PostNexaTools.hideProgress(progressWrap);
      PostNexaTools.showError(errorEl, '');
      controls.style.display = 'none';
      dropzone.style.display = 'block';
    });
  }

  document.addEventListener('DOMContentLoaded', initOcrTool);
})();
