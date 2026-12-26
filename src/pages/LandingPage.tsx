import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import type { BandLevel } from '../types';

const BAND_OPTIONS: {
  value: BandLevel;
  label: string;
  title: string;
  desc: string;
}[] = [
  {
    value: '7.0-7.5',
    label: 'Target Band: 7.0 – 7.5',
    title: 'Band 7.0 – 7.5',
    desc: 'Standard academic & fluency set',
  },
  {
    value: '5.5-6.0',
    label: 'Target Band: 5.5 – 6.0',
    title: 'Band 5.5 – 6.0',
    desc: 'Core Speaking expressions (6.0)',
  },
];

const TWINKLES = [
  { x: '8%', y: '12%', d: '0s' },
  { x: '19%', y: '26%', d: '-1.8s' },
  { x: '28%', y: '9%', d: '-1.4s' },
  { x: '39%', y: '34%', d: '-0.9s' },
  { x: '46%', y: '18%', d: '-0.7s' },
  { x: '58%', y: '8%', d: '-2.6s' },
  { x: '67%', y: '24%', d: '-2.1s' },
  { x: '76%', y: '38%', d: '-0.4s' },
  { x: '84%', y: '14%', d: '-1.1s' },
  { x: '91%', y: '48%', d: '-1.9s' },
  { x: '14%', y: '56%', d: '-2.3s' },
  { x: '62%', y: '62%', d: '-1.2s' },
] as const;

const METEORS = [
  { mx: '12%', my: '-6%', md: '0s', mt: '4.6s', ml: '115px' },
  { mx: '28%', my: '-10%', md: '1.1s', mt: '5.2s', ml: '135px' },
  { mx: '44%', my: '-5%', md: '2.3s', mt: '4.8s', ml: '105px' },
  { mx: '58%', my: '-12%', md: '0.6s', mt: '5.6s', ml: '145px' },
  { mx: '74%', my: '-8%', md: '1.8s', mt: '4.4s', ml: '120px' },
  { mx: '88%', my: '-4%', md: '3.1s', mt: '5.0s', ml: '130px' },
  { mx: '98%', my: '6%', md: '0.3s', mt: '5.4s', ml: '110px' },
  { mx: '22%', my: '12%', md: '2.9s', mt: '4.9s', ml: '95px' },
  { mx: '52%', my: '14%', md: '3.8s', mt: '5.5s', ml: '125px' },
  { mx: '68%', my: '18%', md: '1.5s', mt: '4.7s', ml: '140px' },
  { mx: '82%', my: '22%', md: '4.2s', mt: '5.1s', ml: '105px' },
  { mx: '94%', my: '28%', md: '2.1s', mt: '4.5s', ml: '115px' },
  { mx: '36%', my: '-2%', md: '4.7s', mt: '5.3s', ml: '130px' },
  { mx: '64%', my: '4%', md: '3.4s', mt: '4.6s', ml: '100px' },
] as const;

const QUOTES: readonly [string, string][] = [
  ['Small words', 'Big bands'],
  ['Tiny habits,', 'target bands.'],
  ['Smart prep,', 'peak score.'],
  ['Daily steps,', 'dream band.'],
  ['Steady progress,', 'solid bands.'],
  ['Simple tools,', 'serious results.'],
];

interface ModuleCardConfig {
  to: string;
  stagger: number;
  image: string;
  imageAlt: string;
  title: string;
  description: string;
  cta: string;
}

const MODULES: ModuleCardConfig[] = [
  {
    to: '/reading',
    stagger: 4,
    image: '/assets/images/reading.jpg',
    imageAlt: 'IELTS Reading illustration',
    title: 'Reading',
    description: 'Academic collocations with 3D flashcards, read-aloud context, and fill-in drills.',
    cta: 'Start Reading',
  },
  {
    to: '/speaking',
    stagger: 5,
    image: '/assets/images/speaking.jpg',
    imageAlt: 'IELTS Speaking illustration',
    title: 'Speaking',
    description: 'Natural fluency with high-scoring expressions, cue-card structures, and pronunciation.',
    cta: 'Start Speaking',
  },
  {
    to: '/writing',
    stagger: 6,
    image: '/assets/images/writing.jpg',
    imageAlt: 'IELTS Writing illustration',
    title: 'Writing',
    description: 'Structured Task 1 & Task 2 academic frameworks for lexical resource and cohesion.',
    cta: 'Start Writing',
  },
  {
    to: '/collocation',
    stagger: 7,
    image: '/assets/images/collocation.jpg',
    imageAlt: 'IELTS Collocation illustration',
    title: 'Collocation',
    description: 'Topic-based collocations with gerund forms, flashcards, audio examples, and drills.',
    cta: 'Start Collocation',
  },
];

const ModulePanel: React.FC<{ item: ModuleCardConfig }> = ({ item }) => {
  const navigate = useNavigate();
  const btnRef = useRef<HTMLSpanElement | null>(null);
  const magRef = useRef<HTMLDivElement | null>(null);
  const txtRef = useRef<HTMLSpanElement | null>(null);
  const orbRef = useRef<HTMLSpanElement | null>(null);
  const navTimerRef = useRef<number>(0);
  const [ctaState, setCtaState] = useState<'idle' | 'go'>('idle');

  useEffect(() => {
    return () => window.clearTimeout(navTimerRef.current);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const btn = btnRef.current;
    const mag = magRef.current;
    const txt = txtRef.current;
    const orb = orbRef.current;
    if (!btn || !mag || !txt || !orb) return;

    const r = btn.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const p = Math.max(0, 1 - Math.hypot(dx, dy) / 240);

    mag.style.translate = `${(dx * 0.12 * p).toFixed(1)}px ${(dy * 0.22 * p).toFixed(1)}px`;
    txt.style.translate = `${(dx * 0.05 * p).toFixed(1)}px ${(dy * 0.08 * p).toFixed(1)}px`;
    orb.style.translate = `${(dx * 0.1 * p).toFixed(1)}px ${(dy * 0.14 * p).toFixed(1)}px`;
  };

  const handlePointerLeave = () => {
    if (magRef.current) magRef.current.style.translate = '0px 0px';
    if (txtRef.current) txtRef.current.style.translate = '0px 0px';
    if (orbRef.current) orbRef.current.style.translate = '0px 0px';
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setCtaState('go');
    window.clearTimeout(navTimerRef.current);
    navTimerRef.current = window.setTimeout(() => {
      navigate(item.to);
    }, rm ? 40 : 420);
  };

  return (
    <Link
      to={item.to}
      className="module-panel stagger"
      style={{ '--s': item.stagger } as React.CSSProperties}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
    >
      <div className="panel-media">
        <img src={item.image} alt={item.imageAlt} loading="lazy" />
      </div>
      <div className="panel-head">
        <h2>{item.title}</h2>
        <p>{item.description}</p>
      </div>
      <div className="panel-footer">
        <div className="u002 lp-u002" data-state={ctaState}>
          <span className="u002-glow" aria-hidden="true" />
          <div ref={magRef} className="u002-mag">
            <span ref={btnRef} className="u002-btn">
              <span className="u002-fill" aria-hidden="true" />
              <span ref={txtRef} className="u002-txt">
                <span>{item.cta}</span>
                <span aria-hidden="true">Let’s go!</span>
              </span>
              <span ref={orbRef} className="u002-orb" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M5 12h13M13 6l6 6-6 6" />
                </svg>
                <svg viewBox="0 0 24 24">
                  <path d="M5 12h13M13 6l6 6-6 6" />
                </svg>
              </span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
};

export const LandingPage: React.FC = () => {
  const { isDark, toggleTheme, bandLevel, setBandLevel } = useTheme();
  const [curQuote, setCurQuote] = useState(0);
  const [prevQuote, setPrevQuote] = useState(-1);
  const [isDrawn, setIsDrawn] = useState(false);
  const [underlineWidth, setUnderlineWidth] = useState(210);
  const secondLineRefs = useRef<(HTMLSpanElement | null)[]>([]);

  // Band selector dropdown state
  const bandWrapRef = useRef<HTMLDivElement | null>(null);
  const bandOptRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const bandOpenTimerRef = useRef<number>(0);
  const bandCloseTimerRef = useRef<number>(0);
  const bandHoverAtRef = useRef<number>(0);
  const [bandOpen, setBandOpen] = useState(false);
  const [bandHoverIdx, setBandHoverIdx] = useState(-1);
  const [bandHlY, setBandHlY] = useState(6);

  useEffect(() => {
    document.title = 'IELTS Snap — Reading, Speaking & Writing';
    return () => {
      window.clearTimeout(bandOpenTimerRef.current);
      window.clearTimeout(bandCloseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!bandOpen) return;
    const onDown = (e: PointerEvent) => {
      if (bandWrapRef.current && !bandWrapRef.current.contains(e.target as Node)) {
        setBandOpen(false);
        setBandHoverIdx(-1);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [bandOpen]);

  const markBandIdx = (idx: number, focus = false) => {
    setBandHoverIdx(idx);
    if (idx >= 0 && bandOptRefs.current[idx]) {
      setBandHlY((bandOptRefs.current[idx]?.offsetTop || 0) + 6);
      if (focus) bandOptRefs.current[idx]?.focus({ preventScroll: true });
    }
  };

  const currentBandMeta = BAND_OPTIONS.find((o) => o.value === bandLevel) || BAND_OPTIONS[0];

  // Measure underline width & draw delay (Lucian UX/UI #237)
  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setIsDrawn(false);

    const updateUnderline = () => {
      const el = secondLineRefs.current[curQuote];
      if (el) {
        setUnderlineWidth(Math.max(96, el.offsetWidth + 14));
      }
    };

    const raf = requestAnimationFrame(updateUnderline);
    const drawTimer = window.setTimeout(() => setIsDrawn(true), rm ? 0 : 950);
    window.addEventListener('resize', updateUnderline);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(drawTimer);
      window.removeEventListener('resize', updateUnderline);
    };
  }, [curQuote]);

  // Auto-cycle kinetic quotes every 4.2s
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setCurQuote((prev) => {
        setPrevQuote(prev);
        return (prev + 1) % QUOTES.length;
      });
    }, 4200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="lp-page-root">
      {/* Nền khuếch tán tinh tế + sao băng rơi ở Dark Mode */}
      <div className="lp-ambient" aria-hidden="true">
        <div className="lp-orb lp-orb-1" />
        <div className="lp-orb lp-orb-2" />
        <div className="lp-orb lp-orb-3" />
        <div className="lp-night-sky">
          {TWINKLES.map((tw, idx) => (
            <span
              key={`tw-${idx}`}
              className="lp-twinkle"
              style={{ '--x': tw.x, '--y': tw.y, '--d': tw.d } as React.CSSProperties}
            />
          ))}
          {METEORS.map((m, idx) => (
            <span
              key={`mt-${idx}`}
              className="lp-meteor"
              style={
                {
                  '--mx': m.mx,
                  '--my': m.my,
                  '--md': m.md,
                  '--mt': m.mt,
                  '--ml': m.ml,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      </div>

      <div className="lp-shell">
        <header className="lp-nav">
          <Link to="/" className="lp-brand" aria-label="IELTS Snap Home">
            <img src="/IELTS Snap Icon.png" alt="IELTS Snap logo" className="lp-logo-img" />
            <span className="lp-wordmark">
              <strong>IELTS</strong>
              <span>SNAP</span>
            </span>
          </Link>

          <button
            id="lp-theme-toggle"
            className="lp-theme-btn"
            type="button"
            aria-label="Toggle dark mode"
            title="Switch theme"
            onClick={toggleTheme}
          >
            <i
              className={isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon'}
              id="lp-theme-icon"
              aria-hidden="true"
            />
          </button>
        </header>

        <main className="lp-main">
          {/* Stagger Hero Entrance + Kinetic Quotes (#237) */}
          <section className={`lp-hero${isDrawn ? ' is-drawn' : ''}`}>
            <h1
              className="lp-kinetic-h stagger"
              id="lp-hero-quotes"
              aria-label={QUOTES[curQuote].join(' ')}
              style={{ '--s': 1 } as React.CSSProperties}
            >
              {QUOTES.map((lines, idx) => {
                const isIn = idx === curQuote;
                const isOut = idx === prevQuote && idx !== curQuote;
                return (
                  <span
                    key={idx}
                    className={`lp-k-cp${isIn ? ' is-in' : ''}${isOut ? ' is-out' : ''}`}
                    aria-hidden="true"
                  >
                    <span className="lp-k-ln">
                      <span className="lp-k-in" style={{ '--i': 0 } as React.CSSProperties}>
                        {lines[0]}
                      </span>
                    </span>
                    <span className="lp-k-ln">
                      <span
                        ref={(el) => {
                          secondLineRefs.current[idx] = el;
                        }}
                        className="lp-k-in lp-hero-accent"
                        style={{ '--i': 1 } as React.CSSProperties}
                      >
                        {lines[1]}
                      </span>
                    </span>
                  </span>
                );
              })}

              <svg
                className="lp-kinetic-u"
                viewBox="0 0 210 22"
                aria-hidden="true"
                style={{ width: `${underlineWidth}px` }}
              >
                <path d="M3 14c30-8 62-9 96-5s70 6 108-4" />
              </svg>
            </h1>

            <p className="lp-hero-sub stagger" style={{ '--s': 2 } as React.CSSProperties}>
              A calm, distraction-free workspace designed for consistent daily IELTS practice across Reading,
              Speaking, and Writing — helping you sharpen your reflexes, retain vocabulary effortlessly, and build
              the precision needed to boost your band score.
            </p>
          </section>

          {/* Band Level Selector Dropdown (7.0-7.5 / 5.5-6.0) */}
          <div className="lp-band-bar stagger" style={{ '--s': 3 } as React.CSSProperties}>
            <div
              ref={bandWrapRef}
              className={`lp-band-dropdown${bandOpen ? ' is-open' : ''}`}
              id="lp-band-dropdown"
              onPointerEnter={(e) => {
                if (e.pointerType !== 'mouse') return;
                window.clearTimeout(bandCloseTimerRef.current);
                if (!bandOpen) {
                  window.clearTimeout(bandOpenTimerRef.current);
                  bandOpenTimerRef.current = window.setTimeout(() => {
                    bandHoverAtRef.current = Date.now();
                    setBandOpen(true);
                  }, 110);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== 'mouse') return;
                window.clearTimeout(bandOpenTimerRef.current);
                setBandHoverIdx(-1);
                if (bandOpen) {
                  window.clearTimeout(bandCloseTimerRef.current);
                  bandCloseTimerRef.current = window.setTimeout(() => setBandOpen(false), 220);
                }
              }}
            >
              <button
                type="button"
                className="lp-band-trigger"
                id="lp-band-trigger"
                aria-haspopup="listbox"
                aria-expanded={bandOpen}
                aria-controls="lp-band-menu"
                onClick={(e) => {
                  e.stopPropagation();
                  if (bandOpen && Date.now() - bandHoverAtRef.current < 450) return;
                  setBandOpen((prev) => !prev);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    setBandOpen(true);
                    markBandIdx(e.key === 'ArrowDown' ? 0 : BAND_OPTIONS.length - 1, true);
                  } else if (e.key === 'Escape' && bandOpen) {
                    e.preventDefault();
                    setBandOpen(false);
                  }
                }}
              >
                <span className="lp-band-dot" aria-hidden="true" />
                <span id="lp-band-label">{currentBandMeta.label}</span>
                <svg className="lp-band-chevron" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M3 4.8 6 7.8l3-3" />
                </svg>
              </button>

              <div
                className={`lp-band-menu${bandHoverIdx >= 0 ? ' is-hl' : ''}`}
                id="lp-band-menu"
                role="listbox"
                aria-label="Select IELTS target band"
                onPointerLeave={() => setBandHoverIdx(-1)}
                onKeyDown={(e) => {
                  const n = BAND_OPTIONS.length;
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setBandOpen(false);
                    return;
                  }
                  const base = bandHoverIdx < 0 ? 0 : bandHoverIdx;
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
                  markBandIdx((to + n) % n, true);
                }}
              >
                <span
                  className="lp-band-hl"
                  aria-hidden="true"
                  style={{ '--hy': `${bandHlY}px` } as React.CSSProperties}
                />
                <div className="lp-band-list">
                  {BAND_OPTIONS.map((opt, idx) => {
                    const isActive = opt.value === bandLevel;
                    return (
                      <button
                        key={opt.value}
                        ref={(el) => {
                          bandOptRefs.current[idx] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        className={`lp-band-option${isActive ? ' active' : ''}${
                          bandHoverIdx === idx ? ' is-on' : ''
                        }`}
                        style={{ '--i': idx } as React.CSSProperties}
                        onPointerEnter={() => markBandIdx(idx)}
                        onClick={() => {
                          setBandLevel(opt.value);
                          setBandOpen(false);
                          setBandHoverIdx(-1);
                        }}
                      >
                        <span className="lp-band-copy">
                          <b>{opt.title}</b>
                          <small>{opt.desc}</small>
                        </span>
                        <svg className="lp-band-check" viewBox="0 0 16 16" aria-hidden="true">
                          <path d="M3.5 8.5 6.6 11.5 12.5 4.8" />
                        </svg>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 3 Box Panels tinh gọn: Reading · Speaking · Writing */}
          <section className="lp-modules" id="modules" aria-label="IELTS Study Modules">
            {MODULES.map((mod) => (
              <ModulePanel key={mod.to} item={mod} />
            ))}
          </section>
        </main>
      </div>

      <footer className="lp-footer stagger" style={{ '--s': 7 } as React.CSSProperties}>
        <div className="lp-footer-container">
          <div className="lp-footer-inner">
            <div className="lp-footer-brand">
              <img src="/IELTS Snap Icon.png" alt="IELTS Snap" />
              <div>
                <strong>IELTS Snap</strong>
                <p>Quiet mind. Sharp words. Higher bands.</p>
              </div>
            </div>
          </div>
          <div className="lp-footer-bottom">
            <span>
              Designed &amp; Developed by <strong>Than Tien Dung</strong>
            </span>
            <span>&copy; 2026 IELTS Snap. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
