/* ==========================================================================
   BookDiary Library Management & Details Modal Module
   ========================================================================== */

let currentFilter = 'all';
let currentViewMode = 'grid';
let currentSort = 'newest';
let activeDetailBookId = null;

const Library = {
  init() {
    this.registerEventListeners();
    this.render();
  },

  registerEventListeners() {
    // Filter click events
    const filterButtons = document.querySelectorAll('.filter-btn');
    filterButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const button = e.currentTarget;
        filterButtons.forEach(b => b.classList.remove('active'));
        button.classList.add('active');
        currentFilter = button.getAttribute('data-filter');
        this.render();
      });
    });

    // View mode toggle
    const gridBtn = document.getElementById('view-grid-btn');
    const listBtn = document.getElementById('view-list-btn');

    if (gridBtn && listBtn) {
      gridBtn.addEventListener('click', () => {
        gridBtn.classList.add('active');
        listBtn.classList.remove('active');
        currentViewMode = 'grid';
        this.render();
      });

      listBtn.addEventListener('click', () => {
        listBtn.classList.add('active');
        gridBtn.classList.remove('active');
        currentViewMode = 'list';
        this.render();
      });
    }

    // Live search input in library
    const searchInput = document.getElementById('library-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        this.render();
      });
    }

    const sortSelect = document.getElementById('library-sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        currentSort = e.target.value;
        this.render();
      });
    }

    // Listen to global storage change event
    window.addEventListener('bookdiary-data-changed', (e) => {
      if (e.detail.key === 'bookdiary_books') {
        this.render();
        // Re-render open details modal if its book was updated
        if (activeDetailBookId) {
          const updatedBook = Storage.getBookById(activeDetailBookId);
          if (updatedBook) {
            this.renderDetailModal(updatedBook);
          } else {
            this.closeDetailModal();
          }
        }
      }
    });

    // Bulk delete event listener
    const deleteSelectedBtn = document.getElementById('library-delete-selected-btn');
    if (deleteSelectedBtn) {
      deleteSelectedBtn.addEventListener('click', () => {
        const checkedBoxes = document.querySelectorAll('#library-books-grid .item-select-checkbox:checked');
        if (checkedBoxes.length === 0) return;

        if (confirm(`선택한 ${checkedBoxes.length}개의 독서 기록을 정말 삭제하시겠습니까?`)) {
          checkedBoxes.forEach(cb => {
            const id = cb.getAttribute('data-id');
            Storage.deleteBook(id);
          });

          window.dispatchEvent(new CustomEvent('bookdiary-toast', {
            detail: { type: 'danger', title: '선택 삭제 완료', message: '선택한 기록들이 서재에서 완전히 삭제되었습니다.' }
          }));
        }
      });
    }
  },

  sortBooks(books) {
    const sorted = [...books];

    switch (currentSort) {
      case 'rating':
        return sorted.sort((a, b) => (parseInt(b.rating, 10) || 0) - (parseInt(a.rating, 10) || 0));
      case 'title':
        return sorted.sort((a, b) => a.title.localeCompare(b.title, 'ko'));
      case 'newest':
      default:
        return sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
  },

  updateDeleteSelectedButton() {
    const checkedBoxes = document.querySelectorAll('#library-books-grid .item-select-checkbox:checked');
    const deleteBtn = document.getElementById('library-delete-selected-btn');
    if (deleteBtn) {
      if (checkedBoxes.length > 0) {
        deleteBtn.classList.remove('hidden');
        deleteBtn.querySelector('span').textContent = `선택 삭제 (${checkedBoxes.length})`;
      } else {
        deleteBtn.classList.add('hidden');
      }
    }
  },

  renderEmptyState(container, { hasBooks, searchQuery }) {
    const isNoData = !hasBooks;
    container.innerHTML = `
      <div class="empty-state empty-state-panel">
        <i data-lucide="book-open"></i>
        <p>${isNoData
          ? '아직 등록된 책이 없습니다.<br>나만의 독서 기록을 시작해 보세요!'
          : (searchQuery
            ? '검색 조건에 맞는 책이 없습니다.'
            : '선택한 필터에 해당하는 책이 없습니다.')}</p>
        ${isNoData ? `
          <button type="button" class="btn btn-primary empty-state-action" id="library-empty-new-btn">
            <i data-lucide="plus"></i>
            <span>새 기록</span>
          </button>` : ''}
      </div>
    `;

    document.getElementById('library-empty-new-btn')?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('bookdiary-navigate', { detail: { view: 'record' } }));
    });
    lucide.createIcons();
  },

  render() {
    const books = Storage.getBooks();
    const searchInput = document.getElementById('library-search-input');
    const searchQuery = searchInput ? searchInput.value.toLowerCase().trim() : '';

    let filteredBooks = books;
    if (currentFilter !== 'all') {
      filteredBooks = books.filter(book => book.status === currentFilter);
    }

    if (searchQuery) {
      filteredBooks = filteredBooks.filter(book =>
        book.title.toLowerCase().includes(searchQuery) ||
        book.author.toLowerCase().includes(searchQuery)
      );
    }

    filteredBooks = this.sortBooks(filteredBooks);

    const gridContainer = document.getElementById('library-books-grid');
    if (!gridContainer) return;

    gridContainer.className = `library-grid ${currentViewMode}-mode`;
    gridContainer.innerHTML = '';

    if (filteredBooks.length === 0) {
      this.renderEmptyState(gridContainer, {
        hasBooks: books.length > 0,
        searchQuery
      });
      this.updateDeleteSelectedButton();
      return;
    }

    filteredBooks.forEach(book => {
      const card = document.createElement('div');
      card.className = 'book-card';
      card.addEventListener('click', (e) => {
        if (e.target.closest('.item-select-checkbox')) return;
        this.openDetailModal(book.id);
      });

      const rating = parseInt(book.rating, 10) || 0;
      let starsHtml = '';
      for (let i = 1; i <= 5; i++) {
        starsHtml += `<span class="star-char ${i <= rating ? 'filled' : ''}">★</span>`;
      }

      const coverHtml = book.coverUrl
        ? `<img src="${book.coverUrl}" alt="${book.title}" class="book-cover" onerror="this.src=''; this.className='hidden'; this.nextElementSibling.classList.remove('hidden');">
           <div class="book-cover-fallback hidden"><i data-lucide="book"></i><span>${book.title}</span></div>`
        : `<div class="book-cover-fallback"><i data-lucide="book"></i><span>${book.title}</span></div>`;

      if (currentViewMode === 'grid') {
        card.innerHTML = `
          <div class="book-cover-container">
            <input type="checkbox" class="item-select-checkbox" data-id="${book.id}">
            ${coverHtml}
          </div>
          <div class="book-info">
            <span class="book-title" title="${book.title}">${book.title}</span>
            <span class="book-author">${book.author}</span>
            <div class="book-card-meta">
              <div class="rating-stars card-stars">${starsHtml}</div>
            </div>
          </div>
        `;
      } else {
        card.innerHTML = `
          <div class="book-cover-container">
            <input type="checkbox" class="item-select-checkbox" data-id="${book.id}">
            ${coverHtml}
          </div>
          <div class="book-info">
            <div class="book-text-area">
              <span class="book-title" title="${book.title}">${book.title}</span>
              <span class="book-author">${book.author}</span>
            </div>
            <div class="book-card-meta">
              <div class="rating-stars card-stars">${starsHtml}</div>
            </div>
          </div>
        `;
      }

      const checkbox = card.querySelector('.item-select-checkbox');
      if (checkbox) {
        checkbox.addEventListener('click', (e) => e.stopPropagation());
        checkbox.addEventListener('change', () => this.updateDeleteSelectedButton());
      }

      gridContainer.appendChild(card);
    });

    this.updateDeleteSelectedButton();
    lucide.createIcons();
  },

  // Modal handlers
  openDetailModal(bookId) {
    const book = Storage.getBookById(bookId);
    if (!book) return;

    activeDetailBookId = bookId;
    const modal = document.getElementById('book-detail-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('active');
      this.renderDetailModal(book);
    }
  },

  closeDetailModal() {
    activeDetailBookId = null;
    const modal = document.getElementById('book-detail-modal');
    if (modal) {
      modal.classList.remove('active');
      modal.classList.add('hidden');
    }
  },

  buildStarsHtml(rating) {
    const r = parseInt(rating, 10) || 0;
    let html = '';
    for (let i = 1; i <= 5; i++) {
      html += `<span class="star-char ${i <= r ? 'filled' : ''}">★</span>`;
    }
    return html;
  },

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  renderDetailModal(book) {
    const bodyContainer = document.getElementById('detail-modal-body');
    if (!bodyContainer) return;

    const rating = parseInt(book.rating, 10) || 0;
    const starsHtml = this.buildStarsHtml(rating);
    const periodText = book.startDate || book.endDate
      ? `${book.startDate || '-'} ~ ${book.endDate || '-'}`
      : '기록 없음';

    const statusLabels = { reading: '읽는 중', completed: '완독', wishlist: '읽고 싶은 책' };

    const coverHtml = book.coverUrl
      ? `<img src="${book.coverUrl}" alt="${book.title}" class="book-detail-cover">`
      : `<div class="book-cover-fallback" style="height: 280px; border-radius: var(--border-radius-md);"><i data-lucide="book" style="width: 48px; height: 48px;"></i><span style="font-size: 14px;">${this.escapeHtml(book.title)}</span></div>`;

    bodyContainer.innerHTML = `
      <div class="book-detail-layout book-detail-readonly">
        <div class="book-detail-left">
          ${coverHtml}
          <p class="detail-status-label">${statusLabels[book.status] || book.status}</p>
          <button type="button" id="edit-record-btn" class="btn btn-outline btn-sm" data-book-id="${book.id}">
            <i data-lucide="pencil"></i> 기록 수정
          </button>
          <button type="button" id="delete-book-btn" class="btn btn-outline btn-sm" style="border-color: rgba(239,68,68,0.3); color: var(--accent-danger);">
            <i data-lucide="trash-2"></i> 삭제
          </button>
        </div>
        <div class="book-detail-right">
          <div class="book-detail-title-info">
            <h2>${this.escapeHtml(book.title)}</h2>
            <p class="book-detail-meta-text">${this.escapeHtml(book.author)}${book.publisher ? ` · ${this.escapeHtml(book.publisher)}` : ''}${book.genre ? ` · ${this.escapeHtml(book.genre)}` : ''}</p>
          </div>

          <div class="detail-record-section">
            <h3 class="detail-section-title">나의 독서 기록</h3>
            <div class="detail-field">
              <span class="detail-field-label">별점</span>
              <div class="detail-stars-readonly">${starsHtml}${rating === 0 ? '<span class="detail-empty">미평가</span>' : `<span class="detail-rating-num">${rating}점</span>`}</div>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">읽은 기간</span>
              <p class="detail-field-value">${periodText}</p>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">한 줄 평</span>
              <p class="detail-field-value">${book.review
                ? this.escapeHtml(book.review)
                : '<span class="detail-empty">등록된 한 줄 평이 없습니다.</span>'}</p>
            </div>
            <div class="detail-field">
              <span class="detail-field-label">상세 메모 / 독후감</span>
              <div class="detail-field-value detail-memo-text">${book.readingMemo
                ? this.escapeHtml(book.readingMemo).replace(/\n/g, '<br>')
                : '<span class="detail-empty">등록된 메모가 없습니다.</span>'}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    lucide.createIcons();
    this.registerDetailModalEvents(book);
  },

  registerDetailModalEvents(book) {
    document.getElementById('edit-record-btn')?.addEventListener('click', () => {
      this.closeDetailModal();
      if (window.ReadingRecord) {
        window.dispatchEvent(new CustomEvent('bookdiary-navigate', { detail: { view: 'record' } }));
        setTimeout(() => ReadingRecord.prefillFromBook(Storage.getBookById(book.id)), 50);
      }
    });

    document.getElementById('delete-book-btn')?.addEventListener('click', () => {
      if (confirm(`"${book.title}" 기록을 삭제하시겠습니까?`)) {
        Storage.deleteBook(book.id);
        this.closeDetailModal();
        window.dispatchEvent(new CustomEvent('bookdiary-toast', {
          detail: { type: 'danger', title: '삭제 완료', message: '기록이 삭제되었습니다.' }
        }));
      }
    });
  }
};

window.Library = Library;
