/* ═══════════════════════════════════════════════════════════════
   EXPORT: Funciones de exportación e importación
   - Exportar calendario como imagen PNG
   - Exportar/importar datos como JSON
   - Gestión de carpetas con File System Access API
   - Notificaciones visuales
   ═══════════════════════════════════════════════════════════════ */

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

// ═══════════════════════════════════════════════════════════════
// EXPORTAR IMAGEN PNG
// ═══════════════════════════════════════════════════════════════

export async function exportCalendarImage(app) {
    const blob = await generateCalendarBlob(app);
    const fileName = `calendario-${app.currentYear}.png`;

    if ('showSaveFilePicker' in window) {
        try {
            if (app.dirHandle) {
                try {
                    const permission = await app.dirHandle.queryPermission({ mode: 'readwrite' });
                    if (permission !== 'granted') {
                        const req = await app.dirHandle.requestPermission({ mode: 'readwrite' });
                        if (req !== 'granted') {
                            await pickAndSaveNewDir(app, blob, fileName);
                            return;
                        }
                    }
                    await saveToDirHandle(app.dirHandle, blob, fileName);
                    showExportNotification(`✓ Guardado en la carpeta recordada`);
                    return;
                } catch (e) {
                    console.warn('Error al usar carpeta guardada, pidiendo nueva:', e);
                }
            }
            await pickAndSaveNewDir(app, blob, fileName);
            return;
        } catch (e) {
            if (e.name === 'AbortError') return;
            console.error('Error al exportar:', e);
            fallbackDownload(blob, fileName);
        }
    } else {
        fallbackDownload(blob, fileName);
        showExportNotification('⚠ Imagen descargada. Tu navegador no permite elegir carpeta automáticamente.');
    }
}

async function pickAndSaveNewDir(app, blob, fileName) {
    const fileHandle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [{
            description: 'Imagen PNG',
            accept: { 'image/png': ['.png'] }
        }]
    });

    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();

    try {
        const parentHandle = await fileHandle.getDirectoryHandle();
        const savedHandle = await saveDirHandle(parentHandle);
        if (savedHandle) {
            app.dirHandle = savedHandle;
        }
    } catch (e) {
        console.warn('No se pudo obtener el handle de la carpeta padre');
    }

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
    notif.style.cssText = `
        position: fixed;
        bottom: 60px;
        right: 20px;
        background: var(--card-bg);
        color: var(--text);
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        border-left: 4px solid var(--success);
        z-index: 10000;
        font-size: 14px;
        font-weight: 500;
    `;
    document.body.appendChild(notif);
    setTimeout(() => {
        notif.style.opacity = '0';
        notif.style.transition = 'opacity 0.3s';
        setTimeout(() => notif.remove(), 300);
    }, 3000);
}

// ═══════════════════════════════════════════════════════════════
// EXPORTAR/IMPORTAR JSON
// ═══════════════════════════════════════════════════════════════

export function exportToJson(app) {
    const data = {
        version: '1.2',
        exportDate: new Date().toISOString(),
        tasks: app.tasks,
        holidays: app.holidays,
        theme: app.theme
    };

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
            
            if (!data.tasks || !Array.isArray(data.tasks)) {
                throw new Error('Formato de archivo inválido');
            }

            if (!confirm('¿Importar datos? Esto reemplazará todas tus tareas, festivos y configuración actuales.')) {
                return;
            }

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
        } catch (error) {
            alert('Error al importar: ' + error.message);
        }
    };
    reader.readAsText(file);
}

// ═══════════════════════════════════════════════════════════════
// GENERACIÓN DE IMAGEN (CANVAS)
// ═══════════════════════════════════════════════════════════════

async function generateCalendarBlob(app) {
    return new Promise((resolve) => {
        const scale = 2;
        const width = 2400;
        const height = 1800;
        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);

        const isDark = app.theme === 'dark';
        const bgColor = isDark ? '#0f172a' : '#f8fafc';
        const cardBg = isDark ? '#1e293b' : '#ffffff';
        const textColor = isDark ? '#f1f5f9' : '#1e293b';
        const textLight = isDark ? '#94a3b8' : '#64748b';
        const dayBg = isDark ? '#334155' : '#f1f5f9';
        const borderColor = isDark ? '#334155' : '#e2e8f0';

        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = textColor;
        ctx.font = 'bold 48px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`📅 Calendario ${app.currentYear}`, width / 2, 60);

        const gridX = 40;
        const gridY = 100;
        const gridWidth = width - 80;
        const gridHeight = height - 140;
        const cellWidth = gridWidth / 4;
        const cellHeight = gridHeight / 3;
        const cellPadding = 10;

        for (let month = 0; month < 12; month++) {
            const col = month % 4;
            const row = Math.floor(month / 4);
            const x = gridX + col * cellWidth + cellPadding;
            const y = gridY + row * cellHeight + cellPadding;
            const w = cellWidth - cellPadding * 2;
            const h = cellHeight - cellPadding * 2;

            drawMonthOnCanvas(app, ctx, month, x, y, w, h, cardBg, textColor, textLight, dayBg, borderColor);
        }

        canvas.toBlob((blob) => resolve(blob), 'image/png');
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
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(MONTH_NAMES[month], x + w / 2, y + 25);

    const weekdaysY = y + 45;
    const startX = x + 10;
    const availableWidth = w - 20;
    const dayWidth = availableWidth / 7;

    ctx.fillStyle = textLight;
    ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, sans-serif';
    WEEK_DAYS.forEach((day, i) => {
        ctx.fillText(day, startX + i * dayWidth + dayWidth / 2, weekdaysY);
    });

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
                sortedTasks.forEach((task, i) => {
                    ctx.fillStyle = task.color;
                    ctx.fillRect(dx + i * stripeWidth, dy, stripeWidth + 1, dayHeight);
                });
                ctx.restore();
            }

            const completedCount = dayTasks.filter(task => 
                getTaskStatus(task, dateStr) === 'completed'
            ).length;
            const expiredCount = dayTasks.filter(task => 
                getTaskStatus(task, dateStr) === 'expired'
            ).length;
            const totalAccounted = completedCount + expiredCount;

            if (totalAccounted > 0) {
                const badgeSize = 10;
                const badgeX = dx + dayW - badgeSize - 2;
                const badgeY = dy + 2;

                if (totalAccounted === dayTasks.length) {
                    if (expiredCount === dayTasks.length) {
                        ctx.fillStyle = '#ef4444';
                        ctx.beginPath();
                        ctx.arc(badgeX + badgeSize / 2, badgeY + badgeSize / 2, badgeSize / 2, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.fillStyle = '#ffffff';
                        ctx.font = 'bold 9px -apple-system, BlinkMacSystemFont, sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('⚠', badgeX + badgeSize / 2, badgeY + badgeSize - 2);
                    } else if (completedCount === dayTasks.length) {
                        const badgeColor = sortedTasks[0].color;
                        const badgeTextColor = getContrastColor(badgeColor);
                        ctx.fillStyle = badgeColor;
                        ctx.beginPath();
                        ctx.arc(badgeX + badgeSize / 2, badgeY + badgeSize / 2, badgeSize / 2, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = badgeTextColor;
                        ctx.lineWidth = 1.5;
                        ctx.beginPath();
                        ctx.moveTo(badgeX + 2, badgeY + badgeSize / 2);
                        ctx.lineTo(badgeX + badgeSize / 2 - 1, badgeY + badgeSize - 3);
                        ctx.lineTo(badgeX + badgeSize - 2, badgeY + 3);
                        ctx.stroke();
                    } else {
                        ctx.fillStyle = 'rgba(245, 158, 11, 0.95)';
                        roundRect(ctx, badgeX, badgeY, badgeSize + 4, badgeSize, 3);
                        ctx.fill();
                        ctx.fillStyle = '#ffffff';
                        ctx.font = 'bold 8px -apple-system, BlinkMacSystemFont, sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText(`${completedCount}/${dayTasks.length}`, badgeX + (badgeSize + 4) / 2, badgeY + badgeSize - 2);
                    }
                } else {
                    ctx.fillStyle = 'rgba(245, 158, 11, 0.95)';
                    roundRect(ctx, badgeX, badgeY, badgeSize + 4, badgeSize, 3);
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 8px -apple-system, BlinkMacSystemFont, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(`${totalAccounted}/${dayTasks.length}`, badgeX + (badgeSize + 4) / 2, badgeY + badgeSize - 2);
                }
            }

            if (isHoliday) {
                ctx.fillStyle = '#ef4444';
            } else {
                ctx.fillStyle = getContrastColor(sortedTasks[0].color);
            }
        } else {
            ctx.fillStyle = dayBg;
            roundRect(ctx, dx, dy, dayW, dayHeight, dayRadius);
            ctx.fill();
            ctx.fillStyle = textColor;
        }

        ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(day.toString(), cellCenterX, cellCenterY + 4);
    }
}

// ═══════════════════════════════════════════════════════════════
// MODAL DE EXPORTACIÓN CON VISTA PREVIA (NUEVO)
// ═══════════════════════════════════════════════════════════════

let currentPreviewUrl = null;

export async function openExportModal(app) {
    const modal = document.getElementById('exportModal');
    const previewImg = document.getElementById('exportPreviewImage');
    const loading = document.getElementById('exportLoading');
    const yearInfo = document.getElementById('exportYearInfo');
    const folderPath = document.getElementById('exportFolderPath');
    const saveBtn = document.getElementById('exportSaveBtn');
    const changeFolderBtn = document.getElementById('exportChangeFolderBtn');
    const closeBtn = modal.querySelector('[data-close="exportModal"]');

    if (!modal) return;

    if (currentPreviewUrl) {
        URL.revokeObjectURL(currentPreviewUrl);
        currentPreviewUrl = null;
    }

    previewImg.style.display = 'none';
    loading.style.display = 'block';
    saveBtn.disabled = true;
    saveBtn.textContent = '💾 Guardar imagen';
    yearInfo.textContent = app.currentYear;
    
    if (app.dirHandle) {
        folderPath.textContent = 'Carpeta recordada activa';
        folderPath.style.color = 'var(--success)';
    } else {
        folderPath.textContent = 'Carpeta no seleccionada (descarga por defecto)';
        folderPath.style.color = 'var(--text-light)';
    }

    app.openModal('exportModal');

    const closeHandler = () => {
        if (currentPreviewUrl) {
            URL.revokeObjectURL(currentPreviewUrl);
            currentPreviewUrl = null;
        }
    };
    closeBtn.addEventListener('click', closeHandler, { once: true });

    try {
        const blob = await generateCalendarBlob(app);
        currentPreviewUrl = URL.createObjectURL(blob);
        
        previewImg.src = currentPreviewUrl;
        previewImg.style.display = 'block';
        loading.style.display = 'none';
        saveBtn.disabled = false;

        saveBtn.onclick = async () => {
            saveBtn.disabled = true;
            saveBtn.textContent = '⏳ Guardando...';
            const fileName = `calendario-${app.currentYear}.png`;
            
            try {
                if (app.dirHandle && 'showSaveFilePicker' in window) {
                    try {
                        const permission = await app.dirHandle.queryPermission({ mode: 'readwrite' });
                        if (permission !== 'granted') {
                            const req = await app.dirHandle.requestPermission({ mode: 'readwrite' });
                            if (req !== 'granted') throw new Error('Permiso denegado');
                        }
                        await saveToDirHandle(app.dirHandle, blob, fileName);
                        showExportNotification(`✓ Guardado en la carpeta recordada`);
                    } catch (e) {
                        console.warn('Error con carpeta guardada, pidiendo nueva:', e);
                        await pickAndSaveNewDir(app, blob, fileName);
                    }
                } else if ('showSaveFilePicker' in window) {
                    await pickAndSaveNewDir(app, blob, fileName);
                } else {
                    fallbackDownload(blob, fileName);
                    showExportNotification('✓ Imagen descargada');
                }
            } catch (e) {
                if (e.name !== 'AbortError') {
                    console.error('Error al guardar:', e);
                    fallbackDownload(blob, fileName);
                }
            } finally {
                saveBtn.disabled = false;
                saveBtn.textContent = '💾 Guardar imagen';
                app.closeModal('exportModal');
                closeHandler();
            }
        };

        changeFolderBtn.onclick = async () => {
            if ('showSaveFilePicker' in window) {
                try {
                    const fileName = `calendario-${app.currentYear}.png`;
                    await pickAndSaveNewDir(app, blob, fileName);
                    folderPath.textContent = 'Nueva carpeta recordada';
                    folderPath.style.color = 'var(--success)';
                } catch (e) {
                    if (e.name !== 'AbortError') console.error('Error al cambiar carpeta:', e);
                }
            } else {
                alert('Tu navegador no soporta la selección de carpetas.');
            }
        };

    } catch (error) {
        console.error('Error al generar la imagen:', error);
        loading.textContent = '❌ Error al generar la vista previa';
    }
}