/**
 * Virtual Cosmos - Backend Server
 * Express + Socket.IO + MongoDB
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const { setupSocketHandlers } = require('./socket/handlers');
const User = require('./models/User');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 3001;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/virtual-cosmos';

// Middleware
const allowedOrigin = (origin, cb) => {
  // Allow non-browser requests (curl/postman) with no Origin header
  if (!origin) return cb(null, true);

  // Always allow the configured client url
  if (origin === CLIENT_URL) return cb(null, true);

  // Dev convenience: allow any localhost port (Vite may auto-increment ports)
  if (/^http:\/\/localhost:\d+$/.test(origin)) return cb(null, true);

  return cb(new Error(`CORS blocked for origin: ${origin}`));
};

app.use(cors({ origin: allowedOrigin, credentials: true }));
app.use(express.json());

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: allowedOrigin,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// REST endpoints
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

app.get('/api/stats', async (req, res) => {
  try {
    const onlineCount = await User.countDocuments({});
    res.json({ onlineUsers: onlineCount });
  } catch (err) {
    res.json({ onlineUsers: 0 });
  }
});

// Setup socket handlers
setupSocketHandlers(io);

// Connect to MongoDB & start server
async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');
    
    // Clean up stale sessions from previous runs
    await User.cleanupSessions();
    console.log('🧹 Cleaned up stale sessions');
  } catch (err) {
    console.warn('⚠️  MongoDB connection failed:', err.message);
    console.warn('   Server will run without persistence (in-memory only)');
  }

  server.listen(PORT, () => {
    console.log(`
    ╔══════════════════════════════════════╗
    ║     🌌 Virtual Cosmos Server 🌌      ║
    ║                                      ║
    ║   Port: ${PORT}                        ║
    ║   Client: ${CLIENT_URL}    ║
    ║   Status: Running                    ║
    ╚══════════════════════════════════════╝
    `);
  });
}

startServer();
