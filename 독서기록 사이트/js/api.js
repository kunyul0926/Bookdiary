/* ==========================================================================
   BookDiary External Book API Module (Kakao Book Search & Mock Fallback)
   ========================================================================== */

const KAKAO_KEY_STORAGE = 'bookdiary_kakao_api_key';
const SEARCH_PAGE_SIZE = 20;

const MOCK_BOOKS_DB = [
  {
    title: '어린 왕자',
    author: '앙투안 드 생텍쥐페리',
    publisher: '갈리마르',
    genre: '소설',
    coverUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&q=80&w=600',
    description: '다른 사람에게는 결코 보여주지 않는 마음의 비밀. 세상에서 가장 아름다운 어른들을 위한 동화.',
    totalPages: 150
  },
  {
    title: '데미안',
    author: '헤르만 헤세',
    publisher: '민음사',
    genre: '소설',
    coverUrl: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=600',
    description: '내 속에서 솟아 나오려는 것, 바로 그것을 나는 살아보려고 했다.',
    totalPages: 240
  },
  {
    title: '사피엔스 (Sapiens)',
    author: '유발 하라리',
    publisher: '김영사',
    genre: '인문/사회',
    coverUrl: 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&q=80&w=600',
    description: '인류 역사의 거대한 궤적을 추적하는 흥미진진한 지식 여행.',
    totalPages: 636
  }
];

const BookAPI = {
  getApiKey() {
    return localStorage.getItem(KAKAO_KEY_STORAGE)
      || window.BOOKDIARY_CONFIG?.kakaoApiKey
      || '';
  },

  saveApiKey(key) {
    const trimmed = (key || '').trim();
    if (trimmed) {
      localStorage.setItem(KAKAO_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(KAKAO_KEY_STORAGE);
    }
  },

  hasApiKey() {
    return Boolean(this.getApiKey());
  },

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  stripHtml(html) {
    return String(html || '')
      .replace(/<[^>]*>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .trim();
  },

  normalizeCoverUrl(url) {
    if (!url) return '';
    return url.replace(/R\d+x\d+/i, 'R320x320');
  },

  mapGenre(category) {
    const fullCategory = category || '';
    if (fullCategory.includes('인문') || fullCategory.includes('사회')) return '인문/사회';
    if (fullCategory.includes('경제') || fullCategory.includes('경영')) return '경영/경제';
    if (fullCategory.includes('자기계발')) return '자기계발';
    if (fullCategory.includes('과학') || fullCategory.includes('컴퓨터')) return '과학/공학';
    if (fullCategory.includes('예술') || fullCategory.includes('미술')) return '예술/대중문화';
    if (fullCategory.includes('역사') || fullCategory.includes('종교')) return '역사/종교';
    if (fullCategory.includes('시') || fullCategory.includes('에세이') || fullCategory.includes('수필')) return '시/에세이';
    if (fullCategory.includes('소설')) return '소설';
    return fullCategory.split('>').pop()?.trim() || '기타';
  },

  mapKakaoDocument(doc) {
    const description = this.stripHtml(doc.contents);
    return {
      title: doc.title || '제목 없음',
      author: (doc.authors && doc.authors.length) ? doc.authors.join(', ') : '저자 미상',
      publisher: doc.publisher || '',
      genre: this.mapGenre(doc.category),
      category: doc.category || '',
      coverUrl: this.normalizeCoverUrl(doc.thumbnail),
      description: description.length > 200 ? `${description.slice(0, 200)}…` : description,
      fullDescription: description,
      totalPages: parseInt(doc.pages, 10) || 0,
      isbn: doc.isbn || '',
      publishedDate: doc.datetime ? doc.datetime.split('T')[0] : '',
      price: doc.price || 0,
      source: 'kakao'
    };
  },

  buildCoverHtml(coverUrl, title, className = 'search-cover') {
    const safeTitle = this.escapeHtml(title);
    if (coverUrl) {
      return `<img src="${coverUrl}" alt="${safeTitle}" class="${className}" loading="lazy">`;
    }
    return `<div class="${className} ${className}-fallback"><i data-lucide="book"></i></div>`;
  },

  buildSearchMeta(meta = {}, page, size, booksLength) {
    const pageableCount = meta.pageable_count ?? booksLength;
    const totalPages = Math.max(1, Math.ceil(pageableCount / size));
    return {
      page,
      size,
      totalCount: meta.total_count ?? booksLength,
      pageableCount,
      isEnd: meta.is_end ?? true,
      totalPages
    };
  },

  emptySearchResult(page = 1, size = SEARCH_PAGE_SIZE) {
    return {
      books: [],
      meta: this.buildSearchMeta({}, page, size, 0)
    };
  },

  async search(query, options = {}) {
    if (!query || query.trim() === '') return this.emptySearchResult(options.page);

    const trimmedQuery = query.trim();
    const { target, size = SEARCH_PAGE_SIZE, page = 1 } = options;
    const apiKey = this.getApiKey();

    if (apiKey) {
      try {
        let url = `https://dapi.kakao.com/v3/search/book?query=${encodeURIComponent(trimmedQuery)}&size=${size}&page=${page}&sort=accuracy`;
        if (target) url += `&target=${encodeURIComponent(target)}`;

        const response = await fetch(url, {
          headers: { Authorization: `KakaoAK ${apiKey}` }
        });

        if (response.status === 401 || response.status === 403) {
          throw new Error('API_KEY_INVALID');
        }

        if (!response.ok) {
          throw new Error(`API_ERROR_${response.status}`);
        }

        const data = await response.json();
        const books = (data.documents || []).map(doc => this.mapKakaoDocument(doc));
        return {
          books,
          meta: this.buildSearchMeta(data.meta || {}, page, size, books.length)
        };
      } catch (err) {
        if (err.message === 'API_KEY_INVALID') {
          console.warn('카카오 API 키가 올바르지 않습니다.');
          return this.emptySearchResult(page, size);
        }
        console.warn('Kakao API fetch failed, using mock fallback.', err);
        return this.searchMock(trimmedQuery, { page, size });
      }
    }

    await new Promise(resolve => setTimeout(resolve, 300));
    return this.searchMock(trimmedQuery, { page, size });
  },

  async searchDetailed({ title = '', author = '', publisher = '', isbn = '' } = {}, options = {}) {
    const t = title.trim();
    const a = author.trim();
    const p = publisher.trim();
    const isbnClean = isbn.replace(/[-\s]/g, '');
    const page = options.page || 1;
    const size = options.size || SEARCH_PAGE_SIZE;

    if (isbnClean && /^\d{10,13}$/.test(isbnClean)) {
      return this.search(isbnClean, { target: 'isbn', size, page });
    }

    if (!t && !a && !p) return this.emptySearchResult(page, size);

    const filled = [Boolean(t), Boolean(a), Boolean(p)].filter(Boolean).length;
    if (filled === 1) {
      if (t) return this.search(t, { target: 'title', size, page });
      if (a) return this.search(a, { target: 'person', size, page });
      if (p) return this.search(p, { target: 'publisher', size, page });
    }

    return this.search([t, a, p].filter(Boolean).join(' '), { size, page });
  },

  searchMock(query, options = {}) {
    const { page = 1, size = SEARCH_PAGE_SIZE } = options;
    const lowerQuery = query.toLowerCase();
    const allMatches = MOCK_BOOKS_DB.filter(
      book =>
        book.title.toLowerCase().includes(lowerQuery) ||
        book.author.toLowerCase().includes(lowerQuery) ||
        book.genre.toLowerCase().includes(lowerQuery)
    );

    let pool = allMatches;
    if (pool.length === 0) {
      pool = Array.from({ length: 25 }, (_, index) => ({
        title: `${query} ${index + 1}`,
        author: '저자 미상',
        publisher: '출판사 미상',
        genre: '기타',
        coverUrl: '',
        description: `"${query}" 검색 결과 ${index + 1}입니다.`,
        totalPages: 0,
        source: 'mock'
      }));
    }

    const start = (page - 1) * size;
    const books = pool.slice(start, start + size).map(book => ({ ...book, source: book.source || 'mock' }));

    return {
      books,
      meta: this.buildSearchMeta(
        { total_count: pool.length, pageable_count: pool.length, is_end: start + size >= pool.length },
        page,
        size,
        books.length
      )
    };
  }
};

window.BookAPI = BookAPI;
