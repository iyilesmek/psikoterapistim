/* ==========================================================================
   Marife Kütüphanesi — ortak yardımcılar
   Arama normalizasyonu, veri yükleme, kart üretimi, tema ve bildirimler.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- İkonlar ---------- */
  const ICONS = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 6.5C10 4.8 7 4.5 3.5 5v12.5c3.5-.5 6.5-.2 8.5 1.5 2-1.7 5-2 8.5-1.5V5c-3.5-.5-6.5-.2-8.5 1.5Z"/><path d="M12 6.5V19"/><path d="M6 9.2c1.3-.1 2.4 0 3.4.4M6 12.2c1.3-.1 2.4 0 3.4.4M14.6 9.6c1-.4 2.1-.5 3.4-.4M14.6 12.6c1-.4 2.1-.5 3.4-.4"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5v-2a2.5 2.5 0 0 0-2.5-2.5H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2"/></svg>',
    arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    sun: '<svg class="ic-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.2M12 19v2.2M4.8 4.8l1.5 1.5M17.7 17.7l1.5 1.5M2.8 12H5M19 12h2.2M4.8 19.2l1.5-1.5M17.7 6.3l1.5-1.5"/></svg>',
    moon: '<svg class="ic-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.4 8.4 0 1 0 10.2 10.2Z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7h3.2c4.8 0 5.8 10 10.6 10h3.2M17.5 14l3 3-3 3M3.5 17h3.2c1.5 0 2.7-1 3.8-2.5M14.5 9.5C15.4 8 16.3 7 17.3 7h3.2M17.5 4l3 3-3 3"/></svg>',
    example: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 5.5h16v11H11l-4.5 3v-3H4Z"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="m12 3.5 8.5 4.4L12 12.3 3.5 7.9 12 3.5Z"/><path d="m4.5 12 7.5 4 7.5-4M4.5 16.2l7.5 4 7.5-4"/></svg>',
    library: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 19.5V5.2c0-.7.5-1.2 1.2-1.2h4.1c.7 0 1.2.5 1.2 1.2v14.3M10.5 19.5V7.2c0-.7.5-1.2 1.2-1.2h4.3c.7 0 1.2.5 1.2 1.2v12.3M17.2 8.5l2.6-.5c.6-.1 1.2.4 1.3 1l1 10.5M3 19.5h19"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 3.5 14 9l5.5 2-5.5 2-2 5.5-2-5.5L4.5 11 10 9l2-5.5ZM18.5 16l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/></svg>',
    text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M5 6V4.5h14V6M12 4.5V19.5M9 19.5h6"/></svg>',
    searchEmpty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-3.8-3.8M8.5 11h5M11 8.5v5"/></svg>'
  };

  /* ---------- Metin normalizasyonu ----------
     build_site.py içindeki norm_text ile birebir aynı olmalıdır. */
  const TR_MAP = {
    'â': 'a', 'Â': 'a', 'î': 'i', 'Î': 'i', 'û': 'u', 'Û': 'u',
    'ä': 'a', 'Ä': 'a', 'ë': 'e', 'Ë': 'e', 'ï': 'i', 'Ï': 'i',
    'ö': 'o', 'Ö': 'o', 'ü': 'u', 'Ü': 'u', 'ç': 'c', 'Ç': 'c',
    'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ı': 'i', 'İ': 'i', 'I': 'i'
  };
  const AR_MAP = {
    'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا',
    'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي',
    'گ': 'ك', 'پ': 'ب', 'چ': 'ج', 'ژ': 'ز'
  };
  const RE_HARAKAT = /[\u064B-\u065F\u0670\u0640\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g;
  const RE_NON_WORD = /[^\p{L}\p{N}_\s]/gu;
  const RE_COMBINING = /[\u0300-\u036f]/g;
  const RE_SPACES = /\s+/g;
  const RE_ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

  function normText(input) {
    if (input == null) return '';
    const s = String(input);
    let t = '';
    for (const ch of s) t += (TR_MAP[ch] || ch);
    let u = '';
    for (const ch of t) u += (AR_MAP[ch] || ch);
    u = u.toLowerCase();
    u = u.replace(RE_HARAKAT, '');
    u = u.replace(RE_NON_WORD, ' ');
    u = u.replace(RE_COMBINING, '');
    return u.replace(RE_SPACES, ' ').trim();
  }

  function queryTokens(query) {
    const nq = normText(query);
    return nq ? nq.split(' ').filter(Boolean) : [];
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatNumber(value) {
    const n = Number(value) || 0;
    try { return n.toLocaleString('tr-TR'); } catch (e) { return String(n); }
  }

  function formatDuration(ms) {
    if (!(ms >= 0)) return '—';
    if (ms < 1) return '<1 ms';
    if (ms < 100) return Math.round(ms) + ' ms';
    return (ms / 1000).toFixed(2).replace('.', ',') + ' sn';
  }

  function debounce(fn, wait) {
    let timer = null;
    return function debounced() {
      const ctx = this;
      const args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  /* ---------- Eşleştirme ve vurgulama ---------- */
  function hasBoundaryMatch(hay, q) {
    if (!hay || !q || q.length > hay.length) return false;
    let from = 0;
    const last = hay.length - q.length;
    while (from <= last) {
      const i = hay.indexOf(q, from);
      if (i === -1) return false;
      if (i === 0 || hay.charCodeAt(i - 1) === 32) return true;
      from = i + 1;
    }
    return false;
  }

  function highlightText(raw, tokens) {
    const s = raw == null ? '' : String(raw);
    if (!tokens || !tokens.length) return escapeHtml(s);
    return s.split(/(\s+)/).map(function (part) {
      if (!part) return '';
      if (/^\s+$/.test(part)) return part;
      const n = normText(part);
      if (n && tokens.some(function (tok) { return n.startsWith(tok); })) {
        return '<mark>' + escapeHtml(part) + '</mark>';
      }
      return escapeHtml(part);
    }).join('');
  }

  /* Arapça ve Latin parçaları karışık metinlerde Arapça kelimeleri yazı tipiyle sarar. */
  function renderMixed(raw, tokens) {
    return String(raw == null ? '' : raw).split(/(\s+)/).map(function (part) {
      if (!part) return '';
      if (/^\s+$/.test(part)) return part;
      const h = highlightText(part, tokens || []);
      if (RE_ARABIC.test(part)) {
        return '<span class="ar-inline" lang="ar" dir="rtl">' + h + '</span>';
      }
      return h;
    }).join('');
  }

  /* ---------- Arama motoru ----------
     rows: [id, slug, word_search, word, description, firstMeaning,
            strongCount, weakCount, hasExample, haystack] */
  function searchRows(rows, query, bookId) {
    const nq = normText(query);
    const tokens = nq ? nq.split(' ').filter(Boolean) : [];
    if (!tokens.length || !rows || !rows.length) return [];
    const hits = [];
    const tokenCount = tokens.length;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const hay = row[9];
      if (!hay) continue;
      let ok = true;
      for (let t = 0; t < tokenCount; t++) {
        if (!hasBoundaryMatch(hay, tokens[t])) { ok = false; break; }
      }
      if (!ok) continue;

      const wsN = normText(row[2]);
      const wordN = normText(row[3]);
      const descN = row[4] ? normText(row[4]) : '';
      let score = 0;

      if (wsN === nq) score += 1500;
      if (wordN === nq) score += 1450;
      if (wsN !== nq && wordN !== nq) {
        if (wsN.startsWith(nq)) score += 950;
        else if (wordN.startsWith(nq)) score += 900;
        else if (hasBoundaryMatch(wsN, nq) || hasBoundaryMatch(wordN, nq)) score += 680;
      }

      let wsHits = 0;
      let wordHits = 0;
      let exactHits = 0;
      for (let t = 0; t < tokenCount; t++) {
        const tok = tokens[t];
        if (hasBoundaryMatch(wsN, tok)) wsHits++;
        if (hasBoundaryMatch(wordN, tok)) wordHits++;
        if (hay.indexOf(tok) === 0) exactHits++;
      }
      const primaryHits = Math.max(wsHits, wordHits);
      if (primaryHits === tokenCount) score += 320 + tokenCount * 45;
      else if (primaryHits > 0) score += primaryHits * 130;
      if (wsHits === tokenCount) score += 30;

      if (descN) {
        let descHits = 0;
        for (let t = 0; t < tokenCount; t++) {
          if (hasBoundaryMatch(descN, tokens[t])) descHits++;
        }
        if (descHits === tokenCount) score += 95;
        else if (descHits > 0) score += 30 * descHits;
      }

      /* Tam kelime eşleşmesi (ör. "yüz" araması "yüzünden"e göre öne geçer) */
      const padded = ' ' + hay + ' ';
      for (let t = 0; t < tokenCount; t++) {
        if (padded.indexOf(' ' + tokens[t] + ' ') !== -1) score += 46;
      }
      if (row[8]) score += 7;
      score -= Math.min(wsN.length, 40) * 0.5 + Math.min(wordN.length, 40) * 0.25;
      hits.push({ book: bookId, row: row, score: score });
    }
    hits.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      const la = a.row[2].length + a.row[3].length;
      const lb = b.row[2].length + b.row[3].length;
      if (la !== lb) return la - lb;
      if (a.book !== b.book) return a.book === 'arapca' ? -1 : 1;
      return a.row[0] - b.row[0];
    });
    return hits;
  }

  /* ---------- Veri yükleme ---------- */
  async function fetchGzipJson(url, onProgress) {
    const res = await fetch(url, { cache: 'force-cache' });
    if (!res.ok) throw new Error('Veri dosyası yüklenemedi (' + res.status + ').');
    const total = parseInt(res.headers.get('content-length') || '0', 10) || 0;
    let bytes;
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        const step = await reader.read();
        if (step.done) break;
        chunks.push(step.value);
        received += step.value.length;
        if (onProgress) onProgress(total ? Math.min(received / total, 0.995) : 0, received, total);
      }
      bytes = new Uint8Array(received);
      let offset = 0;
      for (let i = 0; i < chunks.length; i++) { bytes.set(chunks[i], offset); offset += chunks[i].length; }
    } else {
      bytes = new Uint8Array(await res.arrayBuffer());
    }

    let text;
    const isGzip = bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
    if (isGzip) {
      if (typeof DecompressionStream !== 'undefined') {
        try {
          const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
          text = await new Response(stream).text();
        } catch (err) {
          if (typeof fflate !== 'undefined') text = fflate.strFromU8(fflate.gunzipSync(bytes));
          else throw err;
        }
      } else if (typeof fflate !== 'undefined') {
        text = fflate.strFromU8(fflate.gunzipSync(bytes));
      } else {
        throw new Error('Tarayıcınız sıkıştırılmış veriyi açamıyor.');
      }
    } else {
      text = new TextDecoder('utf-8').decode(bytes);
    }
    if (onProgress) onProgress(1, total || bytes.length, total || bytes.length);
    return JSON.parse(text);
  }

  const manifestCache = new Map();
  const indexCache = new Map();
  const letterCache = new Map();

  function loadManifest(base) {
    const url = base + 'data/manifest.json';
    if (!manifestCache.has(url)) {
      const p = fetch(url, { cache: 'force-cache' }).then(function (r) {
        if (!r.ok) throw new Error('Kütüphane bildirimi yüklenemedi (' + r.status + ').');
        return r.json();
      }).catch(function (err) { manifestCache.delete(url); throw err; });
      manifestCache.set(url, p);
    }
    return manifestCache.get(url);
  }

  function loadSearchIndex(book, base, onProgress) {
    const url = base + book.searchIndex;
    if (!indexCache.has(url)) {
      const p = fetchGzipJson(url, onProgress).then(function (index) {
        if (!index || !Array.isArray(index.rows)) throw new Error('Arama dizini beklenen biçimde değil.');
        return index;
      }).catch(function (err) { indexCache.delete(url); throw err; });
      indexCache.set(url, p);
    }
    return indexCache.get(url);
  }

  function loadLetter(book, letter, base) {
    const url = base + 'data/' + book.dir + '/' + letter.file;
    if (!letterCache.has(url)) {
      const p = fetch(url, { cache: 'force-cache' }).then(function (r) {
        if (!r.ok) throw new Error('Harf dosyası yüklenemedi (' + r.status + ').');
        return r.json();
      }).catch(function (err) { letterCache.delete(url); throw err; });
      letterCache.set(url, p);
    }
    return letterCache.get(url);
  }

  function bookById(manifest, id) {
    if (!manifest || !manifest.books) return null;
    return manifest.books.find(function (b) { return b.id === id; }) || null;
  }

  /* ---------- Sonuç kartı ---------- */
  function buildResultCard(book, row, query, href) {
    const tokens = queryTokens(query);
    const id = row[0], slug = row[1], ws = row[2] || '', word = row[3] || '', desc = row[4] || '';
    const first = row[5] || '', strongCount = Number(row[6]) || 0, weakCount = Number(row[7]) || 0;
    const hasExample = !!row[8];
    let primaryHtml = '';
    let descHtml = '';
    let sideHtml = '';

    if (book.id === 'arapca') {
      primaryHtml = '<span class="result-primary ar" lang="ar" dir="rtl">' + highlightText(word || ws, tokens) + '</span>';
      if (desc) descHtml = '<span class="result-desc">' + renderMixed(desc, tokens) + '</span>';
      if (ws) {
        sideHtml = '<div class="result-side"><span class="side-script" lang="ar" dir="rtl">' + highlightText(ws, tokens) +
          '</span><span class="side-label">sade yazım</span></div>';
      }
    } else {
      primaryHtml = '<span class="result-primary lat">' + highlightText(word || ws, tokens) + '</span>';
      if (desc) {
        sideHtml = '<div class="result-side"><span class="side-script" lang="ar" dir="rtl">' + highlightText(desc, tokens) +
          '</span><span class="side-label">Arapça yazılışı</span></div>';
      }
    }

    let meaningHtml;
    if (first) {
      meaningHtml = '<span class="lead">' + highlightText(first, tokens) + '</span>';
    } else {
      meaningHtml = '<span class="none">Anlam bilgisi girilmemiş.</span>';
    }

    const meta = [];
    if (strongCount) meta.push('<span>' + formatNumber(strongCount) + ' güçlü anlam</span>');
    if (weakCount) meta.push('<span>' + formatNumber(weakCount) + ' yardımcı anlam</span>');
    if (hasExample) meta.push('<span class="ex">' + ICONS.example + '1 örnek cümle</span>');

    return '<a class="result-card" data-book="' + book.id + '" data-id="' + id + '" data-slug="' + escapeHtml(slug) + '" href="' + escapeHtml(href) + '">' +
      '<div class="result-main">' +
        '<div class="result-kicker">' + escapeHtml(book.title) + ' <span class="dot">•</span> Madde #' + id + '</div>' +
        '<div class="result-head">' + primaryHtml + descHtml + '</div>' +
        '<p class="result-meaning">' + meaningHtml + '</p>' +
        (meta.length ? '<div class="result-meta">' + meta.join('') + '</div>' : '') +
      '</div>' + sideHtml +
    '</a>';
  }

  /* ---------- Tema ---------- */
  function syncThemeButtons() {
    const dark = document.documentElement.dataset.theme === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-label', dark ? 'Açık temaya geç' : 'Koyu temaya geç');
      btn.setAttribute('title', dark ? 'Açık temaya geç' : 'Koyu temaya geç');
    });
  }

  function initTheme() {
    syncThemeButtons();
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem('marife-theme', next); } catch (e) { /* yoksay */ }
        syncThemeButtons();
      });
    });
  }

  /* ---------- Bildirim ---------- */
  let toastTimer = null;
  function showToast(message, ms) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2200);
  }

  window.Marife = {
    ICONS: ICONS,
    normText: normText,
    queryTokens: queryTokens,
    escapeHtml: escapeHtml,
    formatNumber: formatNumber,
    formatDuration: formatDuration,
    debounce: debounce,
    hasBoundaryMatch: hasBoundaryMatch,
    highlightText: highlightText,
    renderMixed: renderMixed,
    searchRows: searchRows,
    fetchGzipJson: fetchGzipJson,
    loadManifest: loadManifest,
    loadSearchIndex: loadSearchIndex,
    loadLetter: loadLetter,
    bookById: bookById,
    buildResultCard: buildResultCard,
    initTheme: initTheme,
    showToast: showToast
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initTheme);
  else initTheme();
})();
