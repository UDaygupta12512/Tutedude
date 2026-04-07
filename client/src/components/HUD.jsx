import { useState, useEffect, useMemo } from 'react';

export default function HUD({ currentUser, otherUsers, connections, worldConfig }) {
  const connectionsList = Array.from(connections.values());
  const userCount = otherUsers.size + 1;

  // Live position from the game engine (updates as player moves)
  const [pos, setPos] = useState({ x: currentUser.position?.x || 0, y: currentUser.position?.y || 0 });

  useEffect(() => {
    // Poll the live position from the game engine
    const interval = setInterval(() => {
      const live = window.__cosmos_livePosition;
      if (live) {
        setPos(live);
      }
    }, 100); // update HUD at 10fps — smooth enough for display
    return () => clearInterval(interval);
  }, []);

  const nearestUser = useMemo(() => {
    const others = Array.from(otherUsers.values());
    if (others.length === 0) return null;

    let best = null;
    for (const user of others) {
      const dx = (user.position?.x || 0) - pos.x;
      const dy = (user.position?.y || 0) - pos.y;
      const distance = Math.round(Math.sqrt(dx * dx + dy * dy));
      if (!best || distance < best.distance) {
        best = { username: user.username, distance };
      }
    }
    return best;
  }, [otherUsers, pos.x, pos.y]);

  const proximityRadius = worldConfig?.proximityRadius || 0;
  const hasActiveConnection = connectionsList.length > 0;
  const hasOtherUsers = otherUsers.size > 0;

  // Determine contextual chat status
  const chatStatus = useMemo(() => {
    if (hasActiveConnection) {
      return {
        label: `Chat: Connected (${connectionsList.length})`,
        bgColor: 'var(--cosmos-secondary-soft)',
        textColor: 'var(--cosmos-secondary)',
        dotColor: '#43E97B'
      };
    }
    if (hasOtherUsers && nearestUser) {
      if (nearestUser.distance <= proximityRadius * 1.5) {
        return {
          label: `Chat: Disconnected (almost in range — ${nearestUser.distance}px)`,
          bgColor: 'rgba(247, 151, 30, 0.15)',
          textColor: '#F7971E',
          dotColor: '#F7971E'
        };
      }
      return {
        label: 'Chat: Disconnected (out of range)',
        bgColor: 'var(--cosmos-accent-soft)',
        textColor: 'var(--cosmos-accent)',
        dotColor: '#FF6584'
      };
    }
    return {
      label: 'Chat: Disconnected (no users nearby)',
      bgColor: 'var(--cosmos-accent-soft)',
      textColor: 'var(--cosmos-accent)',
      dotColor: '#FF6584'
    };
  }, [hasActiveConnection, hasOtherUsers, nearestUser, connectionsList.length, proximityRadius]);

  const zoneLabel = useMemo(() => {
    if (!worldConfig?.width || !worldConfig?.height) return 'Unknown Sector';
    const horizontal = pos.x < worldConfig.width / 2 ? 'West' : 'East';
    const vertical = pos.y < worldConfig.height / 2 ? 'North' : 'South';
    return `${vertical}-${horizontal} Sector`;
  }, [pos.x, pos.y, worldConfig]);

  return (
    <>
      {/* Top-left: User info */}
      <div className="fixed top-4 left-4 z-30 glass-card-sm px-4 py-3 flex items-center gap-3 animate-fade-in-up">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white"
          style={{ background: currentUser.avatarColor }}
        >
          {currentUser.username?.charAt(0).toUpperCase()}
        </div>
        <div>
          <div className="text-sm font-semibold">{currentUser.username}</div>
          <div className="text-xs flex items-center gap-1.5" style={{ color: 'var(--cosmos-text-muted)' }}>
            <span>({pos.x}, {pos.y})</span>
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--cosmos-secondary)' }}>
            {zoneLabel}
          </div>
        </div>
      </div>

      {/* Top-center: Title */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 glass-card-sm px-5 py-2 animate-fade-in-up"
        style={{ animationDelay: '0.1s' }}>
        <div className="flex items-center gap-2">
          <span className="text-lg">🌌</span>
          <span className="font-bold text-sm" style={{
            fontFamily: "'Space Grotesk', sans-serif",
            background: 'var(--cosmos-gradient)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent'
          }}>
            Virtual Cosmos
          </span>
        </div>
      </div>

      {/* Top-right: Online users */}
      <div className="fixed top-4 right-4 z-30 glass-card-sm px-4 py-3 animate-fade-in-up"
        style={{ animationDelay: '0.2s' }}>
        <div className="flex items-center gap-2">
          <div className="flex -space-x-2">
            {Array.from(otherUsers.values()).slice(0, 5).map((user) => (
              <div
                key={user.socketId}
                className="w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold text-white"
                style={{ background: user.avatarColor, borderColor: 'var(--cosmos-bg)' }}
                title={user.username}
              >
                {user.username?.charAt(0).toUpperCase()}
              </div>
            ))}
            {otherUsers.size > 5 && (
              <div className="w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs"
                style={{ background: 'var(--cosmos-surface-light)', borderColor: 'var(--cosmos-bg)', color: 'var(--cosmos-text-muted)' }}>
                +{otherUsers.size - 5}
              </div>
            )}
          </div>
          <div className="text-sm" style={{ color: 'var(--cosmos-text-muted)' }}>
            <span className="font-semibold" style={{ color: 'var(--cosmos-text)' }}>{userCount}</span> Online
          </div>
        </div>
        <div className="mt-2 text-xs" style={{ color: 'var(--cosmos-text-muted)' }}>
          {nearestUser
            ? <>
                Nearest: {nearestUser.username} ({nearestUser.distance}px / {proximityRadius}px)
                {nearestUser.distance <= proximityRadius && (
                  <span style={{ color: 'var(--cosmos-secondary)', marginLeft: '4px' }}>● In range</span>
                )}
              </>
            : 'Nearest: no one nearby'}
        </div>
      </div>

      {/* Bottom-left: Controls hint */}
      <div className="fixed bottom-4 left-4 z-30 glass-card-sm px-4 py-3 animate-fade-in-up"
        style={{ animationDelay: '0.3s' }}>
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-center gap-1">
            <div className="flex gap-1">
              <kbd className="w-6 h-6 rounded flex items-center justify-center text-xs font-mono"
                style={{ background: 'var(--cosmos-surface-light)', border: '1px solid var(--cosmos-border)' }}>
                W
              </kbd>
            </div>
            <div className="flex gap-1">
              <kbd className="w-6 h-6 rounded flex items-center justify-center text-xs font-mono"
                style={{ background: 'var(--cosmos-surface-light)', border: '1px solid var(--cosmos-border)' }}>
                A
              </kbd>
              <kbd className="w-6 h-6 rounded flex items-center justify-center text-xs font-mono"
                style={{ background: 'var(--cosmos-surface-light)', border: '1px solid var(--cosmos-border)' }}>
                S
              </kbd>
              <kbd className="w-6 h-6 rounded flex items-center justify-center text-xs font-mono"
                style={{ background: 'var(--cosmos-surface-light)', border: '1px solid var(--cosmos-border)' }}>
                D
              </kbd>
            </div>
          </div>
          <div className="text-xs" style={{ color: 'var(--cosmos-text-muted)' }}>
            Move around
          </div>
        </div>
      </div>

      {/* Active connections panel */}
      {connectionsList.length > 0 && (
        <div className="fixed left-4 top-20 z-30 glass-card-sm p-3 animate-slide-in"
          style={{ maxWidth: '220px' }}>
          <div className="text-xs font-semibold mb-2 flex items-center gap-1.5"
            style={{ color: 'var(--cosmos-secondary)' }}>
            <div className="connection-dot" style={{ width: '6px', height: '6px' }} />
            Active Connections
          </div>
          {connectionsList.map((conn) => (
            <div key={conn.roomId} className="flex items-center gap-2 py-1.5">
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white"
                style={{ background: conn.avatarColor }}
              >
                {conn.username?.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-medium">{conn.username}</span>
            </div>
          ))}
        </div>
      )}

      <div className="fixed right-4 bottom-4 z-30 glass-card-sm px-3 py-2 animate-fade-in-up"
        style={{ animationDelay: '0.35s' }}>
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full"
            style={{
              background: chatStatus.bgColor,
              color: chatStatus.textColor
            }}>
            <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: chatStatus.dotColor }} />
            {chatStatus.label}
          </span>
          <span className="px-2 py-0.5 rounded-full"
            style={{ background: 'var(--cosmos-primary-soft)', color: 'var(--cosmos-primary)' }}>
            Active rooms: {connectionsList.length}
          </span>
          <span className="px-2 py-0.5 rounded-full"
            style={{ background: 'var(--cosmos-secondary-soft)', color: 'var(--cosmos-secondary)' }}>
            World: {worldConfig?.width || 0}x{worldConfig?.height || 0}
          </span>
        </div>
      </div>
    </>
  );
}
