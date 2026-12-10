/**
 * LEXICON — Core Data & Learning Engine
 * Direct Data Source: ./data.xls
 * UI/UX được tách riêng sang ui-desktop.js và ui-mobile.js thông qua window.LexiconApp
 */

const STORAGE_KEYS = {
    PROGRESS: 'lexicon_ielts_progress_v1',
    THEME: 'lexicon_ielts_theme_v1',
};

const PAGE_SIZE = {
    BOXES: 9,
    LIST: 8,
    SEARCH: 8,
};

const state = {
    items: [],
    boxes: [], // [{ dateKey: '2026-12-09', shortLabel: '09.12.26', fullLabel: '09.12.2026', items: [...] }]
    sortBy: 'date-desc', // 'date-desc' | 'date-asc' | 'count-desc' | 'count-asc'
    boxesPage: 1,
    listPage: 1,
    searchPage: 1,
    lastSearchQuery: '',
    progress: {}, // { "2026-12-09__supplement the diet of": "mastered" | "review" }
    activeBoxKey: null,
    settingsOpen: false,
    theme: 'light', // 'light' | 'dark'
    studyMode: 'flashcard', // 'flashcard' | 'list' | 'context'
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
   1. BỘ CHUẨN HÓA NGÀY & PHÂN TÍCH DỮ LIỆU DATA.XLS
   ========================================================================== */

function normalizeDate(rawDate) {
    if (rawDate === null || rawDate === undefined || String(rawDate).trim() === '') {
        return { dateKey: '0000-00-00', shortLabel: 'Undated', fullLabel: 'No date' };
    }

    let day, month, year;
    const raw = String(rawDate).trim();

    if (/^\d{5}(\.\d+)?$/.test(raw)) {
        const serial = Math.floor(Number(raw));
        const utcDays = serial - 25569;
        const d = new Date(utcDays * 86400 * 1000);
        day = d.getUTCDate();
        month = d.getUTCMonth() + 1;
        year = d.getUTCFullYear();
    } else if (/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.test(raw)) {
        const m = raw.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/);
        year = Number(m[1]);
        month = Number(m[2]);
        day = Number(m[3]);
    } else if (/^(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})$/.test(raw)) {
        const m = raw.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})$/);
        day = Number(m[1]);
        month = Number(m[2]);
        year = Number(m[3]);
        if (year < 100) year += 2000;
    } else {
        return { dateKey: raw, shortLabel: raw, fullLabel: raw };
    }

    if (month < 1 || month > 12 || day < 1 || day > 31) {
        return { dateKey: raw, shortLabel: raw, fullLabel: raw };
    }

    const dd = String(day).padStart(2, '0');
    const mm = String(month).padStart(2, '0');
    const yyyy = String(year);
    const yy = yyyy.slice(-2);

    return {
        dateKey: `${yyyy}-${mm}-${dd}`,
        shortLabel: `${dd}.${mm}.${yy}`,
        fullLabel: `${dd}.${mm}.${yyyy}`,
    };
}

function getItemKey(item) {
    return `${item.dateKey}__${item.term.toLowerCase().trim()}`;
}

function cleanCell(val) {
    if (val === null || val === undefined) return '';
    let str = String(val).trim();
    if (str.length >= 2 && str.startsWith('"') && str.endsWith('"')) {
        str = str.slice(1, -1).replace(/""/g, '"').trim();
    }
    return str;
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
            (firstCol === 'id' && secondCol === 'term') ||
            (firstCol === 'stt' && secondCol === 'term')
        ) {
            continue;
        }

        const id = row[0] || String(items.length + 1);
        const term = row[1] || '';
        const partOfSpeech = row[2] || 'phrase';
        const meaning = row[3] || '';
        const example = row[4] || '';
        const synonymsRaw = row[5] || '';
        const dateRaw = row[6] || '';

        if (!term) continue;

        const dateInfo = normalizeDate(dateRaw);
        const synonyms = synonymsRaw
            ? synonymsRaw
                .split(/[,;/|]/)
                .map((s) => s.trim())
                .filter(Boolean)
            : [];

        const item = {
            id,
            term,
            partOfSpeech,
            meaning,
            example,
            synonyms,
            rawDate: dateRaw,
            ...dateInfo,
        };

        const fullDotLower = item.fullLabel.toLowerCase();
        item._searchText = [
            term,
            meaning,
            synonyms.join(' '),
            item.dateKey,
            dateRaw,
        ].join(' ').toLowerCase();
        item._dateSearch = [
            item.shortLabel.toLowerCase(),
            fullDotLower,
            fullDotLower.replace(/\b0(\d)/g, '$1'),
        ].join(' ');

        const uniqueKey = getItemKey(item);
        if (seenKeys.has(uniqueKey)) continue;
        seenKeys.add(uniqueKey);

        items.push(item);
    }

    return items;
}

function parseTsvText(text) {
    const cleanedText = text.replace(/^\uFEFF/, '');
    const lines = cleanedText.split(/\r?\n/);
    const rows = lines
        .filter((line) => line.trim() !== '')
        .map((line) => (line.includes('\t') ? line.split('\t') : splitCsvLine(line)));
    return normalizeRowsToItems(rows);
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

function buildDateBoxes(items) {
    const map = new Map();

    for (const item of items) {
        if (!map.has(item.dateKey)) {
            map.set(item.dateKey, {
                dateKey: item.dateKey,
                shortLabel: item.shortLabel,
                fullLabel: item.fullLabel,
                items: [],
            });
        }
        map.get(item.dateKey).items.push(item);
    }

    return Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

/* ==========================================================================
   2. NẠP TRỰC TIẾP DATA.XLS & LƯU TIẾN ĐỘ HỌC
   ========================================================================== */

function loadSavedProgress() {
    try {
        localStorage.removeItem('lexicon_ielts_items_v1');
        localStorage.removeItem('lexicon_ielts_source_meta_v1');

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
    state.boxes = buildDateBoxes(items);
    renderDashboard();
    emit('data:ready', { items: state.items, boxes: state.boxes });
}

async function initData() {
    loadSavedProgress();

    try {
        const res = await fetch('./data.xls', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const buffer = await res.arrayBuffer();
        const parsed = await parseDataBuffer(buffer);
        applyDataset(parsed);
    } catch (err) {
        console.error('Failed to load data.xls:', err);
        state.items = [];
        state.boxes = [];
        renderDashboard(
            window.location.protocol === 'file:'
                ? 'Browser blocked local file access via file://. Please open this project using Live Server or a local HTTP server to auto-load data.xls.'
                : 'Unable to load data from data.xls. Please ensure data.xls is in the same folder as index.html.'
        );
    }
}

/* ==========================================================================
   3. RENDER MÀN HÌNH DASHBOARD & TÌM KIẾM TOÀN CỤC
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
        case 'date-asc':
            return list.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
        case 'count-desc':
            return list.sort((a, b) => (b.items.length - a.items.length) || b.dateKey.localeCompare(a.dateKey));
        case 'count-asc':
            return list.sort((a, b) => (a.items.length - b.items.length) || b.dateKey.localeCompare(a.dateKey));
        case 'date-desc':
        default:
            return list.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    }
}

/* ==========================================================================
   SLIDING PILL PAGINATION CONTROLLER (tham khảo #449)
   ========================================================================== */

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

    function renderSlots(back) {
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
        renderSlots(back);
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
            renderSlots(false);
        },
    };
}

let boxesPaginator = null;
let listPaginator = null;
let searchPaginator = null;

function renderDashboard(errorMessage = '') {
    const total = state.items.length;
    const totalMastered = state.items.filter(
        (it) => state.progress[getItemKey(it)] === 'mastered'
    ).length;
    const percentAll = total ? Math.round((totalMastered / total) * 100) : 0;

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-boxes').textContent = state.boxes.length;
    document.getElementById('stat-mastered').textContent = `${percentAll}%`;

    const grid = document.getElementById('boxes-grid');
    grid.innerHTML = '';

    const sortedBoxes = getSortedBoxes();

    if (sortedBoxes.length === 0) {
        grid.innerHTML = `
      <div class="empty-state glass-panel" style="grid-column: 1 / -1;">
        ${escapeHtml(errorMessage || 'No vocabulary data found in data.xls.')}
      </div>`;
        if (boxesPaginator) boxesPaginator.update(1, 1);
        return;
    }

    const totalPages = Math.ceil(sortedBoxes.length / PAGE_SIZE.BOXES);
    if (state.boxesPage > totalPages) state.boxesPage = totalPages;
    const startIdx = (state.boxesPage - 1) * PAGE_SIZE.BOXES;
    const pageBoxes = sortedBoxes.slice(startIdx, startIdx + PAGE_SIZE.BOXES);

    const frag = document.createDocumentFragment();
    for (const box of pageBoxes) {
        const stats = getBoxStats(box);
        const previewChips = box.items
            .slice(0, 3)
            .map((it) => `<span class="preview-chip">${escapeHtml(it.term)}</span>`)
            .join('');
        const extraCount = box.items.length > 3 ? `<span class="preview-chip">+${box.items.length - 3}</span>` : '';

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'date-box';
        card.innerHTML = `
      <div>
        <div class="box-top">
          <div>
            <div class="box-date-short">${escapeHtml(box.shortLabel)}</div>
          </div>
        </div>
        <div class="box-preview-terms">${previewChips}${extraCount}</div>
      </div>
      <div class="box-footer">
        <div class="box-progress-row">
          <span>Mastered ${stats.mastered}/${box.items.length}</span>
          <span>${stats.percent}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${stats.percent}%"></div>
        </div>
      </div>
    `;

        card.addEventListener('click', () => openStudyBox(box.dateKey));
        frag.appendChild(card);
    }
    grid.appendChild(frag);

    if (boxesPaginator) boxesPaginator.update(state.boxesPage, totalPages);
}

function filterItemsByQuery(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const qDate = q.replace(/[\/\-]/g, '.');

    return state.items.filter(
        (it) => it._searchText.includes(q) || it._dateSearch.includes(qDate)
    );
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
        if (boxesPg && Math.ceil(state.boxes.length / PAGE_SIZE.BOXES) > 1) {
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
        resultsEl.innerHTML = `<div class="empty-state glass-panel">No phrases matched "${escapeHtml(query)}".</div>`;
        if (searchPaginator) searchPaginator.update(1, 1);
        return;
    }

    const totalPages = Math.ceil(matched.length / PAGE_SIZE.SEARCH);
    if (state.searchPage > totalPages) state.searchPage = totalPages;
    const startIdx = (state.searchPage - 1) * PAGE_SIZE.SEARCH;
    const pageMatched = matched.slice(startIdx, startIdx + PAGE_SIZE.SEARCH);

    resultsEl.innerHTML = pageMatched
        .map(
            (it) => `
      <div class="vocab-row glass-panel">
        <div>
          <div class="vocab-row-head">
            <span class="vocab-row-term">${escapeHtml(it.term)}</span>
            <span class="pos-pill">${escapeHtml(it.partOfSpeech)}</span>
          </div>
          <div class="vocab-row-meaning">${escapeHtml(it.meaning)}</div>
          <div class="vocab-row-example">${highlightTermInSentence(it.example, it.term)}</div>
        </div>
        <div class="vocab-row-actions">
          <button class="glass-icon-btn" data-search-speak="${escapeHtml(it.term)}" type="button" aria-label="Pronounce">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
            </svg>
          </button>
        </div>
      </div>`
        )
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
   4. KHÔNG GIAN HỌC TẬP (STUDY CORE)
   ========================================================================== */

function getActiveBox() {
    return state.boxes.find((b) => b.dateKey === state.activeBoxKey) || null;
}

function applyTheme(theme) {
    const isDark = theme === 'dark';
    state.theme = isDark ? 'dark' : 'light';

    if (isDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }

    try {
        localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
    } catch {
        // Bỏ qua nếu trình duyệt chặn storage
    }

    const btn = document.getElementById('btn-theme-toggle');
    const descEl = document.getElementById('theme-status-desc');

    if (btn) {
        btn.setAttribute('aria-checked', String(isDark));
    }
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

function openSettings() {
    clearTimeout(state.fcAdvanceTimer);
    if (readAloud) readAloud.stop();
    if (window.IELTSSnapVoice) window.IELTSSnapVoice.stop();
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

function openStudyBox(dateKey) {
    clearTimeout(state.fcAdvanceTimer);
    if (readAloud) readAloud.stop();
    emit('search:close', { clearQuery: true });

    state.activeBoxKey = dateKey;
    state.settingsOpen = false;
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
    emit('view:study', { dateKey });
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
    const stats = getBoxStats(box);
    document.getElementById('study-box-title').textContent = `${box.fullLabel}`;
}

function renderStudyView() {
    renderStudyHeader();
    if (state.studyMode === 'flashcard') renderFlashcard();
    if (state.studyMode === 'list') renderVocabList();
}

/* ---------- READ-ALOUD & RUNNING TEXT (tham khảo #476) ---------- */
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
        if (playBtn) playBtn.setAttribute('aria-label', on ? 'Pause' : 'Read aloud');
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

    function load(sentence, targetTerm, targetRoot = null) {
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
            textEl.innerHTML = '<span class="muted-text">No example sentence yet</span>';
            if (playBtn) playBtn.classList.add('hidden');
            if (timeEl) timeEl.textContent = '';
            return;
        }

        if (playBtn) playBtn.classList.remove('hidden');

        const targetRanges = [];
        if (targetTerm && targetTerm.trim()) {
            const rx = buildTermRegex(targetTerm);
            let m;
            while ((m = rx.exec(fullText)) !== null) {
                targetRanges.push([m.index, m.index + m[0].length]);
            }
        }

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

/* ---------- CHẾ ĐỘ 1: FLASHCARD STACK SWIPE (LUCIAN #053) ---------- */
let deckCards = [];
let deckHistory = [];

function updateDeckStamps(cardEl, x) {
    if (!cardEl) return;
    const yesSt = cardEl.querySelector('.rd-yes');
    const noSt = cardEl.querySelector('.rd-no');
    if (yesSt) yesSt.style.opacity = String(Math.max(0, Math.min(1, x / 90)));
    if (noSt) noSt.style.opacity = String(Math.max(0, Math.min(1, -x / 90)));
}

function updateDeckMeta(box) {
    const total = box.items.length;
    const shownCount = Math.min(total, state.fcIndex + 1);
    const done = state.fcIndex >= total;

    document.getElementById('fc-counter').textContent = done ? `${total} / ${total}` : `${shownCount} / ${total}`;
    document.getElementById('fc-progress-fill').style.width = `${total ? ((done ? total : shownCount) / total) * 100 : 0}%`;

    const tag = document.getElementById('fc-status-tag');
    tag.className = 'card-state-tag';
    if (done) {
        tag.textContent = 'Completed';
        tag.classList.add('is-mastered');
    } else {
        const item = box.items[state.fcIndex];
        const status = state.progress[getItemKey(item)] || '';
        if (status === 'mastered') {
            tag.textContent = 'Mastered';
            tag.classList.add('is-mastered');
        } else if (status === 'review') {
            tag.textContent = 'Needs Review';
            tag.classList.add('is-review');
        } else {
            tag.textContent = 'Unmarked';
        }
    }

    const undoBtn = document.getElementById('fc-undo');
    const yesBtn = document.getElementById('fc-mark-mastered');
    const noBtn = document.getElementById('fc-mark-review');
    if (undoBtn) undoBtn.setAttribute('aria-disabled', String(deckHistory.length === 0));
    if (yesBtn) yesBtn.setAttribute('aria-disabled', String(done));
    if (noBtn) noBtn.setAttribute('aria-disabled', String(done));
}

function layoutDeck(box) {
    if (!box) return;
    const endEl = document.getElementById('rd-end');
    const endSummary = document.getElementById('rd-end-summary');
    const done = state.fcIndex >= box.items.length;

    deckCards.forEach((cardEl, i) => {
        const d = i - state.fcIndex;
        if (d < 0) return;
        const isFar = d > 2;
        cardEl.classList.toggle('is-far', isFar);
        cardEl.classList.toggle('hide', isFar);
        cardEl.classList.toggle('top', d === 0);
        cardEl.setAttribute('aria-hidden', String(d !== 0));
        if (!isFar) {
            cardEl.style.setProperty('--d', d);
            cardEl.style.zIndex = String(10 - d);
        }
    });

    if (endEl) {
        endEl.classList.toggle('on', done);
        endEl.setAttribute('aria-hidden', String(!done));
    }
    if (endSummary) {
        const stats = getBoxStats(box);
        endSummary.textContent = `${stats.mastered} / ${box.items.length} mastered`;
    }

    updateDeckMeta(box);

    if (!done && deckCards[state.fcIndex] && readAloud) {
        const item = box.items[state.fcIndex];
        const raRoot = deckCards[state.fcIndex].querySelector('.rd-ra-root');
        if (raRoot) readAloud.load(item.example, item.term, raRoot);
    }
}

function renderFlashcard() {
    const box = getActiveBox();
    const deck = document.getElementById('rd-deck');
    if (!box || !deck) return;

    if (readAloud) readAloud.stop();
    state.fcFlipped = false;
    state.fcIndex = 0;
    deckHistory = [];
    deckCards = [];

    deck.querySelectorAll('.rd-card').forEach((el) => el.remove());

    const frag = document.createDocumentFragment();
    box.items.forEach((item, idx) => {
        const card = document.createElement('article');
        card.className = 'rd-card';
        card.dataset.cardIdx = String(idx);
        card.setAttribute('aria-label', `${item.term}, ${item.partOfSpeech}`);

        const synsHtml = item.synonyms.length
            ? `<div class="detail-block"><span class="detail-label">Synonyms / Paraphrases</span><div class="synonyms-list">${item.synonyms
                .map((s) => `<span class="synonym-chip">${escapeHtml(s)}</span>`)
                .join('')}</div></div>`
            : '';

        card.innerHTML = `
      <span class="rd-st rd-yes" aria-hidden="true">Mastered</span>
      <span class="rd-st rd-no" aria-hidden="true">Review</span>
      <div class="rd-card-inner">
        <div class="card-face card-front glass-panel">
          <div class="card-top-row">
            <span class="pos-pill">${escapeHtml(item.partOfSpeech)}</span>
            <button class="glass-icon-btn rd-speak-btn" type="button" title="Listen" aria-label="Pronounce">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
              </svg>
            </button>
          </div>
          <div class="card-center">
            <h3 class="term-display">${escapeHtml(item.term)}</h3>
          </div>
          <div class="card-bottom-hint">Tap to flip · Swipe left/right to grade</div>
        </div>
        <div class="card-face card-back glass-panel">
          <div class="card-top-row">
            <span class="pos-pill">${escapeHtml(item.partOfSpeech)}</span>
            <span class="back-term-mini">${escapeHtml(item.term)}</span>
          </div>
          <div class="card-back-body">
            <div class="detail-block">
              <p class="meaning-display">${escapeHtml(item.meaning || 'No meaning yet')}</p>
            </div>
            <div class="detail-block rd-ra-root">
              <div class="ra-header">
                <div class="ra-controls">
                  <span class="ra-time" aria-hidden="true">0:00 / 0:00</span>
                  <button type="button" class="ra-play-btn" aria-label="Read aloud" title="Listen & follow words">
                    <svg class="ra-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" /></svg>
                    <span class="ra-ic" aria-hidden="true"><i></i><i></i></span>
                  </button>
                </div>
              </div>
              <p class="example-display ra-text">${item.example ? highlightTermInSentence(item.example, item.term) : '<span class="muted-text">No example sentence yet</span>'}</p>
            </div>
            ${synsHtml}
          </div>
        </div>
      </div>
    `;

        frag.appendChild(card);
        deckCards.push(card);
    });
    deck.appendChild(frag);

    layoutDeck(box);
}

function flipFlashcard() {
    const topCard = deckCards[state.fcIndex];
    if (!topCard) return;
    state.fcFlipped = !state.fcFlipped;
    if (!state.fcFlipped && readAloud) readAloud.stop();
    topCard.classList.toggle('is-flipped', state.fcFlipped);
}

function flingDeckCard(dir) {
    const box = getActiveBox();
    const c = deckCards[state.fcIndex];
    if (!box || !c) return;

    if (readAloud) readAloud.stop();
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const item = box.items[state.fcIndex];
    const key = getItemKey(item);
    const prevStatus = state.progress[key] || '';
    const nextStatus = dir > 0 ? 'mastered' : 'review';

    deckHistory.push({ index: state.fcIndex, key, prevStatus, dir });
    state.progress[key] = nextStatus;
    saveProgress();
    renderStudyHeader();

    const sr = document.getElementById('rd-sr');
    if (sr) sr.textContent = `${item.term} marked ${nextStatus}`;

    updateDeckStamps(c, dir * 120);
    c.classList.remove('drag', 'top', 'is-flipped');
    c.style.transition = rm ? 'opacity .2s' : 'transform .55s cubic-bezier(.3,.6,.4,1),opacity .55s';
    c.style.transform = `translate(${dir * 420}px,-40px) rotate(${dir * 28}deg)`;
    c.style.opacity = '0';
    c.style.pointerEvents = 'none';

    const flungIdx = state.fcIndex;
    setTimeout(() => {
        if (state.fcIndex > flungIdx && c.isConnected) {
            c.style.visibility = 'hidden';
        }
    }, rm ? 220 : 560);

    state.fcIndex++;
    state.fcFlipped = false;
    layoutDeck(box);
}

function undoDeckCard() {
    const box = getActiveBox();
    if (!box || !deckHistory.length) return;

    if (readAloud) readAloud.stop();
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const last = deckHistory.pop();

    if (last.prevStatus) state.progress[last.key] = last.prevStatus;
    else delete state.progress[last.key];
    saveProgress();
    renderStudyHeader();

    state.fcIndex = last.index;
    state.fcFlipped = false;

    const c = deckCards[state.fcIndex];
    if (c) {
        c.classList.remove('is-flipped');
        c.style.visibility = '';
        c.style.pointerEvents = '';
        c.style.transition = rm ? 'none' : 'transform .6s cubic-bezier(0.34,1.45,0.64,1),opacity .3s';
        c.style.transform = '';
        c.style.opacity = '';
        updateDeckStamps(c, 0);
        setTimeout(() => {
            if (c.isConnected) c.style.transition = '';
        }, 650);
    }

    const sr = document.getElementById('rd-sr');
    if (sr && box.items[state.fcIndex]) sr.textContent = `${box.items[state.fcIndex].term} is back`;

    layoutDeck(box);
}

function stepFlashcard(delta) {
    if (delta > 0) flingDeckCard(1);
    else undoDeckCard();
}

function markCurrentFlashcard(status) {
    flingDeckCard(status === 'mastered' ? 1 : -1);
}

/* ---------- CHẾ ĐỘ 2: DANH SÁCH ĐỌC ---------- */
function renderVocabList() {
    const box = getActiveBox();
    if (!box) return;

    const container = document.getElementById('vocab-list-container');
    container.classList.toggle('blur-mode', state.blurMeaning);

    const filtered = box.items.filter((item) => {
        const st = state.progress[getItemKey(item)] || '';
        if (state.listFilter === 'mastered') return st === 'mastered';
        if (state.listFilter === 'review') return st === 'review';
        return true;
    });

    if (filtered.length === 0) {
        container.innerHTML = `<div class="empty-state glass-panel">No phrases match this filter.</div>`;
        if (listPaginator) listPaginator.update(1, 1);
        return;
    }

    const totalPages = Math.ceil(filtered.length / PAGE_SIZE.LIST);
    if (state.listPage > totalPages) state.listPage = totalPages;
    const startIdx = (state.listPage - 1) * PAGE_SIZE.LIST;
    const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE.LIST);

    container.innerHTML = pageItems
        .map((item) => {
            const key = getItemKey(item);
            const st = state.progress[key] || '';
            const synHtml = item.synonyms.length
                ? `<div class="synonyms-list">${item.synonyms.map((s) => `<span class="synonym-chip">${escapeHtml(s)}</span>`).join('')}</div>`
                : '';

            return `
        <article class="vocab-row glass-panel">
          <div>
            <div class="vocab-row-head">
              <span class="vocab-row-term">${escapeHtml(item.term)}</span>
              <span class="pos-pill">${escapeHtml(item.partOfSpeech)}</span>
            </div>
            <div class="vocab-row-meaning" title="Click to show/hide meaning">${escapeHtml(item.meaning)}</div>
            <div class="vocab-row-example">${highlightTermInSentence(item.example, item.term)}</div>
            ${synHtml}
          </div>
          <div class="vocab-row-actions">
            <button class="glass-icon-btn" data-speak="${escapeHtml(item.term)}" type="button" aria-label="Pronounce">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
              </svg>
            </button>
            <button class="glass-btn ${st === 'mastered' ? 'btn-mastered' : 'btn-subtle'}" data-toggle-mastered="${escapeHtml(key)}" type="button">
              ${st === 'mastered' ? 'Mastered' : 'Mark Mastered'}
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

    container.querySelectorAll('[data-toggle-mastered]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const k = btn.dataset.toggleMastered;
            state.progress[k] = state.progress[k] === 'mastered' ? 'review' : 'mastered';
            saveProgress();
            renderStudyView();
        });
    });

    if (listPaginator) listPaginator.update(state.listPage, totalPages);
}

/* ---------- CHẾ ĐỘ 3: LUYỆN NGỮ CẢNH (CONTEXT DRILL) ---------- */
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

    const validItems = box.items.filter((it) => it.example && it.term);

    state.quiz = {
        questions: shuffleArray(validItems),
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

    feedbackEl.textContent = '';
    nextBtn.classList.add('hidden');
    qState.answered = false;

    if (qState.questions.length === 0) {
        document.getElementById('quiz-progress').textContent = '0 / 0';
        sentenceEl.textContent = 'No example sentences in this box to generate a context drill.';
        hintEl.textContent = '';
        optionsEl.innerHTML = '';
        return;
    }

    if (qState.current >= qState.questions.length) {
        document.getElementById('quiz-progress').textContent = 'Completed';
        document.getElementById('quiz-score').textContent = `Correct: ${qState.score}/${qState.questions.length}`;
        sentenceEl.innerHTML = `You completed the context drill with <strong>${qState.score}/${qState.questions.length}</strong> correct answers.`;
        hintEl.textContent = 'Recognizing collocations in context boosts your IELTS Reading speed.';
        optionsEl.innerHTML = '';
        nextBtn.textContent = 'Start New Round';
        nextBtn.classList.remove('hidden');
        return;
    }

    const item = qState.questions[qState.current];
    document.getElementById('quiz-progress').textContent = `Question ${qState.current + 1} / ${qState.questions.length}`;
    document.getElementById('quiz-score').textContent = `Correct: ${qState.score}`;

    const safeSentence = escapeHtml(item.example);
    const safeTerm = escapeHtml(item.term);
    const replaced = safeSentence.replace(
        buildTermRegex(safeTerm),
        '<span class="quiz-blank">________</span>'
    );

    sentenceEl.innerHTML = replaced !== safeSentence
        ? replaced
        : `${safeSentence}<br/><span class="muted-text">(Select the phrase matching the meaning below)</span>`;

    hintEl.textContent = `Hint: ${item.meaning}${item.synonyms.length ? ` · Paraphrase: ${item.synonyms.join(', ')}` : ''}`;

    const uniqueOtherTerms = Array.from(
        new Map(
            state.items
                .filter((it) => it.term.toLowerCase() !== item.term.toLowerCase())
                .map((it) => [it.term.toLowerCase(), it.term])
        ).values()
    );
    const distractors = shuffleArray(uniqueOtherTerms).slice(0, 3);
    const choices = shuffleArray([item.term, ...distractors]);

    optionsEl.innerHTML = choices
        .map((choice) => `<button type="button" class="quiz-option" data-choice="${escapeHtml(choice)}">${escapeHtml(choice)}</button>`)
        .join('');

    optionsEl.querySelectorAll('.quiz-option').forEach((btn) => {
        btn.addEventListener('click', () => handleQuizAnswer(btn, item));
    });
}

function handleQuizAnswer(selectedBtn, item) {
    if (state.quiz.answered) return;
    state.quiz.answered = true;

    const isCorrect = selectedBtn.dataset.choice === item.term;
    document.querySelectorAll('.quiz-option').forEach((b) => {
        b.disabled = true;
        if (b.dataset.choice === item.term) b.classList.add('correct');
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
        blank.textContent = item.term;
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

function highlightTermInSentence(sentence, term) {
    if (!sentence) return '';
    const safeSentence = escapeHtml(sentence);
    if (!term) return safeSentence;
    return safeSentence.replace(
        buildTermRegex(escapeHtml(term)),
        (match) => `<span class="highlight-term">${match}</span>`
    );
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
   7. KHỞI TẠO SỰ KIỆN LÕI (DÙNG CHUNG CẢ DESKTOP & MOBILE)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    initTheme();

    // Khởi tạo bộ phân trang (Pagination) & Read-Aloud
    boxesPaginator = createPaginationController('boxes-pagination', (page) => {
        state.boxesPage = page;
        renderDashboard();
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

    // Chuyển đổi Light Mode / Dark Mode trong giao diện Settings
    const themeToggleBtn = document.getElementById('btn-theme-toggle');
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', toggleTheme);
    }

    // Search + Autocomplete Dropdown (tham khảo #429)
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
                const aStart = a.term.toLowerCase().startsWith(qLower) ? 0 : 1;
                const bStart = b.term.toLowerCase().startsWith(qLower) ? 0 : 1;
                return aStart - bStart;
            })
            .slice(0, 5);

        acList.innerHTML = acItems.length
            ? acItems
                .map(
                    (it, i) => `
                  <div class="ac-item" role="option" id="ac-opt-${i}" aria-selected="false" style="--i:${i}">
                    <span class="ac-text">${highlightMatch(it.term, q)}</span>
                    <span class="ac-meta">${escapeHtml(it.shortLabel)}</span>
                    <span class="ac-enter" aria-hidden="true">↵</span>
                  </div>`
                )
                .join('')
            : '<div class="ac-empty">No matching phrases</div>';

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
        searchInput.value = chosen.term;
        setAcOpen(false);
        handleGlobalSearch(chosen.term, true);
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

    // Sort Dropdown (tham khảo #413 · hover + click + sliding highlight + phím mũi tên)
    const sortDropdown = document.getElementById('sort-dropdown');
    const sortTrigger = document.getElementById('sort-trigger');
    const sortMenu = document.getElementById('sort-menu');
    const sortHl = document.getElementById('sort-hl');
    const sortLabel = document.getElementById('sort-label');
    if (sortDropdown && sortTrigger && sortMenu) {
        const sortOptions = Array.from(sortMenu.querySelectorAll('.sort-option'));
        let sortOpen = false;
        let sortCur = -1;
        let sortOpenTimer = 0;
        let sortCloseTimer = 0;
        let sortHoverAt = 0;

        function markSort(i, focus = false) {
            sortCur = i;
            sortOptions.forEach((btn, k) => btn.classList.toggle('is-on', k === i));
            sortMenu.classList.toggle('is-hl', i >= 0);
            if (i >= 0 && sortOptions[i]) {
                sortHl.style.setProperty('--hy', `${sortOptions[i].offsetTop + 6}px`);
                if (focus) sortOptions[i].focus({ preventScroll: true });
            }
        }

        function setSortOpen(open, focusTrigger = false) {
            clearTimeout(sortOpenTimer);
            clearTimeout(sortCloseTimer);
            if (open === sortOpen) return;
            sortOpen = open;
            sortDropdown.classList.toggle('is-open', open);
            sortTrigger.setAttribute('aria-expanded', String(open));
            if (!open) {
                markSort(-1);
                if (focusTrigger) sortTrigger.focus({ preventScroll: true });
            }
        }

        [sortTrigger, sortMenu].forEach((el) => {
            el.addEventListener('pointerenter', (e) => {
                if (e.pointerType !== 'mouse') return;
                clearTimeout(sortCloseTimer);
                if (!sortOpen) {
                    clearTimeout(sortOpenTimer);
                    sortOpenTimer = setTimeout(() => {
                        sortHoverAt = Date.now();
                        setSortOpen(true);
                    }, 110);
                }
            });
            el.addEventListener('pointerleave', (e) => {
                if (e.pointerType !== 'mouse') return;
                clearTimeout(sortOpenTimer);
                if (sortOpen) {
                    clearTimeout(sortCloseTimer);
                    sortCloseTimer = setTimeout(() => setSortOpen(false), 220);
                }
            });
        });

        sortMenu.addEventListener('pointerleave', () => markSort(-1));

        sortTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (sortOpen && Date.now() - sortHoverAt < 450) return;
            setSortOpen(!sortOpen);
        });

        sortTrigger.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setSortOpen(true);
                markSort(e.key === 'ArrowDown' ? 0 : sortOptions.length - 1, true);
            } else if (e.key === 'Escape' && sortOpen) {
                e.preventDefault();
                setSortOpen(false, true);
            }
        });

        sortMenu.addEventListener('keydown', (e) => {
            const n = sortOptions.length;
            const i = sortCur < 0 ? sortOptions.indexOf(document.activeElement) : sortCur;
            if (e.key === 'Escape') {
                e.preventDefault();
                setSortOpen(false, true);
                return;
            }
            const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
            if (to === null) return;
            e.preventDefault();
            markSort((to + n) % n, true);
        });

        sortOptions.forEach((opt, idx) => {
            opt.addEventListener('pointerenter', () => markSort(idx));
            opt.addEventListener('click', () => {
                state.sortBy = opt.dataset.sort;
                state.boxesPage = 1;
                sortLabel.textContent = opt.dataset.label || opt.textContent.trim();
                sortOptions.forEach((o) => {
                    const active = o === opt;
                    o.classList.toggle('active', active);
                    o.setAttribute('aria-selected', String(active));
                });
                setSortOpen(false, true);
                renderDashboard();
            });
        });

        document.addEventListener('pointerdown', (e) => {
            if (sortOpen && !sortDropdown.contains(e.target)) {
                setSortOpen(false);
            }
        });
    }

    // Tương tác Card Stack Swipe (Lucian #053)
    const rdDeck = document.getElementById('rd-deck');
    if (rdDeck) {
        let sx = 0;
        let sy = 0;
        let lx = 0;
        let vx = 0;
        let activeCard = null;
        let moved = false;

        rdDeck.addEventListener('pointerdown', (e) => {
            if (e.target.closest('.rd-speak-btn') || e.target.closest('.ra-play-btn') || e.target.closest('.ra-w')) return;
            const c = deckCards[state.fcIndex];
            if (!c || !c.contains(e.target) || e.button !== 0) return;
            activeCard = c;
            sx = lx = e.clientX;
            sy = e.clientY;
            vx = 0;
            moved = false;
            c.classList.add('drag');
            try { c.setPointerCapture(e.pointerId); } catch { }
        });

        rdDeck.addEventListener('pointermove', (e) => {
            if (!activeCard) return;
            const x = e.clientX - sx;
            const y = e.clientY - sy;
            if (Math.abs(x) > 6 || Math.abs(y) > 6) moved = true;
            vx = e.clientX - lx;
            lx = e.clientX;
            activeCard.style.transform = `translate(${x}px,${y * 0.4}px) rotate(${x * 0.07}deg)`;
            updateDeckStamps(activeCard, x);
        });

        const releaseDeckCard = (e) => {
            if (!activeCard) return;
            const c = activeCard;
            const x = e.clientX - sx;
            activeCard = null;
            c.classList.remove('drag');

            if (Math.abs(x) > 110 || Math.abs(vx) > 12) {
                flingDeckCard(x + vx * 6 > 0 ? 1 : -1);
            } else {
                c.style.transform = '';
                updateDeckStamps(c, 0);
                if (!moved) flipFlashcard();
            }
        };

        rdDeck.addEventListener('pointerup', releaseDeckCard);
        rdDeck.addEventListener('pointercancel', releaseDeckCard);

        rdDeck.addEventListener('click', (e) => {
            const speakBtn = e.target.closest('.rd-speak-btn');
            if (speakBtn) {
                e.stopPropagation();
                const box = getActiveBox();
                if (box && box.items[state.fcIndex]) speakText(box.items[state.fcIndex].term);
            }
        });

        rdDeck.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); flingDeckCard(1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); flingDeckCard(-1); }
            else if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); flipFlashcard(); }
            else if (e.key === 'Backspace' || (e.key === 'z' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); e.stopPropagation(); undoDeckCard(); }
        });
    }

    const undoBtn = document.getElementById('fc-undo');
    if (undoBtn) undoBtn.addEventListener('click', undoDeckCard);
    const restartBtn = document.getElementById('rd-restart-btn');
    if (restartBtn) restartBtn.addEventListener('click', renderFlashcard);
    document.getElementById('fc-mark-mastered').addEventListener('click', () => flingDeckCard(1));
    document.getElementById('fc-mark-review').addEventListener('click', () => flingDeckCard(-1));

    // Chế độ danh sách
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

    // Chế độ ngữ cảnh
    document.getElementById('quiz-next').addEventListener('click', () => {
        if (state.quiz.current >= state.quiz.questions.length) {
            startContextQuiz();
        } else {
            state.quiz.current++;
            renderContextQuestion();
        }
    });
});
