import {
    getContrastColor,
    sortTasksByPriority,
    getTaskStatus,
    MONTH_NAMES,
    WEEK_DAYS,
    roundRect
} from './utils.js';

// ═══════════════════════════════════════════════════════════════
// FUNCIONES AUXILIARES DE GUARDADO E IMPRESIÓN
// ═══════════════════════════════════════════════════════════════

function downloadImage(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
}

function printImage(blob) {
    const url = URL.createObjectURL(blob);
    const printWindow = window.open('', '_blank');
    
    if (!printWindow) {
        showExportNotification('⚠ Permite las ventanas emergentes para imprimir');
        return;
    }
    
    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Imprimir calendario</title>
            <style>
                @page { margin: 0; size: auto; }
                * { box-sizing: border-box; }
                body { 
                    margin: 0; 
                    display: flex; 
                    justify-content: center; 
                    align-items: center; 
                    min-height: 100vh; 
                    background: #f0f0f0;
                    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
                }
                img { 
                    max-width: 100%; 
                    max-height: 100vh; 
                    box-shadow: 0 4px 20px rgba(0,0,0,0.2);
                }
                .print-hint {
                    position: fixed;
                    top: 20px;
                    left: 50%;
                    transform: translateX(-50%);
                    background: rgba(0,0,0,0.8);
                    color: white;
                    padding: 10px 20px;
                    border-radius: 8px;
                    font-size: 13px;
                    z-index: 1000;
                }
                @media print {
                    body { background: white; }
                    img { max-width: 100%; max-height: 100vh; box-shadow: none; }
                    .print-hint { display: none; }
                }
            </style>
        </head>
        <body>
            <div class="print-hint">El diálogo de impresión aparecerá automáticamente...</div>
            <img src="${url}" onload="setTimeout(() => window.print(), 300);">
        </body>
        </html>
    `);
    printWindow.document.close();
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

// ═══════════════════════════════════════════════════════════════
// EXPORTAR/IMPORTAR JSON
// ═══════════════════════════════════════════════════════════════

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
            
            // Guardar directamente en localStorage
            localStorage.setItem('calendar_tasks', JSON.stringify(app.tasks));
            localStorage.setItem('calendar_holidays', JSON.stringify(app.holidays));
            localStorage.setItem('calendar_theme', JSON.stringify(app.theme));
            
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
// PALETAS DE COLORES (Fieles a la aplicación)
// ═══════════════════════════════════════════════════════════════

function getColorPalette(themeMode) {
    if (themeMode === 'print') {
        return {
            appBg: '#ffffff',
            cardBg: '#ffffff',
            textColor: '#000000',
            textLight: '#444444',
            textMuted: '#666666',
            dayBg: '#f5f5f5',
            dayBorder: '#cccccc',
            monthBorder: '#999999',
            isDark: false,
            isPrint: true
        };
    } else if (themeMode === 'dark') {
        return {
            appBg: '#0f172a',
            cardBg: '#1e293b',
            textColor: '#f1f5f9',
            textLight: '#94a3b8',
            textMuted: '#64748b',
            dayBg: '#334155',
            dayBorder: '#475569',
            monthBorder: '#334155',
            isDark: true,
            isPrint: false
        };
    } else {
        return {
            appBg: '#f8fafc',
            cardBg: '#ffffff',
            textColor: '#1e293b',
            textLight: '#64748b',
            textMuted: '#94a3b8',
            dayBg: '#f1f5f9',
            dayBorder: '#e2e8f0',
            monthBorder: '#e2e8f0',
            isDark: false,
            isPrint: false
        };
    }
}

// ═══════════════════════════════════════════════════════════════
// CÁLCULO DE DIMENSIONES Y TAMAÑO ESTIMADO
// ═══════════════════════════════════════════════════════════════

const PAPER_SIZES = {
    small:  { portrait: { w: 1748, h: 2480 }, name: 'A5' },
    medium: { portrait: { w: 2480, h: 3508 }, name: 'A4' },
    large:  { portrait: { w: 3508, h: 4961 }, name: 'A3' }
};

const STANDARD_SIZES = {
    small:  { base: 1200, ratio: 900 / 1200 },
    medium: { base: 2400, ratio: 900 / 1200 },
    large:  { base: 4800, ratio: 900 / 1200 }
};

function calculateDimensions(options) {
    const isHorizontal = options.orientation !== 'vertical';
    const isPrint = options.themeMode === 'print';
    
    if (isPrint) {
        const paperSize = PAPER_SIZES[options.size] || PAPER_SIZES.medium;
        const { w, h } = paperSize.portrait;
        const width = isHorizontal ? h : w;
        const height = isHorizontal ? w : h;
        return { width, height };
    } else {
        const sizeConfig = STANDARD_SIZES[options.size] || STANDARD_SIZES.medium;
        const baseWidth = sizeConfig.base;
        const baseHeight = Math.round(baseWidth * sizeConfig.ratio);
        const width = isHorizontal ? baseWidth : baseHeight;
        const height = isHorizontal ? baseHeight : baseWidth;
        return { width, height };
    }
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

// ═══════════════════════════════════════════════════════════════
// GENERACIÓN DE IMAGEN DEL CALENDARIO (Fiel al CSS real)
// ═══════════════════════════════════════════════════════════════

async function generateCalendarBlob(app, options = {}) {
    const { 
        format = 'png', 
        size = 'medium', 
        orientation = 'horizontal',
        themeMode = 'light',
        includeTitle = true,
        customTitle = '',
        titleIcon = '',
        includeLegend = true
    } = options;

    const { width, height } = calculateDimensions(options);
    const isHorizontal = orientation !== 'vertical';
    
    const palette = getColorPalette(themeMode);

    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        const { appBg, cardBg, textColor, textLight, textMuted, dayBg, dayBorder, monthBorder } = palette;

        // ═══ FONDO DE LA APP ═══
        ctx.fillStyle = appBg;
        ctx.fillRect(0, 0, width, height);

        // ═══ ESCALA: Factor para replicar proporciones del CSS ═══
        // CSS base: calendar-wrapper padding 12px 16px, grid gap 8px
        // Usamos un factor de escala basado en el ancho del canvas
        const scale = width / 1200; // 1200px es el ancho base de referencia

        // ═══ MÁRGENES (replica .calendar-wrapper padding: 12px 16px) ═══
        const wrapperPaddingX = 16 * scale;
        const wrapperPaddingY = 12 * scale;

        // ═══ TÍTULO ═══
        let titleHeight = 0;
                if (includeTitle) {
            titleHeight = 60 * scale;
            ctx.fillStyle = textColor;
            const titleFontSize = 32 * scale;
            ctx.font = `bold ${titleFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            let titleText = customTitle && customTitle.trim() 
                ? customTitle.trim() 
                : `📅 Calendario ${app.currentYear}`;
            
            if (titleIcon && !titleText.startsWith(titleIcon)) {
                titleText = `${titleIcon} ${titleText}`;
            }
            
            ctx.fillText(titleText, width / 2, wrapperPaddingY + titleHeight / 2);
            ctx.textBaseline = 'alphabetic';
            
            // ═══ LÍNEA SEPARADORA ENTRE TÍTULO Y CALENDARIO (solo en modo impresión) ═══
            if (themeMode === 'print') {
                const separatorY = wrapperPaddingY + titleHeight - 4 * scale;
                ctx.strokeStyle = textColor;
                ctx.lineWidth = 2 * scale;
                ctx.beginPath();
                ctx.moveTo(wrapperPaddingX, separatorY);
                ctx.lineTo(width - wrapperPaddingX, separatorY);
                ctx.stroke();
            }
        }

        // ═══ LEYENDA ═══
        let legendHeight = 0;
        if (includeLegend && app.tasks.length > 0) {
            legendHeight = 70 * scale;
        }

        // ═══ ÁREA DEL CALENDARIO ═══
        const calendarX = wrapperPaddingX;
        const calendarY = wrapperPaddingY + titleHeight;
        const calendarWidth = width - wrapperPaddingX * 2;
        const calendarHeight = height - wrapperPaddingY * 2 - titleHeight - legendHeight;

        // ═══ GRID DE MESES (replica .calendar-grid: gap 8px, 4x3) ═══
        const gridGap = 8 * scale;
        const cols = isHorizontal ? 4 : 3;
        const rows = isHorizontal ? 3 : 4;
        
        const monthWidth = (calendarWidth - gridGap * (cols - 1)) / cols;
        const monthHeight = (calendarHeight - gridGap * (rows - 1)) / rows;

        for (let month = 0; month < 12; month++) {
            const col = month % cols;
            const row = Math.floor(month / cols);
            const x = calendarX + col * (monthWidth + gridGap);
            const y = calendarY + row * (monthHeight + gridGap);
            drawMonthOnCanvas(app, ctx, month, x, y, monthWidth, monthHeight, palette, scale);
        }

                // ═══ LEYENDA ═══
        if (includeLegend && app.tasks.length > 0) {
            const isPrint = themeMode === 'print';
            const legendY = calendarY + calendarHeight + 10 * scale;
            const legendPadding = 10 * scale;
            const legendRadius = 8 * scale;
            
            // CAMBIO: En modo impresión, dibujar un borde negro con esquinas redondeadas alrededor de la leyenda
            if (isPrint) {
                ctx.strokeStyle = '#000000';
                ctx.lineWidth = 1.5;
                roundRect(ctx, calendarX, legendY, calendarWidth, legendHeight - 10 * scale, legendRadius);
                ctx.stroke();
            }
            
            drawLegend(ctx, app.tasks, calendarX, legendY, calendarWidth, legendHeight - 10 * scale, palette, scale, isPrint);
        }

        // ═══ EXPORTAR ═══
        let mimeType = 'image/png';
        let quality = undefined;
        if (format === 'jpeg') { mimeType = 'image/jpeg'; quality = 0.92; }
        else if (format === 'webp') { mimeType = 'image/webp'; quality = 0.92; }

        canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    });
}

/**
 * Dibuja un mes replicando el CSS de .month, con variantes para modo impresión
 */
function drawMonthOnCanvas(app, ctx, month, x, y, w, h, palette, scale) {
    const { cardBg, textColor, textLight, textMuted, dayBg, dayBorder, monthBorder, isPrint } = palette;
    
    // ═══ TARJETA DEL MES ═══
    const monthPadding = 6 * scale;
    // CAMBIO: Esquinas redondeadas en ambos modos (igual que la app)
    const monthRadius = 8 * scale;
    
    ctx.fillStyle = cardBg;
    roundRect(ctx, x, y, w, h, monthRadius);
    ctx.fill();
    
    // CAMBIO: Borde negro en modo impresión, borde normal en modo app
    ctx.strokeStyle = isPrint ? '#000000' : monthBorder;
    ctx.lineWidth = isPrint ? 1.5 : 1;
    roundRect(ctx, x, y, w, h, monthRadius);
    ctx.stroke();

    // ═══ CABECERA DEL MES ═══
    const headerFontSize = 18 * scale;
    const headerMarginBottom = 6 * scale;
    
    ctx.fillStyle = textColor;
    ctx.font = `600 ${headerFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(MONTH_NAMES[month], x + w / 2, y + monthPadding);
    ctx.textBaseline = 'alphabetic';

    // ═══ LÍNEA SEPARADORA DEBAJO DEL NOMBRE DEL MES (solo en modo impresión) ═══
    const lineY = y + monthPadding + headerFontSize + (headerMarginBottom / 2);
    if (isPrint) {
        ctx.strokeStyle = textColor;
        ctx.lineWidth = 1.5 * scale;
        ctx.beginPath();
        ctx.moveTo(x + monthPadding, lineY);
        ctx.lineTo(x + w - monthPadding, lineY);
        ctx.stroke();
    }

    // ═══ ÁREA DE CONTENIDO ═══
    const contentX = x + monthPadding;
    const contentWidth = w - monthPadding * 2;
    
    // ═══ DÍAS DE LA SEMANA ═══
    // CAMBIO: Mayor separación entre la línea y los días de la semana
    const weekdaysY = lineY + (headerMarginBottom / 2) + 6 * scale;
    const weekdayFontSize = 9 * scale;
    
    const daysGap = 8 * scale;
    const dayCellWidth = (contentWidth - daysGap * 6) / 7;
    
    ctx.fillStyle = textMuted;
    ctx.font = `600 ${weekdayFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    WEEK_DAYS.forEach((day, i) => {
        const dayX = contentX + i * (dayCellWidth + daysGap) + dayCellWidth / 2;
        ctx.fillText(day, dayX, weekdaysY + weekdayFontSize);
    });

    // ═══ DÍAS DEL MES ═══
    // CAMBIO: Mayor separación entre los días de la semana y los días
    const daysY = weekdaysY + weekdayFontSize + 6 * scale;
    const dayRadius = 5 * scale;
    
    const availableHeight = h - (daysY - y) - monthPadding;
    const maxDayHeight = (availableHeight - daysGap * 5) / 6;
    const dayWidthFromHeight = maxDayHeight * 1.5;
    const actualDayWidth = Math.min(dayWidthFromHeight, dayCellWidth);
    const actualDayHeight = actualDayWidth / 1.5;

    const firstDay = new Date(app.currentYear, month, 1);
    const lastDay = new Date(app.currentYear, month + 1, 0);
    const startDayOfWeek = (firstDay.getDay() + 6) % 7;

    for (let day = 1; day <= lastDay.getDate(); day++) {
        const index = startDayOfWeek + day - 1;
        const col = index % 7;
        const row = Math.floor(index / 7);
        
        const cellX = contentX + col * (dayCellWidth + daysGap);
        const cellY = daysY + row * (actualDayHeight + daysGap);
        
        const dx = cellX + (dayCellWidth - actualDayWidth) / 2;
        const dy = cellY;
        
        const dateStr = `${app.currentYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayTasks = app.tasks.filter(task => task.dates.includes(dateStr));
        const isHoliday = app.holidays.includes(dateStr);

        if (dayTasks.length > 0) {
            const sortedTasks = sortTasksByPriority(dayTasks);
            const mainColor = sortedTasks[0].color;
            
            if (isPrint) {
                // ═══ MODO IMPRESIÓN: fondo blanco + borde multicolor ═══
                ctx.fillStyle = '#ffffff';
                roundRect(ctx, dx, dy, actualDayWidth, actualDayHeight, dayRadius);
                ctx.fill();
                
                if (sortedTasks.length === 1) {
                    ctx.strokeStyle = mainColor;
                    ctx.lineWidth = 2 * scale;
                    roundRect(ctx, dx, dy, actualDayWidth, actualDayHeight, dayRadius);
                    ctx.stroke();
                } else {
                    const segmentWidth = actualDayWidth / sortedTasks.length;
                    
                    ctx.save();
                    roundRect(ctx, dx, dy, actualDayWidth, actualDayHeight, dayRadius);
                    ctx.clip();
                    
                    sortedTasks.forEach((task, i) => {
                        ctx.strokeStyle = task.color;
                        ctx.lineWidth = 2 * scale;
                        
                        const segX = dx + i * segmentWidth;
                        ctx.beginPath();
                        ctx.moveTo(segX, dy);
                        ctx.lineTo(segX, dy + actualDayHeight);
                        ctx.stroke();
                        
                        ctx.beginPath();
                        ctx.moveTo(segX, dy);
                        ctx.lineTo(segX + segmentWidth, dy);
                        ctx.stroke();
                        
                        ctx.beginPath();
                        ctx.moveTo(segX, dy + actualDayHeight);
                        ctx.lineTo(segX + segmentWidth, dy + actualDayHeight);
                        ctx.stroke();
                    });
                    
                    ctx.strokeStyle = sortedTasks[sortedTasks.length - 1].color;
                    ctx.lineWidth = 2 * scale;
                    ctx.beginPath();
                    ctx.moveTo(dx + actualDayWidth, dy);
                    ctx.lineTo(dx + actualDayWidth, dy + actualDayHeight);
                    ctx.stroke();
                    
                    ctx.restore();
                }
                
                const dayNumFontSize = 12 * scale;
                ctx.font = `700 ${dayNumFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = isHoliday ? '#ef4444' : '#000000';
                ctx.fillText(day.toString(), dx + actualDayWidth / 2, dy + actualDayHeight / 2);
                ctx.textBaseline = 'alphabetic';
                
            } else {
                // ═══ MODO NORMAL ═══
                if (sortedTasks.length === 1) {
                    ctx.fillStyle = sortedTasks[0].color;
                    roundRect(ctx, dx, dy, actualDayWidth, actualDayHeight, dayRadius);
                    ctx.fill();
                } else {
                    ctx.save();
                    roundRect(ctx, dx, dy, actualDayWidth, actualDayHeight, dayRadius);
                    ctx.clip();
                    const stripeWidth = actualDayWidth / sortedTasks.length;
                    sortedTasks.forEach((task, i) => {
                        ctx.fillStyle = task.color;
                        ctx.fillRect(dx + i * stripeWidth, dy, stripeWidth + 1, actualDayHeight);
                    });
                    ctx.restore();
                }
                
                const dayNumFontSize = 12 * scale;
                ctx.font = `700 ${dayNumFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = isHoliday ? '#ef4444' : getContrastColor(mainColor);
                ctx.fillText(day.toString(), dx + actualDayWidth / 2, dy + actualDayHeight / 2);
                ctx.textBaseline = 'alphabetic';
            }
            
            // ═══ BADGE DE COMPLETADO (solo en modo normal) ═══
            if (!isPrint) {
                const completedCount = dayTasks.filter(task => getTaskStatus(task, dateStr) === 'completed').length;
                const expiredCount = dayTasks.filter(task => getTaskStatus(task, dateStr) === 'expired').length;
                const totalAccounted = completedCount + expiredCount;

                if (totalAccounted > 0) {
                    const badgeFontSize = 7 * scale;
                    const badgePaddingX = 3 * scale;
                    const badgePaddingY = 1 * scale;
                    const badgeRadius = 3 * scale;
                    
                    let badgeText = '';
                    let badgeBg = '';
                    let badgeColor = '#ffffff';
                    
                    if (totalAccounted === dayTasks.length) {
                        if (expiredCount === dayTasks.length) {
                            badgeText = '⚠';
                            badgeBg = '#ef4444';
                        } else if (completedCount === dayTasks.length) {
                            badgeText = '✓';
                            badgeBg = sortedTasks[0].color;
                            badgeColor = getContrastColor(sortedTasks[0].color);
                        } else {
                            badgeText = `${completedCount}/${dayTasks.length}`;
                            badgeBg = 'rgba(245, 158, 11, 0.95)';
                        }
                    } else {
                        badgeText = `${totalAccounted}/${dayTasks.length}`;
                        badgeBg = 'rgba(245, 158, 11, 0.95)';
                    }
                    
                    ctx.font = `700 ${badgeFontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
                    const textMetrics = ctx.measureText(badgeText);
                    const badgeWidth = textMetrics.width + badgePaddingX * 2;
                    const badgeHeight = badgeFontSize + badgePaddingY * 2;
                    
                    const badgeX = dx + actualDayWidth - badgeWidth - 1 * scale;
                    const badgeY = dy + 1 * scale;
                    
                    ctx.fillStyle = badgeBg;
                    roundRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, badgeRadius);
                    ctx.fill();
                    
                    ctx.fillStyle = badgeColor;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(badgeText, badgeX + badgeWidth / 2, badgeY + badgeHeight / 2);
                    ctx.textBaseline = 'alphabetic';
                }
            }
            
        } else {
            // ═══ DÍA SIN TAREAS ═══
            if (isPrint) {
                ctx.fillStyle = '#ffffff';
                roundRect(ctx, dx, dy, actualDayWidth, actualDayHeight, dayRadius);
                ctx.fill();
                
                ctx.strokeStyle = '#000000';
                ctx.lineWidth = 1 * scale;
                roundRect(ctx, dx, dy, actualDayWidth, actualDayHeight, dayRadius);
                ctx.stroke();
            } else {
                ctx.fillStyle = dayBg;
                roundRect(ctx, dx, dy, actualDayWidth, actualDayHeight, dayRadius);
                ctx.fill();
                
                ctx.strokeStyle = dayBorder;
                ctx.lineWidth = 1;
                roundRect(ctx, dx, dy, actualDayWidth, actualDayHeight, dayRadius);
                ctx.stroke();
            }
            
            const dayNumFontSize = 12 * scale;
            ctx.font = `400 ${dayNumFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
            ctx.fillStyle = textColor;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(day.toString(), dx + actualDayWidth / 2, dy + actualDayHeight / 2);
            ctx.textBaseline = 'alphabetic';
        }
    }
}

/**
 * Dibuja la leyenda con las tareas y sus colores.
 */
function drawLegend(ctx, tasks, x, y, maxWidth, maxHeight, palette, scale, isPrint = false) {
    const { textColor, textMuted } = palette;
    const sorted = sortTasksByPriority([...tasks]);
    
    // CAMBIO: En modo impresión, añadir padding interno por el borde
    const offsetX = isPrint ? 10 * scale : 0;
    const offsetY = isPrint ? 10 * scale : 0;
    const innerWidth = isPrint ? maxWidth - 20 * scale : maxWidth;
    
    // Título de la leyenda
    ctx.fillStyle = textMuted;
    ctx.font = `bold ${11 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('LEYENDA:', x + offsetX + 10 * scale, y + offsetY + 12 * scale);

    // Calcular distribución
    const itemsPerRow = Math.min(sorted.length, Math.floor((innerWidth - 20 * scale) / (150 * scale)));
    const itemWidth = (innerWidth - 20 * scale) / Math.max(itemsPerRow, 1);
    const rows = Math.ceil(sorted.length / itemsPerRow);
    const rowHeight = (maxHeight - offsetY * 2) / Math.max(rows, 1);

    sorted.forEach((task, index) => {
        const col = index % itemsPerRow;
        const row = Math.floor(index / itemsPerRow);
        const itemX = x + offsetX + 10 * scale + col * itemWidth;
        const itemY = y + offsetY + 25 * scale + row * rowHeight;

        // Círculo de color
        ctx.fillStyle = task.color;
        ctx.beginPath();
        ctx.arc(itemX + 6 * scale, itemY + 6 * scale, 6 * scale, 0, Math.PI * 2);
        ctx.fill();

        // Nombre de la tarea
        ctx.fillStyle = textColor;
        ctx.font = `500 ${11 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.textAlign = 'left';
        const name = task.name.length > 18 ? task.name.substring(0, 17) + '…' : task.name;
        ctx.fillText(name, itemX + 18 * scale, itemY + 10 * scale);
    });
}

// ═══════════════════════════════════════════════════════════════
// MODAL DE EXPORTACIÓN
// ═══════════════════════════════════════════════════════════════

let currentPreviewUrl = null;

const SIZE_LABELS = {
    print: { small: 'A5', medium: 'A4', large: 'A3' },
    default: { small: 'Pequeño', medium: 'Mediano', large: 'Grande' }
};

export async function openExportModal(app) {
    const modal = document.getElementById('exportModal');
    const previewImg = document.getElementById('exportPreviewImage');
    const loading = document.getElementById('exportLoading');
    const saveBtn = document.getElementById('exportSaveBtn');
    const printBtn = document.getElementById('exportPrintBtn');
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
    
    const iconTrigger = document.getElementById('exportIconTrigger');
    const iconDropdown = document.getElementById('exportIconDropdown');
    const iconCurrent = document.getElementById('exportIconCurrent');
    const iconList = document.getElementById('exportIconList');

    if (!modal) return;

    if (currentPreviewUrl) { URL.revokeObjectURL(currentPreviewUrl); currentPreviewUrl = null; }

    let currentOptions = { 
        format: 'png', 
        size: 'medium', 
        orientation: 'horizontal',
        themeMode: 'light',
        includeTitle: true,
        customTitle: '',
        titleIcon: '',
        includeLegend: true
    };

    previewImg.style.display = 'none';
    loading.style.display = 'block';
    loading.textContent = '⏳ Generando...';
    saveBtn.textContent = '💾 Guardar';
    printBtn.textContent = '🖨 Imprimir';
    includeTitleCheck.checked = true;
    includeLegendCheck.checked = true;
    customTitleInput.value = '';
    customTitleInput.disabled = false;
    iconTrigger.disabled = false;

    resetPills(formatPills, 'format', 'png');
    resetPills(sizePills, 'size', 'medium');
    resetPills(orientationPills, 'orientation', 'horizontal');
    resetPills(themePills, 'theme', 'light');
    
    updateSizeLabels('light');
    updatePrintButtonVisibility('light');

    const iconBtns = iconList.querySelectorAll('.export-icon-btn');
    iconBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.icon === '');
    });
    iconCurrent.textContent = '✕';

    iconDropdown.classList.remove('open');
    iconTrigger.classList.remove('open');

    app.openModal('exportModal');

    const closeHandler = () => {
        if (currentPreviewUrl) { URL.revokeObjectURL(currentPreviewUrl); currentPreviewUrl = null; }
    };
    closeBtn.addEventListener('click', closeHandler, { once: true });

    function updateSizeLabels(themeMode) {
        const labels = themeMode === 'print' ? SIZE_LABELS.print : SIZE_LABELS.default;
        sizePills.querySelectorAll('.export-pill').forEach(pill => {
            const size = pill.dataset.size;
            if (labels[size]) pill.textContent = labels[size];
        });
    }

    function updatePrintButtonVisibility(themeMode) {
        if (themeMode === 'print') {
            printBtn.classList.remove('print-hidden');
        } else {
            printBtn.classList.add('print-hidden');
        }
    }

    function updateDimensionsInfo() {
        const { width, height } = calculateDimensions(currentOptions);
        dimensionsEl.textContent = `${width} × ${height} px`;
        
        const DPI = currentOptions.themeMode === 'print' ? 300 : 96;
        const CM_PER_INCH = 2.54;
        const widthCm = ((width / DPI) * CM_PER_INCH).toFixed(1);
        const heightCm = ((height / DPI) * CM_PER_INCH).toFixed(1);
        document.getElementById('exportDimensionsCm').textContent = `${widthCm} × ${heightCm} cm`;
        
        fileSizeEl.textContent = estimateFileSize(currentOptions);
    }

    async function regeneratePreview() {
        previewImg.style.display = 'none';
        loading.style.display = 'block';
        loading.textContent = '⏳ Actualizando...';

        try {
            const previewBlob = await generateCalendarBlob(app, {
                format: 'png',
                size: currentOptions.size,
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

    setupPillsListener(sizePills, 'size', async (value) => {
        currentOptions.size = value;
        await regeneratePreview();
    });

    setupPillsListener(orientationPills, 'orientation', async (value) => {
        currentOptions.orientation = value;
        await regeneratePreview();
    });

    setupPillsListener(themePills, 'theme', async (value) => {
        currentOptions.themeMode = value;
        updateSizeLabels(value);
        updatePrintButtonVisibility(value);
        await regeneratePreview();
    });

    includeTitleCheck.addEventListener('change', async () => {
        currentOptions.includeTitle = includeTitleCheck.checked;
        customTitleInput.disabled = !includeTitleCheck.checked;
        iconTrigger.disabled = !includeTitleCheck.checked;
        if (!includeTitleCheck.checked) {
            iconDropdown.classList.remove('open');
            iconTrigger.classList.remove('open');
        }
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

    iconTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        if (iconTrigger.disabled) return;
        iconDropdown.classList.toggle('open');
        iconTrigger.classList.toggle('open');
    });

    iconBtns.forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            iconBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentOptions.titleIcon = btn.dataset.icon;
            iconCurrent.textContent = btn.dataset.icon || '✕';
            iconDropdown.classList.remove('open');
            iconTrigger.classList.remove('open');
            await regeneratePreview();
        });
    });

    document.addEventListener('click', (e) => {
        if (!iconTrigger.contains(e.target) && !iconDropdown.contains(e.target)) {
            iconDropdown.classList.remove('open');
            iconTrigger.classList.remove('open');
        }
    });

    includeLegendCheck.addEventListener('change', async () => {
        currentOptions.includeLegend = includeLegendCheck.checked;
        await regeneratePreview();
    });

    saveBtn.onclick = async () => {
        saveBtn.disabled = true;
        printBtn.disabled = true;
        saveBtn.textContent = '⏳ Generando...';

        try {
            const blob = await generateCalendarBlob(app, currentOptions);
            const ext = currentOptions.format === 'jpeg' ? 'jpg' : currentOptions.format;
            const sizeName = currentOptions.themeMode === 'print' 
                ? (PAPER_SIZES[currentOptions.size]?.name || '') 
                : currentOptions.size;
            const fileName = `calendario-${app.currentYear}${currentOptions.themeMode === 'print' ? '-' + sizeName : ''}.${ext}`;

            saveBtn.textContent = '⏳ Descargando...';
            downloadImage(blob, fileName);
            showExportNotification('✓ Imagen descargada correctamente');
        } catch (e) {
            console.error('Error al guardar:', e);
            showExportNotification('❌ Error al guardar la imagen');
        } finally {
            saveBtn.disabled = false;
            printBtn.disabled = false;
            saveBtn.textContent = '💾 Guardar';
            app.closeModal('exportModal');
            closeHandler();
        }
    };

    printBtn.onclick = async () => {
        saveBtn.disabled = true;
        printBtn.disabled = true;
        printBtn.textContent = '⏳ Generando...';

        try {
            const printOptions = { ...currentOptions, format: 'png' };
            const blob = await generateCalendarBlob(app, printOptions);
            
            printBtn.textContent = '⏳ Abriendo impresión...';
            printImage(blob);
            showExportNotification('✓ Diálogo de impresión abierto');
        } catch (e) {
            console.error('Error al imprimir:', e);
            showExportNotification('❌ Error al preparar la impresión');
        } finally {
            saveBtn.disabled = false;
            printBtn.disabled = false;
            printBtn.textContent = '🖨 Imprimir';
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