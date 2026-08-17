/* ==========================================================================
   BookDiary Gamification & Challenges Engine
   ========================================================================== */

const BADGES = [
  {
    id: 'first-step',
    name: '독서의 시작',
    description: '서재에 첫 번째 책을 추가했습니다.',
    icon: 'book'
  },
  {
    id: 'consistent-reader',
    name: '꾸준한 독서가',
    description: '완독한 책이 3권 이상입니다.',
    icon: 'calendar-check'
  },
  {
    id: 'genre-master',
    name: '장르 마스터',
    description: '서로 다른 3가지 이상의 장르를 읽었습니다.',
    icon: 'shapes'
  },
  {
    id: 'night-owl',
    name: '새벽 감성',
    description: '밤 11시에서 새벽 4시 사이에 독서 기록을 남겼습니다.',
    icon: 'moon'
  },
  {
    id: 'gold-star',
    name: '명작 감상자',
    description: '최고 별점(5점)의 책을 남겼습니다.',
    icon: 'star'
  },
  {
    id: 'quote-collector',
    name: '문장 수집가',
    description: '명문장을 3개 이상 수집했습니다.',
    icon: 'pen-tool'
  },
  {
    id: 'marathoner',
    name: '독서 마라토너',
    description: '500페이지 이상의 두꺼운 책을 완독했습니다.',
    icon: 'flag'
  },
  {
    id: 'goal-achiever',
    name: '목표 달성가',
    description: '설정한 독서 목표를 100% 달성했습니다.',
    icon: 'award'
  }
];

/**
 * Checks for new achievements based on current state.
 * Returns an array of newly unlocked badge objects.
 * @param {Array} books 
 * @param {Array} quotes 
 * @param {Object|Array} goalOrGoals
 * @param {Array} alreadyUnlockedIds 
 * @returns {Array} newlyUnlockedBadges
 */
function checkAchievements(books, quotes, goalOrGoals, alreadyUnlockedIds = []) {
  const newlyUnlocked = [];
  const completedBooks = books.filter(b => b.status === 'completed');

  // Helper to check and push if not already unlocked
  const triggerUnlock = (id) => {
    if (!alreadyUnlockedIds.includes(id)) {
      const badge = BADGES.find(b => b.id === id);
      if (badge) newlyUnlocked.push(badge);
    }
  };

  // 1. 독서의 시작: 책이 1권 이상 추가되었을 때
  if (books.length > 0) {
    triggerUnlock('first-step');
  }

  // 2. 꾸준한 독서가: 완독 도서가 3권 이상일 때
  if (completedBooks.length >= 3) {
    triggerUnlock('consistent-reader');
  }

  // 3. 장르 마스터: 서로 다른 장르가 3가지 이상일 때 (완독/읽는 중 포함)
  const uniqueGenres = new Set(books.map(b => b.genre).filter(Boolean));
  if (uniqueGenres.size >= 3) {
    triggerUnlock('genre-master');
  }

  // 4. 새벽 감성: 책 생성 시간이나 북마크 생성 시간이 23시 ~ 4시 사이일 때
  const isNightTime = (isoString) => {
    if (!isoString) return false;
    const date = new Date(isoString);
    const hours = date.getHours();
    return hours >= 23 || hours < 4;
  };
  
  const hasNightRecord = books.some(b => isNightTime(b.createdAt) || b.bookmarks.some(bm => isNightTime(bm.createdAt))) || quotes.some(q => isNightTime(q.createdAt));
  if (hasNightRecord) {
    triggerUnlock('night-owl');
  }

  // 5. 명작 감상자: 완독 도서 중 별점이 5점인 책이 존재할 때
  const hasFiveStarBook = completedBooks.some(b => b.rating === 5);
  if (hasFiveStarBook) {
    triggerUnlock('gold-star');
  }

  // 6. 문장 수집가: 수집한 명문장이 3개 이상일 때
  if (quotes.length >= 3) {
    triggerUnlock('quote-collector');
  }

  // 7. 독서 마라토너: 완독 도서 중 500페이지 이상인 책이 있을 때
  const hasThickBook = completedBooks.some(b => b.totalPages >= 500);
  if (hasThickBook) {
    triggerUnlock('marathoner');
  }

  // 8. 목표 달성가: 설정된 목표 중 하나라도 달성했을 때
  const goals = Array.isArray(goalOrGoals) ? goalOrGoals : (goalOrGoals ? [goalOrGoals] : []);
  const hasAchievedGoal = goals.some(goal => {
    if (goal.status === 'completed') return true;
    if (!goal || goal.targetBooks <= 0) return false;
    const currentCompleted = completedBooks.filter(b => {
      if (!b.endDate) return false;
      return b.endDate >= goal.startDate && b.endDate <= goal.endDate;
    }).length;
    return currentCompleted >= goal.targetBooks;
  });

  if (hasAchievedGoal) {
    triggerUnlock('goal-achiever');
  }

  return newlyUnlocked;
}

/* ==========================================================================
   Goals UI — filter, status badges, CRUD (독서 목표)
   ========================================================================== */

let editingGoalId = null;
let goalFilter = 'all';

const Goals = {
  init() {
    this.registerEventListeners();
  },

  registerEventListeners() {
    document.getElementById('add-goal-btn')?.addEventListener('click', () => this.openGoalModal());

    document.getElementById('goal-filter-bar')?.addEventListener('click', (e) => {
      const filterBtn = e.target.closest('.goal-filter-btn');
      if (!filterBtn) return;
      goalFilter = filterBtn.getAttribute('data-goal-filter') || 'all';
      document.querySelectorAll('.goal-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-goal-filter') === goalFilter);
      });
      this.renderGoal();
    });

    document.getElementById('goals-list')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('.edit-goal-btn');
      if (editBtn) {
        this.openGoalModal(editBtn.getAttribute('data-goal-id'));
        return;
      }

      const deleteBtn = e.target.closest('.delete-goal-btn');
      if (deleteBtn) {
        const goalId = deleteBtn.getAttribute('data-goal-id');
        if (confirm('이 독서 목표를 삭제하시겠습니까?')) {
          Storage.deleteGoal(goalId);
          this.renderGoal();
          this.dispatchToast('danger', '목표 삭제', '독서 목표가 삭제되었습니다.');
        }
        return;
      }

      const toggleBtn = e.target.closest('.goal-toggle-btn');
      if (toggleBtn) {
        const goalId = toggleBtn.getAttribute('data-goal-id');
        const card = toggleBtn.closest('.goal-card');
        const isCompleted = toggleBtn.classList.contains('goal-toggle-cancel');

        if (isCompleted) {
          if (confirm('목표 완료를 취소하고 다시 진행 중으로 변경하시겠습니까?')) {
            Storage.reopenGoal(goalId);
            this.renderGoal();
            this.dispatchToast('success', '목표 완료 취소', '목표가 다시 진행 중으로 변경되었습니다.');
          }
        } else if (confirm('이 독서 목표를 완료 처리하시겠습니까?')) {
          this.celebrateGoalComplete(goalId, card);
        }
      }
    });

    document.getElementById('goal-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const payload = {
        id: document.getElementById('goal-edit-id')?.value || '',
        title: document.getElementById('goal-title')?.value || '독서 목표',
        targetBooks: document.getElementById('goal-target-books').value,
        startDate: document.getElementById('goal-start-date').value,
        endDate: document.getElementById('goal-end-date').value
      };

      Storage.saveGoal(payload);
      this.closeGoalModal();
      this.renderGoal();
      this.dispatchToast('success', editingGoalId ? '목표 수정 완료' : '목표 추가 완료', '독서 목표가 저장되었습니다.');
    });

    document.getElementById('goal-delete-btn')?.addEventListener('click', () => {
      if (!editingGoalId) return;
      if (confirm('이 독서 목표를 삭제하시겠습니까?')) {
        Storage.deleteGoal(editingGoalId);
        this.closeGoalModal();
        this.renderGoal();
        this.dispatchToast('danger', '목표 삭제', '독서 목표가 삭제되었습니다.');
      }
    });

    window.addEventListener('bookdiary-data-changed', (e) => {
      if (e.detail.key === 'bookdiary_books' || e.detail.key === 'bookdiary_goal') {
        this.renderGoal();
      }
    });

    // Bulk delete event listener for goals
    const deleteSelectedBtn = document.getElementById('goal-delete-selected-btn');
    if (deleteSelectedBtn) {
      deleteSelectedBtn.addEventListener('click', () => {
        const checkedBoxes = document.querySelectorAll('#goals-list .goal-item-select-checkbox:checked');
        if (checkedBoxes.length === 0) return;

        if (confirm(`선택한 ${checkedBoxes.length}개의 독서 목표를 정말 삭제하시겠습니까?`)) {
          checkedBoxes.forEach(cb => {
            const id = cb.getAttribute('data-id');
            Storage.deleteGoal(id);
          });

          this.dispatchToast('danger', '선택 삭제 완료', '선택한 목표들이 안전하게 삭제되었습니다.');
        }
      });
    }
  },

  dispatchToast(type, title, message) {
    window.dispatchEvent(new CustomEvent('bookdiary-toast', {
      detail: { type, title, message }
    }));
  },

  calcGoalStats(goal, completedBooks) {
    const start = new Date(goal.startDate);
    const end = new Date(goal.endDate);
    const completedInPeriod = completedBooks.filter(book => {
      if (!book.endDate) return false;
      const finishDate = new Date(book.endDate);
      return finishDate >= start && finishDate <= end;
    }).length;

    const target = parseInt(goal.targetBooks, 10) || 0;
    const remaining = Math.max(target - completedInPeriod, 0);
    const percent = target > 0 ? Math.min(Math.round((completedInPeriod / target) * 100), 100) : 0;

    return { completedInPeriod, target, remaining, percent };
  },

  celebrateGoalComplete(goalId, card) {
    if (card) {
      card.classList.add('goal-card-celebrating');
      const toggleBtn = card.querySelector('.goal-toggle-btn');
      if (toggleBtn) {
        toggleBtn.disabled = true;
        toggleBtn.innerHTML = '<i data-lucide="loader-circle"></i><span>처리 중...</span>';
        lucide.createIcons();
      }
    }

    setTimeout(() => {
      Storage.completeGoal(goalId);
      this.renderGoal();

      const completedCard = document.querySelector(`.goal-card[data-goal-id="${goalId}"]`);
      if (completedCard) {
        completedCard.classList.add('goal-card-just-completed');
        setTimeout(() => completedCard.classList.remove('goal-card-just-completed'), 2400);
      }

      this.dispatchToast('success', '목표 달성!', '축하합니다! 독서 목표를 완료했습니다.');
    }, 650);
  },

  renderGoal() {
    const goalsList = document.getElementById('goals-list');
    if (!goalsList) return;

    document.querySelectorAll('.goal-filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-goal-filter') === goalFilter);
    });

    let goals = Storage.getGoals().sort((a, b) => {
      if (a.status === b.status) return new Date(b.createdAt) - new Date(a.createdAt);
      return a.status === 'completed' ? 1 : -1;
    });

    if (goalFilter === 'active') {
      goals = goals.filter(goal => goal.status !== 'completed');
    } else if (goalFilter === 'completed') {
      goals = goals.filter(goal => goal.status === 'completed');
    }

    const completedBooks = Storage.getBooks().filter(b => b.status === 'completed');
    goalsList.innerHTML = '';

    if (goals.length === 0) {
      const emptyMessage = goalFilter === 'active'
        ? '진행 중인 목표가 없습니다.'
        : goalFilter === 'completed'
          ? '완료된 목표가 없습니다.'
          : '아직 설정된 독서 목표가 없습니다.<br>나만의 독서 목표를 추가해 보세요!';

      goalsList.innerHTML = `
        <div class="empty-state empty-state-panel">
          <i data-lucide="target"></i>
          <p>${emptyMessage}</p>
          ${goalFilter === 'all' ? `
          <button type="button" class="btn btn-primary empty-state-action" id="empty-add-goal-btn">
            <i data-lucide="plus"></i>
            <span>목표 추가</span>
          </button>` : ''}
        </div>
      `;
      document.getElementById('empty-add-goal-btn')?.addEventListener('click', () => this.openGoalModal());
      this.updateDeleteSelectedButton();
      lucide.createIcons();
      return;
    }

    goals.forEach(goal => {
      const stats = this.calcGoalStats(goal, completedBooks);
      const isCompleted = goal.status === 'completed';
      const card = document.createElement('article');
      card.className = 'card goal-card';
      card.setAttribute('data-goal-id', goal.id);
      card.setAttribute('data-goal-status', isCompleted ? 'completed' : 'active');

      card.innerHTML = `
        <div class="card-header goal-card-header">
          <div class="goal-card-top">
            <div class="goal-card-head">
              <input type="checkbox" class="goal-item-select-checkbox" data-id="${goal.id}">
              <h3 class="goal-card-title">
                <span class="goal-card-title-text">${this.escapeHtml(goal.title || '독서 목표')}</span>
              </h3>
              <span class="goal-inline-badge">${isCompleted ? '완료' : '진행 중'}</span>
            </div>
            <button type="button"
              class="btn btn-sm goal-toggle-btn ${isCompleted ? 'btn-outline goal-toggle-cancel' : 'goal-toggle-complete'}"
              data-goal-id="${goal.id}">
              <i data-lucide="${isCompleted ? 'x-circle' : 'check-circle-2'}"></i>
              <span>${isCompleted ? '목표 완료 취소' : '목표 완료'}</span>
            </button>
          </div>
          <div class="goal-card-actions">
            <button type="button" class="btn btn-outline btn-sm edit-goal-btn" data-goal-id="${goal.id}">
              <i data-lucide="pencil"></i>
              <span>수정</span>
            </button>
            <button type="button" class="btn btn-outline btn-sm delete-goal-btn" data-goal-id="${goal.id}">
              <i data-lucide="trash-2"></i>
              <span>삭제</span>
            </button>
          </div>
        </div>
        <div class="card-body">
          <div class="goal-mini-stats">
            <div class="goal-mini-card">
              <span class="goal-mini-label">완독 목표 권수</span>
              <strong class="goal-mini-value">${stats.target}<span class="goal-mini-unit">권</span></strong>
            </div>
            <div class="goal-mini-card">
              <span class="goal-mini-label">현재 완독 권수</span>
              <strong class="goal-mini-value">${stats.completedInPeriod}<span class="goal-mini-unit">권</span></strong>
            </div>
            <div class="goal-mini-card">
              <span class="goal-mini-label">${isCompleted ? '달성률' : '남은 권수'}</span>
              <strong class="goal-mini-value">${isCompleted ? `${stats.percent}%` : `${stats.remaining}`}<span class="goal-mini-unit">${isCompleted ? '' : '권'}</span></strong>
            </div>
          </div>
          <div class="goal-progress-container">
            <div class="goal-stats">
              <span class="goal-progress-text">${stats.target}권 중 ${stats.completedInPeriod}권 완료</span>
              <span class="goal-percent">${stats.percent}%</span>
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill" style="width: ${stats.percent}%;"></div>
            </div>
          </div>
          <div class="goal-details">
            <div class="detail-row"><span>목표 기간</span><strong>${goal.startDate} ~ ${goal.endDate}</strong></div>
            ${isCompleted && goal.completedAt
              ? `<div class="detail-row"><span>완료일</span><strong>${goal.completedAt}</strong></div>`
              : ''}
          </div>
        </div>
      `;

      card.querySelector('.goal-item-select-checkbox').addEventListener('change', () => {
        this.updateDeleteSelectedButton();
      });

      goalsList.appendChild(card);
    });

    this.updateDeleteSelectedButton();
    lucide.createIcons();
  },

  updateDeleteSelectedButton() {
    const checkedBoxes = document.querySelectorAll('#goals-list .goal-item-select-checkbox:checked');
    const deleteBtn = document.getElementById('goal-delete-selected-btn');
    if (deleteBtn) {
      if (checkedBoxes.length > 0) {
        deleteBtn.classList.remove('hidden');
        deleteBtn.querySelector('span').textContent = `선택 삭제 (${checkedBoxes.length})`;
      } else {
        deleteBtn.classList.add('hidden');
      }
    }
  },

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  openGoalModal(goalId = null) {
    const modal = document.getElementById('goal-modal');
    if (!modal) return;

    editingGoalId = goalId;
    const deleteBtn = document.getElementById('goal-delete-btn');
    const editIdInput = document.getElementById('goal-edit-id');
    const titleInput = document.getElementById('goal-title');
    const year = new Date().getFullYear();

    if (goalId) {
      const goal = Storage.getGoalById(goalId);
      if (!goal) return;
      const isCompleted = goal.status === 'completed';
      document.querySelector('#goal-modal .modal-header h2').textContent =
        isCompleted ? '완료된 목표 수정' : '독서 목표 수정';
      if (editIdInput) editIdInput.value = goal.id;
      if (titleInput) titleInput.value = goal.title || '';
      document.getElementById('goal-target-books').value = goal.targetBooks;
      document.getElementById('goal-start-date').value = goal.startDate;
      document.getElementById('goal-end-date').value = goal.endDate;
      deleteBtn?.classList.remove('hidden');
    } else {
      document.querySelector('#goal-modal .modal-header h2').textContent = '독서 목표 추가';
      if (editIdInput) editIdInput.value = '';
      if (titleInput) titleInput.value = '';
      document.getElementById('goal-target-books').value = 12;
      document.getElementById('goal-start-date').value = `${year}-01-01`;
      document.getElementById('goal-end-date').value = `${year}-12-31`;
      deleteBtn?.classList.add('hidden');
    }

    modal.classList.remove('hidden');
    modal.classList.add('active');
  },

  closeGoalModal() {
    editingGoalId = null;
    const modal = document.getElementById('goal-modal');
    if (modal) {
      modal.classList.remove('active');
      modal.classList.add('hidden');
      document.getElementById('goal-form')?.reset();
      document.getElementById('goal-edit-id').value = '';
      document.getElementById('goal-delete-btn')?.classList.add('hidden');
    }
  }
};

window.BADGES = BADGES;
window.checkAchievements = checkAchievements;
window.Goals = Goals;
