/**
 * PostNexa Tools — HEIC to JPG / PNG Batch Converter
 * Uses lazy-loaded `heic2any` and `jszip` for 100% client-side HEIC/HEIF decoding.
 */
(function () {
  'use strict';

  var HEIC2ANY_CDN = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
  var JSZIP_CDN = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';

  function initHeicTool() {
    var dropzone = document.getElementById('heicDropzone');
    var fileInput = document.getElementById('heicFileInput');
    var controls = document.getElementById('heicControls');
    var formatSelect = document.getElementById('heicFormatSelect');
    var qualitySlider = document.getElementById('heicQualitySlider');
    var qualityVal = document.getElementById('heicQualityVal');
    var convertBtn = document.getElementById('heicConvertBtn');
    var zipBtn = document.getElementById('heicZipBtn');
    var resetBtn = document.getElementById('heicResetBtn');
    var listEl = document.getElementById('heicList');
    var progressWrap = document.getElementById('heicProgressWrap');
    var progressBar = document.getElementById('heicProgressBar');
    var progressLabel = document.getElementById('heicProgressLabel');
    var errorEl = document.getElementById('heicError');

    if (!dropzone || !fileInput) return;

    var queuedFiles = [];
    var convertedItems = [];

    function renderQueue() {
      listEl.innerHTML = '';
      queuedFiles.forEach(function (file, idx) {
        var row = document.createElement('div');
        row.className = 'th-pdf-item';
        var doneItem = convertedItems[idx];
        var actionHtml = doneItem
          ? '<button type="button" class="th-btn th-btn-success th-heic-dl" data-idx="' + idx + '" style="padding:8px 14px;font-size:13px;">⬇ Download</button>'
          : '<span style="font-size:12.5px;color:#64748B;">Ready</span>';
        row.innerHTML =
          '<div class="th-pdf-item-info">' +
          '<span style="font-size:20px;">📸</span>' +
          '<div style="min-width:0;flex:1;">' +
          '<div class="th-pdf-item-name">' + PostNexaTools.escapeHtml(file.name) + '</div>' +
          '<div class="th-pdf-item-size">' + PostNexaTools.formatBytes(file.size) +
          (doneItem ? ' → ' + PostNexaTools.formatBytes(doneItem.blob.size) : '') + '</div>' +
          '</div></div>' +
          '<div class="th-pdf-item-actions">' + actionHtml + '</div>';
        listEl.appendChild(row);
      });

      listEl.querySelectorAll('.th-heic-dl').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var i = parseInt(btn.getAttribute('data-idx'), 10);
          var item = convertedItems[i];
          if (item) PostNexaTools.downloadBlob(item.blob, item.filename);
        });
      });
    }

    async function handleFiles(files) {
      PostNexaTools.showError(errorEl, '');
      var valid = [];
      for (var i = 0; i < files.length; i++) {
        var f = files[i];
        var isHeicName = /\.(heic|heif)$/i.test(f.name) || f.type === 'image/heic' || f.type === 'image/heif';
        var sigOk = await PostNexaTools.validateFileSignature(f, ['heic']);
        if (!isHeicName && !sigOk) {
          PostNexaTools.showError(errorEl, 'Some files were skipped because they are not valid HEIC/HEIF images.');
          continue;
        }
        if (f.size > 50 * 1024 * 1024) {
          PostNexaTools.showError(errorEl, 'Files larger than 50MB are skipped.');
          continue;
        }
        valid.push(f);
      }
      if (valid.length === 0) return;
      queuedFiles = queuedFiles.concat(valid);
      convertedItems = [];
      zipBtn.style.display = 'none';
      dropzone.style.display = 'none';
      controls.style.display = 'block';
      renderQueue();
    }

    PostNexaTools.bindDropzone({ dropzone: dropzone, input: fileInput, onFiles: handleFiles });

    if (qualitySlider) {
      qualitySlider.addEventListener('input', function () {
        qualityVal.textContent = qualitySlider.value + '%';
      });
    }

    convertBtn.addEventListener('click', async function () {
      if (queuedFiles.length === 0) return;
      PostNexaTools.showError(errorEl, '');
      convertBtn.disabled = true;
      convertedItems = [];
      PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 5, 'Loading HEIC decoder...');

      try {
        await PostNexaTools.loadScript(HEIC2ANY_CDN);
        var fmt = formatSelect.value === 'png' ? 'image/png' : 'image/jpeg';
        var ext = fmt === 'image/png' ? 'png' : 'jpg';
        var q = parseInt(qualitySlider.value || '90', 10) / 100;

        for (var i = 0; i < queuedFiles.length; i++) {
          var f = queuedFiles[i];
          var pct = Math.round(((i + 0.5) / queuedFiles.length) * 100);
          PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, pct, 'Decoding ' + f.name + ' (' + (i + 1) + '/' + queuedFiles.length + ')...');

          var resBlob = await window.heic2any({ blob: f, toType: fmt, quality: q });
          var outBlob = Array.isArray(resBlob) ? resBlob[0] : resBlob;
          var base = f.name.replace(/\.(heic|heif)$/i, '') || 'converted';
          convertedItems[i] = { blob: outBlob, filename: base + '.' + ext };
          renderQueue();
        }

        PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 100, 'Converted ' + convertedItems.length + ' image(s) successfully.');
        if (convertedItems.length > 1) {
          zipBtn.style.display = 'inline-flex';
        }
      } catch (err) {
        PostNexaTools.hideProgress(progressWrap);
        PostNexaTools.showError(errorEl, 'HEIC decoding failed: ' + (err.message || 'Unsupported or corrupted HEIC file.'));
      } finally {
        convertBtn.disabled = false;
      }
    });

    zipBtn.addEventListener('click', async function () {
      if (convertedItems.length === 0) return;
      zipBtn.disabled = true;
      try {
        await PostNexaTools.loadScript(JSZIP_CDN);
        var zip = new window.JSZip();
        convertedItems.forEach(function (item) {
          if (item) zip.file(item.filename, item.blob);
        });
        var zipBlob = await zip.generateAsync({ type: 'blob' });
        PostNexaTools.downloadBlob(zipBlob, 'postnexa-heic-converted.zip');
      } catch (err) {
        PostNexaTools.showError(errorEl, 'ZIP packaging failed.');
      } finally {
        zipBtn.disabled = false;
      }
    });

    resetBtn.addEventListener('click', function () {
      queuedFiles = [];
      convertedItems = [];
      fileInput.value = '';
      listEl.innerHTML = '';
      zipBtn.style.display = 'none';
      PostNexaTools.hideProgress(progressWrap);
      PostNexaTools.showError(errorEl, '');
      controls.style.display = 'none';
      dropzone.style.display = 'block';
    });
  }

  document.addEventListener('DOMContentLoaded', initHeicTool);
})();
