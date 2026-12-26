/* ═══════════════════════════════════════════════════════════════
   MODALS: Renderizado de modales (día, progreso individual, progreso general)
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
    hexToRgba,
    hexToHSLWithLightness,
    loadCustomColors,
    addCustomColor,
    removeCustomColor
} from '../utils.js';

// ═══════════════════════════════════════════════════════════════
// MODAL: CREAR / EDITAR TAREA
// ═══════════════════════════════════════════════════════════════

export function showTaskForm(app, task = null) {
    const isEditing = task !== null;
    const modal = document.getElementById('taskFormModal');
    const form = document.getElementById('taskForm');
    
    form.innerHTML = '';
    
    const currentColor = task ? task.color : '#ef4444';
    const currentPriority = task ? task.priority : 'normal';

    const title = document.createElement('h2');
    title.textContent = isEditing ? 'Editar Tarea' : 'Nueva Tarea';
    title.className = 'modal-form-title';
    form.appendChild(title);

    const nameGroup = document.createElement('div');
    nameGroup.className = 'form-group';
    const nameLabel = document.createElement('label');
    nameLabel.textContent = 'Nombre de la tarea';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'form-input';
    nameInput.value = task ? task.name : '';
    nameInput.required = true;
    nameGroup.appendChild(nameLabel);
    nameGroup.appendChild(nameInput);
    form.appendChild(nameGroup);

    const descGroup = document.createElement('div');
    descGroup.className = 'form-group';
    const descLabel = document.createElement('label');
    descLabel.textContent = 'Descripción (opcional)';
    const descInput = document.createElement('textarea');
    descInput.className = 'form-textarea';
    descInput.value = task ? (task.description || '') : '';
    descGroup.appendChild(descLabel);
    descGroup.appendChild(descInput);
    form.appendChild(descGroup);

    const colorSection = document.createElement('div');
    colorSection.className = 'task-color-section';

    const colorsList = document.createElement('div');
    colorsList.className = 'custom-colors-list';
    colorSection.appendChild(colorsList);

    const pickerWrapper = document.createElement('div');
    pickerWrapper.className = 'color-picker-wrapper';
    
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.className = 'color-picker-input';
    colorInput.value = currentColor;
    
    const pickerLabel = document.createElement('span');
    pickerLabel.className = 'color-picker-label';
    pickerLabel.textContent = 'Añadir color personalizado';
    
    pickerWrapper.appendChild(colorInput);
    pickerWrapper.appendChild(pickerLabel);
    colorSection.appendChild(pickerWrapper);
    form.appendChild(colorSection);

    function renderColorList() {
        colorsList.innerHTML = '';
        const customColors = loadCustomColors();
        const currentSelectedColor = colorInput.value.toLowerCase();
        
        customColors.forEach(color => {
            const colorItem = document.createElement('div');
            colorItem.className = `custom-color-item ${currentSelectedColor === color.toLowerCase() ? 'selected' : ''}`;
            colorItem.style.backgroundColor = color;
            colorItem.title = 'Usar este color';
            
            colorItem.addEventListener('click', () => {
                colorInput.value = color;
                renderColorList();
            });

            const removeBtn = document.createElement('span');
            removeBtn.className = 'remove-color';
            removeBtn.textContent = '×';
            removeBtn.title = 'Eliminar color';
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeCustomColor(color);
                if (colorInput.value.toLowerCase() === color.toLowerCase()) {
                    colorInput.value = '#ef4444';
                }
                renderColorList();
            });
            
            colorItem.appendChild(removeBtn);
            colorsList.appendChild(colorItem);
        });
    }

    renderColorList();

    colorInput.addEventListener('change', (e) => {
        const newColor = e.target.value.toLowerCase();
        addCustomColor(newColor);
        renderColorList();
    });

    const separator = document.createElement('div');
    separator.className = 'task-form-separator';
    form.appendChild(separator);

    const priorityGroup = document.createElement('div');
    priorityGroup.className = 'form-group';
    const priorityLabel = document.createElement('label');
    priorityLabel.textContent = 'Prioridad';
    
    const priorityWrapper = document.createElement('div');
    priorityWrapper.className = 'priority-selector';
    priorityWrapper.dataset.priority = currentPriority;
    
    ['baja', 'normal', 'alta'].forEach(p => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `priority-btn ${p} ${currentPriority === p ? 'active' : ''}`;
        btn.textContent = p.charAt(0).toUpperCase() + p.slice(1);
        btn.addEventListener('click', () => {
            priorityWrapper.querySelectorAll('.priority-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            priorityWrapper.dataset.priority = p;
        });
        priorityWrapper.appendChild(btn);
    });
    
    priorityGroup.appendChild(priorityLabel);
    priorityGroup.appendChild(priorityWrapper);
    form.appendChild(priorityGroup);

    const actions = document.createElement('div');
    actions.className = 'form-actions';
    
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-ghost';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.addEventListener('click', () => app.closeModal('taskFormModal'));
    
    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'btn btn-primary';
    saveBtn.textContent = isEditing ? 'Guardar Cambios' : 'Crear Tarea';
    
    saveBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const taskData = {
            name: nameInput.value.trim(),
            description: descInput.value.trim(),
            color: colorInput.value,
            priority: priorityWrapper.dataset.priority || currentPriority,
            dates: task ? task.dates : [],
            completedDates: task ? task.completedDates : []
        };
        
        if (!taskData.name) return;

        if (isEditing) {
            app.updateTask(task.id, taskData);
        } else {
            app.addTask(taskData);
        }
        app.closeModal('taskFormModal');
        app.renderTasksSidebar();
        app.renderCalendar();
    });

    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);
    form.appendChild(actions);

    app.openModal('taskFormModal');
}

// ═══════════════════════════════════════════════════════════════
// MODAL: TAREAS DEL DÍA
// ═══════════════════════════════════════════════════════════════

export function showDayTasks(app, dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    const dayOfWeek = getDayOfWeek(dateStr);
    const formattedDate = `${d.getDate()} de ${MONTH_NAMES[d.getMonth()]} de ${d.getFullYear()}`;
    
    document.getElementById('dayTasksTitle').textContent = `${WEEK_DAYS_FULL[dayOfWeek]}, ${formattedDate}`;
    
    const list = document.getElementById('dayTasksList');
    list.innerHTML = '';
    
    const tasksForDay = app.tasks.filter(task => task.dates.includes(dateStr));
    
    if (tasksForDay.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'no-tasks';
        empty.textContent = 'No hay tareas asignadas a este día';
        list.appendChild(empty);
    } else {
        const sortedTasks = sortTasksByPriority(tasksForDay);
        
        sortedTasks.forEach(task => {
            const status = getTaskStatus(task, dateStr);
            
            const item = document.createElement('div');
            item.className = `task-item ${status}`;
            
            item.style.border = `1.5px solid ${task.color}`;
            item.style.borderLeft = `4px solid ${task.color}`;
            
            const row1 = document.createElement('div');
            row1.className = 'task-item-row1';
            
            const name = document.createElement('div');
            name.className = 'task-item-name';
            name.textContent = task.name;
            name.title = task.name;
            row1.appendChild(name);
            
            const priorityWrapper = document.createElement('span');
            priorityWrapper.className = 'task-item-priority';
            
            const priorityDot = document.createElement('span');
            priorityDot.className = `priority-dot ${task.priority || 'normal'}`;
            priorityWrapper.appendChild(priorityDot);
            
            const priorityText = document.createElement('span');
            priorityText.className = 'task-item-priority-text';
            const priorityKey = (task.priority || 'normal').toString().toLowerCase();
            const priorityLabels = { 'alta': 'Alta', 'normal': 'Normal', 'baja': 'Baja' };
            priorityText.textContent = priorityLabels[priorityKey] || 'Normal';
            
            priorityWrapper.appendChild(priorityText);
            row1.appendChild(priorityWrapper);
            
            item.appendChild(row1);
            
            const row2 = document.createElement('div');
            row2.className = 'task-item-row2';
            
            const statusText = document.createElement('span');
            statusText.className = `task-item-status ${status}`;
            statusText.textContent = status === 'completed' ? '✓ Completado' : status === 'expired' ? '⚠ Caducado' : '○ Pendiente';
            row2.appendChild(statusText);
            
            const actions = document.createElement('div');
            actions.className = 'task-item-actions';
            
            if (status !== 'completed') {
                const completeBtn = document.createElement('button');
                completeBtn.className = 'task-check-btn';
                completeBtn.textContent = '✓';
                completeBtn.title = 'Completar';
                completeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    app.toggleTaskCompletion(task.id, dateStr);
                    showDayTasks(app, dateStr);
                    app.renderCalendar();
                    app.renderTasksSidebar();
                    app.updateStatusBar();
                });
                actions.appendChild(completeBtn);
            } else {
                const uncompleteBtn = document.createElement('button');
                uncompleteBtn.className = 'task-check-btn completed';
                uncompleteBtn.textContent = '✓';
                uncompleteBtn.title = 'Deshacer';
                uncompleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    app.toggleTaskCompletion(task.id, dateStr);
                    showDayTasks(app, dateStr);
                    app.renderCalendar();
                    app.renderTasksSidebar();
                    app.updateStatusBar();
                });
                actions.appendChild(uncompleteBtn);
            }
            
            const removeBtn = document.createElement('button');
            removeBtn.className = 'task-delete';
            removeBtn.textContent = '✕';
            removeBtn.title = 'Quitar del día';
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                app.removeTaskFromDay(task.id, dateStr);
                showDayTasks(app, dateStr);
                app.renderCalendar();
                app.renderTasksSidebar();
                app.updateStatusBar();
            });
            actions.appendChild(removeBtn);
            
            row2.appendChild(actions);
            item.appendChild(row2);
            list.appendChild(item);
        });
    }
    
    app.openModal('dayTasksModal');
}

// ═══════════════════════════════════════════════════════════════
// MODAL: INFORMACIÓN DE TAREA ÚNICA (vista plana)
// ═══════════════════════════════════════════════════════════════

export function showTaskProgress(app, taskId, returnCallback = null) {
    const task = app.tasks.find(t => t.id === taskId);
    if (!task) return;

    document.getElementById('progressModalTitle').textContent = `Información: ${task.name}`;
    const list = document.getElementById('progressList');
    list.innerHTML = '';

    const item = buildProgressItem(app, task, true);
    list.appendChild(item);

    // ⬇⬇⬇ NUEVO: Si hay callback de retorno, registrarlo para ejecutar al cerrar ⬇⬇⬇
    if (returnCallback) {
        const modal = document.getElementById('progressModal');
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.attributeName === 'class') {
                    if (!modal.classList.contains('active')) {
                        observer.disconnect();
                        returnCallback();
                    }
                }
            });
        });
        observer.observe(modal, { attributes: true });
    }
    // ⬆⬆⬆ FIN ⬆⬆⬆

    app.openModal('progressModal');
}

// ═══════════════════════════════════════════════════════════════
// MODAL: PROGRESO GENERAL (Rediseñado con nuevo layout)
// ═══════════════════════════════════════════════════════════════

export function showAllProgress(app) {
    document.getElementById('progressModalTitle').textContent = 'Progreso General';
    const container = document.getElementById('progressList');
    container.innerHTML = '';

    if (app.tasks.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'progress-no-tasks';
        empty.textContent = 'No hay tareas creadas';
        container.appendChild(empty);
        app.openModal('progressModal');
        return;
    }

    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);

    let totalTasks = app.tasks.length;
    let completedTasks = 0;
    let pendingTasks = 0;
    let expiredTasks = 0;

    const tasksWithStats = app.tasks.map(task => {
        const total = task.dates.length;
        const completed = task.completedDates ? task.completedDates.length : 0;
        
        let pending = 0;
        let expired = 0;
        
        task.dates.forEach(dateStr => {
            const d = new Date(dateStr + 'T00:00:00');
            const isCompleted = task.completedDates && task.completedDates.includes(dateStr);
            if (isCompleted) return;
            
            if (d < todayDate) expired++;
            else pending++;
        });

        if (total > 0 && completed === total) completedTasks++;
        if (pending > 0) pendingTasks++;
        if (expired > 0) expiredTasks++;

        return { ...task, total, completed, pending, expired };
    });

    // 1. Resumen Estadístico
    const statsSection = document.createElement('div');
    statsSection.className = 'global-stats-grid';
    
    const statsData = [
        { label: 'Total de tareas', value: totalTasks, cls: 'neutral' },
        { label: 'Completadas', value: completedTasks, cls: 'completed' },
        { label: 'Con pendientes', value: pendingTasks, cls: 'pending' },
        { label: 'Con caducados', value: expiredTasks, cls: 'expired' }
    ];

    statsData.forEach(stat => {
        const card = document.createElement('div');
        card.className = `global-stat-card ${stat.cls}`;
        card.innerHTML = `
            <div class="stat-value">${stat.value}</div>
            <div class="stat-label">${stat.label}</div>
        `;
        statsSection.appendChild(card);
    });
    container.appendChild(statsSection);

    // Línea horizontal debajo de los cuadros
    const topSeparator = document.createElement('div');
    topSeparator.className = 'progress-section-separator';
    container.appendChild(topSeparator);

    // ⬇⬇⬇ CAMBIO: Selector de ordenación AHORA VA ENCIMA DE LA LISTA ⬇⬇⬇
    const sortRow = document.createElement('div');
    sortRow.className = 'progress-sort-row';
    
    const sortLabel = document.createElement('span');
    sortLabel.className = 'progress-sort-label';
    sortLabel.textContent = 'Ordenar por:';
    sortRow.appendChild(sortLabel);

    const sortSelect = document.createElement('select');
    sortSelect.className = 'progress-sort-select';
    let currentSort = 'name';
    
    const sortOptions = [
        { value: 'name', label: 'Nombre (A-Z)' },
        { value: 'progress-asc', label: 'Progreso (menor a mayor)' },
        { value: 'progress-desc', label: 'Progreso (mayor a menor)' },
        { value: 'most-pending', label: 'Más pendientes' },
        { value: 'most-expired', label: 'Más caducados' }
    ];

    sortOptions.forEach(opt => {
        const option = document.createElement('option');
        option.value = opt.value;
        option.textContent = opt.label;
        sortSelect.appendChild(option);
    });

    sortRow.appendChild(sortSelect);
    container.appendChild(sortRow);
    // ⬆⬆⬆ FIN ⬆⬆⬆

    // 2. Lista de Tareas
    const listSection = document.createElement('div');
    listSection.className = 'compact-tasks-list';
    container.appendChild(listSection);

    // Línea separadora antes de los filtros
    const bottomSeparator = document.createElement('div');
    bottomSeparator.className = 'progress-section-separator';
    container.appendChild(bottomSeparator);

    // 3. Filtros (AHORA OCUPAN TODO EL ANCHO)
    const filtersDiv = document.createElement('div');
    filtersDiv.className = 'progress-filters-full';
    const filterOptions = [
        { id: 'all', label: 'Todas' },
        { id: 'completed', label: 'Completadas' },
        { id: 'pending', label: 'Con pendientes' },
        { id: 'expired', label: 'Con caducados' },
        { id: 'no-assignments', label: 'Sin asignaciones' }
    ];

    let currentFilter = 'all';

    filterOptions.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = `filter-btn-full ${opt.id === currentFilter ? 'active' : ''}`;
        btn.textContent = opt.label;
        btn.addEventListener('click', () => {
            currentFilter = opt.id;
            filtersDiv.querySelectorAll('.filter-btn-full').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderTaskList();
        });
        filtersDiv.appendChild(btn);
    });

    container.appendChild(filtersDiv);

    // Función de renderizado de la lista
    function renderTaskList() {
        listSection.innerHTML = '';
        
        let filtered = tasksWithStats.filter(t => {
            if (currentFilter === 'all') return true;
            if (currentFilter === 'completed') return t.total > 0 && t.completed === t.total;
            if (currentFilter === 'pending') return t.pending > 0;
            if (currentFilter === 'expired') return t.expired > 0;
            if (currentFilter === 'no-assignments') return t.total === 0;
            return true;
        });

        filtered.sort((a, b) => {
            const progA = a.total > 0 ? (a.completed / a.total) : 0;
            const progB = b.total > 0 ? (b.completed / b.total) : 0;

            if (currentSort === 'name') return a.name.localeCompare(b.name);
            if (currentSort === 'progress-asc') return progA - progB;
            if (currentSort === 'progress-desc') return progB - progA;
            if (currentSort === 'most-pending') return b.pending - a.pending;
            if (currentSort === 'most-expired') return b.expired - a.expired;
            return 0;
        });

        if (filtered.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'progress-no-tasks';
            empty.textContent = 'No hay tareas que coincidan con este filtro';
            empty.style.padding = '20px';
            listSection.appendChild(empty);
            return;
        }

        filtered.forEach(task => {
            listSection.appendChild(buildCompactTaskCard(app, task));
        });
    }

    sortSelect.addEventListener('change', (e) => {
        currentSort = e.target.value;
        renderTaskList();
    });

    renderTaskList();
    app.openModal('progressModal');
}

// ═══════════════════════════════════════════════════════════════
// TARJETA COMPACTA DE TAREA
// ═══════════════════════════════════════════════════════════════

function buildCompactTaskCard(app, taskData) {
    const card = document.createElement('div');
    card.className = 'compact-task-card';
    card.style.borderLeftColor = taskData.color;
    card.style.setProperty('--task-color', taskData.color);

    const percentage = taskData.total > 0 ? Math.round((taskData.completed / taskData.total) * 100) : 0;
    const progressText = taskData.total === 0 ? 'Sin asignaciones' : `${percentage}%`;
    const barWidth = taskData.total > 0 ? percentage : 0;

    card.innerHTML = `
        <div class="compact-card-header">
            <div class="compact-card-color" style="background: ${taskData.color}"></div>
            <div class="compact-card-name" title="${taskData.name}">${taskData.name}</div>
            <div class="compact-card-percent">${progressText}</div>
        </div>
        <div class="compact-card-progress">
            <div class="compact-card-bar" style="width: ${barWidth}%; background: ${taskData.color}"></div>
        </div>
        <div class="compact-card-stats">
            <span class="stat-completed">✓ ${taskData.completed}/${taskData.total} compl.</span>
            ${taskData.pending > 0 ? `<span class="stat-pending">○ ${taskData.pending} pend.</span>` : ''}
            ${taskData.expired > 0 ? `<span class="stat-expired">⚠ ${taskData.expired} cad.</span>` : ''}
        </div>
    `;

    // ⬇⬇⬇ CAMBIO: Pasar callback para volver a la vista general al cerrar ⬇⬇⬇
    card.addEventListener('click', () => showTaskProgress(app, taskData.id, () => showAllProgress(app)));
    // ⬆⬆⬆ FIN ⬆⬆⬆
    
    return card;
}

// ═══════════════════════════════════════════════════════════════
// CONSTRUCCIÓN DE ITEM DE PROGRESO (Vista individual plana)
// ═══════════════════════════════════════════════════════════════

function buildProgressItem(app, task, flat = false) {
    const today = getToday();
    const now = new Date();
    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const totalDays = task.dates.length;
    const completedDays = task.completedDates ? task.completedDates.length : 0;
    const percentage = totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0;
    
    const pastDays = task.dates.filter(dateStr => new Date(dateStr + 'T00:00:00') < todayDate).length;
    const futureDays = totalDays - pastDays;
    
    const completedPast = task.completedDates ? task.completedDates.filter(dateStr => new Date(dateStr + 'T00:00:00') < todayDate).length : 0;
    const completedFuture = completedDays - completedPast;
    const expiredDays = pastDays - completedPast;
    const pendingDays = futureDays - completedFuture;

    const priority = task.priority || 'normal';

    const item = document.createElement('div');
    item.className = 'progress-item task-hoverable' + (flat ? ' flat-view' : '');
    item.style.borderLeftColor = task.color;
    item.style.setProperty('--task-color', task.color);
    
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const bgOpacity = isDark ? 0.15 : 0.25;
    item.style.setProperty('--task-bg', hexToRgba(task.color, bgOpacity));

    if (!flat) {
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
    }

    const content = document.createElement('div');
    content.className = 'progress-item-content' + (flat ? ' always-open' : '');
    const contentInner = document.createElement('div');
    contentInner.className = 'progress-item-content-inner' + (flat ? ' no-border-top' : '');

    if (flat) {
        const flatTitle = document.createElement('h3');
        flatTitle.className = 'progress-flat-title';
        flatTitle.textContent = task.name;
        contentInner.appendChild(flatTitle);
    }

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
        const barWrapper = document.createElement('div');
        barWrapper.className = 'progress-bar-wrapper';

        const percentLabel = document.createElement('div');
        percentLabel.className = 'progress-bar-percent';
        percentLabel.textContent = `${percentage}%`;
        percentLabel.style.color = task.color;
        barWrapper.appendChild(percentLabel);

        const barContainer = document.createElement('div');
        barContainer.className = 'progress-bar-container';
        const bar = document.createElement('div');
        bar.className = 'progress-bar';
        bar.style.width = `${percentage}%`;
        bar.style.background = task.color;
        barContainer.appendChild(bar);
        barWrapper.appendChild(barContainer);

        const daysLabel = document.createElement('div');
        daysLabel.className = 'progress-bar-days';
        daysLabel.textContent = `Completados ${completedDays} días de ${totalDays} asignados`;
        barWrapper.appendChild(daysLabel);

        contentInner.appendChild(barWrapper);
    }

    const daysSection = document.createElement('div');
    daysSection.className = 'progress-days-section';

    const daysHeader = document.createElement('div');
    daysHeader.className = 'progress-days-header';
    const daysTitle = document.createElement('h4');
    daysTitle.className = 'progress-days-title';
    daysTitle.textContent = '📋 Días asignados';
    daysHeader.appendChild(daysTitle);
    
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
            dayItem.dataset.status = status;

            const stripe = document.createElement('span');
            stripe.className = `progress-day-stripe ${status}`;
            dayItem.appendChild(stripe);

            const dayText = document.createElement('div');
            dayText.className = 'progress-day-text';

            const dateSpan = document.createElement('span');
            dateSpan.className = 'progress-day-date';
            dateSpan.textContent = `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
            dayText.appendChild(dateSpan);

            const separator = document.createElement('span');
            separator.className = 'progress-day-separator';
            separator.textContent = '·';
            dayText.appendChild(separator);

            const weekdaySpan = document.createElement('span');
            weekdaySpan.className = 'progress-day-weekday';
            weekdaySpan.textContent = WEEK_DAYS_FULL[dayOfWeek];
            dayText.appendChild(weekdaySpan);

            if (status === 'pending') {
                const taskDate = new Date(dateStr + 'T00:00:00');
                const diffTime = taskDate.getTime() - todayDate.getTime();
                const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
                
                const remainingSpan = document.createElement('span');
                remainingSpan.className = 'progress-day-remaining';
                
                if (diffDays === 0) {
                    remainingSpan.textContent = '(Hoy)';
                } else if (diffDays === 1) {
                    remainingSpan.textContent = '(Falta 1 día)';
                } else if (diffDays > 1) {
                    remainingSpan.textContent = `(Faltan ${diffDays} días)`;
                }
                
                dayText.appendChild(remainingSpan);
            }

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

    const row1 = document.createElement('div');
    row1.className = 'progress-info-row has-filters';
    
    const cardsRow1 = [
        { label: 'Completados', value: completedDays, cls: 'completed', filter: 'completed' },
        { label: 'Pendientes', value: pendingDays, cls: 'pending', filter: 'pending' },
        { label: 'Caducados', value: expiredDays, cls: 'expired', filter: 'expired' }
    ];
    
    const activeFilters = new Set(['completed', 'pending', 'expired']);
    
    cardsRow1.forEach(card => {
        const cardEl = document.createElement('div');
        cardEl.className = 'progress-info-card filterable active';
        cardEl.innerHTML = `<span class="progress-info-card-label">${card.label}</span><span class="progress-info-card-value ${card.cls}">${card.value}</span>`;
        
        cardEl.addEventListener('click', () => {
            if (activeFilters.has(card.filter)) {
                activeFilters.delete(card.filter);
                cardEl.classList.remove('active');
            } else {
                activeFilters.add(card.filter);
                cardEl.classList.add('active');
            }
            
            if (activeFilters.size > 0) {
                row1.classList.add('has-filters');
            } else {
                row1.classList.remove('has-filters');
            }
            
            filterDaysList(daysList, activeFilters);
        });
        
        row1.appendChild(cardEl);
    });
    
    contentInner.appendChild(row1);
    
    const filterHint = document.createElement('div');
    filterHint.className = 'progress-filter-hint';
    filterHint.textContent = 'Haz clic en los cuadros para filtrar los días mostrados';
    contentInner.appendChild(filterHint);
    
    contentInner.appendChild(daysSection);
    content.appendChild(contentInner);
    item.appendChild(content);

    return item;
}

// ═══════════════════════════════════════════════════════════════
// FILTRADO DE LISTA DE DÍAS
// ═══════════════════════════════════════════════════════════════

function filterDaysList(daysList, activeFilters) {
    const dayItems = daysList.querySelectorAll('.progress-day-item');
    dayItems.forEach(item => {
        const status = item.dataset.status;
        if (activeFilters.size === 0) {
            item.style.display = 'none';
        } else if (activeFilters.has(status)) {
            item.style.display = 'flex';
        } else {
            item.style.display = 'none';
        }
    });
}