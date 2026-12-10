/**
 * LEXICON — Desktop Mode UI/UX Controller
 * Chỉ quản lý tương tác giao diện Desktop (> 720px):
 * - Thanh Find kính lúp mở rộng trên navbar phải
 * - Apple Segmented Control trượt ngang trên Study Header
 * - Điều hướng header (#btn-back, #brand-title) & phím tắt bàn phím
 */

(function initDesktopUI() {
    const mobileMQ = window.matchMedia('(max-width: 720px)');
    const isDesktop = () => !mobileMQ.matches;

    document.addEventListener('DOMContentLoaded', () => {
        const App = window.LexiconApp;
        if (!App) return;

        const topNav = document.getElementById('top-nav');
        const searchShell = document.getElementById('search-shell');
        const searchToggle = document.getElementById('btn-search-toggle');
        const searchClose = document.getElementById('btn-search-close');
        const searchInput = document.getElementById('global-search');
        const backBtn = document.getElementById('btn-back');
        const brandTitle = document.getElementById('brand-title');
        const desktopIndicator = document.getElementById('segment-indicator');

        /* ---------- Desktop Expandable Find Bar ---------- */
        function openDesktopSearch() {
            App.state.searchOpen = true;
            searchShell.classList.add('is-open');
            topNav.classList.add('search-active');
            searchToggle.setAttribute('aria-expanded', 'true');
            // Focus đồng bộ ngay trong user gesture để Safari iPadOS bật bàn phím ảo
            searchInput.focus({ preventScroll: true });
        }

        function closeDesktopSearch(clearQuery = true) {
            App.state.searchOpen = false;
            searchShell.classList.remove('is-open');
            topNav.classList.remove('search-active');
            searchToggle.setAttribute('aria-expanded', 'false');
            searchInput.blur();

            if (clearQuery && searchInput.value !== '') {
                searchInput.value = '';
                App.handleGlobalSearch('');
            }
        }

        App.on('search:close', ({ clearQuery } = {}) => {
            if (isDesktop()) closeDesktopSearch(clearQuery !== false);
        });

        searchToggle.addEventListener('click', () => {
            if (!isDesktop()) return;
            if (App.state.searchOpen) {
                closeDesktopSearch(true);
            } else {
                openDesktopSearch();
            }
        });

        searchClose.addEventListener('click', () => {
            if (!isDesktop()) return;
            if (searchInput.value !== '') {
                searchInput.value = '';
                App.handleGlobalSearch('');
                searchInput.focus();
            } else {
                closeDesktopSearch(false);
            }
        });

        document.addEventListener('click', (e) => {
            if (!isDesktop() || !App.state.searchOpen) return;
            if (e.target.closest('#search-anchor') || e.target.closest('#corner-search-orb')) return;
            if (!searchInput.value.trim()) {
                closeDesktopSearch(false);
            }
        });

        /* ---------- Desktop Navigation & Segmented Control ---------- */
        backBtn.addEventListener('click', () => {
            if (!isDesktop()) return;
            App.navigateToDashboard(false);
        });

        const goHomeDesktop = () => {
            if (!isDesktop()) return;
            if (App.state.activeBoxKey || App.state.settingsOpen) App.navigateToDashboard(false);
            else window.scrollTo({ top: 0, behavior: 'smooth' });
        };

        brandTitle.addEventListener('click', goHomeDesktop);
        brandTitle.addEventListener('keydown', (e) => {
            if (!isDesktop()) return;
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                goHomeDesktop();
            }
        });

        document.querySelectorAll('.segment-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                App.switchStudyMode(btn.dataset.mode);
            });
        });

        App.on('mode:change', ({ mode, index }) => {
            if (desktopIndicator) {
                desktopIndicator.style.transform = `translateX(${index * 100}%)`;
            }
            document.querySelectorAll('.segment-btn').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.mode === mode);
            });
        });

        /* ---------- Desktop Keyboard Shortcuts ---------- */
        document.addEventListener('keydown', (e) => {
            if (!isDesktop()) return;
            const isTyping = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA';

            if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !isTyping)) {
                e.preventDefault();
                openDesktopSearch();
                return;
            }

            if (e.key === 'Escape' && App.state.searchOpen) {
                e.preventDefault();
                closeDesktopSearch(true);
                return;
            }

            if (!App.state.activeBoxKey || App.state.studyMode !== 'flashcard' || isTyping || e.defaultPrevented) return;

            const isInteractive = Boolean(e.target.closest('button, a, input, textarea, select'));
            if (e.code === 'Space' && !isInteractive) {
                e.preventDefault();
                App.flipFlashcard();
            } else if (e.code === 'ArrowRight') {
                e.preventDefault();
                App.stepFlashcard(1);
            } else if (e.code === 'ArrowLeft') {
                e.preventDefault();
                App.stepFlashcard(-1);
            } else if (e.key === '1' && !isInteractive) {
                App.markCurrentFlashcard('review');
            } else if (e.key === '2' && !isInteractive) {
                App.markCurrentFlashcard('mastered');
            }
        });
    });
})();
