import { useState, useEffect, useRef, useMemo } from 'react';

export default function Login({ onJoin, isConnected }) {
  const [username, setUsername] = useState(() => localStorage.getItem('cosmos.username') || '');
  const [rememberMe, setRememberMe] = useState(() => {
    const saved = localStorage.getItem('cosmos.rememberMe');
    return saved === null ? true : saved === 'true';
  });
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef(null);
  const stars = useMemo(() => (
    Array.from({ length: 80 }).map((_, i) => ({
      id: i,
      size: Math.random() * 3 + 1,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      opacity: Math.random() * 0.6 + 0.2,
      duration: `${Math.random() * 3 + 2}s`,
      delay: `${Math.random() * 3}s`
    }))
  ), []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    localStorage.setItem('cosmos.rememberMe', String(rememberMe));
    if (rememberMe) {
      localStorage.setItem('cosmos.username', username);
    } else {
      localStorage.removeItem('cosmos.username');
    }
  }, [rememberMe, username]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (username.trim().length < 2) return;
    setIsLoading(true);
    onJoin(username.trim());
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: 'var(--cosmos-bg)' }}>
      <div className="cosmos-hero-bg" />
      <div className="cosmos-noise" />

      {/* Animated stars background */}
      <div className="absolute inset-0 overflow-hidden">
        {stars.map((star) => (
          <div
            key={star.id}
            className="absolute rounded-full"
            style={{
              width: `${star.size}px`,
              height: `${star.size}px`,
              left: star.left,
              top: star.top,
              background: 'white',
              opacity: star.opacity,
              animation: `star-twinkle ${star.duration} ease-in-out infinite`,
              animationDelay: star.delay,
            }}
          />
        ))}
      </div>

      {/* Login card */}
      <div className="glass-card p-8 w-full max-w-md mx-4 relative animate-fade-in-up">
        {/* Glow accent */}
        <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-32 h-1 rounded-full"
          style={{ background: 'var(--cosmos-gradient)' }} />

        <div className="text-center mb-8">
          {/* Logo */}
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-4 animate-float"
            style={{
              background: 'linear-gradient(135deg, rgba(80,212,255,0.2) 0%, rgba(110,245,200,0.2) 70%, rgba(255,142,83,0.16) 100%)',
              border: '1px solid rgba(80,212,255,0.3)'
            }}>
            <span className="text-4xl">🌌</span>
          </div>

          <h1 className="text-3xl font-bold mb-2" style={{ fontFamily: "'Syne', sans-serif", letterSpacing: '0.3px' }}>
            <span style={{ background: 'var(--cosmos-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Virtual Cosmos
            </span>
          </h1>
          <p style={{ color: 'var(--cosmos-text-muted)', fontSize: '14px', lineHeight: '1.6' }}>
            Enter a virtual space where proximity creates connection.<br/>
            Move close to others to start chatting.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: 'var(--cosmos-text-muted)' }}>
              Choose your identity
            </label>
            <input
              ref={inputRef}
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username..."
              maxLength={20}
              className="cosmos-input"
              title="Username"
              disabled={isLoading}
            />
          </div>

          <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--cosmos-text-muted)' }}>
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              title="Remember username"
            />
            Remember me on this device
          </label>

          <button
            type="submit"
            disabled={username.trim().length < 2 || isLoading || !isConnected}
            className="cosmos-btn w-full disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Entering Cosmos...
              </span>
            ) : (
              '🚀 Enter the Cosmos'
            )}
          </button>
        </form>

        {/* Connection status */}
        <div className="mt-4 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--cosmos-text-muted)' }}>
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`}
            style={{ boxShadow: isConnected ? '0 0 6px #43E97B' : '0 0 6px #FF6584' }} />
          {isConnected ? 'Connected to server' : 'Connecting...'}
        </div>

        {/* Feature highlights */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[
            { icon: '🎮', label: 'Move freely' },
            { icon: '💬', label: 'Chat nearby' },
            { icon: '👥', label: 'Real-time' },
          ].map((feature) => (
            <div key={feature.label} className="glass-card-sm p-3 text-center">
              <div className="text-lg mb-1">{feature.icon}</div>
              <div className="text-xs" style={{ color: 'var(--cosmos-text-muted)' }}>{feature.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
