/* ==========================================================================
   BookDiary Memorable Quotes & Custom Canvas Card Downloader Module
   ========================================================================== */

let activeQuoteToCard = null;
let selectedGradientClass = 'grad-1';
let quoteBookInputMode = 'select';

const Quotes = {
  init() {
    this.registerEventListeners();
    this.render();
  },

  registerEventListeners() {
    // Add Quote button click
    const addQuoteBtn = document.getElementById('add-quote-btn');
    if (addQuoteBtn) {
      addQuoteBtn.addEventListener('click', () => this.openAddQuoteModal());
    }

    // Quote Form Submit
    const quoteForm = document.getElementById('quote-form');
    if (quoteForm) {
      quoteForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const text = document.getElementById('quote-text').value.trim();
        const page = document.getElementById('quote-page').value;
        const note = document.getElementById('quote-note').value;

        if (quoteBookInputMode === 'manual') {
          const bookTitle = document.getElementById('quote-book-title')?.value.trim();
          const bookAuthor = document.getElementById('quote-book-author')?.value.trim() || '저자 미상';

          if (!bookTitle) {
            window.dispatchEvent(new CustomEvent('bookdiary-toast', {
              detail: { type: 'warning', title: '입력 확인', message: '책 제목을 입력해 주세요.' }
            }));
            return;
          }

          Storage.addQuote({ bookTitle, bookAuthor, text, page, note });
        } else {
          const bookId = document.getElementById('quote-book-select').value;
          if (!bookId) {
            window.dispatchEvent(new CustomEvent('bookdiary-toast', {
              detail: { type: 'warning', title: '입력 확인', message: '기록할 도서를 선택해 주세요.' }
            }));
            return;
          }
          Storage.addQuote({ bookId, text, page, note });
        }

        this.closeAddQuoteModal();

        window.dispatchEvent(new CustomEvent('bookdiary-toast', {
          detail: { type: 'success', title: '명문장 저장 성공', message: '마음에 새길 소중한 구절이 저장되었습니다.' }
        }));
      });
    }

    document.getElementById('quote-book-manual-toggle')?.addEventListener('click', () => {
      this.setQuoteBookInputMode('manual');
    });

    document.getElementById('quote-book-select-toggle')?.addEventListener('click', () => {
      this.setQuoteBookInputMode('select');
    });

    // Gradient Selector click inside card modal
    const gradButtons = document.querySelectorAll('.gradient-selectors .grad-btn');
    gradButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        gradButtons.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        selectedGradientClass = e.target.getAttribute('data-grad');

        // Apply style class to visual preview box
        const previewBox = document.getElementById('quote-card-canvas-preview');
        if (previewBox) {
          previewBox.className = `quote-card-preview-box ${selectedGradientClass}`;
        }
      });
    });

    // Download Card Button Click
    const downloadCardBtn = document.getElementById('download-card-btn');
    if (downloadCardBtn) {
      downloadCardBtn.addEventListener('click', () => this.generateAndDownloadCanvasCard());
    }

    // Listen to global changes
    window.addEventListener('bookdiary-data-changed', (e) => {
      if (e.detail.key === 'bookdiary_quotes' || e.detail.key === 'bookdiary_books') {
        this.render();
      }
    });

    // Bulk delete event listener for quotes
    const deleteSelectedBtn = document.getElementById('quotes-delete-selected-btn');
    if (deleteSelectedBtn) {
      deleteSelectedBtn.addEventListener('click', () => {
        const checkedBoxes = document.querySelectorAll('#quotes-list-grid .quote-item-select-checkbox:checked');
        if (checkedBoxes.length === 0) return;

        if (confirm(`선택한 ${checkedBoxes.length}개의 명문장을 정말 삭제하시겠습니까?`)) {
          checkedBoxes.forEach(cb => {
            const id = cb.getAttribute('data-id');
            Storage.deleteQuote(id);
          });

          window.dispatchEvent(new CustomEvent('bookdiary-toast', {
            detail: { type: 'danger', title: '선택 삭제 완료', message: '선택한 명문장들이 안전하게 삭제되었습니다.' }
          }));
        }
      });
    }
  },

  render() {
    const quotes = Storage.getQuotes();
    const gridContainer = document.getElementById('quotes-list-grid');
    if (!gridContainer) return;

    gridContainer.innerHTML = '';

    if (quotes.length === 0) {
      gridContainer.innerHTML = `
        <div class="empty-state empty-state-panel">
          <i data-lucide="quote"></i>
          <p>수집된 명문장이 없습니다.<br>감동을 받았던 책 속의 한 줄을 지금 기록해 보세요!</p>
          <button type="button" class="btn btn-primary empty-state-action" id="quotes-empty-add-btn">
            <i data-lucide="plus"></i>
            <span>기록하기</span>
          </button>
        </div>
      `;
      document.getElementById('quotes-empty-add-btn')?.addEventListener('click', () => this.openAddQuoteModal());
      this.updateDeleteSelectedButton();
      lucide.createIcons();
      return;
    }

    quotes.forEach(quote => {
      const card = document.createElement('div');
      card.className = 'quote-card card';
      
      const pageText = quote.page ? `p. ${quote.page}` : '';

      card.innerHTML = `
        <input type="checkbox" class="quote-item-select-checkbox" data-id="${quote.id}">
        <div class="quote-text" title="구절">
          “ ${quote.text} ”
        </div>
        ${quote.note ? `<p class="text-secondary" style="font-size: 13px; line-height: 1.5; padding-left: 20px;">${quote.note}</p>` : ''}
        <div class="quote-book-info">
          <div>
            <span class="quote-book-title">${quote.bookTitle}</span>
            <span class="text-muted" style="margin: 0 6px;">|</span>
            <span class="quote-book-author">${quote.bookAuthor}</span>
            ${pageText ? `<span class="text-muted" style="margin: 0 6px;">|</span><span style="font-weight: 600;">${pageText}</span>` : ''}
          </div>
          <div class="quote-actions">
            <button class="btn-create-card" title="감성 이미지 생성" data-id="${quote.id}">
              <i data-lucide="image"></i>
            </button>
            <button class="btn-delete" title="명문장 삭제" data-id="${quote.id}">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        </div>
      `;

      // Wire delete quote button
      card.querySelector('.btn-delete').addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        if (confirm('이 명문장 기록을 정말 삭제하시겠습니까?')) {
          Storage.deleteQuote(id);
          window.dispatchEvent(new CustomEvent('bookdiary-toast', {
            detail: { type: 'danger', title: '명문장 삭제 완료', message: '명문장 기록이 안전하게 제거되었습니다.' }
          }));
        }
      });

      // Wire quote card creator button
      card.querySelector('.btn-create-card').addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        this.openQuoteCardModal(id);
      });

      // Wire checkbox change
      card.querySelector('.quote-item-select-checkbox').addEventListener('change', () => {
        this.updateDeleteSelectedButton();
      });

      gridContainer.appendChild(card);
    });

    this.updateDeleteSelectedButton();
    lucide.createIcons();
  },

  updateDeleteSelectedButton() {
    const checkedBoxes = document.querySelectorAll('#quotes-list-grid .quote-item-select-checkbox:checked');
    const deleteBtn = document.getElementById('quotes-delete-selected-btn');
    if (deleteBtn) {
      if (checkedBoxes.length > 0) {
        deleteBtn.classList.remove('hidden');
        deleteBtn.querySelector('span').textContent = `선택 삭제 (${checkedBoxes.length})`;
      } else {
        deleteBtn.classList.add('hidden');
      }
    }
  },

  // Add Quote Modal
  setQuoteBookInputMode(mode) {
    quoteBookInputMode = mode;
    const selectGroup = document.getElementById('quote-book-select-group');
    const manualGroup = document.getElementById('quote-book-manual-group');
    const selectToggle = document.getElementById('quote-book-select-toggle');
    const manualToggle = document.getElementById('quote-book-manual-toggle');
    const emptyHint = document.getElementById('quote-book-empty-hint');
    const hasBooks = Storage.getBooks().length > 0;

    if (mode === 'manual') {
      selectGroup?.classList.add('hidden');
      manualGroup?.classList.remove('hidden');
      selectToggle?.classList.toggle('hidden', !hasBooks);
      emptyHint?.classList.toggle('hidden', hasBooks);
      setTimeout(() => document.getElementById('quote-book-title')?.focus(), 80);
      return;
    }

    selectGroup?.classList.remove('hidden');
    manualGroup?.classList.add('hidden');
    manualToggle?.classList.toggle('hidden', !hasBooks);
    setTimeout(() => document.getElementById('quote-book-select')?.focus(), 80);
  },

  populateQuoteBookSelect() {
    const books = Storage.getBooks();
    const selectBox = document.getElementById('quote-book-select');
    if (!selectBox) return false;

    selectBox.innerHTML = '';

    if (books.length === 0) {
      const emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.disabled = true;
      emptyOpt.selected = true;
      emptyOpt.textContent = '등록된 도서가 없습니다. 독서 기록을 먼저 작성해 주세요.';
      selectBox.appendChild(emptyOpt);
      selectBox.disabled = true;
      return false;
    }

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.disabled = true;
    placeholder.selected = true;
    placeholder.textContent = '기록할 도서 선택';
    selectBox.appendChild(placeholder);

    books.forEach(b => {
      const opt = document.createElement('option');
      opt.value = b.id;
      opt.textContent = `${b.title} (${b.author})`;
      selectBox.appendChild(opt);
    });

    selectBox.disabled = false;
    return true;
  },

  openAddQuoteModal() {
    const modal = document.getElementById('quote-modal');
    if (!modal) return;

    const hasBooks = this.populateQuoteBookSelect();
    document.getElementById('quote-book-title').value = '';
    document.getElementById('quote-book-author').value = '';

    this.setQuoteBookInputMode(hasBooks ? 'select' : 'manual');

    modal.classList.remove('hidden');
    modal.classList.add('active');
  },

  closeAddQuoteModal() {
    const modal = document.getElementById('quote-modal');
    if (modal) {
      modal.classList.remove('active');
      modal.classList.add('hidden');
      document.getElementById('quote-form').reset();
      quoteBookInputMode = 'select';
      document.getElementById('quote-book-select-group')?.classList.remove('hidden');
      document.getElementById('quote-book-manual-group')?.classList.add('hidden');
      document.getElementById('quote-book-manual-toggle')?.classList.remove('hidden');
      document.getElementById('quote-book-select-toggle')?.classList.add('hidden');
      document.getElementById('quote-book-empty-hint')?.classList.add('hidden');
    }
  },

  // Quote Card Creator modal
  openQuoteCardModal(quoteId) {
    const quotes = Storage.getQuotes();
    const quote = quotes.find(q => q.id === quoteId);
    if (!quote) return;

    activeQuoteToCard = quote;
    const modal = document.getElementById('quote-card-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('active');
      
      // Update UI Text Preview elements
      document.getElementById('card-preview-text').textContent = `“ ${quote.text} ”`;
      document.getElementById('card-preview-book').textContent = quote.bookTitle;
      document.getElementById('card-preview-author').textContent = quote.bookAuthor;
      document.getElementById('card-preview-page').textContent = quote.page ? `p. ${quote.page}` : '';

      // Reset style selector
      selectedGradientClass = 'grad-1';
      document.querySelectorAll('.gradient-selectors .grad-btn').forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.querySelector('.gradient-selectors .grad-btn[data-grad="grad-1"]');
      if (activeBtn) activeBtn.classList.add('active');

      const previewBox = document.getElementById('quote-card-canvas-preview');
      if (previewBox) previewBox.className = 'quote-card-preview-box grad-1';
    }
  },

  closeQuoteCardModal() {
    activeQuoteToCard = null;
    const modal = document.getElementById('quote-card-modal');
    if (modal) {
      modal.classList.remove('active');
      modal.classList.add('hidden');
    }
  },

  // High fidelity canvas drawing and download logic
  generateAndDownloadCanvasCard() {
    if (!activeQuoteToCard) return;

    const canvas = document.createElement('canvas');
    // Set high-resolution dimensions for high-quality downloads (1200 x 750)
    canvas.width = 1200;
    canvas.height = 750;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Draw linear gradient background
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    
    // Gradient Hex mapping matching global variables
    const gradColors = {
      'grad-1': ['#18181B', '#3F3F46'],
      'grad-2': ['#71717A', '#D4D4D8'],
      'grad-3': ['#09090B', '#27272A'],
      'grad-4': ['#475569', '#94A3B8'],
      'grad-5': ['#0F172A', '#1E293B'],
      'grad-dark': ['#09090B', '#020817']
    };

    const colors = gradColors[selectedGradientClass] || gradColors['grad-1'];
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(1, colors[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Draw Decorative Glass panel
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.roundRect = ctx.roundRect || function (x, y, w, h, r) {
      if (w < 2 * r) r = w / 2;
      if (h < 2 * r) r = h / 2;
      this.beginPath();
      this.moveTo(x+r, y);
      this.arcTo(x+w, y,   x+w, y+h, r);
      this.arcTo(x+w, y+h, x,   y+h, r);
      this.arcTo(x,   y+h, x,   y,   r);
      this.arcTo(x,   y,   x+w, y,   r);
      this.closePath();
      return this;
    };
    
    ctx.roundRect(80, 80, canvas.width - 160, canvas.height - 160, 24);
    ctx.fill();

    // 3. Draw Quotation Mark decoration
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.font = 'bold 180px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('“', 130, 230);

    // 4. Set font configurations (Use standard web-safe fallback matching Pretendard)
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    
    // Draw quote content with word wrap
    const quoteStr = `“ ${activeQuoteToCard.text} ”`;
    ctx.font = '500 36px "Toss Product Sans", "Pretendard", sans-serif';
    
    const maxTextWidth = canvas.width - 320;
    const lineHeight = 58;
    const startY = 270;
    
    const lines = this.wrapTextHelper(ctx, quoteStr, maxTextWidth);
    
    lines.forEach((line, idx) => {
      ctx.fillText(line, canvas.width / 2, startY + (idx * lineHeight));
    });

    // 5. Draw divider line below quote text
    const dividerY = startY + (lines.length * lineHeight) + 24;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2 - 120, dividerY);
    ctx.lineTo(canvas.width / 2 + 120, dividerY);
    ctx.stroke();

    // 6. Draw Book Info Metadata below divider
    const metaY = dividerY + 54;
    ctx.font = 'bold 28px "Toss Product Sans", "Pretendard", sans-serif';
    ctx.fillText(activeQuoteToCard.bookTitle, canvas.width / 2, metaY);

    ctx.font = '300 22px "Toss Product Sans", "Pretendard", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    
    let subMetaStr = activeQuoteToCard.bookAuthor;
    if (activeQuoteToCard.page) {
      subMetaStr += `  |  p. ${activeQuoteToCard.page}`;
    }
    ctx.fillText(subMetaStr, canvas.width / 2, metaY + 38);

    // 7. Save Canvas to image stream and trigger download
    try {
      const link = document.createElement('a');
      link.download = `BookDiary_Quote_${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      
      this.closeQuoteCardModal();
      
      window.dispatchEvent(new CustomEvent('bookdiary-toast', {
        detail: { type: 'success', title: '다운로드 시작', message: '감성 문장 카드가 이미지로 저장되었습니다.' }
      }));
    } catch (err) {
      console.error('Canvas export failed', err);
      alert('이미지 다운로드 도중 브라우저 보안 에러가 발생했습니다. 다른 브라우저를 이용해 주세요.');
    }
  },

  /**
   * Helper function to wrap lines in Canvas
   */
  wrapTextHelper(ctx, text, maxWidth) {
    const words = text.split(''); // Character-level split for Korean compatibility
    const lines = [];
    let currentLine = '';

    for (let n = 0; n < words.length; n++) {
      let testLine = currentLine + words[n];
      // Keep space mapping clean
      let metrics = ctx.measureText(testLine);
      let testWidth = metrics.width;
      
      if (testWidth > maxWidth && n > 0) {
        lines.push(currentLine);
        currentLine = words[n];
      } else {
        currentLine = testLine;
      }
    }
    
    lines.push(currentLine);
    return lines;
  }
};

window.Quotes = Quotes;
