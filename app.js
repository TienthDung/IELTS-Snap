/**
 * LEXICON — Core Data & Learning Engine
 * Direct Data Source: ./data.xls
 * UI/UX được tách riêng sang ui-desktop.js và ui-mobile.js thông qua window.LexiconApp
 */

const STORAGE_KEYS = {
    PROGRESS: 'lexicon_ielts_progress_v1',
};

const state = {
    items: [],
    boxes: [], // [{ dateKey: '2026-12-09', shortLabel: '09.12.26', fullLabel: '09.12.2026', items: [...] }]
    sortBy: 'date-desc', // 'date-desc' | 'date-asc' | 'count-desc' | 'count-asc'
    progress: {}, // { "2026-12-09__supplement the diet of": "mastered" | "review" }
    activeBoxKey: null,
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
        return;
    }

    for (const box of sortedBoxes) {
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
          <span class="box-count-pill">${box.items.length} phrases</span>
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
        grid.appendChild(card);
    }
}

function handleGlobalSearch(query) {
    const q = query.trim().toLowerCase();
    const qDate = q.replace(/[\/\-]/g, '.');
    const toolbar = document.getElementById('boxes-toolbar');
    const grid = document.getElementById('boxes-grid');
    const resultsEl = document.getElementById('global-search-results');

    if (q && state.activeBoxKey) {
        navigateToDashboard(true);
    }

    if (!q) {
        if (toolbar) toolbar.classList.remove('hidden');
        grid.classList.remove('hidden');
        resultsEl.classList.add('hidden');
        resultsEl.innerHTML = '';
        return;
    }

    const matched = state.items.filter((it) => {
        const shortDot = it.shortLabel.toLowerCase();
        const fullDot = it.fullLabel.toLowerCase();
        const dateKeyLower = it.dateKey.toLowerCase();
        const rawDateLower = (it.rawDate || '').toLowerCase();
        const dateNoZero = fullDot.replace(/\b0(\d)/g, '$1');

        return (
            it.term.toLowerCase().includes(q) ||
            it.meaning.toLowerCase().includes(q) ||
            it.synonyms.some((s) => s.toLowerCase().includes(q)) ||
            shortDot.includes(qDate) ||
            fullDot.includes(qDate) ||
            dateNoZero.includes(qDate) ||
            dateKeyLower.includes(q) ||
            rawDateLower.includes(q)
        );
    });

    if (toolbar) toolbar.classList.add('hidden');
    grid.classList.add('hidden');
    resultsEl.classList.remove('hidden');

    if (matched.length === 0) {
        resultsEl.innerHTML = `<div class="empty-state glass-panel">No phrases matched "${escapeHtml(query)}".</div>`;
        return;
    }

    resultsEl.innerHTML = matched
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
}

/* ==========================================================================
   4. KHÔNG GIAN HỌC TẬP (STUDY CORE)
   ========================================================================== */

function getActiveBox() {
    return state.boxes.find((b) => b.dateKey === state.activeBoxKey) || null;
}

function openStudyBox(dateKey) {
    clearTimeout(state.fcAdvanceTimer);
    emit('search:close', { clearQuery: true });

    state.activeBoxKey = dateKey;
    state.fcIndex = 0;
    state.fcFlipped = false;
    state.listFilter = 'all';

    document.querySelectorAll('.filter-pill').forEach((p) => {
        p.classList.toggle('active', p.dataset.filter === 'all');
    });

    document.getElementById('view-dashboard').classList.add('hidden');
    document.getElementById('view-study').classList.remove('hidden');
    document.getElementById('btn-back').classList.remove('hidden');

    renderStudyHeader();
    switchStudyMode('flashcard');
    emit('view:study', { dateKey });
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navigateToDashboard(keepSearch = false) {
    clearTimeout(state.fcAdvanceTimer);
    state.activeBoxKey = null;

    document.getElementById('view-study').classList.add('hidden');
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

/* ---------- CHẾ ĐỘ 1: FLASHCARD ---------- */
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

    document.getElementById('fc-pos').textContent = item.partOfSpeech;
    document.getElementById('fc-pos-back').textContent = item.partOfSpeech;
    document.getElementById('fc-term').textContent = item.term;
    document.getElementById('fc-term-back').textContent = item.term;
    document.getElementById('fc-meaning').textContent = item.meaning || 'No meaning yet';
    document.getElementById('fc-example').innerHTML = item.example
        ? highlightTermInSentence(item.example, item.term)
        : '<span class="muted-text">No example sentence yet</span>';

    const synWrap = document.getElementById('fc-synonyms-wrap');
    const synContainer = document.getElementById('fc-synonyms');
    if (item.synonyms.length > 0) {
        synWrap.classList.remove('hidden');
        synContainer.innerHTML = item.synonyms
            .map((s) => `<span class="synonym-chip">${escapeHtml(s)}</span>`)
            .join('');
    } else {
        synWrap.classList.add('hidden');
    }

    document.getElementById('flashcard-inner').classList.toggle('is-flipped', state.fcFlipped);
}

function flipFlashcard() {
    state.fcFlipped = !state.fcFlipped;
    document.getElementById('flashcard-inner').classList.toggle('is-flipped', state.fcFlipped);
}

function stepFlashcard(delta) {
    const box = getActiveBox();
    if (!box) return;
    clearTimeout(state.fcAdvanceTimer);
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
        return;
    }

    container.innerHTML = filtered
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
    if (isCorrect) {
        state.quiz.score++;
        document.getElementById('quiz-score').textContent = `Correct: ${state.quiz.score}`;
        feedbackEl.textContent = 'Correct.';
        feedbackEl.style.color = 'var(--success)';
    } else {
        selectedBtn.classList.add('wrong');
        feedbackEl.textContent = `Correct answer: ${item.term}`;
        feedbackEl.style.color = '#b00010';
    }

    document.querySelectorAll('.quiz-blank').forEach((blank) => {
        blank.textContent = item.term;
    });

    const nextBtn = document.getElementById('quiz-next');
    nextBtn.textContent = state.quiz.current + 1 >= state.quiz.questions.length ? 'View Results' : 'Next Question';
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
    initData();

    // Lọc tìm kiếm khi gõ
    document.getElementById('global-search').addEventListener('input', (e) => {
        handleGlobalSearch(e.target.value);
    });

    // Sort Dropdown (theo ngày & theo số lượng cụm từ)
    const sortDropdown = document.getElementById('sort-dropdown');
    const sortTrigger = document.getElementById('sort-trigger');
    const sortMenu = document.getElementById('sort-menu');
    const sortLabel = document.getElementById('sort-label');

    const closeSortMenu = () => {
        sortDropdown.classList.remove('is-open');
        sortMenu.classList.add('hidden');
        sortTrigger.setAttribute('aria-expanded', 'false');
    };

    sortTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = sortMenu.classList.contains('hidden');
        sortDropdown.classList.toggle('is-open', willOpen);
        sortMenu.classList.toggle('hidden', !willOpen);
        sortTrigger.setAttribute('aria-expanded', String(willOpen));
    });

    sortMenu.querySelectorAll('.sort-option').forEach((opt) => {
        opt.addEventListener('click', () => {
            state.sortBy = opt.dataset.sort;
            sortLabel.textContent = opt.textContent;
            sortMenu.querySelectorAll('.sort-option').forEach((o) => {
                const active = o === opt;
                o.classList.toggle('active', active);
                o.setAttribute('aria-selected', String(active));
            });
            closeSortMenu();
            renderDashboard();
        });
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#sort-dropdown')) {
            closeSortMenu();
        }
    });

    // Tương tác Flashcard dùng chung
    document.getElementById('flashcard-click-area').addEventListener('click', (e) => {
        if (e.target.closest('#fc-speak')) return;
        if (e.currentTarget.dataset.swipeHandled === '1') {
            e.currentTarget.dataset.swipeHandled = '0';
            return;
        }
        flipFlashcard();
    });

    document.getElementById('fc-speak').addEventListener('click', (e) => {
        e.stopPropagation();
        const box = getActiveBox();
        if (box && box.items[state.fcIndex]) speakText(box.items[state.fcIndex].term);
    });

    document.getElementById('fc-prev').addEventListener('click', () => stepFlashcard(-1));
    document.getElementById('fc-next').addEventListener('click', () => stepFlashcard(1));
    document.getElementById('fc-mark-mastered').addEventListener('click', () => markCurrentFlashcard('mastered'));
    document.getElementById('fc-mark-review').addEventListener('click', () => markCurrentFlashcard('review'));

    // Chế độ danh sách
    document.querySelectorAll('.filter-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
            pill.classList.add('active');
            state.listFilter = pill.dataset.filter;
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
