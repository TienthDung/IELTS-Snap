/**
 * IELTS SNAP — Writing Studio Prototype Engine
 * Cung cấp bộ đề Task 1 & Task 2 mẫu, Editor đếm từ tự động lưu nháp, Timer,
 * Dàn ý 4 đoạn + Chèn nhanh từ vựng Band 8.0+ và Bài mẫu đối chiếu.
 */

const STORAGE_KEYS = {
    DRAFTS: 'lexicon_ielts_writing_drafts_v1',
    THEME: 'lexicon_ielts_theme_v1',
};

const WRITING_PROMPTS = [
    {
        id: 't2-tech-remote',
        task: 'Task 2',
        category: 'Opinion · Technology',
        title: 'Remote Work & Work-Life Balance',
        targetWords: 250,
        defaultMinutes: 40,
        question:
            'Many companies now allow employees to work remotely from home rather than commuting to an office. Do the advantages of this trend outweigh the disadvantages?',
        quickPhrases: [
            'From a broader perspective,',
            'Admittedly, one notable drawback is that',
            'Nevertheless, the long-term merits far outweigh',
            'In light of these considerations,',
        ],
        outline: [
            {
                stage: '01 · Introduction',
                tip: 'Paraphrase the prompt and state a clear thesis (advantages outweigh disadvantages).',
            },
            {
                stage: '02 · Body Paragraph 1 (Drawback)',
                tip: 'Acknowledge social isolation and blurred boundaries between home and work life.',
            },
            {
                stage: '03 · Body Paragraph 2 (Core Benefits)',
                tip: 'Highlight time saved from commuting, higher autonomy, and lower operational overhead.',
            },
            {
                stage: '04 · Conclusion',
                tip: 'Restate your stance and offer a concise forward-looking remark.',
            },
        ],
        lexis: [
            { phrase: 'eliminate daily commuting', meaning: 'loại bỏ việc đi lại hằng ngày' },
            { phrase: 'foster greater autonomy', meaning: 'thúc đẩy tính tự chủ cao hơn' },
            { phrase: 'blur personal boundaries', meaning: 'làm mờ ranh giới cá nhân' },
            { phrase: 'profound sense of isolation', meaning: 'cảm giác cô lập sâu sắc' },
        ],
        modelParagraphs: [
            'The shift toward **remote working** has transformed modern corporate culture, enabling staff to perform their duties outside traditional office spaces. Although this model introduces certain interpersonal challenges, I firmly believe that its practical benefits **far outweigh** the drawbacks.',
            'Admittedly, working exclusively from home can **blur personal boundaries** and create a **profound sense of isolation**. Without face-to-face interaction, spontaneous collaboration may suffer, and junior employees might find it harder to receive timely mentorship.',
            'Nevertheless, the advantages for both workers and employers are compelling. First, telecommuting helps **eliminate daily commuting**, freeing up hours that can be reinvested in family life or personal well-being. Second, flexible environments **foster greater autonomy**, which consistently translates into higher focus and productivity.',
            'In conclusion, while remote arrangements require deliberate effort to sustain team cohesion, the gains in time efficiency, flexibility, and workplace satisfaction make this shift overwhelmingly beneficial.',
        ],
    },
    {
        id: 't2-env-policy',
        task: 'Task 2',
        category: 'Discussion · Environment',
        title: 'Individual Action vs. Government Policy',
        targetWords: 250,
        defaultMinutes: 40,
        question:
            'Some people think environmental problems are too big for individuals to solve, while others believe individual actions still matter. Discuss both views and give your own opinion.',
        quickPhrases: [
            'On the one hand, proponents argue that',
            'On the other hand, grassroots habits',
            'Taking both perspectives into account,',
            'Ultimately, systemic legislation must be paired with',
        ],
        outline: [
            {
                stage: '01 · Introduction',
                tip: 'Present both viewpoints neutrally and preview your balanced opinion.',
            },
            {
                stage: '02 · View 1 (Government & Industry)',
                tip: 'Explain why industrial emissions and energy grids require binding state regulation.',
            },
            {
                stage: '03 · View 2 (Individual Impact)',
                tip: 'Show how consumer demand, recycling, and voting drive corporate accountability.',
            },
            {
                stage: '04 · Conclusion',
                tip: 'Synthesize both roles: top-down policy + bottom-up behavioral change.',
            },
        ],
        lexis: [
            { phrase: 'binding environmental legislation', meaning: 'luật môi trường có tính ràng buộc' },
            { phrase: 'curb carbon emissions', meaning: 'kiềm chế lượng khí thải carbon' },
            { phrase: 'collective consumer pressure', meaning: 'áp lực tập thể từ người tiêu dùng' },
            { phrase: 'catalyse sustainable practices', meaning: 'thúc đẩy các thói quen bền vững' },
        ],
        modelParagraphs: [
            'Addressing climate degradation has sparked debate over whether meaningful progress depends primarily on state intervention or personal responsibility. While top-down regulation is indispensable, I contend that **collective consumer pressure** plays an equally vital supporting role.',
            'On the one hand, governments possess the legal authority to **curb carbon emissions** at scale. Through **binding environmental legislation**, carbon pricing, and subsidies for clean energy, authorities can compel heavy industries to adopt greener technologies far faster than voluntary efforts ever could.',
            'On the other hand, individual choices gradually **catalyse sustainable practices** across markets. When millions of citizens reduce single-use plastics, choose public transit, and favor ethical brands, corporations are financially incentivized to reform their supply chains.',
            'In conclusion, neither governments nor citizens can tackle ecological crises in isolation; lasting progress requires strict public policy reinforced by conscious everyday habits.',
        ],
    },
    {
        id: 't2-urban-housing',
        task: 'Task 2',
        category: 'Problem & Solution · Cities',
        title: 'Urban Overcrowding & Living Costs',
        targetWords: 250,
        defaultMinutes: 40,
        question:
            'Rapid urbanisation has led to severe overcrowding and soaring housing costs in major cities. What are the main causes of this issue, and what measures can governments take?',
        quickPhrases: [
            'A primary driver of this phenomenon is',
            'To alleviate this mounting pressure,',
            'Another viable measure would be to',
            'By decentralising economic opportunities,',
        ],
        outline: [
            {
                stage: '01 · Introduction',
                tip: 'Paraphrase urban overcrowding & rising housing costs; outline causes and solutions.',
            },
            {
                stage: '02 · Causes',
                tip: 'Concentration of jobs/universities in megacities + limited land supply.',
            },
            {
                stage: '03 · Solutions',
                tip: 'Develop satellite towns, high-speed transit, and affordable public housing.',
            },
            {
                stage: '04 · Conclusion',
                tip: 'Summarize key causes and feasible policy interventions.',
            },
        ],
        lexis: [
            { phrase: 'disproportionate concentration of jobs', meaning: 'sự tập trung việc làm mất cân đối' },
            { phrase: 'alleviate housing shortages', meaning: 'giảm bớt tình trạng thiếu nhà ở' },
            { phrase: 'invest in satellite cities', meaning: 'đầu tư vào các đô thị vệ tinh' },
            { phrase: 'escalating cost of living', meaning: 'chi phí sinh hoạt leo thang' },
        ],
        modelParagraphs: [
            'Major metropolitan centres worldwide are grappling with congestion and an **escalating cost of living**. This trend stems largely from centralised economic growth, yet it can be mitigated through strategic urban planning.',
            'The foremost cause is a **disproportionate concentration of jobs**, higher education, and healthcare within capital cities. As young professionals migrate inward in search of upward mobility, housing demand rapidly outpaces available land.',
            'To **alleviate housing shortages**, governments should **invest in satellite cities** connected by reliable high-speed rail. Offering tax incentives to firms that relocate outside congested cores will naturally redistribute population density alongside expanded social housing.',
            'In summary, decentralising employment hubs and upgrading regional transit offer practical pathways toward more liveable and affordable cities.',
        ],
    },
    {
        id: 't1-line-energy',
        task: 'Task 1',
        category: 'Line Graph · Energy',
        title: 'Renewable Energy Share (2000–2025)',
        targetWords: 150,
        defaultMinutes: 20,
        question:
            'The line graph compares the percentage of electricity generated from solar, wind, and hydroelectric sources in three European countries between 2000 and 2025.',
        quickPhrases: [
            'Overall, it is clear that',
            'experienced a marked upward trajectory',
            'By contrast, hydroelectric output remained',
            'reached a peak of approximately',
        ],
        outline: [
            {
                stage: '01 · Introduction',
                tip: 'Paraphrase what the line graph shows (sources, countries, timeframe).',
            },
            {
                stage: '02 · Overview',
                tip: 'Highlight overall upward trend in wind & solar; stability in hydro.',
            },
            {
                stage: '03 · Body 1 (Wind & Solar)',
                tip: 'Compare starting figures in 2000 and sharp growth after 2010.',
            },
            {
                stage: '04 · Body 2 (Hydro & Crossings)',
                tip: 'Report steady hydro plateau and where solar overtook other sources.',
            },
        ],
        lexis: [
            { phrase: 'marked upward trajectory', meaning: 'quỹ đạo tăng trưởng rõ rệt' },
            { phrase: 'remained relatively plateaued', meaning: 'duy trì khá đi ngang' },
            { phrase: 'overtook its counterparts', meaning: 'vượt qua các nguồn tương ứng khác' },
            { phrase: 'accounted for just over', meaning: 'chiếm nhỉnh hơn một chút' },
        ],
        modelParagraphs: [
            'The line graph illustrates the proportion of electricity produced via solar, wind, and hydroelectric power across three European nations from 2000 to 2025.',
            'Overall, wind and solar generation followed a **marked upward trajectory** over the 25-year period, whereas hydroelectric output **remained relatively plateaued** despite starting as the dominant source.',
            'In 2000, solar power **accounted for just over** 2% of total electricity, before surging steadily after 2012 to reach nearly 28% by 2025. Wind energy exhibited a similar pattern, climbing from 6% to roughly 34%, where it **overtook its counterparts**.',
            'Meanwhile, hydroelectricity hovered consistently between 20% and 24% throughout the timeframe, experiencing only minor seasonal fluctuations.',
        ],
    },
    {
        id: 't1-bar-transport',
        task: 'Task 1',
        category: 'Bar Chart · Commuting',
        title: 'Commuter Transport Modes by Age',
        targetWords: 150,
        defaultMinutes: 20,
        question:
            'The bar chart shows the percentage of commuters using cars, buses, bicycles, and trains across four age groups in a major city in 2024.',
        quickPhrases: [
            'As can be seen from the chart,',
            'was the predominant mode among',
            'Conversely, cycling was noticeably',
            'A similar disparity is evident in',
        ],
        outline: [
            {
                stage: '01 · Introduction',
                tip: 'Restate the chart topic: four transport modes across four age brackets in 2024.',
            },
            {
                stage: '02 · Overview',
                tip: 'Cars dominated middle-aged groups; public transit & cycling led among younger adults.',
            },
            {
                stage: '03 · Body 1 (18–25 & 26–40)',
                tip: 'Detail higher train, bus, and cycling shares among younger commuters.',
            },
            {
                stage: '04 · Body 2 (41–55 & 56+)',
                tip: 'Contrast heavy car reliance with sharp decline in bicycle usage.',
            },
        ],
        lexis: [
            { phrase: 'predominant mode of transport', meaning: 'phương tiện di chuyển chủ đạo' },
            { phrase: 'exhibited a steady decline', meaning: 'cho thấy sự sụt giảm đều đặn' },
            { phrase: 'nearly double the figure for', meaning: 'gần gấp đôi con số của' },
            { phrase: 'public transit reliance', meaning: 'sự phụ thuộc vào giao thông công cộng' },
        ],
        modelParagraphs: [
            'The bar chart compares the proportions of urban commuters travelling by car, bus, bicycle, and train across four age demographics in 2024.',
            'Overall, private cars were the **predominant mode of transport** for commuters aged over 40, while younger adults showed significantly stronger **public transit reliance** and cycling participation.',
            'Among 18-to-25-year-olds, buses and trains together represented roughly 65% of journeys, and cycling stood at 18% — **nearly double the figure for** those aged 41–55. Car usage was lowest in this youngest bracket at only 17%.',
            'By contrast, car dependency peaked at 62% among commuters aged 41–55, while bicycle commuting **exhibited a steady decline** with age, falling to just 4% in the 56+ group.',
        ],
    },
    {
        id: 't1-process-glass',
        task: 'Task 1',
        category: 'Process · Recycling',
        title: 'Glass Bottle Recycling Process',
        targetWords: 150,
        defaultMinutes: 20,
        question:
            'The diagram illustrates the stages involved in collecting, cleaning, melting, and remanufacturing used glass bottles into new containers.',
        quickPhrases: [
            'Overall, the circular process comprises',
            'At the initial stage,',
            'Subsequently, the crushed cullet is',
            'Finally, the newly moulded bottles are',
        ],
        outline: [
            {
                stage: '01 · Introduction',
                tip: 'Describe the diagram: circular process of recycling used glass into new bottles.',
            },
            {
                stage: '02 · Overview',
                tip: 'Mention the total number of main stages and that it forms a closed loop.',
            },
            {
                stage: '03 · Body 1 (Collection & Crushing)',
                tip: 'Use passive voice for sorting by colour, washing, and crushing into cullet.',
            },
            {
                stage: '04 · Body 2 (Melting & Distribution)',
                tip: 'Describe high-temperature furnace melting, moulding, and retail delivery.',
            },
        ],
        lexis: [
            { phrase: 'closed-loop recycling cycle', meaning: 'chu trình tái chế khép kín' },
            { phrase: 'sorted according to colour', meaning: 'được phân loại theo màu sắc' },
            { phrase: 'subjected to intense heat', meaning: 'chịu tác động của nhiệt độ cao' },
            { phrase: 'reintroduced into retail', meaning: 'được đưa trở lại hệ thống bán lẻ' },
        ],
        modelParagraphs: [
            'The diagram outlines the sequential stages by which discarded glass bottles are collected, processed, and transformed into new packaging.',
            'Overall, this **closed-loop recycling cycle** consists of six primary steps, progressing from consumer collection and colour sorting to high-temperature remoulding.',
            'Initially, used bottles are deposited at recycling banks, transported to a treatment plant, and **sorted according to colour** (clear, green, or brown). They are then thoroughly washed to remove impurities before being crushed into small fragments known as cullet.',
            'Subsequently, the cullet is **subjected to intense heat** inside a furnace until molten, poured into moulds to form new bottles, and finally **reintroduced into retail** shelves for consumer reuse.',
        ],
    },
];

WRITING_PROMPTS.forEach((p) => {
    p.dateKey = p.id;
    p._searchText = [p.title, p.category, p.task, p.question, p.lexis.map((l) => l.phrase).join(' ')].join(' ').toLowerCase();
});

const state = {
    prompts: WRITING_PROMPTS,
    boxes: WRITING_PROMPTS, // tương thích Mobile Floating Dock (ui-mobile.js)
    taskFilter: 'all', // 'all' | 'Task 1' | 'Task 2'
    activeBoxKey: null, // prompt.id
    settingsOpen: false,
    theme: 'light',
    studyMode: 'flashcard', // 'flashcard' (Write) | 'list' (Outline) | 'context' (Model)
    drafts: {}, // { [promptId]: string }
    timerSeconds: 40 * 60,
    timerRunning: false,
    timerId: null,
    searchOpen: false,
    lastSearchQuery: '',
};

const listeners = {};
function on(eventName, fn) {
    if (!listeners[eventName]) listeners[eventName] = [];
    listeners[eventName].push(fn);
}
function emit(eventName, payload) {
    (listeners[eventName] || []).forEach((fn) => fn(payload));
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function countWords(text) {
    const trimmed = String(text || '').trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
}

function loadDrafts() {
    try {
        state.drafts = JSON.parse(localStorage.getItem(STORAGE_KEYS.DRAFTS) || '{}');
    } catch {
        state.drafts = {};
    }
}

function saveDrafts() {
    try {
        localStorage.setItem(STORAGE_KEYS.DRAFTS, JSON.stringify(state.drafts));
    } catch { }
}

function getActivePrompt() {
    return state.prompts.find((p) => p.id === state.activeBoxKey) || null;
}

/* ---------- THEME (DÙNG CHUNG VỚI READING & SPEAKING) ---------- */
function applyTheme(theme) {
    const isDark = theme === 'dark';
    state.theme = isDark ? 'dark' : 'light';

    if (isDark) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');

    const btn = document.getElementById('btn-theme-toggle');
    const descEl = document.getElementById('theme-status-desc');
    if (btn) btn.setAttribute('aria-checked', String(isDark));
    if (descEl) descEl.textContent = isDark ? 'Dark Mode' : 'Light Mode';

    try {
        localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
    } catch { }
}

function initTheme() {
    let saved = 'light';
    try {
        saved = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
    } catch { }
    applyTheme(saved);
}

function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
}

/* ---------- DASHBOARD ---------- */
function renderDashboard() {
    const savedCount = state.prompts.filter((p) => countWords(state.drafts[p.id]) > 0).length;
    document.getElementById('stat-total').textContent = state.prompts.length;
    document.getElementById('stat-tasks').textContent = '2';
    document.getElementById('stat-drafts').textContent = savedCount;

    const grid = document.getElementById('boxes-grid');
    grid.innerHTML = '';

    const visible = state.prompts.filter((p) => state.taskFilter === 'all' || p.task === state.taskFilter);
    const frag = document.createDocumentFragment();

    visible.forEach((p) => {
        const words = countWords(state.drafts[p.id]);
        const pct = Math.min(100, Math.round((words / p.targetWords) * 100));
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'date-box wr-prompt-tile';
        card.innerHTML = `
      <div>
        <div class="box-top">
          <span class="pos-pill">${escapeHtml(p.category)}</span>
          <span class="box-count-pill">${p.targetWords}+ words</span>
        </div>
        <div class="box-date-short is-topic-title" style="margin-top:6px;">${escapeHtml(p.title)}</div>
        <p class="wr-tile-excerpt">${escapeHtml(p.question)}</p>
      </div>
      <div class="box-footer">
        <div class="box-progress-row">
          <span>${words > 0 ? `Draft: ${words}/${p.targetWords}w` : 'Not started'}</span>
          <span>${pct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
        card.addEventListener('click', () => openStudyBox(p.id));
        frag.appendChild(card);
    });
    grid.appendChild(frag);
}

function filterPrompts(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return state.prompts.filter((p) => p._searchText.includes(q));
}

function handleGlobalSearch(query) {
    const q = query.trim();
    const toolbar = document.getElementById('boxes-toolbar');
    const grid = document.getElementById('boxes-grid');
    const resultsEl = document.getElementById('global-search-results');

    state.lastSearchQuery = query;
    if (q && (state.activeBoxKey || state.settingsOpen)) {
        navigateToDashboard(true);
    }

    if (!q) {
        if (toolbar) toolbar.classList.remove('hidden');
        grid.classList.remove('hidden');
        resultsEl.classList.add('hidden');
        resultsEl.innerHTML = '';
        return;
    }

    if (toolbar) toolbar.classList.add('hidden');
    grid.classList.add('hidden');
    resultsEl.classList.remove('hidden');

    const matched = filterPrompts(q);
    if (!matched.length) {
        resultsEl.innerHTML = `<div class="empty-state glass-panel">No writing prompts matched "${escapeHtml(query)}".</div>`;
        return;
    }

    resultsEl.innerHTML = matched
        .map(
            (p) => `
      <div class="vocab-row glass-panel" style="cursor:pointer;" data-open-prompt="${escapeHtml(p.id)}">
        <div>
          <div class="vocab-row-head">
            <span class="vocab-row-term">${escapeHtml(p.title)}</span>
            <span class="study-date-badge" style="margin:0;">${escapeHtml(p.category)}</span>
          </div>
          <div class="vocab-row-example">${escapeHtml(p.question)}</div>
        </div>
      </div>`
        )
        .join('');

    resultsEl.querySelectorAll('[data-open-prompt]').forEach((row) => {
        row.addEventListener('click', () => openStudyBox(row.dataset.openPrompt));
    });
}

function stopModelSpeech() {
    if (window.IELTSSnapVoice) window.IELTSSnapVoice.stop();
    const speakBtn = document.getElementById('wr-model-speak-btn');
    if (speakBtn) {
        speakBtn.classList.remove('is-playing');
        speakBtn.textContent = 'Listen';
    }
}

/* ---------- NAVIGATION ---------- */
function openSettings() {
    stopTimer();
    stopModelSpeech();
    state.activeBoxKey = null;
    state.settingsOpen = true;
    emit('search:close', { clearQuery: true });

    document.getElementById('view-dashboard').classList.add('hidden');
    document.getElementById('view-study').classList.add('hidden');
    document.getElementById('view-settings').classList.remove('hidden');
    document.getElementById('btn-back').classList.remove('hidden');

    emit('view:settings');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openStudyBox(promptId) {
    const prompt = state.prompts.find((p) => p.id === promptId);
    if (!prompt) return;

    stopTimer();
    stopModelSpeech();
    emit('search:close', { clearQuery: true });

    state.activeBoxKey = promptId;
    state.settingsOpen = false;
    state.timerSeconds = prompt.defaultMinutes * 60;
    updateTimerDisplay();

    document.getElementById('view-dashboard').classList.add('hidden');
    document.getElementById('view-settings').classList.add('hidden');
    document.getElementById('view-study').classList.remove('hidden');
    document.getElementById('btn-back').classList.remove('hidden');

    renderStudyWorkspace(prompt);
    switchStudyMode('flashcard');
    emit('view:study', { dateKey: promptId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navigateToDashboard(keepSearch = false) {
    stopTimer();
    stopModelSpeech();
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
    if (state.studyMode !== mode) stopModelSpeech();
    state.studyMode = mode;
    const modes = ['flashcard', 'list', 'context'];
    const index = Math.max(0, modes.indexOf(mode));

    modes.forEach((m) => {
        document.getElementById(`mode-${m}`).classList.toggle('hidden', m !== mode);
    });

    emit('mode:change', { mode, index });
}

/* ---------- WRITING STUDIO LOGIC ---------- */
function updateTimerDisplay() {
    const m = Math.floor(state.timerSeconds / 60);
    const s = state.timerSeconds % 60;
    const el = document.getElementById('wr-timer-display');
    const toggleBtn = document.getElementById('wr-timer-toggle');
    if (el) el.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    if (toggleBtn) toggleBtn.textContent = state.timerRunning ? 'Pause' : 'Start';
}

function stopTimer() {
    state.timerRunning = false;
    clearInterval(state.timerId);
    state.timerId = null;
    updateTimerDisplay();
}

function toggleTimer() {
    if (state.timerRunning) {
        stopTimer();
        return;
    }
    state.timerRunning = true;
    updateTimerDisplay();
    state.timerId = setInterval(() => {
        if (state.timerSeconds <= 0) {
            stopTimer();
            showToast('Time is up! Review your essay.');
            return;
        }
        state.timerSeconds--;
        updateTimerDisplay();
    }, 1000);
}

function updateWordStats(text, targetWords) {
    const words = countWords(text);
    const pct = Math.min(100, Math.round((words / targetWords) * 100));
    document.getElementById('wr-word-count').textContent = words;
    document.getElementById('wr-word-target').textContent = `/ ${targetWords} words`;
    document.getElementById('wr-word-fill').style.width = `${pct}%`;
}

function insertTextAtCursor(phrase) {
    const editor = document.getElementById('wr-editor');
    const prompt = getActivePrompt();
    if (!editor || !prompt) return;

    const start = editor.selectionStart ?? editor.value.length;
    const end = editor.selectionEnd ?? editor.value.length;
    const before = editor.value.slice(0, start);
    const after = editor.value.slice(end);
    const needsSpace = before.length > 0 && !/\s$/.test(before);
    const insertVal = (needsSpace ? ' ' : '') + phrase + ' ';

    editor.value = before + insertVal + after;
    const nextPos = before.length + insertVal.length;
    editor.setSelectionRange(nextPos, nextPos);
    editor.focus();

    state.drafts[prompt.id] = editor.value;
    saveDrafts();
    updateWordStats(editor.value, prompt.targetWords);
    showToast(`Inserted "${phrase}"`);
}

function renderBoldHighlights(text) {
    return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<span class="highlight-term">$1</span>');
}

function renderStudyWorkspace(prompt) {
    document.getElementById('study-date-label').textContent = prompt.task.toUpperCase();
    document.getElementById('study-box-title').textContent = prompt.title;
    document.getElementById('study-box-meta').textContent = `${prompt.category} · Target ${prompt.targetWords}+ words`;

    document.getElementById('wr-prompt-badge').textContent = prompt.category;
    document.getElementById('wr-prompt-question').textContent = prompt.question;

    const editor = document.getElementById('wr-editor');
    editor.value = state.drafts[prompt.id] || '';
    updateWordStats(editor.value, prompt.targetWords);

    const quickEl = document.getElementById('wr-quick-chips');
    quickEl.innerHTML = prompt.quickPhrases
        .map((q) => `<button type="button" class="preview-chip wr-insert-btn" data-insert="${escapeHtml(q)}">+ ${escapeHtml(q)}</button>`)
        .join('');

    quickEl.querySelectorAll('[data-insert]').forEach((btn) => {
        btn.addEventListener('click', () => insertTextAtCursor(btn.dataset.insert));
    });

    // Tab 2: Outline & Lexis
    document.getElementById('wr-outline-list').innerHTML = prompt.outline
        .map(
            (step) => `
      <article class="glass-panel wr-outline-step">
        <span class="pos-pill">${escapeHtml(step.stage)}</span>
        <p>${escapeHtml(step.tip)}</p>
      </article>`
        )
        .join('');

    const lexisEl = document.getElementById('wr-lexis-list');
    lexisEl.innerHTML = prompt.lexis
        .map(
            (l) => `
      <button type="button" class="phrase-meaning-item wr-lexis-item" data-insert="${escapeHtml(l.phrase)}">
        <span class="pm-phrase">${escapeHtml(l.phrase)}</span>
        <span class="pm-sep" aria-hidden="true">→</span>
        <span class="pm-meaning">${escapeHtml(l.meaning)}</span>
      </button>`
        )
        .join('');

    lexisEl.querySelectorAll('[data-insert]').forEach((btn) => {
        btn.addEventListener('click', () => {
            insertTextAtCursor(btn.dataset.insert);
            switchStudyMode('flashcard');
        });
    });

    // Tab 3: Band 8+ Sample
    const modelText = prompt.modelParagraphs.join(' ').replace(/\*\*/g, '');
    document.getElementById('wr-model-title').textContent = prompt.title;
    document.getElementById('wr-model-words').textContent = `${countWords(modelText)} words`;
    document.getElementById('wr-model-body').innerHTML = prompt.modelParagraphs
        .map((p) => `<p>${renderBoldHighlights(p)}</p>`)
        .join('');

    const modelSpeakBtn = document.getElementById('wr-model-speak-btn');
    if (modelSpeakBtn) {
        modelSpeakBtn.classList.remove('is-playing');
        modelSpeakBtn.textContent = 'Listen';
        modelSpeakBtn.onclick = () => {
            const Voice = window.IELTSSnapVoice;
            if (!Voice || !Voice.isSupported()) return;
            if (modelSpeakBtn.classList.contains('is-playing')) {
                stopModelSpeech();
                return;
            }
            modelSpeakBtn.classList.add('is-playing');
            modelSpeakBtn.textContent = 'Stop';
            Voice.speakPassage(modelText, {
                onEnd: () => {
                    modelSpeakBtn.classList.remove('is-playing');
                    modelSpeakBtn.textContent = 'Listen';
                },
                onStop: () => {
                    modelSpeakBtn.classList.remove('is-playing');
                    modelSpeakBtn.textContent = 'Listen';
                },
                onError: () => {
                    modelSpeakBtn.classList.remove('is-playing');
                    modelSpeakBtn.textContent = 'Listen';
                },
            });
        };
    }
}

let toastTimer;
function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('visible'), 2600);
}

/* ---------- EXPORT SHARED API FOR UI-DESKTOP.JS & UI-MOBILE.JS ---------- */
window.LexiconApp = {
    state,
    on,
    emit,
    getActiveBox: getActivePrompt,
    openStudyBox,
    openSettings,
    applyTheme,
    toggleTheme,
    navigateToDashboard,
    switchStudyMode,
    handleGlobalSearch,
    flipFlashcard: () => {},
    stepFlashcard: () => {},
    markCurrentFlashcard: () => {},
    speakText: (text) => {
        if (window.IELTSSnapVoice) window.IELTSSnapVoice.speakTerm(text);
    },
    showToast,
};

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    loadDrafts();
    renderDashboard();

    const themeToggleBtn = document.getElementById('btn-theme-toggle');
    if (themeToggleBtn) themeToggleBtn.addEventListener('click', toggleTheme);

    document.querySelectorAll('#wr-task-filter .filter-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('#wr-task-filter .filter-pill').forEach((p) => p.classList.remove('active'));
            pill.classList.add('active');
            state.taskFilter = pill.dataset.task;
            renderDashboard();
        });
    });

    // Search + Autocomplete đồng bộ với Reading & Speaking
    const searchAnchor = document.getElementById('search-anchor');
    const searchInput = document.getElementById('global-search');
    const acDrop = document.getElementById('search-autocomplete');
    const acPill = document.getElementById('search-ac-pill');
    const acList = document.getElementById('search-ac-list');
    let acItems = [];
    let acIndex = -1;
    let searchDebounceTimer = 0;

    function setAcOpen(open) {
        if (!searchAnchor || !searchInput) return;
        searchAnchor.classList.toggle('is-ac-open', open);
        searchInput.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (!open) searchInput.removeAttribute('aria-activedescendant');
    }

    function paintAc(jump) {
        if (!acList || !acPill) return;
        acList.querySelectorAll('.ac-item').forEach((el, i) => {
            el.setAttribute('aria-selected', i === acIndex ? 'true' : 'false');
        });
        if (jump) { acPill.style.transition = 'none'; void acPill.offsetWidth; }
        acPill.style.setProperty('--py', `${Math.max(0, acIndex) * 40}px`);
        acPill.style.setProperty('--po', acIndex >= 0 ? '1' : '0');
        if (jump) { void acPill.offsetWidth; acPill.style.transition = ''; }
    }

    function renderAc() {
        if (!searchInput || !acList) return;
        const q = searchInput.value.trim();
        if (!q) { acItems = []; setAcOpen(false); return; }
        acItems = filterPrompts(q).slice(0, 5);
        acList.innerHTML = acItems.length
            ? acItems.map((p, i) => `
              <div class="ac-item" role="option" id="ac-opt-${i}" aria-selected="false" style="--i:${i}">
                <span class="ac-ic" aria-hidden="true">W</span>
                <span class="ac-text">${escapeHtml(p.title)}</span>
                <span class="ac-meta">${escapeHtml(p.task)}</span>
                <span class="ac-enter" aria-hidden="true">↵</span>
              </div>`).join('')
            : '<div class="ac-empty">No matching prompts</div>';
        setAcOpen(true);
        acIndex = acItems.length ? 0 : -1;
        paintAc(true);
    }

    function chooseAc(index) {
        const chosen = acItems[index];
        if (!chosen) return;
        searchInput.value = '';
        setAcOpen(false);
        openStudyBox(chosen.id);
    }

    if (searchInput && acList && acDrop && searchAnchor) {
        searchInput.addEventListener('input', (e) => {
            const val = e.target.value;
            clearTimeout(searchDebounceTimer);
            if (!val.trim()) {
                handleGlobalSearch('');
                renderAc();
                return;
            }
            searchDebounceTimer = setTimeout(() => {
                handleGlobalSearch(val);
                renderAc();
            }, 100);
        });
        searchInput.addEventListener('focus', () => { if (searchInput.value.trim()) renderAc(); });
        searchInput.addEventListener('keydown', (e) => {
            const open = searchAnchor.classList.contains('is-ac-open');
            if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && acItems.length) {
                e.preventDefault();
                if (!open) { renderAc(); return; }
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
            if (i !== acIndex) { acIndex = i; paintAc(false); }
        });
        acList.addEventListener('click', (e) => {
            const row = e.target.closest('.ac-item');
            if (row) chooseAc(Array.prototype.indexOf.call(acList.children, row));
        });
        searchAnchor.addEventListener('focusout', (e) => {
            if (e.relatedTarget && !searchAnchor.contains(e.relatedTarget)) setAcOpen(false);
        });
        on('search:close', () => setAcOpen(false));
    }

    const editor = document.getElementById('wr-editor');
    if (editor) {
        editor.addEventListener('input', () => {
            const prompt = getActivePrompt();
            if (!prompt) return;
            state.drafts[prompt.id] = editor.value;
            saveDrafts();
            updateWordStats(editor.value, prompt.targetWords);
        });
    }

    document.getElementById('wr-clear-btn').addEventListener('click', () => {
        const prompt = getActivePrompt();
        if (!prompt || !editor) return;
        editor.value = '';
        delete state.drafts[prompt.id];
        saveDrafts();
        updateWordStats('', prompt.targetWords);
        showToast('Draft cleared');
    });

    document.getElementById('wr-timer-toggle').addEventListener('click', toggleTimer);
    document.getElementById('wr-timer-reset').addEventListener('click', () => {
        const prompt = getActivePrompt();
        stopTimer();
        state.timerSeconds = (prompt ? prompt.defaultMinutes : 40) * 60;
        updateTimerDisplay();
    });
});
