/**
 * Socket.IO Event Handlers
 * Manages real-time user interactions
 */

const User = require('../models/User');
const { checkProximity, getChatRoomId, PROXIMITY_RADIUS } = require('./proximity');

// In-memory user store for fast access
const users = new Map();
const PROXIMITY_RECHECK_MS = 250;

// Throttle MongoDB writes per user
const lastDbWrite = new Map();
const DB_WRITE_INTERVAL = 2000; // write to DB at most every 2s per user

// Avatar color palette
const COLORS = [
  '#6C63FF', '#FF6584', '#43E97B', '#F7971E',
  '#00C9FF', '#FC5C7D', '#FDCB6E', '#6C5CE7',
  '#00B894', '#E17055', '#74B9FF', '#A29BFE',
  '#FD79A8', '#55E6C1', '#F8C291', '#82CCDD'
];

function getRandomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function getRandomPosition() {
  // Spawn users near the central band so proximity interactions are easier to discover.
  const center = 1000;
  const spread = 360;
  return {
    x: Math.max(120, Math.min(1880, center + (Math.random() * 2 - 1) * spread)),
    y: Math.max(120, Math.min(1880, center + (Math.random() * 2 - 1) * spread))
  };
}

function setupSocketHandlers(io) {
  // Periodic reconciliation ensures proximity state stays correct
  // even if a move event is dropped or delayed.
  setInterval(() => {
    for (const [userId] of users) {
      const { newConnections, disconnections } = checkProximity(users, userId);

      for (const conn of newConnections) {
        handleNewConnection(io, conn, users);
      }

      for (const disc of disconnections) {
        handleDisconnection(io, disc, users);
      }
    }
  }, PROXIMITY_RECHECK_MS);

  io.on('connection', (socket) => {
    console.log(`🔌 User connected: ${socket.id}`);

    // Handle user joining the cosmos
    socket.on('join', async (data) => {
      const { username } = data;
      const position = getRandomPosition();
      const avatarColor = getRandomColor();

      const userData = {
        socketId: socket.id,
        username: username || `User_${socket.id.slice(0, 4)}`,
        avatarColor,
        position,
        connectedTo: []
      };

      // Store in memory
      users.set(socket.id, userData);

      // Store in MongoDB
      try {
        await User.create({
          socketId: socket.id,
          username: userData.username,
          avatarColor,
          position
        });
      } catch (err) {
        console.error('MongoDB save error:', err.message);
      }

      // Send the user their own data
      socket.emit('joined', {
        ...userData,
        worldSize: { width: 2000, height: 2000 },
        proximityRadius: PROXIMITY_RADIUS
      });

      // Broadcast to all other users
      socket.broadcast.emit('userJoined', userData);

      // Send existing users to the new user
      const existingUsers = [];
      for (const [id, user] of users) {
        if (id !== socket.id) {
          existingUsers.push(user);
        }
      }
      socket.emit('existingUsers', existingUsers);

      // Check initial proximity (in case user spawns near someone)
      const { newConnections } = checkProximity(users, socket.id);
      for (const conn of newConnections) {
        handleNewConnection(io, conn, users);
      }

      console.log(`👤 ${userData.username} joined the cosmos at (${Math.round(position.x)}, ${Math.round(position.y)})`);
    });

    // Handle position updates
    socket.on('move', async (data) => {
      const user = users.get(socket.id);
      if (!user) return;

      // Validate position data
      if (!data.position || typeof data.position.x !== 'number' || typeof data.position.y !== 'number') return;

      // Clamp position to world bounds
      user.position = {
        x: Math.max(0, Math.min(2000, data.position.x)),
        y: Math.max(0, Math.min(2000, data.position.y))
      };

      // Check proximity changes
      const { newConnections, disconnections } = checkProximity(users, socket.id);

      // Handle new connections
      for (const conn of newConnections) {
        handleNewConnection(io, conn, users);
      }

      // Handle disconnections
      for (const disc of disconnections) {
        handleDisconnection(io, disc, users);
      }

      // Broadcast position to all other users
      socket.broadcast.emit('userMoved', {
        socketId: socket.id,
        position: user.position
      });

      // Throttled MongoDB update
      const now = Date.now();
      const lastWrite = lastDbWrite.get(socket.id) || 0;
      if (now - lastWrite > DB_WRITE_INTERVAL) {
        lastDbWrite.set(socket.id, now);
        try {
          await User.updateOne(
            { socketId: socket.id },
            { position: user.position, connectedTo: user.connectedTo }
          );
        } catch (err) {
          // Silently fail for position updates
        }
      }
    });

    // Handle chat messages
    socket.on('chatMessage', (data) => {
      const user = users.get(socket.id);
      if (!user) return;

      const { roomId, message } = data;

      // Validate message
      if (!roomId || !message || typeof message !== 'string') return;
      if (!canUseRoom(socket, user, roomId)) return;
      const trimmed = message.trim().slice(0, 500); // limit message length
      if (!trimmed) return;

      // Broadcast message to the room
      io.to(roomId).emit('chatMessage', {
        senderId: socket.id,
        senderName: user.username,
        senderColor: user.avatarColor,
        message: trimmed,
        roomId,
        timestamp: Date.now()
      });
    });

    // Handle typing indicator
    socket.on('typing', (data) => {
      const user = users.get(socket.id);
      if (!user || !data.roomId) return;
      if (!canUseRoom(socket, user, data.roomId)) return;

      socket.to(data.roomId).emit('userTyping', {
        userId: socket.id,
        username: user.username,
        roomId: data.roomId
      });
    });

    socket.on('stopTyping', (data) => {
      const user = users.get(socket.id);
      if (!user || !data.roomId) return;
      if (!canUseRoom(socket, user, data.roomId)) return;
      socket.to(data.roomId).emit('userStopTyping', {
        userId: socket.id,
        username: user.username,
        roomId: data.roomId
      });
    });

    // Handle disconnect
    socket.on('disconnect', async () => {
      const user = users.get(socket.id);
      if (!user) return;

      // Clean up connections — notify each connected user
      for (const connectedId of user.connectedTo) {
        const otherUser = users.get(connectedId);
        if (otherUser) {
          otherUser.connectedTo = otherUser.connectedTo.filter(id => id !== socket.id);
          const roomId = getChatRoomId(socket.id, connectedId);
          
          // Emit directly to the other user's socket (not to the room,
          // since the disconnected user has already left)
          const otherSocket = io.sockets.sockets.get(connectedId);
          if (otherSocket) {
            otherSocket.emit('proximityDisconnect', {
              userId: socket.id,
              username: user.username,
              roomId
            });
            otherSocket.leave(roomId);
          }
        }
      }

      // Remove from memory
      users.delete(socket.id);
      lastDbWrite.delete(socket.id);

      // Broadcast user left
      io.emit('userLeft', {
        socketId: socket.id,
        username: user.username
      });

      // Remove from MongoDB
      try {
        await User.deleteOne({ socketId: socket.id });
      } catch (err) {
        console.error('MongoDB delete error:', err.message);
      }

      console.log(`👋 ${user.username} left the cosmos`);
    });
  });
}

/**
 * Handle a new proximity connection between two users
 */
function handleNewConnection(io, conn, users) {
  const user = users.get(conn.user1);
  const otherUser = users.get(conn.user2);
  if (!user || !otherUser) return;

  const roomId = getChatRoomId(conn.user1, conn.user2);

  // Update connection lists (avoid duplicates)
  if (!user.connectedTo.includes(conn.user2)) {
    user.connectedTo.push(conn.user2);
  }
  if (!otherUser.connectedTo.includes(conn.user1)) {
    otherUser.connectedTo.push(conn.user1);
  }

  // Both users join the chat room
  const sock1 = io.sockets.sockets.get(conn.user1);
  const otherSocket = io.sockets.sockets.get(conn.user2);
  if (sock1) {
    sock1.join(roomId);
  }
  if (otherSocket) {
    otherSocket.join(roomId);
  }

  // Notify both users directly (not via room, to ensure delivery)
  if (sock1) {
    sock1.emit('proximityConnect', {
      userId: conn.user2,
      username: otherUser.username,
      avatarColor: otherUser.avatarColor,
      roomId,
      distance: conn.distance
    });
  }
  if (otherSocket) {
    otherSocket.emit('proximityConnect', {
      userId: conn.user1,
      username: user.username,
      avatarColor: user.avatarColor,
      roomId,
      distance: conn.distance
    });
  }

  console.log(`💬 ${user.username} ↔ ${otherUser.username} connected (room: ${roomId.slice(0, 8)}...)`);
}

/**
 * Handle a proximity disconnection between two users
 */
function handleDisconnection(io, disc, users) {
  const user = users.get(disc.user1);
  const otherUser = users.get(disc.user2);

  const roomId = getChatRoomId(disc.user1, disc.user2);

  // Update connection lists
  if (user) {
    user.connectedTo = user.connectedTo.filter(id => id !== disc.user2);
  }
  if (otherUser) {
    otherUser.connectedTo = otherUser.connectedTo.filter(id => id !== disc.user1);
  }

  // Notify both users BEFORE leaving the room
  const sock1 = io.sockets.sockets.get(disc.user1);
  const sock2 = io.sockets.sockets.get(disc.user2);
  
  if (sock1) {
    sock1.emit('proximityDisconnect', {
      userId: disc.user2,
      username: otherUser?.username,
      roomId
    });
    sock1.leave(roomId);
  }
  if (sock2) {
    sock2.emit('proximityDisconnect', {
      userId: disc.user1,
      username: user?.username,
      roomId
    });
    sock2.leave(roomId);
  }

  console.log(`🔇 ${user?.username} ↔ ${otherUser?.username} disconnected`);
}

function canUseRoom(socket, user, roomId) {
  if (!roomId || !user || !socket?.id) return false;

  // Must map to one of the user's currently connected peers.
  const matchesActivePeer = user.connectedTo.some((otherId) => getChatRoomId(socket.id, otherId) === roomId);
  if (!matchesActivePeer) return false;

  // Must still be joined in Socket.IO room.
  if (!socket.rooms.has(roomId)) return false;

  return true;
}

module.exports = { setupSocketHandlers };
