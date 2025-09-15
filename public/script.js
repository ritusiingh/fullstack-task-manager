// public/script.js

document.addEventListener('DOMContentLoaded', () => {
    const taskInput = document.getElementById('taskInput');
    const addTaskButton = document.getElementById('addTaskButton');
    const taskList = document.getElementById('taskList');

    // Dashboard elements
    const totalTasksCount = document.getElementById('totalTasksCount');
    const ongoingTasksCount = document.getElementById('ongoingTasksCount');
    const completedTasksCount = document.getElementById('completedTasksCount');

    // Chart elements
    const taskChartCanvas = document.getElementById('taskChart');
    let taskBarChart;

    // --- Chart Initialization ---
    function initializeChart() {
        if (!taskChartCanvas) {
            console.error("ERROR: Canvas element with ID 'taskChart' not found in the HTML!");
            return;
        }
        if (taskBarChart) {
            taskBarChart.destroy();
        }
        taskBarChart = new Chart(taskChartCanvas, {
            type: 'bar',
            data: {
                labels: ['Ongoing Tasks', 'Completed Tasks'],
                datasets: [{
                    label: 'Number of Tasks',
                    data: [0, 0],
                    backgroundColor: [
                        'rgba(255, 193, 7, 0.8)',
                        'rgba(40, 167, 69, 0.8)'
                    ],
                    borderColor: [
                        'rgba(255, 193, 7, 1)',
                        'rgba(40, 167, 69, 1)'
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false,
                    },
                    title: {
                        display: false,
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        title: {
                            display: true,
                            text: 'Count'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    // --- Helper Function to Render a Single Task ---
    function createTaskElement(task) {
        const li = document.createElement('li');
        li.dataset.id = task.id;
        if (task.completed) { li.classList.add('completed'); }
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = task.completed;
        checkbox.addEventListener('change', () => toggleTaskCompleted(task.id, checkbox.checked));
        const descriptionSpan = document.createElement('span');
        descriptionSpan.classList.add('task-description');
        descriptionSpan.textContent = task.description;
        const editInput = document.createElement('input');
        editInput.type = 'text';
        editInput.value = task.description;
        editInput.style.display = 'none';
        const actionsDiv = document.createElement('div');
        actionsDiv.classList.add('actions');
        const editButton = document.createElement('button');
        editButton.classList.add('edit-button');
        editButton.innerHTML = '&#9998;';
        editButton.title = 'Edit Task';
        editButton.addEventListener('click', () => enterEditMode(li, task, editInput, descriptionSpan));
        const deleteButton = document.createElement('button');
        deleteButton.classList.add('delete-button');
        deleteButton.innerHTML = '&#128465;';
        deleteButton.title = 'Delete Task';
        deleteButton.addEventListener('click', () => deleteTask(task.id));
        const saveButton = document.createElement('button');
        saveButton.classList.add('save-button');
        saveButton.textContent = 'Save';
        saveButton.style.display = 'none';
        saveButton.addEventListener('click', () => saveEditedTask(li, task.id, editInput.value, task.completed));
        const cancelButton = document.createElement('button');
        cancelButton.classList.add('cancel-button');
        cancelButton.textContent = 'Cancel';
        cancelButton.style.display = 'none';
        cancelButton.addEventListener('click', () => exitEditMode(li, task, editInput, descriptionSpan));
        actionsDiv.append(editButton, deleteButton, saveButton, cancelButton);
        li.append(checkbox, descriptionSpan, editInput, actionsDiv);
        return li;
    }

    // --- Function to Fetch and Update Dashboard Summary (and Chart) ---
    async function fetchTaskSummary() {
        try {
            const response = await fetch('/api/tasks/summary');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const summary = await response.json();

            // Update numerical dashboard
            totalTasksCount.textContent = summary.total;
            ongoingTasksCount.textContent = summary.ongoing;
            completedTasksCount.textContent = summary.completed;

            // Update Chart.js data
            if (taskBarChart) {
                taskBarChart.data.datasets[0].data = [summary.ongoing, summary.completed];
                taskBarChart.update();
            } else {
                console.warn("Chart not yet initialized when trying to update summary.");
            }

        } catch (error) {
            console.error('Error fetching task summary:', error);
        }
    }

    // --- Function to handle adding a new task ---
    // This function encapsulates the logic for adding a task
    // so it can be called by both the button click and the Enter key press.
    async function handleAddTask() {
        const description = taskInput.value.trim();
        if (description) {
            try {
                const response = await fetch('/api/tasks', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ description: description }),
                });

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                const newTask = await response.json();
                console.log('Task added:', newTask);
                taskInput.value = ''; // Clear input field
                fetchTasks(); // Refresh the list and summary
            } catch (error) {
                console.error('Error adding task:', error);
                alert('Failed to add task.');
            }
        } else {
            alert('Please enter a task description.');
        }
    }


    // --- CRUD Operations (Frontend to Backend via Fetch API) ---

    // READ: Fetch and display all tasks
    async function fetchTasks() {
        try {
            const response = await fetch('/api/tasks');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const tasks = await response.json();

            taskList.innerHTML = ''; // Clear existing list
            tasks.forEach(task => {
                taskList.appendChild(createTaskElement(task));
            });
            fetchTaskSummary(); // Update dashboard (numerical and graphical) after fetching tasks
        } catch (error) {
            console.error('Error fetching tasks:', error);
            taskList.innerHTML = '<li>Error loading tasks. Please try again.</li>';
        }
    }

    // CREATE: Add a new task (now calls handleAddTask)
    addTaskButton.addEventListener('click', handleAddTask); // Button click

    // *** FIX: Add event listener for Enter key on the input field ***
    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleAddTask();
        }
    });


    // UPDATE: Toggle task completion status
    async function toggleTaskCompleted(id, completed) {
        const li = taskList.querySelector(`li[data-id="${id}"]`);
        const descriptionSpan = li.querySelector('.task-description');
        const currentDescription = descriptionSpan.textContent;

        try {
            const response = await fetch(`/api/tasks/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ description: currentDescription, completed: completed }),
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            if (completed) {
                li.classList.add('completed');
            } else {
                li.classList.remove('completed');
            }
            console.log(`Task ${id} completion status updated to ${completed}`);
            fetchTaskSummary();
        } catch (error) {
            console.error('Error updating task completion:', error);
            alert('Failed to update task completion.');
            const checkbox = li.querySelector('input[type="checkbox"]');
            checkbox.checked = !completed;
        }
    }

    // UPDATE: Save edited task description
    async function saveEditedTask(li, id, newDescription, currentCompletedStatus) {
        if (!newDescription.trim()) {
            alert('Task description cannot be empty.');
            return;
        }

        try {
            const response = await fetch(`/api/tasks/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ description: newDescription.trim(), completed: currentCompletedStatus }),
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const descriptionSpan = li.querySelector('.task-description');
            descriptionSpan.textContent = newDescription.trim();
            exitEditMode(li, { id, description: newDescription.trim(), completed: currentCompletedStatus }, li.querySelector('input[type="text"]'), descriptionSpan);
            console.log(`Task ${id} description updated to "${newDescription}"`);
        } catch (error) {
            console.error('Error saving edited task:', error);
            alert('Failed to save edited task.');
        }
    }

    // DELETE: Delete a task
    async function deleteTask(id) {
        if (!confirm('Are you sure you want to delete this task?')) {
            return;
        }
        try {
            const response = await fetch(`/api/tasks/${id}`, {
                method: 'DELETE',
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            console.log('Task deleted:', id);
            fetchTasks();
        } catch (error) {
            console.error('Error deleting task:', error);
            alert('Failed to delete task.');
        }
    }

    // --- UI/Edit Mode Functions ---
    function enterEditMode(li, task, editInput, descriptionSpan) {
        li.classList.add('editing');
        descriptionSpan.style.display = 'none';
        editInput.style.display = 'inline-block';
        editInput.value = task.description;
        editInput.focus();

        li.querySelector('.edit-button').style.display = 'none';
        li.querySelector('.delete-button').style.display = 'none';
        li.querySelector('.save-button').style.display = 'inline-block';
        li.querySelector('.cancel-button').style.display = 'inline-block';

        editInput.onkeypress = (e) => {
            if (e.key === 'Enter') {
                saveEditedTask(li, task.id, editInput.value, task.completed);
            }
        };
    }

    function exitEditMode(li, task, editInput, descriptionSpan) {
        li.classList.remove('editing');
        descriptionSpan.style.display = 'inline-block';
        editInput.style.display = 'none';
        editInput.value = task.description;

        li.querySelector('.edit-button').style.display = 'inline-block';
        li.querySelector('.delete-button').style.display = 'inline-block';
        li.querySelector('.save-button').style.display = 'none';
        li.querySelector('.cancel-button').style.display = 'none';

        editInput.onkeypress = null;
    }

    // --- Initial Setup ---
    initializeChart();
    fetchTasks();
});
