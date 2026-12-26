import {
    getContrastColor,
    sortTasksByPriority,
    getTaskStatus,
    MONTH_NAMES,
    WEEK_DAYS,
    saveDirHandle,
    restoreDirHandle,
    roundRect
} from './utils.js';

async function pickAndSaveNewDir(app, blob, fileName) {
    const fileHandle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [{ description: 'Imagen', accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] } }]
    });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    try {
        const parentHandle = await fileHandle.getDirectoryHandle();
        const savedHandle = await saveDirHandle(parentHandle);
        if (savedHandle) app.dirHandle = savedHandle;
    } catch (e) { console.warn('No se pudo obtener el handle de la carpeta padre'); }
    showExportNotification(`✓ Imagen guardada`);
}

async function saveToDirHandle(dirHandle, blob, fileName) {
    const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
}

function fallbackDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
}

export function showExportNotification(message) {
    const notif = document.createElement('div');
    notif.textContent = message;
    notif.style.cssText = `position: fixed; bottom: 60px; right: 20px; background: var(--card-bg); color: var(--text); padding: 12px 20px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); border-left: 4px solid var(--success); z-index: 10000; font-size: 14px; font-weight: 500;`;
    document.body.appendChild(notif);
    setTimeout(() => {
        notif.style.opacity = '0';
        notif.style.transition = 'opacity 0.3s';
        setTimeout(() => notif.remove(), 300);
    }, 3000);
}

export function exportToJson(app) {
    const data = { version: '1.2', exportDate: new Date().toISOString(), tasks: app.tasks, holidays: app.holidays, theme: app.theme };
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calendario-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showExportNotification('✓ Datos exportados correctamente');
}

export function importFromJson(app, file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (!data.tasks || !Array.isArray(data.tasks)) throw new Error('Formato de archivo inválido');
            if (!confirm('¿Importar datos? Esto reemplazará todas tus tareas, festivos y configuración actuales.')) return;
            app.tasks = data.tasks;
            app.holidays = data.holidays || [];
            app.theme = data.theme || 'light';
            app.saveToStorage('calendar_tasks', app.tasks);
            app.saveToStorage('calendar_holidays', app.holidays);
            app.saveToStorage('calendar_theme', app.theme);
            app.applyTheme();
            app.renderCalendar();
            app.renderTasksSidebar();
            app.updateStatusBar();
            app.closeModal('backupModal');
            showExportNotification('✓ Datos importados correctamente');
        } catch (error) { alert('Error al importar: ' + error.message); }
    };
    reader.readAsText(file);
}

function getColorPalette(themeMode, appTheme) {
    const effectiveTheme = themeMode === 'auto' ? appTheme : themeMode;

    if (effectiveTheme === 'print') {
        return {
            bgColor: '#ffffff',
            cardBg: '#ffffff',
            textColor: '#000000',
            textLight: '#333333',
            dayBg: '#ffffff',
            borderColor: '#999999',
            isDark: false
        };
    } else if (effectiveTheme === 'dark') {
        return {
            bgColor: '#0f172a',
            cardBg: '#1e293b',
            textColor: '#f1f5f9',
            textLight: '#94a3b8',
            dayBg: '#334155',
            borderColor: '#334155',
            isDark: true
        };
    } else {
        return {
            bgColor: '#f8fafc',
            cardBg: '#ffffff',
            textColor: '#1e293b',
            textLight: '#64748b',
            dayBg: '#f1f5f9',
            borderColor: '#e2e8f0',
            isDark: false
        };
    }
}

function calculateDimensions(options) {
    const scales = { small: 1, medium: 2, large: 4 };
    const scale = scales[options.size] || 2;
    const baseWidth = 1200;
    const baseHeight = 900;
    const isHorizontal = options.orientation !== 'vertical';
    const width = (isHorizontal ? baseWidth : baseHeight) * scale;
    const height = (isHorizontal ? baseHeight : baseWidth) * scale;
    return { width, height };
}

function estimateFileSize(options) {
    const { width, height } = calculateDimensions(options);
    const pixels = width * height;
    let bytesPerPixel;
    if (options.format === 'png') bytesPerPixel = 0.35;
    else if (options.format === 'jpeg') bytesPerPixel = 0.10;
    else bytesPerPixel = 0.15;
    
    const bytes = pixels * bytesPerPixel;
    if (bytes < 1024 * 1024) {
        return `~${Math.round(bytes / 1024)} KB`;
    }
    return `~${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function generateCalendarBlob(app, options = {}) {
    const { 
        format = 'png', 
        size = 'medium', 
        orientation = 'horizontal',
        themeMode = 'auto',
        includeTitle = true,
        customTitle = '',
        titleIcon = '',
        includeLegend = true
    } = options;

    const scales = { small: 1, medium: 2, large: 4 };
    const scale = scales[size] || 2;

    const baseWidth = 1200;
    const baseHeight = 900;
    const isHorizontal = orientation !== 'vertical';

    const width = isHorizontal ? baseWidth : baseHeight;
    const height = isHorizontal ? baseHeight : baseWidth;

    const palette = getColorPalette(themeMode, app.theme);

    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);

        const { bgColor, cardBg, textColor, textLight, dayBg, borderColor } = palette;

        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, width, height);

        const titleHeight = includeTitle ? (isHorizontal ? 80 : 60) : 20;
        const legendHeight = includeLegend && app.tasks.length > 0 ? (isHorizontal ? 80 : 100) : 20;
        
        const padding = isHorizontal ? 40 : 30;
        const gridX = padding;
        const gridY = titleHeight;
        const gridWidth = width - padding * 2;
        const gridHeight = height - titleHeight - legendHeight - (isHorizontal ? 20 : 15);

        if (includeTitle) {
            ctx.fillStyle = textColor;
            const titleFontSize = isHorizontal ? 48 : 36;
            ctx.font = `bold ${titleFontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
            ctx.textAlign = 'center';
            
            let titleText = customTitle && customTitle.trim() 
                ? customTitle.trim() 
                : `Calendario ${app.currentYear}`;
            
            if (titleIcon) {
                titleText = `${titleIcon} ${titleText}`;
            }
            
            ctx.fillText(titleText, width / 2, isHorizontal ? 55 : 42);
        }

        const cols = isHorizontal ? 4 : 3;
        const rows = isHorizontal ? 3 : 4;
        const cellWidth = gridWidth / cols;
        const cellHeight = gridHeight / rows;
        const cellPadding = isHorizontal ? 10 : 8;

        for (let month = 0; month < 12; month++) {
            const col = month % cols;
            const row = Math.floor(month / cols);
            const x = gridX + col * cellWidth + cellPadding;
            const y = gridY + row * cellHeight + cellPadding;
            const w = cellWidth - cellPadding * 2;
            const h = cellHeight - cellPadding * 2;
            drawMonthOnCanvas(app, ctx, month, x, y, w, h, cardBg, textColor, textLight, dayBg, borderColor);
        }

        if (includeLegend && app.tasks.length > 0) {
            drawLegend(ctx, app.tasks, width, height - legendHeight + 10, legendHeight - 20, textColor, textLight, isHorizontal);
        }

        let mimeType = 'image/png';
        let quality = undefined;
        if (format === 'jpeg') { mimeType = 'image/jpeg'; quality = 0.92; }
        else if (format === 'webp') { mimeType = 'image/webp'; quality = 0.92; }

        canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    });
}

function drawMonthOnCanvas(app, ctx, month, x, y, w, h, cardBg, textColor, textLight, dayBg, borderColor) {
    ctx.fillStyle = cardBg;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 8);
    ctx.stroke();

    ctx.fillStyle = textColor;
    const monthFontSize = Math.max(14, Math.min(20, w / 22));
    ctx.font = `bold ${monthFontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(MONTH_NAMES[month], x + w / 2, y + 25);

    const weekdaysY = y + 45;
    const startX = x + 10;
    const availableWidth = w - 20;
    const dayWidth = availableWidth / 7;

    ctx.fillStyle = textLight;
    const weekdayFontSize = Math.max(9, Math.min(11, dayWidth / 4));
    ctx.font = `bold ${weekdayFontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
    WEEK_DAYS.forEach((day, i) => { ctx.fillText(day, startX + i * dayWidth + dayWidth / 2, weekdaysY); });

    const firstDay = new Date(app.currentYear, month, 1);
    const lastDay = new Date(app.currentYear, month + 1, 0);
    const startDayOfWeek = (firstDay.getDay() + 6) % 7;
    const daysStartY = weekdaysY + 12;
    const rowHeight = (h - 80) / 6;
    const dayHeight = Math.min(rowHeight - 4, dayWidth / 1.5);
    const dayW = dayHeight * 1.5;
    const dayRadius = 4;

    for (let day = 1; day <= lastDay.getDate(); day++) {
        const index = startDayOfWeek + day - 1;
        const col = index % 7;
        const row = Math.floor(index / 7);
        const cellCenterX = startX + col * dayWidth + dayWidth / 2;
        const cellCenterY = daysStartY + row * rowHeight + rowHeight / 2;
        const dx = cellCenterX - dayW / 2;
        const dy = cellCenterY - dayHeight / 2;
        const dateStr = `${app.currentYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayTasks = app.tasks.filter(task => task.dates.includes(dateStr));
        const isHoliday = app.holidays.includes(dateStr);

        if (dayTasks.length > 0) {
            const sortedTasks = sortTasksByPriority(dayTasks);
            if (sortedTasks.length === 1) {
                ctx.fillStyle = sortedTasks[0].color;
                roundRect(ctx, dx, dy, dayW, dayHeight, dayRadius);
                ctx.fill();
            } else {
                ctx.save();
                roundRect(ctx, dx, dy, dayW, dayHeight, dayRadius);
                ctx.clip();
                const stripeWidth = dayW / sortedTasks.length;
                sortedTasks.forEach((task, i) => { ctx.fillStyle = task.color; ctx.fillRect(dx + i * stripeWidth, dy, stripeWidth + 1, dayHeight); });
                ctx.restore();
            }

            const completedCount = dayTasks.filter(task => getTaskStatus(task, dateStr) === 'completed').length;
            const expiredCount = dayTasks.filter(task => getTaskStatus(task, dateStr) === 'expired').length;
            const totalAccounted = completedCount + expiredCount;

            if (totalAccounted > 0) {
                const badgeSize = 10;
                const badgeX = dx + dayW - badgeSize - 2;
                const badgeY = dy + 2;
                if (totalAccounted === dayTasks.length) {
                    if (expiredCount === dayTasks.length) {
                        ctx.fillStyle = '#ef4444';
                        ctx.beginPath(); ctx.arc(badgeX + badgeSize / 2, badgeY + badgeSize / 2, badgeSize / 2, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 9px -apple-system, BlinkMacSystemFont, sans-serif'; ctx.textAlign = 'center';
                        ctx.fillText('⚠', badgeX + badgeSize / 2, badgeY + badgeSize - 2);
                    } else if (completedCount === dayTasks.length) {
                        const badgeColor = sortedTasks[0].color;
                        const badgeTextColor = getContrastColor(badgeColor);
                        ctx.fillStyle = badgeColor;
                        ctx.beginPath(); ctx.arc(badgeX + badgeSize / 2, badgeY + badgeSize / 2, badgeSize / 2, 0, Math.PI * 2); ctx.fill();
                        ctx.strokeStyle = badgeTextColor; ctx.lineWidth = 1.5;
                        ctx.beginPath(); ctx.moveTo(badgeX + 2, badgeY + badgeSize / 2); ctx.lineTo(badgeX + badgeSize / 2 - 1, badgeY + badgeSize - 3); ctx.lineTo(badgeX + badgeSize - 2, badgeY + 3); ctx.stroke();
                    } else {
                        ctx.fillStyle = 'rgba(245, 158, 11, 0.95)';
                        roundRect(ctx, badgeX, badgeY, badgeSize + 4, badgeSize, 3); ctx.fill();
                        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 8px -apple-system, BlinkMacSystemFont, sans-serif'; ctx.textAlign = 'center';
                        ctx.fillText(`${completedCount}/${dayTasks.length}`, badgeX + (badgeSize + 4) / 2, badgeY + badgeSize - 2);
                    }
                } else {
                    ctx.fillStyle = 'rgba(245, 158, 11, 0.95)';
                    roundRect(ctx, badgeX, badgeY, badgeSize + 4, badgeSize, 3); ctx.fill();
                    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 8px -apple-system, BlinkMacSystemFont, sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText(`${totalAccounted}/${dayTasks.length}`, badgeX + (badgeSize + 4) / 2, badgeY + badgeSize - 2);
                }
            }
            ctx.fillStyle = isHoliday ? '#ef4444' : getContrastColor(sortedTasks[0].color);
        } else {
            ctx.fillStyle = dayBg;
            roundRect(ctx, dx, dy, dayW, dayHeight, dayRadius);
            ctx.fill();
            ctx.fillStyle = textColor;
        }
        const dayNumFontSize = Math.max(10, Math.min(12, dayWidth / 3.5));
        ctx.font = `bold ${dayNumFontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(day.toString(), cellCenterX, cellCenterY + 4);
    }
}

function drawLegend(ctx, tasks, x, y, maxWidth, maxHeight, textColor, textLight, isHorizontal) {
    const sorted = sortTasksByPriority([...tasks]);
    
    ctx.fillStyle = textLight;
    ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LEYENDA:', x + 20, y + 12);

    const itemWidth = isHorizontal ? Math.min(180, (maxWidth - 40) / Math.min(sorted.length, 6)) : (maxWidth - 40) / 2;
    const itemsPerRow = isHorizontal ? Math.floor((maxWidth - 40) / itemWidth) : 2;
    const rows = Math.ceil(sorted.length / itemsPerRow);
    const rowHeight = maxHeight / Math.max(rows, 1);

    sorted.forEach((task, index) => {
        const col = index % itemsPerRow;
        const row = Math.floor(index / itemsPerRow);
        const itemX = x + 20 + col * itemWidth;
        const itemY = y + 25 + row * rowHeight;

        ctx.fillStyle = task.color;
        ctx.beginPath();
        ctx.arc(itemX + 6, itemY + 6, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = textColor;
        ctx.font = '500 11px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'left';
        const name = task.name.length > 18 ? task.name.substring(0, 17) + '…' : task.name;
        ctx.fillText(name, itemX + 18, itemY + 10);
    });
}

let currentPreviewUrl = null;

export async function openExportModal(app) {
    const modal = document.getElementById('exportModal');
    const previewContainer = document.getElementById('exportPreviewContainer');
    const previewImg = document.getElementById('exportPreviewImage');
    const loading = document.getElementById('exportLoading');
    const folderPath = document.getElementById('exportFolderPath');
    const saveBtn = document.getElementById('exportSaveBtn');
    const changeFolderBtn = document.getElementById('exportChangeFolderBtn');
    const closeBtn = modal.querySelector('[data-close="exportModal"]');

    const formatPills = document.getElementById('exportFormatPills');
    const sizePills = document.getElementById('exportSizePills');
    const orientationPills = document.getElementById('exportOrientationPills');
    const themePills = document.getElementById('exportThemePills');
    const includeTitleCheck = document.getElementById('exportIncludeTitle');
    const customTitleInput = document.getElementById('exportCustomTitle');
    const includeLegendCheck = document.getElementById('exportIncludeLegend');
    const dimensionsEl = document.getElementById('exportDimensions');
    const fileSizeEl = document.getElementById('exportFileSize');
    const iconList = document.getElementById('exportIconList');

    if (!modal) return;

    if (currentPreviewUrl) { URL.revokeObjectURL(currentPreviewUrl); currentPreviewUrl = null; }

    let currentOptions = { 
        format: 'png', 
        size: 'medium', 
        orientation: 'horizontal',
        themeMode: 'auto',
        includeTitle: true,
        customTitle: '',
        titleIcon: '📅',
        includeLegend: true
    };

    previewImg.style.display = 'none';
    loading.style.display = 'block';
    loading.textContent = '⏳ Generando...';
    saveBtn.disabled = true;
    saveBtn.textContent = '💾 Guardar imagen';
    previewContainer.classList.remove('vertical');
    includeTitleCheck.checked = true;
    includeLegendCheck.checked = true;
    customTitleInput.value = '';
    customTitleInput.disabled = false;

    if (app.dirHandle) {
        folderPath.textContent = app.dirHandle.name;
        folderPath.style.color = 'var(--success)';
        saveBtn.disabled = false;
    } else {
        folderPath.textContent = 'No seleccionada';
        folderPath.style.color = 'var(--text-light)';
    }

    resetPills(formatPills, 'format', 'png');
    resetPills(sizePills, 'size', 'medium');
    resetPills(orientationPills, 'orientation', 'horizontal');
    resetPills(themePills, 'theme', 'auto');

    const iconBtns = iconList.querySelectorAll('.export-icon-btn');
    iconBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.icon === currentOptions.titleIcon);
    });

    app.openModal('exportModal');

    const closeHandler = () => {
        if (currentPreviewUrl) { URL.revokeObjectURL(currentPreviewUrl); currentPreviewUrl = null; }
    };
    closeBtn.addEventListener('click', closeHandler, { once: true });

    function updateDimensionsInfo() {
        const { width, height } = calculateDimensions(currentOptions);
        dimensionsEl.textContent = `${width} × ${height} px`;
        fileSizeEl.textContent = estimateFileSize(currentOptions);
    }

    async function regeneratePreview() {
        previewImg.style.display = 'none';
        loading.style.display = 'block';
        loading.textContent = '⏳ Actualizando...';

        try {
            const previewBlob = await generateCalendarBlob(app, {
                format: 'png',
                size: 'small',
                orientation: currentOptions.orientation,
                themeMode: currentOptions.themeMode,
                includeTitle: currentOptions.includeTitle,
                customTitle: currentOptions.customTitle,
                titleIcon: currentOptions.titleIcon,
                includeLegend: currentOptions.includeLegend
            });
            if (currentPreviewUrl) URL.revokeObjectURL(currentPreviewUrl);
            currentPreviewUrl = URL.createObjectURL(previewBlob);
            previewImg.src = currentPreviewUrl;
            previewImg.style.display = 'block';
            loading.style.display = 'none';

            if (currentOptions.orientation === 'vertical') {
                previewContainer.classList.add('vertical');
            } else {
                previewContainer.classList.remove('vertical');
            }
        } catch (error) {
            console.error('Error al generar preview:', error);
            loading.textContent = '❌ Error al generar la vista previa';
        }

        updateDimensionsInfo();
    }

    await regeneratePreview();

    setupPillsListener(formatPills, 'format', (value) => {
        currentOptions.format = value;
        updateDimensionsInfo();
    });

    setupPillsListener(sizePills, 'size', (value) => {
        currentOptions.size = value;
        updateDimensionsInfo();
    });

    setupPillsListener(orientationPills, 'orientation', async (value) => {
        currentOptions.orientation = value;
        await regeneratePreview();
    });

    setupPillsListener(themePills, 'theme', async (value) => {
        currentOptions.themeMode = value;
        await regeneratePreview();
    });

    includeTitleCheck.addEventListener('change', async () => {
        currentOptions.includeTitle = includeTitleCheck.checked;
        customTitleInput.disabled = !includeTitleCheck.checked;
        iconList.style.opacity = includeTitleCheck.checked ? '1' : '0.5';
        iconList.style.pointerEvents = includeTitleCheck.checked ? 'auto' : 'none';
        await regeneratePreview();
    });

    let titleDebounceTimer = null;
    customTitleInput.addEventListener('input', () => {
        currentOptions.customTitle = customTitleInput.value;
        if (titleDebounceTimer) clearTimeout(titleDebounceTimer);
        titleDebounceTimer = setTimeout(async () => {
            await regeneratePreview();
        }, 400);
    });

    iconBtns.forEach(btn => {
        btn.addEventListener('click', async () => {
            iconBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentOptions.titleIcon = btn.dataset.icon;
            await regeneratePreview();
        });
    });

    includeLegendCheck.addEventListener('change', async () => {
        currentOptions.includeLegend = includeLegendCheck.checked;
        await regeneratePreview();
    });

    saveBtn.onclick = async () => {
        saveBtn.disabled = true;
        saveBtn.textContent = '⏳ Generando imagen...';

        try {
            const blob = await generateCalendarBlob(app, currentOptions);
            const ext = currentOptions.format === 'jpeg' ? 'jpg' : currentOptions.format;
            const fileName = `calendario-${app.currentYear}.${ext}`;

            saveBtn.textContent = '⏳ Guardando...';

            if (app.dirHandle && 'showSaveFilePicker' in window) {
                await saveToDirHandle(app.dirHandle, blob, fileName);
                showExportNotification(`✓ Guardado en: ${app.dirHandle.name}`);
            } else {
                await pickAndSaveNewDir(app, blob, fileName);
            }
        } catch (e) {
            if (e.name !== 'AbortError') {
                console.error('Error al guardar:', e);
                showExportNotification('❌ Error al guardar la imagen');
            }
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = '💾 Guardar imagen';
            app.closeModal('exportModal');
            closeHandler();
        }
    };

    changeFolderBtn.onclick = async () => {
        if ('showDirectoryPicker' in window) {
            try {
                const newDirHandle = await window.showDirectoryPicker();
                app.dirHandle = newDirHandle;
                folderPath.textContent = newDirHandle.name;
                folderPath.style.color = 'var(--success)';
                saveBtn.disabled = false;
                showExportNotification('✓ Carpeta actualizada');
            } catch (e) {
                if (e.name !== 'AbortError') console.error('Error al cambiar carpeta:', e);
            }
        } else {
            alert('Tu navegador no soporta la selección de carpetas.');
        }
    };
}

function setupPillsListener(container, dataAttr, callback) {
    const pills = container.querySelectorAll('.export-pill');
    pills.forEach(pill => {
        pill.addEventListener('click', () => {
            pills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            callback(pill.dataset[dataAttr]);
        });
    });
}

function resetPills(container, dataAttr, defaultValue) {
    const pills = container.querySelectorAll('.export-pill');
    pills.forEach(pill => {
        pill.classList.toggle('active', pill.dataset[dataAttr] === defaultValue);
    });
}