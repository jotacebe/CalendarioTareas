/**
 * Módulo de Línea de Tiempo
 * Navegación temporal, día actual marcado, retorno desde progreso, info extendida
 */

let state = {
    rangeType: 'week',
    customFrom: null,
    customTo: null,
    sortBy: 'default',
    startDate: null,
    endDate: null,
    columns: [],
    hideEmpty: false,
    navOffset: 0
};

let listenersInitialized = false;
let appInstance = null;
let returnToTimelineObserver = null;

const STORAGE_KEY = 'timeline_state';
const LABEL_WIDTH = 160;
const MIN_CELL_WIDTH = 22;
const CONTAINER_PADDING = 32;
const BAR_HEIGHT = 18;

const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export async function openTimelineModal(app) {
    const modal = document.getElementById('timelineModal');
    if (!modal) return;
    
    appInstance = app;
    
    loadState();
    resetControlsUI();
    
    // Resetear panel de info a estado vacío
    const content = document.getElementById('taskInfoContent');
    const panel = document.getElementById('timelineTaskInfo');
    if (content && panel) {
        content.innerHTML = '<div class="task-info-empty">Selecciona una tarea para ver su información</div>';
        panel.classList.remove('has-task');
    }
    
    if (!listenersInitialized) {
        setupControls(app);
        listenersInitialized = true;
    }
    
    state.navOffset = 0;
    updateDateRange(app);
    app.openModal('timelineModal');
    
    requestAnimationFrame(() => renderTimeline(app));
}

function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed.rangeType) state.rangeType = parsed.rangeType;
            if (parsed.sortBy) state.sortBy = parsed.sortBy;
            if (typeof parsed.hideEmpty === 'boolean') state.hideEmpty = parsed.hideEmpty;
        }
    } catch (e) {}
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            rangeType: state.rangeType,
            sortBy: state.sortBy,
            hideEmpty: state.hideEmpty
        }));
    } catch (e) {}
}

function updateDateRange(app) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentYear = app.currentYear;
    
    let start, end;
    
    switch (state.rangeType) {
        case 'week': {
            const dayOfWeek = today.getDay();
            const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
            const baseMonday = new Date(today);
            baseMonday.setDate(today.getDate() - diff);
            
            const monday = new Date(baseMonday);
            monday.setDate(baseMonday.getDate() + (state.navOffset * 7));
            
            start = new Date(monday);
            end = new Date(monday);
            end.setDate(monday.getDate() + 6);
            break;
        }
        case 'month': {
            const baseMonth = new Date(today.getFullYear(), today.getMonth(), 1);
            const targetMonth = new Date(baseMonth);
            targetMonth.setMonth(baseMonth.getMonth() + state.navOffset);
            
            start = new Date(targetMonth);
            end = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0);
            break;
        }
        case 'year': {
            const targetYear = currentYear + state.navOffset;
            start = new Date(targetYear, 0, 1);
            end = new Date(targetYear, 11, 31);
            break;
        }
        case 'custom': {
            if (state.customFrom && state.customTo) {
                start = new Date(state.customFrom + 'T00:00:00');
                end = new Date(state.customTo + 'T00:00:00');
                if (start > end) [start, end] = [end, start];
            } else {
                start = new Date(today);
                start.setMonth(start.getMonth() - 1);
                end = new Date(today);
            }
            break;
        }
    }
    
    state.startDate = start;
    state.endDate = end;
    
    updateNavDisplay();
}

function updateNavDisplay() {
    const display = document.getElementById('timelineNavDisplay');
    if (!display) return;
    
    const start = state.startDate;
    const end = state.endDate;
    
    let text = '';
    
    if (state.rangeType === 'week') {
        text = `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} - ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`;
    } else if (state.rangeType === 'month') {
        text = `${MONTHS_LONG[start.getMonth()]} ${start.getFullYear()}`;
    } else if (state.rangeType === 'year') {
        text = `${start.getFullYear()}`;
    } else {
        text = `${formatDisplayDate(formatDateStr(start))} - ${formatDisplayDate(formatDateStr(end))}`;
    }
    
    display.textContent = text;
}

function navigateTimeline(direction) {
    state.navOffset += direction;
    updateDateRange(appInstance);
    renderTimeline(appInstance);
}

function goToToday() {
    state.navOffset = 0;
    updateDateRange(appInstance);
    renderTimeline(appInstance);
}

function getOptimalGranularity(startDate, endDate, availableWidth) {
    const msPerDay = 24 * 60 * 60 * 1000;
    const daysDiff = Math.round((endDate - startDate) / msPerDay) + 1;
    
    if (daysDiff <= 45 && availableWidth / daysDiff >= MIN_CELL_WIDTH) return 'day';
    const weeksCount = Math.ceil(daysDiff / 7);
    if (availableWidth / weeksCount >= MIN_CELL_WIDTH) return 'week';
    return 'month';
}

function generateTimeColumns(startDate, endDate, granularity) {
    const columns = [];
    
    if (granularity === 'day') {
        for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
            const date = new Date(d);
            columns.push({
                type: 'day',
                date: new Date(date),
                endDate: new Date(date),
                label: date.getDate().toString(),
                sublabel: MONTHS_SHORT[date.getMonth()],
                dateStr: formatDateStr(date),
                startDateStr: formatDateStr(date),
                endDateStr: formatDateStr(date)
            });
        }
    } else if (granularity === 'week') {
        const alignedStart = new Date(startDate);
        const dayOfWeek = alignedStart.getDay();
        const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        alignedStart.setDate(alignedStart.getDate() - diff);
        
        for (let d = new Date(alignedStart); d <= endDate; d.setDate(d.getDate() + 7)) {
            const weekStart = new Date(d);
            const weekEnd = new Date(d);
            weekEnd.setDate(d.getDate() + 6);
            
            columns.push({
                type: 'week',
                date: new Date(weekStart),
                endDate: new Date(weekEnd),
                label: `S${getWeekNumber(weekStart)}`,
                sublabel: `${weekStart.getDate()} ${MONTHS_SHORT[weekStart.getMonth()]}`,
                startDateStr: formatDateStr(weekStart),
                endDateStr: formatDateStr(weekEnd)
            });
        }
    } else {
        const startMonth = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
        const endMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
        
        for (let d = new Date(startMonth); d <= endMonth; d.setMonth(d.getMonth() + 1)) {
            const monthStart = new Date(d);
            const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0);
            columns.push({
                type: 'month',
                date: new Date(monthStart),
                endDate: new Date(monthEnd),
                label: MONTHS_SHORT[d.getMonth()],
                sublabel: d.getFullYear().toString().slice(-2),
                startDateStr: formatDateStr(monthStart),
                endDateStr: formatDateStr(monthEnd)
            });
        }
    }
    
    return columns;
}

function formatDateStr(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatDateInput(date) {
    return formatDateStr(date);
}

function formatDisplayDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

function getWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function getContiguousRanges(task, columns) {
    const taskDates = new Set(task.dates || []);
    const completedDates = new Set(task.completedDates || []);
    const todayStr = formatDateStr(new Date());
    
    const columnStates = columns.map((col, idx) => {
        const matchingDates = [];
        const current = new Date(col.date);
        const end = new Date(col.endDate);
        for (let d = new Date(current); d <= end; d.setDate(d.getDate() + 1)) {
            const ds = formatDateStr(d);
            if (taskDates.has(ds)) matchingDates.push(ds);
        }
        
        if (matchingDates.length === 0) return { idx, present: false };
        
        const total = matchingDates.length;
        const completed = matchingDates.filter(d => completedDates.has(d)).length;
        const expired = matchingDates.filter(d => !completedDates.has(d) && d < todayStr).length;
        const active = total - completed - expired;
        
        return { idx, present: true, total, completed, expired, active, dates: matchingDates };
    });
    
    const ranges = [];
    let currentRange = null;
    
    columnStates.forEach(cs => {
        if (cs.present) {
            if (!currentRange) {
                currentRange = {
                    startIdx: cs.idx,
                    endIdx: cs.idx,
                    total: cs.total,
                    completed: cs.completed,
                    expired: cs.expired,
                    active: cs.active,
                    dates: [...cs.dates]
                };
            } else {
                currentRange.endIdx = cs.idx;
                currentRange.total += cs.total;
                currentRange.completed += cs.completed;
                currentRange.expired += cs.expired;
                currentRange.active += cs.active;
                currentRange.dates.push(...cs.dates);
            }
        } else {
            if (currentRange) {
                ranges.push(currentRange);
                currentRange = null;
            }
        }
    });
    if (currentRange) ranges.push(currentRange);
    
    return ranges;
}

function renderTimeline(app) {
    const container = document.getElementById('timelineContainer');
    if (!container) return;
    
    const containerWidth = container.clientWidth - CONTAINER_PADDING;
    const availableWidth = Math.max(containerWidth - LABEL_WIDTH, 100);
    const granularity = getOptimalGranularity(state.startDate, state.endDate, availableWidth);
    
    state.columns = generateTimeColumns(state.startDate, state.endDate, granularity);
    const columns = state.columns;
    const allTasks = getSortedTasks(app);
    
    const tasks = state.hideEmpty 
        ? allTasks.filter(t => t.dates && t.dates.length > 0)
        : allTasks;
    
    container.className = `timeline-container granularity-${granularity}`;
    
    const todayStr = formatDateStr(new Date());
    
    if (tasks.length === 0 || columns.length === 0) {
        container.innerHTML = '';
        container.style.display = 'none';
        return;
    }
    container.style.display = 'block';
    
    let html = '<div class="timeline-grid">';
    
    // Cabecera
    html += '<div class="timeline-task-label timeline-header-label">Tarea</div>';
    columns.forEach(col => {
        const isToday = todayStr >= col.startDateStr && todayStr <= col.endDateStr;
        const title = col.type === 'day' 
            ? `${col.label} ${col.sublabel}` 
            : col.type === 'week' 
                ? `${col.label} (${col.sublabel})` 
                : `${col.label} ${col.sublabel}`;
        html += `<div class="timeline-cell timeline-header-cell ${isToday ? 'timeline-cell-today' : ''}" title="${title}">
            <div class="timeline-cell-main">${col.label}</div>
            <div class="timeline-cell-sub">${col.sublabel}</div>
        </div>`;
    });
    
    // Filas de tareas
    const lastTaskIdx = tasks.length - 1;
    tasks.forEach((task, taskIdx) => {
        const isLastRow = taskIdx === lastTaskIdx;
        html += `<div class="timeline-task-label" data-task-id="${task.id}">
            <span class="timeline-task-color" style="background: ${task.color}"></span>
            <span class="timeline-task-name" data-task-id="${task.id}" title="Ver info de ${escapeHtml(task.name)}">${escapeHtml(task.name)}</span>
        </div>`;
        
        columns.forEach((col, colIdx) => {
            const isToday = todayStr >= col.startDateStr && todayStr <= col.endDateStr;
            const todayClass = isToday ? 'timeline-cell-today' : '';
            const lastRowClass = isToday && isLastRow ? ' timeline-last-row' : '';
            html += `<div class="timeline-cell timeline-task-cell ${todayClass}${lastRowClass}" 
                data-task-id="${task.id}" 
                data-col-idx="${colIdx}"></div>`;
        });
    });
    
    html += '</div>';
    
    container.innerHTML = html;
    
    const grid = container.querySelector('.timeline-grid');
    grid.style.gridTemplateColumns = `${LABEL_WIDTH}px repeat(${columns.length}, 1fr)`;
    
    const barsLayer = document.createElement('div');
    barsLayer.className = 'timeline-bars-layer';
    grid.appendChild(barsLayer);
    
    requestAnimationFrame(() => {
        positionBars(grid, barsLayer, tasks, columns);
    });
    
    setupTooltips(barsLayer);
    setupBarClicks(barsLayer, tasks);
    setupTaskNameClicks(tasks);
}

function positionBars(grid, barsLayer, tasks, columns) {
    barsLayer.innerHTML = '';
    
    const headerCells = grid.querySelectorAll('.timeline-header-cell');
    const taskLabels = grid.querySelectorAll('.timeline-task-label:not(.timeline-header-label)');
    
    if (headerCells.length === 0) return;
    
    const gridRect = grid.getBoundingClientRect();
    const firstHeaderRect = headerCells[0].getBoundingClientRect();
    const baseLeft = firstHeaderRect.left - gridRect.left;
    
    let actualCellWidth;
    if (headerCells.length >= 2) {
        const secondRect = headerCells[1].getBoundingClientRect();
        actualCellWidth = secondRect.left - firstHeaderRect.left;
    } else {
        actualCellWidth = firstHeaderRect.width;
    }
    
    tasks.forEach((task, rowIdx) => {
        const ranges = getContiguousRanges(task, columns);
        const taskLabel = taskLabels[rowIdx];
        if (!taskLabel) return;
        
        const taskLabelRect = taskLabel.getBoundingClientRect();
        const baseTop = taskLabelRect.top - gridRect.top + 5;
        
        ranges.forEach(range => {
            const left = baseLeft + (range.startIdx * actualCellWidth) + 2;
            const width = ((range.endIdx - range.startIdx + 1) * actualCellWidth) - 4;
            
            const bar = document.createElement('div');
            bar.className = 'timeline-bar';
            bar.style.cssText = `
                position: absolute;
                left: ${left}px;
                top: ${baseTop}px;
                width: ${Math.max(width, 4)}px;
                height: ${BAR_HEIGHT}px;
                background-color: ${task.color};
            `;
            bar.dataset.taskId = task.id;
            bar.dataset.taskName = task.name;
            bar.dataset.taskColor = task.color;
            bar.dataset.rangeStart = columns[range.startIdx].startDateStr;
            bar.dataset.rangeEnd = columns[range.endIdx].endDateStr;
            bar.dataset.total = range.total;
            bar.dataset.completed = range.completed;
            bar.dataset.expired = range.expired;
            bar.dataset.active = range.active;
            
            barsLayer.appendChild(bar);
        });
    });
}

function setupBarClicks(barsLayer, tasks) {
    barsLayer.addEventListener('click', (e) => {
        const bar = e.target.closest('.timeline-bar');
        if (!bar || !appInstance) return;
        
        const taskId = parseInt(bar.dataset.taskId);
        const task = tasks.find(t => t.id === taskId);
        if (task) {
            appInstance.closeModal('timelineModal');
            appInstance.showTaskProgress(taskId);
            setupReturnToTimeline();
        }
    });
}

function setupReturnToTimeline() {
    if (returnToTimelineObserver) {
        returnToTimelineObserver.disconnect();
        returnToTimelineObserver = null;
    }
    
    const progressModal = document.getElementById('progressModal');
    if (!progressModal) return;
    
    returnToTimelineObserver = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.attributeName === 'class') {
                if (!progressModal.classList.contains('active')) {
                    returnToTimelineObserver.disconnect();
                    returnToTimelineObserver = null;
                    openTimelineModal(appInstance);
                }
            }
        });
    });
    
    returnToTimelineObserver.observe(progressModal, { attributes: true });
}

function setupTaskNameClicks(tasks) {
    const names = document.querySelectorAll('.timeline-task-name');
    names.forEach(nameEl => {
        nameEl.addEventListener('click', (e) => {
            e.stopPropagation();
            const taskId = parseInt(nameEl.dataset.taskId);
            const task = tasks.find(t => t.id === taskId);
            if (task) showTaskInfo(task);
        });
    });
}

function showTaskInfo(task) {
    const panel = document.getElementById('timelineTaskInfo');
    const content = document.getElementById('taskInfoContent');
    if (!panel || !content) return;
    
    const totalDates = (task.dates || []).length;
    const completedDates = (task.completedDates || []).length;
    const todayStr = formatDateStr(new Date());
    const expiredDates = (task.dates || []).filter(d => 
        !(task.completedDates || []).includes(d) && d < todayStr
    ).length;
    const activeDates = totalDates - completedDates - expiredDates;
    const percent = totalDates > 0 ? Math.round((completedDates / totalDates) * 100) : 0;
    
    const priorityLabels = { alta: 'Alta', normal: 'Normal', baja: 'Baja' };
    const priorityLabel = priorityLabels[task.priority] || 'Normal';
    const priorityClass = `priority-${task.priority || 'normal'}`;
    
    content.innerHTML = `
        <div class="task-info-header">
            <span class="task-info-color-dot" style="background: ${task.color}"></span>
            <span class="task-info-name">${escapeHtml(task.name)}</span>
            <span class="task-info-priority ${priorityClass}">${priorityLabel}</span>
        </div>
        <div class="task-info-details-row">
            <div class="task-info-stats-row">
                <span class="task-info-stat"><strong>${totalDates}</strong> días</span>
                <span class="task-info-stat completed"><strong>${completedDates}</strong> completados</span>
                <span class="task-info-stat expired"><strong>${expiredDates}</strong> caducados</span>
                <span class="task-info-stat active"><strong>${activeDates}</strong> activos</span>
            </div>
            <div class="task-info-progress-inline">
                <div class="task-info-progress-bar">
                    <div class="task-info-progress-fill" style="width: ${percent}%"></div>
                </div>
                <span class="task-info-progress-text">${percent}%</span>
            </div>
        </div>
    `;
    
    panel.classList.add('has-task');
}

function setupCloseInfoOnClickOutside() {
    document.addEventListener('click', (e) => {
        const panel = document.getElementById('timelineTaskInfo');
        if (!panel) return;
        
        if (panel.contains(e.target)) return;
        if (e.target.closest('.timeline-task-name')) return;
        
        // Volver al estado vacío
        const content = document.getElementById('taskInfoContent');
        if (content) {
            content.innerHTML = '<div class="task-info-empty">Selecciona una tarea para ver su información</div>';
        }
        panel.classList.remove('has-task');
    });
}

function setupTooltips(barsLayer) {
    const tooltip = document.getElementById('timelineTooltip');
    if (!tooltip) return;
    
    const bars = barsLayer.querySelectorAll('.timeline-bar');
    
    bars.forEach(bar => {
        bar.addEventListener('mouseenter', (e) => {
            const data = bar.dataset;
            const total = parseInt(data.total);
            const completed = parseInt(data.completed);
            const expired = parseInt(data.expired);
            const active = parseInt(data.active);
            const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
            
            tooltip.innerHTML = `
                <div class="tt-header">
                    <span class="tt-color" style="background: ${data.taskColor}"></span>
                    <span class="tt-name">${escapeHtml(data.taskName)}</span>
                </div>
                <div class="tt-dates">
                    ${formatDisplayDate(data.rangeStart)} → ${formatDisplayDate(data.rangeEnd)}
                </div>
                <div class="tt-stats">
                    <div class="tt-stat">
                        <span class="tt-stat-label">Total</span>
                        <span class="tt-stat-value">${total} día${total !== 1 ? 's' : ''}</span>
                    </div>
                    <div class="tt-stat">
                        <span class="tt-stat-label">Completados</span>
                        <span class="tt-stat-value completed">${completed}</span>
                    </div>
                    <div class="tt-stat">
                        <span class="tt-stat-label">Caducados</span>
                        <span class="tt-stat-value expired">${expired}</span>
                    </div>
                    <div class="tt-stat">
                        <span class="tt-stat-label">Activos</span>
                        <span class="tt-stat-value active">${active}</span>
                    </div>
                </div>
                <div class="tt-progress">
                    <div class="tt-progress-bar">
                        <div class="tt-progress-fill" style="width: ${percent}%"></div>
                    </div>
                    <span class="tt-progress-text">${percent}%</span>
                </div>
            `;
            
            tooltip.style.display = 'block';
            positionTooltip(tooltip, e);
        });
        
        bar.addEventListener('mousemove', (e) => {
            positionTooltip(tooltip, e);
        });
        
        bar.addEventListener('mouseleave', () => {
            tooltip.style.display = 'none';
        });
    });
}

function positionTooltip(tooltip, e) {
    const offset = 12;
    const tooltipRect = tooltip.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    let left = e.clientX + offset;
    let top = e.clientY + offset;
    
    if (left + tooltipRect.width > viewportWidth - 10) {
        left = e.clientX - tooltipRect.width - offset;
    }
    
    if (top + tooltipRect.height > viewportHeight - 10) {
        top = e.clientY - tooltipRect.height - offset;
    }
    
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
}

function getSortedTasks(app) {
    const tasks = [...app.tasks];
    switch (state.sortBy) {
        case 'priority': {
            const order = { alta: 0, normal: 1, baja: 2 };
            tasks.sort((a, b) => (order[a.priority] ?? 1) - (order[b.priority] ?? 1));
            break;
        }
        case 'startDate': {
            tasks.sort((a, b) => {
                const aDates = [...(a.dates || [])].sort();
                const bDates = [...(b.dates || [])].sort();
                return (aDates[0] || '9999-99-99').localeCompare(bDates[0] || '9999-99-99');
            });
            break;
        }
        case 'name': {
            tasks.sort((a, b) => a.name.localeCompare(b.name));
            break;
        }
    }
    return tasks;
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
}

function resetControlsUI() {
    document.querySelectorAll('#timelineRangePills .timeline-pill').forEach(pill => {
        pill.classList.toggle('active', pill.dataset.range === state.rangeType);
    });
    
    const customRange = document.getElementById('timelineCustomRange');
    const navGroup = document.getElementById('timelineNavGroup');
    
    if (state.rangeType === 'custom') {
        customRange.style.display = 'flex';
        navGroup.style.display = 'none';
    } else {
        customRange.style.display = 'none';
        navGroup.style.display = 'flex';
    }
    
    document.getElementById('timelineSort').value = state.sortBy;
    
    const hideEmptyCheckbox = document.getElementById('timelineHideEmpty');
    if (hideEmptyCheckbox) hideEmptyCheckbox.checked = state.hideEmpty;
    
    const today = new Date();
    const oneMonthAgo = new Date(today);
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    document.getElementById('timelineDateFrom').value = formatDateInput(oneMonthAgo);
    document.getElementById('timelineDateTo').value = formatDateInput(today);
}

function setupControls(app) {
    const modal = document.getElementById('timelineModal');
    if (!modal) return;
    
    modal.addEventListener('click', (e) => {
        const pill = e.target.closest('.timeline-pill');
        if (pill && pill.closest('#timelineRangePills')) {
            document.querySelectorAll('#timelineRangePills .timeline-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            state.rangeType = pill.dataset.range;
            state.navOffset = 0;
            
            const customRange = document.getElementById('timelineCustomRange');
            const navGroup = document.getElementById('timelineNavGroup');
            
            if (state.rangeType === 'custom') {
                customRange.style.display = 'flex';
                navGroup.style.display = 'none';
                state.customFrom = document.getElementById('timelineDateFrom').value;
                state.customTo = document.getElementById('timelineDateTo').value;
            } else {
                customRange.style.display = 'none';
                navGroup.style.display = 'flex';
            }
            saveState();
            updateDateRange(app);
            requestAnimationFrame(() => renderTimeline(app));
        }
    });
    
    document.getElementById('timelinePrevBtn').addEventListener('click', () => navigateTimeline(-1));
    document.getElementById('timelineNextBtn').addEventListener('click', () => navigateTimeline(1));
    document.getElementById('timelineTodayBtn').addEventListener('click', () => goToToday());
    
    document.getElementById('timelineDateFrom').addEventListener('change', (e) => {
        state.customFrom = e.target.value;
        if (state.rangeType === 'custom') { updateDateRange(app); requestAnimationFrame(() => renderTimeline(app)); }
    });
    
    document.getElementById('timelineDateTo').addEventListener('change', (e) => {
        state.customTo = e.target.value;
        if (state.rangeType === 'custom') { updateDateRange(app); requestAnimationFrame(() => renderTimeline(app)); }
    });
    
    document.getElementById('timelineSort').addEventListener('change', (e) => {
        state.sortBy = e.target.value;
        saveState();
        renderTimeline(app);
    });
    
    const hideEmptyCheckbox = document.getElementById('timelineHideEmpty');
    if (hideEmptyCheckbox) {
        hideEmptyCheckbox.addEventListener('change', (e) => {
            state.hideEmpty = e.target.checked;
            saveState();
            renderTimeline(app);
        });
    }
    
    setupCloseInfoOnClickOutside();
}