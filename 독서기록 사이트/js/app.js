/* ==========================================================================
   BookDiary Main Orchestrator App (Hash-based SPA Router)
   ========================================================================== */

let currentView = 'home';

const LAST_VIEW_KEY = 'bookdiary_last_view';

const VIEW_TITLES = {
  home: '북다이어리',
  record: '독서 기록 작성',
  library: '내 기록 목록',
  goal: '독서 목표',
  quotes: '명문장 수집함',
  stats: '독서 통계'
};

const App = {
  searchModalClosing: false,
  previewBook: null,
  mainSearchQuery: '',
  detailSearchParams: null,

  init() {
    this.setupTheme();
    this.setupSidebar();
    this.registerRouter();
    this.registerModalHandlers();
    this.registerSearchModalTriggers();
    this.registerAddBookHandlers();
    this.registerGlobalEventListeners();

    Home.init();
    ReadingRecord.init();
    Library.init();
    Dashboard.init();
    Quotes.init();

    this.bootstrapRoute();

    this.checkAndNotifyAchievements(false);
    lucide.createIcons();
  },

  setupTheme() {
    const savedTheme = localStorage.getItem('bookdiary_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    this.updateThemeButtonIcons(savedTheme);

    document.getElementById('theme-toggle-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      const currentTheme = document.documentElement.getAttribute('data-theme');
      const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', newTheme);
      localStorage.setItem('bookdiary_theme', newTheme);
      this.updateThemeButtonIcons(newTheme);
      window.dispatchEvent(new CustomEvent('bookdiary-theme-changed', { detail: { theme: newTheme } }));
    });
  },

  updateThemeButtonIcons(theme) {
    const mobileThemeIcon = document.querySelector('#mobile-theme-toggle i');
    if (mobileThemeIcon) {
      mobileThemeIcon.setAttribute('data-lucide', theme === 'dark' ? 'sun' : 'moon');
      lucide.createIcons();
    }
  },

  setupSidebar() {
    const sidebar = document.getElementById('sidebar');
    const toggleBtn = document.getElementById('sidebar-toggle-btn');
    const savedCollapsed = localStorage.getItem('bookdiary_sidebar_collapsed') === 'true';

    if (savedCollapsed && sidebar) {
      sidebar.classList.add('collapsed');
      this.updateSidebarToggleIcon(true);
    }

    toggleBtn?.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      const isCollapsed = sidebar.classList.contains('collapsed');
      localStorage.setItem('bookdiary_sidebar_collapsed', isCollapsed);
      this.updateSidebarToggleIcon(isCollapsed);
    });
  },

  updateSidebarToggleIcon(isCollapsed) {
    const icon = document.getElementById('sidebar-toggle-btn')?.querySelector('i');
    if (icon) {
      icon.setAttribute('data-lucide', isCollapsed ? 'panel-left-open' : 'panel-left-close');
      lucide.createIcons();
    }
  },

  parseHash() {
    return window.location.hash.replace(/^#/, '').trim();
  },

  isValidView(viewName) {
    return Boolean(viewName && VIEW_TITLES[viewName]);
  },

  setHash(viewName) {
    const target = this.isValidView(viewName) ? viewName : 'home';
    const targetHash = target === 'home' ? '' : `#${target}`;

    if (window.location.hash === targetHash) {
      this.switchView(target);
      return;
    }

    window.location.hash = target === 'home' ? '' : target;
  },

  applyHash(viewName) {
    const target = this.isValidView(viewName) ? viewName : 'home';
    const nextHash = target === 'home' ? '' : `#${target}`;

    if (window.location.hash === nextHash) return;

    const baseUrl = `${window.location.pathname}${window.location.search}`;
    history.replaceState(null, '', target === 'home' ? baseUrl : `${baseUrl}${nextHash}`);
  },

  bootstrapRoute() {
    const hashView = this.parseHash();

    if (this.isValidView(hashView)) {
      this.switchView(hashView);
      return;
    }

    const savedView = localStorage.getItem(LAST_VIEW_KEY);
    if (this.isValidView(savedView) && savedView !== 'home') {
      this.applyHash(savedView);
      this.switchView(savedView);
      return;
    }

    if (hashView) {
      this.applyHash('home');
    }
    this.switchView('home');
  },

  handleRoute() {
    const hashView = this.parseHash();
    const viewName = this.isValidView(hashView) ? hashView : 'home';

    if (!this.isValidView(hashView) && hashView) {
      this.applyHash('home');
    }

    this.switchView(viewName);
  },

  switchView(viewName) {
    if (!this.isValidView(viewName)) viewName = 'home';

    document.querySelectorAll('.app-view').forEach(v => v.classList.remove('active'));
    document.getElementById(`view-${viewName}`)?.classList.add('active');

    document.querySelectorAll('.nav-item[data-view]').forEach(n => {
      n.classList.toggle('active', n.getAttribute('data-view') === viewName);
    });

    currentView = viewName;
    localStorage.setItem(LAST_VIEW_KEY, viewName);

    document.title = viewName === 'home'
      ? '북다이어리 - 나만의 스마트 독서 기록장'
      : `${VIEW_TITLES[viewName]} - 북다이어리`;

    this.onViewEnter(viewName);
    lucide.createIcons();
  },

  registerRouter() {
    window.addEventListener('hashchange', () => this.handleRoute());

    document.querySelector('.sidebar-nav')?.addEventListener('click', (e) => {
      const navBtn = e.target.closest('.nav-item[data-view]');
      if (!navBtn) return;
      e.preventDefault();
      this.setHash(navBtn.getAttribute('data-view'));
    });

    document.getElementById('library-new-record-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.setHash('record');
    });

    document.addEventListener('click', (e) => {
      const navTarget = e.target.closest('[data-nav]');
      if (!navTarget) return;
      e.preventDefault();
      this.setHash(navTarget.getAttribute('data-nav'));
    });
  },

  goHome() {
    this.setHash('home');
  },

  onViewEnter(viewId) {
    switch (viewId) {
      case 'home':
        Home.renderQuote();
        break;
      case 'record':
        ReadingRecord.onViewEnter();
        break;
      case 'library':
        Library.render();
        break;
      case 'goal':
        Dashboard.renderGoal();
        break;
      case 'quotes':
        Quotes.render();
        break;
      case 'stats':
        Dashboard.renderCharts();
        break;
    }
  },

  setSearchModalOrigin(core, originEl) {
    if (!core) return;

    core.classList.remove('expand-from-center', 'expand-from-sidebar');
    core.style.transformOrigin = '';

    if (originEl?.id === 'sidebar-search-btn') {
      core.classList.add('expand-from-sidebar');
      return;
    }

    core.classList.add('expand-from-center');
  },

  resetSearchModalTabs() {
    const searchModal = document.getElementById('search-modal');
    if (!searchModal) return;

    searchModal.querySelectorAll('.modal-tab-btn').forEach((btn, index) => {
      btn.classList.toggle('active', index === 0);
    });
    searchModal.querySelectorAll('.tab-content').forEach(content => {
      content.classList.toggle('active', content.id === 'tab-api-search');
    });
  },

  focusSearchInput(input) {
    if (!input) return;

    const tryFocus = (attempt = 0) => {
      input.focus({ preventScroll: true });
      if (document.activeElement !== input && attempt < 10) {
        setTimeout(() => tryFocus(attempt + 1), 60 + attempt * 50);
      }
    };

    const core = document.querySelector('#search-modal .search-modal-core');
    const onOpenEnd = (e) => {
      if (e.target !== core) return;
      core.removeEventListener('transitionend', onOpenEnd);
      tryFocus();
    };

    core?.addEventListener('transitionend', onOpenEnd);
    requestAnimationFrame(() => tryFocus());
    setTimeout(() => tryFocus(), 120);
    setTimeout(() => tryFocus(), 520);
  },

  openSearchModal(originEl, initialQuery = '') {
    const searchModal = document.getElementById('search-modal');
    if (!searchModal || this.searchModalClosing) return;

    const core = searchModal.querySelector('.search-modal-core');
    const apiInput = document.getElementById('api-search-input');
    const query = typeof initialQuery === 'string' ? initialQuery.trim() : '';

    this.resetSearchModalTabs();
    searchModal.classList.remove('hidden', 'closing');
    searchModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('search-modal-open');

    if (apiInput) apiInput.value = query;
    document.getElementById('search-results-list').innerHTML = `
      <div class="search-empty-hint">
        <i data-lucide="search"></i>
        <p>${query ? 'Enter를 눌러 검색을 시작하세요' : 'Enter를 눌러 실시간 도서 검색을 시작하세요'}</p>
      </div>
    `;
    document.getElementById('search-loading')?.classList.add('hidden');
    document.getElementById('detail-search-form')?.reset();
    document.getElementById('detail-search-results').innerHTML = `
      <div class="search-empty-hint">
        <i data-lucide="filter"></i>
        <p>제목, 저자, 발행처 또는 ISBN으로 검색하세요</p>
      </div>
    `;
    this.mainSearchQuery = '';
    this.detailSearchParams = null;
    document.getElementById('search-pagination')?.classList.add('hidden');
    document.getElementById('detail-search-pagination')?.classList.add('hidden');
    document.getElementById('detail-search-loading')?.classList.add('hidden');
    this.closeBookPreview(false);

    requestAnimationFrame(() => {
      this.setSearchModalOrigin(core, originEl);
      requestAnimationFrame(() => {
        searchModal.classList.add('active');
        this.focusSearchInput(apiInput);
        if (query) {
          this.mainSearchQuery = query;
          setTimeout(() => this.runMainSearch(1), 540);
        }
      });
    });

    lucide.createIcons();
  },

  closeSearchModal() {
    const searchModal = document.getElementById('search-modal');
    if (!searchModal || searchModal.classList.contains('hidden') || this.searchModalClosing) return;

    this.closeBookPreview(false);
    this.searchModalClosing = true;
    searchModal.classList.remove('active');
    searchModal.classList.add('closing');
    searchModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('search-modal-open');

    let finished = false;
    const finishClose = () => {
      if (finished) return;
      finished = true;
      searchModal.classList.add('hidden');
      searchModal.classList.remove('closing');
      this.searchModalClosing = false;
      this.closeBookPreview(false);
    };

    const onCloseEnd = (e) => {
      if (e.target !== searchModal.querySelector('.search-modal-core')) return;
      searchModal.removeEventListener('transitionend', onCloseEnd);
      finishClose();
    };

    searchModal.addEventListener('transitionend', onCloseEnd);
    setTimeout(finishClose, 480);
  },

  registerSearchModalTriggers() {
    document.getElementById('sidebar-search-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.openSearchModal(e.currentTarget);
    });

    const homeForm = document.getElementById('home-search-form');
    const homeInput = document.getElementById('home-search-input');

    homeForm?.addEventListener('click', (e) => {
      e.preventDefault();
      this.openSearchModal(homeInput || homeForm);
    });

    homeForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.openSearchModal(homeInput || homeForm);
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const sidebarBtn = document.getElementById('sidebar-search-btn');
        this.openSearchModal(sidebarBtn || null);
      }
    });
  },

  registerModalHandlers() {
    const searchModal = document.getElementById('search-modal');

    searchModal?.querySelectorAll('.modal-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        searchModal.querySelectorAll('.modal-tab-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const targetTab = e.currentTarget.getAttribute('data-tab');
        searchModal.querySelectorAll('.tab-content').forEach(c => {
          c.classList.toggle('active', c.id === `tab-${targetTab}`);
        });
      });
    });

    document.querySelectorAll('[data-search-close]').forEach(btn => {
      btn.addEventListener('click', () => this.closeSearchModal());
    });

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modalId = e.currentTarget.getAttribute('data-close');
        if (modalId === 'search-modal') {
          this.closeSearchModal();
          return;
        }
        const modal = document.getElementById(modalId);
        if (modal) {
          modal.classList.remove('active');
          modal.classList.add('hidden');
        }
      });
    });

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('active');
          overlay.classList.add('hidden');
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const modal = document.getElementById('search-modal');
      if (modal && modal.classList.contains('active') && !modal.classList.contains('hidden')) {
        e.preventDefault();
        const preview = document.getElementById('book-preview-panel');
        if (preview && !preview.classList.contains('hidden')) {
          this.closeBookPreview();
          return;
        }
        this.closeSearchModal();
      }
    });
  },

  renderSearchResultItems(container, results) {
    container.innerHTML = '';
    results.forEach(book => {
      const item = document.createElement('div');
      item.className = 'search-result-item';
      item.innerHTML = `
        ${BookAPI.buildCoverHtml(book.coverUrl, book.title, 'search-result-cover')}
        <div class="search-result-info">
          <div class="search-result-title">${BookAPI.escapeHtml(book.title)}</div>
          <div class="search-result-author">${BookAPI.escapeHtml(book.author)}</div>
          <div class="search-result-publisher">${BookAPI.escapeHtml(book.publisher || '출판사 정보 없음')}${book.genre ? ` · ${BookAPI.escapeHtml(book.genre)}` : ''}</div>
          ${book.description ? `<div class="search-result-desc">${BookAPI.escapeHtml(book.description)}</div>` : ''}
        </div>`;
      item.addEventListener('click', () => this.openBookPreview(book));
      container.appendChild(item);
    });
    lucide.createIcons();
  },

  renderSearchPagination(paginationEl, meta, onPageChange) {
    if (!paginationEl) return;
    paginationEl.innerHTML = '';

    if (!meta || meta.totalPages <= 1) {
      paginationEl.classList.add('hidden');
      return;
    }

    paginationEl.classList.remove('hidden');

    const info = document.createElement('p');
    info.className = 'search-pagination-info';
    info.textContent = `총 ${meta.pageableCount.toLocaleString()}건 · ${meta.page} / ${meta.totalPages}페이지`;
    paginationEl.appendChild(info);

    const btnWrap = document.createElement('div');
    btnWrap.className = 'search-pagination-btns';

    const windowSize = 7;
    let start = Math.max(1, meta.page - Math.floor(windowSize / 2));
    let end = Math.min(meta.totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);

    if (start > 1) {
      btnWrap.appendChild(this.createPageButton(1, meta.page, onPageChange));
      if (start > 2) {
        const dots = document.createElement('span');
        dots.className = 'search-pagination-dots';
        dots.textContent = '…';
        btnWrap.appendChild(dots);
      }
    }

    for (let i = start; i <= end; i++) {
      btnWrap.appendChild(this.createPageButton(i, meta.page, onPageChange));
    }

    if (end < meta.totalPages) {
      if (end < meta.totalPages - 1) {
        const dots = document.createElement('span');
        dots.className = 'search-pagination-dots';
        dots.textContent = '…';
        btnWrap.appendChild(dots);
      }
      btnWrap.appendChild(this.createPageButton(meta.totalPages, meta.page, onPageChange));
    }

    paginationEl.appendChild(btnWrap);
  },

  createPageButton(pageNum, currentPage, onPageChange) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `search-page-btn${pageNum === currentPage ? ' active' : ''}`;
    btn.textContent = String(pageNum);
    btn.addEventListener('click', () => onPageChange(pageNum));
    return btn;
  },

  async runMainSearch(page = 1) {
    const query = this.mainSearchQuery || document.getElementById('api-search-input')?.value.trim();
    const resultsContainer = document.getElementById('search-results-list');
    const paginationEl = document.getElementById('search-pagination');
    const loader = document.getElementById('search-loading');
    if (!query || !resultsContainer) return;

    this.mainSearchQuery = query;
    resultsContainer.innerHTML = '';
    paginationEl?.classList.add('hidden');
    loader?.classList.remove('hidden');

    try {
      const { books, meta } = await BookAPI.search(query, { page });
      loader?.classList.add('hidden');

      if (books.length === 0) {
        resultsContainer.innerHTML = `<div class="empty-state"><i data-lucide="book-dashed"></i><p>검색 결과가 존재하지 않습니다.</p></div>`;
        lucide.createIcons();
        return;
      }

      this.renderSearchResultItems(resultsContainer, books);
      this.renderSearchPagination(paginationEl, meta, (nextPage) => this.runMainSearch(nextPage));
      resultsContainer.closest('.search-results-panel')?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error(err);
      loader?.classList.add('hidden');
      resultsContainer.innerHTML = `<div class="empty-state"><i data-lucide="alert-circle"></i><p>도서 검색 중 오류가 발생했습니다.</p></div>`;
      lucide.createIcons();
    }
  },

  async runDetailSearch(page = 1) {
    const params = this.detailSearchParams;
    const detailResults = document.getElementById('detail-search-results');
    const paginationEl = document.getElementById('detail-search-pagination');
    const detailLoader = document.getElementById('detail-search-loading');
    if (!params || !detailResults) return;

    detailResults.innerHTML = '';
    paginationEl?.classList.add('hidden');
    detailLoader?.classList.remove('hidden');

    try {
      const { books, meta } = await BookAPI.searchDetailed(params, { page });
      detailLoader?.classList.add('hidden');

      if (books.length === 0) {
        detailResults.innerHTML = `<div class="empty-state"><i data-lucide="book-dashed"></i><p>검색 결과가 없습니다.</p></div>`;
        lucide.createIcons();
        return;
      }

      this.renderSearchResultItems(detailResults, books);
      this.renderSearchPagination(paginationEl, meta, (nextPage) => this.runDetailSearch(nextPage));
      detailResults.closest('.search-results-panel')?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error(err);
      detailLoader?.classList.add('hidden');
      detailResults.innerHTML = `<div class="empty-state"><i data-lucide="alert-circle"></i><p>상세 검색 중 오류가 발생했습니다.</p></div>`;
      lucide.createIcons();
    }
  },

  openBookPreview(book) {
    this.previewBook = book;
    const panel = document.getElementById('book-preview-panel');
    const main = document.getElementById('search-modal-main');
    if (!panel) return;

    this.renderBookPreviewContent(book);
    main?.classList.add('is-hidden');

    panel.classList.remove('hidden', 'closing');
    panel.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => panel.classList.add('active'));
    });
    lucide.createIcons();
  },

  renderBookPreviewContent(book) {
    document.getElementById('book-preview-title').textContent = book.title;
    document.getElementById('book-preview-meta').textContent =
      [book.author, book.publisher].filter(Boolean).join(' · ');

    const coverEl = document.getElementById('book-preview-cover');
    coverEl.innerHTML = book.coverUrl
      ? `<img src="${book.coverUrl}" alt="${BookAPI.escapeHtml(book.title)}" class="book-preview-cover">`
      : `<div class="book-preview-cover-fallback"><i data-lucide="book"></i></div>`;

    const details = [];
    if (book.genre) details.push(['장르', book.genre]);
    if (book.category) details.push(['분류', book.category]);
    if (book.isbn) details.push(['ISBN', book.isbn]);
    if (book.publishedDate) details.push(['출간일', book.publishedDate]);
    if (book.totalPages) details.push(['페이지', `${book.totalPages}p`]);
    if (book.price) details.push(['정가', `${Number(book.price).toLocaleString()}원`]);

    document.getElementById('book-preview-details').innerHTML = details.length
      ? details.map(([label, val]) =>
          `<div class="book-preview-detail-row"><dt>${label}</dt><dd>${BookAPI.escapeHtml(String(val))}</dd></div>`
        ).join('')
      : '<div class="book-preview-detail-row"><dt>정보</dt><dd>상세 정보 없음</dd></div>';

    document.getElementById('book-preview-desc').textContent =
      book.fullDescription || book.description || '소개 정보가 없습니다.';

    this.updatePreviewAddButton();
  },

  updatePreviewAddButton() {
    const addBtn = document.getElementById('book-preview-add-btn');
    if (!addBtn || !this.previewBook) return;

    const exists = Storage.getBooks().some(b =>
      b.title === this.previewBook.title && b.author === this.previewBook.author
    );
    addBtn.disabled = exists;
    const label = addBtn.querySelector('span');
    if (label) label.textContent = exists ? '이미 서재에 있음' : '서재에 담기';
  },

  closeBookPreview(animate = true) {
    const panel = document.getElementById('book-preview-panel');
    const main = document.getElementById('search-modal-main');
    if (!panel || panel.classList.contains('hidden')) {
      this.previewBook = null;
      return;
    }

    const finish = () => {
      panel.classList.add('hidden');
      panel.classList.remove('active', 'closing');
      panel.setAttribute('aria-hidden', 'true');
      main?.classList.remove('is-hidden');
      this.previewBook = null;
    };

    if (animate) {
      panel.classList.remove('active');
      panel.classList.add('closing');
      setTimeout(finish, 360);
    } else {
      finish();
    }
  },

  addPreviewBookToLibrary() {
    if (!this.previewBook) return;

    const book = this.previewBook;
    const exists = Storage.getBooks().some(b => b.title === book.title && b.author === book.author);
    if (exists) {
      this.showToast('warning', '이미 등록됨', '이 책은 이미 서재에 있습니다.');
      this.updatePreviewAddButton();
      return;
    }

    const addedBook = Storage.addBook({
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      genre: book.genre,
      coverUrl: book.coverUrl,
      description: book.fullDescription || book.description,
      totalPages: book.totalPages,
      status: 'reading',
      currentPage: 0
    });

    this.updatePreviewAddButton();
    this.showToast('success', '서재에 담았습니다', `"${addedBook.title}"이(가) 내 서재에 추가되었습니다.`);
  },

  registerAddBookHandlers() {
    document.getElementById('book-search-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const query = document.getElementById('api-search-input')?.value.trim();
      if (!query) return;
      this.mainSearchQuery = query;
      this.runMainSearch(1);
    });

    document.getElementById('detail-search-form')?.addEventListener('submit', (e) => {
      e.preventDefault();

      const title = document.getElementById('detail-search-title')?.value || '';
      const author = document.getElementById('detail-search-author')?.value || '';
      const publisher = document.getElementById('detail-search-publisher')?.value || '';
      const isbn = document.getElementById('detail-search-isbn')?.value || '';

      if (!title.trim() && !author.trim() && !publisher.trim() && !isbn.trim()) {
        this.showToast('warning', '입력 필요', '제목, 저자, 발행처, ISBN 중 하나 이상 입력해 주세요.');
        return;
      }

      this.detailSearchParams = { title, author, publisher, isbn };
      this.runDetailSearch(1);
    });

    document.getElementById('book-preview-back-btn')?.addEventListener('click', () => {
      this.closeBookPreview();
    });

    document.getElementById('book-preview-add-btn')?.addEventListener('click', () => {
      this.addPreviewBookToLibrary();
    });
  },

  checkAndNotifyAchievements(shouldNotify = true) {
    const books = Storage.getBooks();
    const quotes = Storage.getQuotes();
    const goals = Storage.getGoals();
    const unlockedIds = Storage.getUnlockedBadges().map(b => b.id);
    checkAchievements(books, quotes, goals, unlockedIds).forEach(badge => {
      Storage.unlockBadge(badge.id);
      if (shouldNotify) {
        if (typeof confetti === 'function') confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
        this.showToast('badge', '새로운 도전과제 달성!', `배지 [${badge.name}]을(를) 획득하셨습니다!`);
      }
    });
  },

  showToast(type, title, message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const icons = { success: 'check-circle-2', danger: 'alert-triangle', warning: 'help-circle', badge: 'award' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-icon"><i data-lucide="${icons[type] || 'info'}"></i></div>
      <div class="toast-body">
        ${title ? `<span class="toast-title">${title}</span>` : ''}
        ${message ? `<span class="toast-msg">${message}</span>` : ''}
      </div>`;
    container.appendChild(toast);
    lucide.createIcons();
    setTimeout(() => toast.classList.add('show'), 50);
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  },

  registerGlobalEventListeners() {
    window.addEventListener('bookdiary-toast', (e) => {
      const { type, title, message } = e.detail;
      this.showToast(type, title, message);
    });

    window.addEventListener('bookdiary-open-detail', (e) => {
      Library.openDetailModal(e.detail.id);
    });

    window.addEventListener('bookdiary-navigate', (e) => {
      this.setHash(e.detail.view);
    });

    window.addEventListener('bookdiary-data-changed', () => {
      this.checkAndNotifyAchievements(true);
      if (currentView === 'goal') Dashboard.renderGoal();
      if (currentView === 'stats') Dashboard.renderCharts();
      if (currentView === 'library') Library.render();
    });
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
window.App = App;
