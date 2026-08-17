/* ==========================================================================
   BookDiary Reading Record Form (Local Storage)
   ========================================================================== */

let selectedRating = 0;
let selectedStatus = 'reading';
let selectedBookMeta = null;

const ReadingRecord = {
  init() {
    this.registerEventListeners();
  },

  registerEventListeners() {
    const form = document.getElementById('record-form');
    const searchInput = document.getElementById('record-book-search');

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.save();
    });

    document.querySelectorAll('.status-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.status-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        selectedStatus = pill.getAttribute('data-status');
        this.toggleStatusFields();
      });
    });

    let searchTimer;
    searchInput?.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => this.searchBooks(searchInput.value.trim()), 280);
    });

    searchInput?.addEventListener('focus', () => {
      if (searchInput.value.trim()) this.searchBooks(searchInput.value.trim());
    });

    document.addEventListener('click', (e) => {
      const box = document.getElementById('record-book-suggestions');
      if (box && searchInput && !searchInput.contains(e.target) && !box.contains(e.target)) {
        box.classList.add('hidden');
      }
    });
  },

  onViewEnter() {
    this.resetForm();
    this.renderStars();
    setTimeout(() => document.getElementById('record-book-search')?.focus(), 100);
  },

  renderStars() {
    const container = document.getElementById('record-star-rating');
    if (!container) return;

    container.innerHTML = '';
    for (let i = 1; i <= 5; i++) {
      const star = document.createElement('button');
      star.type = 'button';
      star.className = 'record-star';
      star.setAttribute('data-value', String(i));
      star.setAttribute('aria-label', `${i}점`);
      star.textContent = '★';

      star.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        selectedRating = i;
        this.updateStarDisplay();
      });

      star.addEventListener('mouseenter', () => this.highlightStars(i));
      star.addEventListener('mouseleave', () => this.updateStarDisplay());

      container.appendChild(star);
    }
    this.updateStarDisplay();
  },

  highlightStars(upTo) {
    document.querySelectorAll('#record-star-rating .record-star').forEach(star => {
      const val = parseInt(star.getAttribute('data-value'), 10);
      star.classList.toggle('filled', val <= upTo);
    });
  },

  updateStarDisplay() {
    document.querySelectorAll('#record-star-rating .record-star').forEach(star => {
      const val = parseInt(star.getAttribute('data-value'), 10);
      star.classList.toggle('filled', val <= selectedRating);
    });
  },

  toggleStatusFields() {
    const isWishlist = selectedStatus === 'wishlist';
    const datesField = document.getElementById('record-dates-field');
    const starsField = document.getElementById('record-stars-field');
    const endDate = document.getElementById('record-end-date');
    const startDate = document.getElementById('record-start-date');

    datesField?.classList.toggle('hidden', isWishlist);
    starsField?.classList.toggle('hidden', isWishlist);

    if (isWishlist) {
      selectedRating = 0;
      this.updateStarDisplay();
    }

    if (!endDate || !startDate) return;

    if (isWishlist) {
      startDate.value = '';
      endDate.value = '';
      startDate.disabled = true;
      endDate.disabled = true;
    } else {
      startDate.disabled = false;
      endDate.disabled = selectedStatus === 'reading';
      if (selectedStatus === 'reading') endDate.value = '';
      if (!startDate.value) {
        startDate.value = new Date().toISOString().split('T')[0];
      }
    }
  },

  async searchBooks(query) {
    const box = document.getElementById('record-book-suggestions');
    if (!box) return;
    if (!query) { box.classList.add('hidden'); box.innerHTML = ''; return; }

    box.classList.remove('hidden');
    box.innerHTML = '<p class="suggestion-label">도서 검색</p>';

    const loading = document.createElement('p');
    loading.className = 'suggestion-empty';
    loading.textContent = '검색 중...';
    box.appendChild(loading);

    try {
      const { books: apiResults } = await BookAPI.search(query, { size: 20 });
      loading.remove();

      if (apiResults.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'suggestion-empty';
        empty.textContent = '검색 결과가 없습니다. 제목을 확인하거나 저장 시 직접 입력해 주세요.';
        box.appendChild(empty);
      } else {
        apiResults.slice(0, 8).forEach(book => box.appendChild(this.createSuggestionItem(book)));
      }
      lucide.createIcons();
    } catch {
      loading.textContent = '검색에 실패했습니다. API 키 설정을 확인해 주세요.';
    }
  },

  createSuggestionItem(book) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'record-suggestion-item';
    btn.innerHTML = `
      ${BookAPI.buildCoverHtml(book.coverUrl, book.title, 'suggestion-cover')}
      <div class="suggestion-text">
        <span class="suggestion-title">${BookAPI.escapeHtml(book.title)}</span>
        <span class="suggestion-author">${BookAPI.escapeHtml(book.author)}${book.publisher ? ` · ${BookAPI.escapeHtml(book.publisher)}` : ''}</span>
      </div>
    `;
    btn.addEventListener('click', () => {
      selectedBookMeta = {
        title: book.title,
        author: book.author,
        coverUrl: book.coverUrl || '',
        genre: book.genre || '기타',
        publisher: book.publisher || '',
        totalPages: book.totalPages || 0,
        description: book.description || ''
      };
      const searchInput = document.getElementById('record-book-search');
      if (searchInput) searchInput.value = `${book.title} · ${book.author}`;
      document.getElementById('record-book-suggestions')?.classList.add('hidden');
    });
    return btn;
  },

  resetForm() {
    selectedRating = 0;
    selectedStatus = 'reading';
    selectedBookMeta = null;
    document.getElementById('record-form')?.reset();
    document.querySelectorAll('.status-pill').forEach(p => {
      p.classList.toggle('active', p.getAttribute('data-status') === 'reading');
    });
    const startEl = document.getElementById('record-start-date');
    if (startEl) startEl.value = new Date().toISOString().split('T')[0];
    this.toggleStatusFields();
    this.updateStarDisplay();
  },

  save() {
    const searchVal = document.getElementById('record-book-search')?.value.trim();
    const startDate = document.getElementById('record-start-date')?.value || '';
    const endDate = document.getElementById('record-end-date')?.value || '';
    const review = document.getElementById('record-review')?.value.trim() || '';
    const readingMemo = document.getElementById('record-memo')?.value.trim() || '';
    const rating = parseInt(selectedRating, 10) || 0;

    let title = selectedBookMeta?.title || '';
    let author = selectedBookMeta?.author || '';

    if (!title && searchVal) {
      const parts = searchVal.split('·').map(s => s.trim());
      title = parts[0] || searchVal;
      author = parts[1] || '저자 미상';
    }

    if (!title) {
      window.dispatchEvent(new CustomEvent('bookdiary-toast', {
        detail: { type: 'warning', title: '입력 확인', message: '도서 검색에서 책을 선택하거나 제목을 입력해 주세요.' }
      }));
      return;
    }

    const payload = {
      title,
      author,
      status: selectedStatus,
      startDate: selectedStatus === 'wishlist' ? '' : startDate,
      endDate: selectedStatus === 'completed' ? (endDate || new Date().toISOString().split('T')[0]) : '',
      rating: selectedStatus === 'wishlist' ? 0 : rating,
      review,
      readingMemo,
      coverUrl: selectedBookMeta?.coverUrl || '',
      genre: selectedBookMeta?.genre || '기타',
      publisher: selectedBookMeta?.publisher || '',
      totalPages: selectedBookMeta?.totalPages || 0
    };

    Storage.addBook(payload);

    window.dispatchEvent(new CustomEvent('bookdiary-toast', {
      detail: { type: 'success', title: '기록이 저장되었습니다.', message: '' }
    }));

    window.dispatchEvent(new CustomEvent('bookdiary-navigate', { detail: { view: 'library' } }));
  }
};

window.ReadingRecord = ReadingRecord;
