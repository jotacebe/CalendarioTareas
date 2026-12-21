/* ═══════════════════════════════════════════════════════════════
   SIDEBAR: Renderizado de la lista de tareas
   ═══════════════════════════════════════════════════════════════ */

import { hexToRgba, hexToHSLWithLightness } from '../utils.js';

export function renderTasksSidebar(app) {
    const list = document.getElementById('tasksList');
    list.innerHTML = '';

    if (app.tasks.length === 0) {
        list.innerHTML = '<div class="empty-sidebar">No hay tareas.<br>Pulsa "+ Nueva" para crear una.</div>';
        return;
    }

    app.tasks.forEach(task => {
        const card = document.createElement('div');
        card.className = 'task-card';
        
        const isActive = app.activeTaskId === task.id;
        
        card.style.setProperty('--task-color', task.color);
                
        if (isActive) {
            card.classList.add('active');
            
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            const bgLightness = isDark ? 10 : 95;
            card.style.background = hexToHSLWithLightness(task.color, bgLightness);
        }

        const totalDays = task.dates.length;
        const completedDays = task.completedDates ? task.completedDates.length : 0;
        const priority = task.priority || 'normal';
        const percentage = totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0;

        const row1 = document.createElement('div');
        row1.className = 'task-card-row1';

        const name = document.createElement('div');
        name.className = 'task-card-name';
        name.textContent = task.name;
        name.title = task.name;
        row1.appendChild(name);
        card.appendChild(row1);
        
        const row2 = document.createElement('div');
        row2.className = 'task-card-row2';

        const info = document.createElement('div');
        info.className = 'task-card-info';

        const count = document.createElement('span');
        count.className = 'task-card-count';
        count.textContent = `${totalDays} días`;
        info.appendChild(count);

        if (totalDays > 0) {
            const progressText = document.createElement('span');
            progressText.className = 'task-card-progress-text';
            progressText.textContent = `✓ ${completedDays}/${totalDays}`;
            info.appendChild(progressText);
        }

        row2.appendChild(info);

        if (totalDays > 0) {
            const progressBar = document.createElement('div');
            progressBar.className = 'task-card-progress-bar';

            const progressFill = document.createElement('div');
            progressFill.className = 'task-card-progress-fill';
            progressFill.style.width = `${percentage}%`;
            progressBar.appendChild(progressFill);

            row2.appendChild(progressBar);
        }

        card.appendChild(row2);

        const row3 = document.createElement('div');
        row3.className = 'task-card-row3';

        const priorityIndicator = document.createElement('span');
        priorityIndicator.className = 'task-card-priority';
        priorityIndicator.innerHTML = `<span class="priority-dot ${priority}"></span>${priority.charAt(0).toUpperCase() + priority.slice(1)}`;
        priorityIndicator.title = 'Clic para cambiar prioridad';
        priorityIndicator.addEventListener('click', (e) => {
            e.stopPropagation();
            app.cyclePriority(task.id);
        });
        row3.appendChild(priorityIndicator);

        const actions = document.createElement('div');
        actions.className = 'task-card-actions';

        const completeBtn = document.createElement('button');
        completeBtn.className = 'btn-card success';
        if (app.completeMode && app.activeTaskId === task.id) {
            completeBtn.classList.add('active');
        }
        completeBtn.innerHTML = '✓';
        completeBtn.title = 'Marcar días como completados';
        completeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (app.completeMode && app.activeTaskId === task.id) {
                app.clearActiveMode();
            } else {
                app.setCompleteMode(task.id);
            }
        });
        actions.appendChild(completeBtn);

        const progressBtn = document.createElement('button');
        progressBtn.className = 'btn-card progress';
        progressBtn.innerHTML = '📊';
        progressBtn.title = 'Ver información de esta tarea';
        progressBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            app.showTaskProgress(task.id);
        });
        actions.appendChild(progressBtn);

        const editBtn = document.createElement('button');
        editBtn.className = 'btn-card';
        editBtn.innerHTML = '✏️';
        editBtn.title = 'Editar';
        editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            app.openEditTaskModal(task.id);
        });
        actions.appendChild(editBtn);

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'btn-card danger';
        deleteBtn.innerHTML = '🗑';
        deleteBtn.title = 'Eliminar';
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            app.deleteTask(task.id);
        });
        actions.appendChild(deleteBtn);

        row3.appendChild(actions);
        card.appendChild(row3);

        card.addEventListener('click', () => {
            if (app.activeTaskId === task.id) {
                const isPaintMode = document.body.classList.contains('paint-mode');
                if (isPaintMode) {
                    document.body.classList.remove('paint-mode');
                    app.renderTasksSidebar();
                    app.updateStatusBar();
                } else {
                    app.setActiveTask(task.id);
                }
            } else {
                app.setActiveTask(task.id);
            }
        });

        list.appendChild(card);
    });
}