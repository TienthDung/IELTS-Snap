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
    BOXES: 9,
    LIST: 8,
    SEARCH: 8,
};

const state = {
    items: [],
    boxes: [], // [{ dateKey: 'topic-0', shortLabel: 'Work & Studies', fullLabel: 'Work & Studies', order: 0, items: [...] }]
    sortBy: 'default', // 'default' | 'topic-asc' | 'topic-desc' | 'progress-asc'
    boxesPage: 1,
    listPage: 1,
    searchPage: 1,
    lastSearchQuery: '',
    progress: {}, // { "Work & Studies__1": "mastered" | "review" }
    activeBoxKey: null,
    settingsOpen: false,
    theme: 'light',
    studyMode: 'flashcard',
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
        ${escapeHtml(errorMessage || 'No speaking data found in speaking.xls.')}
      </div>`;
        if (boxesPaginator) boxesPaginator.update(1, 1);
        return;
    }

    const totalPages = Math.ceil(sortedBoxes.length / PAGE_SIZE.BOXES);
    if (state.boxesPage > totalPages) state.boxesPage = totalPages;
    const startIdx = (state.boxesPage - 1) * PAGE_SIZE.BOXES;
    const pageBoxes = sortedBoxes.slice(startIdx, startIdx + PAGE_SIZE.BOXES);

    for (const box of pageBoxes) {
        const stats = getBoxStats(box);

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'date-box is-minimal-box';
        card.innerHTML = `
      <div>
        <div class="box-top">
          <div>
            <div class="box-date-short is-topic-title">${escapeHtml(box.shortLabel)}</div>
          </div>
          <span class="box-count-pill">${box.items.length} Qs</span>
        </div>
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
        grid.appendChild(card);
    }

    if (boxesPaginator) boxesPaginator.update(state.boxesPage, totalPages);
}

function filterItemsByQuery(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    return state.items.filter(
        (it) =>
            it.topic.toLowerCase().includes(q) ||
            it.question.toLowerCase().includes(q) ||
            it.sample.toLowerCase().includes(q) ||
            it.notices.some((n) => n.toLowerCase().includes(q)) ||
            it.meanings.some((m) => m.toLowerCase().includes(q))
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
    const stats = getBoxStats(box);

    document.getElementById('study-date-label').textContent = 'TOPIC';
    document.getElementById('study-box-title').textContent = box.fullLabel;
    document.getElementById('study-box-meta').textContent =
        `${box.items.length} questions · Mastered ${stats.mastered}/${box.items.length} (${stats.percent}%)`;
}

function renderStudyView() {
    renderStudyHeader();
    if (state.studyMode === 'flashcard') renderFlashcard();
    if (state.studyMode === 'list') renderVocabList();
}

/* ---------- READ-ALOUD & WORD-BY-WORD RUNNING TEXT ---------- */
function createReadAloudController() {
    const root = document.getElementById('fc-read-aloud');
    const playBtn = document.getElementById('fc-ra-play');
    const timeEl = document.getElementById('fc-ra-time');
    const textEl = document.getElementById('fc-example');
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
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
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

        stopSpeech();
        if ('speechSynthesis' in window && speakSlice.trim()) {
            const utter = new SpeechSynthesisUtterance(speakSlice);
            utter.lang = 'en-GB';
            utter.rate = 0.94;
            utter.onboundary = (ev) => {
                if (!playing || ev.name !== 'word') return;
                let acc = 0;
                for (let k = startIdx; k < words.length; k++) {
                    if (ev.charIndex >= acc && ev.charIndex < acc + words[k].raw.length) {
                        t = Math.max(t, words[k].start);
                        break;
                    }
                    acc += words[k].raw.length;
                }
            };
            utter.onend = () => {
                if (!playing) return;
                t = totalMs;
                paint();
                setPlaying(false);
            };
            window.speechSynthesis.speak(utter);
        }

        lastTs = performance.now();
        const tick = (nowTs) => {
            if (!playing) return;
            t += nowTs - lastTs;
            lastTs = nowTs;
            if (t >= totalMs) {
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

    function load(sentence, highlightTerms = []) {
        setPlaying(false);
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

    if (playBtn) {
        playBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!playing && t >= totalMs) {
                t = 0;
                paint();
            }
            setPlaying(!playing);
        });
    }

    if (textEl) {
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

    return {
        load,
        stop: () => setPlaying(false),
    };
}

let readAloud = null;

/* ---------- CHẾ ĐỘ 1: PRACTICE FLASHCARD ---------- */
function renderFlashcard() {
    const box = getActiveBox();
    if (!box || box.items.length === 0) return;

    if (state.fcIndex >= box.items.length) state.fcIndex = 0;
    if (state.fcIndex < 0) state.fcIndex = box.items.length - 1;

    const item = box.items[state.fcIndex];
    const status = state.progress[getItemKey(item)] || '';

    document.getElementById('fc-counter').textContent = `${state.fcIndex + 1} / ${box.items.length}`;
    document.getElementById('fc-progress-fill').style.width = `${((state.fcIndex + 1) / box.items.length) * 100}%`;

    const tag = document.getElementById('fc-status-tag');
    tag.className = 'card-state-tag';
    if (status === 'mastered') {
        tag.textContent = 'Mastered';
        tag.classList.add('is-mastered');
    } else if (status === 'review') {
        tag.textContent = 'Needs Review';
        tag.classList.add('is-review');
    } else {
        tag.textContent = 'Unmarked';
    }

    document.getElementById('fc-pos').textContent = `Q${state.fcIndex + 1}`;
    document.getElementById('fc-pos-back').textContent = `Q${state.fcIndex + 1}`;
    document.getElementById('fc-term').textContent = item.question;
    document.getElementById('fc-term-back').textContent = item.question;

    if (readAloud) {
        readAloud.load(item.sample, item.highlightTerms);
    } else {
        document.getElementById('fc-example').innerHTML = highlightTermsInSentence(item.sample, item.highlightTerms);
    }

    const synWrap = document.getElementById('fc-synonyms-wrap');
    const synContainer = document.getElementById('fc-synonyms');
    if (item.phrasePairs.length > 0) {
        synWrap.classList.remove('hidden');
        synContainer.innerHTML = renderPhrasePairsHtml(item.phrasePairs, false);
    } else {
        synWrap.classList.add('hidden');
    }

    document.getElementById('flashcard-inner').classList.toggle('is-flipped', state.fcFlipped);
}

function flipFlashcard() {
    state.fcFlipped = !state.fcFlipped;
    if (!state.fcFlipped && readAloud) readAloud.stop();
    document.getElementById('flashcard-inner').classList.toggle('is-flipped', state.fcFlipped);
}

function stepFlashcard(delta) {
    const box = getActiveBox();
    if (!box) return;
    clearTimeout(state.fcAdvanceTimer);
    if (readAloud) readAloud.stop();
    state.fcFlipped = false;
    state.fcIndex = (state.fcIndex + delta + box.items.length) % box.items.length;
    renderFlashcard();
}

function markCurrentFlashcard(status) {
    const box = getActiveBox();
    if (!box) return;
    const item = box.items[state.fcIndex];
    state.progress[getItemKey(item)] = status;
    saveProgress();
    renderStudyView();

    clearTimeout(state.fcAdvanceTimer);
    state.fcAdvanceTimer = setTimeout(() => stepFlashcard(1), 220);
}

/* ---------- CHẾ ĐỘ 2: DANH SÁCH SPEAKING ---------- */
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
            const key = getItemKey(item);
            const st = state.progress[key] || '';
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
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-GB';
    utter.rate = 0.94;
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

    searchInput.addEventListener('input', (e) => {
        handleGlobalSearch(e.target.value, true);
        renderAutocomplete();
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

    // Sort Dropdown (Topic Order, A-Z, Z-A, Least Mastered)
    const sortDropdown = document.getElementById('sort-dropdown');
    const sortTrigger = document.getElementById('sort-trigger');
    const sortMenu = document.getElementById('sort-menu');
    const sortHl = document.getElementById('sort-hl');
    const sortLabel = document.getElementById('sort-label');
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

    // Flashcard
    document.getElementById('flashcard-click-area').addEventListener('click', (e) => {
        if (e.target.closest('#fc-speak') || e.target.closest('#fc-ra-play') || e.target.closest('.ra-w')) return;
        if (e.currentTarget.dataset.swipeHandled === '1') {
            e.currentTarget.dataset.swipeHandled = '0';
            return;
        }
        flipFlashcard();
    });

    document.getElementById('fc-speak').addEventListener('click', (e) => {
        e.stopPropagation();
        const box = getActiveBox();
        if (box && box.items[state.fcIndex]) speakText(box.items[state.fcIndex].question);
    });

    document.getElementById('fc-prev').addEventListener('click', () => stepFlashcard(-1));
    document.getElementById('fc-next').addEventListener('click', () => stepFlashcard(1));
    document.getElementById('fc-mark-mastered').addEventListener('click', () => markCurrentFlashcard('mastered'));
    document.getElementById('fc-mark-review').addEventListener('click', () => markCurrentFlashcard('review'));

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
