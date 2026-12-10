/**
 * LEXICON — Mobile Mode UI/UX Controller
 * Chỉ quản lý tương tác giao diện Mobile (<= 720px):
 * - Nút Find cố định bên trái trượt mở rộng mượt từ TRÁI -> PHẢI
 * - Apple iOS 27 Liquid Glass Floating Navigator:
 *   + Hiệu ứng trượt đàn hồi khi active trên cả Dashboard Dock & Study Dock
 *   + Thấu kính Liquid Glass phóng to vượt viền khi nhấn chuyển tab hoặc kéo ngón tay trực tiếp
 *   + Phóng to quang học nút bên dưới khi thấu kính trượt qua
 * - Vuốt trái/phải đổi thẻ Flashcard trên màn hình cảm ứng
 */

(function initMobileUI() {
    const mobileMQ = window.matchMedia('(max-width: 720px)');
    const isMobile = () => mobileMQ.matches;

    /**
     * Bộ điều khiển thấu kính Liquid Glass kiểu iOS 27 cho từng thanh Pill Dock
     */
    class LiquidGlassDock {
        constructor(pillEl, indicatorEl, onSelect) {
            this.pill = pillEl;
            this.indicator = indicatorEl;
            this.tabs = Array.from(pillEl.querySelectorAll('.mobile-dock-tab'));
            this.onSelect = onSelect;
            this.activeIndex = Math.max(
                0,
                this.tabs.findIndex((t) => t.classList.contains('active'))
            );
            this.magnifyTimer = null;
            this.dragging = false;
            this.pointerId = null;
            this.startX = 0;
            this.lastX = 0;
            this.lastTime = 0;
            this.hoveredIndex = this.activeIndex;
            this.didScrub = false;

            this.bindEvents();
        }

        getTabMetrics(index) {
            const tab = this.tabs[index];
            if (!tab) return { x: 4, w: 0 };
            return { x: tab.offsetLeft, w: tab.offsetWidth };
        }

        setIndicatorVars(x, w, sx = 1, sy = 1) {
            this.indicator.style.setProperty('--ind-x', `${x}px`);
            this.indicator.style.setProperty('--ind-w', `${w}px`);
            this.indicator.style.setProperty('--ind-sx', String(sx));
            this.indicator.style.setProperty('--ind-sy', String(sy));
        }

        clearLensHighlight() {
            this.tabs.forEach((t) => t.classList.remove('is-lensed'));
        }

        setLensHighlight(index) {
            this.tabs.forEach((t, i) => t.classList.toggle('is-lensed', i === index));
        }

        syncLayout(instant = true) {
            if (!isMobile() || this.pill.offsetWidth === 0) return;
            const { x, w } = this.getTabMetrics(this.activeIndex);
            if (instant) {
                this.indicator.classList.add('is-dragging');
                this.setIndicatorVars(x, w, 1, 1);
                // Force reflow để khôi phục transition cho lần tương tác kế tiếp
                void this.indicator.offsetWidth;
                this.indicator.classList.remove('is-dragging');
            } else {
                this.setIndicatorVars(x, w, 1, 1);
            }
        }

        setActiveIndex(index, animateMagnify = true) {
            if (index < 0 || index >= this.tabs.length) return;
            const changed = index !== this.activeIndex;
            this.activeIndex = index;

            this.tabs.forEach((tab, i) => {
                tab.classList.toggle('active', i === index);
            });

            if (!isMobile() || this.pill.offsetWidth === 0) return;
            const { x, w } = this.getTabMetrics(index);

            clearTimeout(this.magnifyTimer);

            if (animateMagnify) {
                // Bước 1: Bung thấu kính Liquid Glass phóng to khi trượt sang nút đích
                this.indicator.classList.remove('is-dragging');
                this.indicator.classList.add('is-magnifying');
                this.setLensHighlight(index);
                this.setIndicatorVars(x, w, changed ? 1.18 : 1.12, 1.28);

                // Bước 2: Đàn hồi nhẹ thu về ôm khít nút active kiểu iOS 27
                this.magnifyTimer = setTimeout(() => {
                    this.setIndicatorVars(x, w, 1, 1);
                    this.indicator.classList.remove('is-magnifying');
                    this.clearLensHighlight();
                }, changed ? 290 : 200);
            } else {
                this.indicator.classList.remove('is-magnifying', 'is-dragging');
                this.clearLensHighlight();
                this.setIndicatorVars(x, w, 1, 1);
            }
        }

        findNearestTabIndex(clientX) {
            const rect = this.pill.getBoundingClientRect();
            const relX = clientX - rect.left;
            let bestIdx = 0;
            let bestDist = Infinity;

            this.tabs.forEach((tab, idx) => {
                const center = tab.offsetLeft + tab.offsetWidth / 2;
                const dist = Math.abs(relX - center);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestIdx = idx;
                }
            });
            return bestIdx;
        }

        bindEvents() {
            this.pill.addEventListener('pointerdown', (e) => {
                if (!isMobile() || e.button > 0) return;
                const tab = e.target.closest('.mobile-dock-tab');
                if (!tab) return;

                clearTimeout(this.magnifyTimer);
                this.dragging = true;
                this.didScrub = false;
                this.pointerId = e.pointerId;
                this.startX = e.clientX;
                this.lastX = e.clientX;
                this.lastTime = performance.now();

                const touchedIndex = this.tabs.indexOf(tab);
                this.hoveredIndex = touchedIndex >= 0 ? touchedIndex : this.activeIndex;

                try {
                    this.pill.setPointerCapture(e.pointerId);
                } catch {
                    // Bỏ qua nếu trình duyệt không hỗ trợ capture
                }

                // Ngay khi chạm giữ: thấu kính Liquid Glass phóng to lên ôm lấy nút đang chạm
                const { x, w } = this.getTabMetrics(this.hoveredIndex);
                this.indicator.classList.remove('is-dragging');
                this.indicator.classList.add('is-magnifying');
                this.setLensHighlight(this.hoveredIndex);
                this.setIndicatorVars(x, w, 1.15, 1.28);
            });

            this.pill.addEventListener('pointermove', (e) => {
                if (!this.dragging || e.pointerId !== this.pointerId) return;

                const deltaStart = Math.abs(e.clientX - this.startX);
                if (deltaStart > 6) this.didScrub = true;
                if (!this.didScrub) return;

                const now = performance.now();
                const dt = Math.max(1, now - this.lastTime);
                const velocity = (e.clientX - this.lastX) / dt; // px/ms
                this.lastX = e.clientX;
                this.lastTime = now;

                const rect = this.pill.getBoundingClientRect();
                const tabWidth = this.tabs[0] ? this.tabs[0].offsetWidth : rect.width / this.tabs.length;
                const minX = 4;
                const maxX = Math.max(minX, rect.width - tabWidth - 4);
                const rawX = e.clientX - rect.left - tabWidth / 2;
                const clampedX = Math.max(minX, Math.min(maxX, rawX));

                // Độ kéo giãn đàn hồi theo vận tốc trượt ngón tay (Liquid Stretch)
                const stretchX = Math.min(1.3, 1.15 + Math.abs(velocity) * 0.16);
                const stretchY = Math.max(1.2, 1.3 - Math.abs(velocity) * 0.06);

                this.indicator.classList.add('is-dragging', 'is-magnifying');
                this.setIndicatorVars(clampedX, tabWidth, stretchX, stretchY);

                const nearest = this.findNearestTabIndex(e.clientX);
                if (nearest !== this.hoveredIndex) {
                    this.hoveredIndex = nearest;
                    this.setLensHighlight(nearest);
                }
            });

            const finishPointer = (e) => {
                if (!this.dragging || e.pointerId !== this.pointerId) return;
                this.dragging = false;

                try {
                    this.pill.releasePointerCapture(e.pointerId);
                } catch {
                    // Bỏ qua
                }

                const targetIndex = this.didScrub
                    ? this.findNearestTabIndex(e.clientX)
                    : this.hoveredIndex;

                this.indicator.classList.remove('is-dragging');
                this.setActiveIndex(targetIndex, true);

                const targetTab = this.tabs[targetIndex];
                if (targetTab && this.onSelect) {
                    this.onSelect(targetTab, targetIndex);
                }
            };

            this.pill.addEventListener('pointerup', finishPointer);
            this.pill.addEventListener('pointercancel', (e) => {
                if (!this.dragging || e.pointerId !== this.pointerId) return;
                this.dragging = false;
                this.indicator.classList.remove('is-dragging', 'is-magnifying');
                this.clearLensHighlight();
                this.syncLayout(false);
            });

            // Hỗ trợ bàn phím / thiết bị trợ năng cho tab trên mobile
            this.tabs.forEach((tab, idx) => {
                tab.addEventListener('keydown', (e) => {
                    if (!isMobile()) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        this.setActiveIndex(idx, true);
                        if (this.onSelect) this.onSelect(tab, idx);
                    }
                });
            });
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const App = window.LexiconApp;
        if (!App) return;

        const topNav = document.getElementById('top-nav');
        const searchShell = document.getElementById('search-shell');
        const searchToggle = document.getElementById('btn-search-toggle');
        const searchClose = document.getElementById('btn-search-close');
        const searchInput = document.getElementById('global-search');
        const brandTitle = document.getElementById('brand-title');

        const dashDockGroup = document.getElementById('mobile-dock-dashboard');
        const studyDockGroup = document.getElementById('mobile-dock-study');
        const dashPill = document.getElementById('mobile-pill-dashboard');
        const dashIndicator = document.getElementById('mobile-dashboard-indicator');
        const studyPill = document.getElementById('mobile-pill-study');
        const studyIndicator = document.getElementById('mobile-segment-indicator');

        /* ---------- Mobile Left -> Right Expanding Find Bar ---------- */
        function openMobileSearch() {
            App.state.searchOpen = true;
            topNav.classList.add('search-active');
            searchShell.classList.add('is-open');
            searchToggle.setAttribute('aria-expanded', 'true');

            requestAnimationFrame(() => {
                searchInput.focus();
            });
        }

        function closeMobileSearch(clearQuery = true) {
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
            if (isMobile()) closeMobileSearch(clearQuery !== false);
        });

        searchToggle.addEventListener('click', () => {
            if (!isMobile()) return;
            if (App.state.searchOpen) {
                closeMobileSearch(true);
            } else {
                openMobileSearch();
            }
        });

        searchClose.addEventListener('click', () => {
            if (!isMobile()) return;
            if (searchInput.value !== '') {
                searchInput.value = '';
                App.handleGlobalSearch('');
                searchInput.focus();
            } else {
                closeMobileSearch(false);
            }
        });

        // Chạm ra ngoài vùng Find khi ô trống -> trượt gọn từ phải về lại icon kính lúp bên trái
        document.addEventListener('click', (e) => {
            if (!isMobile() || !App.state.searchOpen) return;
            if (
                e.target.closest('#search-anchor') ||
                e.target.closest('#mobile-dock-search') ||
                e.target.closest('#mobile-dock-search-study')
            ) {
                return;
            }
            if (!searchInput.value.trim()) {
                closeMobileSearch(false);
            }
        });

        brandTitle.addEventListener('click', () => {
            if (!isMobile()) return;
            if (App.state.activeBoxKey || App.state.settingsOpen) App.navigateToDashboard(false);
            else window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        /* ---------- Apple iOS 27 Liquid Glass Floating Docks ---------- */
        let latestOpenTimer = null;

        const dashboardDock = new LiquidGlassDock(dashPill, dashIndicator, (tab) => {
            const target = tab.dataset.mobileNav;
            clearTimeout(latestOpenTimer);

            if (target === 'home') {
                if (App.state.settingsOpen) {
                    App.navigateToDashboard(false);
                } else {
                    closeMobileSearch(true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
            } else if (target === 'latest') {
                if (App.state.boxes.length > 0) {
                    // Cho hiệu ứng trượt phóng to Liquid Glass hoàn tất nhịp trượt trước khi mở Box
                    latestOpenTimer = setTimeout(() => {
                        App.openStudyBox(App.state.boxes[0].dateKey);
                    }, 220);
                } else {
                    App.showToast('No vocabulary box available to study.');
                    latestOpenTimer = setTimeout(() => {
                        dashboardDock.setActiveIndex(App.state.settingsOpen ? 2 : 0, true);
                    }, 240);
                }
            } else if (target === 'settings') {
                App.openSettings();
            }
        });

        const studyDock = new LiquidGlassDock(studyPill, studyIndicator, (tab) => {
            const mode = tab.dataset.mode;
            if (mode && mode !== App.state.studyMode) {
                App.switchStudyMode(mode);
            }
        });

        function syncDockVisibility() {
            const inStudy = Boolean(App.state.activeBoxKey);
            dashDockGroup.classList.toggle('hidden', inStudy);
            studyDockGroup.classList.toggle('hidden', !inStudy);

            if (isMobile()) {
                requestAnimationFrame(() => {
                    if (inStudy) studyDock.syncLayout(true);
                    else dashboardDock.syncLayout(true);
                });
            }
        }

        App.on('view:study', () => {
            syncDockVisibility();
        });

        App.on('view:dashboard', () => {
            dashboardDock.setActiveIndex(0, false);
            syncDockVisibility();
        });

        App.on('view:settings', () => {
            if (dashboardDock.activeIndex !== 2) {
                dashboardDock.setActiveIndex(2, false);
            }
            syncDockVisibility();
        });

        App.on('mode:change', ({ index }) => {
            if (studyDock.activeIndex !== index) {
                studyDock.setActiveIndex(index, isMobile());
            }
        });

        // Nút orb Back & orb Search ở Floating Dock
        document.getElementById('mobile-dock-back').addEventListener('click', () => {
            if (!isMobile()) return;
            App.navigateToDashboard(false);
        });

        const triggerMobileFind = () => {
            if (!isMobile()) return;
            if (App.state.searchOpen) {
                closeMobileSearch(true);
            } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
                openMobileSearch();
            }
        };

        document.getElementById('mobile-dock-search').addEventListener('click', triggerMobileFind);
        document.getElementById('mobile-dock-search-study').addEventListener('click', triggerMobileFind);

        /* ---------- Mobile Home Orb: Nhấn giữ hiện 3 bong bóng Gooey (#460) ---------- */
        const homeWrap = document.getElementById('home-orb-wrap');
        const homeBtn = document.getElementById('mobile-dock-home');
        const homeLayer = document.getElementById('home-goo-layer');

        if (homeWrap && homeBtn && homeLayer) {
            const homeBlobs = Array.from(homeWrap.querySelectorAll('.home-goo-bb:not(.is-fab)'));
            const homeFabBlob = homeWrap.querySelector('.home-goo-bb.is-fab');
            const homeActs = Array.from(homeWrap.querySelectorAll('.home-goo-a'));
            const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const R = 92;
            const angles = [-94, -63, -32]; // Bung lên cao hơn thanh dock để không bị đè

            angles.forEach((deg, i) => {
                if (!homeActs[i]) return;
                const rad = (deg * Math.PI) / 180;
                homeActs[i].dataset.x = `${(Math.cos(rad) * R).toFixed(1)}px`;
                homeActs[i].dataset.y = `${(Math.sin(rad) * R).toFixed(1)}px`;
            });

            let gooOpen = false;
            let holdTimer = 0;
            let openedByHold = false;
            let suppressNextClick = false;
            let hoveredActIdx = -1;

            const setGooFilter = () => {
                // Giữ nguyên bề mặt kính lỏng trong suốt (không dùng SVG feColorMatrix làm đục kính)
                homeLayer.style.filter = '';
            };

            const squishFab = (k) => {
                if (rm || !homeFabBlob || !homeFabBlob.animate) return;
                homeFabBlob.animate(
                    [
                        { transform: 'scale(1)' },
                        { transform: `scale(${k})`, offset: 0.3 },
                        { transform: 'scale(1.06)', offset: 0.65 },
                        { transform: 'scale(1)' },
                    ],
                    { duration: 520, easing: 'ease-out' }
                );
            };

            const setHomeGooOpen = (open) => {
                if (gooOpen === open) return;
                gooOpen = open;
                setGooFilter(open);
                homeWrap.classList.toggle('is-open', open);
                homeBtn.setAttribute('aria-expanded', open ? 'true' : 'false');

                homeBlobs.forEach((bb, i) => {
                    const tx = open && homeActs[i] ? homeActs[i].dataset.x : '0px';
                    const ty = open && homeActs[i] ? homeActs[i].dataset.y : '0px';
                    bb.style.setProperty('--htx', tx);
                    bb.style.setProperty('--hty', ty);
                    bb.classList.remove('is-hov');
                });

                homeActs.forEach((a) => {
                    a.style.setProperty('--htx', open ? a.dataset.x : '0px');
                    a.style.setProperty('--hty', open ? a.dataset.y : '0px');
                    a.tabIndex = open ? 0 : -1;
                });

                hoveredActIdx = -1;
                squishFab(open ? 0.86 : 0.92);
            };

            const findHoveredAct = (clientX, clientY) => {
                for (let i = 0; i < homeActs.length; i++) {
                    const rect = homeActs[i].getBoundingClientRect();
                    const cx = rect.left + rect.width / 2;
                    const cy = rect.top + rect.height / 2;
                    if (Math.hypot(clientX - cx, clientY - cy) <= 32) return i;
                }
                return -1;
            };

            homeBtn.addEventListener('contextmenu', (e) => e.preventDefault());

            homeBtn.addEventListener('pointerdown', (e) => {
                if (!isMobile() || e.button > 0) return;
                clearTimeout(holdTimer);
                openedByHold = false;
                suppressNextClick = false;

                holdTimer = setTimeout(() => {
                    openedByHold = true;
                    suppressNextClick = true;
                    setHomeGooOpen(true);
                }, 340);
            });

            window.addEventListener(
                'pointermove',
                (e) => {
                    if (!openedByHold || !gooOpen) return;
                    const idx = findHoveredAct(e.clientX, e.clientY);
                    if (idx !== hoveredActIdx) {
                        hoveredActIdx = idx;
                        homeBlobs.forEach((bb, k) => bb.classList.toggle('is-hov', k === idx));
                    }
                },
                { passive: true }
            );

            window.addEventListener('pointerup', (e) => {
                clearTimeout(holdTimer);
                if (!openedByHold) return;
                openedByHold = false;

                const idx = findHoveredAct(e.clientX, e.clientY);
                if (idx >= 0 && homeActs[idx]) {
                    const href = homeActs[idx].getAttribute('href');
                    setHomeGooOpen(false);
                    if (href) window.location.href = href;
                }
            });

            window.addEventListener('pointercancel', () => {
                clearTimeout(holdTimer);
                openedByHold = false;
            });

            homeBtn.addEventListener('click', (e) => {
                if (!isMobile()) return;
                if (suppressNextClick) {
                    e.preventDefault();
                    suppressNextClick = false;
                    return;
                }
                if (gooOpen) {
                    e.preventDefault();
                    setHomeGooOpen(false);
                }
            });

            homeActs.forEach((a, i) => {
                a.addEventListener('pointerenter', () => {
                    if (gooOpen && homeBlobs[i]) homeBlobs[i].classList.add('is-hov');
                });
                a.addEventListener('pointerleave', () => {
                    if (homeBlobs[i]) homeBlobs[i].classList.remove('is-hov');
                });
            });

            document.addEventListener('pointerdown', (e) => {
                if (gooOpen && !homeWrap.contains(e.target)) {
                    setHomeGooOpen(false);
                }
            });

            document.addEventListener('keydown', (e) => {
                if (gooOpen && e.key === 'Escape') {
                    e.preventDefault();
                    setHomeGooOpen(false);
                    homeBtn.focus({ preventScroll: true });
                }
            });
        }

        /* ---------- Mobile Touch Swipe cho Flashcard (trượt theo tay + Next/Prev) ---------- */
        const fcArea = document.getElementById('flashcard-click-area');
        if (fcArea) {
            let touchStartX = 0;
            let touchStartY = 0;
            let currentDx = 0;
            let isSwipingCard = false;

            fcArea.addEventListener(
                'touchstart',
                (e) => {
                    if (!isMobile() || e.touches.length !== 1) return;
                    touchStartX = e.touches[0].clientX;
                    touchStartY = e.touches[0].clientY;
                    currentDx = 0;
                    isSwipingCard = false;
                    fcArea.style.transition = 'none';
                },
                { passive: true }
            );

            fcArea.addEventListener(
                'touchmove',
                (e) => {
                    if (!isMobile() || e.touches.length !== 1) return;
                    const dx = e.touches[0].clientX - touchStartX;
                    const dy = e.touches[0].clientY - touchStartY;

                    if (!isSwipingCard && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
                        isSwipingCard = true;
                    }

                    if (isSwipingCard) {
                        currentDx = dx;
                        const offset = dx * 0.42;
                        const tilt = Math.max(-4, Math.min(4, dx * 0.02));
                        fcArea.style.transform = `translate3d(${offset}px, 0, 0) rotate(${tilt}deg)`;
                    }
                },
                { passive: true }
            );

            const resetCardTransform = () => {
                fcArea.style.transition = 'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)';
                fcArea.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
            };

            fcArea.addEventListener(
                'touchend',
                () => {
                    if (!isMobile()) return;
                    if (isSwipingCard && Math.abs(currentDx) > 40) {
                        fcArea.dataset.swipeHandled = '1';
                        const goNext = currentDx < 0;
                        resetCardTransform();
                        App.stepFlashcard(goNext ? 1 : -1);
                    } else {
                        resetCardTransform();
                    }
                    isSwipingCard = false;
                    currentDx = 0;
                },
                { passive: true }
            );

            fcArea.addEventListener('touchcancel', () => {
                isSwipingCard = false;
                currentDx = 0;
                resetCardTransform();
            });
        }

        /* ---------- Đồng bộ kích thước khi xoay màn hình / đổi Viewport ---------- */
        const syncAllMobileDocks = () => {
            if (!isMobile()) return;
            requestAnimationFrame(() => {
                dashboardDock.syncLayout(true);
                studyDock.syncLayout(true);
            });
        };

        window.addEventListener('resize', syncAllMobileDocks);
        if (mobileMQ.addEventListener) {
            mobileMQ.addEventListener('change', syncAllMobileDocks);
        }

        // Khởi tạo vị trí thấu kính ban đầu cho Mobile Mode
        syncDockVisibility();
        syncAllMobileDocks();
    });
})();
