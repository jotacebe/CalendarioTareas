/* ═══════════════════════════════════════════════════════════════
   CALENDAR-APP: Clase principal que orquesta la aplicación
   ═══════════════════════════════════════════════════════════════ */

import {
    loadFromStorage,
    saveToStorage,
    getToday,
    MONTH_NAMES,
    WEEK_DAYS,
    restoreDirHandle,
    DEFAULT_TASK_COLOR,
    loadCustomColors,
    addCustomColor,
    removeCustomColor,
    isPresetColor
} from './utils.js';

import {
    setActiveTask as setAppActiveTask,
    setCompleteMode as setAppCompleteMode,
    clearActiveMode as clearAppActiveMode,
    toggleHolidayMode as toggleAppHolidayMode,
    handleDayClick as handleAppDayClick
} from './modes.js';

import {
    toggleTaskOnDay as toggleTaskOnDayOp,
    toggleTaskCompletion as toggleTaskCompletionOp,
    toggleHoliday as toggleHolidayOp,
    removeTaskFromDay as removeTaskFromDayOp,
    cyclePriority as cyclePriorityOp,
    deleteTask as deleteTaskOp
} from './operations.js';

import { renderTasksSidebar } from './renderers/sidebar.js';
import { renderCalendar } from './renderers/calendar.js';
import { updateStatusBar } from './renderers/statusbar.js';
import { showDayTasks, showTaskProgress, showAllProgress } from './renderers/modals.js';

import {
    exportCalendarImage,
    exportToJson,
    importFromJson,
    showExportNotification
} from './export.js';

export class CalendarApp {
    constructor() {
        this.currentYear = new Date().getFullYear();
        this.tasks = loadFromStorage('calendar_tasks') || [];
        this.holidays = loadFromStorage('calendar_holidays') || [];
        this.theme = loadFromStorage('calendar_theme') || 'light';
        this.sidebarVisible = loadFromStorage('calendar_sidebar_visible') || false;
        
        this.activeTaskId = null;
        this.holidayMode = false;
        this.completeMode = false;
        this.editingTaskId = null;
        this.dirHandle = null;
        
        this.selectedPriority = 'normal';
        this.editSelectedPriority = 'normal';
        this.defaultTaskColor = DEFAULT_TASK_COLOR;
        
        this.weekDays = WEEK_DAYS;
        this.monthNames = MONTH_NAMES;
        
        this.applyTheme();
        this.init();
    }

    init() {
        this.applySidebarState();
        renderCalendar(this);
        renderTasksSidebar(this);
        this.setupEventListeners();
        this.updateYearDisplay();
        this.restoreDirHandleAndSet();
        this.updateThemeButton();
        updateStatusBar(this);
        this.renderCustomColors('taskModal');
        this.renderCustomColors('editTaskModal');
    }

    // ═══════════════════════════════════════════════════════════
    // WRAPPERS
    // ═══════════════════════════════════════════════════════════

    setActiveTask(taskId) { setAppActiveTask(this, taskId); }
    setCompleteMode(taskId) { setAppCompleteMode(this, taskId); }
    clearActiveMode() { clearAppActiveMode(this); }
    toggleHolidayMode() { toggleAppHolidayMode(this); }
    handleDayClick(dateStr) { handleAppDayClick(this, dateStr); }
    
    toggleTaskOnDay(taskId, dateStr) { toggleTaskOnDayOp(this, taskId, dateStr); }
    toggleTaskCompletion(taskId, dateStr) { toggleTaskCompletionOp(this, taskId, dateStr); }
    toggleHoliday(dateStr) { toggleHolidayOp(this, dateStr); }
    removeTaskFromDay(taskId, dateStr) { removeTaskFromDayOp(this, taskId, dateStr); }
    cyclePriority(taskId) { cyclePriorityOp(this, taskId); }
    deleteTask(taskId) { deleteTaskOp(this, taskId); }
    
    renderTasksSidebar() { renderTasksSidebar(this); }
    renderCalendar() { renderCalendar(this); }
    updateStatusBar() { updateStatusBar(this); }
    showDayTasks(dateStr) { showDayTasks(this, dateStr); }
    showTaskProgress(taskId) { showTaskProgress(this, taskId); }
    showAllProgress() { showAllProgress(this); }
    
    exportCalendarImage() { exportCalendarImage(this); }
    exportToJsonData() { exportToJson(this); }
    importFromJsonData(file) { importFromJson(this, file); }
    showNotification(msg) { showExportNotification(msg); }

    // ═══════════════════════════════════════════════════════════
    // COLORES PERSONALIZADOS
    // ═══════════════════════════════════════════════════════════

    renderCustomColors(modalId) {
        const containerId = modalId === 'taskModal' ? 'customColorsList-taskModal' : 'customColorsList-editTaskModal';
        const container = document.getElementById(containerId);
        if (!container) return;
        
        container.innerHTML = '';
        
        const customColors = loadCustomColors();
        if (customColors.length === 0) return;
        
        const label = document.createElement('div');
        label.className = 'color-custom-list-label';
        label.textContent = 'Personalizados';
        container.appendChild(label);
        
        customColors.forEach(color => {
            const swatch = document.createElement('span');
            swatch.className = 'color-custom-swatch';
            swatch.style.background = color;
            swatch.dataset.color = color;
            swatch.title = color.toUpperCase();
            
            const removeBtn = document.createElement('button');
            removeBtn.className = 'remove-custom';
            removeBtn.innerHTML = '×';
            removeBtn.title = 'Eliminar color';
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeCustomColor(color);
                this.renderCustomColors('taskModal');
                this.renderCustomColors('editTaskModal');
            });
            swatch.appendChild(removeBtn);
            
            swatch.addEventListener('click', () => {
                const inputId = modalId === 'taskModal' ? 'taskColor' : 'editTaskColor';
                const input = document.getElementById(inputId);
                input.value = color;
                this.updateColorSelection(modalId, color);
            });
            
            container.appendChild(swatch);
        });
    }

    tryAddCustomColor(color) {
        const normalized = color.toLowerCase();
        if (isPresetColor(normalized)) return;
        const customColors = loadCustomColors();
        if (customColors.includes(normalized)) return;
        
        const added = addCustomColor(normalized);
        if (added) {
            this.renderCustomColors('taskModal');
            this.renderCustomColors('editTaskModal');
        }
    }

    // ═══════════════════════════════════════════════════════════
    // ESTADO Y CONFIGURACIÓN
    // ═══════════════════════════════════════════════════════════

    applyTheme() {
        document.documentElement.setAttribute('data-theme', this.theme);
        this.updateThemeButton();
        this.renderTasksSidebar();
    }

    updateThemeButton() {
        const themeBtn = document.getElementById('themeToggleBtn');
        if (themeBtn) {
            themeBtn.innerHTML = this.theme === 'light' ? '🌓' : '☀️';
            themeBtn.title = this.theme === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
        }
    }

    toggleTheme() {
        this.theme = this.theme === 'light' ? 'dark' : 'light';
        this.applyTheme();
        saveToStorage('calendar_theme', this.theme);
    }

    updateYearDisplay() {
        document.getElementById('currentYear').textContent = this.currentYear;
    }

    applySidebarState() {
        const body = document.querySelector('.app-body');
        const toggleBtn = document.getElementById('sidebarToggleBtn');
        
        if (this.sidebarVisible) {
            body.classList.add('sidebar-visible');
            if (toggleBtn) toggleBtn.classList.add('sidebar-active');
        } else {
            body.classList.remove('sidebar-visible');
            if (toggleBtn) toggleBtn.classList.remove('sidebar-active');
        }
        
        setTimeout(() => this.recalculateDayAspectRatio(), 350);
        updateStatusBar(this);
    }

    toggleSidebar() {
        this.sidebarVisible = !this.sidebarVisible;
        saveToStorage('calendar_sidebar_visible', this.sidebarVisible);
        this.applySidebarState();
    }

    showSidebar() {
        this.sidebarVisible = true;
        saveToStorage('calendar_sidebar_visible', this.sidebarVisible);
        this.applySidebarState();
    }

    hideSidebar() {
        this.sidebarVisible = false;
        saveToStorage('calendar_sidebar_visible', this.sidebarVisible);
        this.applySidebarState();
    }

    async restoreDirHandleAndSet() {
        const handle = await restoreDirHandle();
        if (handle) {
            this.dirHandle = handle;
        }
    }

    recalculateDayAspectRatio() {
        const calendar = document.getElementById('calendar');
        if (!calendar) return;

        void calendar.offsetWidth;

        const calendarRect = calendar.getBoundingClientRect();
        const availableWidth = calendarRect.width;
        const availableHeight = calendarRect.height;

        if (availableWidth <= 0 || availableHeight <= 0) return;

        const firstMonth = calendar.querySelector('.month');
        let headerHeight = 45;
        if (firstMonth) {
            const header = firstMonth.querySelector('.month-header');
            const weekdays = firstMonth.querySelector('.weekdays');
            if (header && weekdays) {
                headerHeight = header.offsetHeight + 6 + weekdays.offsetHeight + 2;
            }
        }

        const gapCalendar = 8;
        const monthWidth = (availableWidth - gapCalendar * 3) / 4;
        const monthHeight = (availableHeight - gapCalendar * 2) / 3;

        const monthPadding = 6;
        const gapDays = 8;

        const availableDaysWidth = monthWidth - (monthPadding * 2);
        const availableDaysHeight = monthHeight - monthPadding - headerHeight - monthPadding;

        const dayWidth = (availableDaysWidth - gapDays * 6) / 7;
        const dayHeight = (availableDaysHeight - gapDays * 5) / 6;

        if (dayWidth <= 0 || dayHeight <= 0) return;

        const safeDayHeight = dayHeight * 0.95;
        const safeAspectRatio = dayWidth / safeDayHeight;

        document.documentElement.style.setProperty('--day-aspect-ratio', `${safeAspectRatio} / 1`);
    }

    // ═══════════════════════════════════════════════════════════
    // SELECTORES Y MODALES
    // ═══════════════════════════════════════════════════════════

    setupPrioritySelector(containerId, onSelect) {
        const container = document.getElementById(containerId);
        const buttons = container.querySelectorAll('.priority-btn');
        
        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                buttons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                onSelect(btn.dataset.priority);
            });
        });
    }

    setPriorityButtons(containerId, priority) {
        const container = document.getElementById(containerId);
        const buttons = container.querySelectorAll('.priority-btn');
        buttons.forEach(b => {
            b.classList.toggle('active', b.dataset.priority === priority);
        });
    }

    updateColorInfo(modalId, color) {
        const previewId = modalId === 'taskModal' ? 'colorPreview' : 'editColorPreview';
        const valueId = modalId === 'taskModal' ? 'colorValue' : 'editColorValue';
        
        const preview = document.getElementById(previewId);
        const value = document.getElementById(valueId);
        
        if (preview) preview.style.background = color;
        if (value) value.textContent = color.toUpperCase();
    }

    updateColorSelection(modalId, color) {
        const allCircles = document.querySelectorAll(
            `#${modalId} .color-preset, #${modalId} .color-preset-edit, #${modalId} .color-input-circle, #${modalId} .color-custom-swatch`
        );
        allCircles.forEach(c => c.classList.remove('selected'));
        
        const matchingPreset = document.querySelector(
            `#${modalId} .color-preset[data-color="${color}"], #${modalId} .color-preset-edit[data-color="${color}"]`
        );
        
        const matchingCustom = document.querySelector(
            `#${modalId} .color-custom-swatch[data-color="${color}"]`
        );
        
        if (matchingPreset) {
            matchingPreset.classList.add('selected');
        } else if (matchingCustom) {
            matchingCustom.classList.add('selected');
        } else {
            const input = document.querySelector(`#${modalId} .color-input-circle`);
            if (input) input.classList.add('selected');
        }
        
        this.updateColorInfo(modalId, color);
    }

    openNewTaskModal() {
        document.getElementById('taskName').value = '';
        document.getElementById('taskDescription').value = '';
        document.getElementById('taskColor').value = this.defaultTaskColor;
        this.selectedPriority = 'normal';
        this.setPriorityButtons('taskPriority', 'normal');
        this.updateColorSelection('taskModal', this.defaultTaskColor);
        this.openModal('taskModal');
        setTimeout(() => document.getElementById('taskName').focus(), 100);
    }

    saveNewTask() {
        const name = document.getElementById('taskName').value.trim();
        const description = document.getElementById('taskDescription').value.trim();
        const color = document.getElementById('taskColor').value;

        if (!name) {
            alert('Introduce un nombre para la tarea.');
            return;
        }

        const task = {
            id: Date.now(),
            name,
            description,
            color,
            priority: this.selectedPriority,
            dates: [],
            completedDates: []
        };

        this.tasks.push(task);
        saveToStorage('calendar_tasks', this.tasks);
        this.closeModal('taskModal');
        this.renderTasksSidebar();
        
        this.setActiveTask(task.id);
    }

    openEditTaskModal(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        this.editingTaskId = taskId;
        document.getElementById('editTaskName').value = task.name;
        document.getElementById('editTaskDescription').value = task.description || '';
        document.getElementById('editTaskColor').value = task.color;
        this.editSelectedPriority = task.priority || 'normal';
        this.setPriorityButtons('editTaskPriority', this.editSelectedPriority);
        this.updateColorSelection('editTaskModal', task.color);
        this.openModal('editTaskModal');
    }

    saveEditedTask() {
        const name = document.getElementById('editTaskName').value.trim();
        const description = document.getElementById('editTaskDescription').value.trim();
        const color = document.getElementById('editTaskColor').value;

        if (!name) {
            alert('El nombre no puede estar vacío.');
            return;
        }

        const task = this.tasks.find(t => t.id === this.editingTaskId);
        if (!task) return;

        task.name = name;
        task.description = description;
        task.color = color;
        task.priority = this.editSelectedPriority;
        saveToStorage('calendar_tasks', this.tasks);

        this.closeModal('editTaskModal');
        this.renderTasksSidebar();
        this.renderCalendar();
    }

    toggleMenu() {
        const dropdown = document.getElementById('menuDropdown');
        dropdown.classList.toggle('open');
    }

    closeMenu() {
        const dropdown = document.getElementById('menuDropdown');
        dropdown.classList.remove('open');
    }

    handleMenuAction(action) {
        this.closeMenu();
        switch (action) {
            case 'allprogress':
                this.showAllProgress();
                break;
            case 'holiday':
                this.toggleHolidayMode();
                break;
            case 'export':
                this.exportCalendarImage();
                break;
            case 'backup':
                this.openModal('backupModal');
                break;
            case 'help':
                this.openModal('helpModal');
                break;
        }
    }

    openModal(modalId) {
        document.getElementById(modalId).classList.add('active');
    }

    closeModal(modalId) {
        document.getElementById(modalId).classList.remove('active');
    }

    // ═══════════════════════════════════════════════════════════
    // EVENT LISTENERS
    // ═══════════════════════════════════════════════════════════

    setupEventListeners() {
        document.getElementById('prevYear').addEventListener('click', () => {
            this.currentYear--;
            this.updateYearDisplay();
            this.renderCalendar();
        });

        document.getElementById('nextYear').addEventListener('click', () => {
            this.currentYear++;
            this.updateYearDisplay();
            this.renderCalendar();
        });

        document.getElementById('newTaskBtn').addEventListener('click', () => {
            this.openNewTaskModal();
        });

        document.getElementById('sidebarToggleBtn').addEventListener('click', () => {
            this.toggleSidebar();
        });

        document.getElementById('themeToggleBtn').addEventListener('click', () => {
            this.toggleTheme();
        });

        document.getElementById('menuToggleBtn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleMenu();
        });

        document.querySelectorAll('.menu-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                const action = item.dataset.action;
                this.handleMenuAction(action);
            });
        });

        document.addEventListener('click', (e) => {
            const menu = document.getElementById('mainMenu');
            if (!menu.contains(e.target)) {
                this.closeMenu();
            }
        });

        const tasksList = document.getElementById('tasksList');
        tasksList.addEventListener('click', (e) => {
            if (e.target === tasksList) {
                if (this.activeTaskId !== null || this.holidayMode) {
                    this.clearActiveMode();
                }
            }
        });
        
        const tasksSidebar = document.getElementById('tasksSidebar');
        tasksSidebar.addEventListener('click', (e) => {
            if (e.target === tasksSidebar) {
                if (this.activeTaskId !== null || this.holidayMode) {
                    this.clearActiveMode();
                }
            }
        });

        document.getElementById('exportJsonBtn').addEventListener('click', () => {
            this.exportToJsonData();
        });

        document.getElementById('importJsonBtn').addEventListener('click', () => {
            document.getElementById('importJsonInput').click();
        });

        document.getElementById('importJsonInput').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.importFromJsonData(file);
                e.target.value = '';
            }
        });

        document.querySelectorAll('[data-close]').forEach(btn => {
            btn.addEventListener('click', () => {
                this.closeModal(btn.dataset.close);
            });
        });

        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) this.closeModal(modal.id);
            });
        });

        const colorInput = document.getElementById('taskColor');
        colorInput.addEventListener('input', (e) => {
            this.updateColorSelection('taskModal', e.target.value);
        });
        colorInput.addEventListener('change', (e) => {
            this.tryAddCustomColor(e.target.value);
        });
        document.querySelectorAll('#taskModal .color-preset').forEach(preset => {
            preset.addEventListener('click', () => {
                const color = preset.dataset.color;
                colorInput.value = color;
                this.updateColorSelection('taskModal', color);
            });
        });

        const editColorInput = document.getElementById('editTaskColor');
        editColorInput.addEventListener('input', (e) => {
            this.updateColorSelection('editTaskModal', e.target.value);
        });
        editColorInput.addEventListener('change', (e) => {
            this.tryAddCustomColor(e.target.value);
        });
        document.querySelectorAll('#editTaskModal .color-preset-edit').forEach(preset => {
            preset.addEventListener('click', () => {
                const color = preset.dataset.color;
                editColorInput.value = color;
                this.updateColorSelection('editTaskModal', color);
            });
        });

        this.setupPrioritySelector('taskPriority', (p) => {
            this.selectedPriority = p;
        });
        this.setupPrioritySelector('editTaskPriority', (p) => {
            this.editSelectedPriority = p;
        });

        document.getElementById('saveTaskBtn').addEventListener('click', () => this.saveNewTask());
        document.getElementById('saveEditTaskBtn').addEventListener('click', () => this.saveEditedTask());

        document.getElementById('taskName').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.saveNewTask();
        });
        document.getElementById('editTaskName').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.saveEditedTask();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const anyModalOpen = document.querySelector('.modal.active');
                if (!anyModalOpen && (this.activeTaskId !== null || this.holidayMode)) {
                    this.clearActiveMode();
                }
                this.closeMenu();
            }
        });

        document.addEventListener('click', (e) => {
            if (!this.holidayMode) return;
            const anyModalOpen = document.querySelector('.modal.active');
            if (anyModalOpen) return;
            const dayElement = e.target.closest('.day');
            if (dayElement) return;
            const calendar = document.querySelector('.calendar-wrapper');
            if (calendar && calendar.contains(e.target)) return;
            const header = document.querySelector('header');
            const sidebar = document.querySelector('.tasks-sidebar');
            const statusBar = document.querySelector('.status-bar');
            if (header && header.contains(e.target)) return;
            if (sidebar && sidebar.contains(e.target)) return;
            if (statusBar && statusBar.contains(e.target)) return;
            this.toggleHolidayMode();
        });

        window.addEventListener('resize', () => {
            this.recalculateDayAspectRatio();
        });
        
        requestAnimationFrame(() => this.recalculateDayAspectRatio());
    }
}