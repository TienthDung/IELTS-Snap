import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AutocompleteOption } from '../../types';
import { renderQueryMatch } from '../../utils/text';
import { BackIcon, CloseIcon, SearchDualIcon, SettingsDualIcon } from '../icons/NavIcons';

interface AppHeaderProps {
  sectionLabel: string;
  sectionAriaLabel: string;
  backAriaLabel: string;
  searchAriaLabel: string;
  searchPlaceholder?: string;
  emptyAcMessage: string;
  showBack: boolean;
  settingsOpen: boolean;
  searchOpen: boolean;
  searchQuery: string;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  autocompleteOptions: AutocompleteOption[];
  onBack: () => void;
  onBrandClick: () => void;
  onToggleSearch: () => void;
  onCloseSearch: (clearQuery?: boolean) => void;
  onSearchChange: (value: string) => void;
  onSelectAutocomplete: (option: AutocompleteOption) => void;
  onToggleSettings: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  sectionLabel,
  sectionAriaLabel,
  backAriaLabel,
  searchAriaLabel,
  searchPlaceholder = '',
  emptyAcMessage,
  showBack,
  settingsOpen,
  searchOpen,
  searchQuery,
  searchInputRef,
  autocompleteOptions,
  onBack,
  onBrandClick,
  onToggleSearch,
  onCloseSearch,
  onSearchChange,
  onSelectAutocomplete,
  onToggleSettings,
}) => {
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [acOpen, setAcOpen] = useState(false);
  const [acIndex, setAcIndex] = useState(-1);

  const trimmedQuery = searchQuery.trim();
  const shouldShowAc = acOpen && searchOpen && trimmedQuery.length > 0;

  useEffect(() => {
    if (!searchOpen || !trimmedQuery) {
      setAcOpen(false);
      setAcIndex(-1);
    } else {
      setAcOpen(true);
      setAcIndex(autocompleteOptions.length > 0 ? 0 : -1);
    }
  }, [searchOpen, trimmedQuery, autocompleteOptions.length]);

  useEffect(() => {
    if (!searchOpen) return;
    const handleDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('#search-anchor') ||
        target?.closest('#corner-search-orb') ||
        target?.closest('#mobile-dock-search') ||
        target?.closest('#mobile-dock-search-study')
      ) {
        return;
      }
      if (!searchQuery.trim()) {
        onCloseSearch(false);
      } else {
        setAcOpen(false);
      }
    };
    document.addEventListener('click', handleDocClick);
    return () => document.removeEventListener('click', handleDocClick);
  }, [searchOpen, searchQuery, onCloseSearch]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && autocompleteOptions.length > 0) {
      e.preventDefault();
      if (!shouldShowAc) {
        setAcOpen(true);
        setAcIndex(0);
        return;
      }
      setAcIndex((prev) => {
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        return (prev + delta + autocompleteOptions.length) % autocompleteOptions.length;
      });
    } else if (e.key === 'Enter' && shouldShowAc && acIndex >= 0 && autocompleteOptions[acIndex]) {
      e.preventDefault();
      setAcOpen(false);
      onSelectAutocomplete(autocompleteOptions[acIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (shouldShowAc) {
        setAcOpen(false);
      } else {
        onCloseSearch(true);
      }
    }
  };

  return (
    <header className={`glass-nav${searchOpen ? ' search-active' : ''}`} id="top-nav">
      <div className="nav-left">
        <button
          id="btn-back"
          className={`glass-btn btn-subtle${showBack ? '' : ' hidden'}`}
          type="button"
          aria-label={backAriaLabel}
          onClick={onBack}
        >
          <BackIcon size={16} />
        </button>

        <Link to="/" className="brand-home-link" aria-label="IELTS Snap Home">
          <img src="/IELTS Snap Icon.png" alt="IELTS Snap logo" className="brand-logo" />
          <span className="brand-wordmark">
            <strong>IELTS</strong>
            <span>SNAP</span>
          </span>
        </Link>

        <div
          className="brand"
          id="brand-title"
          role="button"
          tabIndex={0}
          aria-label={sectionAriaLabel}
          onClick={onBrandClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onBrandClick();
            }
          }}
        >
          <span className="brand-divider" />
          <span className="brand-sub">{sectionLabel}</span>
        </div>
      </div>

      <div className="nav-actions">
        <div
          ref={anchorRef}
          className={`search-anchor${shouldShowAc ? ' is-ac-open' : ''}`}
          id="search-anchor"
          onBlur={(e) => {
            if (e.relatedTarget && anchorRef.current && !anchorRef.current.contains(e.relatedTarget as Node)) {
              setAcOpen(false);
            }
          }}
        >
          <div className={`search-expandable${searchOpen ? ' is-open' : ''}`} id="search-shell">
            <button
              id="btn-search-toggle"
              className="search-toggle-btn"
              type="button"
              aria-label={searchAriaLabel}
              aria-expanded={searchOpen}
              aria-controls="global-search"
              onClick={onToggleSearch}
            >
              <SearchDualIcon size={18} />
            </button>

            <div className="search-field-wrap">
              <input
                ref={searchInputRef}
                type="search"
                id="global-search"
                className="search-input"
                role="combobox"
                aria-expanded={shouldShowAc}
                aria-autocomplete="list"
                aria-controls="search-ac-list"
                aria-activedescendant={shouldShowAc && acIndex >= 0 ? `ac-opt-${acIndex}` : undefined}
                placeholder={searchPlaceholder}
                autoComplete="off"
                spellCheck={false}
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onFocus={() => {
                  if (trimmedQuery) setAcOpen(true);
                }}
                onKeyDown={handleKeyDown}
              />
              <button
                id="btn-search-close"
                className="search-close-btn"
                type="button"
                aria-label="Close search"
                onClick={() => {
                  if (searchQuery !== '') {
                    onSearchChange('');
                    searchInputRef.current?.focus();
                  } else {
                    onCloseSearch(false);
                  }
                }}
              >
                <CloseIcon size={14} />
              </button>
            </div>
          </div>

          <div
            className="search-autocomplete"
            id="search-autocomplete"
            onMouseDown={(e) => e.preventDefault()}
          >
            <i
              className="ac-pill"
              id="search-ac-pill"
              aria-hidden="true"
              style={
                {
                  '--py': `${Math.max(0, acIndex) * 42}px`,
                  '--po': acIndex >= 0 && autocompleteOptions.length > 0 ? '1' : '0',
                } as React.CSSProperties
              }
            />
            <div className="ac-list" id="search-ac-list" role="listbox" aria-label="Suggestions">
              {autocompleteOptions.length > 0 ? (
                autocompleteOptions.map((opt, idx) => (
                  <div
                    key={opt.id}
                    className="ac-item"
                    role="option"
                    id={`ac-opt-${idx}`}
                    aria-selected={idx === acIndex}
                    style={{ '--i': idx } as React.CSSProperties}
                    onPointerMove={() => {
                      if (acIndex !== idx) setAcIndex(idx);
                    }}
                    onClick={() => {
                      setAcOpen(false);
                      onSelectAutocomplete(opt);
                    }}
                  >
                    {opt.iconText ? (
                      <span className="ac-ic" aria-hidden="true">
                        {opt.iconText}
                      </span>
                    ) : null}
                    <span className="ac-text">{renderQueryMatch(opt.primaryText, trimmedQuery)}</span>
                    <span className="ac-meta">{opt.metaText}</span>
                    <span className="ac-enter" aria-hidden="true">
                      ↵
                    </span>
                  </div>
                ))
              ) : (
                <div className="ac-empty">{emptyAcMessage}</div>
              )}
            </div>
          </div>
        </div>

        <button
          id="btn-desktop-settings"
          className={`desktop-settings-btn${settingsOpen ? ' is-active' : ''}`}
          type="button"
          aria-label="Voice Settings"
          onClick={onToggleSettings}
        >
          <SettingsDualIcon size={18} />
        </button>
      </div>
    </header>
  );
};
