import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AmbientCanvas } from '../components/common/AmbientCanvas';
import { AppHeader } from '../components/common/AppHeader';
import { CornerNav } from '../components/common/CornerNav';
import { GlassSurface } from '../components/common/GlassSurface';
import { MobileDock } from '../components/common/MobileDock';
import { Pagination } from '../components/common/Pagination';
import { ReadAloudPlayer } from '../components/common/ReadAloudPlayer';
import { SettingsView } from '../components/common/SettingsView';
import { SpeakerIcon } from '../components/icons/NavIcons';
import { useToast } from '../contexts/ToastContext';
import { loadReadingProgress, saveReadingProgress } from '../services/storage';
import { voiceEngine } from '../services/voiceEngine';
import { fetchReadingDataset, getReadingItemKey } from '../services/xlsParser';
import type {
  AutocompleteOption,
  ProgressMap,
  ReadingBox,
  ReadingDeckHistoryEntry,
  ReadingItem,
  ReadingListFilter,
  ReadingQuizQuestion,
  ReadingSortOption,
  StudyMode,
} from '../types';
import { buildTermRegex, renderHighlightedTerms, shuffleArray } from '../utils/text';

const PAGE_SIZE = {
  BOXES: 9,
  LIST: 8,
  SEARCH: 8,
} as const;

const STUDY_MODES: StudyMode[] = ['flashcard', 'list', 'context'];

const SORT_OPTIONS: {
  value: ReadingSortOption;
  label: string;
  title: string;
  desc: string;
}[] = [
  { value: 'date-desc', label: 'Date: Newest First', title: 'Newest First', desc: 'Latest study boxes on top' },
  { value: 'date-asc', label: 'Date: Oldest First', title: 'Oldest First', desc: 'Earliest study boxes first' },
  { value: 'count-desc', label: 'Phrases: High to Low', title: 'High to Low', desc: 'Most phrases in box first' },
  { value: 'count-asc', label: 'Phrases: Low to High', title: 'Low to High', desc: 'Fewest phrases in box first' },
];

function getBoxStats(box: ReadingBox, progress: ProgressMap) {
  let mastered = 0;
  let review = 0;
  for (const item of box.items) {
    const st = progress[getReadingItemKey(item)];
    if (st === 'mastered') mastered++;
    else if (st === 'review') review++;
  }
  const percent = box.items.length ? Math.round((mastered / box.items.length) * 100) : 0;
  return { mastered, review, percent };
}

function renderBlankedSentence(
  sentence: string,
  term: string,
  revealedAnswer: string | null
): React.ReactNode {
  const rx = buildTermRegex(term);
  const parts = sentence.split(rx);
  if (parts.length <= 1) {
    return (
      <>
        {sentence}
        <br />
        <span className="muted-text">(Select the phrase matching the meaning below)</span>
      </>
    );
  }
  return parts.map((part, idx) => (
    <React.Fragment key={idx}>
      {part}
      {idx < parts.length - 1 ? (
        <span className="quiz-blank">{revealedAnswer ?? '________'}</span>
      ) : null}
    </React.Fragment>
  ));
}

export const ReadingPage: React.FC = () => {
  const { showToast } = useToast();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Dataset & progress
  const [items, setItems] = useState<ReadingItem[]>([]);
  const [boxes, setBoxes] = useState<ReadingBox[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<ProgressMap>(() => loadReadingProgress());

  // Navigation & view state
  const [activeBoxKey, setActiveBoxKey] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [studyMode, setStudyMode] = useState<StudyMode>('flashcard');

  // Dashboard state
  const [sortBy, setSortBy] = useState<ReadingSortOption>('date-desc');
  const [boxesPage, setBoxesPage] = useState(1);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchPage, setSearchPage] = useState(1);

  // Sort dropdown (#413) state
  const sortWrapRef = useRef<HTMLDivElement | null>(null);
  const sortOptRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sortOpenTimerRef = useRef<number>(0);
  const sortCloseTimerRef = useRef<number>(0);
  const sortHoverAtRef = useRef<number>(0);
  const [sortOpen, setSortOpen] = useState(false);
  const [sortHoverIdx, setSortHoverIdx] = useState(-1);
  const [sortHlY, setSortHlY] = useState(6);

  // Flashcard stack (#053) state
  const deckRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const [deckRound, setDeckRound] = useState(0);
  const [fcIndex, setFcIndex] = useState(0);
  const [fcFlipped, setFcFlipped] = useState(false);
  const [deckHistory, setDeckHistory] = useState<ReadingDeckHistoryEntry[]>([]);
  const [flungMap, setFlungMap] = useState<Record<number, 1 | -1>>({});
  const [srAnnouncement, setSrAnnouncement] = useState('');

  // List mode state
  const [listFilter, setListFilter] = useState<ReadingListFilter>('all');
  const [blurMeaning, setBlurMeaning] = useState(false);
  const [revealedRows, setRevealedRows] = useState<Record<string, boolean>>({});
  const [listPage, setListPage] = useState(1);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<ReadingQuizQuestion[]>([]);
  const [quizCurrent, setQuizCurrent] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizSelected, setQuizSelected] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Reading — IELTS Snap';
    let cancelled = false;

    fetchReadingDataset()
      .then(({ items: loadedItems, boxes: loadedBoxes }) => {
        if (cancelled) return;
        setItems(loadedItems);
        setBoxes(loadedBoxes);
        setLoadError('');
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load data.xls:', err);
        if (cancelled) return;
        setItems([]);
        setBoxes([]);
        setLoadError('Unable to load data from data.xls. Please ensure data.xls is available in public/.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
      voiceEngine.stop();
      window.clearTimeout(sortOpenTimerRef.current);
      window.clearTimeout(sortCloseTimerRef.current);
    };
  }, []);

  const activeBox = useMemo(
    () => boxes.find((b) => b.dateKey === activeBoxKey) || null,
    [boxes, activeBoxKey]
  );

  const sortedBoxes = useMemo(() => {
    const list = [...boxes];
    switch (sortBy) {
      case 'date-asc':
        return list.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      case 'count-desc':
        return list.sort((a, b) => b.items.length - a.items.length || b.dateKey.localeCompare(a.dateKey));
      case 'count-asc':
        return list.sort((a, b) => a.items.length - b.items.length || b.dateKey.localeCompare(a.dateKey));
      case 'date-desc':
      default:
        return list.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    }
  }, [boxes, sortBy]);

  const totalMasteredAll = useMemo(
    () => items.filter((it) => progress[getReadingItemKey(it)] === 'mastered').length,
    [items, progress]
  );
  const percentAll = items.length ? Math.round((totalMasteredAll / items.length) * 100) : 0;

  const boxesTotalPages = Math.max(1, Math.ceil(sortedBoxes.length / PAGE_SIZE.BOXES));
  const safeBoxesPage = Math.min(boxesPage, boxesTotalPages);
  const pageBoxes = useMemo(() => {
    const start = (safeBoxesPage - 1) * PAGE_SIZE.BOXES;
    return sortedBoxes.slice(start, start + PAGE_SIZE.BOXES);
  }, [sortedBoxes, safeBoxesPage]);

  // Search filtering
  const trimmedQuery = searchQuery.trim();
  const matchedSearchItems = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return [];
    const qDate = q.replace(/[/-]/g, '.');
    return items.filter((it) => it.searchText.includes(q) || it.dateSearch.includes(qDate));
  }, [items, trimmedQuery]);

  const searchTotalPages = Math.max(1, Math.ceil(matchedSearchItems.length / PAGE_SIZE.SEARCH));
  const safeSearchPage = Math.min(searchPage, searchTotalPages);
  const pageSearchItems = useMemo(() => {
    const start = (safeSearchPage - 1) * PAGE_SIZE.SEARCH;
    return matchedSearchItems.slice(start, start + PAGE_SIZE.SEARCH);
  }, [matchedSearchItems, safeSearchPage]);

  const autocompleteOptions: AutocompleteOption[] = useMemo(() => {
    const qLower = trimmedQuery.toLowerCase();
    if (!qLower) return [];
    return [...matchedSearchItems]
      .sort((a, b) => {
        const aStart = a.term.toLowerCase().startsWith(qLower) ? 0 : 1;
        const bStart = b.term.toLowerCase().startsWith(qLower) ? 0 : 1;
        return aStart - bStart;
      })
      .slice(0, 5)
      .map((it) => ({
        id: getReadingItemKey(it),
        primaryText: it.term,
        metaText: it.shortLabel,
        value: it.term,
      }));
  }, [matchedSearchItems, trimmedQuery]);

  // Sort dropdown outside click
  useEffect(() => {
    if (!sortOpen) return;
    const onDown = (e: PointerEvent) => {
      if (sortWrapRef.current && !sortWrapRef.current.contains(e.target as Node)) {
        setSortOpen(false);
        setSortHoverIdx(-1);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [sortOpen]);

  const markSortIdx = (idx: number, focus = false) => {
    setSortHoverIdx(idx);
    if (idx >= 0 && sortOptRefs.current[idx]) {
      setSortHlY((sortOptRefs.current[idx]?.offsetTop || 0) + 6);
      if (focus) sortOptRefs.current[idx]?.focus({ preventScroll: true });
    }
  };

  // Search open/close
  const closeSearch = useCallback((clearQuery = true) => {
    setSearchOpen(false);
    searchInputRef.current?.blur();
    if (clearQuery) {
      setSearchQuery('');
      setSearchPage(1);
    }
  }, []);

  const openSearch = useCallback(() => {
    if (window.scrollY > 24) window.scrollTo(0, 0);
    setSearchOpen(true);
    searchInputRef.current?.focus({ preventScroll: true });
  }, []);

  const resetDeck = useCallback(() => {
    voiceEngine.stop();
    setFcIndex(0);
    setFcFlipped(false);
    setDeckHistory([]);
    setFlungMap({});
    setDeckRound((r) => r + 1);
  }, []);

  const startQuizForBox = useCallback(
    (box: ReadingBox | null) => {
      if (!box) {
        setQuizQuestions([]);
        return;
      }
      const valid = box.items.filter((it) => it.example && it.term);
      const uniqueTermsMap = new Map<string, string>();
      items.forEach((it) => uniqueTermsMap.set(it.term.toLowerCase(), it.term));
      const allUniqueTerms = Array.from(uniqueTermsMap.values());

      const built: ReadingQuizQuestion[] = shuffleArray(valid).map((item) => {
        const others = allUniqueTerms.filter((t) => t.toLowerCase() !== item.term.toLowerCase());
        const distractors = shuffleArray(others).slice(0, 3);
        return {
          item,
          choices: shuffleArray([item.term, ...distractors]),
        };
      });

      setQuizQuestions(built);
      setQuizCurrent(0);
      setQuizScore(0);
      setQuizSelected(null);
    },
    [items]
  );

  const navigateToDashboard = useCallback(
    (keepSearch = false) => {
      voiceEngine.stop();
      setActiveBoxKey(null);
      setSettingsOpen(false);
      if (!keepSearch) closeSearch(true);
    },
    [closeSearch]
  );

  const openStudyBox = useCallback(
    (dateKey: string) => {
      voiceEngine.stop();
      closeSearch(true);
      setActiveBoxKey(dateKey);
      setSettingsOpen(false);
      setStudyMode('flashcard');
      setListFilter('all');
      setListPage(1);
      setRevealedRows({});
      resetDeck();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [closeSearch, resetDeck]
  );

  const openSettings = useCallback(() => {
    voiceEngine.stop();
    closeSearch(true);
    setActiveBoxKey(null);
    setSettingsOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [closeSearch]);

  const switchStudyMode = useCallback(
    (mode: StudyMode) => {
      voiceEngine.stop();
      setStudyMode(mode);
      if (mode === 'flashcard') {
        resetDeck();
      } else if (mode === 'context') {
        startQuizForBox(activeBox);
      }
    },
    [activeBox, resetDeck, startQuizForBox]
  );

  // Flashcard actions
  const updateCardStamps = (cardEl: HTMLElement | null, x: number) => {
    if (!cardEl) return;
    const yesSt = cardEl.querySelector<HTMLElement>('.rd-yes');
    const noSt = cardEl.querySelector<HTMLElement>('.rd-no');
    if (yesSt) yesSt.style.opacity = String(Math.max(0, Math.min(1, x / 90)));
    if (noSt) noSt.style.opacity = String(Math.max(0, Math.min(1, -x / 90)));
  };

  const flipFlashcard = useCallback(() => {
    if (!activeBox || fcIndex >= activeBox.items.length) return;
    setFcFlipped((prev) => {
      if (prev) voiceEngine.stop();
      return !prev;
    });
  }, [activeBox, fcIndex]);

  const flingDeckCard = useCallback(
    (dir: 1 | -1) => {
      if (!activeBox || fcIndex >= activeBox.items.length) return;
      voiceEngine.stop();
      const item = activeBox.items[fcIndex];
      const key = getReadingItemKey(item);
      const prevStatus = progress[key] || '';
      const nextStatus = dir > 0 ? 'mastered' : 'review';

      setProgress((prev) => {
        const next: ProgressMap = { ...prev, [key]: nextStatus };
        saveReadingProgress(next);
        return next;
      });
      setDeckHistory((prev) => [...prev, { index: fcIndex, key, prevStatus, dir }]);
      setFlungMap((prev) => ({ ...prev, [fcIndex]: dir }));
      setSrAnnouncement(`${item.term} marked ${nextStatus}`);

      const cardEl = cardRefs.current[fcIndex];
      if (cardEl) {
        updateCardStamps(cardEl, dir * 120);
        cardEl.classList.remove('drag');
      }

      setFcIndex((i) => i + 1);
      setFcFlipped(false);
    },
    [activeBox, fcIndex, progress]
  );

  const undoDeckCard = useCallback(() => {
    if (!activeBox || deckHistory.length === 0) return;
    voiceEngine.stop();
    const last = deckHistory[deckHistory.length - 1];

    setProgress((prev) => {
      const next = { ...prev };
      if (last.prevStatus) next[last.key] = last.prevStatus;
      else delete next[last.key];
      saveReadingProgress(next);
      return next;
    });

    setDeckHistory((prev) => prev.slice(0, -1));
    setFlungMap((prev) => {
      const next = { ...prev };
      delete next[last.index];
      return next;
    });
    setFcIndex(last.index);
    setFcFlipped(false);

    const cardEl = cardRefs.current[last.index];
    if (cardEl) {
      cardEl.style.transform = '';
      updateCardStamps(cardEl, 0);
    }

    const restored = activeBox.items[last.index];
    if (restored) setSrAnnouncement(`${restored.term} is back`);
  }, [activeBox, deckHistory]);

  // Pointer drag on top card (#053)
  const dragStateRef = useRef<{
    activeCard: HTMLElement | null;
    sx: number;
    sy: number;
    lx: number;
    vx: number;
    moved: boolean;
  }>({ activeCard: null, sx: 0, sy: 0, lx: 0, vx: 0, moved: false });

  const handleDeckPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('.rd-speak-btn') || target?.closest('.ra-play-btn') || target?.closest('.ra-w')) {
      return;
    }
    const topCard = cardRefs.current[fcIndex];
    if (!topCard || !target || !topCard.contains(target) || e.button !== 0) return;

    dragStateRef.current = {
      activeCard: topCard,
      sx: e.clientX,
      sy: e.clientY,
      lx: e.clientX,
      vx: 0,
      moved: false,
    };
    topCard.classList.add('drag');
    try {
      topCard.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleDeckPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.activeCard) return;
    const x = e.clientX - ds.sx;
    const y = e.clientY - ds.sy;
    if (Math.abs(x) > 6 || Math.abs(y) > 6) ds.moved = true;
    ds.vx = e.clientX - ds.lx;
    ds.lx = e.clientX;
    ds.activeCard.style.transform = `translate(${x}px,${y * 0.4}px) rotate(${x * 0.07}deg)`;
    updateCardStamps(ds.activeCard, x);
  };

  const handleDeckPointerRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.activeCard) return;
    const c = ds.activeCard;
    const x = e.clientX - ds.sx;
    const vx = ds.vx;
    const moved = ds.moved;
    ds.activeCard = null;
    c.classList.remove('drag');

    if (Math.abs(x) > 110 || Math.abs(vx) > 12) {
      c.style.transform = '';
      flingDeckCard(x + vx * 6 > 0 ? 1 : -1);
    } else {
      c.style.transform = '';
      updateCardStamps(c, 0);
      if (!moved) flipFlashcard();
    }
  };

  // Global keyboard shortcuts (Desktop)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';

      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !isTyping)) {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key === 'Escape' && searchOpen) {
        e.preventDefault();
        closeSearch(true);
        return;
      }

      if (!activeBox || studyMode !== 'flashcard' || isTyping || e.defaultPrevented) return;
      const isInteractive = Boolean(target?.closest('button, a, input, textarea, select'));

      if (e.code === 'Space' && !isInteractive) {
        e.preventDefault();
        flipFlashcard();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        flingDeckCard(1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (target === deckRef.current) flingDeckCard(-1);
        else undoDeckCard();
      } else if (e.key === '1' && !isInteractive) {
        flingDeckCard(-1);
      } else if (e.key === '2' && !isInteractive) {
        flingDeckCard(1);
      } else if (e.key === 'Backspace' || (e.key.toLowerCase() === 'z' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        undoDeckCard();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [activeBox, studyMode, searchOpen, openSearch, closeSearch, flipFlashcard, flingDeckCard, undoDeckCard]);

  // List mode filtered items
  const filteredListItems = useMemo(() => {
    if (!activeBox) return [];
    return activeBox.items.filter((item) => {
      const st = progress[getReadingItemKey(item)] || '';
      if (listFilter === 'mastered') return st === 'mastered';
      if (listFilter === 'review') return st === 'review';
      return true;
    });
  }, [activeBox, progress, listFilter]);

  const listTotalPages = Math.max(1, Math.ceil(filteredListItems.length / PAGE_SIZE.LIST));
  const safeListPage = Math.min(listPage, listTotalPages);
  const pageListItems = useMemo(() => {
    const start = (safeListPage - 1) * PAGE_SIZE.LIST;
    return filteredListItems.slice(start, start + PAGE_SIZE.LIST);
  }, [filteredListItems, safeListPage]);

  // Current deck status tag
  const deckTotal = activeBox ? activeBox.items.length : 0;
  const deckDone = activeBox ? fcIndex >= deckTotal : false;
  const activeCardItem = activeBox && !deckDone ? activeBox.items[fcIndex] : null;
  const activeCardStatus = activeCardItem ? progress[getReadingItemKey(activeCardItem)] || '' : '';
  const activeBoxStats = activeBox ? getBoxStats(activeBox, progress) : { mastered: 0, review: 0, percent: 0 };

  const currentSortMeta = SORT_OPTIONS.find((o) => o.value === sortBy) || SORT_OPTIONS[0];
  const inStudy = Boolean(activeBox);
  const modeIndex = Math.max(0, STUDY_MODES.indexOf(studyMode));

  const currentQuizQ = quizQuestions[quizCurrent] || null;
  const quizCompleted = quizQuestions.length > 0 && quizCurrent >= quizQuestions.length;

  return (
    <>
      <AmbientCanvas />

      <div className="app-shell">
        <AppHeader
          sectionLabel="Reading"
          sectionAriaLabel="Reading Library"
          backAriaLabel="Back to all days"
          searchAriaLabel="Search phrases"
          emptyAcMessage="No matching phrases"
          showBack={inStudy || settingsOpen}
          settingsOpen={settingsOpen}
          searchOpen={searchOpen}
          searchQuery={searchQuery}
          searchInputRef={searchInputRef}
          autocompleteOptions={autocompleteOptions}
          onBack={() => navigateToDashboard(false)}
          onBrandClick={() => {
            if (inStudy || settingsOpen) navigateToDashboard(false);
            else window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onToggleSearch={() => {
            if (searchOpen) closeSearch(true);
            else openSearch();
          }}
          onCloseSearch={closeSearch}
          onSearchChange={(val) => {
            setSearchQuery(val);
            setSearchPage(1);
            if (val.trim() && (inStudy || settingsOpen)) {
              navigateToDashboard(true);
            }
          }}
          onSelectAutocomplete={(opt) => {
            setSearchQuery(opt.value);
            setSearchPage(1);
          }}
          onToggleSettings={() => {
            if (settingsOpen) navigateToDashboard(false);
            else openSettings();
          }}
        />

        <main className="main-container">
          {/* MÀN HÌNH 1: DASHBOARD CÁC BOX THEO NGÀY */}
          <section id="view-dashboard" className={`view-section${!inStudy && !settingsOpen ? ' active' : ' hidden'}`}>
            <div className="hero-header reading-compact-header">
              <GlassSurface className="hero-metrics">
                <div className="metric-item">
                  <span className="metric-value" id="stat-total">
                    {items.length}
                  </span>
                  <span className="metric-label">Total Phrases</span>
                </div>
                <div className="metric-sep" />
                <div className="metric-item">
                  <span className="metric-value" id="stat-boxes">
                    {boxes.length}
                  </span>
                  <span className="metric-label">Daily Boxes</span>
                </div>
                <div className="metric-sep" />
                <div className="metric-item">
                  <span className="metric-value" id="stat-mastered">
                    {percentAll}%
                  </span>
                  <span className="metric-label">Mastered</span>
                </div>
              </GlassSurface>

              {/* Sort Dropdown (Lucian #413) */}
              {!trimmedQuery && (
                <div className="boxes-toolbar" id="boxes-toolbar">
                  <div
                    ref={sortWrapRef}
                    className={`sort-dropdown${sortOpen ? ' is-open' : ''}`}
                    id="sort-dropdown"
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'mouse') return;
                      window.clearTimeout(sortCloseTimerRef.current);
                      if (!sortOpen) {
                        window.clearTimeout(sortOpenTimerRef.current);
                        sortOpenTimerRef.current = window.setTimeout(() => {
                          sortHoverAtRef.current = Date.now();
                          setSortOpen(true);
                        }, 110);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType !== 'mouse') return;
                      window.clearTimeout(sortOpenTimerRef.current);
                      setSortHoverIdx(-1);
                      if (sortOpen) {
                        window.clearTimeout(sortCloseTimerRef.current);
                        sortCloseTimerRef.current = window.setTimeout(() => setSortOpen(false), 220);
                      }
                    }}
                  >
                    <button
                      className="sort-trigger"
                      id="sort-trigger"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={sortOpen}
                      aria-controls="sort-menu"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (sortOpen && Date.now() - sortHoverAtRef.current < 450) return;
                        setSortOpen((prev) => !prev);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                          e.preventDefault();
                          setSortOpen(true);
                          markSortIdx(e.key === 'ArrowDown' ? 0 : SORT_OPTIONS.length - 1, true);
                        } else if (e.key === 'Escape' && sortOpen) {
                          e.preventDefault();
                          setSortOpen(false);
                        }
                      }}
                    >
                      <span id="sort-label">{currentSortMeta.label}</span>
                      <svg className="sort-chevron" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M3 4.8 6 7.8l3-3" />
                      </svg>
                    </button>

                    <div
                      className={`sort-menu${sortHoverIdx >= 0 ? ' is-hl' : ''}`}
                      id="sort-menu"
                      role="listbox"
                      aria-label="Sort boxes"
                      onPointerLeave={() => setSortHoverIdx(-1)}
                      onKeyDown={(e) => {
                        const n = SORT_OPTIONS.length;
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          setSortOpen(false);
                          return;
                        }
                        const base = sortHoverIdx < 0 ? 0 : sortHoverIdx;
                        const to =
                          e.key === 'ArrowDown'
                            ? base + 1
                            : e.key === 'ArrowUp'
                            ? base - 1
                            : e.key === 'Home'
                            ? 0
                            : e.key === 'End'
                            ? n - 1
                            : null;
                        if (to === null) return;
                        e.preventDefault();
                        markSortIdx((to + n) % n, true);
                      }}
                    >
                      <span
                        className="sort-hl"
                        id="sort-hl"
                        aria-hidden="true"
                        style={{ '--hy': `${sortHlY}px` } as React.CSSProperties}
                      />
                      <div className="sort-list">
                        {SORT_OPTIONS.map((opt, idx) => {
                          const isActive = opt.value === sortBy;
                          return (
                            <button
                              key={opt.value}
                              ref={(el) => {
                                sortOptRefs.current[idx] = el;
                              }}
                              className={`sort-option${isActive ? ' active' : ''}${
                                sortHoverIdx === idx ? ' is-on' : ''
                              }`}
                              data-sort={opt.value}
                              role="option"
                              aria-selected={isActive}
                              type="button"
                              style={{ '--i': idx } as React.CSSProperties}
                              onPointerEnter={() => markSortIdx(idx)}
                              onClick={() => {
                                setSortBy(opt.value);
                                setBoxesPage(1);
                                setSortOpen(false);
                                setSortHoverIdx(-1);
                              }}
                            >
                              <span className="sort-copy">
                                <b>{opt.title}</b>
                                <small>{opt.desc}</small>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Lưới các Box theo ngày hoặc kết quả tìm kiếm */}
            {!trimmedQuery ? (
              <>
                <div id="boxes-grid" className="boxes-grid">
                  {loading ? (
                    <div className="empty-state glass-panel" style={{ gridColumn: '1 / -1' }}>
                      Loading vocabulary boxes…
                    </div>
                  ) : pageBoxes.length === 0 ? (
                    <div className="empty-state glass-panel" style={{ gridColumn: '1 / -1' }}>
                      {loadError || 'No vocabulary data found in data.xls.'}
                    </div>
                  ) : (
                    pageBoxes.map((box) => {
                      const stats = getBoxStats(box, progress);
                      return (
                        <button
                          key={box.dateKey}
                          type="button"
                          className="date-box"
                          onClick={() => openStudyBox(box.dateKey)}
                        >
                          <div>
                            <div className="box-top">
                              <div>
                                <div className="box-date-short">{box.shortLabel}</div>
                              </div>
                            </div>
                            <div className="box-preview-terms">
                              {box.items.slice(0, 3).map((it) => (
                                <span key={getReadingItemKey(it)} className="preview-chip">
                                  {it.term}
                                </span>
                              ))}
                              {box.items.length > 3 ? (
                                <span className="preview-chip">+{box.items.length - 3}</span>
                              ) : null}
                            </div>
                          </div>
                          <div className="box-footer">
                            <div className="box-progress-row">
                              <span>
                                Mastered {stats.mastered}/{box.items.length}
                              </span>
                              <span>{stats.percent}%</span>
                            </div>
                            <div className="progress-track">
                              <div className="progress-fill" style={{ width: `${stats.percent}%` }} />
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                <Pagination
                  id="boxes-pagination"
                  currentPage={safeBoxesPage}
                  totalPages={boxesTotalPages}
                  onPageChange={(page) => {
                    setBoxesPage(page);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </>
            ) : (
              <>
                <div id="global-search-results" className="search-results">
                  {pageSearchItems.length === 0 ? (
                    <div className="empty-state glass-panel">
                      No phrases matched &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    pageSearchItems.map((it) => (
                      <div key={getReadingItemKey(it)} className="vocab-row glass-panel">
                        <div>
                          <div className="vocab-row-head">
                            <span className="vocab-row-term">{it.term}</span>
                            <span className="pos-pill">{it.partOfSpeech}</span>
                          </div>
                          <div className="vocab-row-meaning">{it.meaning}</div>
                          <div className="vocab-row-example">
                            {renderHighlightedTerms(it.example, [it.term])}
                          </div>
                        </div>
                        <div className="vocab-row-actions">
                          <button
                            className="glass-icon-btn"
                            type="button"
                            aria-label="Pronounce"
                            onClick={() => voiceEngine.speakTerm(it.term)}
                          >
                            <SpeakerIcon size={16} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <Pagination
                  id="search-pagination"
                  currentPage={safeSearchPage}
                  totalPages={searchTotalPages}
                  onPageChange={(page) => {
                    setSearchPage(page);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </>
            )}
          </section>

          {/* MÀN HÌNH 2: KHÔNG GIAN HỌC TRONG TỪNG BOX NGÀY */}
          <section id="view-study" className={`view-section${inStudy ? ' active' : ' hidden'}`}>
            {activeBox && (
              <>
                <div className="study-header">
                  <div>
                    <h2 id="study-box-title">{activeBox.fullLabel}</h2>
                    <p id="study-box-meta" className="muted-text" />
                  </div>

                  {/* Apple Segmented Control (Desktop Mode) */}
                  <div className="segmented-control glass-panel" role="tablist">
                    <div
                      className="segment-indicator"
                      id="segment-indicator"
                      style={{ transform: `translateX(${modeIndex * 100}%)` }}
                    />
                    <button
                      className={`segment-btn${studyMode === 'flashcard' ? ' active' : ''}`}
                      data-mode="flashcard"
                      role="tab"
                      type="button"
                      onClick={() => switchStudyMode('flashcard')}
                    >
                      Flashcards
                    </button>
                    <button
                      className={`segment-btn${studyMode === 'list' ? ' active' : ''}`}
                      data-mode="list"
                      role="tab"
                      type="button"
                      onClick={() => switchStudyMode('list')}
                    >
                      List
                    </button>
                    <button
                      className={`segment-btn${studyMode === 'context' ? ' active' : ''}`}
                      data-mode="context"
                      role="tab"
                      type="button"
                      onClick={() => switchStudyMode('context')}
                    >
                      Context
                    </button>
                  </div>
                </div>

                {/* CHẾ ĐỘ 1: STACK SWIPE FLASHCARD (#053) */}
                <div id="mode-flashcard" className={`study-mode${studyMode === 'flashcard' ? ' active' : ' hidden'}`}>
                  <div className="flashcard-stage">
                    <div className="flashcard-progress">
                      <span id="fc-counter">
                        {deckDone ? `${deckTotal} / ${deckTotal}` : `${Math.min(deckTotal, fcIndex + 1)} / ${deckTotal}`}
                      </span>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          id="fc-progress-fill"
                          style={{
                            width: `${
                              deckTotal
                                ? ((deckDone ? deckTotal : Math.min(deckTotal, fcIndex + 1)) / deckTotal) * 100
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <span
                        id="fc-status-tag"
                        className={`card-state-tag${
                          deckDone || activeCardStatus === 'mastered'
                            ? ' is-mastered'
                            : activeCardStatus === 'review'
                            ? ' is-review'
                            : ''
                        }`}
                      >
                        {deckDone
                          ? 'Completed'
                          : activeCardStatus === 'mastered'
                          ? 'Mastered'
                          : activeCardStatus === 'review'
                          ? 'Needs Review'
                          : 'Unmarked'}
                      </span>
                    </div>

                    <div className="rd-stack-stage" id="rd-stack-stage">
                      <div
                        ref={deckRef}
                        key={`${activeBox.dateKey}-${deckRound}`}
                        className="rd-deck"
                        id="rd-deck"
                        tabIndex={0}
                        role="group"
                        aria-roledescription="card stack"
                        aria-label="Reading vocabulary flashcards"
                        onPointerDown={handleDeckPointerDown}
                        onPointerMove={handleDeckPointerMove}
                        onPointerUp={handleDeckPointerRelease}
                        onPointerCancel={handleDeckPointerRelease}
                      >
                        <div className={`rd-end glass-panel${deckDone ? ' on' : ''}`} id="rd-end" aria-hidden={!deckDone}>
                          <b>All cards reviewed</b>
                          <small>Use Undo or Review Again to continue</small>
                          <strong id="rd-end-summary">
                            {activeBoxStats.mastered} / {deckTotal} mastered
                          </strong>
                          <button
                            type="button"
                            className="glass-btn btn-primary rd-restart-btn"
                            id="rd-restart-btn"
                            onClick={resetDeck}
                          >
                            Review Again
                          </button>
                        </div>

                        {activeBox.items.map((item, idx) => {
                          const d = idx - fcIndex;
                          const flungDir = flungMap[idx];
                          const isTop = d === 0;
                          const isFar = d > 2;
                          const isHiddenFlung = d < 0;

                          const inlineStyle: React.CSSProperties = isHiddenFlung
                            ? {
                                transform: `translate(${(flungDir || 1) * 420}px,-40px) rotate(${
                                  (flungDir || 1) * 28
                                }deg)`,
                                opacity: 0,
                                pointerEvents: 'none',
                                transition: 'transform .55s cubic-bezier(.3,.6,.4,1), opacity .55s',
                                zIndex: 12,
                              }
                            : {
                                '--d': Math.min(Math.max(d, 0), 2),
                                zIndex: isFar ? 1 : 10 - d,
                              } as React.CSSProperties;

                          return (
                            <article
                              key={getReadingItemKey(item)}
                              ref={(el) => {
                                cardRefs.current[idx] = el;
                              }}
                              className={`rd-card${isTop ? ' top' : ''}${isFar ? ' is-far hide' : ''}${
                                isTop && fcFlipped ? ' is-flipped' : ''
                              }`}
                              aria-label={`${item.term}, ${item.partOfSpeech}`}
                              aria-hidden={!isTop}
                              style={inlineStyle}
                            >
                              <span
                                className="rd-st rd-yes"
                                aria-hidden="true"
                                style={{ opacity: flungDir === 1 ? 1 : 0 }}
                              >
                                Mastered
                              </span>
                              <span
                                className="rd-st rd-no"
                                aria-hidden="true"
                                style={{ opacity: flungDir === -1 ? 1 : 0 }}
                              >
                                Review
                              </span>
                              <div className="rd-card-inner">
                                <div className="card-face card-front glass-panel">
                                  <div className="card-top-row">
                                    <span className="pos-pill">{item.partOfSpeech}</span>
                                    <button
                                      className="glass-icon-btn rd-speak-btn"
                                      type="button"
                                      title="Listen"
                                      aria-label="Pronounce"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        voiceEngine.speakTerm(item.term);
                                      }}
                                    >
                                      <SpeakerIcon size={18} />
                                    </button>
                                  </div>
                                  <div className="card-center">
                                    <h3 className="term-display">{item.term}</h3>
                                  </div>
                                  <div className="card-bottom-hint">Tap to flip · Swipe left/right to grade</div>
                                </div>

                                <div className="card-face card-back glass-panel">
                                  <div className="card-top-row">
                                    <span className="pos-pill">{item.partOfSpeech}</span>
                                    <span className="back-term-mini">{item.term}</span>
                                  </div>
                                  <div className="card-back-body">
                                    <div className="detail-block">
                                      <p className="meaning-display">{item.meaning || 'No meaning yet'}</p>
                                    </div>
                                    <ReadAloudPlayer
                                      className="detail-block rd-ra-root"
                                      text={item.example}
                                      highlightTerms={[item.term]}
                                      emptyText="No example sentence yet"
                                      active={isTop && fcFlipped}
                                    />
                                    {item.synonyms.length > 0 && (
                                      <div className="detail-block">
                                        <span className="detail-label">Synonyms / Paraphrases</span>
                                        <div className="synonyms-list">
                                          {item.synonyms.map((s) => (
                                            <span key={s} className="synonym-chip">
                                              {s}
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>

                      <div className="rd-bar">
                        <button
                          className="rd-b no"
                          id="fc-mark-review"
                          type="button"
                          aria-label="Needs Review"
                          title="Needs Review"
                          aria-disabled={deckDone}
                          onClick={() => flingDeckCard(-1)}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M6 6l12 12M18 6L6 18" />
                          </svg>
                        </button>
                        <button
                          className="rd-b undo"
                          id="fc-undo"
                          type="button"
                          aria-label="Undo"
                          title="Undo last swipe"
                          aria-disabled={deckHistory.length === 0}
                          onClick={undoDeckCard}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M9 7H15a5 5 0 0 1 0 10H8M9 7l3-3M9 7l3 3" />
                          </svg>
                        </button>
                        <button
                          className="rd-b yes"
                          id="fc-mark-mastered"
                          type="button"
                          aria-label="Mastered"
                          title="Mastered"
                          aria-disabled={deckDone}
                          onClick={() => flingDeckCard(1)}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
                          </svg>
                        </button>
                      </div>
                      <p className="rd-sr" id="rd-sr" aria-live="polite">
                        {srAnnouncement}
                      </p>
                    </div>
                  </div>
                </div>

                {/* CHẾ ĐỘ 2: DANH SÁCH ĐỌC & CHE NGHĨA */}
                <div id="mode-list" className={`study-mode${studyMode === 'list' ? ' active' : ' hidden'}`}>
                  <div className="list-toolbar">
                    <div className="filter-pills">
                      {(
                        [
                          ['all', 'All'],
                          ['review', 'Needs Review'],
                          ['mastered', 'Mastered'],
                        ] as [ReadingListFilter, string][]
                      ).map(([fVal, fLabel]) => (
                        <button
                          key={fVal}
                          className={`filter-pill${listFilter === fVal ? ' active' : ''}`}
                          data-filter={fVal}
                          type="button"
                          onClick={() => {
                            setListFilter(fVal);
                            setListPage(1);
                          }}
                        >
                          {fLabel}
                        </button>
                      ))}
                    </div>

                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        id="toggle-blur-meaning"
                        checked={blurMeaning}
                        onChange={(e) => setBlurMeaning(e.target.checked)}
                      />
                      <span className="toggle-track">
                        <span className="toggle-thumb" />
                      </span>
                      <span className="toggle-label">Blur meanings to self-test</span>
                    </label>
                  </div>

                  <div id="vocab-list-container" className={`vocab-list${blurMeaning ? ' blur-mode' : ''}`}>
                    {pageListItems.length === 0 ? (
                      <div className="empty-state glass-panel">No phrases match this filter.</div>
                    ) : (
                      pageListItems.map((item) => {
                        const key = getReadingItemKey(item);
                        const st = progress[key] || '';
                        const isRevealed = Boolean(revealedRows[key]);

                        return (
                          <article key={key} className="vocab-row glass-panel">
                            <div>
                              <div className="vocab-row-head">
                                <span className="vocab-row-term">{item.term}</span>
                                <span className="pos-pill">{item.partOfSpeech}</span>
                              </div>
                              <div
                                className={`vocab-row-meaning${isRevealed ? ' revealed' : ''}`}
                                title="Click to show/hide meaning"
                                onClick={() =>
                                  setRevealedRows((prev) => ({ ...prev, [key]: !prev[key] }))
                                }
                              >
                                {item.meaning}
                              </div>
                              <div className="vocab-row-example">
                                {renderHighlightedTerms(item.example, [item.term])}
                              </div>
                              {item.synonyms.length > 0 && (
                                <div className="synonyms-list">
                                  {item.synonyms.map((s) => (
                                    <span key={s} className="synonym-chip">
                                      {s}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="vocab-row-actions">
                              <button
                                className="glass-icon-btn"
                                type="button"
                                aria-label="Pronounce"
                                onClick={() => voiceEngine.speakTerm(item.term)}
                              >
                                <SpeakerIcon size={16} />
                              </button>
                              <button
                                className={`glass-btn ${st === 'mastered' ? 'btn-mastered' : 'btn-subtle'}`}
                                type="button"
                                onClick={() => {
                                  setProgress((prev) => {
                                    const next: ProgressMap = {
                                      ...prev,
                                      [key]: prev[key] === 'mastered' ? 'review' : 'mastered',
                                    };
                                    saveReadingProgress(next);
                                    return next;
                                  });
                                }}
                              >
                                {st === 'mastered' ? 'Mastered' : 'Mark Mastered'}
                              </button>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>

                  <Pagination
                    id="list-pagination"
                    currentPage={safeListPage}
                    totalPages={listTotalPages}
                    onPageChange={(page) => {
                      setListPage(page);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                </div>

                {/* CHẾ ĐỘ 3: LUYỆN NGỮ CẢNH READING */}
                <div id="mode-context" className={`study-mode${studyMode === 'context' ? ' active' : ' hidden'}`}>
                  <div className="quiz-container glass-panel">
                    <div className="quiz-top">
                      <span id="quiz-progress">
                        {quizQuestions.length === 0
                          ? '0 / 0'
                          : quizCompleted
                          ? 'Completed'
                          : `Question ${quizCurrent + 1} / ${quizQuestions.length}`}
                      </span>
                      <span id="quiz-score" className="score-pill">
                        {quizCompleted
                          ? `Correct: ${quizScore}/${quizQuestions.length}`
                          : `Correct: ${quizScore}`}
                      </span>
                    </div>

                    <p className="quiz-instruction">Choose the best phrase for this IELTS sentence:</p>

                    <blockquote className="quiz-sentence" id="quiz-sentence">
                      {quizQuestions.length === 0 ? (
                        'No example sentences in this box to generate a context drill.'
                      ) : quizCompleted ? (
                        <>
                          You completed the context drill with{' '}
                          <strong>
                            {quizScore}/{quizQuestions.length}
                          </strong>{' '}
                          correct answers.
                        </>
                      ) : currentQuizQ ? (
                        renderBlankedSentence(
                          currentQuizQ.item.example,
                          currentQuizQ.item.term,
                          quizSelected !== null ? currentQuizQ.item.term : null
                        )
                      ) : null}
                    </blockquote>

                    <p className="quiz-hint" id="quiz-hint">
                      {quizCompleted
                        ? 'Recognizing collocations in context boosts your IELTS Reading speed.'
                        : currentQuizQ
                        ? `Hint: ${currentQuizQ.item.meaning}${
                            currentQuizQ.item.synonyms.length
                              ? ` · Paraphrase: ${currentQuizQ.item.synonyms.join(', ')}`
                              : ''
                          }`
                        : ''}
                    </p>

                    <div className="quiz-options" id="quiz-options">
                      {!quizCompleted &&
                        currentQuizQ?.choices.map((choice) => {
                          const answered = quizSelected !== null;
                          const isCorrectChoice = choice === currentQuizQ.item.term;
                          const isWrongSelected = answered && choice === quizSelected && !isCorrectChoice;
                          return (
                            <button
                              key={choice}
                              type="button"
                              className={`quiz-option${
                                answered && isCorrectChoice ? ' correct' : ''
                              }${isWrongSelected ? ' wrong' : ''}`}
                              disabled={answered}
                              onClick={() => {
                                if (answered) return;
                                setQuizSelected(choice);
                                if (choice === currentQuizQ.item.term) {
                                  setQuizScore((s) => s + 1);
                                }
                              }}
                            >
                              {choice}
                            </button>
                          );
                        })}
                    </div>

                    <div className="quiz-footer">
                      <span id="quiz-feedback" className="quiz-feedback" />
                      {(quizCompleted || quizSelected !== null) && (
                        <button
                          id="quiz-next"
                          className="glass-btn btn-primary"
                          type="button"
                          onClick={() => {
                            if (quizCompleted) {
                              startQuizForBox(activeBox);
                            } else {
                              setQuizCurrent((c) => c + 1);
                              setQuizSelected(null);
                            }
                          }}
                        >
                          {quizCompleted
                            ? 'Start New Round'
                            : quizCurrent + 1 >= quizQuestions.length
                            ? 'View Results'
                            : 'Next'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* MÀN HÌNH 3: SETTINGS */}
          <SettingsView visible={settingsOpen} />
        </main>
      </div>

      <MobileDock
        currentPage="reading"
        inStudy={inStudy}
        settingsOpen={settingsOpen}
        studyMode={studyMode}
        onSelectLibrary={() => {
          if (settingsOpen) navigateToDashboard(false);
          else {
            closeSearch(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        onSelectStudyNow={() => {
          if (boxes.length > 0) openStudyBox(boxes[0].dateKey);
          else showToast('No vocabulary box available to study.');
        }}
        onSelectSettings={openSettings}
        onBack={() => navigateToDashboard(false)}
        onSelectStudyMode={switchStudyMode}
        onTriggerSearch={() => {
          if (searchOpen) closeSearch(true);
          else openSearch();
        }}
      />

      <CornerNav
        currentPage="reading"
        inStudy={inStudy}
        settingsOpen={settingsOpen}
        studyMode={studyMode}
        onSelectLibrary={() => {
          if (inStudy || settingsOpen) navigateToDashboard(false);
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectStudyNow={() => {
          if (boxes.length > 0) openStudyBox(boxes[0].dateKey);
          else showToast('No study items available yet.');
        }}
        onSelectSettings={openSettings}
        onBack={() => navigateToDashboard(false)}
        onSelectStudyMode={switchStudyMode}
        onOpenSearch={openSearch}
      />
    </>
  );
};
