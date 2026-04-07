import { useState, useCallback, useEffect } from 'react';
import { useSocket } from './hooks/useSocket';
import Login from './components/Login';
import Canvas from './components/Canvas';
import ChatPanel from './components/ChatPanel';
import HUD from './components/HUD';

function App() {
  const {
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
  } = useSocket();

  const [hasJoined, setHasJoined] = useState(false);
  const [proximityToast, setProximityToast] = useState(null);

  const handleJoin = useCallback((username) => {
    joinCosmos(username);
    setHasJoined(true);
  }, [joinCosmos]);

  const handleMove = useCallback((position) => {
    emitMove(position);
  }, [emitMove]);

  useEffect(() => {
    if (!lastProximityEvent) return;
    setProximityToast(lastProximityEvent);
    const timeout = setTimeout(() => setProximityToast(null), 2200);
    return () => clearTimeout(timeout);
  }, [lastProximityEvent]);

  // Show login screen if not joined
  if (!hasJoined || !currentUser) {
    return <Login onJoin={handleJoin} isConnected={isConnected} />;
  }

  return (
    <div className="w-full h-full relative">
      {/* Game canvas */}
      <Canvas
        currentUser={currentUser}
        otherUsers={otherUsers}
        connections={connections}
        worldConfig={worldConfig}
        onMove={handleMove}
      />

      {/* HUD overlay */}
      <HUD
        currentUser={currentUser}
        otherUsers={otherUsers}
        connections={connections}
        worldConfig={worldConfig}
      />

      {/* Chat panel (only visible when connected to someone) */}
      <ChatPanel
        connections={connections}
        messages={messages}
        typingUsers={typingUsers}
        onSendMessage={sendMessage}
        onTyping={emitTyping}
        onStopTyping={emitStopTyping}
        onClearRoomMessages={clearRoomMessages}
        currentUserId={currentUser.socketId}
      />

      {/* Connection status indicator */}
      {!isConnected && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 glass-card p-6 text-center">
          <div className="animate-spin w-8 h-8 border-2 border-t-transparent rounded-full mx-auto mb-3"
            style={{ borderColor: 'var(--cosmos-primary)', borderTopColor: 'transparent' }} />
          <p className="text-sm font-medium">Reconnecting to server...</p>
        </div>
      )}

      {proximityToast && (
        <div className="fixed left-1/2 bottom-24 -translate-x-1/2 z-50 glass-card-sm px-4 py-2 animate-fade-in-up">
          <p className="text-xs font-medium" style={{ color: 'var(--cosmos-text)' }}>
            {proximityToast.type === 'connect'
              ? `Connected to ${proximityToast.username}. Chat is now active.`
              : `${proximityToast.username} moved away. Chat disconnected.`}
          </p>
        </div>
      )}
    </div>
  );
}

export default App;
