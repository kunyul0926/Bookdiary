/* ==========================================================================
   BookDiary Dashboard & Chart.js Statistics Module
   ========================================================================== */

let monthlyChartInstance = null;
let genreChartInstance = null;

const Dashboard = {
  init() {
    Goals.init();
    this.registerEventListeners();
  },

  registerEventListeners() {
    window.addEventListener('bookdiary-data-changed', (e) => {
      if (e.detail.key === 'bookdiary_books' || e.detail.key === 'bookdiary_goal') {
        this.renderCharts();
      }
    });

    window.addEventListener('bookdiary-theme-changed', () => {
      this.renderCharts();
    });
  },

  renderGoal() {
    Goals.renderGoal();
  },

  renderCharts() {
    const books = Storage.getBooks();
    const completedBooks = books.filter(b => b.status === 'completed');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#94A3B8' : '#64748B';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.05)';

    const monthlyCtx = document.getElementById('monthly-chart');
    if (monthlyCtx) {
      if (monthlyChartInstance) monthlyChartInstance.destroy();

      const currentYear = new Date().getFullYear();
      const monthlyCounts = Array(12).fill(0);

      completedBooks.forEach(book => {
        if (!book.endDate) return;
        const d = new Date(book.endDate);
        if (d.getFullYear() === currentYear) {
          monthlyCounts[d.getMonth()]++;
        }
      });

      monthlyChartInstance = new Chart(monthlyCtx, {
        type: 'bar',
        data: {
          labels: ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'],
          datasets: [{
            label: '완독 수 (권)',
            data: monthlyCounts,
            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.6)' : 'rgba(14, 165, 233, 0.75)',
            borderColor: isDark ? '#38bdf8' : '#0ea5e9',
            borderWidth: 1.5,
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { color: textColor } },
            y: { grid: { color: gridColor }, ticks: { color: textColor, stepSize: 1 }, min: 0 }
          }
        }
      });
    }

    const genreCtx = document.getElementById('genre-chart');
    if (genreCtx) {
      if (genreChartInstance) genreChartInstance.destroy();

      const genreCounts = {};
      books.forEach(b => {
        if (b.genre) genreCounts[b.genre] = (genreCounts[b.genre] || 0) + 1;
      });

      const labels = Object.keys(genreCounts);
      const data = Object.values(genreCounts);

      if (labels.length === 0) {
        labels.push('등록된 장르 없음');
        data.push(1);
      }

      const colors = isDark
        ? ['rgba(56,189,248,0.75)', 'rgba(192,132,252,0.75)', 'rgba(52,211,153,0.75)', 'rgba(248,113,113,0.75)', 'rgba(251,191,36,0.75)', 'rgba(148,163,184,0.5)']
        : ['#0ea5e9', '#a855f7', '#10b981', '#ef4444', '#f59e0b', '#94a3b8'];

      genreChartInstance = new Chart(genreCtx, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{ data, backgroundColor: colors, borderWidth: isDark ? 2 : 1, borderColor: isDark ? '#121826' : '#ffffff' }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right', labels: { color: textColor, boxWidth: 12, font: { size: 11 } } }
          },
          cutout: '65%'
        }
      });
    }
  }
};

window.Dashboard = Dashboard;
