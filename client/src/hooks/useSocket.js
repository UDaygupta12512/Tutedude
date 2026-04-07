import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:3001';
const MAX_ROOM_MESSAGES = 120;

export function useSocket() {
  const socketRef = useRef(null);
  const joinedUsernameRef = useRef('');
  const [isConnected, setIsConnected] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [otherUsers, setOtherUsers] = useState(new Map());
  const [connections, setConnections] = useState(new Map()); // roomId -> { userId, username, avatarColor }
  const [messages, setMessages] = useState(new Map()); // roomId -> [messages]
  const [typingUsers, setTypingUsers] = useState(new Map()); // roomId -> [usernames]
  const [worldConfig, setWorldConfig] = useState(null);
  const [lastProximityEvent, setLastProximityEvent] = useState(null);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling']
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      console.log('🔌 Connected to server');

      // Auto-rejoin on reconnect to preserve user session flow.
      if (joinedUsernameRef.current) {
        socket.emit('join', { username: joinedUsernameRef.current });
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
      setConnections(new Map());
      setTypingUsers(new Map());
      setOtherUsers(new Map());
      console.log('❌ Disconnected from server');
    });

    // User joined successfully
    socket.on('joined', (data) => {
      setCurrentUser({
        socketId: data.socketId,
        username: data.username,
        avatarColor: data.avatarColor,
        position: data.position
      });
      setWorldConfig({
        width: data.worldSize.width,
        height: data.worldSize.height,
        proximityRadius: data.proximityRadius
      });
    });

    // Receive existing users
    socket.on('existingUsers', (users) => {
      const usersMap = new Map();
      users.forEach(user => {
        usersMap.set(user.socketId, user);
      });
      setOtherUsers(usersMap);
    });

    // New user joined
    socket.on('userJoined', (user) => {
      setOtherUsers(prev => {
        const next = new Map(prev);
        next.set(user.socketId, user);
        return next;
      });
    });

    // User moved
    socket.on('userMoved', (data) => {
      setOtherUsers(prev => {
        const next = new Map(prev);
        const user = next.get(data.socketId);
        if (user) {
          next.set(data.socketId, { ...user, position: data.position });
        }
        return next;
      });
    });

    // User left
    socket.on('userLeft', (data) => {
      setOtherUsers(prev => {
        const next = new Map(prev);
        next.delete(data.socketId);
        return next;
      });
      // Clean up connections
      setConnections(prev => {
        const next = new Map(prev);
        for (const [roomId, conn] of next) {
          if (conn.userId === data.socketId) {
            next.delete(roomId);
          }
        }
        return next;
      });
      setTypingUsers(prev => {
        const next = new Map();
        for (const [roomId, roomTyping] of prev) {
          next.set(roomId, roomTyping.filter(name => name !== data.username));
        }
        return next;
      });
    });

    // Proximity connect
    socket.on('proximityConnect', (data) => {
      setConnections(prev => {
        const next = new Map(prev);
        next.set(data.roomId, {
          userId: data.userId,
          username: data.username,
          avatarColor: data.avatarColor,
          roomId: data.roomId
        });
        return next;
      });
      setLastProximityEvent({
        type: 'connect',
        username: data.username,
        roomId: data.roomId,
        timestamp: Date.now()
      });
      // Initialize message array for this room
      setMessages(prev => {
        const next = new Map(prev);
        if (!next.has(data.roomId)) {
          next.set(data.roomId, []);
        }
        return next;
      });
    });

    // Proximity disconnect
    socket.on('proximityDisconnect', (data) => {
      const disconnectedName = data.username || 'User';
      setConnections(prev => {
        const next = new Map(prev);
        next.delete(data.roomId);
        return next;
      });
      setTypingUsers(prev => {
        const next = new Map(prev);
        next.delete(data.roomId);
        return next;
      });
      setLastProximityEvent({
        type: 'disconnect',
        username: disconnectedName,
        roomId: data.roomId,
        timestamp: Date.now()
      });
    });

    // Chat message
    socket.on('chatMessage', (data) => {
      setMessages(prev => {
        const next = new Map(prev);
        const roomMessages = next.get(data.roomId) || [];
        const updated = [...roomMessages, data].slice(-MAX_ROOM_MESSAGES);
        next.set(data.roomId, updated);
        return next;
      });
    });

    // Typing indicators
    socket.on('userTyping', (data) => {
      setTypingUsers(prev => {
        const next = new Map(prev);
        const roomTyping = next.get(data.roomId) || [];
        if (!roomTyping.includes(data.username)) {
          next.set(data.roomId, [...roomTyping, data.username]);
        }
        return next;
      });
    });

    socket.on('userStopTyping', (data) => {
      setTypingUsers(prev => {
        const next = new Map(prev);
        const roomTyping = next.get(data.roomId) || [];
        next.set(data.roomId, roomTyping.filter(name => name !== data.username));
        return next;
      });
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const joinCosmos = useCallback((username) => {
    joinedUsernameRef.current = username;
    socketRef.current?.emit('join', { username });
  }, []);

  const emitMove = useCallback((position) => {
    socketRef.current?.emit('move', { position });
  }, []);

  const sendMessage = useCallback((roomId, message) => {
    socketRef.current?.emit('chatMessage', { roomId, message });
  }, []);

  const emitTyping = useCallback((roomId) => {
    socketRef.current?.emit('typing', { roomId });
  }, []);

  const emitStopTyping = useCallback((roomId) => {
    socketRef.current?.emit('stopTyping', { roomId });
  }, []);

  const clearRoomMessages = useCallback((roomId) => {
    if (!roomId) return;
    setMessages(prev => {
      const next = new Map(prev);
      next.set(roomId, []);
      return next;
    });
  }, []);

  return {
    isConnected,
    currentUser,
    otherUsers,
    connections,
    messages,
    typingUsers,
    worldConfig,
    lastProximityEvent,
    joinCosmos,
    emitMove,
    sendMessage,
    emitTyping,
    emitStopTyping,
    clearRoomMessages
  };
}
