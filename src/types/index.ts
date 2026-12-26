export type ThemeMode = 'light' | 'dark';
export type NavSide = 'left' | 'right';
export type BandLevel = '7.0-7.5' | '5.5-6.0';
export type StudyMode = 'flashcard' | 'list' | 'context';
export type WorkspacePageId = 'reading' | 'speaking' | 'writing' | 'collocation';
export type PageId = 'index' | WorkspacePageId;
export type CardProgressStatus = 'mastered' | 'review';
export type ProgressMap = Record<string, CardProgressStatus>;

/* ---------- READING ---------- */
export type ReadingSortOption = 'date-desc' | 'date-asc' | 'count-desc' | 'count-asc';
export type ReadingListFilter = 'all' | 'review' | 'mastered';

export interface ReadingItem {
  id: string;
  term: string;
  partOfSpeech: string;
  meaning: string;
  example: string;
  synonyms: string[];
  rawDate: string;
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  searchText: string;
  dateSearch: string;
}

export interface ReadingBox {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  items: ReadingItem[];
}

export interface ReadingDeckHistoryEntry {
  index: number;
  key: string;
  prevStatus: CardProgressStatus | '';
  dir: 1 | -1;
}

export interface ReadingQuizQuestion {
  item: ReadingItem;
  choices: string[];
}

/* ---------- SPEAKING ---------- */
export type SpeakingLayoutMode = 'grid' | 'list';

export interface PhraseMeaningPair {
  phrase: string;
  meaning: string;
}

export interface SpeakingItem {
  id: string;
  topic: string;
  question: string;
  sample: string;
  highlightTerms: string[];
  notices: string[];
  meanings: string[];
  phrasePairs: PhraseMeaningPair[];
  shortLabel: string;
  fullLabel: string;
  searchText: string;
}

export interface SpeakingBox {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  order: number;
  items: SpeakingItem[];
}

export interface SpeakingQuizQuestion {
  question: string;
  sample: string;
  target: string;
  targetMeaning: string;
  choices: string[];
}

/* ---------- WRITING ---------- */
export type WritingTaskFilter = 'all' | 'Task 1' | 'Task 2';

export interface WritingOutlineStep {
  stage: string;
  tip: string;
}

export interface WritingPrompt {
  id: string;
  dateKey: string;
  task: 'Task 1' | 'Task 2';
  category: string;
  title: string;
  targetWords: number;
  defaultMinutes: number;
  question: string;
  quickPhrases: string[];
  outline: WritingOutlineStep[];
  lexis: PhraseMeaningPair[];
  modelParagraphs: string[];
  searchText: string;
}

export type WritingDraftsMap = Record<string, string>;

/* ---------- COLLOCATION ---------- */
export interface CollocationItem {
  id: string;
  topic: string;
  collocation: string;
  gerund: string;
  vietnamese: string;
  example: string;
  exampleTranslation: string;
  shortLabel: string;
  fullLabel: string;
  searchText: string;
}

export interface CollocationBox {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  order: number;
  items: CollocationItem[];
}

export interface CollocationQuizQuestion {
  item: CollocationItem;
  matchedForm: string;
  choices: string[];
}

/* ---------- VOICE ENGINE ---------- */
export type AllowedVoiceRate = 0.8 | 0.95 | 1.1;

export interface VoiceRateMeta {
  value: AllowedVoiceRate;
  short: string;
  label: string;
  sub: string;
  optionSub: string;
}

export interface VoiceProfile {
  voice: SpeechSynthesisVoice | null;
  id: string;
  voiceURI: string;
  name: string;
  displayName: string;
  lang: string;
  code: string;
  region: string;
  locale: string;
  priority: number;
  quality: number;
  isFallback: boolean;
  isLocaleMode: boolean;
}

export interface SentenceChunk {
  text: string;
  offset: number;
}

export interface VoiceBoundaryEvent {
  charIndex: number;
  name: string;
  sentenceIndex: number;
}

export interface VoiceSentenceEvent {
  index: number;
  total: number;
  sentence: string;
  offset: number;
}

export interface SpeakCallbacks {
  _isPreview?: boolean;
  onStart?: () => void;
  onBoundary?: (ev: VoiceBoundaryEvent) => void;
  onSentence?: (ev: VoiceSentenceEvent) => void;
  onEnd?: () => void;
  onStop?: () => void;
  onError?: (err: unknown) => void;
}

export interface VoiceStateSnapshot {
  supported: boolean;
  voices: VoiceProfile[];
  selected: VoiceProfile | null;
  rate: AllowedVoiceRate;
  rateMeta: VoiceRateMeta;
  speaking: boolean;
  previewPlaying: boolean;
}

/* ---------- AUTOCOMPLETE ---------- */
export interface AutocompleteOption {
  id: string;
  iconText?: string;
  primaryText: string;
  metaText: string;
  value: string;
}
