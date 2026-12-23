# 📅 Calendario Anual de Tareas

Aplicación web para gestionar tareas a lo largo de un año completo mediante un calendario visual interactivo.

## ✨ Características

- **Calendario anual completo**: Vista de los 12 meses del año con navegación entre años.
- **Gestión de tareas**: Crea tareas con nombre, descripción, color y prioridad (Alta, Normal, Baja).
- **Modo pintura**: Asigna tareas a días específicos del calendario de forma visual.
- **Seguimiento de progreso**: Marca días como completados y visualiza el avance de cada tarea.
- **Prioridades visuales**: Las tareas con mayor prioridad se muestran primero en días compartidos.
- **Días festivos**: Marca días festivos personalizados.
- **Temas claro y oscuro**: Cambia entre modos de visualización.
- **Exportación de datos**: Copia de seguridad en JSON y exportación del calendario como imagen PNG.
- **Almacenamiento local**: Tus datos se guardan automáticamente en el navegador.
- **Panel de progreso**: Visualiza estadísticas detalladas de cada tarea con sistema de acordeón.

## 🚀 Cómo usarlo

1. Abre el archivo `index.html` en tu navegador (preferiblemente usando un servidor local como Live Server).
2. Pulsa el botón **☰** para abrir el panel lateral de tareas.
3. Crea una nueva tarea con **"+ Nueva"**.
4. Selecciona la tarea y pulsa **🎨 Pintar** para activar el modo pintura.
5. Haz click en los días del calendario para asignar la tarea.
6. Usa el botón **✓** para marcar días como completados.

## 🛠️ Tecnologías

- HTML5
- CSS3 (con variables CSS y temas)
- JavaScript ES6+ (módulos)
- LocalStorage para persistencia de datos
- Canvas API para exportación de imágenes

## 📂 Estructura del proyecto

```text
├── index.html              # Punto de entrada
├── styles/                 # Hojas de estilo
│   ├── base.css           # Estilos base y layout
│   ├── calendar.css       # Estilos del calendario y tarjetas
│   ├── modals.css         # Estilos base de modales
│   ├── modals-day.css     # Modal de tareas del día
│   └── modals-progress.css # Modal de progreso
└── js/                     # Lógica de la aplicación
    ├── main.js            # Punto de entrada
    ├── calendar-app.js    # Clase principal
    ├── utils.js           # Funciones utilitarias
    ├── modes.js           # Gestión de modos
    ├── operations.js      # Operaciones sobre tareas
    ├── export.js          # Exportación de datos
    └── renderers/         # Funciones de renderizado
        ├── sidebar.js
        ├── calendar.js
        ├── statusbar.js
        └── modals.js
```

## 📝 Licencia

Este proyecto es de uso libre.




/* ═══════════════════════════════════════════════════════════════
   MODALS: Base, animaciones, estructura general
   ═══════════════════════════════════════════════════════════════ */

.modal {
    display: none;
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(15, 23, 42, 0.6);
    backdrop-filter: blur(4px);
    z-index: 1000;
    align-items: center;
    justify-content: center;
    padding: 20px;
    animation: fadeIn 0.2s;
}

.modal.active { display: flex; }

@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

.modal-content {
    background: var(--card-bg);
    border-radius: var(--radius-lg);
    max-width: 500px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: var(--shadow-lg);
    animation: slideUp 0.3s;
    transition: background 0.3s;
}

.modal-small { max-width: 450px; }
.modal-large { max-width: 700px; }

.modal-header {
    padding: 10px 16px; 
    border-bottom: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.modal-header h2 { font-size: 15px; font-weight: 600; }

.close-btn {
    background: none;
    border: none;
    font-size: 24px;
    cursor: pointer;
    color: var(--text-light);
    line-height: 1;
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius);
    transition: all 0.2s;
}

.close-btn:hover { background: var(--bg); color: var(--text); }

.modal-body { padding: 18px; }

/* ⬇⬇⬇ CAMBIO: Footer con mismo alto que el header ⬇⬇⬇ */
.modal-footer {
    padding: 10px 16px; /* ⬅️ IGUAL que .modal-header */
    border-top: 1px solid var(--border);
    display: flex;
    justify-content: flex-end;
    gap: 8px;
}
/* ⬆⬆⬆ FIN ⬆⬆⬆ */

.form-group { margin-bottom: 14px; }

.form-group label {
    display: block;
    margin-bottom: 6px;
    font-weight: 500;
    color: var(--text);
    font-size: 13px;
}

.form-group input[type="text"],
.form-group textarea {
    width: 100%;
    padding: 8px 10px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    font-size: 13px;
    transition: all 0.2s;
    background: var(--card-bg);
    color: var(--text);
    font-family: inherit;
    resize: vertical;
}

.form-group input[type="text"]:focus,
.form-group textarea:focus {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 3px rgba(var(--primary-rgb), 0.1);
}

/* ═══════════════════════════════════════════════════════════════
   MODAL ESTILIZADO (Crear / Editar / Día)
   ═══════════════════════════════════════════════════════════════ */

.task-form-modal { max-width: 480px; }
.task-form-modal.modal-large { max-width: 700px; }

/* ⬇⬇⬇ CAMBIO: Barra de título estilizada más compacta ⬇⬇⬇ */
.task-form-modal .modal-header-styled {
    padding: 10px 18px; /* ⬅️ REDUCIDO: Antes era 14px 20px */
    background: linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 100%);
    border-bottom: none;
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}
/* ⬆⬆⬆ FIN ⬆⬆⬆ */

.modal-header-content { display: flex; align-items: center; gap: 10px; }
.modal-icon { font-size: 20px; line-height: 1; }

/* ⬇⬇⬇ CAMBIO: Título ligeramente más pequeño ⬇⬇⬇ */
.task-form-modal .modal-header-styled h2 {
    color: white;
    font-size: 15px; /* ⬅️ REDUCIDO: Antes era 17px */
    font-weight: 600;
    margin: 0;
    letter-spacing: 0.2px;
}
/* ⬆⬆⬆ FIN ⬆⬆⬆ */

.task-form-modal .modal-header-styled .close-btn {
    color: rgba(255, 255, 255, 0.7);
    width: 26px;
    height: 26px;
    font-size: 20px;
}

.task-form-modal .modal-header-styled .close-btn:hover {
    background: rgba(255, 255, 255, 0.15);
    color: white;
}

.task-form-modal .modal-body { padding: 20px 24px 8px; }

.form-section {
    padding-bottom: 16px;
    margin-bottom: 16px;
    border-bottom: 1px solid var(--border);
}

.form-section:last-child {
    border-bottom: none;
    margin-bottom: 0;
    padding-bottom: 0;
}

.task-form-modal .form-group { margin-bottom: 12px; }
.task-form-modal .form-group:last-child { margin-bottom: 0; }

.task-form-modal .form-group label {
    display: block;
    margin-bottom: 6px;
    font-weight: 600;
    color: var(--text);
    font-size: 13px;
}

.task-form-modal .form-group input[type="text"],
.task-form-modal .form-group textarea {
    width: 100%;
    padding: 10px 12px;
    border: 1.5px solid var(--border);
    border-radius: 8px;
    font-size: 14px;
    transition: all 0.2s;
    background: var(--card-bg);
    color: var(--text);
    font-family: inherit;
    line-height: 1.5;
}

.task-form-modal .form-group textarea { resize: none; }

.task-form-modal .form-group input[type="text"]::placeholder,
.task-form-modal .form-group textarea::placeholder {
    color: var(--text-light);
    opacity: 0.85;
}

.task-form-modal .form-group input[type="text"]:focus,
.task-form-modal .form-group textarea:focus {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 3px rgba(var(--primary-rgb), 0.12);
}

.optional-tag {
    font-size: 11px;
    color: var(--text-light);
    font-weight: 400;
    font-style: italic;
    margin-left: 4px;
}

/* ⬇⬇⬇ CAMBIO: Footer estilizado con mismo alto que el header ⬇⬇⬇ */
.task-form-modal .modal-footer-styled {
    padding: 10px 18px; /* ⬅️ IGUAL que .modal-header-styled */
    background: var(--bg);
    border-top: 1px solid var(--border);
    border-radius: 0 0 var(--radius-lg) var(--radius-lg);
    gap: 10px;
    margin-top: 8px;
}

/* ═══════════════════════════════════════════════════════════════
   COLOR PICKER
   ═══════════════════════════════════════════════════════════════ */

.color-picker-enhanced { display: flex; flex-direction: column; gap: 12px; }

.color-presets {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 8px;
    width: 100%;
}

.color-preset, .color-preset-edit {
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 50%;
    cursor: pointer;
    border: 2px solid rgba(0, 0, 0, 0.08);
    transition: all 0.2s;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
    flex-shrink: 0;
}

.color-preset:hover, .color-preset-edit:hover {
    transform: scale(1.15);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
}

.color-preset.selected, .color-preset-edit.selected {
    outline: 2.5px solid var(--primary);
    outline-offset: 1.5px;
    transform: scale(1.08);
}

.color-custom-list {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 8px;
    width: 100%;
}

.color-custom-list:empty { display: none; }

.color-custom-list-label {
    grid-column: 1 / -1;
    font-size: 10px;
    font-weight: 600;
    color: var(--text-light);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: -4px;
}

.color-custom-swatch {
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 50%;
    cursor: pointer;
    border: 2px solid rgba(0, 0, 0, 0.08);
    transition: all 0.2s;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
    flex-shrink: 0;
    position: relative;
}

.color-custom-swatch:hover {
    transform: scale(1.15);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
}

.color-custom-swatch.selected {
    outline: 2.5px solid var(--primary);
    outline-offset: 1.5px;
    transform: scale(1.08);
}

.color-custom-swatch .remove-custom {
    position: absolute;
    top: -4px;
    right: -4px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--danger);
    color: white;
    border: 1.5px solid var(--card-bg);
    font-size: 9px;
    font-weight: 700;
    cursor: pointer;
    display: none;
    align-items: center;
    justify-content: center;
    line-height: 1;
    padding: 0;
}

.color-custom-swatch:hover .remove-custom { display: flex; }

.color-custom-row {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 14px 18px;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 10px;
}

.color-divider {
    width: 1.5px;
    height: 32px;
    background: var(--border);
    flex-shrink: 0;
}

.color-info {
    display: flex;
    align-items: center;
    gap: 14px;
    flex: 1;
    justify-content: center;
}

.color-preview-circle {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 2px solid var(--border);
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.1);
    flex-shrink: 0;
}

.color-value {
    font-family: 'Courier New', 'Consolas', monospace;
    font-size: 20px;
    font-weight: 700;
    color: var(--text);
    letter-spacing: 2px;
    text-transform: uppercase;
    text-align: center;
}

.color-input-circle {
    width: 40px;
    height: 40px;
    border: 2px solid var(--border);
    border-radius: 50%;
    cursor: pointer;
    padding: 0;
    background: var(--card-bg);
    transition: all 0.2s;
    overflow: hidden;
    flex-shrink: 0;
    outline: none;
}

.color-input-circle:hover {
    transform: scale(1.08);
    border-color: var(--primary);
}

.color-input-circle::-webkit-color-swatch-wrapper { padding: 0; border-radius: 50%; }
.color-input-circle::-webkit-color-swatch { border: none; border-radius: 50%; }
.color-input-circle::-moz-color-swatch { border: none; border-radius: 50%; }

/* ═══════════════════════════════════════════════════════════════
   SELECTOR DE PRIORIDAD
   ═══════════════════════════════════════════════════════════════ */

.priority-selector {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
}

.priority-btn {
    padding: 10px 8px;
    border: 2px solid var(--border);
    background: var(--card-bg);
    color: var(--text);
    border-radius: 10px;
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
    transition: all 0.2s;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
}

.priority-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.priority-btn.active[data-priority="alta"] {
    border-color: var(--danger);
    background: rgba(239, 68, 68, 0.08);
    color: var(--danger);
}

.priority-btn.active[data-priority="normal"] {
    border-color: var(--warning);
    background: rgba(245, 158, 11, 0.1);
    color: #b45309;
}

[data-theme="dark"] .priority-btn.active[data-priority="normal"] { color: var(--warning); }

.priority-btn.active[data-priority="baja"] {
    border-color: var(--success);
    background: rgba(16, 185, 129, 0.08);
    color: var(--success);
}

.priority-icon { font-size: 18px; line-height: 1; }
.priority-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }

/* ═══════════════════════════════════════════════════════════════
   MODAL BACKUP & AYUDA
   ═══════════════════════════════════════════════════════════════ */

.backup-section, .help-section {
    margin-bottom: 18px;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--border);
}

.backup-section:last-child, .help-section:last-child {
    margin-bottom: 0;
    padding-bottom: 0;
    border-bottom: none;
}

.backup-section h3, .help-section h3 {
    font-size: 14px;
    font-weight: 600;
    color: var(--text);
    margin-bottom: 6px;
}

.backup-section p, .help-section p {
    font-size: 13px;
    color: var(--text-light);
    line-height: 1.5;
}

.help-section strong { color: var(--text); font-weight: 600; }

/* ═══════════════════════════════════════════════════════════════
   BOTONES GENÉRICOS
   ═══════════════════════════════════════════════════════════════ */

.btn-ghost {
    background: transparent;
    color: var(--text-light);
    border: 1.5px solid var(--border);
    padding: 9px 16px;
    font-size: 13px;
    font-weight: 500;
    border-radius: var(--radius);
    cursor: pointer;
    transition: all 0.2s;
    display: inline-flex;
    align-items: center;
    gap: 5px;
}

.btn-ghost:hover {
    background: var(--card-bg);
    color: var(--text);
    border-color: var(--text-light);
}

.btn-large {
    padding: 9px 20px;
    font-size: 13px;
    font-weight: 600;
    border-radius: var(--radius);
    box-shadow: 0 2px 4px rgba(var(--primary-rgb), 0.2);
}

.btn-large:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 8px rgba(var(--primary-rgb), 0.3);
}

/* ═══════════════════════════════════════════════════════════════
   RESPONSIVE
   ═══════════════════════════════════════════════════════════════ */

@media (max-width: 1200px) {
    .color-presets, .color-custom-list { grid-template-columns: repeat(6, 1fr); }
    .progress-info-grid { grid-template-columns: repeat(3, 1fr); }
}

@media (max-width: 900px) {
    .color-presets, .color-custom-list { grid-template-columns: repeat(6, 1fr); }
}

@media (max-width: 600px) {
    .color-presets, .color-custom-list { grid-template-columns: repeat(6, 1fr); }
    .progress-info-grid { grid-template-columns: repeat(2, 1fr); }
}

