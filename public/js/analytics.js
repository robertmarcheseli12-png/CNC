/**
 * ANALYTICS DASHBOARD MODULE - Gráficos Interativos via Chart.js
 */

let timeChartInstance = null;
let deadlineChartInstance = null;
let columnChartInstance = null;

function renderAnalyticsDashboard(statsData) {
  if (!window.Chart) return;

  // 1. Update Metrics Cards
  const totalMin = Object.values(statsData.timeByCategoryMinutes || {}).reduce((a, b) => a + b, 0);
  const totalHrs = Math.floor(totalMin / 60);
  const remainingMin = totalMin % 60;
  
  const metricTotal = document.getElementById('metric-total-time');
  if (metricTotal) metricTotal.textContent = `${totalHrs}h ${remainingMin}m`;

  const iaMin = statsData.timeByCategoryMinutes['Projeto IA CNC'] || 0;
  const iaHrs = Math.floor(iaMin / 60);
  const iaRemMin = iaMin % 60;
  const metricIa = document.getElementById('metric-ia-time');
  if (metricIa) metricIa.textContent = `${iaHrs}h ${iaRemMin}m`;

  const metricOnTime = document.getElementById('metric-on-time');
  if (metricOnTime) metricOnTime.textContent = statsData.completedOnTime || 0;

  const metricOverdue = document.getElementById('metric-overdue');
  if (metricOverdue) metricOverdue.textContent = statsData.overdueActive || 0;

  // 2. Chart 1: Time Spent by Category (Doughnut)
  const ctxTime = document.getElementById('chart-time-category');
  if (ctxTime) {
    if (timeChartInstance) timeChartInstance.destroy();
    
    const categories = Object.keys(statsData.timeByCategoryMinutes || {});
    const valuesHours = categories.map(c => Math.round(((statsData.timeByCategoryMinutes[c] || 0) / 60) * 10) / 10);

    timeChartInstance = new Chart(ctxTime, {
      type: 'doughnut',
      data: {
        labels: categories,
        datasets: [{
          data: valuesHours,
          backgroundColor: ['#00f2fe', '#fbbf24', '#818cf8', '#f87171', '#34d399'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94a3b8', font: { family: 'Inter' } } }
        }
      }
    });
  }

  // 3. Chart 2: Deadlines (Completed On-Time vs Overdue) (Bar)
  const ctxDeadline = document.getElementById('chart-deadlines');
  if (ctxDeadline) {
    if (deadlineChartInstance) deadlineChartInstance.destroy();

    deadlineChartInstance = new Chart(ctxDeadline, {
      type: 'bar',
      data: {
        labels: ['No Prazo', 'Atrasadas'],
        datasets: [{
          label: 'Quantidade de Tarefas',
          data: [statsData.completedOnTime || 0, statsData.overdueActive || 0],
          backgroundColor: ['#34d399', '#f87171'],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          x: { ticks: { color: '#94a3b8' }, grid: { display: false } }
        },
        plugins: { legend: { display: false } }
      }
    });
  }

  // 4. Chart 3: Columns Distribution (Polar Area / Bar)
  const ctxColumn = document.getElementById('chart-columns');
  if (ctxColumn) {
    if (columnChartInstance) columnChartInstance.destroy();

    const cols = Object.keys(statsData.columnsCount || {});
    const counts = cols.map(c => statsData.columnsCount[c] || 0);

    columnChartInstance = new Chart(ctxColumn, {
      type: 'bar',
      data: {
        labels: cols,
        datasets: [{
          label: 'Tarefas',
          data: counts,
          backgroundColor: ['#64748b', '#fbbf24', '#00f2fe', '#a855f7', '#34d399'],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          x: { ticks: { color: '#94a3b8' }, grid: { display: false } }
        },
        plugins: { legend: { display: false } }
      }
    });
  }
}
