/**
 * TIMER MODULE - Controle de Cronômetro em Tempo Real por Tarefa
 */

class TaskTimer {
  constructor() {
    this.activeTaskId = null;
    this.activeTaskTitle = '';
    this.secondsElapsed = 0;
    this.intervalId = null;
    this.isPaused = false;
    this.onTick = null;
    this.onStop = null;
  }

  start(taskId, taskTitle, initialSeconds = 0) {
    if (this.activeTaskId && this.activeTaskId !== taskId) {
      if (!confirm(`Já existe um cronômetro rodando para "${this.activeTaskTitle}". Deseja pará-lo e iniciar a nova tarefa?`)) {
        return false;
      }
      this.stop(false);
    }

    this.activeTaskId = taskId;
    this.activeTaskTitle = taskTitle;
    this.secondsElapsed = initialSeconds;
    this.isPaused = false;

    if (this.intervalId) clearInterval(this.intervalId);

    this.intervalId = setInterval(() => {
      if (!this.isPaused) {
        this.secondsElapsed++;
        if (this.onTick) this.onTick(this.getFormattedTime(), this.secondsElapsed);
      }
    }, 1000);

    return true;
  }

  pause() {
    this.isPaused = !this.isPaused;
    return this.isPaused;
  }

  stop(shouldSave = true) {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    const minutesToAdd = Math.round(this.secondsElapsed / 60);
    const stoppedTaskId = this.activeTaskId;

    if (shouldSave && minutesToAdd > 0 && this.onStop) {
      this.onStop(stoppedTaskId, minutesToAdd);
    }

    this.activeTaskId = null;
    this.activeTaskTitle = '';
    this.secondsElapsed = 0;
    this.isPaused = false;

    return minutesToAdd;
  }

  getFormattedTime() {
    const hrs = Math.floor(this.secondsElapsed / 3600);
    const mins = Math.floor((this.secondsElapsed % 3600) / 60);
    const secs = this.secondsElapsed % 60;

    const pad = n => n.toString().padStart(2, '0');
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
}

window.taskTimer = new TaskTimer();
