/**
 * PostNexa Blog & Article Interactive Enhancements
 * Handles reading progress bar, FAQ accordions, TOC active state,
 * automatic article counts, category filtering, and live search.
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    // 1. Reading Progress Indicator
    var progressBar = document.getElementById('scReadingProgressBar');
    var articleBody = document.querySelector('.sc-article-body');
    if (progressBar && articleBody) {
      var updateProgress = function () {
        var rect = articleBody.getBoundingClientRect();
        var articleTop = rect.top + window.scrollY;
        var articleHeight = articleBody.offsetHeight - window.innerHeight;
        if (articleHeight <= 0) {
          progressBar.style.width = '100%';
          return;
        }
        var scrolled = window.scrollY - articleTop;
        var pct = Math.max(0, Math.min(100, (scrolled / articleHeight) * 100));
        progressBar.style.width = pct.toFixed(1) + '%';
      };
      window.addEventListener('scroll', updateProgress, { passive: true });
      updateProgress();
    }

    // 2. FAQ Accordions
    var faqTriggers = document.querySelectorAll('.sc-faq-trigger');
    faqTriggers.forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        var item = this.closest('.sc-faq-item');
        if (!item) return;
        var isOpen = item.classList.contains('is-open');
        item.classList.toggle('is-open', !isOpen);
        this.setAttribute('aria-expanded', String(!isOpen));
      });
    });

    // 3. Table of Contents Active Highlighting
    var tocLinks = document.querySelectorAll('.sc-article-toc-list a[href^="#"]');
    if (tocLinks.length > 0 && 'IntersectionObserver' in window) {
      var headings = [];
      tocLinks.forEach(function (link) {
        var id = link.getAttribute('href').slice(1);
        var el = document.getElementById(id);
        if (el) headings.push({ id: id, el: el, link: link });
      });

      if (headings.length > 0) {
        var observer = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting) {
                tocLinks.forEach(function (l) { l.classList.remove('is-active'); });
                var match = headings.find(function (h) { return h.id === entry.target.id; });
                if (match) match.link.classList.add('is-active');
              }
            });
          },
          { rootMargin: '-20% 0px -65% 0px' }
        );
        headings.forEach(function (h) { observer.observe(h.el); });
      }
    }

    // 4. Blog Listing Page: Automatic Count, Search & Category Filter
    var articlesGrid = document.getElementById('articlesGrid');
    if (articlesGrid) {
      var searchInput = document.getElementById('blogSearchInput');
      var filterChips = document.querySelectorAll('#blogFilterChips .sc-platform-chip');
      var articles = Array.prototype.slice.call(articlesGrid.querySelectorAll('.sc-blog-card'));
      var emptyState = document.getElementById('blogEmptyState');
      var countLabel = document.getElementById('blogResultsCount');
      var activeFilter = 'all';

      // Auto-populate exact article count on "All Articles" chip and results counter
      var allChip = document.querySelector('#blogFilterChips .sc-platform-chip[data-filter="all"]');
      if (allChip) {
        allChip.textContent = 'All Articles (' + articles.length + ')';
      }

      // Auto-populate per-category counts if data-show-count is present
      filterChips.forEach(function (chip) {
        var filterVal = chip.getAttribute('data-filter');
        if (filterVal && filterVal !== 'all') {
          var count = articles.filter(function (art) {
            var cats = (art.getAttribute('data-category') || '').split(/\s+/);
            return cats.indexOf(filterVal) !== -1;
          }).length;
          var baseLabel = chip.getAttribute('data-label') || chip.textContent.replace(/\s*\(\d+\)$/, '');
          chip.setAttribute('data-label', baseLabel);
          chip.textContent = baseLabel + ' (' + count + ')';
        }
      });

      var applyFilters = function () {
        var query = (searchInput ? searchInput.value : '').toLowerCase().trim();
        var visibleCount = 0;

        articles.forEach(function (art) {
          var title = (art.querySelector('.sc-blog-title') ? art.querySelector('.sc-blog-title').textContent : '').toLowerCase();
          var excerpt = (art.querySelector('.sc-blog-excerpt') ? art.querySelector('.sc-blog-excerpt').textContent : '').toLowerCase();
          var catAttr = (art.getAttribute('data-category') || '').toLowerCase();
          var cats = catAttr.split(/\s+/);
          var keywords = (art.getAttribute('data-keywords') || '').toLowerCase();

          var matchesQuery = !query || title.indexOf(query) !== -1 || excerpt.indexOf(query) !== -1 || keywords.indexOf(query) !== -1;
          var matchesCategory = activeFilter === 'all' || cats.indexOf(activeFilter) !== -1;

          if (matchesQuery && matchesCategory) {
            art.style.display = 'flex';
            visibleCount++;
          } else {
            art.style.display = 'none';
          }
        });

        if (countLabel) {
          countLabel.textContent = 'Showing ' + visibleCount + ' of ' + articles.length + ' guides';
        }
        if (emptyState) {
          emptyState.style.display = visibleCount === 0 ? 'block' : 'none';
        }
      };

      if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
      }

      filterChips.forEach(function (chip) {
        chip.addEventListener('click', function () {
          filterChips.forEach(function (c) { c.classList.remove('active'); });
          this.classList.add('active');
          activeFilter = this.getAttribute('data-filter') || 'all';
          applyFilters();
        });
      });

      applyFilters();
    }
  });
})();
