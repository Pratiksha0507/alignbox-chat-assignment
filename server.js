// server.js
require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Read config from .env or fallback
const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'alignbox_chat';
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let pool;

// Initialize DB
async function initDB() {
  try {
    // create database if not exists
    const tmpConn = await mysql.createConnection({
      host: DB_HOST,
      user: DB_USER,
      password: DB_PASSWORD
    });
    await tmpConn.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\`;`);
    await tmpConn.end();

    // create pool
    pool = mysql.createPool({
      host: DB_HOST,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      waitForConnections: true,
      connectionLimit: 10
    });

    // create messages table if missing
    await pool.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL,
        message TEXT NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('Database ready:', DB_NAME);
  } catch (err) {
    console.error('DB Initialization Error:', err);
    process.exit(1);
  }
}

// API endpoint to get all messages
app.get('/api/messages', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM messages ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

// Socket.io for real-time chat
io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);

  socket.on('send_message', async (data) => {
    try {
      const { username = 'Anonymous', message } = data;
      if (!message || message.trim() === '') return;

      const [result] = await pool.query(
        'INSERT INTO messages (username, message) VALUES (?, ?)',
        [username, message]
      );

      const [rows] = await pool.query(
        'SELECT * FROM messages WHERE id = ?',
        [result.insertId]
      );

      const newMsg = rows[0];
      io.emit('new_message', newMsg);
    } catch (err) {
      console.error('send_message error', err);
    }
  });

  socket.on('disconnect', () => {
    console.log('Socket disconnected:', socket.id);
  });
});

// Catch-all route to serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server after initializing DB
initDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
});
