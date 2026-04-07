import { useEffect, useRef, useState, useCallback } from 'react';
import { Game } from '../game/Game';

export default function Canvas({ currentUser, otherUsers, connections, worldConfig, onMove }) {
  const containerRef = useRef(null);
  const gameRef = useRef(null);
  const currentUserRef = useRef(currentUser);
  const onMoveRef = useRef(onMove);
  const [livePosition, setLivePosition] = useState(null);

  // Keep refs current without restarting the game
  currentUserRef.current = currentUser;
  onMoveRef.current = onMove;

  // Expose livePosition up to parent (for HUD)
  const onPositionChange = useCallback((pos) => {
    setLivePosition({ x: Math.round(pos.x), y: Math.round(pos.y) });
  }, []);

  // Initialize game ONCE when worldConfig is available
  useEffect(() => {
    if (!containerRef.current || !worldConfig || gameRef.current) return;

    const game = new Game(containerRef.current, {
      worldWidth: worldConfig.width,
      worldHeight: worldConfig.height,
      proximityRadius: worldConfig.proximityRadius
    });

    // Use a ref-based callback so the game always calls the latest onMove
    game.onMove = (pos) => onMoveRef.current?.(pos);
    game.onPositionChange = onPositionChange;
    gameRef.current = game;

    // Set local player
    if (currentUserRef.current) {
      game.setLocalPlayer(currentUserRef.current);
    }

    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, [worldConfig]); // Only depend on worldConfig, not currentUser

  // Sync other players
  useEffect(() => {
    const game = gameRef.current;
    if (!game || !game.ready) return;

    // Track which socketIds exist in the new state
    const currentIds = new Set(otherUsers.keys());

    // Add/update players
    for (const [socketId, user] of otherUsers) {
      if (!game.otherPlayers.has(socketId)) {
        game.addOtherPlayer(user);
      } else {
        game.updateOtherPlayer(socketId, user.position);
      }
    }

    // Remove players that left
    const toRemove = [];
    for (const [socketId] of game.otherPlayers) {
      if (!currentIds.has(socketId)) {
        toRemove.push(socketId);
      }
    }
    toRemove.forEach(id => game.removeOtherPlayer(id));
  }, [otherUsers]);

  // Sync connections
  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;

    const currentConnectionUserIds = new Set();

    for (const [roomId, conn] of connections) {
      currentConnectionUserIds.add(conn.userId);
      if (!game.connectedUsers.has(conn.userId)) {
        game.setConnectedUser(conn.userId);
      }
    }

    // Remove old connections
    const toRemove = [];
    for (const userId of game.connectedUsers) {
      if (!currentConnectionUserIds.has(userId)) {
        toRemove.push(userId);
      }
    }
    toRemove.forEach(id => game.removeConnectedUser(id));
  }, [connections]);

  // Block game input when chat is focused
  const handleChatFocusChange = useCallback((isFocused) => {
    if (gameRef.current) {
      gameRef.current.setInputBlocked(isFocused);
    }
  }, []);

  return (
    <>
      <div
        ref={containerRef}
        id="game-canvas"
        className="fixed inset-0"
        style={{ cursor: 'default' }}
      />
      {/* Expose livePosition and chatFocus handler to parent via hidden data */}
      <HiddenBridge livePosition={livePosition} onChatFocusChange={handleChatFocusChange} />
    </>
  );
}

// This component is used by App to get livePosition and chatFocusChange
// It's a cleaner alternative to forwardRef for this use-case
function HiddenBridge({ livePosition, onChatFocusChange }) {
  // Store in window for cross-component communication
  useEffect(() => {
    window.__cosmos_livePosition = livePosition;
    window.__cosmos_onChatFocusChange = onChatFocusChange;
  }, [livePosition, onChatFocusChange]);
  return null;
}
