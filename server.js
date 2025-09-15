const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3000;
// Middleware to parse JSON bodies
app.use(express.json());
// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Initialize SQLite Database
const db = new sqlite3.Database('./tasks.db', (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        // Create table if it doesn't exist
        db.run(`CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            description TEXT NOT NULL,
            completed BOOLEAN DEFAULT FALSE
        )`, (err) => {
            if (err) {
                console.error('Error creating table:', err.message);
            } else {
                console.log('Table "tasks" created or already exists.');
            }
        });
    }
});
// --- API Endpoints ---

// 1. GET all tasks
app.get('/api/tasks', (req, res) => {
    db.all('SELECT * FROM tasks ORDER BY id DESC', [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

// 2. POST a new task
app.post('/api/tasks', (req, res) => {
    const { description } = req.body;
    if (!description) {
        return res.status(400).json({ error: 'Description is required' });
    }

    db.run('INSERT INTO tasks (description, completed) VALUES (?, ?)', [description, false], function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.status(201).json({ id: this.lastID, description: description, completed: false });
    });
});
// 3. PUT (Update) an existing task
app.put('/api/tasks/:id', (req, res) => {
    const taskId = req.params.id;
    const { description, completed } = req.body;

    if (!description || typeof completed === 'undefined') {
        return res.status(400).json({ error: 'Description and completed status are required' });
    }

    db.run('UPDATE tasks SET description = ?, completed = ? WHERE id = ?', [description, completed, taskId], function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Task not found' });
        }
        res.json({ id: taskId, description, completed });
    });
});
// 4. DELETE a task
app.delete('/api/tasks/:id', (req, res) => {
    const taskId = req.params.id;

    db.run('DELETE FROM tasks WHERE id = ?', taskId, function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Task not found' });
        }
        res.status(204).send(); // 204 No Content for successful deletion
    });
});
// 5. GET Task Summary (for dashboard)
app.get('/api/tasks/summary', (req, res) => {
    // Count completed tasks
    db.get('SELECT COUNT(*) AS completedCount FROM tasks WHERE completed = TRUE', [], (err, completedRow) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }

        // Count ongoing tasks
        db.get('SELECT COUNT(*) AS ongoingCount FROM tasks WHERE completed = FALSE', [], (err, ongoingRow) => {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }

            const totalCount = completedRow.completedCount + ongoingRow.ongoingCount;

            res.json({
                total: totalCount,
                completed: completedRow.completedCount,
                ongoing: ongoingRow.ongoingCount
            });
        });
    });
});


// Start the server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
