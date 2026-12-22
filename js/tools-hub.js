/**
 * PostNexa Tools — Master Hub Directory Controller
 * Real-Time Instant Search, Full-Page Category Filtering, Dynamic Counts, and Load More Pagination
 */
(function () {
  'use strict';

  function initToolsHub() {
    var searchInput = document.getElementById('thHubSearch');
    var tabButtons = document.querySelectorAll('.th-tab-btn');
    var highlightsSection = document.getElementById('thHighlightsSection');
    var directoryTitle = document.getElementById('thDirectoryTitle');
    var mainGrid = document.getElementById('thAllToolsGrid');
    var toolCards = mainGrid ? Array.prototype.slice.call(mainGrid.querySelectorAll('.th-card')) : [];
    var noResultsEl = document.getElementById('thNoResults');
    var resetBtn = document.getElementById('thResetFiltersBtn');
    var countLabel = document.getElementById('thResultsCount');
    var loadMoreWrap = document.getElementById('thLoadMoreWrap');
    var loadMoreBtn = document.getElementById('thLoadMoreBtn');
    var loadMoreHint = document.getElementById('thLoadMoreHint');

    if (!mainGrid || (!searchInput && tabButtons.length === 0)) return;

    var INITIAL_LIMIT = 15;
    var LOAD_STEP = 6;
    var activeCategory = 'all';
    var activeLabel = 'All 35 Free Tools Directory';
    var visibleLimit = INITIAL_LIMIT;

    // Synchronize tab count badges dynamically from actual cards in #thAllToolsGrid
    tabButtons.forEach(function (btn) {
      var cat = btn.getAttribute('data-category');
      var countEl = btn.querySelector('.th-tab-count');
      if (countEl) {
        if (cat === 'all') {
          countEl.textContent = toolCards.length;
        } else {
          var matchCount = toolCards.filter(function (c) {
            return (c.getAttribute('data-category') || '').split(/\s+/).indexOf(cat) !== -1;
          }).length;
          countEl.textContent = matchCount;
        }
      }
    });

    function filterTools() {
      var query = (searchInput ? searchInput.value : '').toLowerCase().trim();
      var isFiltered = activeCategory !== 'all' || query.length > 0;

      // Hide Featured, Trending & Recently Added sections whenever a category or search filter is active
      if (highlightsSection) {
        highlightsSection.style.display = isFiltered ? 'none' : 'block';
      }

      if (directoryTitle) {
        if (query && activeCategory === 'all') {
          directoryTitle.textContent = 'Search Results';
        } else if (activeCategory !== 'all') {
          directoryTitle.textContent = activeLabel + (query ? ' — Search Results' : '');
        } else {
          directoryTitle.textContent = 'All ' + toolCards.length + ' Free Tools Directory';
        }
      }

      var matched = [];

      toolCards.forEach(function (card) {
        var cat = card.getAttribute('data-category') || '';
        var title = (card.querySelector('.th-card-title') ? card.querySelector('.th-card-title').textContent : '').toLowerCase();
        var desc = (card.querySelector('.th-card-desc') ? card.querySelector('.th-card-desc').textContent : '').toLowerCase();
        var keywords = (card.getAttribute('data-keywords') || '').toLowerCase();

        var matchesCat = activeCategory === 'all' || cat.split(/\s+/).indexOf(activeCategory) !== -1;
        var matchesQuery = !query || title.indexOf(query) !== -1 || desc.indexOf(query) !== -1 || keywords.indexOf(query) !== -1;

        if (matchesCat && matchesQuery) {
          matched.push(card);
        } else {
          card.style.display = 'none';
          card.setAttribute('aria-hidden', 'true');
        }
      });

      var shown = Math.min(visibleLimit, matched.length);
      matched.forEach(function (card, idx) {
        if (idx < visibleLimit) {
          card.style.display = 'flex';
          card.removeAttribute('aria-hidden');
        } else {
          card.style.display = 'none';
          card.setAttribute('aria-hidden', 'true');
        }
      });

      if (countLabel) {
        countLabel.textContent = 'Showing ' + shown + ' of ' + matched.length + ' tools';
      }

      if (noResultsEl) {
        noResultsEl.style.display = matched.length === 0 ? 'block' : 'none';
      }

      if (loadMoreWrap && loadMoreBtn) {
        if (shown < matched.length) {
          loadMoreWrap.style.display = 'flex';
          if (loadMoreHint) {
            loadMoreHint.textContent = 'Showing ' + shown + ' of ' + matched.length + ' tools';
          }
        } else {
          loadMoreWrap.style.display = 'none';
        }
      }
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        visibleLimit = INITIAL_LIMIT;
        filterTools();
      });
    }

    tabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        tabButtons.forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        activeCategory = btn.getAttribute('data-category') || 'all';
        var labelSpan = btn.querySelector('span:first-child');
        activeLabel = labelSpan ? labelSpan.textContent.trim() : 'Filtered Tools';
        visibleLimit = INITIAL_LIMIT;
        filterTools();
      });
    });

    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', function () {
        visibleLimit += LOAD_STEP;
        filterTools();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (searchInput) searchInput.value = '';
        var allBtn = document.querySelector('.th-tab-btn[data-category="all"]');
        if (allBtn) {
          allBtn.click();
        } else {
          activeCategory = 'all';
          visibleLimit = INITIAL_LIMIT;
          filterTools();
        }
      });
    }

    filterTools();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initToolsHub);
  } else {
    initToolsHub();
  }
})();
