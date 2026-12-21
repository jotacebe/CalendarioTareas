/* ═══════════════════════════════════════════════════════════════
   OPERATIONS: Operaciones sobre tareas y días
   - Asignar/quitar tareas de días
   - Marcar días como completados
   - Gestionar festivos
   - Cambiar prioridades
   - Eliminar tareas
   ═══════════════════════════════════════════════════════════════ */

import { saveToStorage, cyclePriorityValue } from './utils.js';

/**
 * Asigna o quita una tarea de un día específico.
 * Si la tarea ya está en el día, la quita (y sus estados asociados).
 * Si no está, la añade.
 * @param {Object} app - Instancia de CalendarApp
 * @param {number} taskId - ID de la tarea
 * @param {string} dateStr - Fecha en formato YYYY-MM-DD
 */
export function toggleTaskOnDay(app, taskId, dateStr) {
    const task = app.tasks.find(t => t.id === taskId);
    if (!task) return;

    if (task.dates.includes(dateStr)) {
        task.dates = task.dates.filter(d => d !== dateStr);
        if (task.completedDates) {
            task.completedDates = task.completedDates.filter(d => d !== dateStr);
        }
    } else {
        task.dates.push(dateStr);
    }

    saveToStorage('calendar_tasks', app.tasks);
    app.renderCalendar();
    app.renderTasksSidebar();
}

/**
 * Marca o desmarca un día como completado para una tarea.
 * Solo funciona si la tarea está asignada a ese día.
 * @param {Object} app - Instancia de CalendarApp
 * @param {number} taskId - ID de la tarea
 * @param {string} dateStr - Fecha en formato YYYY-MM-DD
 */
export function toggleTaskCompletion(app, taskId, dateStr) {
    const task = app.tasks.find(t => t.id === taskId);
    if (!task) return;

    if (!task.dates.includes(dateStr)) return;

    if (!task.completedDates) {
        task.completedDates = [];
    }

    if (task.completedDates.includes(dateStr)) {
        task.completedDates = task.completedDates.filter(d => d !== dateStr);
    } else {
        task.completedDates.push(dateStr);
    }

    saveToStorage('calendar_tasks', app.tasks);
    app.renderCalendar();
    app.renderTasksSidebar();
}

/**
 * Marca o desmarca un día como festivo.
 * @param {Object} app - Instancia de CalendarApp
 * @param {string} dateStr - Fecha en formato YYYY-MM-DD
 */
export function toggleHoliday(app, dateStr) {
    const index = app.holidays.indexOf(dateStr);
    if (index === -1) {
        app.holidays.push(dateStr);
    } else {
        app.holidays.splice(index, 1);
    }
    saveToStorage('calendar_holidays', app.holidays);
    app.renderCalendar();
}

/**
 * Quita una tarea de un día específico y reabre el modal de tareas del día.
 * @param {Object} app - Instancia de CalendarApp
 * @param {number} taskId - ID de la tarea
 * @param {string} dateStr - Fecha en formato YYYY-MM-DD
 */
export function removeTaskFromDay(app, taskId, dateStr) {
    const task = app.tasks.find(t => t.id === taskId);
    if (!task) return;
    
    task.dates = task.dates.filter(d => d !== dateStr);
    if (task.completedDates) {
        task.completedDates = task.completedDates.filter(d => d !== dateStr);
    }
    
    saveToStorage('calendar_tasks', app.tasks);
    app.renderCalendar();
    app.renderTasksSidebar();
    app.showDayTasks(dateStr);
}

/**
 * Cicla la prioridad de una tarea al siguiente nivel (Alta → Normal → Baja → Alta...).
 * Actualiza el storage y re-renderiza sidebar y calendario.
 * @param {Object} app - Instancia de CalendarApp
 * @param {number} taskId - ID de la tarea
 */
export function cyclePriority(app, taskId) {
    const task = app.tasks.find(t => t.id === taskId);
    if (!task) return;
    
    task.priority = cyclePriorityValue(task);
    
    saveToStorage('calendar_tasks', app.tasks);
    app.renderTasksSidebar();
    app.renderCalendar();
}

/**
 * Elimina una tarea completa con confirmación del usuario.
 * Si la tarea eliminada estaba activa, desactiva el modo actual.
 * @param {Object} app - Instancia de CalendarApp
 * @param {number} taskId - ID de la tarea a eliminar
 */
export function deleteTask(app, taskId) {
    const task = app.tasks.find(t => t.id === taskId);
    if (!task) return;

    if (!confirm(`¿Eliminar "${task.name}"?\nSe perderán sus ${task.dates.length} asignaciones.`)) {
        return;
    }

    app.tasks = app.tasks.filter(t => t.id !== taskId);
    saveToStorage('calendar_tasks', app.tasks);

    if (app.activeTaskId === taskId) {
        app.activeTaskId = null;
        document.body.classList.remove('paint-mode', 'complete-mode');
    }

    app.renderTasksSidebar();
    app.renderCalendar();
    app.updateStatusBar();
}