const { saveItem, readCollection } = require('./jsonStorage');
const { hashPassword } = require('../utils/jwt');

function seedDefaultData() {
  const users = readCollection('users');
  
  // Seed demo user if no user exists
  let demoUser = users.find(u => u.email === 'tecnico@cnc.com');
  if (!demoUser) {
    const { hash, salt } = hashPassword('cnc123');
    demoUser = {
      id: 'usr_demo_cnc_01',
      name: 'Técnico CNC',
      email: 'tecnico@cnc.com',
      passwordHash: hash,
      salt: salt,
      createdAt: new Date().toISOString()
    };
    saveItem('users', demoUser);
  }

  const userId = demoUser.id;

  // Check if boards exist for demoUser
  const boards = readCollection('boards');
  if (boards.filter(b => b.userId === userId).length === 0) {
    const defaultBoard = {
      id: 'board_main_01',
      userId: userId,
      title: 'Quadro Principal - Rotina & IA CNC',
      description: 'Gerenciamento integrado da rotina industrial, estudos SENAI e projeto da IA de CNC',
      isDefault: true,
      createdAt: new Date().toISOString()
    };
    const iaBoard = {
      id: 'board_ia_02',
      userId: userId,
      title: 'Projeto IA Manutenção CNC',
      description: 'Desenvolvimento do assistente inteligente para diagnóstico de máquinas CNC',
      isDefault: false,
      createdAt: new Date().toISOString()
    };
    saveItem('boards', defaultBoard);
    saveItem('boards', iaBoard);
  }

  // Seed projects
  const projects = readCollection('projects');
  if (projects.filter(p => p.userId === userId).length === 0) {
    const defaultProjects = [
      {
        id: 'proj_ia_cnc',
        userId,
        title: 'Projeto IA CNC',
        category: 'Projeto IA CNC',
        description: 'Construção da base de conhecimento, parser de alarmes e protótipo de diagnósticos de máquinas CNC',
        createdAt: new Date().toISOString()
      },
      {
        id: 'proj_trabalho',
        userId,
        title: 'Preventiva & Corretiva CNC',
        category: 'Trabalho',
        description: 'Diagnósticos e manutenção elétrica no chão de fábrica (Fanuc, Siemens, Heidenhain)',
        createdAt: new Date().toISOString()
      },
      {
        id: 'proj_senai',
        userId,
        title: 'Técnico SENAI',
        category: 'Estudos',
        description: 'Módulos de Eletrotécnica, CLP, Comandos Elétricos e Redes Industriais',
        createdAt: new Date().toISOString()
      },
      {
        id: 'proj_academia',
        userId,
        title: 'Hipertrofia & Rotina',
        category: 'Academia',
        description: 'Treino de musculação pós-expediente (15:00 - 16:30)',
        createdAt: new Date().toISOString()
      }
    ];
    defaultProjects.forEach(p => saveItem('projects', p));
  }

  // Seed Goals
  const goals = readCollection('goals');
  if (goals.filter(g => g.userId === userId).length === 0) {
    const defaultGoals = [
      {
        id: 'goal_ia',
        userId,
        category: 'Projeto IA CNC',
        targetHoursDaily: 1.5,
        targetHoursWeekly: 8.0,
        description: 'Avançar na codificação e base de manuais técnicos CNC'
      },
      {
        id: 'goal_estudos',
        userId,
        category: 'Estudos',
        targetHoursDaily: 3.0,
        targetHoursWeekly: 15.0,
        description: 'Aulas e atividades do SENAI (19h às 22h)'
      },
      {
        id: 'goal_trabalho',
        userId,
        category: 'Trabalho',
        targetHoursDaily: 7.5,
        targetHoursWeekly: 37.5,
        description: 'Manutenção elétrica no turno industrial'
      },
      {
        id: 'goal_academia',
        userId,
        category: 'Academia',
        targetHoursDaily: 1.5,
        targetHoursWeekly: 7.5,
        description: 'Treinos de musculação (5x na semana)'
      },
      {
        id: 'goal_pessoal',
        userId,
        category: 'Pessoal',
        targetHoursDaily: 1.0,
        targetHoursWeekly: 5.0,
        description: 'Leitura, organização e descanso'
      }
    ];
    defaultGoals.forEach(g => saveItem('goals', g));
  }

  // Seed Tasks
  const tasks = readCollection('tasks');
  if (tasks.filter(t => t.userId === userId).length === 0) {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    const nextWeek = new Date(now);
    nextWeek.setDate(nextWeek.getDate() + 5);
    const nextWeekStr = nextWeek.toISOString().split('T')[0];

    const defaultTasks = [
      {
        id: 'task_01',
        userId,
        boardId: 'board_main_01',
        projectId: 'proj_ia_cnc',
        title: 'Mapear tabela de códigos de alarme Fanuc 0i-MF / 21i',
        description: 'Extrair do manual os alarmes de servo drive (SV0401, SV0411, etc.) para a base da IA.',
        category: 'Projeto IA CNC',
        priority: 'Alta',
        status: 'Em andamento',
        deadline: tomorrowStr,
        estimatedHours: 4,
        spentMinutes: 145, // 2h 25m
        createdAt: new Date().toISOString()
      },
      {
        id: 'task_02',
        userId,
        boardId: 'board_main_01',
        projectId: 'proj_ia_cnc',
        title: 'Criar motor de diagnóstico por palavras-chave em Python/Node',
        description: 'Algoritmo que recebe código de alarme + comportamento físico da máquina e sugere testes no painel elétrico.',
        category: 'Projeto IA CNC',
        priority: 'Alta',
        status: 'Hoje',
        deadline: nextWeekStr,
        estimatedHours: 6,
        spentMinutes: 90,
        createdAt: new Date().toISOString()
      },
      {
        id: 'task_03',
        userId,
        boardId: 'board_main_01',
        projectId: 'proj_trabalho',
        title: 'Diagnosticar sobrecarga no Eixo Z do centro de usinagem ROMI',
        description: 'Verificar contatora de freio do motor Z e medir corrente nas fases U-V-W do inversor.',
        category: 'Trabalho',
        priority: 'Alta',
        status: 'Hoje',
        deadline: todayStr,
        estimatedHours: 2,
        spentMinutes: 60,
        createdAt: new Date().toISOString()
      },
      {
        id: 'task_04',
        userId,
        boardId: 'board_main_01',
        projectId: 'proj_senai',
        title: 'Estudar programação de blocos de função (FB/FC) no Siemens TIA Portal',
        description: 'Preparação para aula prática do SENAI sobre automação de trocador de ferramentas CNC.',
        category: 'Estudos',
        priority: 'Média',
        status: 'Hoje',
        deadline: todayStr,
        estimatedHours: 3,
        spentMinutes: 180,
        createdAt: new Date().toISOString()
      },
      {
        id: 'task_05',
        userId,
        boardId: 'board_main_01',
        projectId: 'proj_academia',
        title: 'Treino A: Peito, Tríceps e Ombro',
        description: 'Sessão de musculação pós-expediente (~1h30 na academia).',
        category: 'Academia',
        priority: 'Média',
        status: 'Concluído',
        deadline: todayStr,
        completedAt: new Date().toISOString(),
        estimatedHours: 1.5,
        spentMinutes: 90,
        createdAt: new Date().toISOString()
      },
      {
        id: 'task_06',
        userId,
        boardId: 'board_main_01',
        projectId: 'proj_trabalho',
        title: 'Revisar cabeamento dos encoders dos eixos X/Y do torno Nardini',
        description: 'Identificar cabo com ruído de sinal que causa alarme intermitente de contagem.',
        category: 'Trabalho',
        priority: 'Média',
        status: 'Aguardando',
        deadline: nextWeekStr,
        estimatedHours: 3,
        spentMinutes: 30,
        createdAt: new Date().toISOString()
      },
      {
        id: 'task_07',
        userId,
        boardId: 'board_main_01',
        projectId: 'proj_ia_cnc',
        title: 'Organizar repositório PDF de manuais técnicos Siemens 840D',
        description: 'Categorizar manuais elétricos e esquemas de ligação para consulta rápida pela IA.',
        category: 'Projeto IA CNC',
        priority: 'Baixa',
        status: 'Backlog',
        deadline: nextWeekStr,
        estimatedHours: 5,
        spentMinutes: 0,
        createdAt: new Date().toISOString()
      },
      {
        id: 'task_08',
        userId,
        boardId: 'board_main_01',
        projectId: 'proj_trabalho',
        title: 'Substituir relé de segurança da porta de proteção da Injetora',
        description: 'Tarefa de manutenção atrasada de ontem - verificar interlock de segurança.',
        category: 'Trabalho',
        priority: 'Alta',
        status: 'Hoje',
        deadline: yesterdayStr, // Overdue task!
        estimatedHours: 1.5,
        spentMinutes: 45,
        createdAt: new Date().toISOString()
      }
    ];
    defaultTasks.forEach(t => saveItem('tasks', t));
  }
}

module.exports = { seedDefaultData };
