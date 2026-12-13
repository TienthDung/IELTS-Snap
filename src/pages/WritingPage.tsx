import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AmbientCanvas } from '../components/common/AmbientCanvas';
import { AppHeader } from '../components/common/AppHeader';
import { CornerNav } from '../components/common/CornerNav';
import { MobileDock } from '../components/common/MobileDock';
import { SettingsView } from '../components/common/SettingsView';
import { useToast } from '../contexts/ToastContext';
import { WRITING_PROMPTS } from '../data/writingPrompts';
import { loadWritingDrafts, saveWritingDrafts } from '../services/storage';
import { voiceEngine } from '../services/voiceEngine';
import type { AutocompleteOption, StudyMode, WritingTaskFilter } from '../types';
import { countWords, renderBoldHighlights } from '../utils/text';

const STUDY_MODES: StudyMode[] = ['flashcard', 'list', 'context'];

export const WritingPage: React.FC = () => {
  const { showToast } = useToast();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  const [drafts, setDrafts] = useState<Record<string, string>>(() => loadWritingDrafts());
  const [taskFilter, setTaskFilter] = useState<WritingTaskFilter>('all');
  const [activePromptId, setActivePromptId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [studyMode, setStudyMode] = useState<StudyMode>('flashcard');

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [timerSeconds, setTimerSeconds] = useState(40 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [modelSpeaking, setModelSpeaking] = useState(false);

  useEffect(() => {
    document.title = 'Writing — IELTS Snap';
    return () => {
      voiceEngine.stop();
    };
  }, []);

  // Countdown timer effect
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          showToast('Time is up! Review your essay.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, showToast]);

  const activePrompt = useMemo(
    () => WRITING_PROMPTS.find((p) => p.id === activePromptId) || null,
    [activePromptId]
  );

  const savedDraftsCount = useMemo(
    () => WRITING_PROMPTS.filter((p) => countWords(drafts[p.id] || '') > 0).length,
    [drafts]
  );

  const visiblePrompts = useMemo(
    () => WRITING_PROMPTS.filter((p) => taskFilter === 'all' || p.task === taskFilter),
    [taskFilter]
  );

  const trimmedQuery = searchQuery.trim();

  const matchedPrompts = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return [];
    return WRITING_PROMPTS.filter((p) => p.searchText.includes(q));
  }, [trimmedQuery]);

  const autocompleteOptions: AutocompleteOption[] = useMemo(
    () =>
      matchedPrompts.slice(0, 5).map((p) => ({
        id: p.id,
        primaryText: p.title,
        metaText: p.task,
        value: p.title,
      })),
    [matchedPrompts]
  );

  const stopModelSpeech = useCallback(() => {
    voiceEngine.stop();
    setModelSpeaking(false);
  }, []);

  const closeSearch = useCallback((clearQuery = true) => {
    setSearchOpen(false);
    searchInputRef.current?.blur();
    if (clearQuery) setSearchQuery('');
  }, []);

  const openSearch = useCallback(() => {
    if (window.scrollY > 24) window.scrollTo(0, 0);
    setSearchOpen(true);
    // Focus đồng bộ để Safari iPadOS bật bàn phím ảo ngay trong user gesture
    searchInputRef.current?.focus({ preventScroll: true });
  }, []);

  const navigateToDashboard = useCallback(
    (keepSearch = false) => {
      setTimerRunning(false);
      stopModelSpeech();
      setActivePromptId(null);
      setSettingsOpen(false);
      if (!keepSearch) closeSearch(true);
    },
    [closeSearch, stopModelSpeech]
  );

  const openPrompt = useCallback(
    (promptId: string) => {
      const target = WRITING_PROMPTS.find((p) => p.id === promptId);
      if (!target) return;
      setTimerRunning(false);
      stopModelSpeech();
      closeSearch(true);
      setActivePromptId(promptId);
      setSettingsOpen(false);
      setStudyMode('flashcard');
      setTimerSeconds(target.defaultMinutes * 60);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [closeSearch, stopModelSpeech]
  );

  const openSettings = useCallback(() => {
    setTimerRunning(false);
    stopModelSpeech();
    closeSearch(true);
    setActivePromptId(null);
    setSettingsOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [closeSearch, stopModelSpeech]);

  const switchStudyMode = useCallback(
    (mode: StudyMode) => {
      if (studyMode !== mode) stopModelSpeech();
      setStudyMode(mode);
    },
    [studyMode, stopModelSpeech]
  );

  // Desktop keyboard shortcuts (Cmd/Ctrl+K, /, Esc)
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
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openSearch, closeSearch, searchOpen]);

  const updateDraft = useCallback((promptId: string, nextValue: string) => {
    setDrafts((prev) => {
      const next = { ...prev, [promptId]: nextValue };
      saveWritingDrafts(next);
      return next;
    });
  }, []);

  const insertTextAtCursor = useCallback(
    (phrase: string, switchToWrite = false) => {
      if (!activePrompt) return;
      const editor = editorRef.current;
      const currentVal = drafts[activePrompt.id] || '';
      const start = editor?.selectionStart ?? currentVal.length;
      const end = editor?.selectionEnd ?? currentVal.length;
      const before = currentVal.slice(0, start);
      const after = currentVal.slice(end);
      const needsSpace = before.length > 0 && !/\s$/.test(before);
      const insertVal = `${needsSpace ? ' ' : ''}${phrase} `;
      const nextVal = before + insertVal + after;

      updateDraft(activePrompt.id, nextVal);
      if (switchToWrite) switchStudyMode('flashcard');

      requestAnimationFrame(() => {
        const el = editorRef.current;
        if (!el) return;
        const pos = before.length + insertVal.length;
        el.focus();
        try {
          el.setSelectionRange(pos, pos);
        } catch {
          // ignore
        }
      });

      showToast(`Inserted "${phrase}"`);
    },
    [activePrompt, drafts, showToast, switchStudyMode, updateDraft]
  );

  const handleToggleModelSpeech = () => {
    if (!activePrompt || !voiceEngine.isSupported()) return;
    if (modelSpeaking) {
      stopModelSpeech();
      return;
    }
    const modelText = activePrompt.modelParagraphs.join(' ').replace(/\*\*/g, '');
    setModelSpeaking(true);
    voiceEngine.speakPassage(modelText, {
      onEnd: () => setModelSpeaking(false),
      onStop: () => setModelSpeaking(false),
      onError: () => setModelSpeaking(false),
    });
  };

  const activeDraftText = activePrompt ? drafts[activePrompt.id] || '' : '';
  const activeWordCount = countWords(activeDraftText);
  const activeWordPct = activePrompt
    ? Math.min(100, Math.round((activeWordCount / activePrompt.targetWords) * 100))
    : 0;

  const modelPlainText = activePrompt ? activePrompt.modelParagraphs.join(' ').replace(/\*\*/g, '') : '';
  const modelWordCount = countWords(modelPlainText);

  const timerDisplay = `${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(
    timerSeconds % 60
  ).padStart(2, '0')}`;

  const inStudy = Boolean(activePrompt);
  const modeIndex = Math.max(0, STUDY_MODES.indexOf(studyMode));

  return (
    <>
      <AmbientCanvas />

      <div className="app-shell">
        <AppHeader
          sectionLabel="Writing"
          sectionAriaLabel="Writing Library"
          backAriaLabel="Back to prompts"
          searchAriaLabel="Search prompts"
          emptyAcMessage="No matching prompts"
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
            if (val.trim() && (inStudy || settingsOpen)) {
              navigateToDashboard(true);
            }
          }}
          onSelectAutocomplete={(opt) => openPrompt(opt.id)}
          onToggleSettings={() => {
            if (settingsOpen) navigateToDashboard(false);
            else openSettings();
          }}
        />

        <main className="main-container">
          {/* MÀN HÌNH 1: THƯ VIỆN ĐỀ WRITING */}
          <section id="view-dashboard" className={`view-section${!inStudy && !settingsOpen ? ' active' : ' hidden'}`}>
            <div className="hero-header reading-compact-header">
              <div className="hero-metrics glass-panel">
                <div className="metric-item">
                  <span className="metric-value" id="stat-total">
                    {WRITING_PROMPTS.length}
                  </span>
                  <span className="metric-label">Prompts</span>
                </div>
                <div className="metric-sep" />
                <div className="metric-item">
                  <span className="metric-value" id="stat-tasks">
                    2
                  </span>
                  <span className="metric-label">Task Types</span>
                </div>
                <div className="metric-sep" />
                <div className="metric-item">
                  <span className="metric-value" id="stat-drafts">
                    {savedDraftsCount}
                  </span>
                  <span className="metric-label">Saved Drafts</span>
                </div>
              </div>

              {!trimmedQuery && (
                <div className="boxes-toolbar" id="boxes-toolbar">
                  <div className="wr-task-filter" id="wr-task-filter" role="group" aria-label="Filter by task">
                    {(['all', 'Task 1', 'Task 2'] as WritingTaskFilter[]).map((task) => (
                      <button
                        key={task}
                        className={`filter-pill${taskFilter === task ? ' active' : ''}`}
                        data-task={task}
                        type="button"
                        onClick={() => setTaskFilter(task)}
                      >
                        {task === 'all' ? 'All Tasks' : task}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Lưới các Prompt Box */}
            {!trimmedQuery ? (
              <div id="boxes-grid" className="boxes-grid wr-prompts-grid">
                {visiblePrompts.map((p) => {
                  const words = countWords(drafts[p.id] || '');
                  const pct = Math.min(100, Math.round((words / p.targetWords) * 100));
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="date-box wr-prompt-tile"
                      onClick={() => openPrompt(p.id)}
                    >
                      <div>
                        <div className="box-top">
                          <span className="pos-pill">{p.category}</span>
                          <span className="box-count-pill">{p.targetWords}+ words</span>
                        </div>
                        <div className="box-date-short is-topic-title" style={{ marginTop: 6 }}>
                          {p.title}
                        </div>
                        <p className="wr-tile-excerpt">{p.question}</p>
                      </div>
                      <div className="box-footer">
                        <div className="box-progress-row">
                          <span>{words > 0 ? `Draft: ${words}/${p.targetWords}w` : 'Not started'}</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div id="global-search-results" className="search-results">
                {matchedPrompts.length === 0 ? (
                  <div className="empty-state glass-panel">
                    No writing prompts matched &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  matchedPrompts.map((p) => (
                    <div
                      key={p.id}
                      className="vocab-row glass-panel"
                      style={{ cursor: 'pointer' }}
                      onClick={() => openPrompt(p.id)}
                    >
                      <div>
                        <div className="vocab-row-head">
                          <span className="vocab-row-term">{p.title}</span>
                          <span className="study-date-badge" style={{ margin: 0 }}>
                            {p.category}
                          </span>
                        </div>
                        <div className="vocab-row-example">{p.question}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>

          {/* MÀN HÌNH 2: KHÔNG GIAN LUYỆN VIẾT */}
          <section id="view-study" className={`view-section${inStudy ? ' active' : ' hidden'}`}>
            {activePrompt && (
              <>
                <div className="study-header">
                  <div>
                    <span className="study-date-badge" id="study-date-label">
                      {activePrompt.task.toUpperCase()}
                    </span>
                    <h2 id="study-box-title">{activePrompt.title}</h2>
                    <p id="study-box-meta" className="muted-text">
                      {activePrompt.category} · Target {activePrompt.targetWords}+ words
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
                      Write
                    </button>
                    <button
                      className={`segment-btn${studyMode === 'list' ? ' active' : ''}`}
                      data-mode="list"
                      role="tab"
                      type="button"
                      onClick={() => switchStudyMode('list')}
                    >
                      Outline
                    </button>
                    <button
                      className={`segment-btn${studyMode === 'context' ? ' active' : ''}`}
                      data-mode="context"
                      role="tab"
                      type="button"
                      onClick={() => switchStudyMode('context')}
                    >
                      Model
                    </button>
                  </div>
                </div>

                {/* CHẾ ĐỘ 1: STUDIO VIẾT BÀI */}
                <div id="mode-flashcard" className={`study-mode${studyMode === 'flashcard' ? ' active' : ' hidden'}`}>
                  <div className="wr-studio">
                    <div className="wr-prompt-card glass-panel">
                      <div className="wr-prompt-top">
                        <span className="pos-pill" id="wr-prompt-badge">
                          {activePrompt.category}
                        </span>
                        <div className="wr-timer-group" aria-label="Writing timer">
                          <span className="wr-timer-display" id="wr-timer-display">
                            {timerDisplay}
                          </span>
                          <button
                            type="button"
                            className="glass-btn btn-subtle wr-mini-btn"
                            id="wr-timer-toggle"
                            onClick={() => setTimerRunning((r) => !r)}
                          >
                            {timerRunning ? 'Pause' : 'Start'}
                          </button>
                          <button
                            type="button"
                            className="glass-btn btn-subtle wr-mini-btn"
                            id="wr-timer-reset"
                            aria-label="Reset timer"
                            onClick={() => {
                              setTimerRunning(false);
                              setTimerSeconds(activePrompt.defaultMinutes * 60);
                            }}
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                      <p className="wr-prompt-question" id="wr-prompt-question">
                        {activePrompt.question}
                      </p>
                    </div>

                    <div className="wr-editor-card glass-panel">
                      <div className="wr-editor-bar">
                        <div className="wr-word-stat">
                          <strong id="wr-word-count">{activeWordCount}</strong>
                          <span id="wr-word-target">/ {activePrompt.targetWords} words</span>
                        </div>
                        <div className="progress-track wr-word-track">
                          <div className="progress-fill" id="wr-word-fill" style={{ width: `${activeWordPct}%` }} />
                        </div>
                        <span className="wr-save-badge" id="wr-save-badge">
                          Auto-saved
                        </span>
                      </div>

                      <textarea
                        ref={editorRef}
                        id="wr-editor"
                        className="wr-textarea"
                        rows={11}
                        placeholder="Start drafting your IELTS response here... Your draft is automatically saved locally."
                        value={activeDraftText}
                        onChange={(e) => updateDraft(activePrompt.id, e.target.value)}
                      />

                      <div className="wr-quick-bar">
                        <span className="wr-quick-label">Quick insert:</span>
                        <div className="wr-quick-chips" id="wr-quick-chips">
                          {activePrompt.quickPhrases.map((phrase) => (
                            <button
                              key={phrase}
                              type="button"
                              className="preview-chip wr-insert-btn"
                              onClick={() => insertTextAtCursor(phrase, false)}
                            >
                              + {phrase}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="glass-btn btn-subtle wr-mini-btn"
                          id="wr-clear-btn"
                          onClick={() => {
                            if (!activeDraftText.trim()) return;
                            updateDraft(activePrompt.id, '');
                            showToast('Draft cleared.');
                          }}
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* CHẾ ĐỘ 2: DÀN Ý 4 ĐOẠN & TỪ VỰNG BAND 8+ */}
                <div id="mode-list" className={`study-mode${studyMode === 'list' ? ' active' : ' hidden'}`}>
                  <div className="wr-outline-grid">
                    <div className="wr-outline-col" id="wr-outline-list">
                      {activePrompt.outline.map((step) => (
                        <article key={step.stage} className="glass-panel wr-outline-step">
                          <span className="pos-pill">{step.stage}</span>
                          <p>{step.tip}</p>
                        </article>
                      ))}
                    </div>
                    <div className="wr-lexis-col glass-panel">
                      <div className="wr-lexis-head">
                        <h3>High-Scoring Vocabulary</h3>
                        <p className="muted-text">Tap any phrase to insert into your essay</p>
                      </div>
                      <div className="wr-lexis-list" id="wr-lexis-list">
                        {activePrompt.lexis.map((item) => (
                          <button
                            key={item.phrase}
                            type="button"
                            className="phrase-meaning-item wr-lexis-item"
                            onClick={() => insertTextAtCursor(item.phrase, true)}
                          >
                            <span className="pm-phrase">{item.phrase}</span>
                            <span className="pm-sep" aria-hidden="true">
                              →
                            </span>
                            <span className="pm-meaning">{item.meaning}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* CHẾ ĐỘ 3: BÀI MẪU BAND 8.0+ */}
                <div id="mode-context" className={`study-mode${studyMode === 'context' ? ' active' : ' hidden'}`}>
                  <div className="wr-model-card glass-panel">
                    <div className="wr-model-head">
                      <div>
                        <span className="detail-label">Band 8.0+ Model Response</span>
                        <h3 id="wr-model-title">{activePrompt.title}</h3>
                      </div>
                      <div className="wr-model-head-actions">
                        <button
                          type="button"
                          className={`glass-btn voice-preview-btn${modelSpeaking ? ' is-playing' : ''}`}
                          id="wr-model-speak-btn"
                          aria-label="Read model essay aloud"
                          onClick={handleToggleModelSpeech}
                        >
                          {modelSpeaking ? 'Stop' : 'Listen'}
                        </button>
                        <span className="score-pill" id="wr-model-words">
                          {modelWordCount} words
                        </span>
                      </div>
                    </div>
                    <div className="wr-model-body" id="wr-model-body">
                      {activePrompt.modelParagraphs.map((para, idx) => (
                        <p key={idx}>{renderBoldHighlights(para)}</p>
                      ))}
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
        currentPage="writing"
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
          if (WRITING_PROMPTS.length > 0) openPrompt(WRITING_PROMPTS[0].id);
          else showToast('No prompts available yet.');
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
        currentPage="writing"
        inStudy={inStudy}
        settingsOpen={settingsOpen}
        studyMode={studyMode}
        onSelectLibrary={() => {
          if (inStudy || settingsOpen) navigateToDashboard(false);
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectStudyNow={() => {
          if (WRITING_PROMPTS.length > 0) openPrompt(WRITING_PROMPTS[0].id);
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
