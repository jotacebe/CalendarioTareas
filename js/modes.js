/* ═══════════════════════════════════════════════════════════════
    MODES: Gestión de modos de interacción
   - Modo pintura: asignar/quitar tareas de días
   - Modo completar: marcar días como completados
   - Modo festivos: marcar/desmarcar días festivos
   ═══════════════════════════════════════════════════════════════ */

/**
 * Activa el modo pintura para una tarea específica.
 * Desactiva otros modos activos.
 * @param {Object} app - Instancia de CalendarApp
 * @param {number} taskId - ID de la tarea a pintar
 */
export function setActiveTask(app, taskId) {
    app.holidayMode = false;
    app.completeMode = false;
    document.body.classList.remove('holiday-mode', 'complete-mode');
    
    app.activeTaskId = taskId;
    document.body.classList.add('paint-mode');
    
    app.renderTasksSidebar();
    app.updateStatusBar();
}

/**
 * Activa el modo completar para una tarea específica.
 * En este modo, al hacer click en un día se marca/desmarca como completado.
 * @param {Object} app - Instancia de CalendarApp
 * @param {number} taskId - ID de la tarea a completar
 */
export function setCompleteMode(app, taskId) {
    app.holidayMode = false;
    app.activeTaskId = taskId;
    app.completeMode = true;
    
    document.body.classList.remove('paint-mode', 'holiday-mode');
    document.body.classList.add('complete-mode');
    
    app.renderTasksSidebar();
    app.updateStatusBar();
}

/**
 * Desactiva todos los modos activos.
 * Vuelve al estado inicial (sin tarea seleccionada, sin modo activo).
 * @param {Object} app - Instancia de CalendarApp
 */
export function clearActiveMode(app) {
    app.activeTaskId = null;
    app.holidayMode = false;
    app.completeMode = false;
    
    document.body.classList.remove('paint-mode', 'holiday-mode', 'complete-mode');
    
    app.renderTasksSidebar();
    app.updateStatusBar();
}

/**
 * Alterna el modo festivos.
 * En este modo, al hacer click en un día se marca/desmarca como festivo.
 * @param {Object} app - Instancia de CalendarApp
 */
export function toggleHolidayMode(app) {
    if (app.holidayMode) {
        // Desactivar modo festivos
        app.holidayMode = false;
        document.body.classList.remove('holiday-mode');
        app.activeTaskId = null;
        app.completeMode = false;
        document.body.classList.remove('paint-mode', 'complete-mode');
    } else {
        // Activar modo festivos
        app.holidayMode = true;
        app.activeTaskId = null;
        app.completeMode = false;
        document.body.classList.remove('paint-mode', 'complete-mode');
        document.body.classList.add('holiday-mode');
    }
    
    app.renderTasksSidebar();
    app.updateStatusBar();
}

/**
 * Maneja el click en un día del calendario según el modo activo.
 * Prioridad: festivos > completar > pintar > mostrar tareas del día
 * @param {Object} app - Instancia de CalendarApp
 * @param {string} dateStr - Fecha en formato YYYY-MM-DD
 */
export function handleDayClick(app, dateStr) {
    if (app.holidayMode) {
        app.toggleHoliday(dateStr);
    } else if (app.completeMode && app.activeTaskId !== null) {
        app.toggleTaskCompletion(app.activeTaskId, dateStr);
    // ⬇⬇⬇ CORREGIDO: verificar que el modo pintura esté activo ⬇⬇⬇
    } else if (app.activeTaskId !== null && document.body.classList.contains('paint-mode')) {
        app.toggleTaskOnDay(app.activeTaskId, dateStr);
    // ⬆⬆⬆ FIN CORREGIDO ⬆⬆⬆
    } else {
        app.showDayTasks(dateStr);
    }
}