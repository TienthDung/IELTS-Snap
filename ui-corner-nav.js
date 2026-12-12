/**
 * IELTS SNAP — Floating Vertical Corner Quick Navigator (Desktop & iPad >= 721px)
 * - Nút tròn trong suốt góc phải dưới (to +50%) với mũi tên lên/xuống
 * - Khi bấm mũi tên hướng lên: bung khay xếp DỌC gọn gàng sát mép phải, thuần ICON (không chữ):
 *   + Nút tròn Home (ấn giữ 380ms bung 3 bong bóng icon Reading · Speaking · Writing sang trái; bấm nhanh về Home)
 *   + Thanh dọc .mobile-dock-pill.has-indicator với kính trượt trục Y tương ứng chế độ Dashboard / Study
 * - Mũi tên xoay xuống 180deg để bấm ẩn đi.
 */

(function initCornerNav() {
    const ipadMQ = window.matchMedia('(min-width: 721px) and (max-width: 1220px)');
    const NAV_SIDE_KEY = 'lexicon_ielts_nav_side_v1';
    const isIpadViewport = () => ipadMQ.matches;
    const isVisibleViewport = () => ipadMQ.matches;

    function detectPage() {
        const path = (window.location.pathname || '').toLowerCase();
        if (path.includes('reading')) return 'reading';
        if (path.includes('speaking')) return 'speaking';
        if (path.includes('writing')) return 'writing';
        return 'index';
    }

    const BACK_ICON_SVG = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>`;

    const SEARCH_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m21 21-4.34-4.34" />
        <circle cx="11" cy="11" r="8" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path fill="currentColor" fill-rule="evenodd" d="M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-3.1 3.7a.85.85 0 0 1 1.15.35.85.85 0 0 1-.35 1.15A3.6 3.6 0 0 0 6.8 11a.85.85 0 1 1-1.7 0 5.3 5.3 0 0 1 2.8-4.3z" />
        <path d="m21 21-4.34-4.34" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
      </svg>`;

    const HOME_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H15v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8H5a2 2 0 0 1-2-2z" />
      </svg>`;

    const LIBRARY_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M10 18v-7" />
        <path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z" />
        <path d="M14 18v-7" />
        <path d="M18 18v-7" />
        <path d="M3 22h18" />
        <path d="M6 18v-7" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M11.119 1.95a2 2 0 0 1 1.762 0l7.95 3.9A.7.7 0 0 1 20.52 7.2H3.48a.7.7 0 0 1-.31-1.35z" />
        <rect x="4.85" y="9" width="2.3" height="8.8" rx="0.95" />
        <rect x="8.85" y="9" width="2.3" height="8.8" rx="0.95" />
        <rect x="12.85" y="9" width="2.3" height="8.8" rx="0.95" />
        <rect x="16.85" y="9" width="2.3" height="8.8" rx="0.95" />
        <rect x="2.5" y="19.6" width="19" height="2.6" rx="1.2" />
      </svg>`;

    const SETTINGS_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
        <circle cx="12" cy="12" r="3" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path fill-rule="evenodd" d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915zM15.2 12a3.2 3.2 0 1 0-6.4 0 3.2 3.2 0 0 0 6.4 0z" />
      </svg>`;

    const BOOK_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 7v14" />
        <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M3 3h4.8a3.8 3.8 0 0 1 3.4 2.1V20a3.2 3.2 0 0 0-2.6-1.3H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
        <path d="M21 3h-4.8a3.8 3.8 0 0 0-3.4 2.1V20a3.2 3.2 0 0 1 2.6-1.3H21a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1z" />
      </svg>`;

    const MIC_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" x2="12" y1="19" y2="22" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path fill="currentColor" d="M12 1.8A3.4 3.4 0 0 0 8.6 5.2v6.6a3.4 3.4 0 0 0 6.8 0V5.2A3.4 3.4 0 0 0 12 1.8Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" />
      </svg>`;

    const PEN_NIB_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z" />
        <path d="m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18" />
        <path d="m2.3 2.3 7.286 7.286" />
        <circle cx="11" cy="11" r="2" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z" />
        <path fill-rule="evenodd" d="M3.235 2.028a1 1 0 0 0-1.08.35L9.3 9.52a2.2 2.2 0 1 1-1.13 1.13L1.9 3.51a1 1 0 0 0 .128.725L5.35 15.88a1 1 0 0 0 .776.746l6.45 1.29 5.34-5.34-1.29-6.45a1 1 0 0 0-.746-.776z" />
      </svg>`;

    const PRACTICE_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M10.378 12.622a1 1 0 0 1 3 3.003L8.36 20.637a2 2 0 0 1-.854.506l-2.867.837a.5.5 0 0 1-.62-.62l.836-2.869a2 2 0 0 1 .506-.853z" />
        <path d="M12.659 22H18a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v9.34" />
        <path d="M14 2v5a1 1 0 0 0 1 1h5" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M10.378 12.622a1.42 1.42 0 0 1 3 3.003L8.36 20.637a2 2 0 0 1-.854.506l-2.867.837a.5.5 0 0 1-.62-.62l.836-2.869a2 2 0 0 1 .506-.853z" />
        <path d="M6 2h7.2v5a1.8 1.8 0 0 0 1.8 1.8h5V20a2 2 0 0 1-2 2h-6.2l3.1-3.1a3.15 3.15 0 0 0-4.45-4.45L4 20.9V4a2 2 0 0 1 2-2z" />
        <path d="M14.8 2.3 19.7 7.2H15a.2.2 0 0 1-.2-.2z" />
      </svg>`;

    const LIST_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M7 12h10" />
        <path d="M7 16h6" />
        <path d="M7 8h8" />
        <rect x="3" y="3" width="18" height="18" rx="2" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path fill-rule="evenodd" d="M5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13A2.5 2.5 0 0 1 5.5 3zM7 7.05h8a.95.95 0 0 1 0 1.9H7a.95.95 0 0 1 0-1.9zm0 4h10a.95.95 0 0 1 0 1.9H7a.95.95 0 0 1 0-1.9zm0 4h6a.95.95 0 0 1 0 1.9H7a.95.95 0 0 1 0-1.9z" />
      </svg>`;

    const QUIZZES_ICON_SVG = `
      <svg class="state-icon-outline" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <path d="m9 14 2 2 4-4" />
      </svg>
      <svg class="state-icon-filled" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <rect width="8" height="4" x="8" y="1.8" rx="1.2" />
        <path fill-rule="evenodd" d="M6 4.2h.6v1.2a2.2 2.2 0 0 0 2.2 2.2h6.4a2.2 2.2 0 0 0 2.2-2.2V4.2h.6A2.2 2.2 0 0 1 20.2 6.4v13.4A2.2 2.2 0 0 1 18 22H6a2.2 2.2 0 0 1-2.2-2.2V6.4A2.2 2.2 0 0 1 6 4.2zm9.72 7.52a.95.95 0 0 0-1.34-1.34L11 13.76l-1.38-1.38a.95.95 0 0 0-1.34 1.34l2.05 2.05a.95.95 0 0 0 1.34 0z" />
      </svg>`;

    const STUDY_TAB_ICONS = {
        flashcard: PRACTICE_ICON_SVG,
        list: LIST_ICON_SVG,
        context: QUIZZES_ICON_SVG,
    };

    const STUDY_NOW_ICON_BY_PAGE = {
        reading: BOOK_ICON_SVG,
        speaking: MIC_ICON_SVG,
        writing: PEN_NIB_ICON_SVG,
    };

    const STUDY_MODES_BY_PAGE = {
        reading: [
            { mode: 'flashcard', label: 'Flashcards', iconHtml: STUDY_TAB_ICONS.flashcard },
            { mode: 'list', label: 'List', iconHtml: STUDY_TAB_ICONS.list },
            { mode: 'context', label: 'Quizzes', iconHtml: STUDY_TAB_ICONS.context },
        ],
        speaking: [
            { mode: 'flashcard', label: 'Practice', iconHtml: STUDY_TAB_ICONS.flashcard },
            { mode: 'list', label: 'List', iconHtml: STUDY_TAB_ICONS.list },
            { mode: 'context', label: 'Quizzes', iconHtml: STUDY_TAB_ICONS.context },
        ],
        writing: [
            { mode: 'flashcard', label: 'Write', iconHtml: STUDY_TAB_ICONS.flashcard },
            { mode: 'list', label: 'Outline', iconHtml: STUDY_TAB_ICONS.list },
            { mode: 'context', label: 'Model', iconHtml: STUDY_TAB_ICONS.context },
        ],
    };

    document.addEventListener('DOMContentLoaded', () => {
        const page = detectPage();
        const App = window.LexiconApp || null;
        const studyModes = STUDY_MODES_BY_PAGE[page] || null;
        const studyNowIcon = STUDY_NOW_ICON_BY_PAGE[page] || BOOK_ICON_SVG;

        const wrap = document.createElement('aside');
        wrap.className = 'corner-nav-wrap';
        wrap.id = 'corner-nav';
        wrap.setAttribute('aria-label', 'Quick vertical navigation');

        const homeHoldHtml = `
      <div class="corner-home-wrap" id="corner-home-wrap">
        <a href="index.html" class="corner-orb-btn corner-home-orb${page === 'index' ? ' is-current' : ''}" id="corner-home-orb" aria-label="Home (Hold for modules)" aria-expanded="false" aria-controls="corner-home-bubbles"${page === 'index' ? ' aria-current="page"' : ''}>
          ${HOME_ICON_SVG}
        </a>
        <div class="corner-home-bubbles" id="corner-home-bubbles" role="group" aria-label="IELTS Modules">
          <a href="reading.html" class="corner-bubble-a${page === 'reading' ? ' is-current' : ''}" style="--ci:0" aria-label="Reading" tabindex="-1">
            ${BOOK_ICON_SVG}
          </a>
          <a href="speaking.html" class="corner-bubble-a${page === 'speaking' ? ' is-current' : ''}" style="--ci:1" aria-label="Speaking" tabindex="-1">
            ${MIC_ICON_SVG}
          </a>
          <a href="writing.html" class="corner-bubble-a${page === 'writing' ? ' is-current' : ''}" style="--ci:2" aria-label="Writing" tabindex="-1">
            ${PEN_NIB_ICON_SVG}
          </a>
        </div>
      </div>`;

        let dockStackHtml = '';
        if (App && studyModes) {
            const studyTabsHtml = studyModes
                .map(
                    (m, idx) => `
          <button class="mobile-dock-tab${idx === 0 ? ' active' : ''}" data-corner-mode="${m.mode}" type="button" aria-label="${m.label}">
            ${m.iconHtml}
          </button>`
                )
                .join('');

            dockStackHtml = `
        <div class="corner-stack-group" id="corner-dock-dashboard">
          ${homeHoldHtml}
          <div class="mobile-dock-pill has-indicator corner-dock-pill" id="corner-pill-dashboard">
            <div class="mobile-dock-indicator" id="corner-ind-dashboard" aria-hidden="true"></div>
            <button class="mobile-dock-tab active" data-corner-view="dashboard" type="button" aria-label="Library">
              ${LIBRARY_ICON_SVG}
            </button>
            <button class="mobile-dock-tab" data-corner-view="study" type="button" aria-label="Study Now">
              ${studyNowIcon}
            </button>
            <button class="mobile-dock-tab" data-corner-view="settings" type="button" aria-label="Settings">
              ${SETTINGS_ICON_SVG}
            </button>
          </div>
        </div>
        <div class="corner-stack-group hidden" id="corner-dock-study">
          <button class="corner-orb-btn corner-back-orb" id="corner-back-btn" type="button" aria-label="Back to Library">
            ${BACK_ICON_SVG}
          </button>
          <div class="mobile-dock-pill has-indicator corner-dock-pill" id="corner-pill-study">
            <div class="mobile-dock-indicator" id="corner-ind-study" aria-hidden="true"></div>
            ${studyTabsHtml}
          </div>
        </div>`;
        } else {
            dockStackHtml = `
        <div class="corner-stack-group" id="corner-dock-landing">
          ${homeHoldHtml}
          <div class="mobile-dock-pill has-indicator corner-dock-pill" id="corner-pill-landing">
            <div class="mobile-dock-indicator" id="corner-ind-landing" aria-hidden="true"></div>
            <a href="reading.html" class="mobile-dock-tab" aria-label="Reading">
              ${BOOK_ICON_SVG}
            </a>
            <a href="speaking.html" class="mobile-dock-tab" aria-label="Speaking">
              ${MIC_ICON_SVG}
            </a>
            <a href="writing.html" class="mobile-dock-tab" aria-label="Writing">
              ${PEN_NIB_ICON_SVG}
            </a>
          </div>
        </div>`;
        }

        const searchOrbHtml = (App && studyModes)
            ? `<button type="button" class="corner-orb-btn corner-search-orb" id="corner-search-orb" aria-label="Search">${SEARCH_ICON_SVG}</button>`
            : '';

        wrap.innerHTML = `
      <div class="corner-nav-tray" id="corner-nav-tray" aria-hidden="true">
        ${dockStackHtml}
        ${searchOrbHtml}
      </div>
      <span class="corner-goo-bridge" id="corner-goo-bridge" aria-hidden="true"></span>
      <button type="button" class="corner-nav-fab" id="corner-nav-toggle" aria-expanded="false" aria-controls="corner-nav-tray" aria-label="Open quick navigation">
        <i class="fa-solid fa-chevron-up corner-fab-arrow" aria-hidden="true"></i>
      </button>
    `;

        document.body.appendChild(wrap);

        const toggleBtn = document.getElementById('corner-nav-toggle');
        const tray = document.getElementById('corner-nav-tray');
        const gooBridge = document.getElementById('corner-goo-bridge');
        const homeWrap = document.getElementById('corner-home-wrap');
        const homeOrb = document.getElementById('corner-home-orb');
        const homeBubbles = Array.from(wrap.querySelectorAll('.corner-bubble-a'));
        let isOpen = false;
        let homeMenuOpen = false;
        let dropletAnimTimer = 0;

        // Tọa độ 3 bong bóng bung vào trong màn hình (bung sang TRÁI khi ở phải, bung sang PHẢI khi ở trái)
        const BUBBLE_RADIUS = 96;
        function updateBubbleAngles(onLeft) {
            const angles = onLeft ? [-42, 0, 42] : [-142, 180, 142];
            angles.forEach((deg, idx) => {
                const rad = (deg * Math.PI) / 180;
                const bx = `${(Math.cos(rad) * BUBBLE_RADIUS).toFixed(1)}px`;
                const by = `${(Math.sin(rad) * BUBBLE_RADIUS).toFixed(1)}px`;
                if (homeBubbles[idx]) {
                    homeBubbles[idx].dataset.bx = bx;
                    homeBubbles[idx].dataset.by = by;
                    if (homeMenuOpen) {
                        homeBubbles[idx].style.setProperty('--cbx', bx);
                        homeBubbles[idx].style.setProperty('--cby', by);
                    }
                }
            });
        }

        let savedSide = 'right';
        try {
            savedSide = localStorage.getItem(NAV_SIDE_KEY) === 'left' ? 'left' : 'right';
        } catch { }

        function applyNavSide(side) {
            savedSide = side === 'left' ? 'left' : 'right';
            try { localStorage.setItem(NAV_SIDE_KEY, savedSide); } catch { }
            const useLeft = savedSide === 'left' && isIpadViewport();
            wrap.classList.toggle('is-left', useLeft);
            updateBubbleAngles(useLeft);

            const switchEl = document.getElementById('nav-side-switch');
            const descEl = document.getElementById('nav-side-desc');
            if (switchEl) {
                switchEl.classList.toggle('is-left', savedSide === 'left');
                switchEl.querySelectorAll('[data-nav-side]').forEach((b) => {
                    b.classList.toggle('active', b.dataset.navSide === savedSide);
                });
            }
            if (descEl) {
                descEl.textContent = savedSide === 'left' ? 'Left Side' : 'Right Side';
            }
        }

        const navSideSwitch = document.getElementById('nav-side-switch');
        if (navSideSwitch) {
            navSideSwitch.querySelectorAll('[data-nav-side]').forEach((btn) => {
                btn.addEventListener('click', () => applyNavSide(btn.dataset.navSide));
            });
        }

        applyNavSide(savedSide);

        function setHomeBubblesOpen(next) {
            if (!homeWrap || !homeOrb || homeMenuOpen === next) return;
            homeMenuOpen = next;
            homeWrap.classList.toggle('is-hold-open', next);
            homeOrb.setAttribute('aria-expanded', String(next));
            homeBubbles.forEach((b) => {
                b.style.setProperty('--cbx', next ? b.dataset.bx : '0px');
                b.style.setProperty('--cby', next ? b.dataset.by : '0px');
                b.tabIndex = next ? 0 : -1;
            });
        }

        // Cơ chế ấn giữ 380ms trên nút Home
        if (homeOrb && homeWrap) {
            let holdTimer = 0;
            let didHold = false;

            const cancelHold = () => {
                clearTimeout(holdTimer);
                holdTimer = 0;
            };

            homeOrb.addEventListener('pointerdown', (e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                didHold = false;
                cancelHold();
                holdTimer = setTimeout(() => {
                    didHold = true;
                    setHomeBubblesOpen(!homeMenuOpen);
                    if (navigator.vibrate) {
                        try { navigator.vibrate(14); } catch { }
                    }
                }, 380);
            });

            homeOrb.addEventListener('pointerup', cancelHold);
            homeOrb.addEventListener('pointerleave', cancelHold);
            homeOrb.addEventListener('pointercancel', cancelHold);
            homeOrb.addEventListener('contextmenu', (e) => e.preventDefault());

            homeOrb.addEventListener('click', (e) => {
                if (didHold) {
                    e.preventDefault();
                    didHold = false;
                    return;
                }
                if (homeMenuOpen) {
                    e.preventDefault();
                    setHomeBubblesOpen(false);
                }
            });
        }

        function moveVerticalIndicator(pillEl, indEl, activeIndex) {
            if (!pillEl || !indEl) return;
            const tabs = Array.from(pillEl.querySelectorAll('.mobile-dock-tab'));
            const tab = tabs[activeIndex];
            if (!tab) return;
            tabs.forEach((t, i) => t.classList.toggle('active', i === activeIndex));
            const y = tab.offsetTop;
            const h = tab.offsetHeight;
            if (h > 0) {
                indEl.style.setProperty('--ind-y', `${y}px`);
                indEl.style.setProperty('--ind-h', `${h}px`);
            }
        }

        function syncCornerIndicators() {
            if (!isOpen || !isVisibleViewport()) return;
            if (App && studyModes) {
                const inStudy = Boolean(App.state.activeBoxKey);
                const dashRow = document.getElementById('corner-dock-dashboard');
                const studyRow = document.getElementById('corner-dock-study');
                if (dashRow) dashRow.classList.toggle('hidden', inStudy);
                if (studyRow) studyRow.classList.toggle('hidden', !inStudy);
                if (inStudy) setHomeBubblesOpen(false);

                requestAnimationFrame(() => {
                    if (inStudy) {
                        const modes = ['flashcard', 'list', 'context'];
                        const idx = Math.max(0, modes.indexOf(App.state.studyMode));
                        moveVerticalIndicator(
                            document.getElementById('corner-pill-study'),
                            document.getElementById('corner-ind-study'),
                            idx
                        );
                    } else {
                        const idx = App.state.settingsOpen ? 2 : 0;
                        moveVerticalIndicator(
                            document.getElementById('corner-pill-dashboard'),
                            document.getElementById('corner-ind-dashboard'),
                            idx
                        );
                    }
                });
            } else {
                // Trên trang chủ index.html: nút Home đang active, ẩn indicator trên pill 3 module
                const landInd = document.getElementById('corner-ind-landing');
                if (landInd) landInd.style.opacity = '0';
            }
        }

        function getDropletElements() {
            const group = tray.querySelector('.corner-stack-group:not(.hidden)');
            const els = group
                ? Array.from(group.children).filter(
                    (el) => el.classList.contains('corner-dock-pill') || el.classList.contains('corner-home-wrap') || el.classList.contains('corner-back-orb')
                )
                : [];
            const searchOrb = document.getElementById('corner-search-orb');
            if (searchOrb) els.push(searchOrb);
            return els;
        }

        function animateDropletTransition(opening) {
            const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const els = getDropletElements();
            clearTimeout(dropletAnimTimer);

            if (rm || !toggleBtn.animate || els.length === 0) {
                els.forEach((el) => {
                    el.style.transform = '';
                    el.style.opacity = opening ? '1' : '0';
                });
                return;
            }

            const fabRect = toggleBtn.getBoundingClientRect();
            const fabCenterY = fabRect.top + fabRect.height / 2;

            // 1. Nút Fab bóp nhẹ tạo lực tách giọt nước (nhanh & mượt)
            toggleBtn.animate(
                [
                    { transform: 'scale(1)' },
                    { transform: opening ? 'scale(1.07, 0.93)' : 'scale(0.93, 1.07)', offset: 0.16 },
                    { transform: opening ? 'scale(0.88, 1.13)' : 'scale(1.05, 0.95)', offset: 0.48 },
                    { transform: 'scale(1)' },
                ],
                { duration: 660, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );

            // 2. Cổ giọt nước nối từ đỉnh .corner-nav-fab kéo căng rồi đứt tự nhiên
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

            // 3. Từng phần tử tách trực tiếp từ tâm nút Fab và trôi êm như giọt nước lên giữa màn hình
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
                    anim.onfinish = () => {
                        try { anim.cancel(); } catch { }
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

            if (!opening) {
                dropletAnimTimer = setTimeout(() => {
                    if (!isOpen) {
                        wrap.classList.remove('is-open');
                        tray.setAttribute('aria-hidden', 'true');
                    }
                }, 450);
            }
        }

        function setOpen(next) {
            if (isOpen === next) return;
            isOpen = next;
            if (!isOpen) setHomeBubblesOpen(false);
            toggleBtn.setAttribute('aria-expanded', String(isOpen));
            toggleBtn.setAttribute('aria-label', isOpen ? 'Hide quick navigation' : 'Open quick navigation');

            if (isOpen) {
                wrap.classList.add('is-open');
                tray.setAttribute('aria-hidden', 'false');
                syncCornerIndicators();
                requestAnimationFrame(() => animateDropletTransition(true));
            } else {
                wrap.classList.add('is-closing');
                animateDropletTransition(false);
                setTimeout(() => {
                    if (!isOpen) wrap.classList.remove('is-closing');
                }, 460);
            }
        }

        toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            setOpen(!isOpen);
        });

        document.addEventListener('pointerdown', (e) => {
            if (homeMenuOpen && homeWrap && !homeWrap.contains(e.target)) {
                setHomeBubblesOpen(false);
            }
            if (isOpen && !wrap.contains(e.target)) {
                setOpen(false);
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (homeMenuOpen) {
                    setHomeBubblesOpen(false);
                } else if (isOpen) {
                    setOpen(false);
                    toggleBtn.focus({ preventScroll: true });
                }
            }
        });

        function bindVerticalLiquidScrub(pillEl, indEl, onPick) {
            if (!pillEl || !indEl) return;
            const tabs = Array.from(pillEl.querySelectorAll('.mobile-dock-tab'));
            let magTimer = 0;
            let dragging = false;
            let pid = null;
            let startY = 0;
            let lastY = 0;
            let didScrub = false;
            let hovIdx = -1;

            const pulseMag = (ms = 420) => {
                clearTimeout(magTimer);
                pillEl.classList.add('is-magnifying');
                indEl.classList.add('is-magnifying');
                magTimer = setTimeout(() => {
                    if (!dragging) {
                        pillEl.classList.remove('is-magnifying');
                        indEl.classList.remove('is-magnifying');
                        tabs.forEach((t) => t.classList.remove('is-lensed'));
                    }
                }, ms);
            };

            const setLensed = (idx) => {
                tabs.forEach((t, i) => t.classList.toggle('is-lensed', i === idx));
            };

            tabs.forEach((tab, idx) => {
                tab.addEventListener('pointerdown', (e) => {
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    dragging = true;
                    didScrub = false;
                    pid = e.pointerId;
                    startY = e.clientY;
                    lastY = e.clientY;
                    hovIdx = idx;
                    try { pillEl.setPointerCapture(pid); } catch { }
                    pulseMag(500);
                    setLensed(idx);
                    indEl.style.setProperty('--ind-sx', '1.24');
                    indEl.style.setProperty('--ind-sy', '1.16');
                });
            });

            pillEl.addEventListener('pointermove', (e) => {
                if (!dragging || e.pointerId !== pid) return;
                const dy = e.clientY - startY;
                if (!didScrub && Math.abs(dy) > 6) didScrub = true;
                if (!didScrub) return;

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
                    const d = Math.abs((targetY + tabH / 2) - center);
                    if (d < bestDist) {
                        bestDist = d;
                        nearest = i;
                    }
                });
                hovIdx = nearest;
                setLensed(nearest);
            });

            const finishScrub = (e) => {
                if (!dragging || e.pointerId !== pid) return;
                dragging = false;
                indEl.style.transition = '';
                indEl.style.setProperty('--ind-sx', '1');
                indEl.style.setProperty('--ind-sy', '1');
                pillEl.classList.remove('is-magnifying');
                indEl.classList.remove('is-magnifying');
                tabs.forEach((t) => t.classList.remove('is-lensed'));
                try { pillEl.releasePointerCapture(pid); } catch { }

                if (didScrub && hovIdx >= 0) {
                    onPick(hovIdx, tabs[hovIdx]);
                } else {
                    const activeIdx = Math.max(0, tabs.findIndex((t) => t.classList.contains('active')));
                    moveVerticalIndicator(pillEl, indEl, activeIdx);
                }
            };

            pillEl.addEventListener('pointerup', finishScrub);
            pillEl.addEventListener('pointercancel', finishScrub);
        }

        if (App && studyModes) {
            const dashPill = document.getElementById('corner-pill-dashboard');
            const studyPill = document.getElementById('corner-pill-study');
            const backBtn = document.getElementById('corner-back-btn');

            const handleDashPick = (idx, btn) => {
                if (!btn) return;
                const view = btn.dataset.cornerView;
                moveVerticalIndicator(dashPill, document.getElementById('corner-ind-dashboard'), idx);
                if (view === 'dashboard') {
                    if (App.state.activeBoxKey || App.state.settingsOpen) App.navigateToDashboard(false);
                    else window.scrollTo({ top: 0, behavior: 'smooth' });
                } else if (view === 'study') {
                    if (App.state.boxes && App.state.boxes.length > 0) {
                        App.openStudyBox(App.state.boxes[0].dateKey);
                    } else {
                        App.showToast('No study items available yet.');
                    }
                } else if (view === 'settings') {
                    App.openSettings();
                }
            };

            const handleStudyPick = (idx, btn) => {
                if (!btn) return;
                moveVerticalIndicator(studyPill, document.getElementById('corner-ind-study'), idx);
                App.switchStudyMode(btn.dataset.cornerMode);
            };

            if (dashPill) {
                dashPill.querySelectorAll('[data-corner-view]').forEach((btn, idx) => {
                    btn.addEventListener('click', () => handleDashPick(idx, btn));
                });
                bindVerticalLiquidScrub(dashPill, document.getElementById('corner-ind-dashboard'), handleDashPick);
            }

            if (studyPill) {
                studyPill.querySelectorAll('[data-corner-mode]').forEach((btn, idx) => {
                    btn.addEventListener('click', () => handleStudyPick(idx, btn));
                });
                bindVerticalLiquidScrub(studyPill, document.getElementById('corner-ind-study'), handleStudyPick);
            }

            if (backBtn) {
                backBtn.addEventListener('click', () => App.navigateToDashboard(false));
            }
            const cornerSearchOrb = document.getElementById('corner-search-orb');
            if (cornerSearchOrb) {
                cornerSearchOrb.addEventListener('click', (e) => {
                    e.stopPropagation();
                    setOpen(false);

                    const topNav = document.getElementById('top-nav');
                    const searchShell = document.getElementById('search-shell');
                    const searchToggle = document.getElementById('btn-search-toggle');
                    const searchInput = document.getElementById('global-search');

                    if (window.scrollY > 24) {
                        window.scrollTo(0, 0);
                    }

                    if (searchShell) {
                        App.state.searchOpen = true;
                        searchShell.classList.add('is-open');
                    }
                    if (topNav) topNav.classList.add('search-active');
                    if (searchToggle) searchToggle.setAttribute('aria-expanded', 'true');

                    // Phải gọi focus() đồng bộ ngay trong nhịp tap của user để Safari iPadOS bung bàn phím ảo
                    if (searchInput) {
                        searchInput.focus({ preventScroll: true });
                    }
                });
            }

            function revealAndSync() {
                if (!isVisibleViewport()) return;
                if (!isOpen) setOpen(true);
                else syncCornerIndicators();
            }

            App.on('view:dashboard', revealAndSync);
            App.on('view:study', revealAndSync);
            App.on('view:settings', revealAndSync);
            App.on('mode:change', revealAndSync);
        }

        // Mặc định hiện navigation bar khi vào trang (Desktop & iPad >= 721px)
        if (isVisibleViewport()) {
            requestAnimationFrame(() => setOpen(true));
        }

        window.addEventListener('resize', () => {
            applyNavSide(savedSide);
            if (!isVisibleViewport() && isOpen) setOpen(false);
            else if (isVisibleViewport() && isOpen) syncCornerIndicators();
        });
    });
})();
