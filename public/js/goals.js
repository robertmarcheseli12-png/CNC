/**
 * GOALS MODULE - Metas Diárias e Semanais por Categoria
 */

function renderGoalsView(goals, tasks) {
  const container = document.getElementById('goals-grid');
  if (!container) return;

  container.innerHTML = '';

  if (goals.length === 0) {
    container.innerHTML = '<div style="color: var(--text-dim);">Nenhuma meta configurada ainda. Clique em "Nova Meta" acima.</div>';
    return;
  }

  goals.forEach(goal => {
    // Calculate total hours spent in tasks of this category
    const categoryTasks = tasks.filter(t => t.category === goal.category);
    const totalSpentMinutes = categoryTasks.reduce((sum, t) => sum + (t.spentMinutes || 0), 0);
    const actualHours = Math.round((totalSpentMinutes / 60) * 10) / 10;

    const weeklyTarget = goal.targetHoursWeekly || 5;
    const progressPercent = Math.min(100, Math.round((actualHours / weeklyTarget) * 100));

    const card = document.createElement('div');
    card.className = 'goal-card glass-panel';
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="category-tag ${getCategoryClass(goal.category)}">${goal.category}</span>
        <span style="font-weight: 700; color: var(--cat-ia);">${progressPercent}%</span>
      </div>

      <h3 style="font-size: 1.1rem; font-weight: 700;">${goal.description || `Meta de ${goal.category}`}</h3>

      <div style="display: flex; justify-content: space-between; font-size: 0.85rem; color: var(--text-muted);">
        <span>Progresso Semanal:</span>
        <span style="font-weight: 600; color: var(--text-main);">${actualHours}h / ${weeklyTarget}h</span>
      </div>

      <div class="goal-progress-bar-bg">
        <div class="goal-progress-bar-fill" style="width: ${progressPercent}%"></div>
      </div>

      <div style="font-size: 0.8rem; color: var(--text-dim); display: flex; justify-content: space-between;">
        <span>Meta Diária: ${goal.targetHoursDaily || 1}h/dia</span>
        <span>${categoryTasks.length} tarefas associadas</span>
      </div>
    `;

    container.appendChild(card);
  });
}
