/* ═══════════════════════════════════════════════════════════════
   CALENDAR: Renderizado de meses y días
   ═══════════════════════════════════════════════════════════════ */

import {
    getContrastColor,
    sortTasksByPriority,
    getTaskStatus,
    getToday,
    MONTH_NAMES
} from '../utils.js';

export function renderCalendar(app) {
    const calendar = document.getElementById('calendar');
    calendar.innerHTML = '';

    for (let month = 0; month < 12; month++) {
        calendar.appendChild(createMonthElement(app, month));
    }
}

function createMonthElement(app, month) {
    const monthDiv = document.createElement('div');
    monthDiv.className = 'month';

    const header = document.createElement('div');
    header.className = 'month-header';
    header.textContent = MONTH_NAMES[month];
    monthDiv.appendChild(header);

    const weekdaysDiv = document.createElement('div');
    weekdaysDiv.className = 'weekdays';
    app.weekDays.forEach(day => {
        const d = document.createElement('div');
        d.className = 'weekday';
        d.textContent = day;
        weekdaysDiv.appendChild(d);
    });
    monthDiv.appendChild(weekdaysDiv);

    const daysDiv = document.createElement('div');
    daysDiv.className = 'days';

    const firstDay = new Date(app.currentYear, month, 1);
    const lastDay = new Date(app.currentYear, month + 1, 0);
    const startDayOfWeek = (firstDay.getDay() + 6) % 7;
    const totalDays = lastDay.getDate();

    const totalCells = startDayOfWeek + totalDays;
    const rowsNeeded = Math.ceil(totalCells / 7);
    const totalGridCells = rowsNeeded * 7;

    for (let i = 0; i < startDayOfWeek; i++) {
        const empty = document.createElement('div');
        empty.className = 'day empty';
        daysDiv.appendChild(empty);
    }

    const today = getToday();
    const isCurrentMonth = today.getMonth() === month && today.getFullYear() === app.currentYear;

    for (let day = 1; day <= totalDays; day++) {
        const dayDiv = document.createElement('div');
        dayDiv.className = 'day';

        const dateStr = `${app.currentYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

        if (isCurrentMonth && today.getDate() === day) {
            dayDiv.classList.add('today');
        }

        if (app.holidays.includes(dateStr)) {
            dayDiv.classList.add('holiday');
        }

        const dayTasks = app.tasks.filter(task => task.dates.includes(dateStr));

        if (dayTasks.length > 0) {
            dayDiv.classList.add('has-tasks');
            
            const sortedTasks = sortTasksByPriority(dayTasks);
            
            const stripes = document.createElement('div');
            stripes.className = 'day-stripes';
            sortedTasks.forEach(task => {
                const stripe = document.createElement('div');
                stripe.className = 'day-stripe';
                stripe.style.background = task.color;
                stripes.appendChild(stripe);
            });
            dayDiv.appendChild(stripes);

            const dayNumber = document.createElement('span');
            dayNumber.className = 'day-number';
            dayNumber.textContent = day;
            
            if (!app.holidays.includes(dateStr)) {
                const mainColor = sortedTasks[0].color;
                dayNumber.style.color = getContrastColor(mainColor);
            }
            
            dayDiv.appendChild(dayNumber);

            const completedCount = dayTasks.filter(task => 
                getTaskStatus(task, dateStr) === 'completed'
            ).length;
            const expiredCount = dayTasks.filter(task => 
                getTaskStatus(task, dateStr) === 'expired'
            ).length;
            const totalAccounted = completedCount + expiredCount;

            if (totalAccounted > 0) {
                const badge = document.createElement('span');
                badge.className = 'day-completion-badge';
                
                if (totalAccounted === dayTasks.length) {
                    if (expiredCount === dayTasks.length) {
                        badge.classList.add('expired');
                        badge.textContent = '⚠';
                    } else if (completedCount === dayTasks.length) {
                        badge.classList.add('complete');
                        badge.style.background = sortedTasks[0].color;
                        badge.style.color = getContrastColor(sortedTasks[0].color);
                        badge.textContent = '✓';
                    } else {
                        badge.classList.add('partial');
                        badge.textContent = `${completedCount}/${dayTasks.length}`;
                    }
                } else {
                    badge.classList.add('partial');
                    badge.textContent = `${totalAccounted}/${dayTasks.length}`;
                }
                
                dayDiv.appendChild(badge);
            }
        } else {
            const dayNumber = document.createElement('span');
            dayNumber.className = 'day-number';
            dayNumber.textContent = day;
            dayDiv.appendChild(dayNumber);
        }

        dayDiv.dataset.date = dateStr;
        dayDiv.addEventListener('click', () => app.handleDayClick(dateStr));
        daysDiv.appendChild(dayDiv);
    }

    for (let i = totalCells; i < totalGridCells; i++) {
        const empty = document.createElement('div');
        empty.className = 'day empty';
        daysDiv.appendChild(empty);
    }

    monthDiv.appendChild(daysDiv);
    return monthDiv;
}