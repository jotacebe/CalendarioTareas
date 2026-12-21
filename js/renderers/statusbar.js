/* ═══════════════════════════════════════════════════════════════
   STATUS BAR: Barra inferior y selector de tareas
   ═══════════════════════════════════════════════════════════════ */

export function updateStatusBar(app) {
    const left = document.getElementById('statusBarLeft');
    const modes = document.getElementById('statusBarModes');
    if (!left || !modes) return;

    left.innerHTML = '';
    modes.innerHTML = '';

    if (app.holidayMode) {
        const info = document.createElement('div');
        info.className = 'status-info has-task';
        info.innerHTML = `
            <span class="status-mode-badge holiday">🎉 Modo festivos</span>
            <span class="status-task-name">Haz click en los días para marcar/desmarcar festivos</span>
        `;
        left.appendChild(info);
        return;
    }

    if (app.activeTaskId === null) {
        if (!app.sidebarVisible) {
            const selector = createTaskSelector(app, null);
            left.appendChild(selector);
        }
        return;
    }

    const task = app.tasks.find(t => t.id === app.activeTaskId);
    if (!task) return;

    const sidebarVisible = app.sidebarVisible;
    const isPaintMode = document.body.classList.contains('paint-mode');

    if (!sidebarVisible) {
        const selector = createTaskSelector(app, task, isPaintMode);
        left.appendChild(selector);
    }
}

function createTaskSelector(app, currentTask, isPaintMode = false) {
    const selector = document.createElement('div');
    selector.className = 'task-selector';

    const btn = document.createElement('button');
    btn.className = 'task-selector-btn';

    if (currentTask) {
        btn.innerHTML = `
            <span class="task-selector-color" style="background: ${currentTask.color}"></span>
            <span class="task-selector-name">${currentTask.name}</span>
            <span class="task-selector-arrow">▼</span>
        `;
    } else {
        btn.innerHTML = `
            <span class="task-selector-name">Seleccionar tarea</span>
            <span class="task-selector-arrow">▼</span>
        `;
    }

    const dropdown = document.createElement('div');
    dropdown.className = 'task-selector-dropdown';

    app.tasks.forEach(task => {
        const item = document.createElement('div');
        item.className = 'task-selector-item' + (currentTask && task.id === currentTask.id ? ' active' : '');

        const totalDays = task.dates.length;
        const completedDays = task.completedDates ? task.completedDates.length : 0;
        const progress = totalDays > 0 ? `✓ ${completedDays}/${totalDays}` : '';

        item.innerHTML = `
            <span class="task-selector-item-color" style="background: ${task.color}"></span>
            <span class="task-selector-item-name">${task.name}</span>
            ${progress ? `<span class="task-selector-item-progress">${progress}</span>` : ''}
        `;

        item.addEventListener('click', (e) => {
            e.stopPropagation();
            app.setActiveTask(task.id);
            selector.classList.remove('open');
        });

        dropdown.appendChild(item);
    });

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selector.classList.toggle('open');
    });

    selector.appendChild(btn);
    selector.appendChild(dropdown);

    if (currentTask) {
        const paintBtn = document.createElement('button');
        paintBtn.className = 'task-paint-btn' + (isPaintMode ? ' active' : '');
        paintBtn.innerHTML = '<span class="paint-icon">🎨</span><span>Pintar</span>';
        paintBtn.title = isPaintMode ? 'Desactivar modo pintura' : 'Activar modo pintura';
        paintBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (isPaintMode) {
                document.body.classList.remove('paint-mode');
                app.renderTasksSidebar();
                app.updateStatusBar();
            } else {
                app.setActiveTask(currentTask.id);
            }
        });
        selector.appendChild(paintBtn);
    }

    const closeHandler = (e) => {
        if (!selector.contains(e.target)) {
            selector.classList.remove('open');
        }
    };
    document.addEventListener('click', closeHandler);

    return selector;
}