import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext';
import type { StudyMode, WorkspacePageId } from '../../types';
import {
  BackIcon,
  BookDualIcon,
  CollocationDualIcon,
  HomeDualIcon,
  LibraryDualIcon,
  ListDualIcon,
  MicDualIcon,
  PenNibDualIcon,
  PracticeDualIcon,
  QuizzesDualIcon,
  SearchDualIcon,
  SettingsDualIcon,
} from '../icons/NavIcons';

interface CornerNavProps {
  currentPage: WorkspacePageId;
  inStudy: boolean;
  settingsOpen: boolean;
  studyMode: StudyMode;
  onSelectLibrary: () => void;
  onSelectStudyNow: () => void;
  onSelectSettings: () => void;
  onBack: () => void;
  onSelectStudyMode: (mode: StudyMode) => void;
  onOpenSearch: () => void;
}

const STUDY_MODES: StudyMode[] = ['flashcard', 'list', 'context'];
const BUBBLE_RADIUS = 96;

const MODULE_BUBBLES: { page: WorkspacePageId; to: string; label: string }[] = [
  { page: 'reading', to: '/reading', label: 'Reading' },
  { page: 'speaking', to: '/speaking', label: 'Speaking' },
  { page: 'writing', to: '/writing', label: 'Writing' },
  { page: 'collocation', to: '/collocation', label: 'Collocation' },
];

function isIpadViewport(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 721px) and (max-width: 1220px)').matches;
}

export const CornerNav: React.FC<CornerNavProps> = ({
  currentPage,
  inStudy,
  settingsOpen,
  studyMode,
  onSelectLibrary,
  onSelectStudyNow,
  onSelectSettings,
  onBack,
  onSelectStudyMode,
  onOpenSearch,
}) => {
  const { navSide } = useTheme();

  const wrapRef = useRef<HTMLElement | null>(null);
  const trayRef = useRef<HTMLDivElement | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const gooBridgeRef = useRef<HTMLSpanElement | null>(null);
  const homeWrapRef = useRef<HTMLDivElement | null>(null);

  const dashPillRef = useRef<HTMLDivElement | null>(null);
  const dashIndRef = useRef<HTMLDivElement | null>(null);
  const studyPillRef = useRef<HTMLDivElement | null>(null);
  const studyIndRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [homeMenuOpen, setHomeMenuOpen] = useState(false);
  const [isIpad, setIsIpad] = useState<boolean>(() => isIpadViewport());

  const isOpenRef = useRef(false);
  isOpenRef.current = isOpen;
  const homeMenuRef = useRef(false);
  homeMenuRef.current = homeMenuOpen;
  const dropletTimerRef = useRef<number>(0);
  const closingTimerRef = useRef<number>(0);
  const holdTimerRef = useRef<number>(0);
  const didHoldRef = useRef(false);

  const useLeft = navSide === 'left' && isIpad;

  const bubbleCoords = (useLeft ? [-52, -17, 17, 52] : [-128, -163, 163, 128]).map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: `${(Math.cos(rad) * BUBBLE_RADIUS).toFixed(1)}px`,
      y: `${(Math.sin(rad) * BUBBLE_RADIUS).toFixed(1)}px`,
    };
  });

  const moveVerticalIndicator = useCallback(
    (pillEl: HTMLDivElement | null, indEl: HTMLDivElement | null, activeIndex: number) => {
      if (!pillEl || !indEl) return;
      const tabs = Array.from(pillEl.querySelectorAll<HTMLButtonElement>('.mobile-dock-tab'));
      const tab = tabs[activeIndex];
      if (!tab) return;
      const y = tab.offsetTop;
      const h = tab.offsetHeight;
      if (h > 0) {
        indEl.style.setProperty('--ind-y', `${y}px`);
        indEl.style.setProperty('--ind-h', `${h}px`);
      }
    },
    []
  );

  const syncIndicators = useCallback(() => {
    if (!isOpenRef.current || !isIpadViewport()) return;
    requestAnimationFrame(() => {
      if (inStudy) {
        const idx = Math.max(0, STUDY_MODES.indexOf(studyMode));
        moveVerticalIndicator(studyPillRef.current, studyIndRef.current, idx);
      } else {
        const idx = settingsOpen ? 2 : 0;
        moveVerticalIndicator(dashPillRef.current, dashIndRef.current, idx);
      }
    });
  }, [inStudy, settingsOpen, studyMode, moveVerticalIndicator]);

  const getDropletElements = useCallback((): HTMLElement[] => {
    const tray = trayRef.current;
    if (!tray) return [];
    const group = tray.querySelector<HTMLElement>('.corner-stack-group:not(.hidden)');
    const els = group
      ? (Array.from(group.children) as HTMLElement[]).filter(
          (el) =>
            el.classList.contains('corner-dock-pill') ||
            el.classList.contains('corner-home-wrap') ||
            el.classList.contains('corner-back-orb')
        )
      : [];
    const searchOrb = tray.querySelector<HTMLElement>('#corner-search-orb');
    if (searchOrb) els.push(searchOrb);
    return els;
  }, []);

  const animateDropletTransition = useCallback(
    (opening: boolean) => {
      const toggleBtn = toggleBtnRef.current;
      const gooBridge = gooBridgeRef.current;
      const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const els = getDropletElements();
      window.clearTimeout(dropletTimerRef.current);

      if (!toggleBtn || rm || !toggleBtn.animate || els.length === 0) {
        els.forEach((el) => {
          el.style.transform = '';
          el.style.opacity = opening ? '1' : '0';
        });
        return;
      }

      const fabRect = toggleBtn.getBoundingClientRect();
      const fabCenterY = fabRect.top + fabRect.height / 2;

      toggleBtn.animate(
        [
          { transform: 'scale(1)' },
          { transform: opening ? 'scale(1.07, 0.93)' : 'scale(0.93, 1.07)', offset: 0.16 },
          { transform: opening ? 'scale(0.88, 1.13)' : 'scale(1.05, 0.95)', offset: 0.48 },
          { transform: 'scale(1)' },
        ],
        { duration: 660, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );

      if (gooBridge && opening) {
        gooBridge.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 0, 0) scale(0.9, 0.6)' },
            { opacity: 0.9, transform: 'translate3d(0, -34px, 0) scale(0.68, 2.1)', offset: 0.28 },
            { opacity: 0.45, transform: 'translate3d(0, -86px, 0) scale(0.35, 1.35)', offset: 0.6 },
            { opacity: 0, transform: 'translate3d(0, -118px, 0) scale(0.15, 0.4)' },
          ],
          { duration: 680, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
        );
      }

      els.forEach((el, idx) => {
        el.getAnimations().forEach((a) => a.cancel());
        const rect = el.getBoundingClientRect();
        const elCenterY = rect.top + rect.height / 2;
        const dy = fabCenterY - elCenterY;
        const delay = opening ? idx * 65 : (els.length - 1 - idx) * 42;
        const duration = opening ? 660 + idx * 65 : 390;

        if (opening) {
          const anim = el.animate(
            [
              { opacity: 0, transform: `translate3d(0, ${dy}px, 0) scale(0.48, 0.54)` },
              { opacity: 0.98, transform: `translate3d(0, ${dy * 0.66}px, 0) scale(0.75, 1.2)`, offset: 0.3 },
              { opacity: 1, transform: `translate3d(0, ${dy * 0.16}px, 0) scale(0.95, 1.05)`, offset: 0.66 },
              { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1, 1)' },
            ],
            {
              duration,
              delay,
              easing: 'cubic-bezier(0.22, 1.15, 0.34, 1)',
              fill: 'both',
            }
          );
          // Giải phóng animation fill sau khi kết thúc để tránh tạo stacking context làm mất backdrop-filter trên #corner-home-orb
          anim.onfinish = () => {
            try {
              anim.cancel();
            } catch {
              // ignore
            }
          };
        } else {
          el.animate(
            [
              { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1, 1)' },
              { opacity: 0.9, transform: `translate3d(0, ${dy * 0.38}px, 0) scale(0.8, 1.16)`, offset: 0.42 },
              { opacity: 0, transform: `translate3d(0, ${dy}px, 0) scale(0.45, 0.5)` },
            ],
            {
              duration,
              delay,
              easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
              fill: 'forwards',
            }
          );
        }
      });
    },
    [getDropletElements]
  );

  const openCornerNav = useCallback(
    (next: boolean) => {
      if (isOpenRef.current === next) return;
      isOpenRef.current = next;
      if (!next) setHomeMenuOpen(false);
      window.clearTimeout(dropletTimerRef.current);
      window.clearTimeout(closingTimerRef.current);

      if (next) {
        setIsClosing(false);
        setIsOpen(true);
        requestAnimationFrame(() => {
          syncIndicators();
          animateDropletTransition(true);
        });
      } else {
        setIsClosing(true);
        animateDropletTransition(false);
        dropletTimerRef.current = window.setTimeout(() => {
          if (!isOpenRef.current) setIsOpen(false);
        }, 450);
        closingTimerRef.current = window.setTimeout(() => {
          if (!isOpenRef.current) setIsClosing(false);
        }, 460);
      }
    },
    [animateDropletTransition, syncIndicators]
  );

  // Reveal on mount (iPad viewport) & when switching views/study modes
  useEffect(() => {
    if (!isIpadViewport()) return;
    if (inStudy) setHomeMenuOpen(false);
    if (!isOpenRef.current) {
      const raf = requestAnimationFrame(() => openCornerNav(true));
      return () => cancelAnimationFrame(raf);
    }
    syncIndicators();
  }, [inStudy, settingsOpen, studyMode, openCornerNav, syncIndicators]);

  // Resize & viewport change sync
  useEffect(() => {
    const onResize = () => {
      const nowIpad = isIpadViewport();
      setIsIpad(nowIpad);
      if (!nowIpad && isOpenRef.current) {
        openCornerNav(false);
      } else if (nowIpad && isOpenRef.current) {
        syncIndicators();
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [openCornerNav, syncIndicators]);

  // Outside tap auto-hide & Escape key
  useEffect(() => {
    const onDocPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (homeMenuRef.current && homeWrapRef.current && target && !homeWrapRef.current.contains(target)) {
        setHomeMenuOpen(false);
      }
      if (isOpenRef.current && wrapRef.current && target && !wrapRef.current.contains(target)) {
        openCornerNav(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (homeMenuRef.current) {
          setHomeMenuOpen(false);
        } else if (isOpenRef.current) {
          openCornerNav(false);
          toggleBtnRef.current?.focus({ preventScroll: true });
        }
      }
    };

    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(dropletTimerRef.current);
      window.clearTimeout(closingTimerRef.current);
      window.clearTimeout(holdTimerRef.current);
    };
  }, [openCornerNav]);

  // Vertical liquid glass scrub helper
  const bindVerticalScrub = useCallback(
    (
      pillEl: HTMLDivElement | null,
      indEl: HTMLDivElement | null,
      onPick: (index: number) => void
    ) => {
      if (!pillEl || !indEl) return () => {};
      const getTabs = () => Array.from(pillEl.querySelectorAll<HTMLButtonElement>('.mobile-dock-tab'));
      let magTimer = 0;
      let dragging = false;
      let pid: number | null = null;
      let startY = 0;
      let lastY = 0;
      let didScrub = false;
      let hovIdx = -1;

      const pulseMag = (ms = 420) => {
        window.clearTimeout(magTimer);
        pillEl.classList.add('is-magnifying');
        indEl.classList.add('is-magnifying');
        magTimer = window.setTimeout(() => {
          if (!dragging) {
            pillEl.classList.remove('is-magnifying');
            indEl.classList.remove('is-magnifying');
            getTabs().forEach((t) => t.classList.remove('is-lensed'));
          }
        }, ms);
      };

      const setLensed = (idx: number) => {
        getTabs().forEach((t, i) => t.classList.toggle('is-lensed', i === idx));
      };

      const onDown = (e: PointerEvent) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const target = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.mobile-dock-tab');
        if (!target) return;
        const tabs = getTabs();
        const idx = tabs.indexOf(target);
        if (idx < 0) return;

        dragging = true;
        didScrub = false;
        pid = e.pointerId;
        startY = e.clientY;
        lastY = e.clientY;
        hovIdx = idx;
        try {
          pillEl.setPointerCapture(pid);
        } catch {
          // ignore
        }
        pulseMag(500);
        setLensed(idx);
        indEl.style.setProperty('--ind-sx', '1.24');
        indEl.style.setProperty('--ind-sy', '1.16');
      };

      const onMove = (e: PointerEvent) => {
        if (!dragging || e.pointerId !== pid) return;
        if (!didScrub && Math.abs(e.clientY - startY) > 6) didScrub = true;
        if (!didScrub) return;

        const tabs = getTabs();
        const rect = pillEl.getBoundingClientRect();
        const tabH = tabs[0] ? tabs[0].offsetHeight : 64;
        const maxTop = Math.max(5, pillEl.clientHeight - tabH - 5);
        const targetY = Math.max(5, Math.min(maxTop, e.clientY - rect.top - tabH / 2));
        const vel = Math.abs(e.clientY - lastY);
        lastY = e.clientY;

        indEl.style.transition = 'none';
        indEl.style.setProperty('--ind-y', `${targetY}px`);
        indEl.style.setProperty('--ind-sx', String(Math.min(1.28, 1.22 + vel * 0.005)));
        indEl.style.setProperty('--ind-sy', String(Math.min(1.24, 1.14 + vel * 0.008)));

        let nearest = 0;
        let bestDist = Infinity;
        tabs.forEach((t, i) => {
          const center = t.offsetTop + t.offsetHeight / 2;
          const d = Math.abs(targetY + tabH / 2 - center);
          if (d < bestDist) {
            bestDist = d;
            nearest = i;
          }
        });
        hovIdx = nearest;
        setLensed(nearest);
      };

      const finish = (e: PointerEvent) => {
        if (!dragging || e.pointerId !== pid) return;
        dragging = false;
        indEl.style.transition = '';
        indEl.style.setProperty('--ind-sx', '1');
        indEl.style.setProperty('--ind-sy', '1');
        pillEl.classList.remove('is-magnifying');
        indEl.classList.remove('is-magnifying');
        getTabs().forEach((t) => t.classList.remove('is-lensed'));
        try {
          pillEl.releasePointerCapture(pid);
        } catch {
          // ignore
        }

        if (didScrub && hovIdx >= 0) {
          moveVerticalIndicator(pillEl, indEl, hovIdx);
          onPick(hovIdx);
        } else {
          const tabs = getTabs();
          const activeIdx = Math.max(0, tabs.findIndex((t) => t.classList.contains('active')));
          moveVerticalIndicator(pillEl, indEl, activeIdx);
        }
      };

      pillEl.addEventListener('pointerdown', onDown);
      pillEl.addEventListener('pointermove', onMove);
      pillEl.addEventListener('pointerup', finish);
      pillEl.addEventListener('pointercancel', finish);

      return () => {
        window.clearTimeout(magTimer);
        pillEl.removeEventListener('pointerdown', onDown);
        pillEl.removeEventListener('pointermove', onMove);
        pillEl.removeEventListener('pointerup', finish);
        pillEl.removeEventListener('pointercancel', finish);
      };
    },
    [moveVerticalIndicator]
  );

  useEffect(() => {
    const cleanDash = bindVerticalScrub(dashPillRef.current, dashIndRef.current, (idx) => {
      if (idx === 0) onSelectLibrary();
      else if (idx === 1) onSelectStudyNow();
      else if (idx === 2) onSelectSettings();
    });
    const cleanStudy = bindVerticalScrub(studyPillRef.current, studyIndRef.current, (idx) => {
      const m = STUDY_MODES[idx];
      if (m) onSelectStudyMode(m);
    });
    return () => {
      cleanDash();
      cleanStudy();
    };
  }, [bindVerticalScrub, onSelectLibrary, onSelectStudyNow, onSelectSettings, onSelectStudyMode]);

  const cancelHold = () => {
    window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = 0;
  };

  const studyNowIcon =
    currentPage === 'speaking' ? (
      <MicDualIcon size={24} />
    ) : currentPage === 'writing' ? (
      <PenNibDualIcon size={24} />
    ) : currentPage === 'collocation' ? (
      <CollocationDualIcon size={24} />
    ) : (
      <BookDualIcon size={24} />
    );

  const studyLabels: [string, string, string] =
    currentPage === 'writing'
      ? ['Write', 'Outline', 'Model']
      : currentPage === 'speaking'
      ? ['Practice', 'List', 'Quizzes']
      : ['Flashcards', 'List', 'Quizzes'];

  return (
    <aside
      ref={wrapRef}
      className={`corner-nav-wrap${isOpen ? ' is-open' : ''}${isClosing ? ' is-closing' : ''}${
        useLeft ? ' is-left' : ''
      }`}
      id="corner-nav"
      aria-label="Quick vertical navigation"
    >
      <div ref={trayRef} className="corner-nav-tray" id="corner-nav-tray" aria-hidden={!isOpen}>
        {/* Dashboard stack */}
        <div className={`corner-stack-group${inStudy ? ' hidden' : ''}`} id="corner-dock-dashboard">
          <div
            ref={homeWrapRef}
            className={`corner-home-wrap${homeMenuOpen ? ' is-hold-open' : ''}`}
            id="corner-home-wrap"
          >
            <Link
              to="/"
              className="corner-orb-btn corner-home-orb"
              id="corner-home-orb"
              aria-label="Home (Hold for modules)"
              aria-expanded={homeMenuOpen}
              aria-controls="corner-home-bubbles"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                didHoldRef.current = false;
                cancelHold();
                holdTimerRef.current = window.setTimeout(() => {
                  didHoldRef.current = true;
                  setHomeMenuOpen((prev) => !prev);
                  if (navigator.vibrate) {
                    try {
                      navigator.vibrate(14);
                    } catch {
                      // ignore
                    }
                  }
                }, 380);
              }}
              onPointerUp={cancelHold}
              onPointerLeave={cancelHold}
              onPointerCancel={cancelHold}
              onClick={(e) => {
                if (didHoldRef.current) {
                  e.preventDefault();
                  didHoldRef.current = false;
                  return;
                }
                if (homeMenuOpen) {
                  e.preventDefault();
                  setHomeMenuOpen(false);
                }
              }}
            >
              <HomeDualIcon size={24} />
            </Link>

            <div className="corner-home-bubbles" id="corner-home-bubbles" role="group" aria-label="IELTS Modules">
              {MODULE_BUBBLES.map((item, idx) => (
                <Link
                  key={item.page}
                  to={item.to}
                  className={`corner-bubble-a${currentPage === item.page ? ' is-current' : ''}`}
                  style={
                    {
                      '--ci': idx,
                      '--cbx': homeMenuOpen ? bubbleCoords[idx].x : '0px',
                      '--cby': homeMenuOpen ? bubbleCoords[idx].y : '0px',
                    } as React.CSSProperties
                  }
                  aria-label={item.label}
                  tabIndex={homeMenuOpen ? 0 : -1}
                  onClick={() => setHomeMenuOpen(false)}
                >
                  {item.page === 'reading' ? (
                    <BookDualIcon size={24} />
                  ) : item.page === 'speaking' ? (
                    <MicDualIcon size={24} />
                  ) : item.page === 'collocation' ? (
                    <CollocationDualIcon size={24} />
                  ) : (
                    <PenNibDualIcon size={24} />
                  )}
                </Link>
              ))}
            </div>
          </div>

          <div
            ref={dashPillRef}
            className="mobile-dock-pill has-indicator corner-dock-pill"
            id="corner-pill-dashboard"
          >
            <div ref={dashIndRef} className="mobile-dock-indicator" id="corner-ind-dashboard" aria-hidden="true" />
            <button
              className={`mobile-dock-tab${!settingsOpen ? ' active' : ''}`}
              data-corner-view="dashboard"
              type="button"
              aria-label="Library"
              onClick={() => {
                moveVerticalIndicator(dashPillRef.current, dashIndRef.current, 0);
                onSelectLibrary();
              }}
            >
              <LibraryDualIcon size={24} />
            </button>
            <button
              className="mobile-dock-tab"
              data-corner-view="study"
              type="button"
              aria-label="Study Now"
              onClick={() => {
                moveVerticalIndicator(dashPillRef.current, dashIndRef.current, 1);
                onSelectStudyNow();
              }}
            >
              {studyNowIcon}
            </button>
            <button
              className={`mobile-dock-tab${settingsOpen ? ' active' : ''}`}
              data-corner-view="settings"
              type="button"
              aria-label="Settings"
              onClick={() => {
                moveVerticalIndicator(dashPillRef.current, dashIndRef.current, 2);
                onSelectSettings();
              }}
            >
              <SettingsDualIcon size={24} />
            </button>
          </div>
        </div>

        {/* Study stack */}
        <div className={`corner-stack-group${inStudy ? '' : ' hidden'}`} id="corner-dock-study">
          <button
            className="corner-orb-btn corner-back-orb"
            id="corner-back-btn"
            type="button"
            aria-label="Back to Library"
            onClick={onBack}
          >
            <BackIcon size={24} />
          </button>
          <div
            ref={studyPillRef}
            className="mobile-dock-pill has-indicator corner-dock-pill"
            id="corner-pill-study"
          >
            <div ref={studyIndRef} className="mobile-dock-indicator" id="corner-ind-study" aria-hidden="true" />
            <button
              className={`mobile-dock-tab${studyMode === 'flashcard' ? ' active' : ''}`}
              data-corner-mode="flashcard"
              type="button"
              aria-label={studyLabels[0]}
              onClick={() => {
                moveVerticalIndicator(studyPillRef.current, studyIndRef.current, 0);
                onSelectStudyMode('flashcard');
              }}
            >
              <PracticeDualIcon size={24} />
            </button>
            <button
              className={`mobile-dock-tab${studyMode === 'list' ? ' active' : ''}`}
              data-corner-mode="list"
              type="button"
              aria-label={studyLabels[1]}
              onClick={() => {
                moveVerticalIndicator(studyPillRef.current, studyIndRef.current, 1);
                onSelectStudyMode('list');
              }}
            >
              <ListDualIcon size={24} />
            </button>
            <button
              className={`mobile-dock-tab${studyMode === 'context' ? ' active' : ''}`}
              data-corner-mode="context"
              type="button"
              aria-label={studyLabels[2]}
              onClick={() => {
                moveVerticalIndicator(studyPillRef.current, studyIndRef.current, 2);
                onSelectStudyMode('context');
              }}
            >
              <QuizzesDualIcon size={24} />
            </button>
          </div>
        </div>

        {/* Find orb (synchronous focus for iPadOS keyboard) */}
        <button
          type="button"
          className="corner-orb-btn corner-search-orb"
          id="corner-search-orb"
          aria-label="Search"
          onClick={(e) => {
            e.stopPropagation();
            openCornerNav(false);
            onOpenSearch();
          }}
        >
          <SearchDualIcon size={24} />
        </button>
      </div>

      <span ref={gooBridgeRef} className="corner-goo-bridge" id="corner-goo-bridge" aria-hidden="true" />
      <button
        ref={toggleBtnRef}
        type="button"
        className="corner-nav-fab"
        id="corner-nav-toggle"
        aria-expanded={isOpen}
        aria-controls="corner-nav-tray"
        aria-label={isOpen ? 'Hide quick navigation' : 'Open quick navigation'}
        onClick={(e) => {
          e.stopPropagation();
          openCornerNav(!isOpen);
        }}
      >
        <i className="fa-solid fa-chevron-up corner-fab-arrow" aria-hidden="true" />
      </button>
    </aside>
  );
};
