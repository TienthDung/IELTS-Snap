import React, { useMemo, useRef, useState } from 'react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  id?: string;
}

function getWindow(c: number, total: number): (number | '')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  if (c <= 4) return [1, 2, 3, 4, 5, '', total];
  if (c >= total - 3) return [1, '', total - 4, total - 3, total - 2, total - 1, total];
  return [1, '', c - 1, c, c + 1, '', total];
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  id,
}) => {
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const [isBack, setIsBack] = useState(false);

  const safeTotal = Math.max(1, totalPages);
  const safeCurrent = Math.max(1, Math.min(safeTotal, currentPage));
  const win = useMemo(() => getWindow(safeCurrent, safeTotal), [safeCurrent, safeTotal]);

  if (safeTotal <= 1) return null;

  const activeIndex = Math.max(0, win.indexOf(safeCurrent));

  const go = (next: number) => {
    const clamped = Math.max(1, Math.min(safeTotal, next));
    if (clamped === safeCurrent) return;
    setIsBack(clamped < safeCurrent);

    const pill = pillRef.current;
    if (pill) {
      pill.classList.remove('is-sq');
      void pill.offsetWidth;
      pill.classList.add('is-sq');
    }

    onPageChange(clamped);
  };

  return (
    <div id={id} className="pagination-wrap">
      <nav className="pg-nav" aria-label="Pagination">
        <button
          type="button"
          className="pg-arrow pg-pv"
          aria-label="Previous page"
          disabled={safeCurrent <= 1}
          onClick={() => go(safeCurrent - 1)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M10 3.5 5.5 8l4.5 4.5" />
          </svg>
        </button>

        <div className="pg-slots">
          <span
            ref={pillRef}
            className="pg-pill"
            aria-hidden="true"
            style={{ '--x': `${activeIndex * 34}px` } as React.CSSProperties}
          />
          {win.map((v, k) => {
            const isDots = v === '';
            const isCurrent = v === safeCurrent;
            return (
              <button
                key={k}
                type="button"
                className={`pg-num${isDots ? ' is-dots' : ''}${isBack ? ' is-back' : ''}`}
                aria-hidden={isDots ? true : undefined}
                tabIndex={isDots ? -1 : 0}
                aria-label={isDots ? undefined : `Page ${v}`}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => {
                  if (typeof v === 'number') go(v);
                }}
              >
                <span key={`${k}-${String(v)}`}>{isDots ? '…' : v}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="pg-arrow pg-nx"
          aria-label="Next page"
          disabled={safeCurrent >= safeTotal}
          onClick={() => go(safeCurrent + 1)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M6 3.5 10.5 8 6 12.5" />
          </svg>
        </button>
      </nav>
    </div>
  );
};
