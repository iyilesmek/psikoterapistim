/* ==========================================================================
   Marife Kütüphanesi — kitap sayfası
   Alfabe paneli, harf listeleri, kitap içi arama, madde okuyucu (modal),
   URL yönlendirmesi (harf / q / id) ve klavye erişilebilirliği.
   ========================================================================== */
(function () {
  'use strict';

  const M = window.Marife;
  const ICONS = M.ICONS;
  const esc = M.escapeHtml;
  const BASE = document.body.dataset.base || '';
  const BOOK_ID = document.body.dataset.book || 'arapca';
  const PAGE_SIZE = 30;
  const REDUCE_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const els = {
    grid: document.getElementById('alphabetGrid'),
    viewHead: document.getElementById('viewHead'),
    entriesList: document.getElementById('entriesList'),
    loadMore: document.getElementById('loadMoreRow'),
    panel: document.getElementById('readerPanel'),
    form: document.getElementById('bookSearch'),
    input: document.getElementById('bookQuery'),
    random: document.getElementById('randomBtn'),
    modal: document.getElementById('readerModal'),
    readerScroll: document.getElementById('readerScroll'),
    readerKicker: document.getElementById('readerKicker'),
    readerHead: document.getElementById('readerHead'),
    readerBody: document.getElementById('readerBody'),
    readerFoot: document.getElementById('readerFoot'),
    readerPos: document.getElementById('readerPos'),
    readerPrev: document.getElementById('readerPrev'),
    readerNext: document.getElementById('readerNext'),
    readerCopy: document.getElementById('readerCopy'),
    readerClose: document.getElementById('readerClose')
  };

  const state = {
    manifest: null,
    book: null,
    lettersByKey: {},
    view: 'letter',            // 'letter' | 'search'
    viewToken: 0,
    letterKey: null,
    letterStatus: 'idle',      // 'loading' | 'done' | 'error'
    letterError: null,
    entries: [],
    visible: PAGE_SIZE,
    search: {
      query: '', status: 'idle', loaded: false, loading: null,
      hits: [], error: null, scanned: 0, ms: 0, progress: 0
    },
    indexRows: [],
    modal: {
      open: false, id: null, letterKey: null, entry: null,
      loading: false, error: null, token: 0, returnFocus: null
    },
    modalPushed: false
  };

  const fullLetters = new Map();

  /* ---------- Küçük yardımcılar ---------- */
  function firstLetterKey() {
    return (state.book && (state.book.firstLetter || (state.book.letters[0] && state.book.letters[0].key))) || '';
  }

  function letterByKey(key) {
    return state.lettersByKey[key] || null;
  }

  function letterKeyFor(raw) {
    return raw && state.lettersByKey[raw] ? raw : null;
  }

  function letterTitle(letter) {
    if (!letter) return '';
    if (letter.key === 'diger') return 'Diğer maddeler';
    if (BOOK_ID === 'arapca') return letter.name + ' harfi';
    return letter.label + ' harfi';
  }

  function countWeak(blocks) {
    let n = 0;
    const list = blocks || [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b) continue;
      if (b.t === 'sub') n += (b.items ? b.items.length : 0);
      else n += 1;
    }
    return n;
  }

  function htmlToPlain(html) {
    return String(html == null ? '' : html)
      .replace(/<\/?strong>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }

  function firstWeakPlain(blocks) {
    const list = blocks || [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b) continue;
      if (b.t === 'sub') {
        if (b.items && b.items.length) {
          const t = htmlToPlain(b.items[0]).trim();
          if (t) return t;
        }
      } else {
        const t = htmlToPlain(b.h).trim();
        if (t) return t;
      }
    }
    return '';
  }

  /* Blok içindeki Arapça kelime/cümleleri yazı tipiyle sarar (girdi güvenli HTML'dir). */
  const RE_AR_RUN = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF](?:[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]|[ \u00A0](?=[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]))*/g;
  function enhanceArabic(html) {
    return String(html == null ? '' : html).replace(RE_AR_RUN, '<span class="ar-inline" lang="ar" dir="rtl">$&</span>');
  }

  function setDocTitle(text) {
    document.title = text + ' — Marife Kütüphanesi';
  }

  function buildHref(params) {
    const sp = new URLSearchParams();
    if (params && params.q) sp.set('q', params.q);
    if (params && params.harf) sp.set('harf', params.harf);
    if (params && params.id != null) sp.set('id', String(params.id));
    const qs = sp.toString();
    return location.pathname + (qs ? '?' + qs : '');
  }

  function currentViewParams() {
    if (state.view === 'search') return { q: state.search.query };
    return { harf: state.letterKey || firstLetterKey() };
  }

  function modalUrlParams(letterKey, id) {
    const p = currentViewParams();
    p.harf = letterKey || firstLetterKey();
    p.id = id;
    return p;
  }

  function writeUrl(params, mode) {
    try {
      history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', buildHref(params));
    } catch (e) { /* dosya:// bağlamında geçmiş güncellenemeyebilir */ }
  }

  function scrollToPanelTop() {
    if (!els.panel) return;
    const top = els.panel.getBoundingClientRect().top + window.scrollY - 86;
    window.scrollTo({ top: Math.max(0, top), behavior: REDUCE_MOTION ? 'auto' : 'smooth' });
  }

  function emptyStateHtml(icon, title, text, extra) {
    return '<div class="empty-state">' +
      '<div class="empty-ic">' + icon + '</div>' +
      '<h3>' + title + '</h3><p>' + text + '</p>' + (extra || '') + '</div>';
  }

  function skeletonHtml(count) {
    let out = '';
    for (let i = 0; i < count; i++) out += '<div class="entry-skeleton" aria-hidden="true"></div>';
    return out;
  }

  /* ---------- Veri ---------- */
  function getLetter(key) {
    if (fullLetters.has(key)) return Promise.resolve(fullLetters.get(key));
    const letter = letterByKey(key);
    if (!letter) return Promise.reject(new Error('Harf başlığı bulunamadı.'));
    return M.loadLetter(state.book, letter, BASE).then(function (data) {
      fullLetters.set(key, data);
      return data;
    });
  }

  function ensureSearchIndex() {
    if (state.search.loaded) return Promise.resolve();
    if (!state.search.loading) {
      state.search.loading = M.loadSearchIndex(state.book, BASE, function (ratio) {
        state.search.progress = ratio;
        if (state.view === 'search' && state.search.status === 'loading') updateSearchProgress(ratio);
      }).then(function (index) {
        state.indexRows = (index && index.rows) || [];
        state.search.loaded = true;
        state.search.loading = null;
      }).catch(function (err) {
        state.search.loading = null;
        throw err;
      });
    }
    return state.search.loading;
  }

  /* ==========================================================================
     Alfabe paneli
     ========================================================================== */
  function renderAlphabet() {
    if (!els.grid) return;
    const lat = BOOK_ID === 'osmanlica';
    els.grid.innerHTML = state.book.letters.map(function (l) {
      const isLat = lat && l.key !== 'diger';
      const name = l.key === 'diger' ? 'Diğer maddeler' : l.name + ' harfi';
      return '<button type="button" class="alpha-btn" data-letter="' + esc(l.key) + '" ' +
        'title="' + esc(name + ' · ' + M.formatNumber(l.count) + ' madde') + '" ' +
        'aria-label="' + esc(name + ', ' + M.formatNumber(l.count) + ' madde') + '" aria-pressed="false">' +
        '<span class="glyph' + (isLat ? ' lat' : '') + '" aria-hidden="true">' + esc(l.label) + '</span>' +
        '<span class="cnt">' + esc(M.formatNumber(l.count)) + '</span>' +
        '</button>';
    }).join('');
    const meta = document.getElementById('alphabetMeta');
    if (meta) meta.textContent = M.formatNumber(state.book.letters.length) + ' başlık';
    syncAlphabet();
  }

  function syncAlphabet(centerActive) {
    if (!els.grid) return;
    const activeKey = state.view === 'letter' ? state.letterKey : null;
    const buttons = els.grid.querySelectorAll('.alpha-btn');
    let activeBtn = null;
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      const on = btn.getAttribute('data-letter') === activeKey;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on) activeBtn = btn;
    }
    /* Yatay kaydırmalı dar ekranlarda etkin harfi ortala */
    if (centerActive && activeBtn && els.grid.scrollWidth > els.grid.clientWidth + 8) {
      const gr = els.grid.getBoundingClientRect();
      const br = activeBtn.getBoundingClientRect();
      const target = els.grid.scrollLeft + (br.left - gr.left) - (els.grid.clientWidth - br.width) / 2;
      els.grid.scrollTo({ left: Math.max(0, target), behavior: REDUCE_MOTION ? 'auto' : 'smooth' });
    }
  }

  /* ==========================================================================
     Harf görünümü
     ========================================================================== */
  function loadLetterView(key) {
    const letter = letterByKey(key) || letterByKey(firstLetterKey());
    if (!letter) return;
    const token = ++state.viewToken;
    state.view = 'letter';
    state.letterKey = letter.key;
    state.letterStatus = 'loading';
    state.letterError = null;
    state.entries = [];
    state.visible = PAGE_SIZE;
    els.input.value = '';
    els.panel.setAttribute('aria-busy', 'true');
    setDocTitle(letterTitle(letter) + ' · ' + state.book.title);
    syncAlphabet(true);
    renderLetterHead(letter, 'loading');
    els.entriesList.innerHTML = skeletonHtml(5);
    els.loadMore.innerHTML = '';

    getLetter(letter.key).then(function (data) {
      if (token !== state.viewToken || state.view !== 'letter') return;
      state.entries = data.entries || [];
      state.letterStatus = 'done';
      els.panel.setAttribute('aria-busy', 'false');
      renderLetterHead(letter, 'done');
      renderList();
      syncModalNav();
    }).catch(function (err) {
      if (token !== state.viewToken || state.view !== 'letter') return;
      state.letterStatus = 'error';
      state.letterError = (err && err.message) || 'Harf dosyası yüklenemedi.';
      els.panel.setAttribute('aria-busy', 'false');
      renderLetterHead(letter, 'error');
      els.entriesList.innerHTML = emptyStateHtml(ICONS.info, 'Maddeler yüklenemedi',
        esc(state.letterError) + ' Bağlantınızı kontrol edip yeniden deneyin.',
        '<div class="quick-row"><button type="button" class="btn btn-primary" data-retry-letter>Yeniden dene</button></div>');
      els.loadMore.innerHTML = '';
      syncModalNav();
    });
  }

  function renderLetterHead(letter, status) {
    const lat = BOOK_ID === 'osmanlica';
    let sub;
    if (status === 'loading') {
      sub = 'Maddeler yükleniyor…';
    } else if (status === 'error') {
      sub = 'Harf dosyası yüklenemedi.';
    } else {
      sub = '<b>' + M.formatNumber(state.entries.length) + '</b> madde · ' +
        (BOOK_ID === 'arapca' ? 'harekeli yazımıyla, özgün sırayla' : 'Latin okunuşu ve Arapça yazılışıyla, özgün sırayla');
    }
    els.viewHead.innerHTML =
      '<div class="view-title-wrap">' +
        '<span class="view-seal' + (lat ? ' lat' : '') + '" aria-hidden="true">' + esc(letter.label) + '</span>' +
        '<div><h2 class="view-title">' + esc(letterTitle(letter)) + '<small>' + esc(state.book.short) + '</small></h2>' +
        '<p class="view-sub">' + sub + '</p></div>' +
      '</div>' +
      (status === 'done' ? '<div class="view-tools"><span class="count-pill">' + ICONS.layers +
        ' ' + M.formatNumber(state.entries.length) + ' kayıt</span></div>' : '');
  }

  /* ==========================================================================
     Arama görünümü
     ========================================================================== */
  function startSearch(q) {
    const token = ++state.viewToken;
    const s = state.search;
    s.query = q;
    s.status = 'loading';
    s.error = null;
    s.hits = [];
    s.ms = 0;
    s.scanned = 0;
    s.progress = 0;
    state.view = 'search';
    state.visible = PAGE_SIZE;
    if (els.input.value !== q) els.input.value = q;
    els.panel.setAttribute('aria-busy', 'true');
    setDocTitle('“' + q + '” araması · ' + state.book.title);
    syncAlphabet(false);
    renderSearchHead();
    renderSearchLoading();

    ensureSearchIndex().then(function () {
      if (token !== state.viewToken || state.view !== 'search' || s.query !== q) return;
      runSearch(token);
    }).catch(function (err) {
      if (token !== state.viewToken || state.view !== 'search' || s.query !== q) return;
      s.status = 'error';
      s.error = (err && err.message) || 'Arama dizini yüklenemedi.';
      els.panel.setAttribute('aria-busy', 'false');
      renderSearchHead();
      els.entriesList.innerHTML = emptyStateHtml(ICONS.info, 'Arama dizini yüklenemedi',
        esc(s.error) + ' Bağlantınızı kontrol edip yeniden deneyin.',
        '<div class="quick-row"><button type="button" class="btn btn-primary" data-retry-search>Yeniden dene</button></div>');
      els.loadMore.innerHTML = '';
    });
  }

  function runSearch(token) {
    const s = state.search;
    const started = performance.now();
    const rows = state.indexRows || [];
    const hits = M.searchRows(rows, s.query, BOOK_ID);
    s.hits = hits;
    s.ms = performance.now() - started;
    s.scanned = rows.length;
    s.status = 'done';
    s.error = null;
    s.progress = 1;
    state.visible = PAGE_SIZE;
    els.panel.setAttribute('aria-busy', 'false');
    renderSearchHead();
    renderList();
    syncModalNav();
  }

  function renderSearchHead() {
    const s = state.search;
    let sub;
    if (s.status === 'loading') sub = 'Arama dizini hazırlanıyor…';
    else if (s.status === 'error') sub = 'Arama dizini yüklenemedi.';
    else sub = '<b>' + M.formatNumber(s.hits.length) + '</b> eşleşme · <b>' +
      M.formatNumber(s.scanned) + '</b> madde tarandı · <b>' + M.formatDuration(s.ms) + '</b>';
    els.viewHead.innerHTML =
      '<div class="view-title-wrap">' +
        '<span class="view-seal" aria-hidden="true">' + ICONS.search + '</span>' +
        '<div><h2 class="view-title">“' + esc(s.query) + '” için sonuçlar<small>' + esc(state.book.short) + '</small></h2>' +
        '<p class="view-sub">' + sub + '</p></div>' +
      '</div>' +
      '<div class="view-tools"><button type="button" class="btn btn-ghost" data-clear-search>' +
        ICONS.arrowLeft + ' Maddelere dön</button></div>';
  }

  function renderSearchLoading() {
    const pct = Math.min(99, Math.round((state.search.progress || 0) * 100));
    els.entriesList.innerHTML =
      '<div class="index-loader" id="searchLoader">' +
        '<div class="loader-head"><span class="loader-spinner"></span><b>Arama dizini indiriliyor</b>' +
          '<span class="loader-hint">İlk aramada bir kez indirilir; sonrakiler anında açılır.</span></div>' +
        '<div class="loader-book" data-book="' + BOOK_ID + '">' +
          '<div class="loader-book-top"><span class="loader-book-name"><i class="loader-dot"></i>' +
            esc(state.book.title) + ' · ' + M.formatNumber(state.book.entries) + ' madde</span>' +
            '<span class="pct" id="searchProgressPct">' + (pct >= 99 ? 'Açılıyor…' : '%' + pct) + '</span></div>' +
          '<div class="progress" role="progressbar" aria-label="Arama dizini indiriliyor" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '">' +
            '<i id="searchProgressBar" style="width:' + pct + '%"></i></div>' +
        '</div>' +
        '<p class="loader-note">Dizin sıkıştırılmış olarak indirilir ve tarayıcınızda açılır; arama tamamen cihazınızda yapılır. ' +
          'Arapça harekeler ve Türkçe aksanlar otomatik sadeleştirilir.</p>' +
      '</div>' +
      skeletonHtml(3);
    els.loadMore.innerHTML = '';
  }

  function updateSearchProgress(ratio) {
    const pct = Math.min(99, Math.round(ratio * 100));
    const bar = document.getElementById('searchProgressBar');
    const lbl = document.getElementById('searchProgressPct');
    if (bar) bar.style.width = pct + '%';
    if (bar && bar.parentElement) bar.parentElement.setAttribute('aria-valuenow', String(pct));
    if (lbl) lbl.textContent = ratio >= 0.995 ? 'Açılıyor…' : '%' + pct;
  }

  /* ==========================================================================
     Liste ve kartlar
     ========================================================================== */
  function currentList() {
    if (state.view === 'letter') {
      return state.letterStatus === 'done' ? state.entries : null;
    }
    return state.search.status === 'done' ? state.search.hits : null;
  }

  function listLength() {
    const list = currentList();
    return list ? list.length : 0;
  }

  function renderList() {
    const list = currentList();
    if (!list) return;
    if (state.view === 'search' && !list.length) {
      renderSearchEmpty();
      return;
    }
    const items = list.slice(0, state.visible);
    els.entriesList.innerHTML = items.map(cardHtmlForCurrentView).join('');
    renderLoadMore();
  }

  function renderLoadMore() {
    const total = listLength();
    if (!total) { els.loadMore.innerHTML = ''; return; }
    if (state.visible < total) {
      els.loadMore.innerHTML =
        '<button type="button" class="btn btn-ghost" id="loadMoreBtn" data-load-more>Daha fazla göster (' +
          M.formatNumber(state.visible) + ' / ' + M.formatNumber(total) + ')</button>' +
        '<span class="load-more-count">' + M.formatNumber(total - state.visible) + ' madde daha</span>';
    } else if (total > PAGE_SIZE) {
      els.loadMore.innerHTML = '<span class="load-more-count">Tüm ' + M.formatNumber(total) + ' madde listelendi</span>';
    } else {
      els.loadMore.innerHTML = '';
    }
  }

  function showMore() {
    const list = currentList();
    if (!list || state.visible >= list.length) return;
    const from = state.visible;
    state.visible = Math.min(state.visible + PAGE_SIZE, list.length);
    const next = list.slice(from, state.visible).map(cardHtmlForCurrentView).join('');
    els.entriesList.insertAdjacentHTML('beforeend', next);
    renderLoadMore();
    const firstNew = els.entriesList.children[from];
    if (firstNew) firstNew.scrollIntoView({ block: 'nearest', behavior: REDUCE_MOTION ? 'auto' : 'smooth' });
    const btn = document.getElementById('loadMoreBtn');
    if (btn) btn.focus({ preventScroll: true });
  }

  function renderSearchEmpty() {
    const s = state.search;
    const isAr = BOOK_ID === 'arapca';
    const suggestions = isAr
      ? [['نور', 'نور'], ['علم', 'علم'], ['رحمة', 'رحمة'], ['قلب', 'قلب']]
      : [['marifet', 'marifet'], ['nur', 'nur'], ['kalp', 'kalp'], ['hikmet', 'hikmet']];
    const chips = suggestions.map(function (pair) {
      return '<button type="button" class="quick-chip' + (isAr ? ' ar' : '') + '" data-book-q="' +
        esc(pair[1]) + '">' + esc(pair[0]) + '</button>';
    }).join('');
    els.entriesList.innerHTML = emptyStateHtml(ICONS.searchEmpty, 'Eşleşme bulunamadı',
      '“' + esc(s.query) + '” için ' + esc(state.book.title) + ' içinde sonuç yok. ' +
      'Yazımı sadeleştirmeyi ya da başka bir kelime denemeyi deneyin.',
      '<div class="quick-row"><span class="quick-label">Deneyin</span>' + chips + '</div>');
    els.loadMore.innerHTML = '';
  }

  function cardHtmlForCurrentView(item, index) {
    if (state.view === 'search') return cardFromRow(item, index);
    return cardFromEntry(item, index);
  }

  /* Ortak kart iskeleti */
  function cardShell(c) {
    return '<a class="entry-card" href="' + esc(c.href) + '" data-entry-id="' + c.id + '" data-letter="' + esc(c.letterKey) + '">' +
      '<div class="entry-main">' +
        '<div class="entry-words">' + c.primary + c.aux + '</div>' +
        '<div class="entry-gloss">' + c.gloss + '</div>' +
      '</div>' +
      '<div class="entry-side">' +
        (c.hasEx ? '<span class="entry-tag">' + ICONS.example + ' Örnek</span>' : '') +
        '<span class="entry-arrow" aria-hidden="true">' + ICONS.arrowRight + '</span>' +
      '</div>' +
    '</a>';
  }

  function cardParts(fields, tokens) {
    /* fields: {id, letterKey, word, ws, desc, first, strongCount, weakCount, hasEx, href} */
    const isAr = BOOK_ID === 'arapca';
    let primary = '';
    let aux = '';
    if (isAr) {
      primary = '<span class="entry-primary ar" lang="ar" dir="rtl">' + M.highlightText(fields.word || fields.ws, tokens) + '</span>';
      if (fields.ws && fields.ws !== fields.word) {
        aux = '<span class="entry-aux" lang="ar" dir="rtl">' + M.highlightText(fields.ws, tokens) + '</span>';
      }
    } else {
      primary = '<span class="entry-primary">' + M.highlightText(fields.word || fields.ws, tokens) + '</span>';
      if (fields.desc) {
        aux = '<span class="entry-aux" lang="ar" dir="rtl">' + M.highlightText(fields.desc, tokens) + '</span>';
      }
    }
    const total = (fields.strongCount || 0) + (fields.weakCount || 0);
    let gloss;
    if (fields.first) {
      let extra = 0;
      if (fields.strongCount > 1) extra = fields.strongCount - 1;
      else if (!fields.strongCount && fields.weakCount > 1) extra = fields.weakCount - 1;
      gloss = '<strong>' + M.highlightText(fields.first, tokens) + '</strong>' +
        (extra ? '<span class="plus">+' + M.formatNumber(extra) + ' anlam</span>' : '');
    } else {
      gloss = '<span class="none">Anlam bilgisi girilmemiş.</span>';
    }
    const c = cardShell({
      id: fields.id, letterKey: fields.letterKey, href: fields.href,
      primary: primary, aux: aux, gloss: gloss, hasEx: fields.hasEx
    });
    return c;
  }

  function cardFromEntry(entry, index) {
    const strong = entry[3] || [];
    const weak = entry[4] || [];
    const examples = entry[6] || [];
    return cardParts({
      id: entry[0], letterKey: state.letterKey,
      ws: entry[1], word: entry[2], desc: entry[5] || '',
      first: strong[0] || firstWeakPlain(weak),
      strongCount: strong.length, weakCount: countWeak(weak),
      hasEx: examples.length > 0,
      href: buildHref({ harf: state.letterKey, id: entry[0] })
    }, []);
  }

  function cardFromRow(hit, index) {
    const row = (hit && hit.row) || hit;
    return cardParts({
      id: row[0], letterKey: row[1],
      ws: row[2], word: row[3], desc: row[4] || '',
      first: row[5] || '',
      strongCount: Number(row[6]) || 0, weakCount: Number(row[7]) || 0,
      hasEx: !!row[8],
      href: buildHref(modalUrlParams(row[1], row[0]))
    }, M.queryTokens(state.search.query));
  }

  /* ==========================================================================
     Yönlendirme (URL <-> görünüm)
     ========================================================================== */
  function navigateTo(params, push) {
    state.modalPushed = false;
    writeUrl(params, push === false ? 'replace' : 'push');
    applyLocation();
  }

  function applyLocation() {
    const params = new URLSearchParams(location.search);
    const q = (params.get('q') || '').trim();
    const harfParam = (params.get('harf') || '').trim();
    const harfKey = letterKeyFor(harfParam);
    const idRaw = (params.get('id') || '').trim();
    const id = /^\d+$/.test(idRaw) ? parseInt(idRaw, 10) : null;

    /* 1) Modal: URL'de geçerli harf + id varsa aç, yoksa kapat */
    if (id != null && harfKey) {
      const m = state.modal;
      if (!(m.open && m.id === id && m.letterKey === harfKey && !m.error)) {
        openEntry(harfKey, id, { push: false });
      }
    } else if (state.modal.open) {
      hideModalUi();
    }

    /* 2) Görünüm: arama ya da harf */
    if (q) {
      if (!(state.view === 'search' && state.search.query === q)) startSearch(q);
    } else {
      const target = harfKey || state.letterKey || firstLetterKey();
      const already = state.view === 'letter' && state.letterKey === target &&
        (state.letterStatus === 'done' || state.letterStatus === 'loading');
      if (!already) loadLetterView(target);
    }
  }

  /* ==========================================================================
     Madde okuyucu (modal)
     ========================================================================== */
  function openEntry(letterKey, id, opts) {
    opts = opts || {};
    const modal = state.modal;
    if (opts.push) {
      writeUrl(modalUrlParams(letterKey, id), 'push');
      state.modalPushed = true;
    }
    const wasHidden = els.modal.hidden;
    const token = ++modal.token;
    modal.open = true;
    modal.id = id;
    modal.letterKey = letterKey;
    modal.entry = null;
    modal.error = null;
    modal.loading = true;
    showModalUi(wasHidden);

    const cached = fullLetters.get(letterKey);
    if (cached) {
      settleOpenEntry(token, cached);
      return;
    }
    renderModalLoading();
    syncModalNav();
    getLetter(letterKey).then(function (data) {
      settleOpenEntry(token, data);
    }).catch(function (err) {
      if (token !== modal.token || !modal.open) return;
      modal.loading = false;
      modal.error = (err && err.message) || 'Madde yüklenemedi.';
      renderModalError();
      syncModalNav();
    });
  }

  function settleOpenEntry(token, data) {
    const modal = state.modal;
    if (token !== modal.token || !modal.open) return;
    const entries = data.entries || [];
    let entry = null;
    for (let i = 0; i < entries.length; i++) {
      if (entries[i][0] === modal.id) { entry = entries[i]; break; }
    }
    if (!entry) {
      modal.loading = false;
      modal.error = 'Madde bulunamadı.';
      renderModalError();
      syncModalNav();
      return;
    }
    modal.entry = entry;
    modal.loading = false;
    modal.error = null;
    renderModal();
    syncModalNav();
    if (els.modal.contains(document.activeElement) === false || els.readerScroll === document.activeElement) {
      requestAnimationFrame(function () {
        if (state.modal.open && !els.modal.hidden) els.readerScroll.focus({ preventScroll: true });
      });
    }
  }

  function showModalUi(wasHidden) {
    if (wasHidden) {
      const active = document.activeElement;
      state.modal.returnFocus = active && active !== document.body ? active : null;
      els.modal.hidden = false;
      els.modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
    }
  }

  function renderModalLoading() {
    els.readerKicker.innerHTML = ICONS.book + '<span>' + esc(state.book.title) + ' · Madde #' + state.modal.id + '</span>';
    els.readerHead.innerHTML = '';
    els.readerBody.innerHTML = '<div class="reader-loading"><span class="loader-spinner"></span><span>Madde getiriliyor…</span></div>';
    els.readerFoot.textContent = '';
  }

  function renderModalError() {
    const modal = state.modal;
    els.readerKicker.innerHTML = ICONS.book + '<span>' + esc(state.book.title) + ' · Madde #' + modal.id + '</span>';
    els.readerHead.innerHTML = '';
    els.readerBody.innerHTML = '<div class="reader-error"><div class="empty-ic" style="margin:0 auto 12px">' + ICONS.info + '</div>' +
      '<p>' + esc(modal.error || 'Madde yüklenemedi.') + ' Bağlantınızı kontrol edip yeniden deneyin.</p>' +
      '<button type="button" class="btn btn-primary" data-modal-retry>Yeniden dene</button></div>';
    els.readerFoot.textContent = '';
  }

  function renderModal() {
    const modal = state.modal;
    const entry = modal.entry;
    if (!entry) return;
    const letter = letterByKey(modal.letterKey);
    const letterLabel = letter ? (letter.key === 'diger' ? 'Diğer' : letter.name) : '';
    els.readerKicker.innerHTML = ICONS.book + '<span>' + esc(state.book.title) +
      (letterLabel ? ' · ' + esc(letterLabel) : '') + ' · Madde #' + modal.id + '</span>';
    const html = buildReaderHtml(entry);
    els.readerHead.innerHTML = html.head;
    els.readerBody.innerHTML = html.body;
    els.readerFoot.textContent = 'Marife Kütüphanesi · ' + state.book.title + ' · Madde #' + modal.id;
    els.readerScroll.scrollTop = 0;
  }

  function weakPlainHtml(html, counter) {
    return '<div class="weak-item"><span class="weak-num">' + counter + '.</span>' +
      '<div class="weak-text">' + enhanceArabic(html || '') + '</div></div>';
  }

  function buildReaderHtml(entry) {
    const isAr = BOOK_ID === 'arapca';
    const word = entry[2] || entry[1] || '';
    const ws = entry[1] || '';
    const strong = entry[3] || [];
    const weak = entry[4] || [];
    const desc = entry[5] || '';
    const examples = isAr && Array.isArray(entry[6]) ? entry[6] : [];

    /* ---- Başlık ---- */
    let head = '';
    if (isAr) {
      head += '<h2 class="reader-primary ar" id="readerPrimary" lang="ar" dir="rtl">' + esc(word) + '</h2>';
      if (ws && ws !== word) {
        head += '<div class="reader-desc"><span class="reader-label">Sade yazım</span>' +
          '<span class="reader-simple-text" lang="ar" dir="rtl">' + esc(ws) + '</span></div>';
      }
      if (desc) {
        head += '<div class="reader-desc"><span class="reader-label">Çoğul / Mastar Bilgisi</span>' +
          '<span class="reader-desc-text">' + M.renderMixed(desc, []) + '</span></div>';
      }
    } else {
      head += '<h2 class="reader-primary lat" id="readerPrimary">' + esc(word) + '</h2>';
      if (desc) {
        head += '<div class="reader-desc reader-desc-ar"><span class="reader-label">Arapça Yazılışı</span>' +
          '<div class="reader-ar" lang="ar" dir="rtl">' + esc(desc) + '</div></div>';
      }
    }

    /* ---- Gövde ---- */
    let body = '';
    if (strong.length) {
      const pills = strong.map(function (s, i) {
        return '<li class="strong-pill"><span class="num">' + String(i + 1).padStart(2, '0') + '</span>' +
          '<span>' + enhanceArabic(esc(s)) + '</span></li>';
      }).join('');
      body += '<section class="rm-section" aria-label="Güçlü anlamlar">' +
        '<h3 class="rm-title">Güçlü Anlamlar <span class="rm-count">' + M.formatNumber(strong.length) + '</span></h3>' +
        '<ol class="strong-grid">' + pills + '</ol></section>';
    }
    if (weak.length) {
      let counter = 0;
      let weakHtml = '';
      for (let i = 0; i < weak.length; i++) {
        const block = weak[i];
        if (!block) continue;
        if (block.t === 'sub') {
          const items = (block.items || []).map(function (it) {
            return '<li>' + enhanceArabic(it || '') + '</li>';
          }).join('');
          if (items) weakHtml += '<div class="weak-sub"><ul>' + items + '</ul></div>';
        } else {
          counter += 1;
          weakHtml += weakPlainHtml(block.h, counter);
        }
      }
      if (weakHtml) {
        body += '<section class="rm-section" aria-label="Yardımcı anlamlar">' +
          '<h3 class="rm-title">Yardımcı Anlamlar <span class="rm-count">' + M.formatNumber(countWeak(weak)) + '</span></h3>' +
          '<div class="weak-list">' + weakHtml + '</div></section>';
      }
    }
    if (examples.length) {
      const cards = examples.map(function (pair) {
        const sentence = (pair && pair[0]) || '';
        const translation = (pair && pair[1]) || '';
        return '<div class="example-card">' +
          '<div class="example-ar" lang="ar" dir="rtl">' + esc(sentence) + '</div>' +
          (translation ? '<div class="example-tr">' + esc(translation) + '</div>' : '') +
        '</div>';
      }).join('');
      body += '<section class="rm-section" aria-label="Örnek cümleler">' +
        '<h3 class="rm-title">Örnek Cümleler <span class="rm-count">' + M.formatNumber(examples.length) + '</span></h3>' +
        '<div class="example-list">' + cards + '</div></section>';
    }
    if (!body) {
      body = '<p class="rm-empty">Bu madde için anlam bilgisi girilmemiş.</p>';
    }
    return { head: head, body: body };
  }

  /* Modalda gezinme bağlamı: etkin listenin (harf ya da arama) satırları */
  function modalContext() {
    const modal = state.modal;
    if (!modal.open || modal.id == null) return null;
    if (state.view === 'letter' && state.letterKey === modal.letterKey && state.letterStatus === 'done') {
      const list = state.entries;
      let index = -1;
      for (let i = 0; i < list.length; i++) if (list[i][0] === modal.id) { index = i; break; }
      return { kind: 'letter', items: list, total: list.length, index: index };
    }
    if (state.view === 'search' && state.search.status === 'done') {
      const hits = state.search.hits;
      let index = -1;
      for (let i = 0; i < hits.length; i++) if (hits[i].row[0] === modal.id) { index = i; break; }
      return { kind: 'search', items: hits, total: hits.length, index: index };
    }
    return null;
  }

  function syncModalNav() {
    const ctx = modalContext();
    let index = -1;
    let total = 0;
    if (ctx) { index = ctx.index; total = ctx.total; }
    if (els.readerPrev) els.readerPrev.disabled = !(ctx && index > 0);
    if (els.readerNext) els.readerNext.disabled = !(ctx && index >= 0 && index < total - 1);
    if (els.readerPos) {
      if (ctx && index >= 0) {
        els.readerPos.innerHTML = '<b>' + M.formatNumber(index + 1) + '</b> / ' + M.formatNumber(total);
      } else if (state.modal.loading) {
        els.readerPos.textContent = 'Yükleniyor…';
      } else {
        els.readerPos.textContent = state.modal.id != null ? 'Madde #' + state.modal.id : '';
      }
    }
  }

  function navigateModal(delta) {
    const modal = state.modal;
    const ctx = modalContext();
    if (!ctx || ctx.index < 0) return;
    const targetIndex = ctx.index + delta;
    if (targetIndex < 0 || targetIndex >= ctx.total) return;

    let targetId, targetLetter, targetEntry = null;
    if (ctx.kind === 'letter') {
      targetEntry = ctx.items[targetIndex];
      targetId = targetEntry[0];
      targetLetter = state.letterKey;
    } else {
      const hit = ctx.items[targetIndex];
      targetId = hit.row[0];
      targetLetter = hit.row[1];
    }
    writeUrl(modalUrlParams(targetLetter, targetId), 'replace');
    const token = ++modal.token;
    modal.id = targetId;
    modal.letterKey = targetLetter;
    modal.error = null;

    if (targetEntry) {
      modal.entry = targetEntry;
      modal.loading = false;
      renderModal();
      syncModalNav();
      requestAnimationFrame(function () { if (els.readerScroll) els.readerScroll.scrollTop = 0; });
      return;
    }
    const cached = fullLetters.get(targetLetter);
    if (cached) {
      settleOpenEntry(token, cached);
      return;
    }
    modal.entry = null;
    modal.loading = true;
    renderModalLoading();
    syncModalNav();
    getLetter(targetLetter).then(function (data) {
      settleOpenEntry(token, data);
    }).catch(function (err) {
      if (token !== modal.token || !modal.open) return;
      modal.loading = false;
      modal.error = (err && err.message) || 'Madde yüklenemedi.';
      renderModalError();
      syncModalNav();
    });
  }

  function closeModal() {
    if (!state.modal.open) return;
    if (state.modalPushed) {
      state.modalPushed = false;
      history.back();
      return;
    }
    writeUrl(currentViewParams(), 'replace');
    hideModalUi();
  }

  function hideModalUi() {
    const modal = state.modal;
    if (!modal.open && els.modal.hidden) return;
    modal.open = false;
    modal.loading = false;
    modal.entry = null;
    modal.error = null;
    modal.token += 1;
    els.modal.hidden = true;
    els.modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    const rf = modal.returnFocus;
    modal.returnFocus = null;
    if (rf && document.contains(rf) && typeof rf.focus === 'function') {
      rf.focus({ preventScroll: true });
    }
  }

  function readerFocusable() {
    const nodes = els.modal.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])');
    const out = [];
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.offsetParent !== null && !el.hidden) out.push(el);
    }
    return out;
  }

  function trapFocus(e) {
    if (e.key !== 'Tab') return;
    const list = readerFocusable();
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !els.modal.contains(active)) { e.preventDefault(); last.focus(); }
    } else if (active === last || !els.modal.contains(active)) {
      e.preventDefault(); first.focus();
    }
  }

  /* ---------- Kopyalama ---------- */
  function entryCopyText(entry) {
    const isAr = BOOK_ID === 'arapca';
    const word = entry[2] || entry[1] || '';
    const ws = entry[1] || '';
    const strong = entry[3] || [];
    const weak = entry[4] || [];
    const desc = entry[5] || '';
    const examples = isAr && Array.isArray(entry[6]) ? entry[6] : [];
    const lines = [];
    if (isAr) {
      lines.push(word);
      if (ws && ws !== word) lines.push('Sade yazım: ' + ws);
      if (desc) lines.push('Çoğul / Mastar Bilgisi: ' + desc);
    } else {
      lines.push(word);
      if (desc) lines.push('Arapça Yazılışı: ' + desc);
    }
    if (strong.length) {
      lines.push('', 'Güçlü Anlamlar:');
      strong.forEach(function (s, i) { lines.push((i + 1) + '. ' + s); });
    }
    if (weak.length) {
      lines.push('', 'Yardımcı Anlamlar:');
      let n = 0;
      weak.forEach(function (b) {
        if (!b) return;
        if (b.t === 'sub') {
          (b.items || []).forEach(function (it) { lines.push('   • ' + htmlToPlain(it)); });
        } else {
          n += 1;
          lines.push(n + '. ' + htmlToPlain(b.h));
        }
      });
    }
    if (examples.length) {
      lines.push('', 'Örnek Cümleler:');
      examples.forEach(function (pair) {
        lines.push('• ' + ((pair && pair[0]) || ''));
        if (pair && pair[1]) lines.push('  ' + pair[1]);
      });
    }
    lines.push('', '— Marife Kütüphanesi · ' + state.book.title);
    return lines.join('\n');
  }

  function copyText(text, okMsg) {
    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      M.showToast(ok ? okMsg : 'Kopyalanamadı', 2200);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { M.showToast(okMsg, 2200); }, fallback);
    } else {
      fallback();
    }
  }

  function copyCurrentEntry() {
    if (!state.modal.entry) return;
    copyText(entryCopyText(state.modal.entry), 'Madde panoya kopyalandı');
  }

  /* ---------- Rastgele madde ---------- */
  function openRandom() {
    if (!els.random || els.random.disabled || !state.book) return;
    els.random.disabled = true;
    M.showToast('Rastgele madde seçiliyor…', 1400);
    const letters = state.book.letters;
    let total = 0;
    for (let i = 0; i < letters.length; i++) total += letters[i].count || 0;
    let ticket = Math.random() * total;
    let letter = letters[0];
    for (let i = 0; i < letters.length; i++) {
      ticket -= letters[i].count || 0;
      if (ticket <= 0) { letter = letters[i]; break; }
    }
    getLetter(letter.key).then(function (data) {
      const entries = data.entries || [];
      if (!entries.length) throw new Error('empty');
      const entry = entries[Math.floor(Math.random() * entries.length)];
      state.modalPushed = false;
      writeUrl({ harf: letter.key, id: entry[0] }, 'push');
      applyLocation();
    }).catch(function () {
      M.showToast('Rastgele madde açılamadı. Lütfen tekrar deneyin.');
    }).then(function () {
      if (els.random) els.random.disabled = false;
    });
  }

  /* ==========================================================================
     Olaylar
     ========================================================================== */
  function bindEvents() {
    /* Arama formu */
    els.form.addEventListener('submit', function (e) {
      e.preventDefault();
      const q = els.input.value.trim();
      if (!q) {
        els.input.value = '';
        navigateTo({ harf: state.letterKey || firstLetterKey() }, true);
        return;
      }
      if (state.view === 'search' && state.search.query === q && !state.modal.open) {
        if (state.search.status === 'error') startSearch(q);
        return;
      }
      navigateTo({ q: q }, true);
      requestAnimationFrame(scrollToPanelTop);
      els.input.blur();
    });

    els.input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.input.value) {
        e.preventDefault();
        els.input.value = '';
        navigateTo({ harf: state.letterKey || firstLetterKey() }, true);
      }
    });

    /* Alfabe */
    els.grid.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-letter]');
      if (!btn) return;
      const key = btn.getAttribute('data-letter');
      if (!letterKeyFor(key)) return;
      if (state.view === 'letter' && state.letterKey === key && !state.modal.open) return;
      navigateTo({ harf: key }, true);
    });

    /* Okuyucu paneli (kartlar, daha fazla, boş durum çipleri, yeniden dene) */
    els.panel.addEventListener('click', function (e) {
      const card = e.target.closest('.entry-card');
      if (card) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        const id = parseInt(card.getAttribute('data-entry-id'), 10);
        const letterKey = card.getAttribute('data-letter');
        if (id >= 0 && letterKey) openEntry(letterKey, id, { push: true });
        return;
      }
      if (e.target.closest('[data-load-more]')) {
        showMore();
        return;
      }
      if (e.target.closest('[data-clear-search]')) {
        navigateTo({ harf: state.letterKey || firstLetterKey() }, true);
        return;
      }
      const chip = e.target.closest('[data-book-q]');
      if (chip) {
        const q = chip.getAttribute('data-book-q') || '';
        els.input.value = q;
        navigateTo({ q: q }, true);
        requestAnimationFrame(scrollToPanelTop);
        return;
      }
      if (e.target.closest('[data-retry-letter]')) {
        loadLetterView(state.letterKey || firstLetterKey());
        return;
      }
      if (e.target.closest('[data-retry-search]')) {
        startSearch(state.search.query);
      }
    });

    /* Modal */
    els.modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close-modal]') || e.target.closest('#readerClose')) {
        closeModal();
        return;
      }
      if (e.target.closest('#readerPrev')) { navigateModal(-1); return; }
      if (e.target.closest('#readerNext')) { navigateModal(1); return; }
      if (e.target.closest('#readerCopy')) { copyCurrentEntry(); return; }
      if (e.target.closest('[data-modal-retry]')) {
        if (state.modal.letterKey && state.modal.id != null) openEntry(state.modal.letterKey, state.modal.id, { push: false });
      }
    });

    window.addEventListener('popstate', function () {
      state.modalPushed = false;
      applyLocation();
    });

    document.addEventListener('keydown', function (e) {
      if (state.modal.open) {
        if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
        if (e.key === 'Tab') { trapFocus(e); return; }
        return;
      }
      /* '/' ile aramaya odaklan */
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const t = e.target;
        const tag = t && t.tagName ? t.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;
        e.preventDefault();
        els.input.focus();
        els.input.select();
      }
    });

    if (els.random) els.random.addEventListener('click', openRandom);
  }

  /* ==========================================================================
     Başlatma
     ========================================================================== */
  function bootError(message) {
    if (els.viewHead) els.viewHead.innerHTML = '';
    if (els.entriesList) {
      els.entriesList.innerHTML = emptyStateHtml(ICONS.info, 'Kütüphane yüklenemedi',
        esc(message) + ' Bağlantınızı kontrol edip sayfayı yenileyin.',
        '<div class="quick-row"><button type="button" class="btn btn-primary" id="bootRetry">Yeniden dene</button></div>');
    }
    if (els.loadMore) els.loadMore.innerHTML = '';
    const btn = document.getElementById('bootRetry');
    if (btn) btn.addEventListener('click', function () { location.reload(); });
  }

  function init() {
    if (!els.form || !els.input || !els.panel || !els.modal) return;
    M.loadManifest(BASE).then(function (manifest) {
      const book = M.bookById(manifest, BOOK_ID) || (manifest.books && manifest.books[0]);
      if (!book || !book.letters || !book.letters.length) throw new Error('Kitap bilgisi bulunamadı.');
      state.manifest = manifest;
      state.book = book;
      book.letters.forEach(function (l) { state.lettersByKey[l.key] = l; });
      bindEvents();
      renderAlphabet();
      applyLocation();
    }).catch(function (err) {
      bindEvents();
      bootError((err && err.message) || 'Kütüphane verileri yüklenemedi.');
    });
  }

  init();
})();
