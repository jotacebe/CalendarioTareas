/* ═══════════════════════════════════════════════════════════════
   UTILS: Funciones utilitarias independientes
   ═══════════════════════════════════════════════════════════════ */

// ═══════════════════════════════════════════════════════════════
// STORAGE
// ═══════════════════════════════════════════════════════════════

export function loadFromStorage(key) {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : null;
}

export function saveToStorage(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

// ═══════════════════════════════════════════════════════════════
// COLORES Y CONTRASTE
// ═══════════════════════════════════════════════════════════════

export function getContrastColor(hex) {
    if (!hex || hex.length < 7) return '#ffffff';
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    
    const rLin = r <= 0.03928 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4);
    const gLin = g <= 0.03928 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4);
    const bLin = b <= 0.03928 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4);
    
    const luminance = 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
    return luminance > 0.5 ? '#1e293b' : '#ffffff';
}

// ═══════════════════════════════════════════════════════════════
// COLORES PREDEFINIDOS Y PERSONALIZADOS
// ═══════════════════════════════════════════════════════════════

export const PRESET_COLORS = [
    '#ef4444', '#f97316', '#eab308', '#84cc16',
    '#10b981', '#06b6d4', '#0ea5e9', '#3b82f6',
    '#7339fa', '#a855f7', '#ec4899', '#64748b'
];

export const DEFAULT_TASK_COLOR = '#ef4444';
export const MAX_CUSTOM_COLORS = 12;

export function loadCustomColors() {
    return loadFromStorage('calendar_custom_colors') || [];
}

export function saveCustomColors(colors) {
    saveToStorage('calendar_custom_colors', colors);
}

export function addCustomColor(color) {
    const normalized = color.toLowerCase();
    // No añadir si ya está en los presets
    if (PRESET_COLORS.includes(normalized)) return false;
    
    const customColors = loadCustomColors();
    // No añadir si ya existe
    if (customColors.includes(normalized)) return false;
    
    // Limitar al máximo
    if (customColors.length >= MAX_CUSTOM_COLORS) {
        customColors.shift(); // eliminar el más antiguo
    }
    
    customColors.push(normalized);
    saveCustomColors(customColors);
    return true;
}

export function removeCustomColor(color) {
    const normalized = color.toLowerCase();
    const customColors = loadCustomColors().filter(c => c !== normalized);
    saveCustomColors(customColors);
}

export function isPresetColor(color) {
    return PRESET_COLORS.includes(color.toLowerCase());
}

// ═══════════════════════════════════════════════════════════════
// PRIORIDADES
// ═══════════════════════════════════════════════════════════════

export const PRIORITY_VALUES = { 'alta': 3, 'normal': 2, 'baja': 1 };
export const PRIORITY_ORDER = ['baja', 'normal', 'alta'];

export function sortTasksByPriority(tasks) {
    return [...tasks].sort((a, b) => {
        const pa = PRIORITY_VALUES[a.priority || 'normal'];
        const pb = PRIORITY_VALUES[b.priority || 'normal'];
        return pb - pa;
    });
}

export function cyclePriorityValue(task) {
    const current = task.priority || 'normal';
    const currentIndex = PRIORITY_ORDER.indexOf(current);
    const nextIndex = (currentIndex + 1) % PRIORITY_ORDER.length;
    return PRIORITY_ORDER[nextIndex];
}

// ═══════════════════════════════════════════════════════════════
// ESTADO DE TAREAS
// ═══════════════════════════════════════════════════════════════

export function getTaskStatus(task, dateStr) {
    if (task.completedDates && task.completedDates.includes(dateStr)) {
        return 'completed';
    }
    const taskDate = new Date(dateStr + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (taskDate < today) {
        return 'expired';
    }
    return 'pending';
}

// ═══════════════════════════════════════════════════════════════
// FECHAS Y NOMBRES
// ═══════════════════════════════════════════════════════════════

export const MONTH_NAMES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

export const MONTH_NAMES_SHORT = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
];

export const WEEK_DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export const WEEK_DAYS_FULL = [
    'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'
];

export function formatDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return `${d.getDate()} de ${MONTH_NAMES[d.getMonth()]} de ${d.getFullYear()}`;
}

export function getDayOfWeek(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return (d.getDay() + 6) % 7;
}

export function getToday() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
}

// ═══════════════════════════════════════════════════════════════
// INDEXEDDB
// ═══════════════════════════════════════════════════════════════

export async function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('CalendarAppDB', 1);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('handles')) {
                db.createObjectStore('handles');
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export async function saveDirHandle(handle) {
    try {
        if (typeof navigator.storage !== 'undefined' && navigator.storage.persist) {
            await navigator.storage.persist();
        }
        const db = await openDB();
        const tx = db.transaction('handles', 'readwrite');
        tx.objectStore('handles').put(handle, 'exportDir');
        return handle;
    } catch (e) {
        console.warn('No se pudo guardar el handle de la carpeta:', e);
        return null;
    }
}

export async function restoreDirHandle() {
    try {
        const db = await openDB();
        const tx = db.transaction('handles', 'readonly');
        const request = tx.objectStore('handles').get('exportDir');
        return new Promise((resolve) => {
            request.onsuccess = async () => {
                const handle = request.result;
                if (handle) {
                    const permission = await handle.queryPermission({ mode: 'readwrite' });
                    if (permission === 'granted') {
                        resolve(handle);
                        return;
                    }
                    const req = await handle.requestPermission({ mode: 'readwrite' });
                    if (req === 'granted') {
                        resolve(handle);
                        return;
                    }
                }
                resolve(null);
            };
            request.onerror = () => resolve(null);
        });
    } catch (e) {
        console.warn('No se pudo restaurar el handle:', e);
        return null;
    }
}

// ═══════════════════════════════════════════════════════════════
// CANVAS
// ═══════════════════════════════════════════════════════════════

export function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

// ═══════════════════════════════════════════════════════════════
// CONVERSIÓN DE COLORES
// ═══════════════════════════════════════════════════════════════

export function hexToRgba(hex, alpha = 1) {
    if (!hex || hex.length < 7) return `rgba(0, 0, 0, ${alpha})`;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Convierte un color HEX a HSL con una luminosidad específica.
 * @param {string} hex - Color en formato #RRGGBB
 * @param {number} lightness - Luminosidad (0 a 100)
 * @returns {string} Color en formato hsl(h, s%, l%)
 */
export function hexToHSLWithLightness(hex, lightness) {
    if (!hex || hex.length < 7) return `hsl(0, 0%, ${lightness}%)`;
    
    let r = parseInt(hex.slice(1, 3), 16) / 255;
    let g = parseInt(hex.slice(3, 5), 16) / 255;
    let b = parseInt(hex.slice(5, 7), 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if (max === min) {
        h = s = 0;
    } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }

    return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${lightness}%)`;
}