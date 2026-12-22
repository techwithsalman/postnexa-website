/**
 * PostNexa Tools — Open Graph Preview & Metadata Inspector
 * Calls /api/og/inspect (Cloudflare Pages Function) for live public URL inspection
 * and provides real-time Facebook, LinkedIn, and X card previews + meta tag generation.
 */
(function () {
  'use strict';

  function initOgPreview() {
    var root = document.getElementById('ogToolRoot');
    if (!root) return;

    var urlInput = document.getElementById('ogUrlInput');
    var fetchBtn = document.getElementById('ogFetchBtn');
    var errorEl = document.getElementById('ogError');
    var statusEl = document.getElementById('ogStatus');

    var titleInput = document.getElementById('ogEditTitle');
    var descInput = document.getElementById('ogEditDesc');
    var imgInput = document.getElementById('ogEditImage');
    var domainInput = document.getElementById('ogEditDomain');
    var canonicalOut = document.getElementById('ogCanonicalOut');

    var cardPlatformBtns = root.querySelectorAll('[data-og-platform]');
    var previewCard = document.getElementById('ogPreviewCard');
    var prevImgWrap = document.getElementById('ogPreviewImgWrap');
    var prevDomain = document.getElementById('ogPreviewDomain');
    var prevTitle = document.getElementById('ogPreviewTitle');
    var prevDesc = document.getElementById('ogPreviewDesc');
    var metaCodeEl = document.getElementById('ogMetaCode');
    var copyMetaBtn = document.getElementById('ogCopyMetaBtn');

    var currentPlatform = 'facebook';

    function updateCards() {
      var title = (titleInput.value || '').trim() || 'PostNexa — Social Media Scheduling & Free Creator Tools';
      var desc = (descInput.value || '').trim() || 'Plan, schedule, and optimize social media posts across platforms.';
      var imgUrl = (imgInput.value || '').trim();
      var domain = (domainInput.value || '').trim() || 'postnexa.world';

      prevDomain.textContent = currentPlatform === 'linkedin' ? domain : domain.toUpperCase();
      prevTitle.textContent = title;
      prevDesc.textContent = currentPlatform === 'linkedin' ? '' : desc;
      previewCard.style.borderRadius = currentPlatform === 'x' ? '16px' : currentPlatform === 'linkedin' ? '8px' : '12px';

      prevImgWrap.innerHTML = '';
      if (imgUrl && /^https?:\/\//i.test(imgUrl)) {
        var img = document.createElement('img');
        img.src = imgUrl;
        img.alt = 'Open Graph preview image';
        img.onerror = function () {
          prevImgWrap.innerHTML = '<span style="font-size:13px;color:#64748B;padding:16px;">Image could not be loaded in preview</span>';
        };
        prevImgWrap.appendChild(img);
      } else {
        prevImgWrap.innerHTML = '<span style="font-size:13px;color:#64748B;padding:16px;">No og:image URL detected</span>';
      }

      var safeTitle = PostNexaTools.escapeHtml(title);
      var safeDesc = PostNexaTools.escapeHtml(desc);
      var safeImg = PostNexaTools.escapeHtml(imgUrl || 'https://postnexa.world/assets/images/dashboard-hero.svg');
      var safeUrl = PostNexaTools.escapeHtml((urlInput.value || '').trim() || 'https://' + domain + '/');

      metaCodeEl.textContent = [
        '<meta property="og:type" content="website">',
        '<meta property="og:url" content="' + safeUrl + '">',
        '<meta property="og:title" content="' + safeTitle + '">',
        '<meta property="og:description" content="' + safeDesc + '">',
        '<meta property="og:image" content="' + safeImg + '">',
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="twitter:title" content="' + safeTitle + '">',
        '<meta name="twitter:description" content="' + safeDesc + '">',
        '<meta name="twitter:image" content="' + safeImg + '">'
      ].join('\n');
    }

    cardPlatformBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        cardPlatformBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        currentPlatform = btn.getAttribute('data-og-platform');
        updateCards();
      });
    });

    [titleInput, descInput, imgInput, domainInput].forEach(function (el) {
      el.addEventListener('input', updateCards);
    });

    fetchBtn.addEventListener('click', async function () {
      var raw = (urlInput.value || '').trim();
      if (!raw) {
        PostNexaTools.showError(errorEl, 'Please enter a public webpage URL to inspect.');
        return;
      }

      PostNexaTools.showError(errorEl, '');
      statusEl.textContent = 'Inspecting public Open Graph metadata...';
      statusEl.style.display = 'block';
      fetchBtn.disabled = true;

      try {
        var res = await fetch('/api/og/inspect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: raw })
        });
        var data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.message || 'Could not inspect URL.');
        }

        titleInput.value = data.meta.title || '';
        descInput.value = data.meta.description || '';
        imgInput.value = data.meta.image || '';
        domainInput.value = new URL(data.finalUrl).hostname;
        canonicalOut.textContent = data.meta.canonical || 'Not specified';
        statusEl.textContent = 'Metadata loaded from ' + data.finalUrl;
        updateCards();
      } catch (err) {
        statusEl.style.display = 'none';
        PostNexaTools.showError(
          errorEl,
          (err.message || 'Inspection unavailable.') +
            ' Note: Local static servers do not run Cloudflare Functions; you can still edit and preview Open Graph tags below.'
        );
      } finally {
        fetchBtn.disabled = false;
      }
    });

    copyMetaBtn.addEventListener('click', function () {
      PostNexaTools.copyText(metaCodeEl.textContent, copyMetaBtn);
    });

    updateCards();
  }

  document.addEventListener('DOMContentLoaded', initOgPreview);
})();
