/* ═══════════════════════════════════════════════════════════════
   MAIN: Punto de entrada de la aplicación
   ═══════════════════════════════════════════════════════════════ */

import { CalendarApp } from './calendar-app.js';

document.addEventListener('DOMContentLoaded', () => {
    new CalendarApp();
});