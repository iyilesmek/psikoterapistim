/* ==========================================================================
   Marife Kütüphanesi — ana sayfa
   Kitaplık, kitaplar arası arama, kitap filtresi ve rastgele madde.
   ========================================================================== */
(function () {
  'use strict';
  const M = window.Marife;
  const ICONS = M.ICONS;
  const BASE = document.body.dataset.base || '';
  const PAGE_SIZE = 60;
  const FALLBACK_BOOKS = [
    { id: 'arapca', title: 'Arapça Sözlük', short: 'Arapça', subtitle: 'Arapça – Türkçe' },
    { id: 'osmanlica', title: 'Osmanlıca Risale-i Nur Sözlüğü', short: 'Osmanlıca', subtitle: 'Osmanlıca – Türkçe' }
  ];

  const state = {
    manifest: null,
    manifestPromise: null,
    mode: 'home',
    query: '',
    scope: 'all',
    allHits: [],
    hitsByBook: { arapca: 0, osmanlica: 0 },
    visible: PAGE_SIZE,
    indexesStarted: false,
    indexesReady: false,
    indexPromise: null,
    indexesData: {},
    progress: { arapca: 0, osmanlica: 0 },
    progressState: { arapca: 'loading', osmanlica: 'loading' },
    errors: { arapca: null, osmanlica: null },
    fatalError: null,
    onIndexesReady: null,
    scanned: 0,
    searchMs: 0
  };

  const els = {
    body: document.body,
    form: document.getElementById('globalSearch'),
    input: document.getElementById('globalQuery'),
    clear: document.getElementById('clearSearch'),
    help: document.getElementById('searchHelp'),
    panel: document.getElementById('searchPanel'),
    random: document.getElementById('randomBtnHome')
  };
  const DEFAULT_PLACEHOLDER = els.input ? els.input.placeholder : '';
  const DEFAULT_HELP = els.help ? els.help.innerHTML : '';

  function init() {
    if (!els.form || !els.input || !els.panel) return;
    bindEvents();

    /* Küçük manifest isteğini hemen başlat; böylece ilk aramada hazır olur. */
    ensureManifest().then(function () {
      applyScopeHint();
      if (state.mode === 'search' && !state.indexesReady) renderSearchPanel();
    }).catch(function () { /* arama sırasında ele alınır */ });

    const params = new URLSearchParams(location.search);
    const q = (params.get('q') || '').trim();
    const kitap = params.get('kitap');
    if (kitap === 'arapca' || kitap === 'osmanlica') state.scope = kitap;

    if (q) {
      els.input.value = q;
      toggleClear();
      startSearch(q, { updateUrl: false, fromInit: true });
    } else {
      exitSearchMode({ updateUrl: false });
    }

    window.addEventListener('popstate', onPopState);
  }

  /* ---------- Manifest ve dizinler ---------- */
  function ensureManifest() {
    if (state.manifest) return Promise.resolve(state.manifest);
    if (!state.manifestPromise) {
      state.manifestPromise = M.loadManifest(BASE).then(function (manifest) {
        state.manifest = manifest;
        return manifest;
      }).catch(function (err) {
        state.manifestPromise = null;
        throw err;
      });
    }
    return state.manifestPromise;
  }

  function booksForDisplay() {
    return state.manifest && state.manifest.books ? state.manifest.books : FALLBACK_BOOKS;
  }

  /* ---------- Yardımcılar ---------- */
  function queryTooShort(raw) {
    const norm = M.normText(raw);
    return norm.length < 2;
  }

  function bookMeta(id) {
    const list = booksForDisplay();
    return list.find(function (b) { return b.id === id; }) ||
      FALLBACK_BOOKS.find(function (b) { return b.id === id; }) || { id: id, title: id };
  }

  function ensureIndexes() {
    if (state.indexPromise) return state.indexPromise;
    state.indexesStarted = true;
    const p = ensureManifest().then(function (manifest) {
      const jobs = manifest.books.map(function (book) {
        const id = book.id;
        state.errors[id] = null;
        state.progressState[id] = 'loading';
        return M.loadSearchIndex(book, BASE, function (ratio) {
          state.progress[id] = ratio;
          updateLoaderProgress(id, ratio, 'loading');
        }).then(function (index) {
          state.indexesData[id] = index;
          state.progress[id] = 1;
          state.progressState[id] = 'done';
          updateLoaderProgress(id, 1, 'done');
        }).catch(function (err) {
          state.errors[id] = (err && err.message) || 'Dizin yüklenemedi.';
          state.progressState[id] = 'error';
          updateLoaderProgress(id, 1, 'error');
        });
      });
      return Promise.all(jobs);
    }).then(function () {
      state.indexesReady = true;
      if (state.mode === 'search' && typeof state.onIndexesReady === 'function') {
        const callback = state.onIndexesReady;
        state.onIndexesReady = null;
        callback();
      }
    }).catch(function (err) {
      state.indexPromise = null;
      state.indexesStarted = false;
      throw err;
    });
    p.catch(function () { /* çağıran taraf yakalar */ });
    state.indexPromise = p;
    return p;
  }

  function handleFatal(err) {
    state.fatalError = (err && err.message) || 'Kütüphane verileri yüklenemedi.';
    state.onIndexesReady = null;
    if (state.mode === 'search') renderSearchPanel();
  }

  /* ---------- URL ---------- */
  function writeUrl(params) {
    const url = new URL(location.href);
    if (params.q) url.searchParams.set('q', params.q); else url.searchParams.delete('q');
    if (params.kitap) url.searchParams.set('kitap', params.kitap); else url.searchParams.delete('kitap');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }

  function onPopState() {
    const params = new URLSearchParams(location.search);
    const q = (params.get('q') || '').trim();
    const kitap = params.get('kitap');
    state.scope = (kitap === 'arapca' || kitap === 'osmanlica') ? kitap : 'all';
    els.input.value = q;
    toggleClear();
    if (q) startSearch(q, { updateUrl: false });
    else exitSearchMode({ updateUrl: false });
  }

  /* ---------- Arama akışı ---------- */
  function startSearch(raw, options) {
    const opts = options || {};
    const q = String(raw == null ? '' : raw).trim();
    state.query = q;
    toggleClear();

    if (!q) {
      exitSearchMode({ updateUrl: opts.updateUrl !== false });
      return;
    }

    state.mode = 'search';
    state.visible = PAGE_SIZE;
    state.fatalError = null;
    state.allHits = [];
    state.hitsByBook = { arapca: 0, osmanlica: 0 };

    if (els.body.classList.contains('is-searching') === false) {
      els.body.classList.add('is-searching');
    }
    els.panel.hidden = false;

    if (opts.updateUrl !== false) {
      writeUrl({ q: q, kitap: state.scope !== 'all' ? state.scope : null });
    }

    if (queryTooShort(q)) {
      state.onIndexesReady = null;
      renderSearchPanel();
      scrollToPanel(opts.scroll);
      return;
    }

    if (state.indexesReady) {
      if (state.manifest) {
        performSearch();
      } else {
        ensureManifest().then(function () {
          if (state.mode === 'search' && state.query === q) performSearch();
        }).catch(handleFatal);
      }
      scrollToPanel(opts.scroll);
      return;
    }

    state.onIndexesReady = function () {
      if (state.mode === 'search' && state.query === q) performSearch();
    };
    renderSearchPanel();

    ensureManifest().then(function () {
      if (state.mode !== 'search' || state.query !== q) return;
      ensureIndexes().catch(function (err) {
        if (state.query === q) handleFatal(err);
      });
    }).catch(function (err) {
      if (state.query === q) handleFatal(err);
    });

    scrollToPanel(opts.scroll);
  }

  function performSearch() {
    if (!state.manifest || !state.indexesReady) return;
    const raw = state.query;
    if (queryTooShort(raw)) {
      renderSearchPanel();
      return;
    }
    const started = performance.now();
    const combined = [];
    let scanned = 0;
    state.manifest.books.forEach(function (book) {
      const index = state.indexesData[book.id];
      if (!index || !Array.isArray(index.rows)) return;
      scanned += index.rows.length;
      const hits = M.searchRows(index.rows, raw, book.id);
      for (let i = 0; i < hits.length; i++) combined.push(hits[i]);
    });
    combined.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.book !== b.book) return a.book === 'arapca' ? -1 : 1;
      return a.row[0] - b.row[0];
    });
    const counts = { arapca: 0, osmanlica: 0 };
    for (let i = 0; i < combined.length; i++) counts[combined[i].book] = (counts[combined[i].book] || 0) + 1;

    state.allHits = combined;
    state.hitsByBook = counts;
    state.scanned = scanned;
    state.searchMs = performance.now() - started;
    state.visible = PAGE_SIZE;
    state.fatalError = null;
    renderSearchPanel();
  }

  function exitSearchMode(options) {
    const opts = options || {};
    state.mode = 'home';
    state.query = '';
    state.scope = 'all';
    state.allHits = [];
    state.hitsByBook = { arapca: 0, osmanlica: 0 };
    state.fatalError = null;
    state.onIndexesReady = null;
    state.visible = PAGE_SIZE;
    els.body.classList.remove('is-searching');
    els.panel.hidden = true;
    els.panel.innerHTML = '';
    els.input.placeholder = DEFAULT_PLACEHOLDER;
    if (els.help) els.help.innerHTML = DEFAULT_HELP;
    toggleClear();
    if (opts.updateUrl !== false) writeUrl({});
  }

  function scrollToPanel(shouldScroll) {
    if (!shouldScroll) return;
    const panel = els.panel;
    if (!panel || panel.hidden) return;
    requestAnimationFrame(function () {
      const top = panel.getBoundingClientRect().top + window.scrollY - 86;
      window.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }

  /* ---------- Kapsam (kitap filtresi) ---------- */
  function applyScopeHint() {
    if (!els.input) return;
    if (state.mode === 'search') {
      els.input.placeholder = DEFAULT_PLACEHOLDER;
      return;
    }
    if (state.scope === 'all') {
      els.input.placeholder = DEFAULT_PLACEHOLDER;
      if (els.help) els.help.innerHTML = DEFAULT_HELP;
      return;
    }
    const book = bookMeta(state.scope);
    els.input.placeholder = book.title + ' içinde ara…';
    if (els.help) {
      els.help.innerHTML = 'Yalnızca <b>' + M.escapeHtml(book.title) + '</b> içinde aranıyor · ' +
        '<button type="button" class="link-btn" data-scope-reset>Tüm kütüphanede ara</button>';
    }
  }

  function filteredHits() {
    if (state.scope === 'all') return state.allHits;
    return state.allHits.filter(function (h) { return h.book === state.scope; });
  }

  function toggleClear() {
    if (els.clear) els.clear.hidden = !(els.input && els.input.value.length);
  }

  /* ---------- Görünüm: başlık ---------- */
  function scopeChip(scope, label, count) {
    const on = state.scope === scope;
    return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-scope="' + scope +
      '" aria-pressed="' + (on ? 'true' : 'false') + '">' + label +
      '<span class="n">' + M.formatNumber(count) + '</span></button>';
  }

  function resultsSubHtml() {
    if (state.fatalError) return 'Kütüphane dizini yüklenemedi.';
    if (queryTooShort(state.query)) return 'Aramak için en az iki harf yazın.';
    if (!state.indexesReady) return 'Dizin indiriliyor ve açılıyor; sonuçlar birazdan listelenecek.';
    const active = filteredHits().length;
    const scopeLabel = state.scope === 'arapca' ? 'Arapça Sözlük içinde ' :
      state.scope === 'osmanlica' ? 'Osmanlıca Sözlüğü içinde ' : '';
    return scopeLabel + '<b>' + M.formatNumber(state.scanned) + '</b> maddenin <b>' + M.formatNumber(active) +
      '</b> tanesi eşleşti · <b>' + formatDuration(state.searchMs) + '</b>';
  }

  function formatDuration(ms) {
    if (ms < 1) return '<1 ms';
    if (ms < 100) return Math.round(ms) + ' ms';
    return (ms / 1000).toFixed(2).replace('.', ',') + ' sn';
  }

  function renderSearchPanel() {
    if (state.mode !== 'search') { els.panel.hidden = true; return; }
    els.panel.hidden = false;
    const q = M.escapeHtml(state.query);
    const tokens = M.queryTokens(state.query);
    let scopes = '';
    if (!state.fatalError && state.indexesReady && !queryTooShort(state.query)) {
      const c = state.hitsByBook;
      scopes = '<div class="scope-row" role="group" aria-label="Kitap filtresi">' +
        scopeChip('all', 'Tümü', state.allHits.length) +
        scopeChip('arapca', 'Arapça', c.arapca || 0) +
        scopeChip('osmanlica', 'Osmanlıca', c.osmanlica || 0) + '</div>';
    }
    els.panel.innerHTML =
      '<div class="results-head">' +
        '<div><h2 class="results-title">“<em>' + q + '</em>” için sonuçlar</h2>' +
        '<p class="results-sub" id="resultsSub">' + resultsSubHtml() + '</p></div>' +
        scopes +
      '</div>' +
      '<div id="resultsBody"></div>';
    renderResultsBody();
  }

  function emptyStateHtml(icon, title, text, extra) {
    return '<div class="empty-state">' +
      '<div class="empty-ic">' + icon + '</div>' +
      '<h3>' + title + '</h3><p>' + text + '</p>' + (extra || '') + '</div>';
  }

  function errorRetryHtml(message) {
    return '<div class="empty-state"><div class="empty-ic">' + ICONS.info + '</div>' +
      '<h3>Dizin yüklenemedi</h3><p>' + M.escapeHtml(message) +
      ' İnternet bağlantınızı kontrol edip yeniden deneyin.</p>' +
      '<div class="quick-row"><button type="button" class="btn btn-primary" id="retryIndexes" data-retry-indexes>Yeniden dene</button></div></div>';
  }

  function loaderHtml() {
    const books = booksForDisplay();
    const cards = books.map(function (book) {
      const ratio = state.progress[book.id] || 0;
      const status = state.progressState[book.id] || 'loading';
      const pctText = status === 'error' ? 'Yüklenemedi' : status === 'done' ? 'Hazır' : ratio >= 0.995 ? 'Açılıyor…' : '%' + Math.round(ratio * 100);
      const width = status === 'done' || status === 'error' ? 100 : Math.round(ratio * 100);
      return '<div class="loader-book" data-loader-book="' + book.id + '" data-book="' + book.id + '">' +
        '<div class="loader-book-top"><span class="loader-book-name"><i class="loader-dot"></i>' + M.escapeHtml(book.title) + '</span>' +
        '<span class="pct">' + pctText + '</span></div>' +
        '<div class="progress" role="progressbar" aria-label="' + M.escapeHtml(book.title) + ' arama dizini" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + width + '">' +
        '<i style="width:' + width + '%"></i></div></div>';
    }).join('');
    return '<div class="index-loader" id="indexLoader">' +
      '<div class="loader-head"><span class="loader-spinner"></span><b>Dizin hazırlanıyor</b>' +
      '<span class="loader-hint">Arama dizini ilk açılışta bir kez indirilir.</span></div>' +
      '<div class="loader-books">' + cards + '</div>' +
      '<p class="loader-note">273.497 maddenin tamamı, anlamlar ve örnek cümleler dahil tarayıcınızda aranır. Hiçbir sorgu sunucuya gönderilmez.</p>' +
      '</div>';
  }

  function updateLoaderProgress(bookId, ratio, kind) {
    const root = els.panel ? els.panel.querySelector('[data-loader-book="' + bookId + '"]') : null;
    if (!root) return;
    const pct = root.querySelector('.pct');
    const bar = root.querySelector('.progress > i');
    const track = root.querySelector('.progress');
    const width = kind === 'done' || kind === 'error' ? 100 : Math.round(ratio * 100);
    let text;
    if (kind === 'error') text = 'Yüklenemedi';
    else if (kind === 'done') text = 'Hazır';
    else if (ratio >= 0.995) text = 'Açılıyor…';
    else text = '%' + Math.round(ratio * 100);
    if (pct) pct.textContent = text;
    if (bar) bar.style.width = width + '%';
    if (track) track.setAttribute('aria-valuenow', String(width));
  }

  function moreButtonHtml(total) {
    if (total > state.visible) {
      return '<button type="button" class="btn btn-primary" id="moreResults">Daha fazla göster (' +
        M.formatNumber(state.visible) + ' / ' + M.formatNumber(total) + ')</button>';
    }
    if (total > PAGE_SIZE) {
      return '<span class="results-end">Tüm sonuçlar gösterildi · ' + M.formatNumber(total) + ' madde</span>';
    }
    return '';
  }

  function resultHref(hit) {
    return hit.book + '/index.html?q=' + encodeURIComponent(state.query) +
      '&harf=' + encodeURIComponent(hit.row[1]) + '&id=' + hit.row[0];
  }

  function renderResultsBody() {
    const body = document.getElementById('resultsBody');
    if (!body) return;

    if (state.fatalError) {
      body.innerHTML = errorRetryHtml(state.fatalError);
      return;
    }
    if (queryTooShort(state.query)) {
      body.innerHTML = emptyStateHtml(ICONS.searchEmpty, 'Aramak için biraz daha yazın',
        'En az iki harf girdiğinizde 273.497 maddenin tamamı taranır. Arapça harekeler ve Türkçe aksanlar otomatik olarak sadeleştirilir.');
      return;
    }
    if (!state.indexesReady) {
      body.innerHTML = loaderHtml();
      return;
    }

    const list = filteredHits();
    if (!list.length) {
      const errors = Object.keys(state.errors).filter(function (k) { return state.errors[k]; });
      let extra = '<div class="quick-row"><span class="quick-label">Deneyin</span>' +
        '<button type="button" class="quick-chip" data-q="yüz">yüz</button>' +
        '<button type="button" class="quick-chip" data-q="kalp">kalp</button>' +
        '<button type="button" class="quick-chip ar" data-q="نور">نور</button>' +
        '<button type="button" class="quick-chip" data-q="marifet">marifet</button></div>';
      let note = errors.length ? '<p class="inline-error">Bazı dizinler yüklenemedi (' + M.escapeHtml(errors.join('; ')) + ').</p>' : '';
      body.innerHTML = note + emptyStateHtml(ICONS.searchEmpty, 'Eşleşme bulunamadı',
        '“' + M.escapeHtml(state.query) + '” için bu kapsamda bir sonuç yok. Yazımı sadeleştirmeyi ya da farklı bir kelime denemeyi deneyin.', extra);
      return;
    }

    const errors = Object.keys(state.errors).filter(function (k) { return state.errors[k]; });
    let notice = '';
    if (errors.length) {
      notice = '<p class="inline-error">Bazı dizinler yüklenemedi (' + M.escapeHtml(errors.join('; ')) +
        '). Sonuçlar yüklenebilen kitaplardan gösteriliyor.</p>';
    }
    const shown = list.slice(0, state.visible).map(function (hit) {
      return M.buildResultCard(bookMeta(hit.book), hit.row, state.query, resultHref(hit));
    }).join('');
    body.innerHTML = notice +
      '<div class="results-list" id="resultsList">' + shown + '</div>' +
      '<div class="results-more" id="resultsMore">' + moreButtonHtml(list.length) + '</div>';
  }

  function showMore() {
    const list = filteredHits();
    state.visible = Math.min(state.visible + PAGE_SIZE, list.length);
    const listEl = document.getElementById('resultsList');
    if (listEl) {
      listEl.innerHTML = list.slice(0, state.visible).map(function (hit) {
        return M.buildResultCard(bookMeta(hit.book), hit.row, state.query, resultHref(hit));
      }).join('');
    }
    const moreEl = document.getElementById('resultsMore');
    if (moreEl) moreEl.innerHTML = moreButtonHtml(list.length);
    const subEl = document.getElementById('resultsSub');
    if (subEl) subEl.innerHTML = resultsSubHtml();
    const btn = document.getElementById('moreResults');
    if (btn) btn.focus({ preventScroll: true });
  }

  /* ---------- Rastgele madde ---------- */
  async function openRandomEntry() {
    if (!els.random || els.random.disabled) return;
    els.random.disabled = true;
    M.showToast('Rastgele madde seçiliyor…', 1400);
    try {
      const manifest = await ensureManifest();
      const books = manifest.books;
      const total = books.reduce(function (sum, b) { return sum + (b.entries || 0); }, 0);
      let ticket = Math.random() * total;
      let book = books[0];
      for (let i = 0; i < books.length; i++) {
        ticket -= books[i].entries || 0;
        if (ticket <= 0) { book = books[i]; break; }
      }
      const letterCounts = book.letters.map(function (l) { return l.count || 0; });
      const letterTotal = letterCounts.reduce(function (a, b) { return a + b; }, 0);
      let lt = Math.random() * letterTotal;
      let letter = book.letters[0];
      for (let i = 0; i < book.letters.length; i++) {
        lt -= letterCounts[i];
        if (lt <= 0) { letter = book.letters[i]; break; }
      }
      const data = await M.loadLetter(book, letter, BASE);
      const entries = data.entries || [];
      if (!entries.length) throw new Error('Bu başlıkta madde bulunamadı.');
      const entry = entries[Math.floor(Math.random() * entries.length)];
      location.href = book.id + '/index.html?harf=' + encodeURIComponent(letter.key) + '&id=' + entry[0];
    } catch (err) {
      M.showToast('Rastgele madde açılamadı. Lütfen tekrar deneyin.');
      els.random.disabled = false;
    }
  }

  /* ---------- Olaylar ---------- */
  function bindEvents() {
    const debouncedInput = M.debounce(function () {
      const value = els.input.value;
      if (!value.trim()) {
        if (state.mode === 'search') startSearch('', { scroll: false });
        return;
      }
      startSearch(value, { scroll: false });
    }, 220);

    els.form.addEventListener('submit', function (e) {
      e.preventDefault();
      startSearch(els.input.value, { scroll: true });
      els.input.focus({ preventScroll: true });
    });

    els.input.addEventListener('input', function () {
      toggleClear();
      if (!els.input.value.trim()) {
        if (state.mode === 'search') startSearch('', { scroll: false });
        return;
      }
      debouncedInput();
    });

    els.input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.input.value) {
        els.input.value = '';
        toggleClear();
        startSearch('', { scroll: false });
      }
    });

    if (els.clear) {
      els.clear.addEventListener('click', function () {
        els.input.value = '';
        toggleClear();
        startSearch('', { scroll: false });
        els.input.focus();
      });
    }

    /* Öneri çipleri: [data-q] */
    document.addEventListener('click', function (e) {
      const qBtn = e.target.closest('[data-q]');
      if (qBtn) {
        e.preventDefault();
        const q = qBtn.getAttribute('data-q') || '';
        state.scope = 'all';
        els.input.value = q;
        toggleClear();
        startSearch(q, { scroll: true });
        return;
      }

      const scopeBookBtn = e.target.closest('[data-search-book]');
      if (scopeBookBtn) {
        e.preventDefault();
        const id = scopeBookBtn.getAttribute('data-search-book');
        if (id === 'arapca' || id === 'osmanlica') {
          state.scope = id;
          applyScopeHint();
          window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          setTimeout(function () { els.input.focus({ preventScroll: true }); }, 80);
        }
        return;
      }

      if (e.target.closest('[data-scope-reset]')) {
        e.preventDefault();
        state.scope = 'all';
        applyScopeHint();
        els.input.focus({ preventScroll: true });
        return;
      }

      const chip = e.target.closest('[data-scope]');
      if (chip && els.panel.contains(chip)) {
        const scope = chip.getAttribute('data-scope');
        if (scope === 'all' || scope === 'arapca' || scope === 'osmanlica') {
          state.scope = scope;
          state.visible = PAGE_SIZE;
          if (state.mode === 'search' && state.query) writeUrl({ q: state.query, kitap: scope !== 'all' ? scope : null });
          renderSearchPanel();
        }
        return;
      }

      if (e.target.closest('#moreResults')) {
        showMore();
        return;
      }

      if (e.target.closest('[data-retry-indexes]')) {
        state.fatalError = null;
        state.indexesReady = false;
        state.indexPromise = null;
        state.indexesStarted = false;
        startSearch(state.query, { scroll: false });
      }
    });

    if (els.random) els.random.addEventListener('click', openRandomEntry);

    /* Ctrl/Cmd + K: arama kutusuna odaklan */
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        els.input.focus();
        els.input.select();
      }
    });
  }

  init();
})();
