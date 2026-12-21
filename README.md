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
