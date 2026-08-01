const http = require('http');
const path = require('path');
const fs = require('fs');
const url = require('url');

const { readCollection, saveItem, deleteItem, findItems, findOne } = require('./db/jsonStorage');
const { createToken, verifyToken, hashPassword, verifyPassword, revokeToken } = require('./utils/jwt');
const { seedDefaultData } = require('./db/seed');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Rate Limiter Memory Store for Login Brute Force Mitigation
const loginAttempts = new Map();
const MAX_LOGIN_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutos

function isRateLimited(ip) {
  const now = Date.now();
  const attempts = loginAttempts.get(ip) || [];
  const recentAttempts = attempts.filter(time => now - time < WINDOW_MS);
  loginAttempts.set(ip, recentAttempts);

  if (recentAttempts.length >= MAX_LOGIN_ATTEMPTS) {
    return true;
  }
  recentAttempts.push(now);
  loginAttempts.set(ip, recentAttempts);
  return false;
}

// Initialize Seed & Migration Data
seedDefaultData();

// Helper to parse JSON request body
function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

// Helper to send JSON response
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
  });
  res.end(JSON.stringify(data));
}

// Extract and verify Authorization header
function getAuthUser(req) {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  if (!payload) return null;
  return { ...payload, rawToken: token };
}

// MIME types for static file server
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Create HTTP Server
const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();
  const clientIp = req.socket.remoteAddress || '127.0.0.1';

  // Handle CORS Preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
    });
    return res.end();
  }

  // --- API ROUTES ---
  if (pathname.startsWith('/api/')) {

    // 1. AUTH ROUTES
    if (pathname === '/api/auth/register' && method === 'POST') {
      try {
        const body = await parseJsonBody(req);
        const { name, email, password } = body;
        if (!name || !email || !password) {
          return sendJson(res, 400, { error: 'Preencha todos os campos obrigatórios.' });
        }

        const existing = findOne('users', u => u.email.toLowerCase() === email.toLowerCase());
        if (existing) {
          return sendJson(res, 400, { error: 'Este e-mail já está cadastrado.' });
        }

        const { hash, salt } = hashPassword(password);
        const newUser = {
          id: `usr_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          name,
          email: email.toLowerCase(),
          passwordHash: hash,
          salt: salt,
          createdAt: new Date().toISOString()
        };

        saveItem('users', newUser);

        // Seed initial default boards & goals for newly registered user
        seedUserData(newUser.id);

        const token = createToken({ userId: newUser.id, email: newUser.email, name: newUser.name });
        return sendJson(res, 201, {
          token,
          user: { id: newUser.id, name: newUser.name, email: newUser.email }
        });
      } catch (err) {
        return sendJson(res, 500, { error: 'Erro ao registrar usuário.' });
      }
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      try {
        if (isRateLimited(clientIp)) {
          return sendJson(res, 429, { error: 'Muitas tentativas incorretas. Aguarde 15 minutos.' });
        }

        const body = await parseJsonBody(req);
        const { email, password } = body;
        if (!email || !password) {
          return sendJson(res, 400, { error: 'Informe e-mail e senha.' });
        }

        const user = findOne('users', u => u.email.toLowerCase() === email.toLowerCase());
        if (!user || !verifyPassword(password, user.passwordHash, user.salt)) {
          return sendJson(res, 401, { error: 'E-mail ou senha incorretos.' });
        }

        const token = createToken({ userId: user.id, email: user.email, name: user.name });
        return sendJson(res, 200, {
          token,
          user: { id: user.id, name: user.name, email: user.email }
        });
      } catch (err) {
        return sendJson(res, 500, { error: 'Erro no processo de login.' });
      }
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      const auth = getAuthUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Sessão inválida ou token expirado.' });
      return sendJson(res, 200, { user: { id: auth.userId, name: auth.name, email: auth.email } });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      const auth = getAuthUser(req);
      if (auth && auth.jti) {
        // Invalidate token by adding jti to revoked_tokens.json
        revokeToken(auth.jti, auth.exp);
      }
      return sendJson(res, 200, { message: 'Sessão encerrada com sucesso.' });
    }

    // AUTH MIDDLEWARE MANDATORY FOR ALL REMAINING API ENDPOINTS
    const authUser = getAuthUser(req);
    if (!authUser) {
      return sendJson(res, 401, { error: 'Acesso negado. Token ausente, revogado ou expirado.' });
    }
    const userId = authUser.userId;

    // 2. BOARDS ROUTES (ISOLATED BY userId)
    if (pathname === '/api/boards' && method === 'GET') {
      const boards = findItems('boards', b => b.userId === userId);
      return sendJson(res, 200, boards);
    }

    if (pathname === '/api/boards' && method === 'POST') {
      const body = await parseJsonBody(req);
      const newBoard = {
        id: `board_${Date.now()}`,
        userId,
        title: body.title || 'Novo Quadro',
        description: body.description || '',
        isDefault: false,
        createdAt: new Date().toISOString()
      };
      saveItem('boards', newBoard);
      return sendJson(res, 201, newBoard);
    }

    if (pathname.startsWith('/api/boards/') && method === 'DELETE') {
      const boardId = pathname.replace('/api/boards/', '');
      deleteItem('boards', boardId, userId);
      return sendJson(res, 200, { success: true });
    }

    // 3. PROJECTS ROUTES (ISOLATED BY userId)
    if (pathname === '/api/projects' && method === 'GET') {
      const projects = findItems('projects', p => p.userId === userId);
      return sendJson(res, 200, projects);
    }

    if (pathname === '/api/projects' && method === 'POST') {
      const body = await parseJsonBody(req);
      const newProject = {
        id: `proj_${Date.now()}`,
        userId,
        title: body.title,
        category: body.category || 'Projeto IA CNC',
        description: body.description || '',
        createdAt: new Date().toISOString()
      };
      saveItem('projects', newProject);
      return sendJson(res, 201, newProject);
    }

    if (pathname.startsWith('/api/projects/') && method === 'DELETE') {
      const projId = pathname.replace('/api/projects/', '');
      deleteItem('projects', projId, userId);
      return sendJson(res, 200, { success: true });
    }

    // 4. TASKS ROUTES (ISOLATED BY userId)
    if (pathname === '/api/tasks' && method === 'GET') {
      const userTasks = findItems('tasks', t => t.userId === userId);
      const todayStr = new Date().toISOString().split('T')[0];

      const annotated = userTasks.map(t => {
        const isOverdue = t.deadline && t.deadline < todayStr && t.status !== 'Concluído';
        const isCompletedOnTime = t.status === 'Concluído' && (!t.deadline || t.completedAt <= t.deadline);
        return {
          ...t,
          isOverdue,
          isCompletedOnTime
        };
      });
      return sendJson(res, 200, annotated);
    }

    if (pathname === '/api/tasks' && method === 'POST') {
      const body = await parseJsonBody(req);
      if (!body.title) {
        return sendJson(res, 400, { error: 'O título da tarefa é obrigatório.' });
      }

      const newTask = {
        id: `task_${Date.now()}`,
        userId,
        boardId: body.boardId || 'board_main_01',
        projectId: body.projectId || null,
        title: body.title,
        description: body.description || '',
        category: body.category || 'Projeto IA CNC',
        priority: body.priority || 'Média',
        status: body.status || 'Backlog',
        deadline: body.deadline || '',
        completedAt: body.status === 'Concluído' ? new Date().toISOString() : null,
        estimatedHours: parseFloat(body.estimatedHours) || 0,
        spentMinutes: parseInt(body.spentMinutes) || 0,
        createdAt: new Date().toISOString()
      };

      saveItem('tasks', newTask);
      return sendJson(res, 201, newTask);
    }

    if (pathname.startsWith('/api/tasks/') && method === 'PUT') {
      const taskId = pathname.replace('/api/tasks/', '').split('/')[0];
      const existing = findOne('tasks', t => t.id === taskId && t.userId === userId);
      if (!existing) {
        return sendJson(res, 404, { error: 'Tarefa não encontrada ou acesso negado.' });
      }

      const body = await parseJsonBody(req);
      const isNowCompleted = body.status === 'Concluído' && existing.status !== 'Concluído';

      const updated = {
        ...existing,
        ...body,
        userId, // Enforce current userId
        completedAt: isNowCompleted ? new Date().toISOString() : (body.status !== 'Concluído' ? null : existing.completedAt),
        updatedAt: new Date().toISOString()
      };

      saveItem('tasks', updated);
      return sendJson(res, 200, updated);
    }

    if (pathname.includes('/time') && method === 'POST') {
      const parts = pathname.split('/');
      const taskId = parts[3];
      const existing = findOne('tasks', t => t.id === taskId && t.userId === userId);
      if (!existing) {
        return sendJson(res, 404, { error: 'Tarefa não encontrada.' });
      }

      const body = await parseJsonBody(req);
      const minutesToAdd = parseInt(body.minutesToAdd) || 0;
      const newTotal = (existing.spentMinutes || 0) + minutesToAdd;

      const updated = {
        ...existing,
        spentMinutes: newTotal >= 0 ? newTotal : 0,
        updatedAt: new Date().toISOString()
      };

      saveItem('tasks', updated);
      return sendJson(res, 200, updated);
    }

    if (pathname.startsWith('/api/tasks/') && method === 'DELETE') {
      const taskId = pathname.replace('/api/tasks/', '');
      deleteItem('tasks', taskId, userId);
      return sendJson(res, 200, { success: true });
    }

    // 5. GOALS ROUTES (ISOLATED BY userId)
    if (pathname === '/api/goals' && method === 'GET') {
      const goals = findItems('goals', g => g.userId === userId);
      const tasks = findItems('tasks', t => t.userId === userId);

      const goalsWithProgress = goals.map(g => {
        const catTasks = tasks.filter(t => t.category === g.category);
        const totalMinutes = catTasks.reduce((sum, t) => sum + (t.spentMinutes || 0), 0);
        const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
        
        return {
          ...g,
          actualHours: totalHours,
          weeklyProgressPercent: Math.min(100, Math.round((totalHours / (g.targetHoursWeekly || 1)) * 100))
        };
      });

      return sendJson(res, 200, goalsWithProgress);
    }

    if (pathname === '/api/goals' && method === 'POST') {
      const body = await parseJsonBody(req);
      const newGoal = {
        id: `goal_${Date.now()}`,
        userId,
        category: body.category,
        targetHoursDaily: parseFloat(body.targetHoursDaily) || 1,
        targetHoursWeekly: parseFloat(body.targetHoursWeekly) || 5,
        description: body.description || '',
        createdAt: new Date().toISOString()
      };
      saveItem('goals', newGoal);
      return sendJson(res, 201, newGoal);
    }

    // 6. DASHBOARD METRICS (STRICTLY ISOLATED BY userId)
    if (pathname === '/api/dashboard/stats' && method === 'GET') {
      const tasks = findItems('tasks', t => t.userId === userId);
      const goals = findItems('goals', g => g.userId === userId);
      const todayStr = new Date().toISOString().split('T')[0];

      const categories = ['Projeto IA CNC', 'Trabalho', 'Estudos', 'Academia', 'Pessoal'];
      const timeByCategory = {};
      categories.forEach(c => { timeByCategory[c] = 0; });
      tasks.forEach(t => {
        if (timeByCategory[t.category] !== undefined) {
          timeByCategory[t.category] += (t.spentMinutes || 0);
        }
      });

      const columnsCount = {
        'Backlog': 0,
        'Hoje': 0,
        'Em andamento': 0,
        'Aguardando': 0,
        'Concluído': 0
      };

      let completedOnTime = 0;
      let completedLate = 0;
      let overdueActive = 0;

      tasks.forEach(t => {
        if (columnsCount[t.status] !== undefined) {
          columnsCount[t.status]++;
        }
        if (t.status === 'Concluído') {
          if (t.deadline && t.completedAt && t.completedAt > t.deadline) {
            completedLate++;
          } else {
            completedOnTime++;
          }
        } else {
          if (t.deadline && t.deadline < todayStr) {
            overdueActive++;
          }
        }
      });

      return sendJson(res, 200, {
        totalTasks: tasks.length,
        timeByCategoryMinutes: timeByCategory,
        columnsCount,
        overdueActive,
        completedOnTime,
        completedLate,
        goalsCount: goals.length
      });
    }

    return sendJson(res, 404, { error: 'Endpoint não encontrado.' });
  }

  // --- STATIC FILE SERVING ---
  let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
  
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Acesso Negado');
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(500);
        res.end('Erro ao ler arquivo');
      } else {
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
      }
    });
  });
});

function seedUserData(userId) {
  const defaultBoard = {
    id: `board_${userId}_01`,
    userId,
    title: 'Quadro Principal - Rotina & IA CNC',
    description: 'Gerenciamento integrado da rotina industrial, estudos SENAI e projeto da IA de CNC',
    isDefault: true,
    createdAt: new Date().toISOString()
  };
  saveItem('boards', defaultBoard);

  const defaultGoals = [
    { id: `goal_${userId}_1`, userId, category: 'Projeto IA CNC', targetHoursDaily: 1.5, targetHoursWeekly: 8.0, description: 'Desenvolver IA de diagnósticos CNC' },
    { id: `goal_${userId}_2`, userId, category: 'Trabalho', targetHoursDaily: 7.5, targetHoursWeekly: 37.5, description: 'Manutenção elétrica industrial' },
    { id: `goal_${userId}_3`, userId, category: 'Estudos', targetHoursDaily: 3.0, targetHoursWeekly: 15.0, description: 'Aulas e tarefas SENAI' },
    { id: `goal_${userId}_4`, userId, category: 'Academia', targetHoursDaily: 1.5, targetHoursWeekly: 7.5, description: 'Treino de musculação' },
    { id: `goal_${userId}_5`, userId, category: 'Pessoal', targetHoursDaily: 1.0, targetHoursWeekly: 5.0, description: 'Organização e descansos' }
  ];
  defaultGoals.forEach(g => saveItem('goals', g));
}

server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 SERVIDOR CNC KANBAN RODANDO NA PORTA ${PORT}`);
  console.log(`🔐 SISTEMA DE AUTENTICAÇÃO JWT E ISOLAMENTO ATIVO`);
  console.log(`🌐 Acesse no navegador: http://localhost:${PORT}`);
  console.log(`====================================================`);
});
