import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AmbientCanvas } from '../components/common/AmbientCanvas';
import { AppHeader } from '../components/common/AppHeader';
import { CornerNav } from '../components/common/CornerNav';
import { GlassSurface } from '../components/common/GlassSurface';
import { MobileDock } from '../components/common/MobileDock';
import { Pagination } from '../components/common/Pagination';
import { ReadAloudPlayer } from '../components/common/ReadAloudPlayer';
import { SettingsView } from '../components/common/SettingsView';
import { SpeakerIcon } from '../components/icons/NavIcons';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { voiceEngine } from '../services/voiceEngine';
import {
  fetchSpeakingDataset,
  getSpeakingItemKey,
  SPEAKING_TOPIC_IMAGE_MAP,
} from '../services/xlsParser';
import type {
  AutocompleteOption,
  PhraseMeaningPair,
  SpeakingBox,
  SpeakingItem,
  SpeakingLayoutMode,
  SpeakingQuizQuestion,
  StudyMode,
} from '../types';
import { buildTermRegex, renderHighlightedTerms, shuffleArray } from '../utils/text';

const PAGE_SIZE = {
  BOXES_DESKTOP: 12,
  BOXES_MOBILE: 8,
  QUESTIONS: 10,
  LIST: 8,
  SEARCH: 8,
} as const;

const STUDY_MODES: StudyMode[] = ['flashcard', 'list', 'context'];

function getBoxesPageSize(): number {
  return typeof window !== 'undefined' && window.innerWidth <= 760
    ? PAGE_SIZE.BOXES_MOBILE
    : PAGE_SIZE.BOXES_DESKTOP;
}

const PhrasePairsBlock: React.FC<{ pairs: PhraseMeaningPair[]; compact?: boolean }> = ({
  pairs,
  compact = false,
}) => {
  if (!pairs.length) return null;
  return (
    <div className={`phrase-meaning-list${compact ? ' is-compact' : ''}`}>
      {pairs.map((p, idx) => (
        <div key={`${p.phrase}-${idx}`} className="phrase-meaning-item">
          <span className="pm-phrase">{p.phrase}</span>
          {p.meaning ? (
            <>
              <span className="pm-sep" aria-hidden="true">
                →
              </span>
              <span className="pm-meaning">{p.meaning}</span>
            </>
          ) : null}
        </div>
      ))}
    </div>
  );
};

function renderSpeakingQuizSentence(
  question: string,
  sample: string,
  target: string,
  revealedAnswer: string | null
): React.ReactNode {
  const rx = buildTermRegex(target);
  const parts = sample.split(rx);
  return (
    <>
      <div className="quiz-q-prompt">{question}</div>
      {parts.length <= 1
        ? sample
        : parts.map((part, idx) => (
            <React.Fragment key={idx}>
              {part}
              {idx < parts.length - 1 ? (
                <span className="quiz-blank">{revealedAnswer ?? '________'}</span>
              ) : null}
            </React.Fragment>
          ))}
    </>
  );
}

export const SpeakingPage: React.FC = () => {
  const { bandLevel } = useTheme();
  const { showToast } = useToast();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  // FLIP snapshots for Grid-to-List morph
  const flipSnapshotRef = useRef<{
    cards: DOMRect[];
    media: (DOMRect | null)[];
  } | null>(null);

  // Dataset
  const [items, setItems] = useState<SpeakingItem[]>([]);
  const [boxes, setBoxes] = useState<SpeakingBox[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  // View state
  const [activeBoxKey, setActiveBoxKey] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [studyMode, setStudyMode] = useState<StudyMode>('flashcard');

  // Dashboard state
  const [boxesLayout, setBoxesLayout] = useState<SpeakingLayoutMode>('grid');
  const [boxesPerPage, setBoxesPerPage] = useState<number>(() => getBoxesPageSize());
  const [boxesPage, setBoxesPage] = useState(1);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchPage, setSearchPage] = useState(1);

  // Accordion state (10 questions/page, only 1 open at a time)
  const [questionsPage, setQuestionsPage] = useState(1);
  const [openQuestionIdx, setOpenQuestionIdx] = useState(-1);
  const [openKeysIdx, setOpenKeysIdx] = useState(-1);

  // List state
  const [blurSample, setBlurSample] = useState(false);
  const [revealedRows, setRevealedRows] = useState<Record<string, boolean>>({});
  const [listPage, setListPage] = useState(1);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<SpeakingQuizQuestion[]>([]);
  const [quizCurrent, setQuizCurrent] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizSelected, setQuizSelected] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Speaking — IELTS Snap';
    let cancelled = false;
    const datasetUrl = bandLevel === '5.5-6.0' ? '/speaking6.xls' : '/speaking.xls';
    const fileLabel = bandLevel === '5.5-6.0' ? 'speaking6.xls' : 'speaking.xls';

    setLoading(true);
    setActiveBoxKey(null);
    setBoxesPage(1);

    fetchSpeakingDataset(datasetUrl)
      .then(({ items: loadedItems, boxes: loadedBoxes }) => {
        if (cancelled) return;
        setItems(loadedItems);
        setBoxes(loadedBoxes);
        setLoadError('');
        setLoading(false);
      })
      .catch((err) => {
        console.error(`Failed to load ${fileLabel}:`, err);
        if (cancelled) return;
        setItems([]);
        setBoxes([]);
        setLoadError(`Unable to load data from ${fileLabel}. Please ensure ${fileLabel} is available in public/.`);
        setLoading(false);
      });

    const onResize = () => {
      setBoxesPerPage(getBoxesPageSize());
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      voiceEngine.stop();
    };
  }, [bandLevel]);

  // FLIP animation after boxesLayout changes
  useLayoutEffect(() => {
    const snap = flipSnapshotRef.current;
    if (!snap) return;
    flipSnapshotRef.current = null;

    const grid = gridRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!grid || reducedMotion) return;

    const cards = Array.from(grid.querySelectorAll<HTMLElement>('.date-box'));
    const timing: KeyframeAnimationOptions = {
      duration: 460,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'none',
    };

    cards.forEach((card, i) => {
      const f = snap.cards[i];
      const l = card.getBoundingClientRect();
      if (f && l.width > 0 && l.height > 0 && card.animate) {
        card.style.transformOrigin = '0 0';
        card.animate(
          [
            {
              transform: `translate(${f.left - l.left}px, ${f.top - l.top}px) scale(${f.width / l.width}, ${
                f.height / l.height
              })`,
            },
            { transform: 'translate(0, 0) scale(1, 1)' },
          ],
          timing
        );
      }

      const fm = snap.media[i];
      const mediaEl = card.querySelector<HTMLElement>('.topic-box-media');
      if (mediaEl && fm && mediaEl.animate) {
        const lm = mediaEl.getBoundingClientRect();
        if (lm.width > 0 && lm.height > 0) {
          mediaEl.style.transformOrigin = '0 0';
          mediaEl.animate(
            [
              {
                transform: `translate(${fm.left - lm.left}px, ${fm.top - lm.top}px) scale(${
                  fm.width / lm.width
                }, ${fm.height / lm.height})`,
              },
              { transform: 'translate(0, 0) scale(1, 1)' },
            ],
            timing
          );
        }
      }
    });
  }, [boxesLayout]);

  const handleSwitchLayout = (nextLayout: SpeakingLayoutMode) => {
    if (nextLayout === boxesLayout) return;
    const grid = gridRef.current;
    if (grid) {
      const cards = Array.from(grid.querySelectorAll<HTMLElement>('.date-box'));
      flipSnapshotRef.current = {
        cards: cards.map((el) => el.getBoundingClientRect()),
        media: cards.map((el) => el.querySelector('.topic-box-media')?.getBoundingClientRect() || null),
      };
    }
    setBoxesLayout(nextLayout);
  };

  const activeBox = useMemo(
    () => boxes.find((b) => b.dateKey === activeBoxKey) || null,
    [boxes, activeBoxKey]
  );

  const boxesTotalPages = Math.max(1, Math.ceil(boxes.length / boxesPerPage));
  const safeBoxesPage = Math.min(boxesPage, boxesTotalPages);
  const pageBoxes = useMemo(() => {
    const start = (safeBoxesPage - 1) * boxesPerPage;
    return boxes.slice(start, start + boxesPerPage);
  }, [boxes, safeBoxesPage, boxesPerPage]);

  // Global search
  const trimmedQuery = searchQuery.trim();
  const matchedSearchItems = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return [];
    return items.filter((it) => it.searchText.includes(q));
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
        const aTopic = a.topic.toLowerCase().includes(qLower) ? 0 : 1;
        const bTopic = b.topic.toLowerCase().includes(qLower) ? 0 : 1;
        return aTopic - bTopic;
      })
      .slice(0, 5)
      .map((it) => ({
        id: getSpeakingItemKey(it),
        primaryText: it.question,
        metaText: it.topic,
        value: it.question,
      }));
  }, [matchedSearchItems, trimmedQuery]);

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

  const startQuizForBox = useCallback(
    (box: SpeakingBox | null) => {
      if (!box) {
        setQuizQuestions([]);
        return;
      }
      const allPhrases = Array.from(new Set(items.flatMap((it) => it.notices).filter(Boolean)));

      const built: SpeakingQuizQuestion[] = [];
      for (const item of box.items) {
        const target = item.highlightTerms[0] || item.notices[0];
        if (!target || !item.sample) continue;
        const idx = item.notices.findIndex((n) => n.toLowerCase() === target.toLowerCase());
        const targetMeaning = idx >= 0 ? item.meanings[idx] || '' : item.meanings[0] || '';
        const distractors = shuffleArray(
          allPhrases.filter((p) => p.toLowerCase() !== target.toLowerCase())
        ).slice(0, 3);

        built.push({
          question: item.question,
          sample: item.sample,
          target,
          targetMeaning,
          choices: shuffleArray([target, ...distractors]),
        });
      }

      setQuizQuestions(shuffleArray(built));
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
    (topicKey: string) => {
      voiceEngine.stop();
      closeSearch(true);
      setActiveBoxKey(topicKey);
      setSettingsOpen(false);
      setStudyMode('flashcard');
      setQuestionsPage(1);
      setOpenQuestionIdx(-1);
      setOpenKeysIdx(-1);
      setListPage(1);
      setRevealedRows({});
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [closeSearch]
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
      if (mode === 'context') {
        startQuizForBox(activeBox);
      }
    },
    [activeBox, startQuizForBox]
  );

  const toggleQuestion = useCallback((idx: number) => {
    voiceEngine.stop();
    setOpenQuestionIdx((prev) => (prev === idx ? -1 : idx));
    setOpenKeysIdx(-1);
  }, []);

  // Keyboard shortcuts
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
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        e.preventDefault();
        const total = activeBox.items.length;
        if (!total) return;
        const delta = e.code === 'ArrowRight' ? 1 : -1;
        const base = openQuestionIdx >= 0 ? openQuestionIdx : 0;
        const nextIdx = (base + delta + total) % total;
        const nextPage = Math.floor(nextIdx / PAGE_SIZE.QUESTIONS) + 1;
        setQuestionsPage(nextPage);
        voiceEngine.stop();
        setOpenQuestionIdx(nextIdx);
        setOpenKeysIdx(-1);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [activeBox, studyMode, searchOpen, openQuestionIdx, openSearch, closeSearch]);

  // Pagination slices for active topic
  const questionsTotalPages = activeBox
    ? Math.max(1, Math.ceil(activeBox.items.length / PAGE_SIZE.QUESTIONS))
    : 1;
  const safeQuestionsPage = Math.min(questionsPage, questionsTotalPages);
  const questionsStartIdx = (safeQuestionsPage - 1) * PAGE_SIZE.QUESTIONS;
  const pageQuestions = useMemo(() => {
    if (!activeBox) return [];
    return activeBox.items.slice(questionsStartIdx, questionsStartIdx + PAGE_SIZE.QUESTIONS);
  }, [activeBox, questionsStartIdx]);

  const listTotalPages = activeBox
    ? Math.max(1, Math.ceil(activeBox.items.length / PAGE_SIZE.LIST))
    : 1;
  const safeListPage = Math.min(listPage, listTotalPages);
  const pageListItems = useMemo(() => {
    if (!activeBox) return [];
    const start = (safeListPage - 1) * PAGE_SIZE.LIST;
    return activeBox.items.slice(start, start + PAGE_SIZE.LIST);
  }, [activeBox, safeListPage]);

  const inStudy = Boolean(activeBox);
  const modeIndex = Math.max(0, STUDY_MODES.indexOf(studyMode));
  const currentQuizQ = quizQuestions[quizCurrent] || null;
  const quizCompleted = quizQuestions.length > 0 && quizCurrent >= quizQuestions.length;

  return (
    <>
      <AmbientCanvas />

      <div className="app-shell">
        <AppHeader
          sectionLabel="Speaking"
          sectionAriaLabel="Speaking Topics"
          backAriaLabel="Back to all topics"
          searchAriaLabel="Search speaking questions"
          searchPlaceholder="Search topics, questions, phrases..."
          emptyAcMessage="No matching questions"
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
          {/* MÀN HÌNH 1: TỔNG QUAN CÁC TOPIC SPEAKING */}
          <section id="view-dashboard" className={`view-section${!inStudy && !settingsOpen ? ' active' : ' hidden'}`}>
            <div className="hero-header reading-compact-header">
              <GlassSurface className="hero-metrics">
                <div className="metric-item">
                  <span className="metric-value" id="stat-total">
                    {items.length}
                  </span>
                  <span className="metric-label">Questions</span>
                </div>
                <div className="metric-sep" />
                <div className="metric-item">
                  <span className="metric-value" id="stat-boxes">
                    {boxes.length}
                  </span>
                  <span className="metric-label">Topics</span>
                </div>
              </GlassSurface>

              {/* Toolbar: Grid-to-List Morph */}
              {!trimmedQuery && (
                <div className="boxes-toolbar" id="boxes-toolbar">
                  <div
                    className={`view-morph-toggle${boxesLayout === 'list' ? ' is-list' : ''}`}
                    id="view-morph-toggle"
                    role="group"
                    aria-label="Layout view"
                  >
                    <span className="view-morph-pill" aria-hidden="true" />
                    <button
                      className={`view-morph-btn${boxesLayout === 'grid' ? ' active' : ''}`}
                      data-layout="grid"
                      type="button"
                      aria-pressed={boxesLayout === 'grid'}
                      title="Grid view"
                      aria-label="Grid view"
                      onClick={() => handleSwitchLayout('grid')}
                    >
                      <i className="fa-solid fa-table-cells-large" aria-hidden="true" />
                    </button>
                    <button
                      className={`view-morph-btn${boxesLayout === 'list' ? ' active' : ''}`}
                      data-layout="list"
                      type="button"
                      aria-pressed={boxesLayout === 'list'}
                      title="List view"
                      aria-label="List view"
                      onClick={() => handleSwitchLayout('list')}
                    >
                      <i className="fa-solid fa-list" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!trimmedQuery ? (
              <>
                <div
                  ref={gridRef}
                  id="boxes-grid"
                  className={`boxes-grid is-speaking-grid${boxesLayout === 'list' ? ' is-list-layout' : ''}`}
                >
                  {loading ? (
                    <div className="empty-state glass-panel" style={{ gridColumn: '1 / -1' }}>
                      Loading speaking topics…
                    </div>
                  ) : pageBoxes.length === 0 ? (
                    <div className="empty-state glass-panel" style={{ gridColumn: '1 / -1' }}>
                      {loadError || 'No speaking data found in speaking.xls.'}
                    </div>
                  ) : (
                    pageBoxes.map((box) => {
                      const topicImg = SPEAKING_TOPIC_IMAGE_MAP[box.shortLabel] || '/assets/images/speaking.jpg';
                      return (
                        <button
                          key={box.dateKey}
                          type="button"
                          className="date-box is-minimal-box is-topic-visual"
                          onClick={() => openStudyBox(box.dateKey)}
                        >
                          <div className="topic-box-media">
                            <img src={topicImg} alt={box.shortLabel} loading="lazy" />
                          </div>
                          <div className="topic-box-content">
                            <div className="box-date-short is-topic-title">{box.shortLabel}</div>
                            <div className="topic-list-meta">{box.items.length} questions · Parts 1–3</div>
                          </div>
                          <span className="topic-list-arrow" aria-hidden="true">
                            <i className="fa-solid fa-chevron-right" />
                          </span>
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
                      No questions or phrases matched &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    pageSearchItems.map((it) => (
                      <div key={getSpeakingItemKey(it)} className="vocab-row glass-panel">
                        <div>
                          <div className="vocab-row-head">
                            <span className="vocab-row-term">{it.question}</span>
                            <span
                              className="study-date-badge"
                              style={{ margin: 0, cursor: 'pointer' }}
                              onClick={() => openStudyBox(it.topic)}
                            >
                              {it.topic}
                            </span>
                          </div>
                          <div className="vocab-row-example">
                            {renderHighlightedTerms(it.sample, it.highlightTerms)}
                          </div>
                          <PhrasePairsBlock pairs={it.phrasePairs} compact />
                        </div>
                        <div className="vocab-row-actions">
                          <button
                            className="glass-icon-btn"
                            type="button"
                            aria-label="Listen"
                            onClick={() => voiceEngine.speakTerm(it.question)}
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

          {/* MÀN HÌNH 2: KHÔNG GIAN LUYỆN SPEAKING TRONG TỪNG TOPIC */}
          <section id="view-study" className={`view-section${inStudy ? ' active' : ' hidden'}`}>
            {activeBox && (
              <>
                <div className="study-header">
                  <div>
                    <div className="study-date-badge" id="study-date-label">
                      SPEAKING
                    </div>
                    <h2 id="study-box-title">{activeBox.fullLabel}</h2>
                    <p id="study-box-meta" className="muted-text">
                      {activeBox.items.length} questions
                    </p>
                  </div>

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
                      Practice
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
                      Quizzes
                    </button>
                  </div>
                </div>

                {/* CHẾ ĐỘ 1: ACCORDION CÂU HỎI (10 CÂU/PAGE) */}
                <div id="mode-flashcard" className={`study-mode${studyMode === 'flashcard' ? ' active' : ' hidden'}`}>
                  <div id="sp-question-accordion" className="sp-accordion-list">
                    {pageQuestions.length === 0 ? (
                      <div className="empty-state glass-panel">No questions found in this topic.</div>
                    ) : (
                      pageQuestions.map((item, localIdx) => {
                        const idx = questionsStartIdx + localIdx;
                        const isOpen = openQuestionIdx === idx;
                        const isKeysOpen = openKeysIdx === idx;

                        return (
                          <article
                            key={getSpeakingItemKey(item)}
                            className={`sp-q-item glass-panel${isOpen ? ' is-open' : ''}`}
                            data-q-idx={idx}
                          >
                            <button
                              type="button"
                              className="sp-q-head"
                              aria-expanded={isOpen}
                              onClick={() => toggleQuestion(idx)}
                            >
                              <span className="sp-q-badge">Q{idx + 1}</span>
                              <span className="sp-q-title">{item.question}</span>
                              <i className="sp-pm" aria-hidden="true" />
                            </button>

                            <div className={`sp-q-collapse${isOpen ? ' is-open' : ''}`}>
                              <div className="sp-q-body">
                                <div className="sp-q-body-inner">
                                  {isOpen && (
                                    <>
                                      <ReadAloudPlayer
                                        className="sp-sample-box"
                                        label="Sample Answer"
                                        text={item.sample}
                                        highlightTerms={item.highlightTerms}
                                        emptyText="No sample answer yet"
                                        playAriaLabel="Read sample aloud"
                                        active={isOpen}
                                      />

                                      {item.phrasePairs.length > 0 && (
                                        <div className={`sp-keys-section${isKeysOpen ? ' is-open' : ''}`}>
                                          <button
                                            type="button"
                                            className="sp-keys-toggle"
                                            aria-expanded={isKeysOpen}
                                            onClick={() => setOpenKeysIdx((prev) => (prev === idx ? -1 : idx))}
                                          >
                                            <span>Key Phrases &amp; Meanings ({item.phrasePairs.length})</span>
                                            <i className="fa-solid fa-chevron-down sp-keys-chevron" aria-hidden="true" />
                                          </button>
                                          <div className={`sp-keys-collapse${isKeysOpen ? ' is-open' : ''}`}>
                                            <div className="sp-keys-inner">
                                              <PhrasePairsBlock pairs={item.phrasePairs} />
                                            </div>
                                          </div>
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>

                  <Pagination
                    id="sp-questions-pagination"
                    currentPage={safeQuestionsPage}
                    totalPages={questionsTotalPages}
                    onPageChange={(page) => {
                      voiceEngine.stop();
                      setQuestionsPage(page);
                      setOpenQuestionIdx(-1);
                      setOpenKeysIdx(-1);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                </div>

                {/* CHẾ ĐỘ 2: DANH SÁCH CÂU HỎI & CỤM TỪ */}
                <div id="mode-list" className={`study-mode${studyMode === 'list' ? ' active' : ' hidden'}`}>
                  <div className="list-toolbar" style={{ justifyContent: 'flex-end' }}>
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        id="toggle-blur-meaning"
                        checked={blurSample}
                        onChange={(e) => setBlurSample(e.target.checked)}
                      />
                      <span className="toggle-track">
                        <span className="toggle-thumb" />
                      </span>
                      <span className="toggle-label">Blur samples to self-test</span>
                    </label>
                  </div>

                  <div id="vocab-list-container" className={`vocab-list${blurSample ? ' blur-mode' : ''}`}>
                    {pageListItems.length === 0 ? (
                      <div className="empty-state glass-panel">No questions match this filter.</div>
                    ) : (
                      pageListItems.map((item) => {
                        const key = getSpeakingItemKey(item);
                        const isRevealed = Boolean(revealedRows[key]);
                        return (
                          <article key={key} className="vocab-row glass-panel">
                            <div>
                              <div className="vocab-row-head">
                                <span className="vocab-row-term">{item.question}</span>
                              </div>
                              <div
                                className={`vocab-row-meaning${isRevealed ? ' revealed' : ''}`}
                                title="Click to show/hide sample answer"
                                onClick={() =>
                                  setRevealedRows((prev) => ({ ...prev, [key]: !prev[key] }))
                                }
                              >
                                {renderHighlightedTerms(item.sample, item.highlightTerms)}
                              </div>
                              <PhrasePairsBlock pairs={item.phrasePairs} compact />
                            </div>
                            <div className="vocab-row-actions">
                              <button
                                className="glass-icon-btn"
                                type="button"
                                aria-label="Listen sample"
                                onClick={() => voiceEngine.speakPassage(item.sample)}
                              >
                                <SpeakerIcon size={16} />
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

                {/* CHẾ ĐỘ 3: QUIZZES ĐIỀN CỤM TỪ SPEAKING */}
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

                    <p className="quiz-instruction">
                      Choose the best expression to complete this IELTS Speaking answer:
                    </p>

                    <blockquote className="quiz-sentence" id="quiz-sentence">
                      {quizQuestions.length === 0 ? (
                        'No highlighted expressions in this topic to generate a drill.'
                      ) : quizCompleted ? (
                        <>
                          You completed the speaking phrase drill with{' '}
                          <strong>
                            {quizScore}/{quizQuestions.length}
                          </strong>{' '}
                          correct answers.
                        </>
                      ) : currentQuizQ ? (
                        renderSpeakingQuizSentence(
                          currentQuizQ.question,
                          currentQuizQ.sample,
                          currentQuizQ.target,
                          quizSelected !== null ? currentQuizQ.target : null
                        )
                      ) : null}
                    </blockquote>

                    <p className="quiz-hint" id="quiz-hint">
                      {quizCompleted
                        ? 'Active recall of high-band collocations helps you speak naturally and fluently.'
                        : currentQuizQ?.targetMeaning
                        ? `Hint: ${currentQuizQ.targetMeaning}`
                        : ''}
                    </p>

                    <div className="quiz-options" id="quiz-options">
                      {!quizCompleted &&
                        currentQuizQ?.choices.map((choice) => {
                          const answered = quizSelected !== null;
                          const isCorrectChoice = choice === currentQuizQ.target;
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
                                if (choice === currentQuizQ.target) {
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
        currentPage="speaking"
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
          else showToast('No speaking topic available to study.');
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
        currentPage="speaking"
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
