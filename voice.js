/**
 * IELTS SNAP — Apple Liquid Glass Speech & Pronunciation Engine (voice.js)
 * - Tự động lọc & ưu tiên giọng tiếng Anh chất lượng cao (en-GB, en-US, en-AU) lên đầu danh sách.
 * - Hỗ trợ speakTerm(text) cho từ vựng/collocation và speakPassage(text, callbacks)
 *   tách câu theo dấu câu (., ?, !) kèm ánh xạ charIndex để đọc mượt đoạn dài trên Safari iPadOS.
 * - Lưu voiceURI và tốc độ đọc (rate: 0.8, 0.95, 1.1) vào localStorage.
 * - Quản lý bộ chọn giọng Liquid Glass (Dropdown Giọng UK/US/AU + Dropdown Tốc độ + Nút Nghe thử) trong Settings.
 */

(function initIELTSSnapVoice() {
    const VOICE_URI_KEY = 'ielts_snap_voice_uri_v1';
    const VOICE_RATE_KEY = 'ielts_snap_voice_rate_v1';
    const ALLOWED_RATES = [0.8, 0.95, 1.1];
    const DEFAULT_RATE = 0.95;
    const CANCEL_SETTLE_DELAY_MS = 65;

    const RATE_META = {
        '0.8': { value: 0.8, short: '0.8×', label: '0.8× · Slow', sub: 'Deliberate clarity (0.8×)' },
        '0.95': { value: 0.95, short: '0.95×', label: '0.95× · Natural', sub: 'Natural IELTS pace (0.95×)' },
        '1.1': { value: 1.1, short: '1.1×', label: '1.1× · Fast', sub: 'Fluent exam tempo (1.1×)' },
    };

    // Bộ 3 giọng chuẩn IELTS (UK / US / AU) luôn đảm bảo có mặt kể cả trên Chrome Android chỉ cài sẵn 1 gói giọng offline
    const CORE_LOCALE_PROFILES = [
        {
            voice: null,
            id: '__locale_en-GB',
            voiceURI: '__locale_en-GB',
            name: 'British English',
            displayName: 'British Standard',
            lang: 'en-GB',
            code: 'UK',
            region: 'British English',
            locale: 'en-GB',
            priority: 0,
            quality: 10,
            isFallback: true,
            isLocaleMode: true,
        },
        {
            voice: null,
            id: '__locale_en-US',
            voiceURI: '__locale_en-US',
            name: 'American English',
            displayName: 'American Standard',
            lang: 'en-US',
            code: 'US',
            region: 'American English',
            locale: 'en-US',
            priority: 1,
            quality: 9,
            isFallback: true,
            isLocaleMode: true,
        },
        {
            voice: null,
            id: '__locale_en-AU',
            voiceURI: '__locale_en-AU',
            name: 'Australian English',
            displayName: 'Australian Standard',
            lang: 'en-AU',
            code: 'AU',
            region: 'Australian English',
            locale: 'en-AU',
            priority: 2,
            quality: 8,
            isFallback: true,
            isLocaleMode: true,
        },
    ];

    const PREVIEW_SAMPLE =
        'Consistent practice with authentic academic collocations builds lasting fluency. How clearly does this voice sound to you?';

    const NOVELTY_VOICE_RX =
        /\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Junior|Organ|Princess|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox|espeak)\b/i;

    const PREMIUM_HINT_RX = /\b(Premium|Enhanced|Natural|Neural|Online|Siri|Studio|Wavenet)\b/i;

    const PREFERRED_NAMES_RX =
        /\b(Daniel|Serena|Oliver|Kate|Martha|Arthur|Stephanie|Sonia|Ryan|Libby|Maisie|Samantha|Ava|Allison|Alex|Nicky|Tom|Jenny|Aria|Guy|Karen|Lee|Catherine|Matilda|Gordon|Natasha|William|Google UK English|Google US English)\b/i;

    const ABBREV_END_RX =
        /(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|al|Fig|No|Vol|e\.g|i\.e|U\.K|U\.S|[A-Z])\.$/i;

    const synth = typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis
        : null;

    let englishVoices = [];
    let isRefreshingVoices = false;
    let savedVoiceURI = loadSavedVoiceURI();
    let currentRate = loadSavedRate();
    let activeSessionId = 0;
    let activeUtterance = null; // Giữ tham chiếu chống Safari/WebKit GC thu hồi giữa chừng
    let iosKeepAliveTimer = null;
    let speakDelayTimer = null; // Trì hoãn ngắn sau synth.cancel() để tránh mất tiếng trên Chrome/Edge/Safari
    let utteranceWatchdogTimer = null; // Watchdog chống treo cho giọng Online (Google / Microsoft Natural)
    let speakingState = false;
    let previewPlaying = false;
    const listeners = new Set();

    /* ---------- 1. LOCALSTORAGE PERSISTENCE ---------- */
    function loadSavedVoiceURI() {
        try {
            return localStorage.getItem(VOICE_URI_KEY) || '';
        } catch (e) {
            return '';
        }
    }

    function saveVoiceURI(uri) {
        savedVoiceURI = uri || '';
        try {
            if (savedVoiceURI) localStorage.setItem(VOICE_URI_KEY, savedVoiceURI);
            else localStorage.removeItem(VOICE_URI_KEY);
        } catch (e) {
            // Bỏ qua nếu trình duyệt chặn storage
        }
    }

    function normalizeRate(val) {
        const num = Number(val);
        if (!Number.isFinite(num)) return DEFAULT_RATE;
        let closest = DEFAULT_RATE;
        let minDiff = Infinity;
        ALLOWED_RATES.forEach((r) => {
            const diff = Math.abs(r - num);
            if (diff < minDiff) {
                minDiff = diff;
                closest = r;
            }
        });
        return closest;
    }

    function loadSavedRate() {
        try {
            const raw = localStorage.getItem(VOICE_RATE_KEY);
            return raw !== null ? normalizeRate(parseFloat(raw)) : DEFAULT_RATE;
        } catch (e) {
            return DEFAULT_RATE;
        }
    }

    function saveRate(rate) {
        currentRate = normalizeRate(rate);
        try {
            localStorage.setItem(VOICE_RATE_KEY, String(currentRate));
        } catch (e) {
            // Bỏ qua nếu trình duyệt chặn storage
        }
    }

    /* ---------- 2. LỌC & SẮP XẾP GIỌNG TIẾNG ANH CHẤT LƯỢNG CAO (DESKTOP + IOS + ANDROID) ---------- */
    function normalizeLang(lang) {
        let s = String(lang || '').trim().replace(/_/g, '-');
        // Chuẩn hóa mã ngôn ngữ 3 ký tự trên Samsung TTS / Google TTS Android (eng-GBR, eng-USA, eng-AUS, en-UK...)
        s = s.replace(/^eng(?=-|$)/i, 'en');
        s = s
            .replace(/^en-GBR\b/i, 'en-GB')
            .replace(/^en-UK\b/i, 'en-GB')
            .replace(/^en-USA\b/i, 'en-US')
            .replace(/^en-AUS\b/i, 'en-AU')
            .replace(/^en-CAN\b/i, 'en-CA')
            .replace(/^en-IRL\b/i, 'en-IE')
            .replace(/^en-NZL\b/i, 'en-NZ')
            .replace(/^en-IND\b/i, 'en-IN');
        return s;
    }

    function getLocalePriority(langNorm) {
        const lower = langNorm.toLowerCase();
        if (lower === 'en-gb' || lower.startsWith('en-gb-')) return 0;
        if (lower === 'en-us' || lower.startsWith('en-us-')) return 1;
        if (lower === 'en-au' || lower.startsWith('en-au-')) return 2;
        if (lower.startsWith('en')) return 3;
        return 99;
    }

    function getRegionMeta(langNorm) {
        const lower = langNorm.toLowerCase();
        if (lower.startsWith('en-gb')) return { code: 'UK', region: 'British English', locale: 'en-GB', standardLabel: 'British Standard' };
        if (lower.startsWith('en-us')) return { code: 'US', region: 'American English', locale: 'en-US', standardLabel: 'American Standard' };
        if (lower.startsWith('en-au')) return { code: 'AU', region: 'Australian English', locale: 'en-AU', standardLabel: 'Australian Standard' };
        if (lower.startsWith('en-ie')) return { code: 'IE', region: 'Irish English', locale: 'en-IE', standardLabel: 'Irish Standard' };
        if (lower.startsWith('en-ca')) return { code: 'CA', region: 'Canadian English', locale: 'en-CA', standardLabel: 'Canadian Standard' };
        if (lower.startsWith('en-nz')) return { code: 'NZ', region: 'New Zealand English', locale: 'en-NZ', standardLabel: 'New Zealand Standard' };
        if (lower.startsWith('en-in')) return { code: 'IN', region: 'Indian English', locale: 'en-IN', standardLabel: 'Indian Standard' };
        return { code: 'EN', region: 'English', locale: langNorm || 'en', standardLabel: 'English Standard' };
    }

    function cleanVoiceDisplayName(rawName, meta) {
        let name = String(rawName || '').trim();
        if (!name) return (meta && meta.standardLabel) || 'English Voice';

        // Chrome Android thường trả tên vùng dịch theo ngôn ngữ máy (vd: "Tiếng Anh Hoa Kỳ", "Tiếng Anh (Anh)", "English (United States)")
        if (
            /^Tiếng\s+Anh\b/i.test(name) ||
            /^English\s*\([^\x29]+\)$/i.test(name) ||
            /^English\s+(United Kingdom|United States|Australia|India|Canada|Ireland|New Zealand)$/i.test(name)
        ) {
            return (meta && meta.standardLabel) || 'English Standard';
        }

        // Mã giọng nội bộ Google TTS trên Android (vd: "en-gb-x-gba-local", "en-us-x-sfg#male_1-network")
        const androidCodec = name.match(/^en-[a-z]{2}-x-([a-z0-9]+)(?:[#_-]([a-z0-9_]+))?-(local|network)$/i);
        if (androidCodec) {
            const tag = androidCodec[1].toUpperCase();
            const mode = androidCodec[3].toLowerCase() === 'network' ? 'Online' : 'Device';
            return `Google ${(meta && meta.code) || 'EN'} · ${tag} (${mode})`;
        }

        const isNatural = /\b(Natural|Enhanced|Premium)\b/i.test(name);
        const qualityTag = name.match(/\b(Enhanced|Premium|Natural)\b/i);

        name = name
            .replace(/^Android\s+Speech\s+Recognition\s+and\s+Synthesis\s+from\s+Google\s+/i, 'Google ')
            .replace(/^com\.google\.android\.tts[:\s-]*/i, 'Google ')
            .replace(/^com\.samsung\.SMT[:\s-]*/i, 'Samsung ')
            .replace(/^Microsoft\s+/i, '')
            .replace(/\s+Online\s*\(Natural\)/i, '')
            .replace(/\s*-\s*English\s*\([^\x29]*\)/i, '')
            .replace(/^Google\s+UK\s+English\s+/i, 'Google UK ')
            .replace(/^Google\s+US\s+English$/i, 'Google US')
            .replace(/^Apple\s+/i, '')
            .replace(/\s*\(en[-_][A-Za-z]{2,3}\)/i, '')
            .trim();

        if (isNatural && qualityTag && !new RegExp(`\\b${qualityTag[1]}\\b`, 'i').test(name)) {
            name = `${name} (${qualityTag[1]})`;
        }
        return name || (meta && meta.standardLabel) || 'English Voice';
    }

    function scoreVoiceQuality(voice) {
        const name = String(voice.name || '');
        const uri = String(voice.voiceURI || '');
        let score = 0;

        if (PREMIUM_HINT_RX.test(name) || PREMIUM_HINT_RX.test(uri)) score += 50;
        if (PREFERRED_NAMES_RX.test(name)) score += 35;
        if (voice.localService) score += 12;
        if (/\bCompact\b/i.test(name) || /\bCompact\b/i.test(uri)) score -= 20;
        if (NOVELTY_VOICE_RX.test(name)) score -= 120;

        return score;
    }

    function describeVoice(voice) {
        const langNorm = normalizeLang(voice.lang);
        const meta = getRegionMeta(langNorm);
        const rawURI = String(voice.voiceURI || '').trim();
        const rawName = String(voice.name || '').trim();
        // Khóa định danh kết hợp cả URI + name + lang để không gộp nhầm các giọng có cùng voiceURI rỗng/chung trên Mobile
        const uniqueId = rawURI && rawName && rawURI !== rawName
            ? `${rawURI}||${rawName}||${langNorm}`
            : `${rawURI || rawName || 'voice'}||${langNorm}`;

        return {
            voice,
            id: uniqueId,
            voiceURI: rawURI || rawName || meta.locale,
            name: rawName,
            displayName: cleanVoiceDisplayName(rawName, meta),
            lang: langNorm,
            code: meta.code,
            region: meta.region,
            locale: meta.locale,
            priority: getLocalePriority(langNorm),
            quality: scoreVoiceQuality(voice),
            isFallback: false,
            isLocaleMode: false,
        };
    }

    /**
     * Luôn bảo đảm người dùng trên Mobile (đặc biệt Chrome Android chỉ báo 1 giọng en-US trong getVoices())
     * vẫn có đủ cả 3 chuẩn giọng IELTS (UK en-GB, US en-US, AU en-AU) để chuyển đổi qua cơ chế utter.lang!
     */
    function getDisplayVoiceList() {
        if (!englishVoices.length) return CORE_LOCALE_PROFILES;

        const hasLocale = {
            'en-gb': englishVoices.some((v) => v.locale.toLowerCase() === 'en-gb'),
            'en-us': englishVoices.some((v) => v.locale.toLowerCase() === 'en-us'),
            'en-au': englishVoices.some((v) => v.locale.toLowerCase() === 'en-au'),
        };

        const supplemented = englishVoices.slice();
        CORE_LOCALE_PROFILES.forEach((profile) => {
            if (!hasLocale[profile.locale.toLowerCase()]) {
                supplemented.push(profile);
            }
        });

        supplemented.sort((a, b) => {
            const tierA = a.priority <= 2 ? 0 : 1;
            const tierB = b.priority <= 2 ? 0 : 1;
            if (tierA !== tierB) return tierA - tierB;
            if (a.priority !== b.priority) return a.priority - b.priority;
            if (a.isLocaleMode !== b.isLocaleMode) return a.isLocaleMode ? 1 : -1;
            if (b.quality !== a.quality) return b.quality - a.quality;
            return a.displayName.localeCompare(b.displayName);
        });

        return supplemented;
    }

    function findVoiceInList(list, key) {
        if (!key) return null;
        const exact = list.find((v) => v.id === key || v.voiceURI === key);
        if (exact) return exact;
        if (key.indexOf('__fallback_') === 0 || key.indexOf('__locale_') === 0) {
            const targetLocale = key.replace(/^__(?:fallback|locale)_/, '').toLowerCase();
            const realMatch = list.find((v) => !v.isLocaleMode && v.locale.toLowerCase() === targetLocale);
            if (realMatch) return realMatch;
            return list.find((v) => v.locale.toLowerCase() === targetLocale) || null;
        }
        return null;
    }

    function getSelectedVoiceItem() {
        const list = getDisplayVoiceList();
        if (!list.length) return null;
        if (savedVoiceURI) {
            const matched = findVoiceInList(list, savedVoiceURI);
            if (matched) return matched;
        }
        return list[0];
    }

    function refreshVoices() {
        if (isRefreshingVoices) return englishVoices;
        isRefreshingVoices = true;

        try {
            if (!synth) {
                englishVoices = [];
            } else {
                let rawVoices = [];
                try {
                    rawVoices = synth.getVoices() || [];
                } catch (e) {
                    rawVoices = [];
                }

                const allEn = rawVoices
                    .filter((v) => {
                        const norm = normalizeLang(v.lang);
                        if (/^en(-|$)/i.test(norm)) return true;
                        // Dự phòng trường hợp Android TTS để v.lang rỗng nhưng tên giọng ghi English / Tiếng Anh
                        return !norm && /\b(English|Tiếng\s+Anh)\b/i.test(String(v.name || ''));
                    })
                    .map(describeVoice);

                const nonNovelty = allEn.filter((item) => !NOVELTY_VOICE_RX.test(item.name));
                const pool = nonNovelty.length > 0 ? nonNovelty : allEn;

                const seen = new Set();
                const deduped = [];
                pool.forEach((item) => {
                    if (!seen.has(item.id)) {
                        seen.add(item.id);
                        deduped.push(item);
                    }
                });

                // Đánh số hậu tố nếu có nhiều giọng trùng tên rút gọn trong cùng 1 vùng (vd: 2 giọng Google UK trên Android)
                const labelCount = {};
                deduped.forEach((item) => {
                    const k = `${item.code}::${item.displayName}`;
                    labelCount[k] = (labelCount[k] || 0) + 1;
                });
                const labelIndex = {};
                deduped.forEach((item) => {
                    const k = `${item.code}::${item.displayName}`;
                    if (labelCount[k] > 1) {
                        labelIndex[k] = (labelIndex[k] || 0) + 1;
                        item.displayName = `${item.displayName} #${labelIndex[k]}`;
                    }
                });

                deduped.sort((a, b) => {
                    const tierA = a.priority <= 2 ? 0 : 1;
                    const tierB = b.priority <= 2 ? 0 : 1;
                    if (tierA !== tierB) return tierA - tierB;
                    if (a.priority !== b.priority) return a.priority - b.priority;
                    if (b.quality !== a.quality) return b.quality - a.quality;
                    return a.displayName.localeCompare(b.displayName);
                });

                const coreAccents = deduped.filter((v) => v.priority <= 2);
                const otherAccents = deduped.filter((v) => v.priority > 2);
                englishVoices = coreAccents.concat(otherAccents);

                const displayList = getDisplayVoiceList();
                if (displayList.length > 0) {
                    if (!savedVoiceURI) {
                        savedVoiceURI = displayList[0].id;
                    } else if (savedVoiceURI.indexOf('__fallback_') === 0 || savedVoiceURI.indexOf('__locale_') === 0) {
                        const targetLocale = savedVoiceURI.replace(/^__(?:fallback|locale)_/, '').toLowerCase();
                        const realPromoted = englishVoices.find((v) => v.locale.toLowerCase() === targetLocale);
                        if (realPromoted) {
                            saveVoiceURI(realPromoted.id);
                        }
                    }
                }
            }
        } finally {
            isRefreshingVoices = false;
        }

        notifyListeners();
        return englishVoices;
    }

    function getSelectedVoice() {
        const item = getSelectedVoiceItem();
        if (!item || item.isFallback || item.isLocaleMode) return null;
        if (synth) {
            try {
                const liveVoices = synth.getVoices() || [];
                const live =
                    liveVoices.find((v) => v.voiceURI === item.voiceURI && v.name === item.name) ||
                    liveVoices.find((v) => v.voiceURI === item.voiceURI) ||
                    liveVoices.find((v) => v.name === item.name);
                if (live) return live;
            } catch (e) {
                // ignore
            }
        }
        return item.voice;
    }

    /* ---------- 3. TÁCH CÂU THÔNG MINH CHO SAFARI IPADOS ---------- */
    function splitIntoSentences(rawText) {
        const source = String(rawText || '');
        if (!source.trim()) return [];

        const chunks = [];
        let start = 0;
        const len = source.length;

        const pushChunk = (from, to) => {
            let s = from;
            let e = to;
            while (s < e && /\s/.test(source[s])) s++;
            while (e > s && /\s/.test(source[e - 1])) e--;
            if (e <= s) return;

            const slice = source.slice(s, e);
            if (slice.length > 230) {
                let subStart = s;
                let cursor = s;
                while (cursor < e) {
                    const ch = source[cursor];
                    const spanLen = cursor - subStart;
                    if ((ch === ';' || (ch === ',' && spanLen > 140)) && cursor + 1 < e && /\s/.test(source[cursor + 1])) {
                        let cs = subStart;
                        let ce = cursor + 1;
                        while (cs < ce && /\s/.test(source[cs])) cs++;
                        while (ce > cs && /\s/.test(source[ce - 1])) ce--;
                        if (ce > cs) {
                            chunks.push({ text: source.slice(cs, ce), offset: cs });
                        }
                        subStart = cursor + 1;
                    }
                    cursor++;
                }
                if (subStart < e) {
                    let cs = subStart;
                    let ce = e;
                    while (cs < ce && /\s/.test(source[cs])) cs++;
                    while (ce > cs && /\s/.test(source[ce - 1])) ce--;
                    if (ce > cs) chunks.push({ text: source.slice(cs, ce), offset: cs });
                }
                return;
            }

            chunks.push({ text: slice, offset: s });
        };

        let i = 0;
        while (i < len) {
            const ch = source[i];
            if (ch === '.' || ch === '?' || ch === '!') {
                const isDecimal =
                    ch === '.' &&
                    i > 0 &&
                    i + 1 < len &&
                    /\d/.test(source[i - 1]) &&
                    /\d/.test(source[i + 1]);

                if (!isDecimal) {
                    let endPunct = i + 1;
                    while (endPunct < len && /[.?!]/.test(source[endPunct])) endPunct++;
                    while (endPunct < len && /['"”’\x29\]]/.test(source[endPunct])) endPunct++;

                    const candidateBefore = source.slice(start, i + 1).trim();
                    const isAbbrev = ch === '.' && ABBREV_END_RX.test(candidateBefore);
                    const followedByBoundary = endPunct >= len || /\s/.test(source[endPunct]);

                    if (!isAbbrev && followedByBoundary) {
                        pushChunk(start, endPunct);
                        start = endPunct;
                        i = endPunct;
                        continue;
                    }
                }
            }
            i++;
        }

        if (start < len) {
            pushChunk(start, len);
        }

        return chunks;
    }

    /* ---------- 4. WATCHDOG, CANCEL DELAY & SPEECH SYNTHESIS ENGINE ---------- */
    function clearSpeakDelay() {
        if (speakDelayTimer) {
            clearTimeout(speakDelayTimer);
            speakDelayTimer = null;
        }
    }

    function clearUtteranceWatchdog() {
        if (utteranceWatchdogTimer) {
            clearInterval(utteranceWatchdogTimer);
            utteranceWatchdogTimer = null;
        }
    }

    function clearKeepAlive() {
        if (iosKeepAliveTimer) {
            clearInterval(iosKeepAliveTimer);
            iosKeepAliveTimer = null;
        }
    }

    function startKeepAlive() {
        clearKeepAlive();
        if (!synth) return;
        iosKeepAliveTimer = setInterval(() => {
            if (!speakingState) {
                clearKeepAlive();
                return;
            }
            if (synth.speaking && synth.paused) {
                try {
                    synth.resume();
                } catch (e) {
                    // ignore
                }
            }
        }, 8000);
    }

    function estimateMaxUtteranceMs(text) {
        const chars = Math.max(String(text || '').length, 12);
        const rate = Math.max(currentRate || DEFAULT_RATE, 0.5);
        const estimated = Math.ceil((chars * 90) / rate) + 5000;
        return Math.min(30000, Math.max(5500, estimated));
    }

    function startUtteranceWatchdog(sessionId, text, getState, onStallOrSilentEnd) {
        clearUtteranceWatchdog();
        if (!synth) return;

        const maxDurationMs = estimateMaxUtteranceMs(text);
        const createdTs = Date.now();
        let idleTicksAfterStart = 0;

        utteranceWatchdogTimer = setInterval(() => {
            if (sessionId !== activeSessionId) {
                clearUtteranceWatchdog();
                return;
            }

            const now = Date.now();
            const stateSnapshot = getState();
            const hasStarted = stateSnapshot.hasStarted;
            const lastActivityTs = stateSnapshot.lastActivityTs;
            const isEngineBusy = Boolean(synth.speaking || synth.pending);

            // Trường hợp 1: Đã phát xong nhưng giọng Online quên bắn onend
            if (!isEngineBusy && (hasStarted || now - createdTs > 2400)) {
                idleTicksAfterStart++;
                if (idleTicksAfterStart >= 2) {
                    clearUtteranceWatchdog();
                    onStallOrSilentEnd('silent-end');
                    return;
                }
            } else {
                idleTicksAfterStart = 0;
            }

            // Trường hợp 2: Giọng Online bị treo quá thời lượng câu hoặc đứng im không có tín hiệu
            const totalElapsed = now - createdTs;
            const sinceActivity = now - lastActivityTs;
            const neverStartedHang = !hasStarted && totalElapsed > 6500;
            const midSentenceHang = totalElapsed > maxDurationMs && sinceActivity > 5500;

            if (neverStartedHang || midSentenceHang) {
                clearUtteranceWatchdog();
                try {
                    synth.cancel();
                } catch (e) {
                    // ignore
                }
                onStallOrSilentEnd('timeout');
            }
        }, 550);
    }

    function resetSpeechSession(preservePreview = false) {
        activeSessionId++;
        clearSpeakDelay();
        clearUtteranceWatchdog();
        clearKeepAlive();
        activeUtterance = null;

        const engineBusy = Boolean(synth && (synth.speaking || synth.pending || synth.paused));
        const wasActive = speakingState || previewPlaying || engineBusy;

        speakingState = false;
        if (!preservePreview) {
            previewPlaying = false;
        }

        if (synth && engineBusy) {
            try {
                synth.cancel();
            } catch (e) {
                // ignore
            }
        }

        return { engineBusy, wasActive };
    }

    function stop() {
        const result = resetSpeechSession(false);
        if (result.wasActive) notifyListeners();
    }

    function enqueueUtterance(sessionId, utter, needsSettleDelay, onErrorCallback) {
        const fireSpeak = () => {
            speakDelayTimer = null;
            if (sessionId !== activeSessionId || !synth) return;
            try {
                if (synth.paused) synth.resume();
                synth.speak(utter);
            } catch (err) {
                clearUtteranceWatchdog();
                clearKeepAlive();
                activeUtterance = null;
                speakingState = false;
                previewPlaying = false;
                notifyListeners();
                if (typeof onErrorCallback === 'function') onErrorCallback(err);
            }
        };

        if (needsSettleDelay) {
            clearSpeakDelay();
            speakDelayTimer = setTimeout(fireSpeak, CANCEL_SETTLE_DELAY_MS);
        } else {
            fireSpeak();
        }
    }

    function applyVoiceConfig(utter) {
        if (!englishVoices.length) refreshVoices();
        const selected = getSelectedVoiceItem();
        const liveVoice = getSelectedVoice();
        if (liveVoice) {
            utter.voice = liveVoice;
            utter.lang = liveVoice.lang || (selected && selected.locale) || 'en-GB';
        } else if (selected && selected.locale) {
            utter.lang = selected.locale;
        } else {
            utter.lang = 'en-GB';
        }
        utter.rate = currentRate;
        utter.pitch = 1.0;
    }

    function speakTerm(text, callbacks = {}) {
        const clean = String(text || '').trim();
        if (!synth || !clean) {
            if (callbacks && typeof callbacks.onEnd === 'function') callbacks.onEnd();
            return false;
        }

        const isPreviewCall = Boolean(callbacks && callbacks._isPreview);
        const prev = resetSpeechSession(isPreviewCall);
        const sessionId = ++activeSessionId;

        const utter = new SpeechSynthesisUtterance(clean);
        applyVoiceConfig(utter);
        activeUtterance = utter;
        speakingState = true;
        if (isPreviewCall) previewPlaying = true;
        notifyListeners();

        let settled = false;
        let hasStarted = false;
        let lastActivityTs = Date.now();

        const finalizeTerm = (kind, errObj) => {
            if (settled || sessionId !== activeSessionId) return;
            settled = true;
            clearUtteranceWatchdog();
            activeUtterance = null;
            speakingState = false;
            previewPlaying = false;
            notifyListeners();

            if (kind === 'stop') {
                if (callbacks && typeof callbacks.onStop === 'function') callbacks.onStop();
                return;
            }
            if (kind === 'error' && callbacks && typeof callbacks.onError === 'function') {
                callbacks.onError(errObj);
                return;
            }
            if (callbacks && typeof callbacks.onEnd === 'function') callbacks.onEnd();
        };

        utter.onstart = () => {
            if (settled || sessionId !== activeSessionId) return;
            hasStarted = true;
            lastActivityTs = Date.now();
            if (callbacks && typeof callbacks.onStart === 'function') callbacks.onStart();
        };

        utter.onboundary = (ev) => {
            if (settled || sessionId !== activeSessionId) return;
            hasStarted = true;
            lastActivityTs = Date.now();
            if (callbacks && typeof callbacks.onBoundary === 'function') {
                callbacks.onBoundary({
                    charIndex: ev.charIndex || 0,
                    name: ev.name || 'word',
                    sentenceIndex: 0,
                });
            }
        };

        utter.onend = () => finalizeTerm('end');

        utter.onerror = (ev) => {
            if (ev && (ev.error === 'canceled' || ev.error === 'interrupted')) {
                finalizeTerm('stop');
                return;
            }
            finalizeTerm('error', ev);
        };

        startUtteranceWatchdog(
            sessionId,
            clean,
            () => ({ hasStarted, lastActivityTs }),
            () => finalizeTerm('end')
        );

        enqueueUtterance(sessionId, utter, prev.engineBusy, (err) => finalizeTerm('error', err));
        return true;
    }

    function speakPassage(text, callbacks = {}) {
        const raw = String(text || '');
        const sentences = splitIntoSentences(raw);

        if (!synth || sentences.length === 0) {
            if (callbacks && typeof callbacks.onEnd === 'function') callbacks.onEnd();
            return false;
        }

        const isPreviewCall = Boolean(callbacks && callbacks._isPreview);
        const prev = resetSpeechSession(isPreviewCall);
        const sessionId = ++activeSessionId;

        speakingState = true;
        if (isPreviewCall) previewPlaying = true;
        startKeepAlive();
        notifyListeners();

        let idx = 0;
        let startedOnce = false;

        const speakNextSentence = (needsCancelSettle) => {
            if (sessionId !== activeSessionId) return;

            if (idx >= sentences.length) {
                clearUtteranceWatchdog();
                clearKeepAlive();
                activeUtterance = null;
                speakingState = false;
                previewPlaying = false;
                notifyListeners();
                if (callbacks && typeof callbacks.onEnd === 'function') callbacks.onEnd();
                return;
            }

            const chunk = sentences[idx];
            const sentenceIndex = idx;
            idx++;

            const utter = new SpeechSynthesisUtterance(chunk.text);
            applyVoiceConfig(utter);
            activeUtterance = utter;

            let sentenceSettled = false;
            let hasStarted = false;
            let lastActivityTs = Date.now();

            const advanceFromSentence = (afterWatchdogCancel = false) => {
                if (sentenceSettled || sessionId !== activeSessionId) return;
                sentenceSettled = true;
                clearUtteranceWatchdog();
                speakNextSentence(afterWatchdogCancel);
            };

            utter.onstart = () => {
                if (sentenceSettled || sessionId !== activeSessionId) return;
                hasStarted = true;
                lastActivityTs = Date.now();
                if (!startedOnce) {
                    startedOnce = true;
                    if (callbacks && typeof callbacks.onStart === 'function') callbacks.onStart();
                }
                if (callbacks && typeof callbacks.onSentence === 'function') {
                    callbacks.onSentence({
                        index: sentenceIndex,
                        total: sentences.length,
                        sentence: chunk.text,
                        offset: chunk.offset,
                    });
                }
                if (callbacks && typeof callbacks.onBoundary === 'function') {
                    callbacks.onBoundary({
                        charIndex: chunk.offset,
                        name: 'word',
                        sentenceIndex,
                    });
                }
            };

            utter.onboundary = (ev) => {
                if (sentenceSettled || sessionId !== activeSessionId) return;
                hasStarted = true;
                lastActivityTs = Date.now();
                if (callbacks && typeof callbacks.onBoundary === 'function') {
                    callbacks.onBoundary({
                        charIndex: chunk.offset + (ev.charIndex || 0),
                        name: ev.name || 'word',
                        sentenceIndex,
                    });
                }
            };

            utter.onend = () => advanceFromSentence(false);

            utter.onerror = (ev) => {
                if (sentenceSettled || sessionId !== activeSessionId) return;
                if (ev && (ev.error === 'canceled' || ev.error === 'interrupted')) {
                    sentenceSettled = true;
                    clearUtteranceWatchdog();
                    clearKeepAlive();
                    activeUtterance = null;
                    speakingState = false;
                    previewPlaying = false;
                    notifyListeners();
                    if (callbacks && typeof callbacks.onStop === 'function') callbacks.onStop();
                    return;
                }
                if (callbacks && typeof callbacks.onError === 'function') {
                    callbacks.onError(ev);
                }
                advanceFromSentence(false);
            };

            startUtteranceWatchdog(
                sessionId,
                chunk.text,
                () => ({ hasStarted, lastActivityTs }),
                (reason) => advanceFromSentence(reason === 'timeout')
            );

            enqueueUtterance(sessionId, utter, needsCancelSettle, (err) => {
                if (callbacks && typeof callbacks.onError === 'function') callbacks.onError(err);
            });
        };

        speakNextSentence(prev.engineBusy);
        return true;
    }

    /* ---------- 5. PUBLIC STATE SETTERS & EVENTS ---------- */
    function setVoice(voiceIdOrURI) {
        const list = getDisplayVoiceList();
        const found = findVoiceInList(list, voiceIdOrURI);
        if (found) {
            saveVoiceURI(found.id || found.voiceURI);
        } else {
            saveVoiceURI(voiceIdOrURI);
        }
        if (speakingState) stop();
        notifyListeners();
    }

    function setRate(rate) {
        saveRate(rate);
        if (speakingState) stop();
        notifyListeners();
    }

    function previewVoice(sampleText) {
        if (previewPlaying) {
            stop();
            return false;
        }
        const ok = speakPassage(sampleText || PREVIEW_SAMPLE, {
            _isPreview: true,
            onEnd: () => {
                previewPlaying = false;
                notifyListeners();
            },
            onStop: () => {
                previewPlaying = false;
                notifyListeners();
            },
            onError: () => {
                previewPlaying = false;
                notifyListeners();
            },
        });
        if (!ok) {
            previewPlaying = false;
            notifyListeners();
        }
        return ok;
    }

    function onChange(fn) {
        if (typeof fn !== 'function') return () => {};
        listeners.add(fn);
        return () => listeners.delete(fn);
    }

    function notifyListeners() {
        const payload = {
            voices: getDisplayVoiceList(),
            selected: getSelectedVoiceItem(),
            rate: currentRate,
            rateMeta: RATE_META[String(currentRate)] || RATE_META['0.95'],
            speaking: speakingState,
            previewPlaying,
        };
        listeners.forEach((fn) => {
            try {
                fn(payload);
            } catch (e) {
                // ignore
            }
        });
    }

    /* ---------- 6. LIQUID GLASS SETTINGS UI CONTROLLER ---------- */
    function escapeHtml(str) {
        const val = str === null || str === undefined ? '' : String(str);
        return val
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function createDropdownController(rootEl, onSelect, options = {}) {
        if (!rootEl) return null;
        const trigger = rootEl.querySelector('.lg-dd-trigger');
        const menu = rootEl.querySelector('.lg-dd-menu');
        const hl = rootEl.querySelector('.lg-dd-hl');
        const listEl = rootEl.querySelector('.lg-dd-list');
        if (!trigger || !menu || !listEl) return null;

        let isOpen = false;

        function getOptions() {
            return Array.from(listEl.querySelectorAll('.lg-dd-option'));
        }

        function moveHighlight(opt) {
            if (!hl) return;
            if (!opt) {
                menu.classList.remove('is-hl');
                return;
            }
            menu.classList.add('is-hl');
            const y = opt.offsetTop - listEl.scrollTop + 6;
            hl.style.setProperty('--lg-hy', `${y}px`);
            hl.style.setProperty('--lg-hh', `${opt.offsetHeight}px`);
        }

        function setOpen(nextOpen, restoreFocus = false) {
            if (isOpen === nextOpen) return;
            if (nextOpen && options && typeof options.onBeforeOpen === 'function') {
                options.onBeforeOpen();
            }
            isOpen = nextOpen;
            rootEl.classList.toggle('is-open', nextOpen);
            trigger.setAttribute('aria-expanded', String(nextOpen));
            if (nextOpen) {
                document.querySelectorAll('.lg-dropdown.is-open').forEach((other) => {
                    if (other !== rootEl && other._lgClose) other._lgClose(false);
                });
                const activeOpt = listEl.querySelector('.lg-dd-option.active') || getOptions()[0];
                if (activeOpt) {
                    requestAnimationFrame(() => moveHighlight(activeOpt));
                }
            } else {
                moveHighlight(null);
                if (restoreFocus) trigger.focus({ preventScroll: true });
            }
        }

        rootEl._lgClose = setOpen;

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            setOpen(!isOpen);
        });

        trigger.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setOpen(true);
                const opts = getOptions();
                if (!opts.length) return;
                const target = e.key === 'ArrowDown' ? opts[0] : opts[opts.length - 1];
                target.focus({ preventScroll: true });
                moveHighlight(target);
            } else if (e.key === 'Escape' && isOpen) {
                e.preventDefault();
                setOpen(false, true);
            }
        });

        listEl.addEventListener('pointermove', (e) => {
            const opt = e.target.closest('.lg-dd-option');
            if (opt) moveHighlight(opt);
        });

        listEl.addEventListener('scroll', () => {
            const hovered = listEl.querySelector('.lg-dd-option:hover') || document.activeElement;
            if (hovered && hovered.classList && hovered.classList.contains('lg-dd-option')) {
                moveHighlight(hovered);
            }
        });

        menu.addEventListener('pointerleave', () => moveHighlight(null));

        listEl.addEventListener('click', (e) => {
            const opt = e.target.closest('.lg-dd-option');
            if (!opt) return;
            e.preventDefault();
            e.stopPropagation();
            const val = opt.dataset.value;
            setOpen(false, true);
            if (typeof onSelect === 'function') onSelect(val);
        });

        menu.addEventListener('keydown', (e) => {
            const opts = getOptions();
            if (!opts.length) return;
            const curIdx = opts.indexOf(document.activeElement);
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false, true);
                return;
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const delta = e.key === 'ArrowDown' ? 1 : -1;
                const nextIdx = curIdx < 0 ? 0 : (curIdx + delta + opts.length) % opts.length;
                opts[nextIdx].focus({ preventScroll: false });
                moveHighlight(opts[nextIdx]);
            }
        });

        return { setOpen };
    }

    function bindAppNavigationHooks() {
        const App = window.LexiconApp;
        if (!App || typeof App.on !== 'function' || App._voiceHooksBound) return false;
        App._voiceHooksBound = true;

        const closeAllOnNav = () => {
            if (previewPlaying) stop();
            document.querySelectorAll('.lg-dropdown.is-open').forEach((dd) => {
                if (dd._lgClose) dd._lgClose(false);
            });
        };

        App.on('view:settings', () => {
            refreshVoices();
            const btn = document.getElementById('btn-desktop-settings');
            if (btn) btn.classList.add('is-active');
        });
        App.on('view:dashboard', () => {
            closeAllOnNav();
            const btn = document.getElementById('btn-desktop-settings');
            if (btn) btn.classList.remove('is-active');
        });
        App.on('view:study', () => {
            closeAllOnNav();
            const btn = document.getElementById('btn-desktop-settings');
            if (btn) btn.classList.remove('is-active');
        });
        return true;
    }

    function initSettingsVoiceUI() {
        const settingsCard = document.querySelector('#view-settings .settings-card');
        if (!settingsCard) return;

        let section = document.getElementById('voice-settings-section');
        if (!section) {
            section = document.createElement('div');
            section.id = 'voice-settings-section';
            section.className = 'voice-settings-section';
            section.innerHTML = `
                <div class="settings-row voice-setting-row">
                    <div class="settings-info">
                        <span class="settings-title">English Voice</span>
                        <span class="settings-desc" id="voice-current-desc">British English · en-GB</span>
                    </div>
                    <div class="lg-dropdown" id="voice-select-dropdown">
                        <button type="button" class="lg-dd-trigger" id="voice-select-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="voice-select-menu">
                            <span class="lg-voice-badge" id="voice-select-badge">UK</span>
                            <span class="lg-dd-label" id="voice-select-label">British Standard</span>
                            <svg class="lg-dd-chevron" viewBox="0 0 12 12" aria-hidden="true">
                                <path d="M3 4.8 6 7.8l3-3" />
                            </svg>
                        </button>
                        <div class="lg-dd-menu" id="voice-select-menu" role="listbox" aria-label="Select English voice">
                            <span class="lg-dd-hl" aria-hidden="true"></span>
                            <div class="lg-dd-list" id="voice-select-list"></div>
                        </div>
                    </div>
                </div>

                <div class="settings-row voice-setting-row">
                    <div class="settings-info">
                        <span class="settings-title">Reading Speed</span>
                        <span class="settings-desc" id="voice-rate-desc">Natural IELTS pace (0.95×)</span>
                    </div>
                    <div class="voice-controls-inline">
                        <div class="lg-dropdown lg-dropdown-compact" id="voice-rate-dropdown">
                            <button type="button" class="lg-dd-trigger" id="voice-rate-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="voice-rate-menu">
                                <span class="lg-dd-label" id="voice-rate-label">0.95× · Natural</span>
                                <svg class="lg-dd-chevron" viewBox="0 0 12 12" aria-hidden="true">
                                    <path d="M3 4.8 6 7.8l3-3" />
                                </svg>
                            </button>
                            <div class="lg-dd-menu" id="voice-rate-menu" role="listbox" aria-label="Select reading speed">
                                <span class="lg-dd-hl" aria-hidden="true"></span>
                                <div class="lg-dd-list" id="voice-rate-list">
                                    <button type="button" class="lg-dd-option" role="option" data-value="0.8" style="--i:0">
                                        <span class="lg-opt-main">
                                            <span class="lg-opt-title">0.8× · Slow</span>
                                            <span class="lg-opt-sub">Deliberate articulation</span>
                                        </span>
                                        <svg class="lg-opt-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.6 11.5 12.5 4.8"/></svg>
                                    </button>
                                    <button type="button" class="lg-dd-option" role="option" data-value="0.95" style="--i:1">
                                        <span class="lg-opt-main">
                                            <span class="lg-opt-title">0.95× · Natural</span>
                                            <span class="lg-opt-sub">Recommended IELTS pace</span>
                                        </span>
                                        <svg class="lg-opt-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.6 11.5 12.5 4.8"/></svg>
                                    </button>
                                    <button type="button" class="lg-dd-option" role="option" data-value="1.1" style="--i:2">
                                        <span class="lg-opt-main">
                                            <span class="lg-opt-title">1.1× · Fast</span>
                                            <span class="lg-opt-sub">Fluent native tempo</span>
                                        </span>
                                        <svg class="lg-opt-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.6 11.5 12.5 4.8"/></svg>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <button type="button" class="glass-btn voice-preview-btn" id="btn-voice-preview" aria-label="Preview selected voice">
                            <span id="voice-preview-text">Preview</span>
                        </button>
                    </div>
                </div>
            `;
            settingsCard.appendChild(section);
        }

        if (section.dataset.voiceBound === '1') return;
        section.dataset.voiceBound = '1';

        const voiceDropdownEl = document.getElementById('voice-select-dropdown');
        const rateDropdownEl = document.getElementById('voice-rate-dropdown');
        const voiceListEl = document.getElementById('voice-select-list');
        const voiceLabelEl = document.getElementById('voice-select-label');
        const voiceBadgeEl = document.getElementById('voice-select-badge');
        const voiceDescEl = document.getElementById('voice-current-desc');
        const rateLabelEl = document.getElementById('voice-rate-label');
        const rateDescEl = document.getElementById('voice-rate-desc');
        const rateListEl = document.getElementById('voice-rate-list');
        const previewBtn = document.getElementById('btn-voice-preview');
        const previewText = document.getElementById('voice-preview-text');

        createDropdownController(
            voiceDropdownEl,
            (uri) => {
                if (uri) setVoice(uri);
            },
            {
                onBeforeOpen: () => {
                    refreshVoices();
                    if (englishVoices.length <= 1) {
                        setTimeout(refreshVoices, 350);
                    }
                },
            }
        );

        createDropdownController(rateDropdownEl, (rateVal) => {
            if (rateVal) setRate(parseFloat(rateVal));
        });

        if (previewBtn) {
            previewBtn.addEventListener('click', () => {
                previewVoice(PREVIEW_SAMPLE);
            });
        }

        document.addEventListener('pointerdown', (e) => {
            if (!e.target.closest('.lg-dropdown')) {
                document.querySelectorAll('.lg-dropdown.is-open').forEach((dd) => {
                    if (dd._lgClose) dd._lgClose(false);
                });
            }
        });

        function syncUI(payload) {
            const voices = payload.voices;
            const selected = payload.selected;
            const rate = payload.rate;
            const rateMeta = payload.rateMeta;
            const isPrev = payload.previewPlaying;

            if (!synth) {
                if (voiceBadgeEl) voiceBadgeEl.textContent = 'EN';
                if (voiceLabelEl) voiceLabelEl.textContent = 'Unavailable';
                if (voiceDescEl) voiceDescEl.textContent = 'Speech synthesis not supported';
                if (previewBtn) previewBtn.disabled = true;
                return;
            }

            if (selected) {
                if (voiceBadgeEl) voiceBadgeEl.textContent = selected.code;
                if (voiceLabelEl) voiceLabelEl.textContent = selected.displayName;
                if (voiceDescEl) voiceDescEl.textContent = `${selected.region} · ${selected.locale}`;
            } else {
                if (voiceBadgeEl) voiceBadgeEl.textContent = 'UK';
                if (voiceLabelEl) voiceLabelEl.textContent = 'British Standard';
                if (voiceDescEl) voiceDescEl.textContent = 'British English · en-GB';
            }

            if (voiceListEl) {
                const activeId = selected ? (selected.id || selected.voiceURI) : '';
                voiceListEl.innerHTML = voices
                    .map((v, idx) => {
                        const valId = v.id || v.voiceURI;
                        const isAct = valId === activeId;
                        return `
                            <button type="button" class="lg-dd-option${isAct ? ' active' : ''}" role="option" aria-selected="${isAct}" data-value="${escapeHtml(valId)}" style="--i:${Math.min(idx, 8)}">
                                <span class="lg-voice-badge">${escapeHtml(v.code)}</span>
                                <span class="lg-opt-main">
                                    <span class="lg-opt-title">${escapeHtml(v.displayName)}</span>
                                    <span class="lg-opt-sub">${escapeHtml(v.region)} · ${escapeHtml(v.locale)}</span>
                                </span>
                                <svg class="lg-opt-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.6 11.5 12.5 4.8"/></svg>
                            </button>
                        `;
                    })
                    .join('');
            }

            if (rateLabelEl && rateMeta) rateLabelEl.textContent = rateMeta.label;
            if (rateDescEl && rateMeta) rateDescEl.textContent = rateMeta.sub;
            if (rateListEl) {
                rateListEl.querySelectorAll('.lg-dd-option').forEach((opt) => {
                    const isAct = Math.abs(parseFloat(opt.dataset.value) - rate) < 0.01;
                    opt.classList.toggle('active', isAct);
                    opt.setAttribute('aria-selected', String(isAct));
                });
            }

            if (previewBtn && previewText) {
                previewBtn.classList.toggle('is-playing', isPrev);
                previewText.textContent = isPrev ? 'Stop' : 'Preview';
            }
        }

        onChange(syncUI);
        syncUI({
            voices: getDisplayVoiceList(),
            selected: getSelectedVoiceItem(),
            rate: currentRate,
            rateMeta: RATE_META[String(currentRate)] || RATE_META['0.95'],
            speaking: speakingState,
            previewPlaying,
        });

        if (!bindAppNavigationHooks()) {
            window.addEventListener('load', bindAppNavigationHooks, { once: true });
        }
    }

    function initDesktopSettingsTrigger() {
        const btn = document.getElementById('btn-desktop-settings');
        if (!btn || btn.dataset.voiceTriggerBound === '1') return;
        btn.dataset.voiceTriggerBound = '1';

        btn.addEventListener('click', () => {
            const App = window.LexiconApp;
            if (!App) return;
            if (App.state && App.state.settingsOpen) {
                App.navigateToDashboard(false);
            } else if (typeof App.openSettings === 'function') {
                App.openSettings();
            }
        });

        if (!bindAppNavigationHooks()) {
            window.addEventListener('load', bindAppNavigationHooks, { once: true });
        }
    }

    /* ---------- 7. KHỞI TẠO AN TOÀN VỚI MỌI TRẠNG THÁI READYSTATE ---------- */
    function bootVoiceUI() {
        refreshVoices();
        initSettingsVoiceUI();
        initDesktopSettingsTrigger();
    }

    if (synth) {
        refreshVoices();
        try {
            synth.onvoiceschanged = refreshVoices;
        } catch (e) {
            // ignore
        }
        try {
            if (typeof synth.addEventListener === 'function') {
                synth.addEventListener('voiceschanged', refreshVoices);
            }
        } catch (e) {
            // ignore
        }
        [180, 500, 1200, 2500, 4500].forEach((ms) => {
            setTimeout(() => {
                if (englishVoices.length <= 1) refreshVoices();
            }, ms);
        });
    }

    window.addEventListener('pagehide', stop);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootVoiceUI, { once: true });
    } else {
        bootVoiceUI();
    }

    const api = {
        isSupported: () => Boolean(synth),
        isSpeaking: () => speakingState,
        isPreviewPlaying: () => previewPlaying,
        getVoices: () => getDisplayVoiceList().slice(),
        getSelectedVoice,
        getSelectedVoiceInfo: getSelectedVoiceItem,
        setVoice,
        getRate: () => currentRate,
        setRate,
        speakTerm,
        speakPassage,
        previewVoice,
        refreshVoices,
        stop,
        splitIntoSentences,
        onChange,
    };

    window.IELTSSnapVoice = api;
})();
