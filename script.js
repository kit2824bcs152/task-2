document.addEventListener('DOMContentLoaded', () => {
    // Select Elements
    const todoForm = document.getElementById('todo-form');
    const taskInput = document.getElementById('task-input');
    
    // Date & Time Selectors
    const alarmDateInput = document.getElementById('alarm-date');
    const alarmHourSelect = document.getElementById('alarm-hour');
    const alarmMinuteSelect = document.getElementById('alarm-minute');
    const alarmSecondSelect = document.getElementById('alarm-second');
    const alarmAmpmSelect = document.getElementById('alarm-ampm');
    const alarmSoundSelect = document.getElementById('alarm-sound');
    
    const testSoundBtn = document.getElementById('test-sound-btn');
    const todoList = document.getElementById('todo-list');
    const dateDisplay = document.getElementById('date-display');
    const tasksLeftStr = document.getElementById('tasks-left');
    const clearCompletedBtn = document.getElementById('clear-completed');
    const filterBtns = document.querySelectorAll('.filter-btn');

    // State Variables
    let todos = JSON.parse(localStorage.getItem('premium-todos')) || [];
    let currentFilter = 'all';
    let activeAudios = {}; 
    let testAudio = null;

    // Initialize Dropdowns and Fields
    populateTimeDropdowns();
    setDatetimeDefaults();
    formatDate();
    renderTodos();
    startAlarmChecker();

    // Event Listeners
    todoForm.addEventListener('submit', addTask);
    clearCompletedBtn.addEventListener('click', clearCompleted);
    
    testSoundBtn.addEventListener('click', () => {
        if (testAudio) {
            testAudio.pause();
            testAudio.currentTime = 0;
        }
        testAudio = new Audio(alarmSoundSelect.value);
        testAudio.play().catch(e => console.error("Audio play failed:", e));
        
        const icon = testSoundBtn.querySelector('i');
        icon.className = 'bx bx-stop';
        setTimeout(() => {
            if(icon) icon.className = 'bx bx-play';
        }, 3000);
    });
    
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderTodos();
        });
    });

    todoList.addEventListener('click', (e) => {
        const item = e.target.closest('.todo-item');
        if (!item) return;

        const id = item.dataset.id;
        
        if (e.target.classList.contains('delete-btn') || e.target.closest('.delete-btn')) {
            deleteTask(id, item);
        } else if (e.target.classList.contains('custom-checkbox')) {
            toggleTask(id);
        } else if (e.target.classList.contains('stop-alarm-btn') || e.target.closest('.stop-alarm-btn')) {
            stopAlarm(id);
        }
    });

    // Setup Logic utilizing safe HTML5 generic additions
    function populateTimeDropdowns() {
        // Clear just in case
        alarmHourSelect.innerHTML = '';
        alarmMinuteSelect.innerHTML = '';
        alarmSecondSelect.innerHTML = '';

        for(let i=1; i<=12; i++) {
            const val = i.toString().padStart(2, '0');
            alarmHourSelect.add(new Option(val, val));
        }
        for(let i=0; i<60; i++) {
            const val = i.toString().padStart(2, '0');
            alarmMinuteSelect.add(new Option(val, val));
            alarmSecondSelect.add(new Option(val, val));
        }
    }

    function setDatetimeDefaults() {
        try {
            const now = new Date();
            // Default to exactly 1 minute in the future
            now.setMinutes(now.getMinutes() + 1);
            now.setSeconds(0);
            
            const yr = now.getFullYear();
            const mo = (now.getMonth() + 1).toString().padStart(2, '0');
            const dt = now.getDate().toString().padStart(2, '0');
            alarmDateInput.value = `${yr}-${mo}-${dt}`;
            
            let hr = now.getHours();
            const ampm = hr >= 12 ? 'PM' : 'AM';
            hr = hr % 12;
            hr = hr ? hr : 12;
            
            alarmHourSelect.value = hr.toString().padStart(2, '0');
            alarmMinuteSelect.value = now.getMinutes().toString().padStart(2, '0');
            alarmSecondSelect.value = "00";
            alarmAmpmSelect.value = ampm;
        } catch (e) {
            console.error(e);
        }
    }

    function formatDate() {
        const date = new Date();
        const options = { weekday: 'long', month: 'short', day: 'numeric' };
        dateDisplay.textContent = date.toLocaleDateString('en-US', options);
    }

    function saveTodos() {
        localStorage.setItem('premium-todos', JSON.stringify(todos));
        updateStats();
    }

    // Task Logic
    function addTask(e) {
        e.preventDefault();
        const text = taskInput.value.trim();
        
        if (text && alarmDateInput.value && alarmHourSelect.value) {
            const newTodo = {
                id: Date.now().toString(),
                text: text,
                completed: false,
                alarm: {
                    date: alarmDateInput.value,
                    hour: alarmHourSelect.value,
                    minute: alarmMinuteSelect.value,
                    second: alarmSecondSelect.value,
                    ampm: alarmAmpmSelect.value
                },
                alarmSound: alarmSoundSelect.value,
                alarmDismissed: false
            };
            
            todos.push(newTodo);
            saveTodos();
            
            taskInput.value = '';
            
            if (currentFilter !== 'completed') {
                todoList.prepend(createTodoElement(newTodo));
            } else {
                renderTodos();
            }
        }
    }

    function toggleTask(id) {
        todos = todos.map(todo => {
            if (todo.id === id) {
                if (!todo.completed) {
                    stopAlarm(id);
                }
                return { ...todo, completed: !todo.completed };
            }
            return todo;
        });
        saveTodos();
        renderTodos();
    }

    function deleteTask(id, domElement) {
        stopAlarm(id); 
        domElement.style.animation = 'slideOut 0.3s ease forwards';
        setTimeout(() => {
            todos = todos.filter(todo => todo.id !== id);
            saveTodos();
            renderTodos();
        }, 300);
    }

    function clearCompleted() {
        todos.filter(t => t.completed).forEach(t => stopAlarm(t.id));
        todos = todos.filter(todo => !todo.completed);
        saveTodos();
        renderTodos();
    }

    function updateStats() {
        const activeCount = todos.filter(t => !t.completed).length;
        tasksLeftStr.textContent = `${activeCount} task${activeCount !== 1 ? 's' : ''} left`;
    }

    // Advanced Alarm Checker Logic
    function convertTo24Hour(hour, ampm) {
        let h = parseInt(hour, 10);
        if (ampm === 'PM' && h < 12) h += 12;
        if (ampm === 'AM' && h === 12) h = 0;
        return h.toString().padStart(2, '0');
    }

    function startAlarmChecker() {
        setInterval(() => {
            const now = new Date();
            const nowTime = now.getTime();

            todos.forEach(todo => {
                if (!todo.completed && todo.alarm && !todo.alarmDismissed) {
                    const a = todo.alarm;
                    const h24 = convertTo24Hour(a.hour, a.ampm);
                    
                    const alarmDateObj = new Date(`${a.date}T${h24}:${a.minute}:${a.second}`);
                    
                    if (nowTime >= alarmDateObj.getTime()) {
                        triggerAlarm(todo);
                    }
                }
            });
        }, 1000);
    }

    function triggerAlarm(todo) {
        if (activeAudios[todo.id]) return; 
        
        const audio = new Audio(todo.alarmSound);
        audio.loop = true;
        
        const playPromise = audio.play();
        if (playPromise !== undefined) {
             playPromise.catch(error => {
                 console.log("Audio couldn't auto-play. Please interact with the document first.");
             });
        }
        
        activeAudios[todo.id] = audio;

        const todoElement = document.querySelector(`.todo-item[data-id="${todo.id}"]`);
        if (todoElement) {
            todoElement.classList.add('ringing');
        }
    }

    function stopAlarm(id) {
        if (activeAudios[id]) {
            activeAudios[id].pause();
            activeAudios[id].currentTime = 0;
            delete activeAudios[id];
        }

        todos = todos.map(todo => {
            if (todo.id === id) {
                return { ...todo, alarmDismissed: true };
            }
            return todo;
        });
        saveTodos();

        const todoElement = document.querySelector(`.todo-item[data-id="${id}"]`);
        if (todoElement) {
            todoElement.classList.remove('ringing');
        }
    }

    // UI Rendering
    function createTodoElement(todo) {
        const li = document.createElement('li');
        li.className = `todo-item ${todo.completed ? 'completed' : ''}`;
        if (activeAudios[todo.id]) {
            li.classList.add('ringing');
        }
        li.dataset.id = todo.id;

        const a = todo.alarm;

        li.innerHTML = `
            <div class="task-content">
                <input type="checkbox" class="custom-checkbox" aria-label="Mark task complete" ${todo.completed ? 'checked' : ''}>
                <div class="task-details">
                    <span class="task-text">${escapeHTML(todo.text)}</span>
                    ${a && a.hour ? `
                    <div class="task-meta">
                        <span class="alarm-time-display" title="Alarm Date & Time">
                            <i class='bx bx-calendar'></i> ${a.date}
                            <span style="margin-left: 12px; margin-right: 12px; border-left: 2px solid var(--border-glass); height: 12px;"></span>
                            <i class='bx bx-time-five'></i> 
                            ${a.hour}:${a.minute}:${a.second} ${a.ampm}
                        </span>
                        <button class="stop-alarm-btn" aria-label="Stop Alarm">
                            <i class='bx bx-bell-off'></i> Stop
                        </button>
                    </div>
                    ` : ''}
                </div>
            </div>
            <button class="delete-btn" aria-label="Delete Task">
                <i class='bx bx-trash'></i>
            </button>
        `;
        return li;
    }

    function renderTodos() {
        todoList.innerHTML = '';
        
        let filteredTodos = todos;
        if (currentFilter === 'active') {
            filteredTodos = todos.filter(t => !t.completed);
        } else if (currentFilter === 'completed') {
            filteredTodos = filteredTodos.filter(t => t.completed);
        }

        filteredTodos.slice().reverse().forEach(todo => {
            todoList.appendChild(createTodoElement(todo));
        });
        
        updateStats();

        if (filteredTodos.length === 0) {
            todoList.innerHTML = `
                <div style="text-align: center; color: var(--text-secondary); padding: 2rem 0; opacity: 0.7;">
                    <i class='bx bx-list-check' style="font-size: 3rem; margin-bottom: 0.5rem;"></i>
                    <p>${getEmptyStateMessage(currentFilter)}</p>
                </div>
            `;
        }
    }

    function getEmptyStateMessage(filter) {
        switch (filter) {
            case 'active': return 'No active tasks. Time to relax!';
            case 'completed': return 'No completed tasks yet.';
            default: return 'Your list is empty. Add a task above!';
        }
    }

    function escapeHTML(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
});
