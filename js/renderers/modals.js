/* ═══════════════════════════════════════════════════════════════
   MODALS: Tareas del día y Progreso/Información
   ═══════════════════════════════════════════════════════════════ */

import {
    sortTasksByPriority,
    getTaskStatus,
    formatDate,
    getDayOfWeek,
    getToday,
    MONTH_NAMES,
    WEEK_DAYS_FULL,
    PRIORITY_VALUES,
    hexToRgba
} from '../utils.js';

// ═══════════════════════════════════════════════════════════════
// MODAL: Tareas del día
// ═══════════════════════════════════════════════════════════════

export function showDayTasks(app, dateStr) {
    const dayTasks = app.tasks.filter(task => task.dates.includes(dateStr));
    const formattedDate = formatDate(dateStr);

    document.getElementById('dayTasksTitle').textContent = formattedDate;
    
    const tasksList = document.getElementById('dayTasksList');
    tasksList.innerHTML = '';

    if (dayTasks.length === 0) {
        tasksList.innerHTML = '<div class="no-tasks">No hay tareas en este día.<br><small>Abre el panel de tareas (☰) y crea una nueva.</small></div>';
    } else {
        const sortedTasks = sortTasksByPriority(dayTasks);
        
        sortedTasks.forEach(task => {
            const status = getTaskStatus(task, dateStr);
            const priority = task.priority || 'normal';
            
            const item = document.createElement('div');
            item.className = 'task-item';
            
            if (status === 'completed') item.classList.add('completed');
            else if (status === 'expired') item.classList.add('expired');
            
            const row1 = document.createElement('div');
            row1.className = 'task-item-row1';
            
            const colorBox = document.createElement('div');
            colorBox.className = 'task-item-color';
            colorBox.style.background = task.color;
            row1.appendChild(colorBox);
            
            const name = document.createElement('div');
            name.className = 'task-item-name';
            name.textContent = task.name;
            row1.appendChild(name);
            item.appendChild(row1);
            
            const row2 = document.createElement('div');
            row2.className = 'task-item-row2';
            
            const priorityBadge = document.createElement('span');
            priorityBadge.className = 'task-item-priority';
            priorityBadge.innerHTML = `<span class="priority-dot ${priority}"></span>${priority.charAt(0).toUpperCase() + priority.slice(1)}`;
            row2.appendChild(priorityBadge);
            
            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'task-item-actions';
            
            const checkBtn = document.createElement('button');
            checkBtn.className = 'task-check-btn';
            
            if (status === 'completed') {
                checkBtn.classList.add('completed');
                checkBtn.innerHTML = '✓';
                checkBtn.title = 'Marcar como pendiente';
            } else {
                checkBtn.innerHTML = '○';
                checkBtn.title = status === 'expired' ? 'Marcar como completada (tarea caducada)' : 'Marcar como completada';
            }
            
            checkBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                app.toggleTaskCompletion(task.id, dateStr);
                showDayTasks(app, dateStr);
            });
            actionsDiv.appendChild(checkBtn);
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'task-delete';
            deleteBtn.innerHTML = '🗑';
            deleteBtn.title = 'Quitar de este día';
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                app.removeTaskFromDay(task.id, dateStr);
            });
            actionsDiv.appendChild(deleteBtn);
            
            row2.appendChild(actionsDiv);
            item.appendChild(row2);
            
            item.addEventListener('mouseenter', () => {
                let bgOpacity = (status === 'completed' || status === 'expired') ? 0.04 : 0.08;
                item.style.borderColor = task.color;
                item.style.background = hexToRgba(task.color, bgOpacity);
            });
            
            item.addEventListener('mouseleave', () => {
                item.style.borderColor = '';
                item.style.background = '';
            });
            
            tasksList.appendChild(item);
        });
    }

    app.openModal('dayTasksModal');
}

// ═══════════════════════════════════════════════════════════════
// MODAL: Progreso/Información
// ═══════════════════════════════════════════════════════════════

export function showTaskProgress(app, taskId) {
    const task = app.tasks.find(t => t.id === taskId);
    if (!task) return;

    document.getElementById('progressModalTitle').textContent = `Información: ${task.name}`;
    const list = document.getElementById('progressList');
    list.innerHTML = '';

    const generalProgress = createModalGeneralProgress(app);
    list.appendChild(generalProgress);

    const separator = document.createElement('div');
    separator.className = 'progress-separator';
    list.appendChild(separator);

    const item = buildProgressItem(app, task, true);
    list.appendChild(item);

    app.openModal('progressModal');
}

export function showAllProgress(app) {
    document.getElementById('progressModalTitle').textContent = 'Progreso general';
    const list = document.getElementById('progressList');
    list.innerHTML = '';

    if (app.tasks.length === 0) {
        list.innerHTML = '<div class="progress-no-tasks">No hay tareas creadas todavía.</div>';
    } else {
        const generalProgress = createModalGeneralProgress(app);
        list.appendChild(generalProgress);

        const separator = document.createElement('div');
        separator.className = 'progress-separator';
        list.appendChild(separator);

        const sortedTasks = [...app.tasks].sort((a, b) => {
            const pa = PRIORITY_VALUES[a.priority || 'normal'];
            const pb = PRIORITY_VALUES[b.priority || 'normal'];
            return pb - pa;
        });

        sortedTasks.forEach(task => {
            const item = buildProgressItem(app, task, false);
            list.appendChild(item);
        });
    }

    app.openModal('progressModal');
}

function createModalGeneralProgress(app) {
    let totalAssigned = 0;
    let totalCompleted = 0;

    app.tasks.forEach(task => {
        totalAssigned += task.dates.length;
        totalCompleted += task.completedDates ? task.completedDates.length : 0;
    });

    const percentage = totalAssigned > 0 ? Math.round((totalCompleted / totalAssigned) * 100) : 0;

    const block = document.createElement('div');
    block.className = 'modal-general-progress';

    block.innerHTML = `
        <div class="mgp-header">
            <span class="mgp-title">Progreso general</span>
            <span class="mgp-percent">${percentage} %</span>
        </div>
        <div class="mgp-bar">
            <div class="mgp-bar-fill" style="width: ${percentage}%"></div>
        </div>
        <div class="mgp-footer">
            <span>${totalCompleted} completados</span>
            <span>${totalAssigned} asignados</span>
        </div>
    `;

    return block;
}

function buildProgressItem(app, task, expanded = false) {
    const today = getToday();
    
    const totalDays = task.dates.length;
    const completedDays = task.completedDates ? task.completedDates.length : 0;
    const percentage = totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0;
    
    const pastDays = task.dates.filter(dateStr => new Date(dateStr + 'T00:00:00') < today).length;
    const futureDays = totalDays - pastDays;
    
    const completedPast = task.completedDates ? task.completedDates.filter(dateStr => new Date(dateStr + 'T00:00:00') < today).length : 0;
    const completedFuture = completedDays - completedPast;
    const expiredDays = pastDays - completedPast;
    const pendingDays = futureDays - completedFuture;

    const priority = task.priority || 'normal';

    const item = document.createElement('div');
    item.className = 'progress-item task-hoverable' + (expanded ? ' expanded' : '');
    item.style.borderLeftColor = task.color;
    item.style.setProperty('--task-color', task.color);
    item.style.setProperty('--task-bg', hexToRgba(task.color, 0.15));

    const header = document.createElement('div');
    header.className = 'progress-item-header';

    const headerLeft = document.createElement('div');
    headerLeft.className = 'progress-item-header-left';

    const titleRow = document.createElement('div');
    titleRow.className = 'progress-item-title-row';

    const taskName = document.createElement('div');
    taskName.className = 'progress-task-name';
    taskName.textContent = task.name;
    titleRow.appendChild(taskName);

    const priorityDot = document.createElement('span');
    priorityDot.className = `priority-dot ${priority}`;
    priorityDot.title = `Prioridad: ${priority}`;
    titleRow.appendChild(priorityDot);

    headerLeft.appendChild(titleRow);

    const statsRow = document.createElement('div');
    statsRow.className = 'progress-item-stats-quick';
    statsRow.innerHTML = `<span>${completedDays}/${totalDays} días</span><span class="progress-percent">${percentage}%</span>`;
    headerLeft.appendChild(statsRow);

    if (totalDays > 0) {
        const miniBar = document.createElement('div');
        miniBar.className = 'progress-mini-bar';
        const miniBarFill = document.createElement('div');
        miniBarFill.className = 'progress-mini-bar-fill';
        miniBarFill.style.width = `${percentage}%`;
        miniBarFill.style.background = task.color;
        miniBar.appendChild(miniBarFill);
        headerLeft.appendChild(miniBar);
    }

    header.appendChild(headerLeft);

    const arrow = document.createElement('div');
    arrow.className = 'progress-item-arrow';
    arrow.innerHTML = '▼';
    header.appendChild(arrow);

    header.addEventListener('click', () => {
        const isCurrentlyExpanded = item.classList.contains('expanded');
        const container = item.parentElement;
        if (container) {
            container.querySelectorAll('.progress-item.expanded').forEach(otherItem => {
                if (otherItem !== item) otherItem.classList.remove('expanded');
            });
        }
        if (!isCurrentlyExpanded) item.classList.add('expanded');
        else item.classList.remove('expanded');
    });

    item.appendChild(header);

    const content = document.createElement('div');
    content.className = 'progress-item-content';
    const contentInner = document.createElement('div');
    contentInner.className = 'progress-item-content-inner';

    if (task.description && task.description.trim()) {
        const descSection = document.createElement('div');
        descSection.className = 'progress-description';
        const descLabel = document.createElement('div');
        descLabel.className = 'progress-description-label';
        descLabel.textContent = 'Descripción';
        descSection.appendChild(descLabel);
        const descText = document.createElement('div');
        descText.textContent = task.description;
        descSection.appendChild(descText);
        contentInner.appendChild(descSection);
    }

    if (totalDays > 0) {
        const barContainer = document.createElement('div');
        barContainer.className = 'progress-bar-container';
        const bar = document.createElement('div');
        bar.className = 'progress-bar';
        bar.style.width = `${percentage}%`;
        bar.style.background = task.color;
        bar.textContent = `${percentage}%`;
        barContainer.appendChild(bar);
        contentInner.appendChild(barContainer);
    }

    const infoGrid = document.createElement('div');
    infoGrid.className = 'progress-info-grid';
    const cards = [
        { label: 'Total', value: totalDays, cls: 'neutral' },
        { label: 'Pasados', value: pastDays, cls: 'neutral' },
        { label: 'Completados', value: completedDays, cls: 'completed' },
        { label: 'Pendientes', value: pendingDays, cls: 'pending' },
        { label: 'Caducados', value: expiredDays, cls: 'expired' },
        { label: 'Futuros', value: futureDays, cls: 'neutral' }
    ];

    cards.forEach(card => {
        const cardEl = document.createElement('div');
        cardEl.className = 'progress-info-card';
        cardEl.innerHTML = `<span class="progress-info-card-label">${card.label}</span><span class="progress-info-card-value ${card.cls}">${card.value}</span>`;
        infoGrid.appendChild(cardEl);
    });
    contentInner.appendChild(infoGrid);

    const daysSection = document.createElement('div');
    daysSection.className = 'progress-days-section';

    const daysHeader = document.createElement('div');
    daysHeader.className = 'progress-days-header';
    const daysTitle = document.createElement('h4');
    daysTitle.className = 'progress-days-title';
    daysTitle.textContent = '📋 Días asignados';
    daysHeader.appendChild(daysTitle);
    const daysToggle = document.createElement('span');
    daysToggle.className = 'progress-days-toggle';
    daysToggle.textContent = '▼';
    daysHeader.appendChild(daysToggle);
    daysHeader.addEventListener('click', () => daysSection.classList.toggle('collapsed'));
    daysSection.appendChild(daysHeader);

    const daysList = document.createElement('div');
    daysList.className = 'progress-days-list';

    if (task.dates.length === 0) {
        const noDays = document.createElement('div');
        noDays.className = 'progress-no-days';
        noDays.textContent = 'Esta tarea no tiene días asignados';
        daysList.appendChild(noDays);
    } else {
        const sortedDates = [...task.dates].sort();
        sortedDates.forEach(dateStr => {
            const d = new Date(dateStr + 'T00:00:00');
            const status = getTaskStatus(task, dateStr);
            const dayOfWeek = getDayOfWeek(dateStr);

            const dayItem = document.createElement('div');
            dayItem.className = 'progress-day-item';

            const stripe = document.createElement('span');
            stripe.className = `progress-day-stripe ${status}`;
            dayItem.appendChild(stripe);

            const dayText = document.createElement('div');
            dayText.className = 'progress-day-text';
            const dateSpan = document.createElement('span');
            dateSpan.className = 'progress-day-date';
            dateSpan.textContent = `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
            dayText.appendChild(dateSpan);
            const weekdaySpan = document.createElement('span');
            weekdaySpan.className = 'progress-day-weekday';
            weekdaySpan.textContent = WEEK_DAYS_FULL[dayOfWeek];
            dayText.appendChild(weekdaySpan);
            dayItem.appendChild(dayText);

            const statusText = document.createElement('span');
            let statusLabel = status === 'completed' ? 'Completado' : status === 'expired' ? 'Caducado' : 'Pendiente';
            statusText.className = `progress-day-status ${status}`;
            statusText.textContent = statusLabel;
            dayItem.appendChild(statusText);

            daysList.appendChild(dayItem);
        });
    }

    daysSection.appendChild(daysList);
    contentInner.appendChild(daysSection);
    content.appendChild(contentInner);
    item.appendChild(content);

    return item;
}