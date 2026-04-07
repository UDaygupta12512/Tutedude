import * as PIXI from 'pixi.js';

/**
 * Creates the world background with grid and decorations
 */
export function createWorld(worldWidth, worldHeight) {
  const container = new PIXI.Container();

  // Deep space background
  const bg = new PIXI.Graphics();
  bg.beginFill(0x080818);
  bg.drawRect(0, 0, worldWidth, worldHeight);
  bg.endFill();
  container.addChild(bg);

  // Subtle grid
  const grid = new PIXI.Graphics();
  grid.lineStyle(1, 0x1a1a3a, 0.3);
  
  const gridSize = 80;
  for (let x = 0; x <= worldWidth; x += gridSize) {
    grid.moveTo(x, 0);
    grid.lineTo(x, worldHeight);
  }
  for (let y = 0; y <= worldHeight; y += gridSize) {
    grid.moveTo(0, y);
    grid.lineTo(worldWidth, y);
  }
  container.addChild(grid);

  // Larger grid overlay (every 4th line)
  const majorGrid = new PIXI.Graphics();
  majorGrid.lineStyle(1, 0x1a1a3a, 0.5);
  for (let x = 0; x <= worldWidth; x += gridSize * 4) {
    majorGrid.moveTo(x, 0);
    majorGrid.lineTo(x, worldHeight);
  }
  for (let y = 0; y <= worldHeight; y += gridSize * 4) {
    majorGrid.moveTo(0, y);
    majorGrid.lineTo(worldWidth, y);
  }
  container.addChild(majorGrid);

  // Stars / particles (background layer)
  const stars = new PIXI.Graphics();
  for (let i = 0; i < 300; i++) {
    const x = Math.random() * worldWidth;
    const y = Math.random() * worldHeight;
    const size = Math.random() * 2 + 0.5;
    const alpha = Math.random() * 0.6 + 0.2;
    
    stars.beginFill(0xFFFFFF, alpha);
    stars.drawCircle(x, y, size);
    stars.endFill();
  }
  container.addChild(stars);

  // Brighter accent stars
  const brightStars = new PIXI.Graphics();
  for (let i = 0; i < 30; i++) {
    const x = Math.random() * worldWidth;
    const y = Math.random() * worldHeight;
    
    brightStars.beginFill(0xFFFFFF, 0.8);
    brightStars.drawCircle(x, y, 1.5);
    brightStars.endFill();
    
    // Glow around bright stars
    brightStars.beginFill(0xFFFFFF, 0.1);
    brightStars.drawCircle(x, y, 6);
    brightStars.endFill();
  }
  container.addChild(brightStars);

  // Nebula effects (colored blobs)
  const nebulae = [
    { x: 400, y: 400, color: 0x6C63FF, size: 200 },
    { x: 1200, y: 300, color: 0x43E97B, size: 150 },
    { x: 800, y: 1400, color: 0xFF6584, size: 180 },
    { x: 1600, y: 1000, color: 0x00C9FF, size: 160 },
    { x: 300, y: 1200, color: 0xFDCB6E, size: 140 },
    { x: 1000, y: 800, color: 0xA29BFE, size: 120 },
    { x: 1700, y: 1700, color: 0x55E6C1, size: 130 },
  ];

  for (const nebula of nebulae) {
    const neb = new PIXI.Graphics();
    // Outer halo
    neb.beginFill(nebula.color, 0.03);
    neb.drawCircle(nebula.x, nebula.y, nebula.size * 1.2);
    neb.endFill();
    // Mid layer
    neb.beginFill(nebula.color, 0.05);
    neb.drawCircle(nebula.x, nebula.y, nebula.size);
    neb.endFill();
    // Core
    neb.beginFill(nebula.color, 0.08);
    neb.drawCircle(nebula.x, nebula.y, nebula.size * 0.5);
    neb.endFill();
    
    container.addChild(neb);
  }

  // Spawn zone markers (visual landmarks to help navigation)
  const landmarks = [
    { x: 500, y: 500, label: 'Alpha Zone', color: 0x6C63FF },
    { x: 1500, y: 500, label: 'Beta Zone', color: 0x43E97B },
    { x: 500, y: 1500, label: 'Gamma Zone', color: 0xFF6584 },
    { x: 1500, y: 1500, label: 'Delta Zone', color: 0x00C9FF },
    { x: 1000, y: 1000, label: 'Center', color: 0xFDCB6E },
  ];

  for (const lm of landmarks) {
    const marker = new PIXI.Graphics();
    // Faint circle
    marker.lineStyle(1, lm.color, 0.15);
    marker.drawCircle(lm.x, lm.y, 60);
    // Cross lines
    marker.lineStyle(1, lm.color, 0.08);
    marker.moveTo(lm.x - 40, lm.y);
    marker.lineTo(lm.x + 40, lm.y);
    marker.moveTo(lm.x, lm.y - 40);
    marker.lineTo(lm.x, lm.y + 40);
    // Dot
    marker.beginFill(lm.color, 0.2);
    marker.drawCircle(lm.x, lm.y, 4);
    marker.endFill();
    container.addChild(marker);

    // Zone label
    const text = new PIXI.Text(lm.label, {
      fontFamily: 'Inter, Arial, sans-serif',
      fontSize: 10,
      fill: lm.color,
      align: 'center',
      alpha: 0.3,
    });
    text.anchor.set(0.5);
    text.x = lm.x;
    text.y = lm.y + 70;
    text.alpha = 0.25;
    container.addChild(text);
  }

  // World boundary glow
  const border = new PIXI.Graphics();
  border.lineStyle(3, 0x6C63FF, 0.3);
  border.drawRoundedRect(10, 10, worldWidth - 20, worldHeight - 20, 20);
  border.lineStyle(1, 0x6C63FF, 0.1);
  border.drawRoundedRect(20, 20, worldWidth - 40, worldHeight - 40, 15);
  container.addChild(border);

  // Corner decorations
  const corners = [
    { x: 30, y: 30 },
    { x: worldWidth - 30, y: 30 },
    { x: 30, y: worldHeight - 30 },
    { x: worldWidth - 30, y: worldHeight - 30 }
  ];

  for (const corner of corners) {
    const dec = new PIXI.Graphics();
    dec.beginFill(0x6C63FF, 0.4);
    dec.drawCircle(corner.x, corner.y, 5);
    dec.endFill();
    dec.beginFill(0x6C63FF, 0.1);
    dec.drawCircle(corner.x, corner.y, 15);
    dec.endFill();
    container.addChild(dec);
  }

  return container;
}

/**
 * Creates a minimap overlay
 */
export function createMinimap(worldWidth, worldHeight, screenWidth, screenHeight) {
  const minimapSize = 160;
  const padding = 16;
  const scale = minimapSize / Math.max(worldWidth, worldHeight);

  const container = new PIXI.Container();
  container.x = screenWidth - minimapSize - padding;
  container.y = screenHeight - minimapSize - padding;

  // Background
  const bg = new PIXI.Graphics();
  bg.beginFill(0x0a0a1a, 0.85);
  bg.drawRoundedRect(0, 0, minimapSize, minimapSize, 8);
  bg.endFill();
  bg.lineStyle(1, 0x6C63FF, 0.3);
  bg.drawRoundedRect(0, 0, minimapSize, minimapSize, 8);
  container.addChild(bg);

  // Grid lines on minimap
  const minimapGrid = new PIXI.Graphics();
  minimapGrid.lineStyle(1, 0x1a1a3a, 0.3);
  const mgGridSize = (320 * scale); // major grid
  for (let x = mgGridSize; x < minimapSize; x += mgGridSize) {
    minimapGrid.moveTo(x, 0);
    minimapGrid.lineTo(x, minimapSize);
  }
  for (let y = mgGridSize; y < minimapSize; y += mgGridSize) {
    minimapGrid.moveTo(0, y);
    minimapGrid.lineTo(minimapSize, y);
  }
  container.addChild(minimapGrid);

  // Label
  const label = new PIXI.Text('MAP', {
    fontFamily: 'Inter, Arial, sans-serif',
    fontSize: 8,
    fill: '#6C63FF',
    fontWeight: '700',
    letterSpacing: 2,
  });
  label.x = 6;
  label.y = 4;
  label.alpha = 0.5;
  container.addChild(label);

  // Player dots container
  const dotsContainer = new PIXI.Container();
  container.addChild(dotsContainer);

  return { container, dotsContainer, scale, size: minimapSize };
}
