import * as XLSX from 'xlsx';
import type {
  CollocationBox,
  CollocationItem,
  PhraseMeaningPair,
  ReadingBox,
  ReadingItem,
  SpeakingBox,
  SpeakingItem,
} from '../types';

export const SPEAKING_TOPIC_IMAGE_MAP: Record<string, string> = {
  'Work & Studies': '/assets/images/topic-work-studies.jpg',
  'Hometown & Accommodation': '/assets/images/topic-hometown.jpg',
  'Family & Friends': '/assets/images/topic-family-friends.jpg',
  'Daily Routine & Time Management': '/assets/images/topic-daily-routine.jpg',
  'Childhood & Memories': '/assets/images/topic-childhood.jpg',
  'Personal Qualities & Emotions': '/assets/images/topic-qualities.jpg',
  'Dreams, Goals & Decisions': '/assets/images/topic-dreams-goals.jpg',
  'Hobbies & Free Time Activities': '/assets/images/topic-hobbies.svg',
  'Books & Reading': '/assets/images/topic-books-reading.jpg',
  'Movies & TV Shows': '/assets/images/topic-movies-tv.svg',
  'Music & Musical Instruments': '/assets/images/topic-music.svg',
  'Art, Photography & Museums': '/assets/images/topic-art-photography.svg',
  'Sports & Outdoor Activities': '/assets/images/topic-sports-outdoor.jpg',
  'Technology & Gadgets': '/assets/images/topic-technology.jpg',
  'Social Media & Internet': '/assets/images/topic-social-media.jpg',
  'Apps & Websites': '/assets/images/topic-apps-websites.jpg',
  'News & Advertising': '/assets/images/topic-news-advertising.svg',
  'Artificial Intelligence & Science': '/assets/images/topic-ai-science.svg',
  'Travel & Holidays': '/assets/images/topic-travel-holidays.svg',
  'Transportation & Traffic': '/assets/images/topic-transportation.svg',
  'Architecture & Buildings': '/assets/images/topic-architecture.svg',
  'Parks, Gardens & Public Spaces': '/assets/images/topic-parks-gardens.svg',
  'Culture, Traditions & Festivals': '/assets/images/topic-culture-festivals.svg',
  'Languages & Globalisation': '/assets/images/topic-languages.svg',
};

function cleanCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (str.length >= 2 && str.startsWith('"') && str.endsWith('"')) {
    str = str.slice(1, -1).replace(/""/g, '"').trim();
  }
  return str;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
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

function extractRowsFromBuffer(arrayBuffer: ArrayBuffer): unknown[][] {
  const bytes = new Uint8Array(arrayBuffer.slice(0, 4));
  const isBinaryXls =
    bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  const isZipXlsx = bytes[0] === 0x50 && bytes[1] === 0x4b;

  if (isBinaryXls || isZipXlsx) {
    const workbook = XLSX.read(arrayBuffer, { type: 'array', raw: false });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    return XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' });
  }

  let encoding = 'utf-8';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le';
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be';

  const decoder = new TextDecoder(encoding);
  const cleanedText = decoder.decode(arrayBuffer).replace(/^\uFEFF/, '');
  return cleanedText
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .map((line) => (line.includes('\t') ? line.split('\t') : splitCsvLine(line)));
}

/* ---------- READING PARSER ---------- */

interface NormalizedDate {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
}

function normalizeDate(rawDate: unknown): NormalizedDate {
  if (rawDate === null || rawDate === undefined || String(rawDate).trim() === '') {
    return { dateKey: '0000-00-00', shortLabel: 'Undated', fullLabel: 'No date' };
  }

  let day: number;
  let month: number;
  let year: number;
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
    if (!m) return { dateKey: raw, shortLabel: raw, fullLabel: raw };
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
  } else if (/^(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})$/.test(raw)) {
    const m = raw.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})$/);
    if (!m) return { dateKey: raw, shortLabel: raw, fullLabel: raw };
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

export function getReadingItemKey(item: Pick<ReadingItem, 'dateKey' | 'term'>): string {
  return `${item.dateKey}__${item.term.toLowerCase().trim()}`;
}

export function parseReadingBuffer(arrayBuffer: ArrayBuffer): {
  items: ReadingItem[];
  boxes: ReadingBox[];
} {
  const rows = extractRowsFromBuffer(arrayBuffer);
  const items: ReadingItem[] = [];
  const seenKeys = new Set<string>();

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

    const fullDotLower = dateInfo.fullLabel.toLowerCase();
    const item: ReadingItem = {
      id,
      term,
      partOfSpeech,
      meaning,
      example,
      synonyms,
      rawDate: dateRaw,
      ...dateInfo,
      searchText: [term, meaning, synonyms.join(' '), dateInfo.dateKey, dateRaw]
        .join(' ')
        .toLowerCase(),
      dateSearch: [
        dateInfo.shortLabel.toLowerCase(),
        fullDotLower,
        fullDotLower.replace(/\b0(\d)/g, '$1'),
      ].join(' '),
    };

    const uniqueKey = getReadingItemKey(item);
    if (seenKeys.has(uniqueKey)) continue;
    seenKeys.add(uniqueKey);

    items.push(item);
  }

  const map = new Map<string, ReadingBox>();
  for (const item of items) {
    let box = map.get(item.dateKey);
    if (!box) {
      box = {
        dateKey: item.dateKey,
        shortLabel: item.shortLabel,
        fullLabel: item.fullLabel,
        items: [],
      };
      map.set(item.dateKey, box);
    }
    box.items.push(item);
  }

  const boxes = Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  return { items, boxes };
}

export async function fetchReadingDataset(): Promise<{
  items: ReadingItem[];
  boxes: ReadingBox[];
}> {
  const res = await fetch('/data.xls', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buffer = await res.arrayBuffer();
  return parseReadingBuffer(buffer);
}

/* ---------- SPEAKING PARSER ---------- */

function splitPipeList(raw: string): string[] {
  if (!raw) return [];
  return String(raw)
    .split(/\s*\|\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseSampleText(
  rawSample: string,
  fallbackNotices: string[]
): { cleanSample: string; highlightTerms: string[] } {
  const cleanSample = String(rawSample || '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .trim();
  const boldMatches = Array.from(String(rawSample || '').matchAll(/\*\*(.+?)\*\*/g)).map((m) =>
    m[1].trim()
  );
  const highlightTerms = boldMatches.length > 0 ? boldMatches : fallbackNotices;
  return { cleanSample, highlightTerms };
}

export function getSpeakingItemKey(item: Pick<SpeakingItem, 'topic' | 'id'>): string {
  return `${item.topic}__${item.id}`;
}

export function parseSpeakingBuffer(arrayBuffer: ArrayBuffer): {
  items: SpeakingItem[];
  boxes: SpeakingBox[];
} {
  const rows = extractRowsFromBuffer(arrayBuffer);
  const items: SpeakingItem[] = [];
  const seenKeys = new Set<string>();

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

    const phrasePairs: PhraseMeaningPair[] = notices.map((phrase, idx) => ({
      phrase,
      meaning: meanings[idx] || '',
    }));

    const item: SpeakingItem = {
      id,
      topic,
      question,
      sample: cleanSample,
      highlightTerms,
      notices,
      meanings,
      phrasePairs,
      shortLabel: topic,
      fullLabel: topic,
      searchText: [topic, question, cleanSample, notices.join(' '), meanings.join(' ')]
        .join(' ')
        .toLowerCase(),
    };

    const uniqueKey = getSpeakingItemKey(item);
    if (seenKeys.has(uniqueKey)) continue;
    seenKeys.add(uniqueKey);

    items.push(item);
  }

  const map = new Map<string, SpeakingBox>();
  let order = 0;
  for (const item of items) {
    let box = map.get(item.topic);
    if (!box) {
      box = {
        dateKey: item.topic,
        shortLabel: item.topic,
        fullLabel: item.topic,
        order: order++,
        items: [],
      };
      map.set(item.topic, box);
    }
    box.items.push(item);
  }

  return { items, boxes: Array.from(map.values()) };
}

export async function fetchSpeakingDataset(url = '/speaking.xls'): Promise<{
  items: SpeakingItem[];
  boxes: SpeakingBox[];
}> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buffer = await res.arrayBuffer();
  return parseSpeakingBuffer(buffer);
}

/* ---------- COLLOCATION PARSER ---------- */

export const COLLOCATION_TOPIC_IMAGE_MAP: Record<string, string> = {
  'Work & Study': '/assets/images/topic-work-studies.jpg',
  'Hometown & Accommodation': '/assets/images/topic-hometown.jpg',
  'Family & Friends': '/assets/images/topic-family-friends.jpg',
  'Daily Routine & Time Management': '/assets/images/topic-daily-routine.jpg',
};

export function getCollocationItemKey(
  item: Pick<CollocationItem, 'topic' | 'collocation' | 'id'>
): string {
  return `${item.topic}__${item.collocation.toLowerCase().trim()}__${item.id}`;
}

export function parseCollocationBuffer(arrayBuffer: ArrayBuffer): {
  items: CollocationItem[];
  boxes: CollocationBox[];
} {
  const rows = extractRowsFromBuffer(arrayBuffer);
  const items: CollocationItem[] = [];
  const seenKeys = new Set<string>();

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
    const collocation = row[2] || '';
    const gerund = row[3] || '';
    const vietnamese = row[4] || '';
    const example = row[5] || '';
    const exampleTranslation = row[6] || '';

    if (!collocation) continue;

    const item: CollocationItem = {
      id,
      topic,
      collocation,
      gerund,
      vietnamese,
      example,
      exampleTranslation,
      shortLabel: topic,
      fullLabel: topic,
      searchText: [topic, collocation, gerund, vietnamese, example, exampleTranslation]
        .join(' ')
        .toLowerCase(),
    };

    const uniqueKey = getCollocationItemKey(item);
    if (seenKeys.has(uniqueKey)) continue;
    seenKeys.add(uniqueKey);

    items.push(item);
  }

  const map = new Map<string, CollocationBox>();
  let order = 0;
  for (const item of items) {
    let box = map.get(item.topic);
    if (!box) {
      box = {
        dateKey: item.topic,
        shortLabel: item.topic,
        fullLabel: item.topic,
        order: order++,
        items: [],
      };
      map.set(item.topic, box);
    }
    box.items.push(item);
  }

  return { items, boxes: Array.from(map.values()) };
}

export async function fetchCollocationDataset(
  url = '/collocation_upgrading.xls'
): Promise<{
  items: CollocationItem[];
  boxes: CollocationBox[];
}> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buffer = await res.arrayBuffer();
  return parseCollocationBuffer(buffer);
}
