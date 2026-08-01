/**
 * APP MAIN ORCHESTRATOR - Estado Global, REST API Calls, Roteamento SPA e Eventos
 */

const API_BASE = '/api';

// Global State
const state = {
  token: localStorage.getItem('cnc_jwt_token') || null,
  user: JSON.parse(localStorage.getItem('cnc_user_data') || 'null'),
  boards: [],
  activeBoardId: null,
  projects: [],
  tasks: [],
  goals: [],
  currentView: 'kanban',
  categoryFilter: 'all',
  priorityFilter: 'all',
  projectFilter: 'all',
  searchQuery: ''
};

// API Helper with JWT Headers
async function apiRequest(endpoint, method = 'GET', data = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }

  const config = { method, headers };
  if (data) config.body = JSON.stringify(data);

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, config);
    const result = await res.json();
    if (!res.ok) {
      if (res.status === 401 && endpoint !== '/auth/login' && endpoint !== '/auth/register') {
        logoutUser();
      }
      throw new Error(result.error || 'Erro na requisição');
    }
    return result;
  } catch (err) {
    console.error(`[API Error] ${endpoint}:`, err);
    throw err;
  }
}

// Auth Handlers
function checkAuthStatus() {
  const authContainer = document.getElementById('auth-container');
  const appContainer = document.getElementById('app-container');

  if (state.token && state.user) {
    authContainer.classList.add('hidden');
    appContainer.classList.remove('hidden');

    const userNameElem = document.getElementById('user-display-name');
    if (userNameElem) userNameElem.textContent = state.user.name || 'Técnico CNC';

    loadInitialAppData();
  } else {
    authContainer.classList.remove('hidden');
    appContainer.classList.add('hidden');
  }
}

function logoutUser() {
  localStorage.removeItem('cnc_jwt_token');
  localStorage.removeItem('cnc_user_data');
  state.token = null;
  state.user = null;
  checkAuthStatus();
}

// Load Application Data
async function loadInitialAppData() {
  try {
    const [boards, projects, tasks, goals] = await Promise.all([
      apiRequest('/boards'),
      apiRequest('/projects'),
      apiRequest('/tasks'),
      apiRequest('/goals')
    ]);

    state.boards = boards;
    state.projects = projects;
    state.tasks = tasks;
    state.goals = goals;

    if (boards.length > 0 && !state.activeBoardId) {
      state.activeBoardId = boards[0].id;
    }

    renderBoardSelect();
    renderProjectFilters();
    refreshCurrentView();
    updateNotifications(state.tasks);
  } catch (err) {
    console.error('Erro ao carregar dados do sistema:', err);
  }
}

// Refresh Current Active View
function refreshCurrentView() {
  if (state.currentView === 'kanban') {
    renderKanbanBoard(state.tasks, state.categoryFilter, state.searchQuery, state.priorityFilter, state.projectFilter);
  } else if (state.currentView === 'projects') {
    renderProjectsView();
  } else if (state.currentView === 'goals') {
    renderGoalsView(state.goals, state.tasks);
  } else if (state.currentView === 'analytics') {
    loadAnalytics();
  }
}

// Load Analytics Stats
async function loadAnalytics() {
  try {
    const stats = await apiRequest('/dashboard/stats');
    renderAnalyticsDashboard(stats);
  } catch (err) {
    console.error('Erro ao carregar analytics:', err);
  }
}

// Render Board Select Dropdown
function renderBoardSelect() {
  const select = document.getElementById('active-board-select');
  if (!select) return;
  select.innerHTML = '';
  state.boards.forEach(b => {
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.textContent = b.title;
    if (b.id === state.activeBoardId) opt.selected = true;
    select.appendChild(opt);
  });
}

// Render Project Filters Select
function renderProjectFilters() {
  const taskProjSelect = document.getElementById('task-project');
  const filterProjSelect = document.getElementById('project-filter-select');

  if (taskProjSelect) {
    taskProjSelect.innerHTML = '<option value="">(Nenhum projeto)</option>';
    state.projects.forEach(p => {
      taskProjSelect.innerHTML += `<option value="${p.id}">${p.title} (${p.category})</option>`;
    });
  }

  if (filterProjSelect) {
    filterProjSelect.innerHTML = '<option value="all">Todos os Projetos</option>';
    state.projects.forEach(p => {
      filterProjSelect.innerHTML += `<option value="${p.id}">${p.title}</option>`;
    });
  }
}

// Render Projects View
function renderProjectsView() {
  const container = document.getElementById('projects-grid');
  if (!container) return;
  container.innerHTML = '';

  if (state.projects.length === 0) {
    container.innerHTML = '<div style="color: var(--text-dim);">Nenhum projeto cadastrado. Clique em "Novo Projeto".</div>';
    return;
  }

  state.projects.forEach(p => {
    const projTasks = state.tasks.filter(t => t.projectId === p.id);
    const completedTasks = projTasks.filter(t => t.status === 'Concluído').length;

    const card = document.createElement('div');
    card.className = 'project-card glass-panel';
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="category-tag ${getCategoryClass(p.category)}">${p.category}</span>
        <span style="font-size: 0.8rem; color: var(--text-dim);">${projTasks.length} Tarefas</span>
      </div>
      <h3 style="font-size: 1.1rem; font-weight: 700;">${p.title}</h3>
      <p style="font-size: 0.85rem; color: var(--text-muted);">${p.description || 'Sem descrição.'}</p>
      <div style="font-size: 0.8rem; color: var(--cat-ia); font-weight: 600; margin-top: auto;">
        Progressos: ${completedTasks} / ${projTasks.length} concluídas
      </div>
    `;
    container.appendChild(card);
  });
}

// Move Task Column Handler
window.moveTaskColumn = async function(taskId, newStatus) {
  try {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const updated = await apiRequest(`/tasks/${taskId}`, 'PUT', { status: newStatus });
    const index = state.tasks.findIndex(t => t.id === taskId);
    if (index >= 0) state.tasks[index] = updated;

    refreshCurrentView();
    updateNotifications(state.tasks);
  } catch (err) {
    alert('Erro ao mover tarefa: ' + err.message);
  }
};

// Open Task Edit Modal
window.openTaskModal = function(task = null) {
  const modal = document.getElementById('task-modal');
  const form = document.getElementById('task-form');
  const deleteBtn = document.getElementById('delete-task-btn');
  const modalTitle = document.getElementById('task-modal-title');

  if (!modal || !form) return;

  if (task) {
    modalTitle.textContent = 'Editar Tarefa';
    document.getElementById('task-id').value = task.id;
    document.getElementById('task-title').value = task.title || '';
    document.getElementById('task-description').value = task.description || '';
    document.getElementById('task-category').value = task.category || 'Projeto IA CNC';
    document.getElementById('task-priority').value = task.priority || 'Média';
    document.getElementById('task-status').value = task.status || 'Backlog';
    document.getElementById('task-deadline').value = task.deadline || '';
    document.getElementById('task-project').value = task.projectId || '';
    document.getElementById('task-estimated').value = task.estimatedHours || '';
    document.getElementById('task-spent').value = task.spentMinutes || 0;
    deleteBtn.classList.remove('hidden');
  } else {
    modalTitle.textContent = 'Nova Tarefa';
    form.reset();
    document.getElementById('task-id').value = '';
    deleteBtn.classList.add('hidden');
  }

  modal.classList.remove('hidden');
};

// Setup Timer Events
function setupTimerListeners() {
  const timer = window.taskTimer;
  const activeWidget = document.getElementById('active-timer-widget');
  const headerWidget = document.getElementById('header-active-timer');
  const taskTitleElem = document.getElementById('timer-task-title');
  const clockDisplay = document.getElementById('timer-clock-display');
  const headerClock = document.getElementById('header-timer-clock');

  timer.onTick = (formattedTime) => {
    if (clockDisplay) clockDisplay.textContent = formattedTime;
    if (headerClock) headerClock.textContent = formattedTime;
  };

  timer.onStop = async (taskId, minutesToAdd) => {
    try {
      const updated = await apiRequest(`/tasks/${taskId}/time`, 'POST', { minutesToAdd });
      const index = state.tasks.findIndex(t => t.id === taskId);
      if (index >= 0) state.tasks[index] = updated;

      refreshCurrentView();
    } catch (err) {
      console.error('Erro ao salvar tempo do cronômetro:', err);
    }
  };

  // Toggle Timer from Card Button
  document.addEventListener('click', (e) => {
    const timerBtn = e.target.closest('.toggle-timer-btn');
    if (timerBtn) {
      const taskId = timerBtn.getAttribute('data-id');
      const taskTitle = timerBtn.getAttribute('data-title');

      if (timer.activeTaskId === taskId) {
        // Stop timer
        timer.stop(true);
        activeWidget.classList.add('hidden');
        headerWidget.classList.add('hidden');
      } else {
        // Start timer
        const currentTask = state.tasks.find(t => t.id === taskId);
        const started = timer.start(taskId, taskTitle, 0);
        if (started) {
          if (taskTitleElem) taskTitleElem.textContent = taskTitle;
          activeWidget.classList.remove('hidden');
          headerWidget.classList.remove('hidden');
        }
      }
      refreshCurrentView();
    }

    // Manual Time Modal Button
    const manualBtn = e.target.closest('.add-manual-time-btn');
    if (manualBtn) {
      const taskId = manualBtn.getAttribute('data-id');
      const taskTitle = manualBtn.getAttribute('data-title');
      const modal = document.getElementById('manual-time-modal');
      document.getElementById('time-task-id').value = taskId;
      document.getElementById('time-task-name').textContent = taskTitle;
      modal.classList.remove('hidden');
    }
  });

  // Pause / Stop Timer Widget Buttons
  const pauseBtn = document.getElementById('timer-pause-btn');
  const stopBtn = document.getElementById('timer-stop-btn');

  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => {
      const isPaused = timer.pause();
      pauseBtn.textContent = isPaused ? 'Retomar' : 'Pausar';
    });
  }

  if (stopBtn) {
    stopBtn.addEventListener('click', () => {
      timer.stop(true);
      activeWidget.classList.add('hidden');
      headerWidget.classList.add('hidden');
      refreshCurrentView();
    });
  }
}

// DOM Ready Setup
document.addEventListener('DOMContentLoaded', () => {

  // Auth Forms Switch
  document.getElementById('show-register-btn').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('login-form').classList.add('hidden');
    document.getElementById('register-form').classList.remove('hidden');
  });

  document.getElementById('show-login-btn').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('register-form').classList.add('hidden');
    document.getElementById('login-form').classList.remove('hidden');
  });

  // Submit Login Form
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('auth-alert');
    alertBox.classList.add('hidden');

    try {
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      const res = await apiRequest('/auth/login', 'POST', { email, password });

      state.token = res.token;
      state.user = res.user;
      localStorage.setItem('cnc_jwt_token', res.token);
      localStorage.setItem('cnc_user_data', JSON.stringify(res.user));

      checkAuthStatus();
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.classList.remove('hidden');
    }
  });

  // Submit Register Form
  document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('auth-alert');
    alertBox.classList.add('hidden');

    try {
      const name = document.getElementById('reg-name').value;
      const email = document.getElementById('reg-email').value;
      const password = document.getElementById('reg-password').value;
      const res = await apiRequest('/auth/register', 'POST', { name, email, password });

      state.token = res.token;
      state.user = res.user;
      localStorage.setItem('cnc_jwt_token', res.token);
      localStorage.setItem('cnc_user_data', JSON.stringify(res.user));

      checkAuthStatus();
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.classList.remove('hidden');
    }
  });

  // Logout
  document.getElementById('logout-btn').addEventListener('click', logoutUser);

  // Sidebar Views Switch
  document.querySelectorAll('.sidebar-nav .nav-item[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sidebar-nav .nav-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const view = btn.getAttribute('data-view');
      state.currentView = view;

      document.querySelectorAll('.view-section').forEach(sec => sec.classList.add('hidden'));
      const activeSec = document.getElementById(`view-${view}`);
      if (activeSec) activeSec.classList.remove('hidden');

      refreshCurrentView();
    });
  });

  // Category Filter Buttons
  document.querySelectorAll('.cat-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cat-filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.categoryFilter = btn.getAttribute('data-cat');
      refreshCurrentView();
    });
  });

  // Priority & Project Filters
  const prioSelect = document.getElementById('priority-filter-select');
  if (prioSelect) {
    prioSelect.addEventListener('change', (e) => {
      state.priorityFilter = e.target.value;
      refreshCurrentView();
    });
  }

  const projSelect = document.getElementById('project-filter-select');
  if (projSelect) {
    projSelect.addEventListener('change', (e) => {
      state.projectFilter = e.target.value;
      refreshCurrentView();
    });
  }

  // Search Input
  const searchInput = document.getElementById('kanban-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      refreshCurrentView();
    });
  }

  // New Task Buttons
  document.getElementById('new-task-btn').addEventListener('click', () => window.openTaskModal(null));

  // Submit Task Form
  document.getElementById('task-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const taskId = document.getElementById('task-id').value;

    const payload = {
      title: document.getElementById('task-title').value,
      description: document.getElementById('task-description').value,
      category: document.getElementById('task-category').value,
      priority: document.getElementById('task-priority').value,
      status: document.getElementById('task-status').value,
      deadline: document.getElementById('task-deadline').value,
      projectId: document.getElementById('task-project').value || null,
      estimatedHours: parseFloat(document.getElementById('task-estimated').value) || 0,
      spentMinutes: parseInt(document.getElementById('task-spent').value) || 0
    };

    try {
      if (taskId) {
        const updated = await apiRequest(`/tasks/${taskId}`, 'PUT', payload);
        const idx = state.tasks.findIndex(t => t.id === taskId);
        if (idx >= 0) state.tasks[idx] = updated;
      } else {
        const created = await apiRequest('/tasks', 'POST', payload);
        state.tasks.push(created);
      }

      document.getElementById('task-modal').classList.add('hidden');
      refreshCurrentView();
      updateNotifications(state.tasks);
    } catch (err) {
      alert('Erro ao salvar tarefa: ' + err.message);
    }
  });

  // Delete Task Button
  document.getElementById('delete-task-btn').addEventListener('click', async () => {
    const taskId = document.getElementById('task-id').value;
    if (!taskId) return;
    if (confirm('Tem certeza que deseja excluir esta tarefa?')) {
      try {
        await apiRequest(`/tasks/${taskId}`, 'DELETE');
        state.tasks = state.tasks.filter(t => t.id !== taskId);
        document.getElementById('task-modal').classList.add('hidden');
        refreshCurrentView();
        updateNotifications(state.tasks);
      } catch (err) {
        alert('Erro ao excluir tarefa: ' + err.message);
      }
    }
  });

  // Manual Time Form
  document.getElementById('manual-time-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const taskId = document.getElementById('time-task-id').value;
    const minutesToAdd = parseInt(document.getElementById('add-minutes-input').value) || 0;

    if (taskId && minutesToAdd > 0) {
      try {
        const updated = await apiRequest(`/tasks/${taskId}/time`, 'POST', { minutesToAdd });
        const idx = state.tasks.findIndex(t => t.id === taskId);
        if (idx >= 0) state.tasks[idx] = updated;

        document.getElementById('manual-time-modal').classList.add('hidden');
        refreshCurrentView();
      } catch (err) {
        alert('Erro ao adicionar tempo: ' + err.message);
      }
    }
  });

  // Quick Add Minutes Buttons
  document.querySelectorAll('.quick-add').forEach(btn => {
    btn.addEventListener('click', () => {
      const min = btn.getAttribute('data-min');
      document.getElementById('add-minutes-input').value = min;
    });
  });

  // New Project Button & Modal Form
  document.getElementById('new-project-btn').addEventListener('click', () => {
    document.getElementById('project-modal').classList.remove('hidden');
  });

  document.getElementById('project-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      title: document.getElementById('proj-title').value,
      category: document.getElementById('proj-category').value,
      description: document.getElementById('proj-desc').value
    };

    try {
      const created = await apiRequest('/projects', 'POST', payload);
      state.projects.push(created);
      renderProjectFilters();
      document.getElementById('project-modal').classList.add('hidden');
      if (state.currentView === 'projects') renderProjectsView();
    } catch (err) {
      alert('Erro ao criar projeto: ' + err.message);
    }
  });

  // New Goal Button & Modal Form
  document.getElementById('new-goal-btn').addEventListener('click', () => {
    document.getElementById('goal-modal').classList.remove('hidden');
  });

  document.getElementById('goal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      category: document.getElementById('goal-category').value,
      targetHoursDaily: parseFloat(document.getElementById('goal-daily').value) || 1,
      targetHoursWeekly: parseFloat(document.getElementById('goal-weekly').value) || 5,
      description: document.getElementById('goal-desc').value
    };

    try {
      const created = await apiRequest('/goals', 'POST', payload);
      state.goals.push(created);
      document.getElementById('goal-modal').classList.add('hidden');
      if (state.currentView === 'goals') renderGoalsView(state.goals, state.tasks);
    } catch (err) {
      alert('Erro ao salvar meta: ' + err.message);
    }
  });

  // Close Modals buttons
  document.querySelectorAll('.close-modal-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const modalId = btn.getAttribute('data-modal');
      const modal = document.getElementById(modalId);
      if (modal) modal.classList.add('hidden');
    });
  });

  // Toggle Sidebar Mobile
  document.getElementById('toggle-sidebar-btn').addEventListener('click', () => {
    document.getElementById('app-sidebar').classList.toggle('open');
  });

  // Refresh Analytics Button
  const refreshAnalyticsBtn = document.getElementById('refresh-analytics-btn');
  if (refreshAnalyticsBtn) {
    refreshAnalyticsBtn.addEventListener('click', loadAnalytics);
  }

  setupTimerListeners();
  checkAuthStatus();
});
