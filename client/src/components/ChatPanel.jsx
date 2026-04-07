import { useState, useRef, useEffect, useCallback } from 'react';

export default function ChatPanel({ connections, messages, typingUsers, onSendMessage, onTyping, onStopTyping, onClearRoomMessages, currentUserId }) {
  const [activeRoom, setActiveRoom] = useState(null);
  const [inputValue, setInputValue] = useState('');
  const [isMinimized, setIsMinimized] = useState(false);
  const [unreadByRoom, setUnreadByRoom] = useState(new Map());
  const [lastSeenCounts, setLastSeenCounts] = useState(new Map());
  const [draftsByRoom, setDraftsByRoom] = useState(new Map());
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const quickReactions = ['👋', '🔥', '✨', '🎉', '👍'];

  const connectionsList = Array.from(connections.entries());

  // Auto-select first connection if none selected
  useEffect(() => {
    if (connectionsList.length > 0 && !activeRoom) {
      setActiveRoom(connectionsList[0][0]);
      setIsMinimized(false); // auto-open when first connection happens
    }
    // If active room disconnected, switch to another
    if (activeRoom && !connections.has(activeRoom)) {
      setActiveRoom(connectionsList.length > 0 ? connectionsList[0][0] : null);
    }
  }, [connections, activeRoom]);

  // Restore draft when switching rooms
  useEffect(() => {
    if (!activeRoom) return;
    setInputValue(draftsByRoom.get(activeRoom) || '');
  }, [activeRoom, draftsByRoom]);

  // Mark active room as read when panel is open
  useEffect(() => {
    if (!activeRoom || isMinimized) return;
    const roomMessages = messages.get(activeRoom) || [];
    setLastSeenCounts(prev => {
      const next = new Map(prev);
      next.set(activeRoom, roomMessages.length);
      return next;
    });
    setUnreadByRoom(prev => {
      const next = new Map(prev);
      next.set(activeRoom, 0);
      return next;
    });
  }, [activeRoom, isMinimized, messages]);

  // Compute unread counts for inactive rooms
  useEffect(() => {
    setUnreadByRoom(prev => {
      const next = new Map(prev);
      for (const [roomId] of connections) {
        const roomMessages = messages.get(roomId) || [];
        if (roomId === activeRoom && !isMinimized) {
          next.set(roomId, 0);
          continue;
        }
        const seenCount = lastSeenCounts.get(roomId) || 0;
        const unreadCount = roomMessages
          .slice(seenCount)
          .filter(msg => msg.senderId !== currentUserId).length;
        next.set(roomId, unreadCount);
      }
      return next;
    });
  }, [connections, messages, lastSeenCounts, activeRoom, isMinimized, currentUserId]);

  // Cleanup typing state/timers if panel unmounts or user loses all connections
  useEffect(() => {
    return () => {
      clearTimeout(typingTimeoutRef.current);
      if (activeRoom) {
        onStopTyping(activeRoom);
      }
    };
  }, [activeRoom, onStopTyping]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeRoom]);

  const handleSend = useCallback((e) => {
    e.preventDefault();
    if (!inputValue.trim() || !activeRoom) return;
    
    const cleanedMessage = inputValue.trim().slice(0, 180);
    onSendMessage(activeRoom, cleanedMessage);
    setDraftsByRoom(prev => {
      const next = new Map(prev);
      next.set(activeRoom, '');
      return next;
    });
    setInputValue('');
    onStopTyping(activeRoom);
    clearTimeout(typingTimeoutRef.current);
  }, [inputValue, activeRoom, onSendMessage, onStopTyping]);

  const handleInputChange = useCallback((e) => {
    const value = e.target.value.slice(0, 180);
    setInputValue(value);
    if (activeRoom) {
      setDraftsByRoom(prev => {
        const next = new Map(prev);
        next.set(activeRoom, value);
        return next;
      });
    }
    if (activeRoom) {
      onTyping(activeRoom);
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        onStopTyping(activeRoom);
      }, 2000);
    }
  }, [activeRoom, onTyping, onStopTyping]);

  const handleQuickReaction = useCallback((emoji) => {
    if (!activeRoom) return;
    onSendMessage(activeRoom, emoji);
    onStopTyping(activeRoom);
  }, [activeRoom, onSendMessage, onStopTyping]);

  const handleClearRoom = useCallback(() => {
    if (!activeRoom) return;
    onClearRoomMessages?.(activeRoom);
  }, [activeRoom, onClearRoomMessages]);

  // Block game movement when chat input is focused
  const handleFocus = useCallback(() => {
    window.__cosmos_onChatFocusChange?.(true);
  }, []);

  const handleBlur = useCallback(() => {
    window.__cosmos_onChatFocusChange?.(false);
  }, []);

  // Prevent keyboard events from reaching the game
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      e.currentTarget.blur();
      return;
    }
    e.stopPropagation();
  }, []);

  if (connectionsList.length === 0) return null;

  const roomMessages = activeRoom ? (messages.get(activeRoom) || []) : [];
  const roomTyping = activeRoom ? (typingUsers.get(activeRoom) || []) : [];
  const activeConnection = activeRoom ? connections.get(activeRoom) : null;
  const totalUnread = Array.from(unreadByRoom.values()).reduce((sum, count) => sum + count, 0);

  return (
    <div
      className={`fixed right-4 bottom-4 z-40 flex flex-col transition-all duration-300 ${isMinimized ? 'w-72' : 'w-80'}`}
      style={{ maxHeight: isMinimized ? '48px' : '480px' }}
    >
      {/* Chat Header */}
      <div
        className="glass-card px-4 py-3 flex items-center justify-between cursor-pointer select-none"
        onClick={() => setIsMinimized(!isMinimized)}
        style={{ borderBottom: isMinimized ? 'none' : '1px solid var(--cosmos-border)' }}
      >
        <div className="flex items-center gap-2">
          <div className="connection-dot" />
          <span className="font-semibold text-sm" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            💬 {connectionsList.length} Connection{connectionsList.length > 1 ? 's' : ''}
          </span>
          {totalUnread > 0 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
              style={{ background: 'var(--cosmos-accent-soft)', color: 'var(--cosmos-accent)' }}>
              {totalUnread}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isMinimized && roomMessages.length > 0 && (
            <div className="w-2 h-2 rounded-full bg-red-400" style={{ boxShadow: '0 0 6px #FF6584' }} />
          )}
          <svg
            className={`w-4 h-4 transition-transform duration-200 ${isMinimized ? 'rotate-180' : ''}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
            style={{ color: 'var(--cosmos-text-muted)' }}
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {!isMinimized && (
        <div className="glass-card flex flex-col animate-slide-in" style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0, maxHeight: '432px' }}>
          {/* Connection tabs */}
          {connectionsList.length > 1 && (
            <div className="flex gap-1 p-2 overflow-x-auto" style={{ borderBottom: '1px solid var(--cosmos-border)' }}>
              {connectionsList.map(([roomId, conn]) => (
                <button
                  key={roomId}
                  onClick={() => setActiveRoom(roomId)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    activeRoom === roomId ? 'text-white' : ''
                  }`}
                  style={{
                    background: activeRoom === roomId ? 'var(--cosmos-primary)' : 'var(--cosmos-surface-light)',
                    color: activeRoom === roomId ? 'white' : 'var(--cosmos-text-muted)',
                  }}
                >
                  <div
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ background: conn.avatarColor }}
                  />
                  {conn.username}
                  {(unreadByRoom.get(roomId) || 0) > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold"
                      style={{ background: 'var(--cosmos-accent-soft)', color: 'var(--cosmos-accent)' }}>
                      {unreadByRoom.get(roomId)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Active connection info */}
          {activeConnection && (
            <div className="px-4 py-2 flex items-center gap-2" style={{ borderBottom: '1px solid var(--cosmos-border)' }}>
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white"
                style={{ background: activeConnection.avatarColor }}
              >
                {activeConnection.username?.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="text-sm font-medium">{activeConnection.username}</div>
                <div className="text-xs" style={{ color: 'var(--cosmos-secondary)' }}>● In proximity</div>
              </div>
              <button
                type="button"
                onClick={handleClearRoom}
                className="ml-auto text-[11px] px-2 py-1 rounded-md"
                style={{ background: 'var(--cosmos-surface-light)', color: 'var(--cosmos-text-muted)' }}
                title="Clear messages in this room"
              >
                Clear
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3" style={{ minHeight: '200px', maxHeight: '280px' }}>
            {roomMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-8">
                <div className="text-3xl mb-2">👋</div>
                <p className="text-sm" style={{ color: 'var(--cosmos-text-muted)' }}>
                  You're connected! Say hello!
                </p>
              </div>
            ) : (
              roomMessages.map((msg, idx) => {
                const isOwn = msg.senderId === currentUserId;
                return (
                  <div
                    key={`${msg.timestamp}-${idx}`}
                    className={`chat-message flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[75%] ${isOwn ? 'order-2' : ''}`}>
                      {!isOwn && (
                        <div className="text-xs mb-1 font-medium" style={{ color: msg.senderColor || 'var(--cosmos-text-muted)' }}>
                          {msg.senderName}
                        </div>
                      )}
                      <div
                        className="px-3 py-2 rounded-xl text-sm wrap-break-word"
                        style={{
                          background: isOwn
                            ? 'var(--cosmos-primary)'
                            : 'var(--cosmos-surface-light)',
                          borderBottomRightRadius: isOwn ? '4px' : '12px',
                          borderBottomLeftRadius: isOwn ? '12px' : '4px',
                        }}
                      >
                        {msg.message}
                      </div>
                      <div className="text-xs mt-1" style={{ color: 'var(--cosmos-text-muted)', textAlign: isOwn ? 'right' : 'left' }}>
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Typing indicator */}
            {roomTyping.length > 0 && (
              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--cosmos-text-muted)' }}>
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: 'var(--cosmos-primary)', animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: 'var(--cosmos-primary)', animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: 'var(--cosmos-primary)', animationDelay: '300ms' }} />
                </div>
                {roomTyping.join(', ')} typing...
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSend} className="p-3 flex gap-2" style={{ borderTop: '1px solid var(--cosmos-border)' }}>
            <div className="flex-1 space-y-2">
              <div className="flex gap-1.5">
                {quickReactions.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleQuickReaction(emoji)}
                    title={`Send ${emoji}`}
                    className="px-2.5 py-1 rounded-lg text-sm transition-colors"
                    style={{ background: 'var(--cosmos-surface-light)' }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                onFocus={handleFocus}
                onBlur={handleBlur}
                placeholder="Type a message..."
                className="cosmos-input text-sm"
                style={{ padding: '10px 14px', borderRadius: '10px' }}
                autoComplete="off"
                title="Chat message"
              />
              <div className="text-[10px] text-right" style={{ color: 'var(--cosmos-text-muted)' }}>
                {inputValue.length}/180
              </div>
            </div>
            <button
              type="submit"
              disabled={!inputValue.trim()}
              title="Send message"
              className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 disabled:opacity-30 self-end"
              style={{
                background: inputValue.trim() ? 'var(--cosmos-primary)' : 'var(--cosmos-surface-light)',
              }}
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
