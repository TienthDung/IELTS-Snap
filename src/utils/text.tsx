import React from 'react';

export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildTermRegex(term: string): RegExp {
  return new RegExp(escapeRegExp(term.trim()), 'gi');
}

export function shuffleArray<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function countWords(text: string): number {
  const trimmed = String(text || '').trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function renderHighlightedTerms(
  sentence: string,
  terms: readonly string[]
): React.ReactNode {
  if (!sentence) return null;
  const cleanedTerms = terms
    .map((t) => t.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (!cleanedTerms.length) return sentence;

  const pattern = new RegExp(`(${cleanedTerms.map(escapeRegExp).join('|')})`, 'gi');
  const parts = sentence.split(pattern);

  return parts.map((part, idx) => {
    const isMatch = cleanedTerms.some((t) => t.toLowerCase() === part.toLowerCase());
    if (isMatch) {
      return (
        <span key={idx} className="highlight-term">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function renderBoldHighlights(text: string): React.ReactNode {
  const parts = text.split(/(\*\*.+?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <span key={idx} className="highlight-term">
          {part.slice(2, -2)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function renderQueryMatch(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}
