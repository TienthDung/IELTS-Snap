/**
 * IELTS SNAP — Speaking Topic Engine
 * Direct Data Source: ./speaking.xls (6 columns: id, topic, question, sample, notices, meaning)
 * Tái sử dụng ui-desktop.js và ui-mobile.js thông qua window.LexiconApp
 */

const STORAGE_KEYS = {
    PROGRESS: 'lexicon_ielts_speaking_progress_v1',
    THEME: 'lexicon_ielts_theme_v1',
};

const PAGE_SIZE = {
    BOXES_DESKTOP: 12,
    BOXES_MOBILE: 8,
    QUESTIONS: 10,
    LIST: 8,
    SEARCH: 8,
};

function getBoxesPageSize() {
    return window.innerWidth <= 760 ? PAGE_SIZE.BOXES_MOBILE : PAGE_SIZE.BOXES_DESKTOP;
}

const TOPIC_IMAGE_MAP = {
    'Work & Studies': 'assets/images/topic-work-studies.jpg',
    'Hometown & Accommodation': 'assets/images/topic-hometown.jpg',
    'Family & Friends': 'assets/images/topic-family-friends.jpg',
    'Daily Routine & Time Management': 'assets/images/topic-daily-routine.jpg',
    'Childhood & Memories': 'assets/images/topic-childhood.jpg',
    'Personal Qualities & Emotions': 'assets/images/topic-qualities.jpg',
    'Dreams, Goals & Decisions': 'assets/images/topic-dreams-goals.jpg',
    'Hobbies & Free Time Activities': 'assets/images/topic-hobbies.svg',
    'Books & Reading': 'assets/images/topic-books-reading.jpg',
    'Movies & TV Shows': 'assets/images/topic-movies-tv.svg',
    'Music & Musical Instruments': 'assets/images/topic-music.svg',
    'Art, Photography & Museums': 'assets/images/topic-art-photography.svg',
    'Sports & Outdoor Activities': 'assets/images/topic-sports-outdoor.jpg',
    'Technology & Gadgets': 'assets/images/topic-technology.jpg',
    'Social Media & Internet': 'assets/images/topic-social-media.jpg',
    'Apps & Websites': 'assets/images/topic-apps-websites.jpg',
    'News & Advertising': 'assets/images/topic-news-advertising.svg',
    'Artificial Intelligence & Science': 'assets/images/topic-ai-science.svg',
    'Travel & Holidays': 'assets/images/topic-travel-holidays.svg',
    'Transportation & Traffic': 'assets/images/topic-transportation.svg',
    'Architecture & Buildings': 'assets/images/topic-architecture.svg',
    'Parks, Gardens & Public Spaces': 'assets/images/topic-parks-gardens.svg',
    'Culture, Traditions & Festivals': 'assets/images/topic-culture-festivals.svg',
    'Languages & Globalisation': 'assets/images/topic-languages.svg',
};

const state = {
    items: [],
    boxes: [], // [{ dateKey: 'topic-0', shortLabel: 'Work & Studies', fullLabel: 'Work & Studies', order: 0, items: [...] }]
    sortBy: 'default', // 'default' | 'topic-asc' | 'topic-desc'
    boxesLayout: 'grid', // 'grid' | 'list'
    boxesPage: 1,
    questionsPage: 1,
    listPage: 1,
    searchPage: 1,
    lastSearchQuery: '',
    progress: {}, // { "Work & Studies__1": "mastered" | "review" }
    activeBoxKey: null,
    settingsOpen: false,
    theme: 'light',
    studyMode: 'flashcard',
    openQuestionIdx: -1,
    openKeysIdx: -1,
    fcIndex: 0,
    fcFlipped: false,
    fcAdvanceTimer: null,
    listFilter: 'all',
    blurMeaning: false,
    searchOpen: false,
    quiz: {
        questions: [],
        current: 0,
        score: 0,
        answered: false,
    },
};

const listeners = new Map();

function on(event, handler) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(handler);
}

function emit(event, payload) {
    const handlers = listeners.get(event);
    if (!handlers) return;
    handlers.forEach((fn) => fn(payload));
}

/* ==========================================================================
   1. PHÂN TÍCH SPEAKING.XLS & GOM NHÓM THEO TOPIC
   ========================================================================== */

function getItemKey(item) {
    return `${item.topic}__${item.id}`;
}

function cleanCell(val) {
    if (val === null || val === undefined) return '';
    let str = String(val).trim();
    if (str.length >= 2 && str.startsWith('"') && str.endsWith('"')) {
        str = str.slice(1, -1).replace(/""/g, '"').trim();
    }
    return str;
}

function splitPipeList(raw) {
    if (!raw) return [];
    return String(raw)
        .split(/\s*\|\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
}

/** Tách mẫu câu có đánh dấu **phrase** thành văn bản sạch + danh sách từ khóa */
function parseSampleText(rawSample, fallbackNotices) {
    const clean = String(rawSample || '').replace(/\*\*(.+?)\*\*/g, '$1').trim();
    const boldMatches = [...String(rawSample || '').matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1].trim());
    const highlightTerms = boldMatches.length > 0 ? boldMatches : fallbackNotices;
    return { cleanSample: clean, highlightTerms };
}

function normalizeRowsToItems(rows) {
    const items = [];
    const seenKeys = new Set();

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i].map(cleanCell);
        if (row.every((cell) => cell === '')) continue;

        const firstCol = row[0].toLowerCase();
        const secondCol = (row[1] || '').toLowerCase();
        if (
            (firstCol === 'id' && secondCol === 'topic') ||
            (firstCol === 'stt' && secondCol === 'topic')
        ) {
            continue;
        }

        const id = row[0] || String(items.length + 1);
        const topic = row[1] || 'General';
        const question = row[2] || '';
        const rawSample = row[3] || '';
        const noticesRaw = row[4] || '';
        const meaningsRaw = row[5] || '';

        if (!question) continue;

        const notices = splitPipeList(noticesRaw);
        const meanings = splitPipeList(meaningsRaw);
        const { cleanSample, highlightTerms } = parseSampleText(rawSample, notices);

        const phrasePairs = notices.map((phrase, idx) => ({
            phrase,
            meaning: meanings[idx] || '',
        }));

        const item = {
            id,
            topic,
            question,
            term: question, // alias dùng cho Search / Autocomplete
            sample: cleanSample,
            highlightTerms,
            notices,
            meanings,
            phrasePairs,
            shortLabel: topic,
            fullLabel: topic,
            _searchText: [topic, question, cleanSample, notices.join(' '), meanings.join(' ')].join(' ').toLowerCase(),
        };

        const uniqueKey = getItemKey(item);
        if (seenKeys.has(uniqueKey)) continue;
        seenKeys.add(uniqueKey);

        items.push(item);
    }

    return items;
}

function splitCsvLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += ch;
        }
    }
    result.push(current);
    return result;
}

function parseTsvText(text) {
    const cleanedText = text.replace(/^\uFEFF/, '');
    const lines = cleanedText.split(/\r?\n/);
    const rows = lines
        .filter((line) => line.trim() !== '')
        .map((line) => (line.includes('\t') ? line.split('\t') : splitCsvLine(line)));
    return normalizeRowsToItems(rows);
}

async function parseDataBuffer(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer.slice(0, 4));
    const isBinaryXls =
        bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
    const isZipXlsx = bytes[0] === 0x50 && bytes[1] === 0x4b;

    if ((isBinaryXls || isZipXlsx) && typeof XLSX !== 'undefined') {
        const workbook = XLSX.read(arrayBuffer, { type: 'array', raw: false });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
        return normalizeRowsToItems(rows);
    }

    let encoding = 'utf-8';
    if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le';
    else if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be';

    const decoder = new TextDecoder(encoding);
    return parseTsvText(decoder.decode(arrayBuffer));
}

function buildTopicBoxes(items) {
    const map = new Map();
    let order = 0;

    for (const item of items) {
        if (!map.has(item.topic)) {
            map.set(item.topic, {
                dateKey: item.topic,
                shortLabel: item.topic,
                fullLabel: item.topic,
                order: order++,
                items: [],
            });
        }
        map.get(item.topic).items.push(item);
    }

    return Array.from(map.values());
}

/* ==========================================================================
   2. NẠP SPEAKING.XLS & LƯU TIẾN ĐỘ
   ========================================================================== */

function loadSavedProgress() {
    try {
        const saved = localStorage.getItem(STORAGE_KEYS.PROGRESS);
        state.progress = saved ? JSON.parse(saved) : {};
    } catch {
        state.progress = {};
    }
}

function saveProgress() {
    localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(state.progress));
}

function applyDataset(items) {
    state.items = items;
    state.boxes = buildTopicBoxes(items);
    renderDashboard();
    emit('data:ready', { items: state.items, boxes: state.boxes });
}

async function initData() {
    loadSavedProgress();

    try {
        const res = await fetch('./speaking.xls', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const buffer = await res.arrayBuffer();
        const parsed = await parseDataBuffer(buffer);
        applyDataset(parsed);
    } catch (err) {
        console.error('Failed to load speaking.xls:', err);
        state.items = [];
        state.boxes = [];
        renderDashboard(
            window.location.protocol === 'file:'
                ? 'Browser blocked local file access via file://. Please open this project using Live Server or a local HTTP server to auto-load speaking.xls.'
                : 'Unable to load data from speaking.xls. Please ensure speaking.xls is in the same folder as speaking.html.'
        );
    }
}

/* ==========================================================================
   3. DASHBOARD TOPIC BOXES, SORT & PAGINATION
   ========================================================================== */

function getBoxStats(box) {
    let mastered = 0;
    let review = 0;
    for (const item of box.items) {
        const st = state.progress[getItemKey(item)];
        if (st === 'mastered') mastered++;
        else if (st === 'review') review++;
    }
    const percent = box.items.length ? Math.round((mastered / box.items.length) * 100) : 0;
    return { mastered, review, percent };
}

function getSortedBoxes() {
    const list = [...state.boxes];
    switch (state.sortBy) {
        case 'topic-asc':
            return list.sort((a, b) => a.shortLabel.localeCompare(b.shortLabel));
        case 'topic-desc':
            return list.sort((a, b) => b.shortLabel.localeCompare(a.shortLabel));
        case 'progress-asc':
            return list.sort((a, b) => {
                const pa = getBoxStats(a).percent;
                const pb = getBoxStats(b).percent;
                return pa - pb || a.order - b.order;
            });
        case 'default':
        default:
            return list.sort((a, b) => a.order - b.order);
    }
}

function createPaginationController(containerId, onPageChange) {
    let totalPages = 1;
    let curPage = 1;
    let built = false;
    let sl, pill, pv, nx;
    let slots = [];

    function getWindow(c, total) {
        if (total <= 7) {
            return Array.from({ length: total }, (_, idx) => idx + 1);
        }
        if (c <= 4) return [1, 2, 3, 4, 5, '', total];
        if (c >= total - 3) return [1, '', total - 4, total - 3, total - 2, total - 1, total];
        return [1, '', c - 1, c, c + 1, '', total];
    }

    function ensureBuilt(container, slotCount) {
        if (built && slots.length === slotCount) return;
        container.innerHTML = `
          <nav class="pg-nav" aria-label="Pagination">
            <button type="button" class="pg-arrow pg-pv" aria-label="Previous page">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg>
            </button>
            <div class="pg-slots"><span class="pg-pill" aria-hidden="true"></span></div>
            <button type="button" class="pg-arrow pg-nx" aria-label="Next page">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5"/></svg>
            </button>
          </nav>`;

        sl = container.querySelector('.pg-slots');
        pill = container.querySelector('.pg-pill');
        pv = container.querySelector('.pg-pv');
        nx = container.querySelector('.pg-nx');
        slots = [];

        for (let k = 0; k < slotCount; k++) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pg-num';
            b.innerHTML = '<span></span>';
            b.addEventListener('click', () => {
                const v = b.getAttribute('data-v');
                if (v) go(Number(v));
            });
            sl.appendChild(b);
            slots.push(b);
        }

        pv.addEventListener('click', () => go(curPage - 1));
        nx.addEventListener('click', () => go(curPage + 1));
        built = true;
    }

    function paint(back) {
        const win = getWindow(curPage, totalPages);
        win.forEach((v, k) => {
            const b = slots[k];
            const old = b.getAttribute('data-v');
            b.classList.toggle('is-dots', v === '');
            if (v === '') {
                b.setAttribute('aria-hidden', 'true');
                b.tabIndex = -1;
                b.removeAttribute('aria-label');
            } else {
                b.removeAttribute('aria-hidden');
                b.tabIndex = 0;
                b.setAttribute('aria-label', `Page ${v}`);
            }
            if (v === curPage) b.setAttribute('aria-current', 'page');
            else b.removeAttribute('aria-current');

            if (old === String(v)) return;
            b.setAttribute('data-v', String(v));
            const txt = v === '' ? '…' : String(v);

            if (old === null) {
                b.firstChild.textContent = txt;
                return;
            }
            b.querySelectorAll('.is-out').forEach((s) => s.remove());
            const prevSpan = b.querySelector('span');
            const nextSpan = document.createElement('span');
            nextSpan.textContent = txt;
            nextSpan.className = 'is-in';
            b.classList.toggle('is-back', !!back);
            if (prevSpan) prevSpan.className = 'is-out';
            b.appendChild(nextSpan);
            setTimeout(() => {
                if (prevSpan && prevSpan.isConnected) prevSpan.remove();
            }, 320);
        });

        const at = Math.max(0, win.indexOf(curPage));
        pill.style.setProperty('--x', `${at * 34}px`);
        pv.disabled = curPage <= 1;
        nx.disabled = curPage >= totalPages;
    }

    function go(nextPage) {
        const clamped = Math.max(1, Math.min(totalPages, nextPage));
        if (clamped === curPage) return;
        const back = clamped < curPage;
        curPage = clamped;
        pill.classList.remove('is-sq');
        void pill.offsetWidth;
        pill.classList.add('is-sq');
        paint(back);
        onPageChange(curPage);
    }

    return {
        update(page, total) {
            const container = document.getElementById(containerId);
            if (!container) return;
            totalPages = Math.max(1, total);
            curPage = Math.max(1, Math.min(totalPages, page));

            if (totalPages <= 1) {
                container.classList.add('hidden');
                return;
            }

            container.classList.remove('hidden');
            const slotCount = Math.min(7, totalPages);
            ensureBuilt(container, slotCount);
            paint(false);
        },
    };
}

let boxesPaginator = null;
let questionsPaginator = null;
let listPaginator = null;
let searchPaginator = null;

function renderDashboard(errorMessage = '') {
    const total = state.items.length;

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-boxes').textContent = state.boxes.length;

    const grid = document.getElementById('boxes-grid');
    grid.classList.toggle('is-list-layout', state.boxesLayout === 'list');
    grid.innerHTML = '';

    const sortedBoxes = getSortedBoxes();

    if (sortedBoxes.length === 0) {
        grid.innerHTML = `
      <div class="empty-state glass-panel" style="grid-column: 1 / -1;">
        ${escapeHtml(errorMessage || 'No speaking data found in speaking.xls.')}
      </div>`;
        if (boxesPaginator) boxesPaginator.update(1, 1);
        return;
    }

    const boxesPerPage = getBoxesPageSize();
    const totalPages = Math.ceil(sortedBoxes.length / boxesPerPage);
    if (state.boxesPage > totalPages) state.boxesPage = totalPages;
    const startIdx = (state.boxesPage - 1) * boxesPerPage;
    const pageBoxes = sortedBoxes.slice(startIdx, startIdx + boxesPerPage);

    const frag = document.createDocumentFragment();
    for (const box of pageBoxes) {
        const topicImg = TOPIC_IMAGE_MAP[box.shortLabel] || 'assets/images/speaking.jpg';
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'date-box is-minimal-box is-topic-visual';
        card.innerHTML = `
      <div class="topic-box-media">
        <img src="${escapeHtml(topicImg)}" alt="${escapeHtml(box.shortLabel)}" loading="lazy" />
      </div>
      <div class="topic-box-content">
        <div class="box-date-short is-topic-title">${escapeHtml(box.shortLabel)}</div>
        <div class="topic-list-meta">${box.items.length} questions · Parts 1–3</div>
      </div>
      <span class="topic-list-arrow" aria-hidden="true">
        <i class="fa-solid fa-chevron-right"></i>
      </span>
    `;

        card.addEventListener('click', () => openStudyBox(box.dateKey));
        frag.appendChild(card);
    }
    grid.appendChild(frag);

    if (boxesPaginator) boxesPaginator.update(state.boxesPage, totalPages);
}

function switchBoxesLayout(nextLayout) {
    if (nextLayout === state.boxesLayout) return;
    const grid = document.getElementById('boxes-grid');
    const toggle = document.getElementById('view-morph-toggle');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (toggle) {
        toggle.classList.toggle('is-list', nextLayout === 'list');
        toggle.querySelectorAll('.view-morph-btn').forEach((btn) => {
            const active = btn.dataset.layout === nextLayout;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', String(active));
        });
    }

    if (!grid) {
        state.boxesLayout = nextLayout;
        return;
    }

    const cards = Array.from(grid.querySelectorAll('.date-box'));
    const firstCards = cards.map((el) => el.getBoundingClientRect());
    const firstMedia = cards.map((el) => {
        const m = el.querySelector('.topic-box-media');
        return m ? m.getBoundingClientRect() : null;
    });

    state.boxesLayout = nextLayout;
    grid.classList.toggle('is-list-layout', nextLayout === 'list');

    if (reducedMotion || cards.length === 0) return;

    const lastCards = cards.map((el) => el.getBoundingClientRect());
    const lastMedia = cards.map((el) => {
        const m = el.querySelector('.topic-box-media');
        return m ? m.getBoundingClientRect() : null;
    });

    const timing = { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' };

    cards.forEach((card, i) => {
        const f = firstCards[i];
        const l = lastCards[i];
        if (f && l && l.width > 0 && l.height > 0 && card.animate) {
            const dx = f.left - l.left;
            const dy = f.top - l.top;
            const sx = f.width / l.width;
            const sy = f.height / l.height;
            card.style.transformOrigin = '0 0';
            card.animate(
                [
                    { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
                    { transform: 'translate(0, 0) scale(1, 1)' },
                ],
                timing
            );
        }

        const fm = firstMedia[i];
        const lm = lastMedia[i];
        const mediaEl = card.querySelector('.topic-box-media');
        if (mediaEl && fm && lm && lm.width > 0 && lm.height > 0 && mediaEl.animate) {
            const mdx = fm.left - lm.left;
            const mdy = fm.top - lm.top;
            const msx = fm.width / lm.width;
            const msy = fm.height / lm.height;
            mediaEl.style.transformOrigin = '0 0';
            mediaEl.animate(
                [
                    { transform: `translate(${mdx}px, ${mdy}px) scale(${msx}, ${msy})` },
                    { transform: 'translate(0, 0) scale(1, 1)' },
                ],
                timing
            );
        }
    });
}

function filterItemsByQuery(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return state.items.filter((it) => it._searchText.includes(q));
}

function handleGlobalSearch(query, resetPage = true) {
    const q = query.trim();
    const toolbar = document.getElementById('boxes-toolbar');
    const grid = document.getElementById('boxes-grid');
    const boxesPg = document.getElementById('boxes-pagination');
    const resultsEl = document.getElementById('global-search-results');

    state.lastSearchQuery = query;
    if (resetPage) state.searchPage = 1;

    if (q && (state.activeBoxKey || state.settingsOpen)) {
        navigateToDashboard(true);
    }

    if (!q) {
        if (toolbar) toolbar.classList.remove('hidden');
        grid.classList.remove('hidden');
        if (boxesPg && Math.ceil(state.boxes.length / getBoxesPageSize()) > 1) {
            boxesPg.classList.remove('hidden');
        }
        resultsEl.classList.add('hidden');
        resultsEl.innerHTML = '';
        if (searchPaginator) searchPaginator.update(1, 1);
        return;
    }

    const matched = filterItemsByQuery(q);

    if (toolbar) toolbar.classList.add('hidden');
    grid.classList.add('hidden');
    if (boxesPg) boxesPg.classList.add('hidden');
    resultsEl.classList.remove('hidden');

    if (matched.length === 0) {
        resultsEl.innerHTML = `<div class="empty-state glass-panel">No questions or phrases matched "${escapeHtml(query)}".</div>`;
        if (searchPaginator) searchPaginator.update(1, 1);
        return;
    }

    const totalPages = Math.ceil(matched.length / PAGE_SIZE.SEARCH);
    if (state.searchPage > totalPages) state.searchPage = totalPages;
    const startIdx = (state.searchPage - 1) * PAGE_SIZE.SEARCH;
    const pageMatched = matched.slice(startIdx, startIdx + PAGE_SIZE.SEARCH);

    resultsEl.innerHTML = pageMatched
        .map((it) => {
            const chips = renderPhrasePairsHtml(it.phrasePairs, true);

            return `
      <div class="vocab-row glass-panel">
        <div>
          <div class="vocab-row-head">
            <span class="vocab-row-term">${escapeHtml(it.question)}</span>
            <span class="study-date-badge" style="margin:0;cursor:pointer;" data-jump-box="${escapeHtml(it.topic)}">${escapeHtml(it.topic)}</span>
          </div>
          <div class="vocab-row-example">${highlightTermsInSentence(it.sample, it.highlightTerms)}</div>
          ${chips}
        </div>
        <div class="vocab-row-actions">
          <button class="glass-icon-btn" data-search-speak="${escapeHtml(it.question)}" type="button" aria-label="Listen">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
            </svg>
          </button>
        </div>
      </div>`;
        })
        .join('');

    resultsEl.querySelectorAll('[data-jump-box]').forEach((badge) => {
        badge.addEventListener('click', () => {
            emit('search:close', { clearQuery: true });
            openStudyBox(badge.dataset.jumpBox);
        });
    });

    resultsEl.querySelectorAll('[data-search-speak]').forEach((btn) => {
        btn.addEventListener('click', () => speakText(btn.dataset.searchSpeak));
    });

    if (searchPaginator) searchPaginator.update(state.searchPage, totalPages);
}

/* ==========================================================================
   4. THEME, SETTINGS & STUDY WORKSPACE
   ========================================================================== */

function applyTheme(theme) {
    const isDark = theme === 'dark';
    state.theme = isDark ? 'dark' : 'light';

    if (isDark) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');

    try {
        localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
    } catch { }

    const btn = document.getElementById('btn-theme-toggle');
    const descEl = document.getElementById('theme-status-desc');
    if (btn) btn.setAttribute('aria-checked', String(isDark));
    if (descEl) descEl.textContent = isDark ? 'Dark Mode' : 'Light Mode';
}

function initTheme() {
    let saved = 'light';
    try {
        saved = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
    } catch {
        saved = 'light';
    }
    applyTheme(saved);
}

function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
}

function getActiveBox() {
    return state.boxes.find((b) => b.dateKey === state.activeBoxKey) || null;
}

function openSettings() {
    clearTimeout(state.fcAdvanceTimer);
    if (readAloud) readAloud.stop();
    emit('search:close', { clearQuery: true });

    state.activeBoxKey = null;
    state.settingsOpen = true;

    document.getElementById('view-dashboard').classList.add('hidden');
    document.getElementById('view-study').classList.add('hidden');
    document.getElementById('view-settings').classList.remove('hidden');
    document.getElementById('btn-back').classList.remove('hidden');

    emit('view:settings');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openStudyBox(topicKey) {
    clearTimeout(state.fcAdvanceTimer);
    if (readAloud) readAloud.stop();
    emit('search:close', { clearQuery: true });

    state.activeBoxKey = topicKey;
    state.settingsOpen = false;
    state.questionsPage = 1;
    state.openQuestionIdx = -1;
    state.openKeysIdx = -1;
    state.fcIndex = 0;
    state.fcFlipped = false;
    state.listFilter = 'all';
    state.listPage = 1;

    document.querySelectorAll('.filter-pill').forEach((p) => {
        p.classList.toggle('active', p.dataset.filter === 'all');
    });

    document.getElementById('view-dashboard').classList.add('hidden');
    document.getElementById('view-settings').classList.add('hidden');
    document.getElementById('view-study').classList.remove('hidden');
    document.getElementById('btn-back').classList.remove('hidden');

    renderStudyHeader();
    switchStudyMode('flashcard');
    emit('view:study', { dateKey: topicKey });
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navigateToDashboard(keepSearch = false) {
    clearTimeout(state.fcAdvanceTimer);
    if (readAloud) readAloud.stop();
    state.activeBoxKey = null;
    state.settingsOpen = false;

    document.getElementById('view-study').classList.add('hidden');
    document.getElementById('view-settings').classList.add('hidden');
    document.getElementById('view-dashboard').classList.remove('hidden');
    document.getElementById('btn-back').classList.add('hidden');

    renderDashboard();
    emit('view:dashboard', { keepSearch });

    if (!keepSearch) {
        emit('search:close', { clearQuery: true });
    }
}

function switchStudyMode(mode) {
    clearTimeout(state.fcAdvanceTimer);
    if (readAloud) readAloud.stop();
    state.studyMode = mode;

    const modes = ['flashcard', 'list', 'context'];
    const index = Math.max(0, modes.indexOf(mode));

    modes.forEach((m) => {
        document.getElementById(`mode-${m}`).classList.toggle('hidden', m !== mode);
    });

    if (mode === 'flashcard') renderFlashcard();
    if (mode === 'list') renderVocabList();
    if (mode === 'context') startContextQuiz();

    emit('mode:change', { mode, index });
}

function renderStudyHeader() {
    const box = getActiveBox();
    if (!box) return;
    document.getElementById('study-date-label').textContent = 'TOPIC';
    document.getElementById('study-box-title').textContent = box.fullLabel;
    document.getElementById('study-box-meta').textContent = `${box.items.length} questions`;
}

function renderStudyView() {
    renderStudyHeader();
    if (state.studyMode === 'flashcard') renderFlashcard();
    if (state.studyMode === 'list') renderVocabList();
}

/* ---------- READ-ALOUD & WORD-BY-WORD RUNNING TEXT ---------- */
function createReadAloudController() {
    let root = null;
    let playBtn = null;
    let timeEl = null;
    let textEl = null;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let words = [];
    let fullText = '';
    let totalMs = 0;
    let t = 0;
    let playing = false;
    let lastTs = 0;
    let rafId = 0;
    let curWord = -2;

    function fmt(ms) {
        const s = Math.max(0, Math.floor(ms / 1000));
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }

    function paint() {
        if (!playBtn || !timeEl) return;
        let nowIdx = -1;

        words.forEach((w, k) => {
            let p = totalMs > 0 ? Math.max(0, Math.min(1, (t - w.start) / w.dur)) : 0;
            if (reducedMotion && p > 0) p = 1;
            if (t >= w.start && t < w.start + w.dur) nowIdx = k;
            w.el.classList.toggle('is-done', p >= 1);
            if (p > 0 && p < 1) w.el.style.setProperty('--ra-p', p.toFixed(3));
            else w.el.style.removeProperty('--ra-p');
        });

        if (nowIdx !== curWord) {
            if (curWord >= 0 && words[curWord]) words[curWord].el.classList.remove('is-now');
            if (nowIdx >= 0 && playing) words[nowIdx].el.classList.add('is-now');
            curWord = nowIdx;
        }

        const ratio = totalMs > 0 ? Math.min(1, t / totalMs) : 0;
        playBtn.style.setProperty('--ra-t', ratio.toFixed(4));
        timeEl.textContent = `${fmt(t >= totalMs ? totalMs + 999 : t)} / ${fmt(totalMs + 999)}`;
    }

    function stopSpeech() {
        if (window.IELTSSnapVoice) {
            window.IELTSSnapVoice.stop();
        } else if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
    }

    function setPlaying(on, fromWordIndex = null) {
        if (!words.length) return;
        playing = on;
        if (root) {
            root.classList.toggle('is-play', on);
            if (on) root.classList.add('is-active');
        }
        if (playBtn) playBtn.setAttribute('aria-label', on ? 'Pause' : 'Read sample aloud');
        cancelAnimationFrame(rafId);

        if (!on) {
            stopSpeech();
            if (curWord >= 0 && words[curWord]) {
                words[curWord].el.classList.remove('is-now');
                curWord = -2;
            }
            return;
        }

        const startIdx = fromWordIndex !== null
            ? fromWordIndex
            : Math.max(0, words.findIndex((w) => t < w.start + w.dur));
        const speakSlice = words.slice(startIdx).map((w) => w.raw).join('');

        const Voice = window.IELTSSnapVoice;
        const rateScale = (Voice ? Voice.getRate() : 0.95) / 0.95;
        let hasLiveSpeech = false;

        const handleWordBoundary = (charIndex, name) => {
            if (!playing || (name && name !== 'word')) return;
            let acc = 0;
            for (let k = startIdx; k < words.length; k++) {
                if (charIndex >= acc && charIndex < acc + words[k].raw.length) {
                    t = words[k].start;
                    break;
                }
                acc += words[k].raw.length;
            }
        };

        const finishPlayback = () => {
            if (!playing) return;
            t = totalMs;
            paint();
            setPlaying(false);
        };

        if (Voice && Voice.isSupported() && speakSlice.trim()) {
            hasLiveSpeech = Voice.speakPassage(speakSlice, {
                onBoundary: ({ charIndex, name }) => handleWordBoundary(charIndex, name),
                onEnd: finishPlayback,
                onStop: () => {
                    if (playing) setPlaying(false);
                },
                onError: finishPlayback,
            });
        } else if ('speechSynthesis' in window && speakSlice.trim()) {
            stopSpeech();
            hasLiveSpeech = true;
            const utter = new SpeechSynthesisUtterance(speakSlice);
            utter.lang = 'en-GB';
            utter.rate = 0.95;
            utter.onboundary = (ev) => handleWordBoundary(ev.charIndex, ev.name);
            utter.onend = finishPlayback;
            window.speechSynthesis.speak(utter);
        }

        lastTs = performance.now();
        const tick = (nowTs) => {
            if (!playing) return;
            t += (nowTs - lastTs) * rateScale;
            lastTs = nowTs;
            if (t >= totalMs) {
                if (hasLiveSpeech) {
                    t = totalMs * 0.985;
                    paint();
                    rafId = requestAnimationFrame(tick);
                    return;
                }
                t = totalMs;
                paint();
                setPlaying(false);
                return;
            }
            paint();
            rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
    }

    function load(sentence, highlightTerms = [], targetRoot = null) {
        setPlaying(false);
        if (targetRoot) {
            root = targetRoot;
            playBtn = root.querySelector('.ra-play-btn');
            timeEl = root.querySelector('.ra-time');
            textEl = root.querySelector('.ra-text');
            if (playBtn && !playBtn.dataset.raBound) {
                playBtn.dataset.raBound = '1';
                playBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (!playing && t >= totalMs) {
                        t = 0;
                        paint();
                    }
                    setPlaying(!playing);
                });
            }
            if (textEl && !textEl.dataset.raBound) {
                textEl.dataset.raBound = '1';
                textEl.addEventListener('click', (e) => {
                    const target = e.target.closest('.ra-w');
                    if (!target) return;
                    e.stopPropagation();
                    const idx = words.findIndex((w) => w.el === target);
                    if (idx < 0) return;
                    t = words[idx].start;
                    curWord = -2;
                    if (root) root.classList.add('is-active');
                    paint();
                    setPlaying(true, idx);
                });
            }
        }
        words = [];
        fullText = sentence || '';
        totalMs = 0;
        t = 0;
        curWord = -2;

        if (root) root.classList.remove('is-active', 'is-play');
        if (!textEl) return;

        if (!fullText.trim()) {
            textEl.innerHTML = '<span class="muted-text">No sample answer yet</span>';
            if (playBtn) playBtn.classList.add('hidden');
            if (timeEl) timeEl.textContent = '';
            return;
        }

        if (playBtn) playBtn.classList.remove('hidden');

        const targetRanges = [];
        highlightTerms.filter(Boolean).forEach((term) => {
            const rx = buildTermRegex(term);
            let m;
            while ((m = rx.exec(fullText)) !== null) {
                targetRanges.push([m.index, m.index + m[0].length]);
            }
        });

        const parts = fullText.trim().split(/(\s+)/);
        textEl.textContent = '';
        let cursor = 0;
        let at = 0;

        for (let i = 0; i < parts.length; i += 2) {
            const w = parts[i];
            const sp = parts[i + 1] || '';
            const raw = w + sp;
            const span = document.createElement('span');
            span.className = 'ra-w';
            span.textContent = raw;

            const wStart = fullText.indexOf(w, cursor);
            const wEnd = wStart >= 0 ? wStart + w.length : cursor + w.length;
            cursor = wEnd;

            const inTarget = targetRanges.some(([rs, re]) => wStart < re && wEnd > rs);
            if (inTarget) span.classList.add('is-target');

            textEl.appendChild(span);

            const letters = (w.match(/[A-Za-z0-9]/g) || []).length;
            const dur = 165 + 42 * letters;
            const gap = /[.!?]$/.test(w) ? 340 : /[,;:]$/.test(w) ? 160 : 0;
            words.push({ el: span, raw, start: at, dur });
            at += dur + gap;
        }

        totalMs = Math.max(400, at);
        paint();
    }

    return {
        load,
        stop: () => setPlaying(false),
    };
}

let readAloud = null;

/* ---------- CHẾ ĐỘ 1: ACCORDION CÂU HỎI (LUCIAN #424 · Q1..QN -> SAMPLE -> KEYS) ---------- */
function buildQuestionBodyHtml(item, idx) {
    const isKeysOpen = state.openKeysIdx === idx;
    const keysHtml = item.phrasePairs.length > 0
        ? `
        <div class="sp-keys-section${isKeysOpen ? ' is-open' : ''}">
          <button type="button" class="sp-keys-toggle" aria-expanded="${isKeysOpen}">
            <span>Key Phrases &amp; Meanings (${item.phrasePairs.length})</span>
            <i class="fa-solid fa-chevron-down sp-keys-chevron" aria-hidden="true"></i>
          </button>
          <div class="sp-keys-collapse${isKeysOpen ? ' is-open' : ''}">
            <div class="sp-keys-inner">
              ${renderPhrasePairsHtml(item.phrasePairs, false)}
            </div>
          </div>
        </div>`
        : '';

    return `
      <div class="sp-sample-box" id="sp-ra-root-${idx}">
        <div class="ra-header">
          <span class="detail-label">Sample Answer</span>
          <div class="ra-controls">
            <span class="ra-time" aria-hidden="true">0:00 / 0:00</span>
            <button type="button" class="ra-play-btn" aria-label="Read sample aloud" title="Listen &amp; follow words">
              <svg class="ra-ring" viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="20" />
              </svg>
              <span class="ra-ic" aria-hidden="true"><i></i><i></i></span>
            </button>
          </div>
        </div>
        <p class="example-display ra-text"></p>
      </div>
      ${keysHtml}
    `;
}

function renderFlashcard() {
    const box = getActiveBox();
    const container = document.getElementById('sp-question-accordion');
    if (!container) return;

    if (!box || box.items.length === 0) {
        container.innerHTML = '<div class="empty-state glass-panel">No questions found in this topic.</div>';
        if (questionsPaginator) questionsPaginator.update(1, 1);
        return;
    }

    if (readAloud) readAloud.stop();

    const totalPages = Math.ceil(box.items.length / PAGE_SIZE.QUESTIONS);
    if (state.questionsPage > totalPages) state.questionsPage = totalPages;
    const startIdx = (state.questionsPage - 1) * PAGE_SIZE.QUESTIONS;
    const pageItems = box.items.slice(startIdx, startIdx + PAGE_SIZE.QUESTIONS);

    container.innerHTML = pageItems
        .map((item, localIdx) => {
            const idx = startIdx + localIdx;
            const isOpen = state.openQuestionIdx === idx;

            return `
        <article class="sp-q-item glass-panel${isOpen ? ' is-open' : ''}" data-q-idx="${idx}">
          <button type="button" class="sp-q-head" aria-expanded="${isOpen}">
            <span class="sp-q-badge">Q${idx + 1}</span>
            <span class="sp-q-title">${escapeHtml(item.question)}</span>
            <i class="sp-pm" aria-hidden="true"></i>
          </button>
          <div class="sp-q-collapse${isOpen ? ' is-open' : ''}">
            <div class="sp-q-body">
              <div class="sp-q-body-inner">${isOpen ? buildQuestionBodyHtml(item, idx) : ''}</div>
            </div>
          </div>
        </article>
      `;
        })
        .join('');

    if (state.openQuestionIdx >= startIdx && state.openQuestionIdx < startIdx + pageItems.length && box.items[state.openQuestionIdx]) {
        const activeItem = box.items[state.openQuestionIdx];
        const raRoot = document.getElementById(`sp-ra-root-${state.openQuestionIdx}`);
        if (readAloud && raRoot) {
            readAloud.load(activeItem.sample, activeItem.highlightTerms, raRoot);
        }
    }

    if (questionsPaginator) questionsPaginator.update(state.questionsPage, totalPages);
}

function toggleQuestionAccordion(idx) {
    const box = getActiveBox();
    const container = document.getElementById('sp-question-accordion');
    if (!box || !container || !box.items[idx]) return;

    const prevIdx = state.openQuestionIdx;
    if (readAloud) readAloud.stop();

    if (prevIdx === idx) {
        state.openQuestionIdx = -1;
        state.openKeysIdx = -1;
    } else {
        state.openQuestionIdx = idx;
        state.openKeysIdx = -1;
    }

    container.querySelectorAll('.sp-q-item').forEach((cardEl) => {
        const qIdx = Number(cardEl.dataset.qIdx);
        const shouldOpen = qIdx === state.openQuestionIdx;
        const headBtn = cardEl.querySelector('.sp-q-head');
        const collapseEl = cardEl.querySelector('.sp-q-collapse');
        const bodyInner = cardEl.querySelector('.sp-q-body-inner');

        cardEl.classList.toggle('is-open', shouldOpen);
        if (headBtn) headBtn.setAttribute('aria-expanded', String(shouldOpen));
        if (collapseEl) collapseEl.classList.toggle('is-open', shouldOpen);

        if (shouldOpen && bodyInner && !bodyInner.firstElementChild) {
            const item = box.items[qIdx];
            bodyInner.innerHTML = buildQuestionBodyHtml(item, qIdx);
            const raRoot = document.getElementById(`sp-ra-root-${qIdx}`);
            if (readAloud && raRoot) {
                readAloud.load(item.sample, item.highlightTerms, raRoot);
            }
        } else if (!shouldOpen && bodyInner) {
            bodyInner.innerHTML = '';
        }
    });
}

function flipFlashcard() {
    if (state.openQuestionIdx >= 0) toggleQuestionAccordion(state.openQuestionIdx);
}

function stepFlashcard(delta) {
    const box = getActiveBox();
    if (!box || !box.items.length) return;
    const base = state.openQuestionIdx >= 0 ? state.openQuestionIdx : 0;
    const nextIdx = (base + delta + box.items.length) % box.items.length;
    toggleQuestionAccordion(nextIdx);
}

function markCurrentFlashcard() {
    // Progress & mastery removed on Speaking
}

/* ---------- CHẾ ĐỘ 2: DANH SÁCH SPEAKING ---------- */
function renderVocabList() {
    const box = getActiveBox();
    if (!box) return;

    const container = document.getElementById('vocab-list-container');
    container.classList.toggle('blur-mode', state.blurMeaning);

    const filtered = box.items;

    if (filtered.length === 0) {
        container.innerHTML = `<div class="empty-state glass-panel">No questions match this filter.</div>`;
        if (listPaginator) listPaginator.update(1, 1);
        return;
    }

    const totalPages = Math.ceil(filtered.length / PAGE_SIZE.LIST);
    if (state.listPage > totalPages) state.listPage = totalPages;
    const startIdx = (state.listPage - 1) * PAGE_SIZE.LIST;
    const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE.LIST);

    container.innerHTML = pageItems
        .map((item) => {
            const chipsHtml = renderPhrasePairsHtml(item.phrasePairs, true);

            return `
        <article class="vocab-row glass-panel">
          <div>
            <div class="vocab-row-head">
              <span class="vocab-row-term">${escapeHtml(item.question)}</span>
            </div>
            <div class="vocab-row-meaning" title="Click to show/hide sample answer">${highlightTermsInSentence(item.sample, item.highlightTerms)}</div>
            ${chipsHtml}
          </div>
          <div class="vocab-row-actions">
            <button class="glass-icon-btn" data-speak="${escapeHtml(item.sample)}" type="button" aria-label="Listen sample">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
              </svg>
            </button>
          </div>
        </article>`;
        })
        .join('');

    container.querySelectorAll('[data-speak]').forEach((btn) => {
        btn.addEventListener('click', () => speakText(btn.dataset.speak));
    });

    container.querySelectorAll('.vocab-row-meaning').forEach((el) => {
        el.addEventListener('click', () => el.classList.toggle('revealed'));
    });

    if (listPaginator) listPaginator.update(state.listPage, totalPages);
}

/* ---------- CHẾ ĐỘ 3: PHRASES DRILL (ĐIỀN CỤM TỪ SPEAKING) ---------- */
function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function startContextQuiz() {
    const box = getActiveBox();
    if (!box) return;

    const quizItems = [];
    for (const item of box.items) {
        const target = item.highlightTerms[0] || item.notices[0];
        if (!target || !item.sample) continue;
        const idx = item.notices.findIndex((n) => n.toLowerCase() === target.toLowerCase());
        const targetMeaning = idx >= 0 ? item.meanings[idx] : item.meanings[0] || '';
        quizItems.push({
            question: item.question,
            sample: item.sample,
            target,
            targetMeaning,
        });
    }

    state.quiz = {
        questions: shuffleArray(quizItems),
        current: 0,
        score: 0,
        answered: false,
    };

    renderContextQuestion();
}

function renderContextQuestion() {
    const qState = state.quiz;
    const sentenceEl = document.getElementById('quiz-sentence');
    const hintEl = document.getElementById('quiz-hint');
    const optionsEl = document.getElementById('quiz-options');
    const feedbackEl = document.getElementById('quiz-feedback');
    const nextBtn = document.getElementById('quiz-next');

    if (feedbackEl) feedbackEl.textContent = '';
    nextBtn.classList.add('hidden');
    qState.answered = false;

    if (qState.questions.length === 0) {
        document.getElementById('quiz-progress').textContent = '0 / 0';
        sentenceEl.textContent = 'No highlighted expressions in this topic to generate a drill.';
        hintEl.textContent = '';
        optionsEl.innerHTML = '';
        return;
    }

    if (qState.current >= qState.questions.length) {
        document.getElementById('quiz-progress').textContent = 'Completed';
        document.getElementById('quiz-score').textContent = `Correct: ${qState.score}/${qState.questions.length}`;
        sentenceEl.innerHTML = `You completed the speaking phrase drill with <strong>${qState.score}/${qState.questions.length}</strong> correct answers.`;
        hintEl.textContent = 'Active recall of high-band collocations helps you speak naturally and fluently.';
        optionsEl.innerHTML = '';
        nextBtn.textContent = 'Start New Round';
        nextBtn.classList.remove('hidden');
        return;
    }

    const qItem = qState.questions[qState.current];
    document.getElementById('quiz-progress').textContent = `Question ${qState.current + 1} / ${qState.questions.length}`;
    document.getElementById('quiz-score').textContent = `Correct: ${qState.score}`;

    const safeSample = escapeHtml(qItem.sample);
    const safeTarget = escapeHtml(qItem.target);
    const replaced = safeSample.replace(
        buildTermRegex(safeTarget),
        '<span class="quiz-blank">________</span>'
    );

    sentenceEl.innerHTML = replaced !== safeSample
        ? `<div class="quiz-q-prompt">${escapeHtml(qItem.question)}</div>${replaced}`
        : `<div class="quiz-q-prompt">${escapeHtml(qItem.question)}</div>${safeSample}`;

    hintEl.textContent = qItem.targetMeaning ? `Hint: ${qItem.targetMeaning}` : '';

    const allPhrases = Array.from(
        new Set(
            state.items.flatMap((it) => it.notices).filter((p) => p && p.toLowerCase() !== qItem.target.toLowerCase())
        )
    );
    const distractors = shuffleArray(allPhrases).slice(0, 3);
    const choices = shuffleArray([qItem.target, ...distractors]);

    optionsEl.innerHTML = choices
        .map((choice) => `<button type="button" class="quiz-option" data-choice="${escapeHtml(choice)}">${escapeHtml(choice)}</button>`)
        .join('');

    optionsEl.querySelectorAll('.quiz-option').forEach((btn) => {
        btn.addEventListener('click', () => handleQuizAnswer(btn, qItem));
    });
}

function handleQuizAnswer(selectedBtn, qItem) {
    if (state.quiz.answered) return;
    state.quiz.answered = true;

    const isCorrect = selectedBtn.dataset.choice === qItem.target;
    document.querySelectorAll('.quiz-option').forEach((b) => {
        b.disabled = true;
        if (b.dataset.choice === qItem.target) b.classList.add('correct');
    });

    const feedbackEl = document.getElementById('quiz-feedback');
    if (feedbackEl) feedbackEl.textContent = '';

    if (isCorrect) {
        state.quiz.score++;
        document.getElementById('quiz-score').textContent = `Correct: ${state.quiz.score}`;
    } else {
        selectedBtn.classList.add('wrong');
    }

    document.querySelectorAll('.quiz-blank').forEach((blank) => {
        blank.textContent = qItem.target;
    });

    const nextBtn = document.getElementById('quiz-next');
    nextBtn.textContent = state.quiz.current + 1 >= state.quiz.questions.length ? 'View Results' : 'Next';
    nextBtn.classList.remove('hidden');
}

/* ==========================================================================
   5. TIỆN ÍCH CHUNG
   ========================================================================== */

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildTermRegex(term) {
    return new RegExp(escapeRegExp(term.trim()), 'gi');
}

function renderPhrasePairsHtml(phrasePairs, compact = false) {
    if (!phrasePairs || !phrasePairs.length) return '';
    const rows = phrasePairs
        .map((p) => {
            const phraseHtml = `<span class="pm-phrase">${escapeHtml(p.phrase)}</span>`;
            const meaningHtml = p.meaning
                ? `<span class="pm-sep" aria-hidden="true">→</span><span class="pm-meaning">${escapeHtml(p.meaning)}</span>`
                : '';
            return `<div class="phrase-meaning-item">${phraseHtml}${meaningHtml}</div>`;
        })
        .join('');
    return `<div class="phrase-meaning-list${compact ? ' is-compact' : ''}">${rows}</div>`;
}

function highlightTermsInSentence(sentence, terms) {
    if (!sentence) return '';
    let html = escapeHtml(sentence);
    const list = (terms || []).filter(Boolean).sort((a, b) => b.length - a.length);
    for (const term of list) {
        const safeTerm = escapeHtml(term);
        html = html.replace(buildTermRegex(safeTerm), (match) => `<span class="highlight-term">${match}</span>`);
    }
    return html;
}

function speakText(text) {
    if (window.IELTSSnapVoice) {
        window.IELTSSnapVoice.speakTerm(text);
        return;
    }
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-GB';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
}

let toastTimer;
function showToast(message) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('visible'), 3000);
}

/* ==========================================================================
   6. XUẤT API CHUNG CHO UI-DESKTOP.JS & UI-MOBILE.JS
   ========================================================================== */

window.LexiconApp = {
    state,
    on,
    emit,
    getActiveBox,
    openStudyBox,
    openSettings,
    applyTheme,
    toggleTheme,
    navigateToDashboard,
    switchStudyMode,
    handleGlobalSearch,
    flipFlashcard,
    stepFlashcard,
    markCurrentFlashcard,
    speakText,
    showToast,
};

/* ==========================================================================
   7. KHỞI TẠO SỰ KIỆN LÕI
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    initTheme();

    boxesPaginator = createPaginationController('boxes-pagination', (page) => {
        state.boxesPage = page;
        renderDashboard();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    questionsPaginator = createPaginationController('sp-questions-pagination', (page) => {
        state.questionsPage = page;
        state.openQuestionIdx = -1;
        state.openKeysIdx = -1;
        renderFlashcard();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    listPaginator = createPaginationController('list-pagination', (page) => {
        state.listPage = page;
        renderVocabList();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    searchPaginator = createPaginationController('search-pagination', (page) => {
        state.searchPage = page;
        handleGlobalSearch(state.lastSearchQuery, false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    readAloud = createReadAloudController();
    initData();

    const themeToggleBtn = document.getElementById('btn-theme-toggle');
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', toggleTheme);
    }

    // Search + Autocomplete Dropdown
    const searchAnchor = document.getElementById('search-anchor');
    const searchInput = document.getElementById('global-search');
    const acDrop = document.getElementById('search-autocomplete');
    const acPill = document.getElementById('search-ac-pill');
    const acList = document.getElementById('search-ac-list');
    let acItems = [];
    let acIndex = -1;

    function highlightMatch(str, q) {
        const idx = str.toLowerCase().indexOf(q.toLowerCase());
        if (idx < 0) return escapeHtml(str);
        return (
            escapeHtml(str.slice(0, idx)) +
            '<mark>' +
            escapeHtml(str.slice(idx, idx + q.length)) +
            '</mark>' +
            escapeHtml(str.slice(idx + q.length))
        );
    }

    function setAcOpen(open) {
        searchAnchor.classList.toggle('is-ac-open', open);
        searchInput.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (!open) searchInput.removeAttribute('aria-activedescendant');
    }

    function paintAc(jump = false) {
        acList.querySelectorAll('.ac-item').forEach((el, i) => {
            el.setAttribute('aria-selected', i === acIndex ? 'true' : 'false');
        });
        if (jump) {
            acPill.style.transition = 'none';
            void acPill.offsetWidth;
        }
        acPill.style.setProperty('--py', `${Math.max(0, acIndex) * 42}px`);
        acPill.style.setProperty('--po', acIndex >= 0 ? '1' : '0');
        if (jump) {
            void acPill.offsetWidth;
            acPill.style.transition = '';
        }
        if (acIndex >= 0) searchInput.setAttribute('aria-activedescendant', `ac-opt-${acIndex}`);
        else searchInput.removeAttribute('aria-activedescendant');
    }

    function renderAutocomplete() {
        const q = searchInput.value.trim();
        if (!q || !state.searchOpen) {
            acItems = [];
            setAcOpen(false);
            return;
        }

        const qLower = q.toLowerCase();
        acItems = filterItemsByQuery(q)
            .sort((a, b) => {
                const aStart = a.question.toLowerCase().startsWith(qLower) ? 0 : 1;
                const bStart = b.question.toLowerCase().startsWith(qLower) ? 0 : 1;
                return aStart - bStart;
            })
            .slice(0, 5);

        acList.innerHTML = acItems.length
            ? acItems
                .map(
                    (it, i) => `
                  <div class="ac-item" role="option" id="ac-opt-${i}" aria-selected="false" style="--i:${i}">
                    <span class="ac-ic" aria-hidden="true">Q</span>
                    <span class="ac-text">${highlightMatch(it.question, q)}</span>
                    <span class="ac-meta">${escapeHtml(it.topic)}</span>
                    <span class="ac-enter" aria-hidden="true">↵</span>
                  </div>`
                )
                .join('')
            : '<div class="ac-empty">No matching questions</div>';

        const wasOpen = searchAnchor.classList.contains('is-ac-open');
        setAcOpen(true);
        if (!wasOpen) {
            Array.from(acList.children).forEach((el) => {
                el.style.animation = 'none';
                void el.offsetWidth;
                el.style.animation = '';
            });
        }
        acIndex = acItems.length ? 0 : -1;
        paintAc(true);
    }

    function chooseAc(index) {
        const chosen = acItems[index];
        if (!chosen) return;
        searchInput.value = chosen.question;
        setAcOpen(false);
        handleGlobalSearch(chosen.question, true);
    }

    let searchDebounceTimer = 0;
    searchInput.addEventListener('input', (e) => {
        const val = e.target.value;
        clearTimeout(searchDebounceTimer);
        if (!val.trim()) {
            handleGlobalSearch('', true);
            renderAutocomplete();
            return;
        }
        searchDebounceTimer = setTimeout(() => {
            handleGlobalSearch(val, true);
            renderAutocomplete();
        }, 110);
    });

    searchInput.addEventListener('focus', () => {
        if (searchInput.value.trim()) renderAutocomplete();
    });

    searchInput.addEventListener('keydown', (e) => {
        const open = searchAnchor.classList.contains('is-ac-open');
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && acItems.length) {
            e.preventDefault();
            if (!open) {
                renderAutocomplete();
                return;
            }
            acIndex = (acIndex + (e.key === 'ArrowDown' ? 1 : -1) + acItems.length) % acItems.length;
            paintAc(false);
        } else if (e.key === 'Enter' && open && acIndex >= 0) {
            e.preventDefault();
            chooseAc(acIndex);
        } else if (e.key === 'Escape' && open) {
            e.preventDefault();
            e.stopPropagation();
            setAcOpen(false);
        }
    });

    acDrop.addEventListener('mousedown', (e) => e.preventDefault());
    acList.addEventListener('pointermove', (e) => {
        const row = e.target.closest('.ac-item');
        if (!row) return;
        const i = Array.prototype.indexOf.call(acList.children, row);
        if (i !== acIndex) {
            acIndex = i;
            paintAc(false);
        }
    });
    acList.addEventListener('click', (e) => {
        const row = e.target.closest('.ac-item');
        if (row) chooseAc(Array.prototype.indexOf.call(acList.children, row));
    });

    searchAnchor.addEventListener('focusout', (e) => {
        if (e.relatedTarget && !searchAnchor.contains(e.relatedTarget)) setAcOpen(false);
    });

    on('search:close', () => setAcOpen(false));

    const mobileBoxesMQ = window.matchMedia('(max-width: 760px)');
    const onBoxesViewportChange = () => {
        if (!state.activeBoxKey && !state.settingsOpen && !state.lastSearchQuery.trim()) {
            renderDashboard();
        }
    };
    if (mobileBoxesMQ.addEventListener) mobileBoxesMQ.addEventListener('change', onBoxesViewportChange);
    else if (mobileBoxesMQ.addListener) mobileBoxesMQ.addListener(onBoxesViewportChange);

    // Grid-to-List Morph Toggle
    const viewMorphToggle = document.getElementById('view-morph-toggle');
    if (viewMorphToggle) {
        viewMorphToggle.querySelectorAll('.view-morph-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                switchBoxesLayout(btn.dataset.layout);
            });
        });
    }

    // Question Accordion (Lucian #424: Q1..QN -> Sample + ReadAloud -> Keys, keyboard nav)
    const accordionEl = document.getElementById('sp-question-accordion');
    if (accordionEl) {
        accordionEl.addEventListener('click', (e) => {
            const headBtn = e.target.closest('.sp-q-head');
            if (headBtn) {
                const cardEl = headBtn.closest('.sp-q-item');
                if (cardEl) toggleQuestionAccordion(Number(cardEl.dataset.qIdx));
                return;
            }

            const keysToggle = e.target.closest('.sp-keys-toggle');
            if (keysToggle) {
                const cardEl = keysToggle.closest('.sp-q-item');
                if (!cardEl) return;
                const qIdx = Number(cardEl.dataset.qIdx);
                const keysSection = keysToggle.closest('.sp-keys-section');
                const keysCollapse = keysSection && keysSection.querySelector('.sp-keys-collapse');
                const nextOpen = state.openKeysIdx !== qIdx;
                state.openKeysIdx = nextOpen ? qIdx : -1;
                if (keysSection) keysSection.classList.toggle('is-open', nextOpen);
                if (keysCollapse) keysCollapse.classList.toggle('is-open', nextOpen);
                keysToggle.setAttribute('aria-expanded', String(nextOpen));
            }
        });

        accordionEl.addEventListener('keydown', (e) => {
            const headBtn = e.target.closest('.sp-q-head');
            if (!headBtn) return;
            const heads = Array.from(accordionEl.querySelectorAll('.sp-q-head'));
            const i = heads.indexOf(headBtn);
            if (i < 0) return;
            const n = heads.length;
            const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
            if (to === null) return;
            e.preventDefault();
            heads[(to + n) % n].focus();
        });
    }

    // List filters & blur
    document.querySelectorAll('.filter-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
            pill.classList.add('active');
            state.listFilter = pill.dataset.filter;
            state.listPage = 1;
            renderVocabList();
        });
    });

    document.getElementById('toggle-blur-meaning').addEventListener('change', (e) => {
        state.blurMeaning = e.target.checked;
        renderVocabList();
    });

    // Phrases Quiz
    document.getElementById('quiz-next').addEventListener('click', () => {
        if (state.quiz.current >= state.quiz.questions.length) {
            startContextQuiz();
        } else {
            state.quiz.current++;
            renderContextQuestion();
        }
    });
});
