/**
 * KANBAN BOARD MODULE - Renderização de Colunas, Drag & Drop e Cards
 */

const COLUMNS = ['Backlog', 'Hoje', 'Em andamento', 'Aguardando', 'Concluído'];

function getCategoryClass(category) {
  switch (category) {
    case 'Projeto IA CNC': return 'tag-ia';
    case 'Trabalho': return 'tag-trabalho';
    case 'Estudos': return 'tag-estudos';
    case 'Academia': return 'tag-academia';
    case 'Pessoal': return 'tag-pessoal';
    default: return 'tag-ia';
  }
}

function getPriorityClass(priority) {
  switch (priority) {
    case 'Alta': return 'priority-alta';
    case 'Média': return 'priority-média';
    case 'Baixa': return 'priority-baixa';
    default: return 'priority-média';
  }
}

function formatMinutes(minutes) {
  if (!minutes || minutes <= 0) return '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

function renderKanbanBoard(tasks, activeCategory = 'all', searchFilter = '', priorityFilter = 'all', projectFilter = 'all') {
  const todayStr = new Date().toISOString().split('T')[0];

  // Clear all column containers
  COLUMNS.forEach(col => {
    const listElem = document.getElementById(`col-${col}`);
    const countElem = document.getElementById(`count-${col}`);
    if (listElem) listElem.innerHTML = '';
    if (countElem) countElem.textContent = '0';
  });

  const columnCounts = { Backlog: 0, Hoje: 0, 'Em andamento': 0, Aguardando: 0, Concluído: 0 };

  // Filter tasks
  const filteredTasks = tasks.filter(task => {
    // Category filter
    if (activeCategory !== 'all' && task.category !== activeCategory) return false;
    // Priority filter
    if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
    // Project filter
    if (projectFilter !== 'all' && task.projectId !== projectFilter) return false;
    // Search filter
    if (searchFilter.trim() !== '') {
      const q = searchFilter.toLowerCase();
      const matchTitle = task.title && task.title.toLowerCase().includes(q);
      const matchDesc = task.description && task.description.toLowerCase().includes(q);
      const matchCat = task.category && task.category.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchCat) return false;
    }
    return true;
  });

  filteredTasks.forEach(task => {
    const colName = task.status || 'Backlog';
    const listElem = document.getElementById(`col-${colName}`);
    if (!listElem) return;

    columnCounts[colName] = (columnCounts[colName] || 0) + 1;

    // Determine overdue / completed on time status
    const isOverdue = task.deadline && task.deadline < todayStr && task.status !== 'Concluído';
    const isCompletedOnTime = task.status === 'Concluído' && (!task.deadline || task.completedAt <= task.deadline);

    const card = document.createElement('div');
    card.className = `task-card ${isOverdue ? 'overdue' : ''} ${isCompletedOnTime ? 'completed-ontime' : ''}`;
    card.setAttribute('draggable', 'true');
    card.setAttribute('data-id', task.id);

    // Dynamic Deadline Badge
    let deadlineBadgeHtml = '';
    if (task.deadline) {
      if (isOverdue) {
        deadlineBadgeHtml = `<span class="card-deadline overdue-text" title="Vencido em ${task.deadline}">🚨 Vencida em ${task.deadline}</span>`;
      } else if (isCompletedOnTime) {
        deadlineBadgeHtml = `<span class="card-deadline ontime-text" title="Concluída no prazo">✅ No Prazo</span>`;
      } else {
        deadlineBadgeHtml = `<span class="card-deadline">📅 Até ${task.deadline}</span>`;
      }
    }

    // Stopwatch active indicator on card
    const isTimerRunning = window.taskTimer && window.taskTimer.activeTaskId === task.id;

    card.innerHTML = `
      <div class="card-top-tags">
        <span class="category-tag ${getCategoryClass(task.category)}">${task.category}</span>
        <span class="priority-badge ${getPriorityClass(task.priority)}">${task.priority}</span>
      </div>
      
      <div class="card-title">${task.title}</div>
      ${task.description ? `<div class="card-desc">${task.description}</div>` : ''}

      <div class="card-meta-row">
        ${deadlineBadgeHtml || '<span>Sem prazo</span>'}
        <div class="card-time-spent" title="Tempo Gasto Registrado">
          ⏱️ ${formatMinutes(task.spentMinutes)} ${task.estimatedHours ? `/ ${task.estimatedHours}h` : ''}
        </div>
      </div>

      <div class="card-actions-row">
        <button class="btn btn-secondary btn-sm toggle-timer-btn" data-id="${task.id}" data-title="${task.title.replace(/"/g, '&quot;')}">
          ${isTimerRunning ? '⏸️ Pausar Timer' : '▶️ Iniciar Timer'}
        </button>
        <button class="btn btn-text btn-sm add-manual-time-btn" data-id="${task.id}" data-title="${task.title.replace(/"/g, '&quot;')}">
          + Tempo
        </button>
        <button class="btn btn-text btn-sm edit-task-btn" data-id="${task.id}">
          ✏️ Editar
        </button>
      </div>
    `;

    // Click on Card (except buttons) opens edit modal
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if (window.openTaskModal) window.openTaskModal(task);
    });

    // Drag events
    card.addEventListener('dragstart', (e) => {
      card.classList.add('dragging');
      e.dataTransfer.setData('text/plain', task.id);
    });

    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
    });

    listElem.appendChild(card);
  });

  // Update counts
  COLUMNS.forEach(col => {
    const countElem = document.getElementById(`count-${col}`);
    if (countElem) countElem.textContent = columnCounts[col] || 0;
  });

  setupDragAndDrop();
}

// Setup Column Drop zones
function setupDragAndDrop() {
  COLUMNS.forEach(col => {
    const listElem = document.getElementById(`col-${col}`);
    if (!listElem) return;

    listElem.addEventListener('dragover', (e) => {
      e.preventDefault();
      listElem.classList.add('drag-over');
    });

    listElem.addEventListener('dragleave', () => {
      listElem.classList.remove('drag-over');
    });

    listElem.addEventListener('drop', (e) => {
      e.preventDefault();
      listElem.classList.remove('drag-over');
      const taskId = e.dataTransfer.getData('text/plain');
      if (taskId && window.moveTaskColumn) {
        window.moveTaskColumn(taskId, col);
      }
    });
  });
}
