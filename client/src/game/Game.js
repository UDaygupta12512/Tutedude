import * as PIXI from 'pixi.js';
import { createPlayerGraphics, createProximityCircle, createConnectionLine, updateConnectionLine } from './Player';
import { createWorld, createMinimap } from './World';

const MOVE_SPEED = 4;
const LERP_SPEED = 0.15;
const POSITION_UPDATE_INTERVAL = 33; // ~30fps

export class Game {
  constructor(canvasContainer, config) {
    this.config = config;
    this.app = null;
    this.worldContainer = null;
    this.playerContainer = null;
    this.uiContainer = null;
    this.localPlayer = null;
    this.localPlayerGraphics = null;
    this.proximityCircle = null;
    this.otherPlayers = new Map();
    this.connectionLines = new Map();
    this.keys = new Set();
    this.onMove = null;
    this.onPositionChange = null; // callback to update HUD coordinates
    this.lastPositionUpdate = 0;
    this.minimap = null;
    this.minimapDots = new Map();
    this.destroyed = false;
    this.connectedUsers = new Set();
    this.inputBlocked = false; // block movement while chat is focused
    this.ready = false;
    this._canvasContainer = canvasContainer;
    this._boundHandleResize = this.handleResize.bind(this);

    this.init(canvasContainer);
  }

  async init(container) {
    try {
      // Create PIXI application
      this.app = new PIXI.Application({
        width: window.innerWidth,
        height: window.innerHeight,
        backgroundColor: 0x080818,
        antialias: true,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
      });

      // Support both PixiJS v7 (app.view) and v8 (app.canvas)
      const canvas = this.app.canvas || this.app.view;
      container.appendChild(canvas);

      // World container (moves with camera)
      this.worldContainer = new PIXI.Container();
      this.app.stage.addChild(this.worldContainer);

      // Create world background
      const world = createWorld(this.config.worldWidth, this.config.worldHeight);
      this.worldContainer.addChild(world);

      // Connection lines layer (below players)
      this.connectionLinesContainer = new PIXI.Container();
      this.worldContainer.addChild(this.connectionLinesContainer);

      // Player container (within world)
      this.playerContainer = new PIXI.Container();
      this.worldContainer.addChild(this.playerContainer);

      // UI container (fixed on screen)
      this.uiContainer = new PIXI.Container();
      this.app.stage.addChild(this.uiContainer);

      // Minimap
      this.minimap = createMinimap(
        this.config.worldWidth,
        this.config.worldHeight,
        window.innerWidth,
        window.innerHeight
      );
      this.uiContainer.addChild(this.minimap.container);

      // Keyboard input
      this.setupKeyboard();

      // Window resize
      window.addEventListener('resize', this._boundHandleResize);

      // Game loop
      this.app.ticker.add(this.update.bind(this));

      this.ready = true;
    } catch (err) {
      console.error('Game init error:', err);
    }
  }

  setupKeyboard() {
    const onKeyDown = (e) => {
      // Don't capture if typing in an input/textarea
      if (this.inputBlocked) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        e.preventDefault(); // prevent page scroll
        this.keys.add(key);
      }
    };
    const onKeyUp = (e) => {
      this.keys.delete(e.key.toLowerCase());
    };

    // Also clear all keys on window blur (tab switch, etc.)
    const onBlur = () => {
      this.keys.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    this._keydownHandler = onKeyDown;
    this._keyupHandler = onKeyUp;
    this._blurHandler = onBlur;
  }

  setInputBlocked(blocked) {
    this.inputBlocked = blocked;
    if (blocked) this.keys.clear();
  }

  setLocalPlayer(userData) {
    if (!this.ready) {
      // Retry after a short delay if not ready yet
      setTimeout(() => this.setLocalPlayer(userData), 50);
      return;
    }

    if (this.localPlayerGraphics) {
      this.playerContainer.removeChild(this.localPlayerGraphics);
      this.localPlayerGraphics.destroy({ children: true });
    }
    if (this.proximityCircle) {
      this.playerContainer.removeChild(this.proximityCircle);
      this.proximityCircle.destroy({ children: true });
    }

    this.localPlayer = {
      socketId: userData.socketId,
      username: userData.username,
      avatarColor: userData.avatarColor,
      position: { ...userData.position }
    };

    // Create player graphics
    this.localPlayerGraphics = createPlayerGraphics(
      userData.username,
      userData.avatarColor,
      true
    );
    this.localPlayerGraphics.x = userData.position.x;
    this.localPlayerGraphics.y = userData.position.y;
    this.playerContainer.addChild(this.localPlayerGraphics);

    // Proximity circle
    this.proximityCircle = createProximityCircle(this.config.proximityRadius);
    this.proximityCircle.x = userData.position.x;
    this.proximityCircle.y = userData.position.y;
    this.playerContainer.addChildAt(this.proximityCircle, 0);

    // Instantly snap camera to player on first load
    this.snapCamera();

    // Add to minimap
    this.updateMinimapDot(userData.socketId, userData.position, userData.avatarColor, true);
  }

  addOtherPlayer(userData) {
    if (!this.ready) return;
    if (this.otherPlayers.has(userData.socketId)) return;

    const graphics = createPlayerGraphics(
      userData.username,
      userData.avatarColor,
      false
    );
    graphics.x = userData.position.x;
    graphics.y = userData.position.y;
    this.playerContainer.addChild(graphics);

    this.otherPlayers.set(userData.socketId, {
      graphics,
      targetPosition: { ...userData.position },
      currentPosition: { ...userData.position },
      userData
    });

    // Add to minimap
    this.updateMinimapDot(userData.socketId, userData.position, userData.avatarColor, false);
  }

  updateOtherPlayer(socketId, position) {
    const player = this.otherPlayers.get(socketId);
    if (player) {
      player.targetPosition = { ...position };
    }
    this.updateMinimapDot(socketId, position);
  }

  removeOtherPlayer(socketId) {
    const player = this.otherPlayers.get(socketId);
    if (player) {
      this.playerContainer.removeChild(player.graphics);
      player.graphics.destroy({ children: true });
      this.otherPlayers.delete(socketId);
    }
    this.removeConnectionLine(socketId);
    this.removeMinimapDot(socketId);
    this.connectedUsers.delete(socketId);
  }

  setConnectedUser(socketId) {
    this.connectedUsers.add(socketId);
    if (!this.connectionLines.has(socketId)) {
      const line = createConnectionLine();
      this.connectionLinesContainer.addChild(line);
      this.connectionLines.set(socketId, line);
    }
  }

  removeConnectedUser(socketId) {
    this.connectedUsers.delete(socketId);
    this.removeConnectionLine(socketId);
  }

  removeConnectionLine(socketId) {
    const line = this.connectionLines.get(socketId);
    if (line) {
      this.connectionLinesContainer.removeChild(line);
      line.destroy();
      this.connectionLines.delete(socketId);
    }
  }

  update(delta) {
    if (this.destroyed || !this.localPlayer) return;

    // Handle movement
    let dx = 0, dy = 0;

    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;

    // Normalize diagonal movement
    if (dx !== 0 && dy !== 0) {
      const len = Math.sqrt(dx * dx + dy * dy);
      dx /= len;
      dy /= len;
    }

    if (dx !== 0 || dy !== 0) {
      const speed = MOVE_SPEED * delta;
      this.localPlayer.position.x += dx * speed;
      this.localPlayer.position.y += dy * speed;

      // World bounds
      const padding = 30;
      this.localPlayer.position.x = Math.max(padding, Math.min(this.config.worldWidth - padding, this.localPlayer.position.x));
      this.localPlayer.position.y = Math.max(padding, Math.min(this.config.worldHeight - padding, this.localPlayer.position.y));

      // Update graphics
      this.localPlayerGraphics.x = this.localPlayer.position.x;
      this.localPlayerGraphics.y = this.localPlayer.position.y;
      this.proximityCircle.x = this.localPlayer.position.x;
      this.proximityCircle.y = this.localPlayer.position.y;

      // Center camera smoothly
      this.centerCamera();

      // Update minimap
      this.updateMinimapDot(
        this.localPlayer.socketId,
        this.localPlayer.position,
        this.localPlayer.avatarColor,
        true
      );

      // Notify React of position change (for HUD)
      this.onPositionChange?.(this.localPlayer.position);

      // Throttled position emit to server
      const now = Date.now();
      if (now - this.lastPositionUpdate > POSITION_UPDATE_INTERVAL) {
        this.lastPositionUpdate = now;
        this.onMove?.({
          x: Math.round(this.localPlayer.position.x),
          y: Math.round(this.localPlayer.position.y)
        });
      }
    }

    // Lerp other players to their target position
    for (const [socketId, player] of this.otherPlayers) {
      const dx2 = player.targetPosition.x - player.currentPosition.x;
      const dy2 = player.targetPosition.y - player.currentPosition.y;

      if (Math.abs(dx2) > 0.5 || Math.abs(dy2) > 0.5) {
        player.currentPosition.x += dx2 * LERP_SPEED;
        player.currentPosition.y += dy2 * LERP_SPEED;
        player.graphics.x = player.currentPosition.x;
        player.graphics.y = player.currentPosition.y;

        // Update minimap for moving other players
        this.updateMinimapDot(socketId, player.currentPosition, player.userData?.avatarColor);
      }

      // Update connection lines
      if (this.connectedUsers.has(socketId)) {
        const line = this.connectionLines.get(socketId);
        if (line && this.localPlayer) {
          const color = PIXI.utils.string2hex(player.userData?.avatarColor || '#6C63FF');
          updateConnectionLine(line, this.localPlayer.position, player.currentPosition, color);
        }
      }
    }

    // Always smoothly center camera (even when not moving, for catching up)
    this.centerCamera();
  }

  /**
   * Instantly snap camera to player (no smooth interpolation)
   */
  snapCamera() {
    if (!this.localPlayer || !this.app) return;

    const screenW = this.app.screen.width;
    const screenH = this.app.screen.height;

    let targetX = -this.localPlayer.position.x + screenW / 2;
    let targetY = -this.localPlayer.position.y + screenH / 2;

    targetX = Math.min(0, Math.max(-this.config.worldWidth + screenW, targetX));
    targetY = Math.min(0, Math.max(-this.config.worldHeight + screenH, targetY));

    this.worldContainer.x = targetX;
    this.worldContainer.y = targetY;
  }

  centerCamera() {
    if (!this.localPlayer || !this.app) return;

    const screenW = this.app.screen.width;
    const screenH = this.app.screen.height;

    let targetX = -this.localPlayer.position.x + screenW / 2;
    let targetY = -this.localPlayer.position.y + screenH / 2;

    // Clamp camera to world bounds
    targetX = Math.min(0, Math.max(-this.config.worldWidth + screenW, targetX));
    targetY = Math.min(0, Math.max(-this.config.worldHeight + screenH, targetY));

    // Smooth camera follow
    this.worldContainer.x += (targetX - this.worldContainer.x) * 0.12;
    this.worldContainer.y += (targetY - this.worldContainer.y) * 0.12;
  }

  handleResize() {
    if (this.destroyed || !this.app) return;

    this.app.renderer.resize(window.innerWidth, window.innerHeight);

    // Reposition minimap
    if (this.minimap) {
      this.minimap.container.x = window.innerWidth - this.minimap.size - 16;
      this.minimap.container.y = window.innerHeight - this.minimap.size - 16;
    }

    this.snapCamera();
  }

  updateMinimapDot(socketId, position, color = '#6C63FF', isLocal = false) {
    if (!this.minimap) return;

    let dot = this.minimapDots.get(socketId);
    if (!dot) {
      dot = new PIXI.Graphics();
      this.minimap.dotsContainer.addChild(dot);
      this.minimapDots.set(socketId, dot);
    }

    const { scale } = this.minimap;
    dot.clear();
    const hexColor = PIXI.utils.string2hex(color);
    
    if (isLocal) {
      dot.beginFill(hexColor, 1);
      dot.drawCircle(position.x * scale, position.y * scale, 4);
      dot.endFill();
      dot.lineStyle(1, 0xFFFFFF, 0.5);
      dot.drawCircle(position.x * scale, position.y * scale, 6);
    } else {
      dot.beginFill(hexColor, 0.8);
      dot.drawCircle(position.x * scale, position.y * scale, 3);
      dot.endFill();
    }
  }

  removeMinimapDot(socketId) {
    const dot = this.minimapDots.get(socketId);
    if (dot) {
      this.minimap?.dotsContainer.removeChild(dot);
      dot.destroy();
      this.minimapDots.delete(socketId);
    }
  }

  destroy() {
    this.destroyed = true;
    
    window.removeEventListener('keydown', this._keydownHandler);
    window.removeEventListener('keyup', this._keyupHandler);
    window.removeEventListener('blur', this._blurHandler);
    window.removeEventListener('resize', this._boundHandleResize);

    if (this.app) {
      this.app.destroy(true, { children: true, texture: true, baseTexture: true });
      this.app = null;
    }
  }
}
