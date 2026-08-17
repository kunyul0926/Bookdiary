/* ==========================================================================
   BookDiary Storage Engine (LocalStorage Interface)
   ========================================================================== */

const STORAGE_KEYS = {
  BOOKS: 'bookdiary_books',
  GOAL: 'bookdiary_goal',
  QUOTES: 'bookdiary_quotes',
  BADGES: 'bookdiary_badges'
};

// Initial setup with default mock data if empty (to give a great first impression)
const DEFAULT_BOOKS = [
  {
    id: 'mock-1',
    title: '데미안',
    author: '헤르만 헤세',
    publisher: '민음사',
    genre: '소설',
    status: 'completed',
    totalPages: 240,
    currentPage: 240,
    coverUrl: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=600',
    description: '내 속에서 솟아 나오려는 것, 바로 그것을 나는 살아보려고 했다. 왜 그것이 그토록 어려웠을까.',
    rating: 5,
    review: '알 속에서 깨어나 세계로 나아가는 싱클레어의 성장을 보며 깊은 감명을 받았다.',
    readingMemo: '싱클레어의 성장 과정을 따라가며 나 자신의 내면을 돌아보는 시간이 되었다.',
    bookmarks: [
      { id: 'bm-1', page: 12, content: '새는 알에서 나오려고 투쟁한다. 알은 세계이다.', createdAt: new Date().toISOString() }
    ],
    startDate: '2026-07-01',
    endDate: '2026-07-05',
    createdAt: new Date().toISOString()
  },
  {
    id: 'mock-2',
    title: '사피엔스',
    author: '유발 하라리',
    publisher: '김영사',
    genre: '인문/사회',
    status: 'reading',
    totalPages: 636,
    currentPage: 320,
    coverUrl: 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&q=80&w=600',
    description: '인류 역사의 거대한 궤적을 추적하는 흥미진진한 지식 여행.',
    rating: 0,
    review: '',
    bookmarks: [
      { id: 'bm-2', page: 88, content: '인지혁명은 역사학이 생물학으로부터 독립을 선언한 지점이다.', createdAt: new Date().toISOString() }
    ],
    startDate: '2026-08-01',
    endDate: '',
    createdAt: new Date().toISOString()
  }
];

function normalizeGoals(raw) {
  if (Array.isArray(raw)) {
    return raw.map(goal => ({
      id: goal.id || `goal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: goal.title || '독서 목표',
      targetBooks: parseInt(goal.targetBooks, 10) || 0,
      startDate: goal.startDate || '',
      endDate: goal.endDate || '',
      status: goal.status === 'completed' ? 'completed' : 'active',
      completedAt: goal.completedAt || null,
      createdAt: goal.createdAt || new Date().toISOString()
    }));
  }

  if (raw && typeof raw === 'object' && raw.targetBooks) {
    return [{
      id: `goal_${Date.now()}`,
      title: '올해의 독서 목표',
      targetBooks: parseInt(raw.targetBooks, 10) || 0,
      startDate: raw.startDate || '',
      endDate: raw.endDate || '',
      status: 'active',
      completedAt: null,
      createdAt: new Date().toISOString()
    }];
  }

  return [];
}

const DEFAULT_QUOTES = [
  {
    id: 'quote-mock-1',
    bookId: 'mock-1',
    bookTitle: '데미안',
    bookAuthor: '헤르만 헤세',
    text: '새는 알에서 나오려고 투쟁한다. 알은 세계이다. 태어나려는 자는 하나의 세계를 깨뜨려야 한다. 새는 신에게로 날아간다. 신의 이름은 아브락사스다.',
    page: 123,
    note: '내가 가장 사랑하는 구절 중 하나. 변화는 항상 고통을 동반한다는 사실을 상기시켜 준다.',
    createdAt: new Date().toISOString()
  }
];

// Helper to get data safely
function getParsedItem(key, defaultValue) {
  const item = localStorage.getItem(key);
  if (!item) {
    localStorage.setItem(key, JSON.stringify(defaultValue));
    return defaultValue;
  }
  try {
    return JSON.parse(item);
  } catch (e) {
    console.error(`Error parsing LocalStorage key: ${key}`, e);
    return defaultValue;
  }
}

// Helper to save data
function saveItem(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
  // Dispatch custom event to notify components about data change
  window.dispatchEvent(new CustomEvent('bookdiary-data-changed', { detail: { key, data } }));
}

const Storage = {
  // Books CRUD
  getBooks() {
    return getParsedItem(STORAGE_KEYS.BOOKS, DEFAULT_BOOKS);
  },

  getBookById(id) {
    const books = this.getBooks();
    return books.find(b => b.id === id);
  },

  addBook(bookData) {
    const books = this.getBooks();
    const newBook = {
      id: 'book_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      title: bookData.title || '제목 없음',
      author: bookData.author || '저자 미상',
      publisher: bookData.publisher || '',
      genre: bookData.genre || '기타',
      status: bookData.status || 'reading',
      totalPages: parseInt(bookData.totalPages) || 0,
      currentPage: parseInt(bookData.currentPage) || 0,
      coverUrl: bookData.coverUrl || '',
      description: bookData.description || '',
      rating: parseInt(bookData.rating, 10) >= 0 ? parseInt(bookData.rating, 10) : 0,
      review: bookData.review ?? '',
      readingMemo: bookData.readingMemo ?? '',
      bookmarks: bookData.bookmarks || [],
      startDate: bookData.startDate || (bookData.status !== 'wishlist' ? new Date().toISOString().split('T')[0] : ''),
      endDate: bookData.endDate || (bookData.status === 'completed' ? new Date().toISOString().split('T')[0] : ''),
      createdAt: new Date().toISOString()
    };
    books.push(newBook);
    saveItem(STORAGE_KEYS.BOOKS, books);
    return newBook;
  },

  updateBook(id, updateData) {
    const books = this.getBooks();
    const index = books.findIndex(b => b.id === id);
    if (index !== -1) {
      // Manage date transitions automatically if status changes
      if (updateData.status && updateData.status !== books[index].status) {
        if (updateData.status === 'completed') {
          updateData.endDate = updateData.endDate || new Date().toISOString().split('T')[0];
          // Set page to max if completing
          if (books[index].totalPages > 0) {
            updateData.currentPage = books[index].totalPages;
          }
        } else if (updateData.status === 'reading') {
          updateData.startDate = updateData.startDate || books[index].startDate || new Date().toISOString().split('T')[0];
          updateData.endDate = '';
        } else if (updateData.status === 'wishlist') {
          updateData.startDate = '';
          updateData.endDate = '';
          updateData.currentPage = 0;
        }
      }

      books[index] = { ...books[index], ...updateData };
      if ('rating' in updateData) {
        books[index].rating = parseInt(updateData.rating, 10) >= 0 ? parseInt(updateData.rating, 10) : 0;
      }
      if ('review' in updateData) books[index].review = updateData.review ?? '';
      if ('readingMemo' in updateData) books[index].readingMemo = updateData.readingMemo ?? '';
      saveItem(STORAGE_KEYS.BOOKS, books);
      return books[index];
    }
    return null;
  },

  deleteBook(id) {
    let books = this.getBooks();
    books = books.filter(b => b.id !== id);
    saveItem(STORAGE_KEYS.BOOKS, books);
    
    // Clean up associated quotes
    let quotes = this.getQuotes();
    quotes = quotes.filter(q => q.bookId !== id);
    saveItem(STORAGE_KEYS.QUOTES, quotes);
  },

  // Goal CRUD
  getGoals() {
    const item = localStorage.getItem(STORAGE_KEYS.GOAL);
    if (!item) return [];

    try {
      return normalizeGoals(JSON.parse(item));
    } catch (e) {
      console.error(`Error parsing LocalStorage key: ${STORAGE_KEYS.GOAL}`, e);
      return [];
    }
  },

  getGoal() {
    const goals = this.getGoals();
    return goals[0] || null;
  },

  getGoalById(id) {
    return this.getGoals().find(goal => goal.id === id) || null;
  },

  addGoal(goalData) {
    const goals = this.getGoals();
    const newGoal = {
      id: `goal_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      title: goalData.title?.trim() || '독서 목표',
      targetBooks: parseInt(goalData.targetBooks, 10) || 10,
      startDate: goalData.startDate || new Date().toISOString().split('T')[0],
      endDate: goalData.endDate || new Date(new Date().getFullYear(), 11, 31).toISOString().split('T')[0],
      status: 'active',
      completedAt: null,
      createdAt: new Date().toISOString()
    };
    goals.push(newGoal);
    saveItem(STORAGE_KEYS.GOAL, goals);
    return newGoal;
  },

  updateGoal(id, updateData) {
    const goals = this.getGoals();
    const index = goals.findIndex(goal => goal.id === id);
    if (index === -1) return null;

    goals[index] = {
      ...goals[index],
      ...updateData,
      title: updateData.title?.trim() || goals[index].title,
      targetBooks: parseInt(updateData.targetBooks, 10) || goals[index].targetBooks
    };
    saveItem(STORAGE_KEYS.GOAL, goals);
    return goals[index];
  },

  deleteGoal(id) {
    const goals = this.getGoals().filter(goal => goal.id !== id);
    saveItem(STORAGE_KEYS.GOAL, goals);
  },

  completeGoal(id) {
    return this.updateGoal(id, {
      status: 'completed',
      completedAt: new Date().toISOString().split('T')[0]
    });
  },

  reopenGoal(id) {
    return this.updateGoal(id, {
      status: 'active',
      completedAt: null
    });
  },

  saveGoal(goalData) {
    if (goalData.id) {
      const existing = this.getGoalById(goalData.id);
      return this.updateGoal(goalData.id, {
        ...goalData,
        status: existing?.status ?? 'active',
        completedAt: existing?.completedAt ?? null
      });
    }
    return this.addGoal(goalData);
  },

  // Quotes CRUD
  getQuotes() {
    return getParsedItem(STORAGE_KEYS.QUOTES, DEFAULT_QUOTES);
  },

  addQuote(quoteData) {
    const quotes = this.getQuotes();
    const book = quoteData.bookId ? this.getBookById(quoteData.bookId) : null;
    const manualTitle = (quoteData.bookTitle || '').trim();
    const manualAuthor = (quoteData.bookAuthor || '').trim();
    const newQuote = {
      id: 'quote_' + Date.now(),
      bookId: book ? book.id : (quoteData.bookId || ''),
      bookTitle: book ? book.title : (manualTitle || '알 수 없는 도서'),
      bookAuthor: book ? book.author : (manualAuthor || '저자 미상'),
      text: quoteData.text || '',
      page: parseInt(quoteData.page) || null,
      note: quoteData.note || '',
      createdAt: new Date().toISOString()
    };
    quotes.push(newQuote);
    saveItem(STORAGE_KEYS.QUOTES, quotes);
    return newQuote;
  },

  deleteQuote(id) {
    let quotes = this.getQuotes();
    quotes = quotes.filter(q => q.id !== id);
    saveItem(STORAGE_KEYS.QUOTES, quotes);
  },

  // Badges (Unlocked Challenges)
  getUnlockedBadges() {
    return getParsedItem(STORAGE_KEYS.BADGES, []);
  },

  unlockBadge(badgeId) {
    const badges = this.getUnlockedBadges();
    if (!badges.some(b => b.id === badgeId)) {
      badges.push({
        id: badgeId,
        unlockedAt: new Date().toISOString()
      });
      saveItem(STORAGE_KEYS.BADGES, badges);
      return true; // Successfully unlocked
    }
    return false; // Already unlocked
  }
};

window.Storage = Storage;
