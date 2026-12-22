/**
 * PostNexa Tools — QR Code Generator & UTM Link Builder
 * Uses lazy-loaded `qrcode` ESM library for crisp Canvas PNG and vector SVG QR codes.
 */
(function () {
  'use strict';

  var qrLibPromise = null;
  function getQRCodeLib() {
    if (!qrLibPromise) {
      qrLibPromise = import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm').then(function (m) {
        return m.default || m;
      });
    }
    return qrLibPromise;
  }

  // ==========================================
  // 1. QR CODE GENERATOR
  // ==========================================
  function initQrGenerator() {
    var root = document.getElementById('qrToolRoot');
    if (!root) return;

    var typeSelect = document.getElementById('qrTypeSelect');
    var fgInput = document.getElementById('qrFgColor');
    var bgInput = document.getElementById('qrBgColor');
    var eclSelect = document.getElementById('qrEclSelect');
    var sizeSelect = document.getElementById('qrSizeSelect');
    var canvasEl = document.getElementById('qrPreviewCanvas');
    var payloadPreview = document.getElementById('qrPayloadPreview');
    var errorEl = document.getElementById('qrError');
    var dlPngBtn = document.getElementById('qrDownloadPngBtn');
    var dlSvgBtn = document.getElementById('qrDownloadSvgBtn');
    var copyPayloadBtn = document.getElementById('qrCopyPayloadBtn');

    var panels = root.querySelectorAll('[data-qr-panel]');
    var lastSvg = '';
    var lastPayload = '';

    function showPanels() {
      var mode = typeSelect.value;
      panels.forEach(function (p) {
        p.style.display = p.getAttribute('data-qr-panel') === mode ? 'block' : 'none';
      });
    }

    function buildPayload() {
      var mode = typeSelect.value;
      if (mode === 'url') {
        var u = (document.getElementById('qrUrlInput').value || '').trim();
        if (!u) return '';
        return /^https?:\/\//i.test(u) ? u : 'https://' + u;
      }
      if (mode === 'text') {
        return (document.getElementById('qrTextInput').value || '').trim();
      }
      if (mode === 'wifi') {
        var ssid = (document.getElementById('qrWifiSsid').value || '').trim();
        if (!ssid) return '';
        var pass = document.getElementById('qrWifiPass').value || '';
        var enc = document.getElementById('qrWifiEnc').value || 'WPA';
        var hidden = document.getElementById('qrWifiHidden').checked ? 'true' : 'false';
        var esc = function (s) { return s.replace(/([\\;,:"])/g, '\\$1'); };
        return 'WIFI:T:' + enc + ';S:' + esc(ssid) + ';P:' + esc(pass) + ';H:' + hidden + ';;';
      }
      if (mode === 'email') {
        var to = (document.getElementById('qrEmailTo').value || '').trim();
        if (!to) return '';
        var sub = (document.getElementById('qrEmailSubject').value || '').trim();
        var body = (document.getElementById('qrEmailBody').value || '').trim();
        var params = new URLSearchParams();
        if (sub) params.set('subject', sub);
        if (body) params.set('body', body);
        var qs = params.toString();
        return 'mailto:' + to + (qs ? '?' + qs : '');
      }
      if (mode === 'phone') {
        var phone = (document.getElementById('qrPhoneInput').value || '').trim();
        return phone ? 'tel:' + phone.replace(/\s+/g, '') : '';
      }
      if (mode === 'whatsapp') {
        var waNum = (document.getElementById('qrWaPhone').value || '').replace(/[^\d]/g, '');
        if (!waNum) return '';
        var waMsg = (document.getElementById('qrWaMsg').value || '').trim();
        return 'https://wa.me/' + waNum + (waMsg ? '?text=' + encodeURIComponent(waMsg) : '');
      }
      if (mode === 'vcard') {
        var fn = (document.getElementById('qrVcName').value || '').trim();
        if (!fn) return '';
        var org = (document.getElementById('qrVcOrg').value || '').trim();
        var tel = (document.getElementById('qrVcPhone').value || '').trim();
        var mail = (document.getElementById('qrVcEmail').value || '').trim();
        var web = (document.getElementById('qrVcUrl').value || '').trim();
        return [
          'BEGIN:VCARD',
          'VERSION:3.0',
          'FN:' + fn,
          org ? 'ORG:' + org : '',
          tel ? 'TEL:' + tel : '',
          mail ? 'EMAIL:' + mail : '',
          web ? 'URL:' + web : '',
          'END:VCARD'
        ].filter(Boolean).join('\n');
      }
      return '';
    }

    async function renderQr() {
      var payload = buildPayload();
      lastPayload = payload;
      if (payloadPreview) payloadPreview.textContent = payload || 'Enter details to generate QR code.';

      if (!payload) {
        PostNexaTools.showError(errorEl, '');
        var ctx = canvasEl.getContext('2d');
        ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        dlPngBtn.disabled = true;
        dlSvgBtn.disabled = true;
        return;
      }

      try {
        var QRCode = await getQRCodeLib();
        var opts = {
          width: parseInt(sizeSelect.value || '512', 10),
          margin: 2,
          errorCorrectionLevel: eclSelect.value || 'M',
          color: {
            dark: fgInput.value || '#0F172A',
            light: bgInput.value || '#FFFFFF'
          }
        };
        await QRCode.toCanvas(canvasEl, payload, opts);
        lastSvg = await QRCode.toString(payload, Object.assign({}, opts, { type: 'svg' }));
        PostNexaTools.showError(errorEl, '');
        dlPngBtn.disabled = false;
        dlSvgBtn.disabled = false;
      } catch (err) {
        PostNexaTools.showError(errorEl, 'Could not generate QR code: ' + (err.message || 'Data too long.'));
        dlPngBtn.disabled = true;
        dlSvgBtn.disabled = true;
      }
    }

    typeSelect.addEventListener('change', function () {
      showPanels();
      renderQr();
    });

    root.querySelectorAll('input, select, textarea').forEach(function (el) {
      el.addEventListener('input', renderQr);
      el.addEventListener('change', renderQr);
    });

    if (dlPngBtn) {
      dlPngBtn.addEventListener('click', function () {
        if (!lastPayload) return;
        canvasEl.toBlob(function (blob) {
          if (blob) PostNexaTools.downloadBlob(blob, 'postnexa-qr-code.png');
        }, 'image/png');
      });
    }

    if (dlSvgBtn) {
      dlSvgBtn.addEventListener('click', function () {
        if (!lastSvg) return;
        var blob = new Blob([lastSvg], { type: 'image/svg+xml;charset=utf-8' });
        PostNexaTools.downloadBlob(blob, 'postnexa-qr-code.svg');
      });
    }

    if (copyPayloadBtn) {
      copyPayloadBtn.addEventListener('click', function () {
        PostNexaTools.copyText(lastPayload, copyPayloadBtn);
      });
    }

    showPanels();
    renderQr();
  }

  // ==========================================
  // 2. UTM LINK BUILDER
  // ==========================================
  function initUtmBuilder() {
    var root = document.getElementById('utmToolRoot');
    if (!root) return;

    var baseInput = document.getElementById('utmBaseUrl');
    var srcInput = document.getElementById('utmSource');
    var medInput = document.getElementById('utmMedium');
    var campInput = document.getElementById('utmCampaign');
    var termInput = document.getElementById('utmTerm');
    var contInput = document.getElementById('utmContent');
    var outputEl = document.getElementById('utmOutputUrl');
    var errorEl = document.getElementById('utmError');
    var copyBtn = document.getElementById('utmCopyBtn');
    var qrCanvas = document.getElementById('utmQrCanvas');
    var dlQrBtn = document.getElementById('utmDownloadQrBtn');
    var presetBtns = root.querySelectorAll('[data-utm-preset]');

    var currentUrl = '';

    async function updateUtm() {
      var rawBase = (baseInput.value || '').trim();
      if (!rawBase) {
        currentUrl = '';
        outputEl.textContent = 'Enter a valid destination URL above to build your UTM link.';
        PostNexaTools.showError(errorEl, '');
        copyBtn.disabled = true;
        dlQrBtn.disabled = true;
        return;
      }

      var parsed;
      try {
        parsed = new URL(/^https?:\/\//i.test(rawBase) ? rawBase : 'https://' + rawBase);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new Error('Only HTTP/HTTPS URLs are supported.');
        }
      } catch (e) {
        currentUrl = '';
        outputEl.textContent = '';
        PostNexaTools.showError(errorEl, 'Please enter a valid website URL (e.g., https://postnexa.world/pricing/).');
        copyBtn.disabled = true;
        dlQrBtn.disabled = true;
        return;
      }

      PostNexaTools.showError(errorEl, '');
      var pairs = [
        ['utm_source', srcInput.value],
        ['utm_medium', medInput.value],
        ['utm_campaign', campInput.value],
        ['utm_term', termInput.value],
        ['utm_content', contInput.value]
      ];
      pairs.forEach(function (pair) {
        var val = (pair[1] || '').trim();
        if (val) parsed.searchParams.set(pair[0], val);
      });

      currentUrl = parsed.toString();
      outputEl.textContent = currentUrl;
      copyBtn.disabled = false;

      try {
        var QRCode = await getQRCodeLib();
        await QRCode.toCanvas(qrCanvas, currentUrl, { width: 180, margin: 1 });
        dlQrBtn.disabled = false;
      } catch (e) {
        dlQrBtn.disabled = true;
      }
    }

    presetBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.getAttribute('data-utm-preset');
        if (p === 'ig-bio') { srcInput.value = 'instagram'; medInput.value = 'social'; campInput.value = 'bio_link'; }
        if (p === 'linkedin') { srcInput.value = 'linkedin'; medInput.value = 'organic_social'; campInput.value = 'thought_leadership'; }
        if (p === 'newsletter') { srcInput.value = 'newsletter'; medInput.value = 'email'; campInput.value = 'weekly_digest'; }
        if (p === 'google-ads') { srcInput.value = 'google'; medInput.value = 'cpc'; campInput.value = 'search_brand'; }
        updateUtm();
      });
    });

    [baseInput, srcInput, medInput, campInput, termInput, contInput].forEach(function (el) {
      el.addEventListener('input', updateUtm);
    });

    copyBtn.addEventListener('click', function () {
      PostNexaTools.copyText(currentUrl, copyBtn);
    });

    dlQrBtn.addEventListener('click', function () {
      if (!currentUrl) return;
      qrCanvas.toBlob(function (blob) {
        if (blob) PostNexaTools.downloadBlob(blob, 'utm-link-qr.png');
      }, 'image/png');
    });

    updateUtm();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initQrGenerator();
    initUtmBuilder();
  });
})();
