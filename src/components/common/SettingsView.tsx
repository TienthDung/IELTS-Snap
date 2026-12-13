import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { useVoice } from '../../contexts/VoiceContext';
import { VOICE_RATE_LIST } from '../../services/voiceEngine';
import type { AllowedVoiceRate } from '../../types';

interface SettingsViewProps {
  visible: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ visible }) => {
  const { isDark, toggleTheme, navSide, setNavSide } = useTheme();
  const {
    supported,
    voices,
    selected,
    rate,
    rateMeta,
    previewPlaying,
    setVoice,
    setRate,
    previewVoice,
    refreshVoices,
    stop,
  } = useVoice();

  const [openMenu, setOpenMenu] = useState<'voice' | 'rate' | null>(null);
  const voiceListRef = useRef<HTMLDivElement | null>(null);
  const voiceMenuRef = useRef<HTMLDivElement | null>(null);
  const voiceHlRef = useRef<HTMLSpanElement | null>(null);

  const rateListRef = useRef<HTMLDivElement | null>(null);
  const rateMenuRef = useRef<HTMLDivElement | null>(null);
  const rateHlRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (visible) {
      refreshVoices();
    } else {
      setOpenMenu(null);
      if (previewPlaying) stop();
    }
  }, [visible, refreshVoices, previewPlaying, stop]);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('.lg-dropdown')) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openMenu]);

  const moveHighlight = (
    menuEl: HTMLDivElement | null,
    listEl: HTMLDivElement | null,
    hlEl: HTMLSpanElement | null,
    optEl: HTMLElement | null
  ) => {
    if (!menuEl || !listEl || !hlEl) return;
    if (!optEl) {
      menuEl.classList.remove('is-hl');
      return;
    }
    menuEl.classList.add('is-hl');
    const y = optEl.offsetTop - listEl.scrollTop + 6;
    hlEl.style.setProperty('--lg-hy', `${y}px`);
    hlEl.style.setProperty('--lg-hh', `${optEl.offsetHeight}px`);
  };

  useEffect(() => {
    if (openMenu === 'voice') {
      requestAnimationFrame(() => {
        const activeOpt = voiceListRef.current?.querySelector<HTMLElement>('.lg-dd-option.active');
        moveHighlight(voiceMenuRef.current, voiceListRef.current, voiceHlRef.current, activeOpt || null);
      });
    } else if (openMenu === 'rate') {
      requestAnimationFrame(() => {
        const activeOpt = rateListRef.current?.querySelector<HTMLElement>('.lg-dd-option.active');
        moveHighlight(rateMenuRef.current, rateListRef.current, rateHlRef.current, activeOpt || null);
      });
    }
  }, [openMenu, voices, selected, rate]);

  const activeVoiceId = selected ? selected.id || selected.voiceURI : '';

  return (
    <section id="view-settings" className={`view-section${visible ? '' : ' hidden'}`}>
      <div className="settings-stage">
        <div className="settings-header">
          <h2>Settings</h2>
        </div>
        <div className="settings-card glass-panel">
          {/* Appearance */}
          <div className="settings-row">
            <div className="settings-info">
              <span className="settings-title">Appearance</span>
              <span className="settings-desc" id="theme-status-desc">
                {isDark ? 'Dark Mode' : 'Light Mode'}
              </span>
            </div>
            <button
              id="btn-theme-toggle"
              className="sky-toggle"
              type="button"
              role="switch"
              aria-checked={isDark}
              aria-label="Dark mode"
              onClick={toggleTheme}
            >
              <span className="sky-day" aria-hidden="true" />
              <span className="sky-night" aria-hidden="true" />
              <svg className="sky-stars" viewBox="0 0 90 58" aria-hidden="true">
                <path d="M14 9Q14 14 19 14Q14 14 14 19Q14 14 9 14Q14 14 14 9Z" />
                <path d="M42 6Q42 10 46 10Q42 10 42 14Q42 10 38 10Q42 10 42 6Z" />
                <path d="M28 31Q28 35 32 35Q28 35 28 39Q28 35 24 35Q28 35 28 31Z" />
                <path d="M60 23Q60 26 63 26Q60 26 60 29Q60 26 57 26Q60 26 60 23Z" />
                <circle cx="7" cy="31" r="1.3" />
                <circle cx="50" cy="42" r="1.1" />
                <circle cx="68" cy="10" r="1.3" />
                <circle cx="36" cy="51" r="1" />
                <circle cx="76" cy="38" r="1" />
              </svg>
              <span className="sky-halo" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <svg className="sky-clouds" viewBox="0 0 136 68" aria-hidden="true">
                <g fill="#CFE7FF">
                  <circle cx="34" cy="46" r="18" />
                  <circle cx="58" cy="36" r="20" />
                  <circle cx="86" cy="40" r="18" />
                  <circle cx="110" cy="28" r="21" />
                  <circle cx="132" cy="40" r="18" />
                </g>
                <g fill="#FFFFFF">
                  <circle cx="22" cy="60" r="16" />
                  <circle cx="46" cy="52" r="18" />
                  <circle cx="74" cy="56" r="18" />
                  <circle cx="98" cy="46" r="19" />
                  <circle cx="124" cy="54" r="19" />
                </g>
              </svg>
              <span className="sky-thumb" aria-hidden="true">
                <svg viewBox="0 0 62 62" aria-hidden="true">
                  <circle cx="22" cy="24" r="6.5" />
                  <circle cx="40" cy="38" r="8" />
                  <circle cx="39" cy="18" r="3.6" />
                </svg>
              </span>
            </button>
          </div>

          {/* iPad-only Navigation Position */}
          <div className="settings-row ipad-only-setting">
            <div className="settings-info">
              <span className="settings-title">Navigation Position</span>
              <span className="settings-desc" id="nav-side-desc">
                {navSide === 'left' ? 'Left Side' : 'Right Side'}
              </span>
            </div>
            <div
              className={`nav-side-switch${navSide === 'left' ? ' is-left' : ''}`}
              id="nav-side-switch"
              role="group"
              aria-label="Navigation position"
            >
              <span className="nav-side-pill" aria-hidden="true" />
              <button
                type="button"
                className={`nav-side-btn${navSide === 'left' ? ' active' : ''}`}
                aria-pressed={navSide === 'left'}
                onClick={() => setNavSide('left')}
              >
                Left
              </button>
              <button
                type="button"
                className={`nav-side-btn${navSide === 'right' ? ' active' : ''}`}
                aria-pressed={navSide === 'right'}
                onClick={() => setNavSide('right')}
              >
                Right
              </button>
            </div>
          </div>

          {/* Voice & Pronunciation Settings */}
          <div id="voice-settings-section" className="voice-settings-section">
            <div className="settings-row voice-setting-row">
              <div className="settings-info">
                <span className="settings-title">English Voice</span>
                <span className="settings-desc" id="voice-current-desc">
                  {!supported
                    ? 'Speech synthesis not supported'
                    : selected
                      ? `${selected.region} · ${selected.locale}`
                      : 'British English · en-GB'}
                </span>
              </div>
              <div
                className={`lg-dropdown${openMenu === 'voice' ? ' is-open' : ''}`}
                id="voice-select-dropdown"
              >
                <button
                  type="button"
                  className="lg-dd-trigger"
                  id="voice-select-trigger"
                  aria-haspopup="listbox"
                  aria-expanded={openMenu === 'voice'}
                  aria-controls="voice-select-menu"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (openMenu !== 'voice') {
                      refreshVoices();
                      setOpenMenu('voice');
                    } else {
                      setOpenMenu(null);
                    }
                  }}
                >
                  <span className="lg-voice-badge" id="voice-select-badge">
                    {!supported ? 'EN' : selected?.code || 'UK'}
                  </span>
                  <span className="lg-dd-label" id="voice-select-label">
                    {!supported ? 'Unavailable' : selected?.displayName || 'British Standard'}
                  </span>
                  <svg className="lg-dd-chevron" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M3 4.8 6 7.8l3-3" />
                  </svg>
                </button>
                <div
                  ref={voiceMenuRef}
                  className="lg-dd-menu"
                  id="voice-select-menu"
                  role="listbox"
                  aria-label="Select English voice"
                  onPointerLeave={() =>
                    moveHighlight(voiceMenuRef.current, voiceListRef.current, voiceHlRef.current, null)
                  }
                >
                  <span ref={voiceHlRef} className="lg-dd-hl" aria-hidden="true" />
                  <div ref={voiceListRef} className="lg-dd-list" id="voice-select-list">
                    {voices.map((v, idx) => {
                      const valId = v.id || v.voiceURI;
                      const isAct = valId === activeVoiceId;
                      return (
                        <button
                          key={valId}
                          type="button"
                          className={`lg-dd-option${isAct ? ' active' : ''}`}
                          role="option"
                          aria-selected={isAct}
                          style={{ '--i': Math.min(idx, 8) } as React.CSSProperties}
                          onPointerEnter={(e) =>
                            moveHighlight(
                              voiceMenuRef.current,
                              voiceListRef.current,
                              voiceHlRef.current,
                              e.currentTarget
                            )
                          }
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setVoice(valId);
                            setOpenMenu(null);
                          }}
                        >
                          <span className="lg-voice-badge">{v.code}</span>
                          <span className="lg-opt-main">
                            <span className="lg-opt-title">{v.displayName}</span>
                            <span className="lg-opt-sub">
                              {v.region} · {v.locale}
                            </span>
                          </span>
                          <svg className="lg-opt-check" viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M3.5 8.5 6.6 11.5 12.5 4.8" />
                          </svg>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-row voice-setting-row">
              <div className="settings-info">
                <span className="settings-title">Reading Speed</span>
                <span className="settings-desc" id="voice-rate-desc">
                  {rateMeta.sub}
                </span>
              </div>
              <div className="voice-controls-inline">
                <div
                  className={`lg-dropdown lg-dropdown-compact${openMenu === 'rate' ? ' is-open' : ''}`}
                  id="voice-rate-dropdown"
                >
                  <button
                    type="button"
                    className="lg-dd-trigger"
                    id="voice-rate-trigger"
                    aria-haspopup="listbox"
                    aria-expanded={openMenu === 'rate'}
                    aria-controls="voice-rate-menu"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenu((prev) => (prev === 'rate' ? null : 'rate'));
                    }}
                  >
                    <span className="lg-dd-label" id="voice-rate-label">
                      {rateMeta.label}
                    </span>
                    <svg className="lg-dd-chevron" viewBox="0 0 12 12" aria-hidden="true">
                      <path d="M3 4.8 6 7.8l3-3" />
                    </svg>
                  </button>
                  <div
                    ref={rateMenuRef}
                    className="lg-dd-menu"
                    id="voice-rate-menu"
                    role="listbox"
                    aria-label="Select reading speed"
                    onPointerLeave={() =>
                      moveHighlight(rateMenuRef.current, rateListRef.current, rateHlRef.current, null)
                    }
                  >
                    <span ref={rateHlRef} className="lg-dd-hl" aria-hidden="true" />
                    <div ref={rateListRef} className="lg-dd-list" id="voice-rate-list">
                      {VOICE_RATE_LIST.map((opt, idx) => {
                        const isAct = Math.abs(opt.value - rate) < 0.01;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`lg-dd-option${isAct ? ' active' : ''}`}
                            role="option"
                            aria-selected={isAct}
                            style={{ '--i': idx } as React.CSSProperties}
                            onPointerEnter={(e) =>
                              moveHighlight(
                                rateMenuRef.current,
                                rateListRef.current,
                                rateHlRef.current,
                                e.currentTarget
                              )
                            }
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setRate(opt.value as AllowedVoiceRate);
                              setOpenMenu(null);
                            }}
                          >
                            <span className="lg-opt-main">
                              <span className="lg-opt-title">{opt.label}</span>
                              <span className="lg-opt-sub">{opt.optionSub}</span>
                            </span>
                            <svg className="lg-opt-check" viewBox="0 0 16 16" aria-hidden="true">
                              <path d="M3.5 8.5 6.6 11.5 12.5 4.8" />
                            </svg>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className={`glass-btn voice-preview-btn${previewPlaying ? ' is-playing' : ''}`}
                  id="btn-voice-preview"
                  aria-label="Preview selected voice"
                  disabled={!supported}
                  onClick={() => previewVoice()}
                >
                  <span id="voice-preview-text">{previewPlaying ? 'Stop' : 'Preview'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
