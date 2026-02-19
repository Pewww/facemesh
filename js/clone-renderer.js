// Clone Renderer — Clone positioning and compositing

class CloneInstance {
  constructor(targetX, targetY, scale, opacity, depth, startX, startY) {
    this.targetX = targetX;
    this.targetY = targetY;
    this.scale = scale;
    this.targetOpacity = opacity;
    this.depth = depth;

    this.currentX = startX;
    this.currentY = startY;
    this.currentOpacity = 0;
    this.currentScale = scale * 0.3;
    this.animationProgress = 0;
    this.animationDuration = 0.6;
    this.visible = false;
  }

  update(deltaTime) {
    if (!this.visible) return;

    this.animationProgress = Math.min(
      this.animationProgress + deltaTime / this.animationDuration,
      1.0
    );

    // Ease-out cubic
    const t = 1 - Math.pow(1 - this.animationProgress, 3);

    this.currentOpacity = this.targetOpacity * t;
    this.currentScale = this.scale * (0.3 + 0.7 * t);
    this.currentX = this.currentX + (this.targetX - this.currentX) * t;
    this.currentY = this.currentY + (this.targetY - this.currentY) * t;
  }
}

export class CloneRenderer {
  constructor(cloneCount = 4) {
    this.cloneCount = cloneCount;
    this.clones = [];
    this.active = false;
    this.personSnapshot = null;
  }

  getClonePositions(personBounds, canvasWidth, canvasHeight) {
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    const spreadX = canvasWidth * 0.2;
    const spreadY = canvasHeight * 0.1;

    return [
      {
        x: centerX - spreadX * 1.2,
        y: centerY - spreadY * 0.8,
        scale: 0.8,
        opacity: 0.75,
        depth: 1
      },
      {
        x: centerX + spreadX * 1.2,
        y: centerY - spreadY * 0.8,
        scale: 0.8,
        opacity: 0.75,
        depth: 1
      },
      {
        x: centerX - spreadX * 0.8,
        y: centerY + spreadY * 1.5,
        scale: 0.95,
        opacity: 0.85,
        depth: 0
      },
      {
        x: centerX + spreadX * 0.8,
        y: centerY + spreadY * 1.5,
        scale: 0.95,
        opacity: 0.85,
        depth: 0
      }
    ];
  }

  activate(personCanvas, personBounds, canvasWidth, canvasHeight) {
    this.active = true;
    const positions = this.getClonePositions(personBounds, canvasWidth, canvasHeight);
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;

    this.clones = positions.map(pos =>
      new CloneInstance(pos.x, pos.y, pos.scale, pos.opacity, pos.depth, centerX, centerY)
    );

    // Snapshot the person canvas for clones
    if (personCanvas) {
      this.personSnapshot = personCanvas;
    }
  }

  showAll() {
    for (const clone of this.clones) {
      clone.visible = true;
    }
  }

  update(deltaTime, personCanvas) {
    if (!this.active) return;

    if (personCanvas) {
      this.personSnapshot = personCanvas;
    }

    for (const clone of this.clones) {
      clone.update(deltaTime);
    }
  }

  render(ctx) {
    if (!this.active || !this.personSnapshot) return;

    // Sort clones by depth (back to front)
    const sorted = [...this.clones].sort((a, b) => b.depth - a.depth);

    for (const clone of sorted) {
      if (!clone.visible || clone.currentOpacity < 0.01) continue;

      ctx.save();
      ctx.globalAlpha = clone.currentOpacity;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const w = this.personSnapshot.width * clone.currentScale;
      const h = this.personSnapshot.height * clone.currentScale;
      const x = clone.currentX - w / 2;
      const y = clone.currentY - h / 2;

      // Mirror transform for clones (matching the main mirrored canvas)
      ctx.save();
      ctx.scale(-1, 1);
      ctx.translate(-ctx.canvas.width, 0);
      ctx.drawImage(this.personSnapshot, x, y, w, h);
      ctx.restore();

      // Subtle glow effect
      ctx.globalAlpha = clone.currentOpacity * 0.3;
      ctx.shadowColor = 'rgba(100, 150, 255, 0.8)';
      ctx.shadowBlur = 20;
      ctx.save();
      ctx.scale(-1, 1);
      ctx.translate(-ctx.canvas.width, 0);
      ctx.drawImage(this.personSnapshot, x - 2, y - 2, w + 4, h + 4);
      ctx.restore();

      ctx.restore();
    }
  }

  isActive() {
    return this.active && this.clones.some(c => c.visible && c.currentOpacity > 0.01);
  }

  deactivate() {
    this.active = false;
    this.clones = [];
    this.personSnapshot = null;
  }

  recalculatePositions(canvasWidth, canvasHeight) {
    if (!this.active || this.clones.length === 0) return;
    const positions = this.getClonePositions(null, canvasWidth, canvasHeight);
    for (let i = 0; i < this.clones.length && i < positions.length; i++) {
      this.clones[i].targetX = positions[i].x;
      this.clones[i].targetY = positions[i].y;
    }
  }
}
