import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { voiceEngine } from '../../services/voiceEngine';
import { buildTermRegex } from '../../utils/text';

interface ReadAloudPlayerProps {
  text: string;
  highlightTerms?: readonly string[];
  label?: string;
  emptyText?: string;
  playAriaLabel?: string;
  className?: string;
  active?: boolean;
}

interface WordToken {
  raw: string;
  start: number;
  dur: number;
  inTarget: boolean;
}

function formatMs(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const ReadAloudPlayer: React.FC<ReadAloudPlayerProps> = ({
  text,
  highlightTerms = [],
  label,
  emptyText = 'No example sentence yet',
  playAriaLabel = 'Read aloud',
  className = '',
  active = true,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const playBtnRef = useRef<HTMLButtonElement | null>(null);
  const timeRef = useRef<HTMLSpanElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const playingRef = useRef(false);
  const tRef = useRef(0);
  const lastTsRef = useRef(0);
  const rafRef = useRef(0);
  const curWordRef = useRef(-2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasActivated, setHasActivated] = useState(false);

  const highlightKey = highlightTerms.join('||');

  const { tokens, totalMs } = useMemo(() => {
    const full = String(text || '').trim();
    if (!full) return { tokens: [] as WordToken[], totalMs: 0 };

    const targetRanges: [number, number][] = [];
    highlightTerms
      .filter((term) => term && term.trim())
      .forEach((term) => {
        const rx = buildTermRegex(term);
        let m: RegExpExecArray | null;
        while ((m = rx.exec(full)) !== null) {
          targetRanges.push([m.index, m.index + m[0].length]);
        }
      });

    const parts = full.split(/(\s+)/);
    const list: WordToken[] = [];
    let cursor = 0;
    let at = 0;

    for (let i = 0; i < parts.length; i += 2) {
      const w = parts[i];
      const sp = parts[i + 1] || '';
      const raw = w + sp;

      const wStart = full.indexOf(w, cursor);
      const wEnd = wStart >= 0 ? wStart + w.length : cursor + w.length;
      cursor = wEnd;

      const inTarget = targetRanges.some(([rs, re]) => wStart < re && wEnd > rs);
      const letters = (w.match(/[A-Za-z0-9]/g) || []).length;
      const dur = 165 + 42 * letters;
      const gap = /[.!?]$/.test(w) ? 340 : /[,;:]$/.test(w) ? 160 : 0;

      list.push({ raw, start: at, dur, inTarget });
      at += dur + gap;
    }

    return { tokens: list, totalMs: Math.max(400, at) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, highlightKey]);

  const paint = useCallback(() => {
    const playBtn = playBtnRef.current;
    const timeEl = timeRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = tRef.current;
    let nowIdx = -1;

    tokens.forEach((w, k) => {
      const el = wordRefs.current[k];
      if (!el) return;
      let p = totalMs > 0 ? Math.max(0, Math.min(1, (t - w.start) / w.dur)) : 0;
      if (reducedMotion && p > 0) p = 1;
      if (t >= w.start && t < w.start + w.dur) nowIdx = k;
      el.classList.toggle('is-done', p >= 1);
      if (p > 0 && p < 1) el.style.setProperty('--ra-p', p.toFixed(3));
      else el.style.removeProperty('--ra-p');
    });

    if (nowIdx !== curWordRef.current) {
      const prevEl = curWordRef.current >= 0 ? wordRefs.current[curWordRef.current] : null;
      if (prevEl) prevEl.classList.remove('is-now');
      const nextEl = nowIdx >= 0 ? wordRefs.current[nowIdx] : null;
      if (nextEl && playingRef.current) nextEl.classList.add('is-now');
      curWordRef.current = nowIdx;
    }

    if (playBtn) {
      const ratio = totalMs > 0 ? Math.min(1, t / totalMs) : 0;
      playBtn.style.setProperty('--ra-t', ratio.toFixed(4));
    }
    if (timeEl) {
      timeEl.textContent = `${formatMs(t >= totalMs ? totalMs + 999 : t)} / ${formatMs(totalMs + 999)}`;
    }
  }, [tokens, totalMs]);

  const stopPlayback = useCallback(
    (stopVoiceEngine = true) => {
      playingRef.current = false;
      setIsPlaying(false);
      cancelAnimationFrame(rafRef.current);
      if (stopVoiceEngine) voiceEngine.stop();
      if (curWordRef.current >= 0) {
        const curEl = wordRefs.current[curWordRef.current];
        if (curEl) curEl.classList.remove('is-now');
        curWordRef.current = -2;
      }
    },
    []
  );

  const startPlayback = useCallback(
    (fromWordIndex: number | null = null) => {
      if (!tokens.length) return;
      playingRef.current = true;
      setIsPlaying(true);
      setHasActivated(true);
      cancelAnimationFrame(rafRef.current);

      const startIdx =
        fromWordIndex !== null
          ? fromWordIndex
          : Math.max(
              0,
              tokens.findIndex((w) => tRef.current < w.start + w.dur)
            );
      const speakSlice = tokens
        .slice(startIdx)
        .map((w) => w.raw)
        .join('');

      const rateScale = voiceEngine.getRate() / 0.95;
      let hasLiveSpeech = false;

      const handleWordBoundary = (charIndex: number, name: string) => {
        if (!playingRef.current || (name && name !== 'word')) return;
        let acc = 0;
        for (let k = startIdx; k < tokens.length; k++) {
          if (charIndex >= acc && charIndex < acc + tokens[k].raw.length) {
            tRef.current = tokens[k].start;
            break;
          }
          acc += tokens[k].raw.length;
        }
      };

      const finishPlayback = () => {
        if (!playingRef.current) return;
        tRef.current = totalMs;
        paint();
        stopPlayback(false);
      };

      if (voiceEngine.isSupported() && speakSlice.trim()) {
        hasLiveSpeech = voiceEngine.speakPassage(speakSlice, {
          onBoundary: ({ charIndex, name }) => handleWordBoundary(charIndex, name),
          onEnd: finishPlayback,
          onStop: () => {
            if (playingRef.current) stopPlayback(false);
          },
          onError: finishPlayback,
        });
      }

      lastTsRef.current = performance.now();
      const tick = (nowTs: number) => {
        if (!playingRef.current) return;
        tRef.current += (nowTs - lastTsRef.current) * rateScale;
        lastTsRef.current = nowTs;
        if (tRef.current >= totalMs) {
          if (hasLiveSpeech) {
            tRef.current = totalMs * 0.985;
            paint();
            rafRef.current = requestAnimationFrame(tick);
            return;
          }
          tRef.current = totalMs;
          paint();
          stopPlayback(false);
          return;
        }
        paint();
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [paint, stopPlayback, tokens, totalMs]
  );

  // Reset when text changes
  useEffect(() => {
    stopPlayback(false);
    tRef.current = 0;
    curWordRef.current = -2;
    setHasActivated(false);
    wordRefs.current = wordRefs.current.slice(0, tokens.length);
    paint();
  }, [text, tokens.length, paint, stopPlayback]);

  // Stop if deactivated (e.g. card flipped back or accordion closed)
  useEffect(() => {
    if (!active && playingRef.current) {
      stopPlayback(true);
    }
  }, [active, stopPlayback]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (playingRef.current) {
        cancelAnimationFrame(rafRef.current);
        voiceEngine.stop();
        playingRef.current = false;
      }
    };
  }, []);

  if (!tokens.length) {
    return (
      <div className={className}>
        <p className="example-display ra-text">
          <span className="muted-text">{emptyText}</span>
        </p>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={`${className}${hasActivated ? ' is-active' : ''}${isPlaying ? ' is-play' : ''}`.trim()}
    >
      <div className="ra-header">
        {label ? <span className="detail-label">{label}</span> : null}
        <div className="ra-controls">
          <span ref={timeRef} className="ra-time" aria-hidden="true">
            0:00 / {formatMs(totalMs + 999)}
          </span>
          <button
            ref={playBtnRef}
            type="button"
            className="ra-play-btn"
            aria-label={isPlaying ? 'Pause' : playAriaLabel}
            title="Listen & follow words"
            onClick={(e) => {
              e.stopPropagation();
              if (!playingRef.current && tRef.current >= totalMs) {
                tRef.current = 0;
                paint();
              }
              if (playingRef.current) stopPlayback(true);
              else startPlayback(null);
            }}
          >
            <svg className="ra-ring" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="20" />
            </svg>
            <span className="ra-ic" aria-hidden="true">
              <i />
              <i />
            </span>
          </button>
        </div>
      </div>

      <p className="example-display ra-text">
        {tokens.map((tok, idx) => (
          <span
            key={idx}
            ref={(el) => {
              wordRefs.current[idx] = el;
            }}
            className={`ra-w${tok.inTarget ? ' is-target' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              tRef.current = tok.start;
              curWordRef.current = -2;
              setHasActivated(true);
              paint();
              startPlayback(idx);
            }}
          >
            {tok.raw}
          </span>
        ))}
      </p>
    </div>
  );
};
