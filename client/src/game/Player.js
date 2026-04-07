import * as PIXI from 'pixi.js';

/**
 * Creates a player avatar (circle with label)
 */
export function createPlayerGraphics(username, color, isLocal = false) {
  const container = new PIXI.Container();
  const hexColor = PIXI.utils.string2hex(color);

  // Outer glow ring (pulsing effect for local player)
  if (isLocal) {
    const outerGlow = new PIXI.Graphics();
    outerGlow.beginFill(hexColor, 0.06);
    outerGlow.drawCircle(0, 0, 50);
    outerGlow.endFill();
    outerGlow.beginFill(hexColor, 0.1);
    outerGlow.drawCircle(0, 0, 38);
    outerGlow.endFill();
    container.addChild(outerGlow);
  }

  // Shadow beneath the avatar
  const shadow = new PIXI.Graphics();
  shadow.beginFill(0x000000, 0.2);
  shadow.drawEllipse(0, 4, 20, 6);
  shadow.endFill();
  container.addChild(shadow);

  // Main circle (larger for better visibility)
  const circle = new PIXI.Graphics();
  circle.beginFill(hexColor);
  circle.drawCircle(0, 0, 24);
  circle.endFill();
  container.addChild(circle);

  // Gradient highlight (3D effect)
  const highlight = new PIXI.Graphics();
  highlight.beginFill(0xFFFFFF, 0.3);
  highlight.drawEllipse(-5, -7, 10, 8);
  highlight.endFill();
  container.addChild(highlight);

  // Border ring
  const ring = new PIXI.Graphics();
  ring.lineStyle(isLocal ? 3 : 2, 0xFFFFFF, isLocal ? 0.5 : 0.3);
  ring.drawCircle(0, 0, 26);
  container.addChild(ring);

  // Username label with background
  const labelBg = new PIXI.Graphics();
  const label = new PIXI.Text(username, {
    fontFamily: 'Inter, Arial, sans-serif',
    fontSize: 11,
    fontWeight: '700',
    fill: '#FFFFFF',
    align: 'center',
    letterSpacing: 0.5,
  });
  label.anchor.set(0.5);
  label.y = -42;

  // Draw label background
  const padding = 6;
  const lblW = label.width + padding * 2;
  const lblH = label.height + padding;
  labelBg.beginFill(0x000000, 0.5);
  labelBg.drawRoundedRect(-lblW / 2, -42 - lblH / 2, lblW, lblH, 6);
  labelBg.endFill();

  container.addChild(labelBg);
  container.addChild(label);

  // Online indicator dot
  const onlineDot = new PIXI.Graphics();
  onlineDot.beginFill(0x43E97B);
  onlineDot.drawCircle(18, -12, 5);
  onlineDot.endFill();
  // Border for the dot
  const dotBorder = new PIXI.Graphics();
  dotBorder.lineStyle(2, 0x0a0a1a);
  dotBorder.drawCircle(18, -12, 6);
  container.addChild(dotBorder);
  container.addChild(onlineDot);

  // "You" indicator for local player
  if (isLocal) {
    const youLabel = new PIXI.Text('(you)', {
      fontFamily: 'Inter, Arial, sans-serif',
      fontSize: 9,
      fill: '#8888A8',
      align: 'center',
    });
    youLabel.anchor.set(0.5);
    youLabel.y = -55;
    container.addChild(youLabel);
  }

  return container;
}

/**
 * Creates the proximity radius visual indicator
 */
export function createProximityCircle(radius) {
  const container = new PIXI.Container();

  // Filled area
  const circle = new PIXI.Graphics();
  circle.lineStyle(1.5, 0x6C63FF, 0.15);
  circle.beginFill(0x6C63FF, 0.03);
  circle.drawCircle(0, 0, radius);
  circle.endFill();
  container.addChild(circle);

  // Dashed circle effect
  const dashedCircle = new PIXI.Graphics();
  const segments = 60;
  const angleStep = (Math.PI * 2) / segments;
  
  for (let i = 0; i < segments; i += 2) {
    const startAngle = i * angleStep;
    const endAngle = (i + 1) * angleStep;
    
    // Move to start of arc segment
    dashedCircle.lineStyle(1, 0x6C63FF, 0.3);
    const startX = Math.cos(startAngle) * (radius + 3);
    const startY = Math.sin(startAngle) * (radius + 3);
    dashedCircle.moveTo(startX, startY);
    dashedCircle.arc(0, 0, radius + 3, startAngle, endAngle);
  }
  container.addChild(dashedCircle);

  return container;
}

/**
 * Creates a connection line between two players
 */
export function createConnectionLine() {
  return new PIXI.Graphics();
}

export function updateConnectionLine(line, pos1, pos2, color = 0x6C63FF) {
  line.clear();
  
  // Animated dashed line
  line.lineStyle(2, color, 0.4);
  line.moveTo(pos1.x, pos1.y);
  line.lineTo(pos2.x, pos2.y);
  
  // Glowing midpoint dot
  const midX = (pos1.x + pos2.x) / 2;
  const midY = (pos1.y + pos2.y) / 2;
  
  // Outer glow
  line.beginFill(color, 0.2);
  line.drawCircle(midX, midY, 6);
  line.endFill();
  
  // Inner dot
  line.beginFill(color, 0.8);
  line.drawCircle(midX, midY, 3);
  line.endFill();
}
