/**
 * NOTIFICATIONS MODULE - Alertas de Prazos Vencidos e Notificações no Sino
 */

function updateNotifications(tasks) {
  const bellBtn = document.getElementById('notification-bell-btn');
  const countBadge = document.getElementById('notification-count');
  const listElem = document.getElementById('notification-list');

  if (!countBadge || !listElem) return;

  const todayStr = new Date().toISOString().split('T')[0];
  
  // Tasks overdue or due today
  const alertTasks = tasks.filter(t => {
    if (t.status === 'Concluído') return false;
    return t.deadline && t.deadline <= todayStr;
  });

  if (alertTasks.length > 0) {
    countBadge.textContent = alertTasks.length;
    countBadge.classList.remove('hidden');
  } else {
    countBadge.classList.add('hidden');
  }

  listElem.innerHTML = '';
  if (alertTasks.length === 0) {
    listElem.innerHTML = '<li class="notification-item" style="color: var(--text-dim);">Nenhum prazo atrasado ou vencendo hoje. Excelente rotina!</li>';
    return;
  }

  alertTasks.forEach(t => {
    const isOverdue = t.deadline < todayStr;
    const li = document.createElement('li');
    li.className = 'notification-item unread';
    li.style.borderLeftColor = isOverdue ? 'var(--color-overdue)' : 'var(--priority-media)';
    
    li.innerHTML = `
      <div style="font-weight: 600; color: ${isOverdue ? 'var(--color-overdue)' : 'var(--priority-media)'}">
        ${isOverdue ? '🚨 FORA DO PRAZO' : '⚠️ VENCE HOJE'}
      </div>
      <div style="margin: 2px 0;">${t.title}</div>
      <div style="font-size: 0.75rem; color: var(--text-dim);">Área: ${t.category} | Deadline: ${t.deadline}</div>
    `;
    listElem.appendChild(li);
  });
}

// Toggle notification dropdown
document.addEventListener('DOMContentLoaded', () => {
  const bellBtn = document.getElementById('notification-bell-btn');
  const dropdown = document.getElementById('notification-dropdown');
  const clearBtn = document.getElementById('clear-notifications-btn');

  if (bellBtn && dropdown) {
    bellBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target) && !bellBtn.contains(e.target)) {
        dropdown.classList.add('hidden');
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      const badge = document.getElementById('notification-count');
      if (badge) badge.classList.add('hidden');
      if (dropdown) dropdown.classList.add('hidden');
    });
  }
});
