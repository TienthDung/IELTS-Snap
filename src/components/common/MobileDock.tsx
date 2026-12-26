import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

interface MobileDockProps {
  currentPage: WorkspacePageId;
  inStudy: boolean;
  settingsOpen: boolean;
  studyMode: StudyMode;
  onSelectLibrary: () => void;
  onSelectStudyNow: () => void;
  onSelectSettings: () => void;
  onBack: () => void;
  onSelectStudyMode: (mode: StudyMode) => void;
  onTriggerSearch: () => void;
}

const STUDY_MODES: StudyMode[] = ['flashcard', 'list', 'context'];

const HOME_ANGLES = [-108, -78, -48, -18] as const;
const HOME_RADIUS = 96;

const MODULE_BUBBLES: { page: WorkspacePageId; to: string; label: string }[] = [
  { page: 'reading', to: '/reading', label: 'Reading' },
  { page: 'speaking', to: '/speaking', label: 'Speaking' },
  { page: 'writing', to: '/writing', label: 'Writing' },
  { page: 'collocation', to: '/collocation', label: 'Collocation' },
];

function useHorizontalLiquidScrub(
  pillRef: React.RefObject<HTMLDivElement | null>,
  indicatorRef: React.RefObject<HTMLDivElement | null>,
  activeIndex: number,
  visible: boolean,
  onPickIndex: (index: number) => void
) {
  const activeRef = useRef(activeIndex);
  activeRef.current = activeIndex;
  const onPickRef = useRef(onPickIndex);
  onPickRef.current = onPickIndex;
  const magnifyTimerRef = useRef<number>(0);

  const isMobile = () => window.matchMedia('(max-width: 720px)').matches;

  const setIndicatorVars = useCallback((x: number, w: number, sx = 1, sy = 1) => {
    const ind = indicatorRef.current;
    if (!ind) return;
    ind.style.setProperty('--ind-x', `${x}px`);
    ind.style.setProperty('--ind-w', `${w}px`);
    ind.style.setProperty('--ind-sx', String(sx));
    ind.style.setProperty('--ind-sy', String(sy));
  }, [indicatorRef]);

  const syncLayout = useCallback(
    (instant = true, animateMagnify = false) => {
      const pill = pillRef.current;
      const ind = indicatorRef.current;
      if (!pill || !ind || !isMobile() || pill.offsetWidth === 0) return;

      const tabs = Array.from(pill.querySelectorAll<HTMLButtonElement>('.mobile-dock-tab'));
      const tab = tabs[activeRef.current];
      if (!tab) return;

      const x = tab.offsetLeft;
      const w = tab.offsetWidth;

      window.clearTimeout(magnifyTimerRef.current);

      if (animateMagnify) {
        ind.classList.remove('is-dragging');
        ind.classList.add('is-magnifying');
        tabs.forEach((t, i) => t.classList.toggle('is-lensed', i === activeRef.current));
        setIndicatorVars(x, w, 1.18, 1.28);

        magnifyTimerRef.current = window.setTimeout(() => {
          setIndicatorVars(x, w, 1, 1);
          ind.classList.remove('is-magnifying');
          tabs.forEach((t) => t.classList.remove('is-lensed'));
        }, 280);
      } else if (instant) {
        ind.classList.add('is-dragging');
        ind.classList.remove('is-magnifying');
        setIndicatorVars(x, w, 1, 1);
        void ind.offsetWidth;
        ind.classList.remove('is-dragging');
      } else {
        ind.classList.remove('is-magnifying', 'is-dragging');
        setIndicatorVars(x, w, 1, 1);
      }
    },
    [pillRef, indicatorRef, setIndicatorVars]
  );

  // Sync whenever activeIndex or visibility changes
  useEffect(() => {
    if (!visible) return;
    const raf = requestAnimationFrame(() => syncLayout(true, false));
    return () => cancelAnimationFrame(raf);
  }, [activeIndex, visible, syncLayout]);

  // Sync on viewport resize
  useEffect(() => {
    const onResize = () => {
      if (visible) requestAnimationFrame(() => syncLayout(true, false));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [visible, syncLayout]);

  // Pointer scrub physics
  useEffect(() => {
    const pill = pillRef.current;
    const ind = indicatorRef.current;
    if (!pill || !ind) return;

    let dragging = false;
    let pointerId: number | null = null;
    let startX = 0;
    let lastX = 0;
    let lastTime = 0;
    let hoveredIndex = activeRef.current;
    let didScrub = false;

    const getTabs = () => Array.from(pill.querySelectorAll<HTMLButtonElement>('.mobile-dock-tab'));

    const findNearest = (clientX: number) => {
      const tabs = getTabs();
      const rect = pill.getBoundingClientRect();
      const relX = clientX - rect.left;
      let bestIdx = 0;
      let bestDist = Infinity;
      tabs.forEach((tab, idx) => {
        const center = tab.offsetLeft + tab.offsetWidth / 2;
        const dist = Math.abs(relX - center);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });
      return bestIdx;
    };

    const setLensed = (idx: number) => {
      getTabs().forEach((t, i) => t.classList.toggle('is-lensed', i === idx));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!isMobile() || e.button > 0) return;
      const target = e.target as HTMLElement | null;
      const tab = target?.closest<HTMLButtonElement>('.mobile-dock-tab');
      if (!tab) return;

      window.clearTimeout(magnifyTimerRef.current);
      const tabs = getTabs();
      dragging = true;
      didScrub = false;
      pointerId = e.pointerId;
      startX = e.clientX;
      lastX = e.clientX;
      lastTime = performance.now();

      const touchedIndex = tabs.indexOf(tab);
      hoveredIndex = touchedIndex >= 0 ? touchedIndex : activeRef.current;

      try {
        pill.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      const targetTab = tabs[hoveredIndex];
      if (targetTab) {
        ind.classList.remove('is-dragging');
        ind.classList.add('is-magnifying');
        setLensed(hoveredIndex);
        setIndicatorVars(targetTab.offsetLeft, targetTab.offsetWidth, 1.15, 1.28);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pointerId) return;
      if (Math.abs(e.clientX - startX) > 6) didScrub = true;
      if (!didScrub) return;

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      const velocity = (e.clientX - lastX) / dt;
      lastX = e.clientX;
      lastTime = now;

      const tabs = getTabs();
      const rect = pill.getBoundingClientRect();
      const tabWidth = tabs[0] ? tabs[0].offsetWidth : rect.width / Math.max(1, tabs.length);
      const minX = 4;
      const maxX = Math.max(minX, rect.width - tabWidth - 4);
      const rawX = e.clientX - rect.left - tabWidth / 2;
      const clampedX = Math.max(minX, Math.min(maxX, rawX));

      const stretchX = Math.min(1.3, 1.15 + Math.abs(velocity) * 0.16);
      const stretchY = Math.max(1.2, 1.3 - Math.abs(velocity) * 0.06);

      ind.classList.add('is-dragging', 'is-magnifying');
      setIndicatorVars(clampedX, tabWidth, stretchX, stretchY);

      const nearest = findNearest(e.clientX);
      if (nearest !== hoveredIndex) {
        hoveredIndex = nearest;
        setLensed(nearest);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      try {
        pill.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      const targetIndex = didScrub ? findNearest(e.clientX) : hoveredIndex;
      const tabs = getTabs();
      const targetTab = tabs[targetIndex];

      ind.classList.remove('is-dragging');
      if (targetTab) {
        ind.classList.add('is-magnifying');
        setLensed(targetIndex);
        setIndicatorVars(
          targetTab.offsetLeft,
          targetTab.offsetWidth,
          targetIndex !== activeRef.current ? 1.18 : 1.12,
          1.28
        );
        window.clearTimeout(magnifyTimerRef.current);
        magnifyTimerRef.current = window.setTimeout(() => {
          setIndicatorVars(targetTab.offsetLeft, targetTab.offsetWidth, 1, 1);
          ind.classList.remove('is-magnifying');
          getTabs().forEach((t) => t.classList.remove('is-lensed'));
        }, 260);
      }

      onPickRef.current(targetIndex);
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      ind.classList.remove('is-dragging', 'is-magnifying');
      getTabs().forEach((t) => t.classList.remove('is-lensed'));
      syncLayout(false, false);
    };

    pill.addEventListener('pointerdown', onPointerDown);
    pill.addEventListener('pointermove', onPointerMove);
    pill.addEventListener('pointerup', onPointerUp);
    pill.addEventListener('pointercancel', onPointerCancel);

    return () => {
      window.clearTimeout(magnifyTimerRef.current);
      pill.removeEventListener('pointerdown', onPointerDown);
      pill.removeEventListener('pointermove', onPointerMove);
      pill.removeEventListener('pointerup', onPointerUp);
      pill.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [pillRef, indicatorRef, setIndicatorVars, syncLayout]);
}

export const MobileDock: React.FC<MobileDockProps> = ({
  currentPage,
  inStudy,
  settingsOpen,
  studyMode,
  onSelectLibrary,
  onSelectStudyNow,
  onSelectSettings,
  onBack,
  onSelectStudyMode,
  onTriggerSearch,
}) => {
  const navigate = useNavigate();

  const dashPillRef = useRef<HTMLDivElement | null>(null);
  const dashIndRef = useRef<HTMLDivElement | null>(null);
  const studyPillRef = useRef<HTMLDivElement | null>(null);
  const studyIndRef = useRef<HTMLDivElement | null>(null);

  const homeWrapRef = useRef<HTMLDivElement | null>(null);
  const homeFabBlobRef = useRef<HTMLElement | null>(null);
  const actRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  const [homeOpen, setHomeOpen] = useState(false);
  const [hoveredBubble, setHoveredBubble] = useState(-1);
  const homeOpenRef = useRef(false);
  homeOpenRef.current = homeOpen;

  const holdTimerRef = useRef<number>(0);
  const openedByHoldRef = useRef(false);
  const suppressClickRef = useRef(false);
  const studyDelayTimerRef = useRef<number>(0);

  const dashActiveIndex = settingsOpen ? 2 : 0;
  const studyActiveIndex = Math.max(0, STUDY_MODES.indexOf(studyMode));

  const bubbleCoords = HOME_ANGLES.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: `${(Math.cos(rad) * HOME_RADIUS).toFixed(1)}px`,
      y: `${(Math.sin(rad) * HOME_RADIUS).toFixed(1)}px`,
    };
  });

  const squishFab = useCallback((k: number) => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fabBlob = homeFabBlobRef.current;
    if (rm || !fabBlob || !fabBlob.animate) return;
    fabBlob.animate(
      [
        { transform: 'scale(1)' },
        { transform: `scale(${k})`, offset: 0.3 },
        { transform: 'scale(1.06)', offset: 0.65 },
        { transform: 'scale(1)' },
      ],
      { duration: 520, easing: 'ease-out' }
    );
  }, []);

  const setHomeGooOpen = useCallback(
    (next: boolean) => {
      if (homeOpenRef.current === next) return;
      homeOpenRef.current = next;
      setHomeOpen(next);
      setHoveredBubble(-1);
      squishFab(next ? 0.86 : 0.92);
    },
    [squishFab]
  );

  useHorizontalLiquidScrub(dashPillRef, dashIndRef, dashActiveIndex, !inStudy, (idx) => {
    window.clearTimeout(studyDelayTimerRef.current);
    if (idx === 0) {
      onSelectLibrary();
    } else if (idx === 1) {
      studyDelayTimerRef.current = window.setTimeout(() => {
        onSelectStudyNow();
      }, 220);
    } else if (idx === 2) {
      onSelectSettings();
    }
  });

  useHorizontalLiquidScrub(studyPillRef, studyIndRef, studyActiveIndex, inStudy, (idx) => {
    const mode = STUDY_MODES[idx];
    if (mode) onSelectStudyMode(mode);
  });

  // Global hold-release & outside click handlers for Home bubbles
  useEffect(() => {
    const findHovered = (clientX: number, clientY: number) => {
      for (let i = 0; i < actRefs.current.length; i++) {
        const el = actRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        if (Math.hypot(clientX - cx, clientY - cy) <= 32) return i;
      }
      return -1;
    };

    const onWindowMove = (e: PointerEvent) => {
      if (!openedByHoldRef.current || !homeOpenRef.current) return;
      setHoveredBubble(findHovered(e.clientX, e.clientY));
    };

    const onWindowUp = (e: PointerEvent) => {
      window.clearTimeout(holdTimerRef.current);
      if (!openedByHoldRef.current) return;
      openedByHoldRef.current = false;
      const idx = findHovered(e.clientX, e.clientY);
      if (idx >= 0 && MODULE_BUBBLES[idx]) {
        setHomeGooOpen(false);
        navigate(MODULE_BUBBLES[idx].to);
      }
    };

    const onWindowCancel = () => {
      window.clearTimeout(holdTimerRef.current);
      openedByHoldRef.current = false;
    };

    const onDocDown = (e: PointerEvent) => {
      if (homeOpenRef.current && homeWrapRef.current && !homeWrapRef.current.contains(e.target as Node)) {
        setHomeGooOpen(false);
      }
    };

    const onDocKey = (e: KeyboardEvent) => {
      if (homeOpenRef.current && e.key === 'Escape') {
        e.preventDefault();
        setHomeGooOpen(false);
      }
    };

    window.addEventListener('pointermove', onWindowMove, { passive: true });
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowCancel);
    document.addEventListener('pointerdown', onDocDown);
    document.addEventListener('keydown', onDocKey);

    return () => {
      window.clearTimeout(holdTimerRef.current);
      window.clearTimeout(studyDelayTimerRef.current);
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowCancel);
      document.removeEventListener('pointerdown', onDocDown);
      document.removeEventListener('keydown', onDocKey);
    };
  }, [navigate, setHomeGooOpen]);

  const studyNowIcon =
    currentPage === 'speaking' ? (
      <MicDualIcon size={22} />
    ) : currentPage === 'writing' ? (
      <PenNibDualIcon size={22} />
    ) : currentPage === 'collocation' ? (
      <CollocationDualIcon size={22} />
    ) : (
      <BookDualIcon size={22} />
    );

  const studyTabLabels: [string, string, string] =
    currentPage === 'writing'
      ? ['Write', 'Outline', 'Model']
      : currentPage === 'speaking'
      ? ['Practice', 'List', 'Quizzes']
      : ['Practice', 'List', 'Quizzes'];

  return (
    <nav className="apple-mobile-nav" aria-label="Mobile navigation">
      {/* Trạng thái 1: Dashboard Dock */}
      <div className={`mobile-dock-group${inStudy ? ' hidden' : ''}`} id="mobile-dock-dashboard">
        <div
          ref={homeWrapRef}
          className={`home-orb-wrap${homeOpen ? ' is-open' : ''}`}
          id="home-orb-wrap"
        >
          <div className="home-goo-stage" aria-hidden="true">
            <div className="home-goo-layer" id="home-goo-layer">
              {bubbleCoords.map((coord, idx) => (
                <i
                  key={idx}
                  className={`home-goo-bb${hoveredBubble === idx ? ' is-hov' : ''}`}
                  style={
                    {
                      '--hi': idx,
                      '--htx': homeOpen ? coord.x : '0px',
                      '--hty': homeOpen ? coord.y : '0px',
                    } as React.CSSProperties
                  }
                />
              ))}
              <i ref={homeFabBlobRef} className="home-goo-bb is-fab" />
            </div>
          </div>

          <Link
            to="/"
            className="mobile-dock-orb"
            id="mobile-dock-home"
            aria-label="Home (Hold for modules)"
            aria-expanded={homeOpen}
            aria-controls="home-goo-actions"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (!window.matchMedia('(max-width: 720px)').matches || e.button > 0) return;
              window.clearTimeout(holdTimerRef.current);
              openedByHoldRef.current = false;
              suppressClickRef.current = false;
              holdTimerRef.current = window.setTimeout(() => {
                openedByHoldRef.current = true;
                suppressClickRef.current = true;
                setHomeGooOpen(true);
              }, 340);
            }}
            onClick={(e) => {
              if (suppressClickRef.current) {
                e.preventDefault();
                suppressClickRef.current = false;
                return;
              }
              if (homeOpen) {
                e.preventDefault();
                setHomeGooOpen(false);
              }
            }}
          >
            <HomeDualIcon size={22} />
          </Link>

          <div className="home-goo-actions" id="home-goo-actions" role="group" aria-label="IELTS Modules">
            {MODULE_BUBBLES.map((item, idx) => (
              <Link
                key={item.page}
                ref={(el) => {
                  actRefs.current[idx] = el;
                }}
                to={item.to}
                className={`home-goo-a${currentPage === item.page ? ' is-current' : ''}`}
                style={
                  {
                    '--hi': idx,
                    '--htx': homeOpen ? bubbleCoords[idx].x : '0px',
                    '--hty': homeOpen ? bubbleCoords[idx].y : '0px',
                  } as React.CSSProperties
                }
                aria-label={item.label}
                tabIndex={homeOpen ? 0 : -1}
                onPointerEnter={() => {
                  if (homeOpen) setHoveredBubble(idx);
                }}
                onPointerLeave={() => setHoveredBubble(-1)}
                onClick={() => setHomeGooOpen(false)}
              >
                {item.page === 'reading' ? (
                  <BookDualIcon size={18} />
                ) : item.page === 'speaking' ? (
                  <MicDualIcon size={18} />
                ) : item.page === 'collocation' ? (
                  <CollocationDualIcon size={18} />
                ) : (
                  <PenNibDualIcon size={18} />
                )}
              </Link>
            ))}
          </div>
        </div>

        <div
          ref={dashPillRef}
          className="mobile-dock-pill has-indicator"
          id="mobile-pill-dashboard"
          role="tablist"
        >
          <div ref={dashIndRef} className="mobile-dock-indicator" id="mobile-dashboard-indicator" aria-hidden="true" />
          <button
            className={`mobile-dock-tab${dashActiveIndex === 0 ? ' active' : ''}`}
            data-mobile-nav="home"
            role="tab"
            type="button"
            aria-label="Library"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectLibrary();
              }
            }}
          >
            <LibraryDualIcon size={22} />
          </button>
          <button
            className="mobile-dock-tab"
            data-mobile-nav="latest"
            role="tab"
            type="button"
            aria-label={currentPage === 'writing' ? 'Write Now' : 'Study Now'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectStudyNow();
              }
            }}
          >
            {studyNowIcon}
          </button>
          <button
            className={`mobile-dock-tab${dashActiveIndex === 2 ? ' active' : ''}`}
            data-mobile-nav="settings"
            role="tab"
            type="button"
            aria-label="Settings"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectSettings();
              }
            }}
          >
            <SettingsDualIcon size={22} />
          </button>
        </div>

        <button
          className="mobile-dock-orb"
          id="mobile-dock-search"
          type="button"
          aria-label="Search"
          onClick={onTriggerSearch}
        >
          <SearchDualIcon size={22} />
        </button>
      </div>

      {/* Trạng thái 2: Study Dock */}
      <div className={`mobile-dock-group${inStudy ? '' : ' hidden'}`} id="mobile-dock-study">
        <button
          className="mobile-dock-orb"
          id="mobile-dock-back"
          type="button"
          aria-label="Back to library"
          onClick={onBack}
        >
          <BackIcon size={22} />
        </button>

        <div
          ref={studyPillRef}
          className="mobile-dock-pill has-indicator"
          id="mobile-pill-study"
          role="tablist"
        >
          <div ref={studyIndRef} className="mobile-dock-indicator" id="mobile-segment-indicator" aria-hidden="true" />
          <button
            className={`mobile-dock-tab${studyMode === 'flashcard' ? ' active' : ''}`}
            data-mode="flashcard"
            role="tab"
            type="button"
            aria-label={studyTabLabels[0]}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectStudyMode('flashcard');
              }
            }}
          >
            <PracticeDualIcon size={22} />
          </button>
          <button
            className={`mobile-dock-tab${studyMode === 'list' ? ' active' : ''}`}
            data-mode="list"
            role="tab"
            type="button"
            aria-label={studyTabLabels[1]}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectStudyMode('list');
              }
            }}
          >
            <ListDualIcon size={22} />
          </button>
          <button
            className={`mobile-dock-tab${studyMode === 'context' ? ' active' : ''}`}
            data-mode="context"
            role="tab"
            type="button"
            aria-label={studyTabLabels[2]}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectStudyMode('context');
              }
            }}
          >
            <QuizzesDualIcon size={22} />
          </button>
        </div>

        <button
          className="mobile-dock-orb"
          id="mobile-dock-search-study"
          type="button"
          aria-label="Search"
          onClick={onTriggerSearch}
        >
          <SearchDualIcon size={22} />
        </button>
      </div>
    </nav>
  );
};
