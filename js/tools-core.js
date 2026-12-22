/**
 * PostNexa Tools — Shared Core Utilities & UI Components
 * Provides lazy library loading, file signature (magic byte) validation,
 * accessible drag-and-drop, progress bars, clipboard copy, blob downloads,
 * and before/after comparison sliders.
 */
(function (global) {
  'use strict';

  var loadedScripts = {};

  function formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 Bytes';
    var k = 1024;
    var sizes = ['Bytes', 'KB', 'MB', 'GB'];
    var i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function loadScript(src) {
    if (loadedScripts[src]) return loadedScripts[src];
    loadedScripts[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () {
        delete loadedScripts[src];
        reject(new Error('Failed to load library: ' + src));
      };
      document.head.appendChild(s);
    });
    return loadedScripts[src];
  }

  /**
   * Validates real file magic bytes (first 16 bytes) in addition to MIME/extension.
   */
  async function validateFileSignature(file, allowedKinds) {
    if (!file || typeof file.slice !== 'function') return false;
    var buf = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    var hex = Array.from(buf).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    var ascii4 = String.fromCharCode.apply(null, Array.from(buf.slice(0, 4)));
    var ascii8 = String.fromCharCode.apply(null, Array.from(buf.slice(4, 12)));

    var checks = {
      jpg: function () { return hex.startsWith('ffd8ff'); },
      png: function () { return hex.startsWith('89504e47'); },
      webp: function () { return ascii4 === 'RIFF' && String.fromCharCode.apply(null, Array.from(buf.slice(8, 12))) === 'WEBP'; },
      pdf: function () { return ascii4 === '%PDF'; },
      heic: function () { return ascii8.startsWith('ftypheic') || ascii8.startsWith('ftypheix') || ascii8.startsWith('ftypmif1') || ascii8.startsWith('ftypmsf1') || ascii8.startsWith('ftyphevc'); },
      mp4: function () { return String.fromCharCode.apply(null, Array.from(buf.slice(4, 8))) === 'ftyp'; },
      webm: function () { return hex.startsWith('1a45dfa3'); },
      mp3: function () { return ascii4.startsWith('ID3') || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0); },
      wav: function () { return ascii4 === 'RIFF' && String.fromCharCode.apply(null, Array.from(buf.slice(8, 12))) === 'WAVE'; }
    };

    for (var i = 0; i < allowedKinds.length; i++) {
      var kind = allowedKinds[i];
      if (checks[kind] && checks[kind]()) return true;
    }
    return false;
  }

  function showError(el, msg) {
    if (!el) return;
    el.textContent = msg || '';
    el.style.display = msg ? 'block' : 'none';
  }

  function setProgress(wrapEl, barEl, labelEl, pct, text) {
    if (wrapEl) wrapEl.style.display = 'block';
    if (barEl) barEl.style.width = Math.max(0, Math.min(100, pct)) + '%';
    if (labelEl && text) labelEl.textContent = text;
  }

  function hideProgress(wrapEl) {
    if (wrapEl) wrapEl.style.display = 'none';
  }

  function bindDropzone(opts) {
    var dropzone = opts.dropzone;
    var input = opts.input;
    if (!dropzone || !input) return;

    dropzone.setAttribute('role', 'button');
    dropzone.setAttribute('tabindex', '0');

    dropzone.addEventListener('click', function () {
      input.click();
    });

    dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
      }
    });

    dropzone.addEventListener('dragover', function (e) {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    });

    dropzone.addEventListener('dragleave', function () {
      dropzone.classList.remove('is-dragover');
    });

    dropzone.addEventListener('drop', function (e) {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        opts.onFiles(e.dataTransfer.files);
      }
    });

    input.addEventListener('change', function () {
      if (input.files && input.files.length > 0) {
        opts.onFiles(input.files);
      }
    });
  }

  function copyText(text, btn) {
    if (!text) return Promise.resolve(false);
    var done = function () {
      if (btn) {
        var orig = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(function () { btn.textContent = orig; }, 1800);
      }
      return true;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(done).catch(function () {
        return fallbackCopy(text) ? done() : false;
      });
    }
    return Promise.resolve(fallbackCopy(text) ? done() : false);
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function bindCompareSlider(container) {
    if (!container) return;
    var range = container.querySelector('.th-compare-range');
    var afterLayer = container.querySelector('.th-compare-after');
    var divider = container.querySelector('.th-compare-divider');
    if (!range || !afterLayer || !divider) return;

    var update = function () {
      var val = parseFloat(range.value || '50');
      afterLayer.style.clipPath = 'inset(0 ' + (100 - val) + '% 0 0)';
      divider.style.left = val + '%';
    };
    range.addEventListener('input', update);
    update();
  }

  global.PostNexaTools = {
    formatBytes: formatBytes,
    escapeHtml: escapeHtml,
    loadScript: loadScript,
    validateFileSignature: validateFileSignature,
    showError: showError,
    setProgress: setProgress,
    hideProgress: hideProgress,
    bindDropzone: bindDropzone,
    copyText: copyText,
    downloadBlob: downloadBlob,
    bindCompareSlider: bindCompareSlider
  };
})(window);
