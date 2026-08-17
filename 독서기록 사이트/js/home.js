/* ==========================================================================
   BookDiary Home Screen — Title, Random Quote & Main Search
   ========================================================================== */

const Home = {
  init() {
    this.renderQuote();
    this.initApiKeySetup();
  },

  initApiKeySetup() {
    const savedKey = BookAPI.getApiKey();
    const homeInput = document.getElementById('home-kakao-api-key');
    const modalInput = document.getElementById('modal-kakao-api-key');
    if (homeInput && savedKey) homeInput.value = savedKey;
    if (modalInput && savedKey) modalInput.value = savedKey;

    const saveKey = (input) => {
      if (!input) return;
      BookAPI.saveApiKey(input.value);
      window.dispatchEvent(new CustomEvent('bookdiary-toast', {
        detail: {
          type: 'success',
          title: 'API 키 저장',
          message: BookAPI.hasApiKey() ? '카카오 도서 검색이 활성화되었습니다.' : 'API 키가 삭제되었습니다.'
        }
      }));
    };

    document.getElementById('home-save-api-key-btn')?.addEventListener('click', () => {
      saveKey(document.getElementById('home-kakao-api-key'));
    });
    document.getElementById('modal-save-api-key-btn')?.addEventListener('click', () => {
      saveKey(document.getElementById('modal-kakao-api-key'));
    });
  },

  buildQuotePool() {
    const classicQuotes = (window.READING_QUOTES_101 || []).map(quote => ({
      text: quote.text,
      author: quote.author,
      source: 'classic'
    }));

    const savedQuotes = Storage.getQuotes()
      .filter(quote => quote.text && quote.text.trim())
      .map(quote => ({
        text: quote.text.trim(),
        author: quote.bookTitle
          ? `${quote.bookTitle}${quote.bookAuthor ? ` · ${quote.bookAuthor}` : ''}`
          : (quote.bookAuthor || '내 명문장'),
        source: 'saved'
      }));

    return [...classicQuotes, ...savedQuotes];
  },

  renderQuote() {
    const quoteEl = document.getElementById('home-quote-text');
    const authorEl = document.getElementById('home-quote-author');
    if (!quoteEl) return;

    const pool = this.buildQuotePool();
    if (pool.length === 0) return;

    const picked = pool[Math.floor(Math.random() * pool.length)];
    quoteEl.textContent = picked.text;

    if (authorEl) {
      const prefix = picked.source === 'saved' ? '— 내 서재 · ' : '— ';
      authorEl.textContent = `${prefix}${picked.author}`;
    }
  }
};

window.Home = Home;
