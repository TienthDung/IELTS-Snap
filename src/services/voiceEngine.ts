import type {
  AllowedVoiceRate,
  SentenceChunk,
  SpeakCallbacks,
  VoiceProfile,
  VoiceRateMeta,
  VoiceStateSnapshot,
} from '../types';
import { STORAGE_KEYS, safeGetStorage, safeRemoveStorage, safeSetStorage } from './storage';

const ALLOWED_RATES: readonly AllowedVoiceRate[] = [0.8, 0.95, 1.1];
const DEFAULT_RATE: AllowedVoiceRate = 0.95;
const CANCEL_SETTLE_DELAY_MS = 65;

export const VOICE_RATE_LIST: readonly VoiceRateMeta[] = [
  {
    value: 0.8,
    short: '0.8×',
    label: '0.8× · Slow',
    sub: 'Deliberate clarity (0.8×)',
    optionSub: 'Deliberate articulation',
  },
  {
    value: 0.95,
    short: '0.95×',
    label: '0.95× · Natural',
    sub: 'Natural IELTS pace (0.95×)',
    optionSub: 'Recommended IELTS pace',
  },
  {
    value: 1.1,
    short: '1.1×',
    label: '1.1× · Fast',
    sub: 'Fluent exam tempo (1.1×)',
    optionSub: 'Fluent native tempo',
  },
];

export const VOICE_RATE_META: Record<string, VoiceRateMeta> = {
  '0.8': VOICE_RATE_LIST[0],
  '0.95': VOICE_RATE_LIST[1],
  '1.1': VOICE_RATE_LIST[2],
};

const CORE_LOCALE_PROFILES: readonly VoiceProfile[] = [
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

export const PREVIEW_SAMPLE =
  'Consistent practice with authentic academic collocations builds lasting fluency. How clearly does this voice sound to you?';

const NOVELTY_VOICE_RX =
  /\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Junior|Organ|Princess|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox|espeak)\b/i;

const PREMIUM_HINT_RX = /\b(Premium|Enhanced|Natural|Neural|Online|Siri|Studio|Wavenet)\b/i;

const PREFERRED_NAMES_RX =
  /\b(Daniel|Serena|Oliver|Kate|Martha|Arthur|Stephanie|Sonia|Ryan|Libby|Maisie|Samantha|Ava|Allison|Alex|Nicky|Tom|Jenny|Aria|Guy|Karen|Lee|Catherine|Matilda|Gordon|Natasha|William|Google UK English|Google US English)\b/i;

const ABBREV_END_RX =
  /(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|al|Fig|No|Vol|e\.g|i\.e|U\.K|U\.S|[A-Z])\.$/i;

interface RegionMeta {
  code: string;
  region: string;
  locale: string;
  standardLabel: string;
}

type VoiceListener = (snapshot: VoiceStateSnapshot) => void;

class VoiceEngine {
  private readonly synth: SpeechSynthesis | null =
    typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis
      : null;

  private englishVoices: VoiceProfile[] = [];
  private isRefreshingVoices = false;
  private savedVoiceURI: string;
  private currentRate: AllowedVoiceRate;
  private activeSessionId = 0;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private iosKeepAliveTimer: ReturnType<typeof setInterval> | null = null;
  private speakDelayTimer: ReturnType<typeof setTimeout> | null = null;
  private utteranceWatchdogTimer: ReturnType<typeof setInterval> | null = null;
  private speakingState = false;
  private previewPlaying = false;
  private readonly listeners = new Set<VoiceListener>();

  constructor() {
    this.savedVoiceURI = safeGetStorage(STORAGE_KEYS.VOICE_URI) || '';
    this.currentRate = this.loadSavedRate();

    if (this.synth) {
      this.refreshVoices();
      const handleVoicesChanged = () => this.refreshVoices();
      try {
        this.synth.onvoiceschanged = handleVoicesChanged;
      } catch {
        // Ignore
      }
      try {
        if (typeof this.synth.addEventListener === 'function') {
          this.synth.addEventListener('voiceschanged', handleVoicesChanged);
        }
      } catch {
        // Ignore
      }

      [180, 500, 1200, 2500, 4500].forEach((ms) => {
        window.setTimeout(() => {
          if (this.englishVoices.length <= 1) this.refreshVoices();
        }, ms);
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.stop());
    }
  }

  private normalizeRate(val: number): AllowedVoiceRate {
    if (!Number.isFinite(val)) return DEFAULT_RATE;
    let closest: AllowedVoiceRate = DEFAULT_RATE;
    let minDiff = Infinity;
    for (const r of ALLOWED_RATES) {
      const diff = Math.abs(r - val);
      if (diff < minDiff) {
        minDiff = diff;
        closest = r;
      }
    }
    return closest;
  }

  private loadSavedRate(): AllowedVoiceRate {
    const raw = safeGetStorage(STORAGE_KEYS.VOICE_RATE);
    return raw !== null ? this.normalizeRate(parseFloat(raw)) : DEFAULT_RATE;
  }

  private saveVoiceURI(uri: string): void {
    this.savedVoiceURI = uri || '';
    if (this.savedVoiceURI) safeSetStorage(STORAGE_KEYS.VOICE_URI, this.savedVoiceURI);
    else safeRemoveStorage(STORAGE_KEYS.VOICE_URI);
  }

  private saveRate(rate: number): void {
    this.currentRate = this.normalizeRate(rate);
    safeSetStorage(STORAGE_KEYS.VOICE_RATE, String(this.currentRate));
  }

  private normalizeLang(lang: string | undefined): string {
    let s = String(lang || '')
      .trim()
      .replace(/_/g, '-');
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

  private getLocalePriority(langNorm: string): number {
    const lower = langNorm.toLowerCase();
    if (lower === 'en-gb' || lower.startsWith('en-gb-')) return 0;
    if (lower === 'en-us' || lower.startsWith('en-us-')) return 1;
    if (lower === 'en-au' || lower.startsWith('en-au-')) return 2;
    if (lower.startsWith('en')) return 3;
    return 99;
  }

  private getRegionMeta(langNorm: string): RegionMeta {
    const lower = langNorm.toLowerCase();
    if (lower.startsWith('en-gb')) {
      return { code: 'UK', region: 'British English', locale: 'en-GB', standardLabel: 'British Standard' };
    }
    if (lower.startsWith('en-us')) {
      return { code: 'US', region: 'American English', locale: 'en-US', standardLabel: 'American Standard' };
    }
    if (lower.startsWith('en-au')) {
      return { code: 'AU', region: 'Australian English', locale: 'en-AU', standardLabel: 'Australian Standard' };
    }
    if (lower.startsWith('en-ie')) {
      return { code: 'IE', region: 'Irish English', locale: 'en-IE', standardLabel: 'Irish Standard' };
    }
    if (lower.startsWith('en-ca')) {
      return { code: 'CA', region: 'Canadian English', locale: 'en-CA', standardLabel: 'Canadian Standard' };
    }
    if (lower.startsWith('en-nz')) {
      return { code: 'NZ', region: 'New Zealand English', locale: 'en-NZ', standardLabel: 'New Zealand Standard' };
    }
    if (lower.startsWith('en-in')) {
      return { code: 'IN', region: 'Indian English', locale: 'en-IN', standardLabel: 'Indian Standard' };
    }
    return { code: 'EN', region: 'English', locale: langNorm || 'en', standardLabel: 'English Standard' };
  }

  private cleanVoiceDisplayName(rawName: string, meta: RegionMeta): string {
    let name = String(rawName || '').trim();
    if (!name) return meta.standardLabel || 'English Voice';

    if (
      /^Tiếng\s+Anh\b/i.test(name) ||
      /^English\s*\([^)]+\)$/i.test(name) ||
      /^English\s+(United Kingdom|United States|Australia|India|Canada|Ireland|New Zealand)$/i.test(name)
    ) {
      return meta.standardLabel || 'English Standard';
    }

    const androidCodec = name.match(/^en-[a-z]{2}-x-([a-z0-9]+)(?:[#_-]([a-z0-9_]+))?-(local|network)$/i);
    if (androidCodec) {
      const tag = androidCodec[1].toUpperCase();
      const mode = androidCodec[3].toLowerCase() === 'network' ? 'Online' : 'Device';
      return `Google ${meta.code || 'EN'} · ${tag} (${mode})`;
    }

    const isNatural = /\b(Natural|Enhanced|Premium)\b/i.test(name);
    const qualityTag = name.match(/\b(Enhanced|Premium|Natural)\b/i);

    name = name
      .replace(/^Android\s+Speech\s+Recognition\s+and\s+Synthesis\s+from\s+Google\s+/i, 'Google ')
      .replace(/^com\.google\.android\.tts[:\s-]*/i, 'Google ')
      .replace(/^com\.samsung\.SMT[:\s-]*/i, 'Samsung ')
      .replace(/^Microsoft\s+/i, '')
      .replace(/\s+Online\s*\(Natural\)/i, '')
      .replace(/\s*-\s*English\s*\([^)]*\)/i, '')
      .replace(/^Google\s+UK\s+English\s+/i, 'Google UK ')
      .replace(/^Google\s+US\s+English$/i, 'Google US')
      .replace(/^Apple\s+/i, '')
      .replace(/\s*\(en[-_][A-Za-z]{2,3}\)/i, '')
      .trim();

    if (isNatural && qualityTag && !new RegExp(`\\b${qualityTag[1]}\\b`, 'i').test(name)) {
      name = `${name} (${qualityTag[1]})`;
    }
    return name || meta.standardLabel || 'English Voice';
  }

  private scoreVoiceQuality(voice: SpeechSynthesisVoice): number {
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

  private describeVoice(voice: SpeechSynthesisVoice): VoiceProfile {
    const langNorm = this.normalizeLang(voice.lang);
    const meta = this.getRegionMeta(langNorm);
    const rawURI = String(voice.voiceURI || '').trim();
    const rawName = String(voice.name || '').trim();
    const uniqueId =
      rawURI && rawName && rawURI !== rawName
        ? `${rawURI}||${rawName}||${langNorm}`
        : `${rawURI || rawName || 'voice'}||${langNorm}`;

    return {
      voice,
      id: uniqueId,
      voiceURI: rawURI || rawName || meta.locale,
      name: rawName,
      displayName: this.cleanVoiceDisplayName(rawName, meta),
      lang: langNorm,
      code: meta.code,
      region: meta.region,
      locale: meta.locale,
      priority: this.getLocalePriority(langNorm),
      quality: this.scoreVoiceQuality(voice),
      isFallback: false,
      isLocaleMode: false,
    };
  }

  private getDisplayVoiceList(): VoiceProfile[] {
    if (!this.englishVoices.length) return [...CORE_LOCALE_PROFILES];

    const hasLocale: Record<string, boolean> = {
      'en-gb': this.englishVoices.some((v) => v.locale.toLowerCase() === 'en-gb'),
      'en-us': this.englishVoices.some((v) => v.locale.toLowerCase() === 'en-us'),
      'en-au': this.englishVoices.some((v) => v.locale.toLowerCase() === 'en-au'),
    };

    const supplemented = this.englishVoices.slice();
    for (const profile of CORE_LOCALE_PROFILES) {
      if (!hasLocale[profile.locale.toLowerCase()]) {
        supplemented.push(profile);
      }
    }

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

  private findVoiceInList(list: VoiceProfile[], key: string): VoiceProfile | null {
    if (!key) return null;
    const exact = list.find((v) => v.id === key || v.voiceURI === key);
    if (exact) return exact;
    if (key.startsWith('__fallback_') || key.startsWith('__locale_')) {
      const targetLocale = key.replace(/^__(?:fallback|locale)_/, '').toLowerCase();
      const realMatch = list.find((v) => !v.isLocaleMode && v.locale.toLowerCase() === targetLocale);
      if (realMatch) return realMatch;
      return list.find((v) => v.locale.toLowerCase() === targetLocale) || null;
    }
    return null;
  }

  getSelectedVoiceInfo(): VoiceProfile | null {
    const list = this.getDisplayVoiceList();
    if (!list.length) return null;
    if (this.savedVoiceURI) {
      const matched = this.findVoiceInList(list, this.savedVoiceURI);
      if (matched) return matched;
    }
    return list[0];
  }

  refreshVoices(): VoiceProfile[] {
    if (this.isRefreshingVoices) return this.englishVoices;
    this.isRefreshingVoices = true;

    try {
      if (!this.synth) {
        this.englishVoices = [];
      } else {
        let rawVoices: SpeechSynthesisVoice[] = [];
        try {
          rawVoices = this.synth.getVoices() || [];
        } catch {
          rawVoices = [];
        }

        const allEn = rawVoices
          .filter((v) => {
            const norm = this.normalizeLang(v.lang);
            if (/^en(-|$)/i.test(norm)) return true;
            return !norm && /\b(English|Tiếng\s+Anh)\b/i.test(String(v.name || ''));
          })
          .map((v) => this.describeVoice(v));

        const nonNovelty = allEn.filter((item) => !NOVELTY_VOICE_RX.test(item.name));
        const pool = nonNovelty.length > 0 ? nonNovelty : allEn;

        const seen = new Set<string>();
        const deduped: VoiceProfile[] = [];
        for (const item of pool) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            deduped.push(item);
          }
        }

        const labelCount: Record<string, number> = {};
        for (const item of deduped) {
          const k = `${item.code}::${item.displayName}`;
          labelCount[k] = (labelCount[k] || 0) + 1;
        }
        const labelIndex: Record<string, number> = {};
        for (const item of deduped) {
          const k = `${item.code}::${item.displayName}`;
          if (labelCount[k] > 1) {
            labelIndex[k] = (labelIndex[k] || 0) + 1;
            item.displayName = `${item.displayName} #${labelIndex[k]}`;
          }
        }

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
        this.englishVoices = coreAccents.concat(otherAccents);

        const displayList = this.getDisplayVoiceList();
        if (displayList.length > 0) {
          if (!this.savedVoiceURI) {
            this.savedVoiceURI = displayList[0].id;
          } else if (
            this.savedVoiceURI.startsWith('__fallback_') ||
            this.savedVoiceURI.startsWith('__locale_')
          ) {
            const targetLocale = this.savedVoiceURI.replace(/^__(?:fallback|locale)_/, '').toLowerCase();
            const realPromoted = this.englishVoices.find((v) => v.locale.toLowerCase() === targetLocale);
            if (realPromoted) {
              this.saveVoiceURI(realPromoted.id);
            }
          }
        }
      }
    } finally {
      this.isRefreshingVoices = false;
    }

    this.notifyListeners();
    return this.englishVoices;
  }

  getSelectedVoice(): SpeechSynthesisVoice | null {
    const item = this.getSelectedVoiceInfo();
    if (!item || item.isFallback || item.isLocaleMode) return null;
    if (this.synth) {
      try {
        const liveVoices = this.synth.getVoices() || [];
        const live =
          liveVoices.find((v) => v.voiceURI === item.voiceURI && v.name === item.name) ||
          liveVoices.find((v) => v.voiceURI === item.voiceURI) ||
          liveVoices.find((v) => v.name === item.name);
        if (live) return live;
      } catch {
        // Ignore
      }
    }
    return item.voice;
  }

  splitIntoSentences(rawText: string): SentenceChunk[] {
    const source = String(rawText || '');
    if (!source.trim()) return [];

    const chunks: SentenceChunk[] = [];
    let start = 0;
    const len = source.length;

    const pushChunk = (from: number, to: number) => {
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
          if (
            (ch === ';' || (ch === ',' && spanLen > 140)) &&
            cursor + 1 < e &&
            /\s/.test(source[cursor + 1])
          ) {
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
          while (endPunct < len && /['"”’)\]]/.test(source[endPunct])) endPunct++;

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

  private clearSpeakDelay(): void {
    if (this.speakDelayTimer !== null) {
      clearTimeout(this.speakDelayTimer);
      this.speakDelayTimer = null;
    }
  }

  private clearUtteranceWatchdog(): void {
    if (this.utteranceWatchdogTimer !== null) {
      clearInterval(this.utteranceWatchdogTimer);
      this.utteranceWatchdogTimer = null;
    }
  }

  private clearKeepAlive(): void {
    if (this.iosKeepAliveTimer !== null) {
      clearInterval(this.iosKeepAliveTimer);
      this.iosKeepAliveTimer = null;
    }
  }

  private startKeepAlive(): void {
    this.clearKeepAlive();
    if (!this.synth) return;
    this.iosKeepAliveTimer = setInterval(() => {
      if (!this.speakingState) {
        this.clearKeepAlive();
        return;
      }
      if (this.synth && this.synth.speaking && this.synth.paused) {
        try {
          this.synth.resume();
        } catch {
          // Ignore
        }
      }
    }, 8000);
  }

  private estimateMaxUtteranceMs(text: string): number {
    const chars = Math.max(String(text || '').length, 12);
    const rate = Math.max(this.currentRate || DEFAULT_RATE, 0.5);
    const estimated = Math.ceil((chars * 90) / rate) + 5000;
    return Math.min(30000, Math.max(5500, estimated));
  }

  private startUtteranceWatchdog(
    sessionId: number,
    text: string,
    getState: () => { hasStarted: boolean; lastActivityTs: number },
    onStallOrSilentEnd: (reason: 'silent-end' | 'timeout') => void
  ): void {
    this.clearUtteranceWatchdog();
    if (!this.synth) return;

    const maxDurationMs = this.estimateMaxUtteranceMs(text);
    const createdTs = Date.now();
    let idleTicksAfterStart = 0;

    this.utteranceWatchdogTimer = setInterval(() => {
      if (sessionId !== this.activeSessionId || !this.synth) {
        this.clearUtteranceWatchdog();
        return;
      }

      const now = Date.now();
      const { hasStarted, lastActivityTs } = getState();
      const isEngineBusy = Boolean(this.synth.speaking || this.synth.pending);

      if (!isEngineBusy && (hasStarted || now - createdTs > 2400)) {
        idleTicksAfterStart++;
        if (idleTicksAfterStart >= 2) {
          this.clearUtteranceWatchdog();
          onStallOrSilentEnd('silent-end');
          return;
        }
      } else {
        idleTicksAfterStart = 0;
      }

      const totalElapsed = now - createdTs;
      const sinceActivity = now - lastActivityTs;
      const neverStartedHang = !hasStarted && totalElapsed > 6500;
      const midSentenceHang = totalElapsed > maxDurationMs && sinceActivity > 5500;

      if (neverStartedHang || midSentenceHang) {
        this.clearUtteranceWatchdog();
        try {
          this.synth.cancel();
        } catch {
          // Ignore
        }
        onStallOrSilentEnd('timeout');
      }
    }, 550);
  }

  private resetSpeechSession(preservePreview = false): { engineBusy: boolean; wasActive: boolean } {
    this.activeSessionId++;
    this.clearSpeakDelay();
    this.clearUtteranceWatchdog();
    this.clearKeepAlive();
    this.activeUtterance = null;

    const engineBusy = Boolean(
      this.synth && (this.synth.speaking || this.synth.pending || this.synth.paused)
    );
    const wasActive = this.speakingState || this.previewPlaying || engineBusy;

    this.speakingState = false;
    if (!preservePreview) {
      this.previewPlaying = false;
    }

    if (this.synth && engineBusy) {
      try {
        this.synth.cancel();
      } catch {
        // Ignore
      }
    }

    return { engineBusy, wasActive };
  }

  stop(): void {
    const result = this.resetSpeechSession(false);
    if (result.wasActive) this.notifyListeners();
  }

  private enqueueUtterance(
    sessionId: number,
    utter: SpeechSynthesisUtterance,
    needsSettleDelay: boolean,
    onErrorCallback: (err: unknown) => void
  ): void {
    const fireSpeak = () => {
      this.speakDelayTimer = null;
      if (sessionId !== this.activeSessionId || !this.synth) return;
      try {
        if (this.synth.paused) this.synth.resume();
        this.synth.speak(utter);
      } catch (err) {
        this.clearUtteranceWatchdog();
        this.clearKeepAlive();
        this.activeUtterance = null;
        this.speakingState = false;
        this.previewPlaying = false;
        this.notifyListeners();
        onErrorCallback(err);
      }
    };

    if (needsSettleDelay) {
      this.clearSpeakDelay();
      this.speakDelayTimer = setTimeout(fireSpeak, CANCEL_SETTLE_DELAY_MS);
    } else {
      fireSpeak();
    }
  }

  private applyVoiceConfig(utter: SpeechSynthesisUtterance): void {
    if (!this.englishVoices.length) this.refreshVoices();
    const selected = this.getSelectedVoiceInfo();
    const liveVoice = this.getSelectedVoice();
    if (liveVoice) {
      utter.voice = liveVoice;
      utter.lang = liveVoice.lang || (selected && selected.locale) || 'en-GB';
    } else if (selected && selected.locale) {
      utter.lang = selected.locale;
    } else {
      utter.lang = 'en-GB';
    }
    utter.rate = this.currentRate;
    utter.pitch = 1.0;
  }

  speakTerm(text: string, callbacks: SpeakCallbacks = {}): boolean {
    const clean = String(text || '').trim();
    if (!this.synth || !clean) {
      callbacks.onEnd?.();
      return false;
    }

    const isPreviewCall = Boolean(callbacks._isPreview);
    const prev = this.resetSpeechSession(isPreviewCall);
    const sessionId = ++this.activeSessionId;

    const utter = new SpeechSynthesisUtterance(clean);
    this.applyVoiceConfig(utter);
    this.activeUtterance = utter;
    this.speakingState = true;
    if (isPreviewCall) this.previewPlaying = true;
    this.notifyListeners();

    let settled = false;
    let hasStarted = false;
    let lastActivityTs = Date.now();

    const finalizeTerm = (kind: 'end' | 'stop' | 'error', errObj?: unknown) => {
      if (settled || sessionId !== this.activeSessionId) return;
      settled = true;
      this.clearUtteranceWatchdog();
      this.activeUtterance = null;
      this.speakingState = false;
      this.previewPlaying = false;
      this.notifyListeners();

      if (kind === 'stop') {
        callbacks.onStop?.();
        return;
      }
      if (kind === 'error') {
        if (callbacks.onError) callbacks.onError(errObj);
        else callbacks.onEnd?.();
        return;
      }
      callbacks.onEnd?.();
    };

    utter.onstart = () => {
      if (settled || sessionId !== this.activeSessionId) return;
      hasStarted = true;
      lastActivityTs = Date.now();
      callbacks.onStart?.();
    };

    utter.onboundary = (ev) => {
      if (settled || sessionId !== this.activeSessionId) return;
      hasStarted = true;
      lastActivityTs = Date.now();
      callbacks.onBoundary?.({
        charIndex: ev.charIndex || 0,
        name: ev.name || 'word',
        sentenceIndex: 0,
      });
    };

    utter.onend = () => finalizeTerm('end');
    utter.onerror = (ev) => {
      if (ev && (ev.error === 'canceled' || ev.error === 'interrupted')) {
        finalizeTerm('stop');
        return;
      }
      finalizeTerm('error', ev);
    };

    this.startUtteranceWatchdog(
      sessionId,
      clean,
      () => ({ hasStarted, lastActivityTs }),
      () => finalizeTerm('end')
    );

    this.enqueueUtterance(sessionId, utter, prev.engineBusy, (err) => finalizeTerm('error', err));
    return true;
  }

  speakPassage(text: string, callbacks: SpeakCallbacks = {}): boolean {
    const raw = String(text || '');
    const sentences = this.splitIntoSentences(raw);

    if (!this.synth || sentences.length === 0) {
      callbacks.onEnd?.();
      return false;
    }

    const isPreviewCall = Boolean(callbacks._isPreview);
    const prev = this.resetSpeechSession(isPreviewCall);
    const sessionId = ++this.activeSessionId;

    this.speakingState = true;
    if (isPreviewCall) this.previewPlaying = true;
    this.startKeepAlive();
    this.notifyListeners();

    let idx = 0;
    let startedOnce = false;

    const speakNextSentence = (needsCancelSettle: boolean) => {
      if (sessionId !== this.activeSessionId) return;

      if (idx >= sentences.length) {
        this.clearUtteranceWatchdog();
        this.clearKeepAlive();
        this.activeUtterance = null;
        this.speakingState = false;
        this.previewPlaying = false;
        this.notifyListeners();
        callbacks.onEnd?.();
        return;
      }

      const chunk = sentences[idx];
      const sentenceIndex = idx;
      idx++;

      const utter = new SpeechSynthesisUtterance(chunk.text);
      this.applyVoiceConfig(utter);
      this.activeUtterance = utter;

      let sentenceSettled = false;
      let hasStarted = false;
      let lastActivityTs = Date.now();

      const advanceFromSentence = (afterWatchdogCancel = false) => {
        if (sentenceSettled || sessionId !== this.activeSessionId) return;
        sentenceSettled = true;
        this.clearUtteranceWatchdog();
        speakNextSentence(afterWatchdogCancel);
      };

      utter.onstart = () => {
        if (sentenceSettled || sessionId !== this.activeSessionId) return;
        hasStarted = true;
        lastActivityTs = Date.now();
        if (!startedOnce) {
          startedOnce = true;
          callbacks.onStart?.();
        }
        callbacks.onSentence?.({
          index: sentenceIndex,
          total: sentences.length,
          sentence: chunk.text,
          offset: chunk.offset,
        });
        callbacks.onBoundary?.({
          charIndex: chunk.offset,
          name: 'word',
          sentenceIndex,
        });
      };

      utter.onboundary = (ev) => {
        if (sentenceSettled || sessionId !== this.activeSessionId) return;
        hasStarted = true;
        lastActivityTs = Date.now();
        callbacks.onBoundary?.({
          charIndex: chunk.offset + (ev.charIndex || 0),
          name: ev.name || 'word',
          sentenceIndex,
        });
      };

      utter.onend = () => advanceFromSentence(false);

      utter.onerror = (ev) => {
        if (sentenceSettled || sessionId !== this.activeSessionId) return;
        if (ev && (ev.error === 'canceled' || ev.error === 'interrupted')) {
          sentenceSettled = true;
          this.clearUtteranceWatchdog();
          this.clearKeepAlive();
          this.activeUtterance = null;
          this.speakingState = false;
          this.previewPlaying = false;
          this.notifyListeners();
          callbacks.onStop?.();
          return;
        }
        callbacks.onError?.(ev);
        advanceFromSentence(false);
      };

      this.startUtteranceWatchdog(
        sessionId,
        chunk.text,
        () => ({ hasStarted, lastActivityTs }),
        (reason) => advanceFromSentence(reason === 'timeout')
      );

      this.enqueueUtterance(sessionId, utter, needsCancelSettle, (err) => {
        callbacks.onError?.(err);
      });
    };

    speakNextSentence(prev.engineBusy);
    return true;
  }

  setVoice(voiceIdOrURI: string): void {
    const list = this.getDisplayVoiceList();
    const found = this.findVoiceInList(list, voiceIdOrURI);
    this.saveVoiceURI(found ? found.id || found.voiceURI : voiceIdOrURI);
    if (this.speakingState) this.stop();
    this.notifyListeners();
  }

  setRate(rate: number): void {
    this.saveRate(rate);
    if (this.speakingState) this.stop();
    this.notifyListeners();
  }

  previewVoice(sampleText?: string): boolean {
    if (this.previewPlaying) {
      this.stop();
      return false;
    }
    const ok = this.speakPassage(sampleText || PREVIEW_SAMPLE, {
      _isPreview: true,
      onEnd: () => {
        this.previewPlaying = false;
        this.notifyListeners();
      },
      onStop: () => {
        this.previewPlaying = false;
        this.notifyListeners();
      },
      onError: () => {
        this.previewPlaying = false;
        this.notifyListeners();
      },
    });
    if (!ok) {
      this.previewPlaying = false;
      this.notifyListeners();
    }
    return ok;
  }

  isSupported(): boolean {
    return Boolean(this.synth);
  }

  getRate(): AllowedVoiceRate {
    return this.currentRate;
  }

  getSnapshot(): VoiceStateSnapshot {
    // Keep activeUtterance referenced so WebKit/Safari GC does not drop it
    void this.activeUtterance;
    return {
      supported: Boolean(this.synth),
      voices: this.getDisplayVoiceList(),
      selected: this.getSelectedVoiceInfo(),
      rate: this.currentRate,
      rateMeta: VOICE_RATE_META[String(this.currentRate)] || VOICE_RATE_META['0.95'],
      speaking: this.speakingState,
      previewPlaying: this.previewPlaying,
    };
  }

  onChange(fn: VoiceListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notifyListeners(): void {
    const snapshot = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch {
        // Ignore subscriber error
      }
    });
  }
}

export const voiceEngine = new VoiceEngine();
