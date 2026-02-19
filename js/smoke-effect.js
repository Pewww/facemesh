// Smoke Effect — Procedural particle smoke system

class Particle {
  constructor() {
    this.reset(0, 0, 0, 0, 0);
  }

  reset(x, y, angle, speed, size) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.size = size;
    this.maxSize = size * (2 + Math.random());
    this.life = 1.0;
    this.decay = 0.6 + Math.random() * 0.4;
    this.opacity = 0.6 + Math.random() * 0.3;
    this.rotation = Math.random() * Math.PI * 2;
    this.rotationSpeed = (Math.random() - 0.5) * 2;
    this.alive = true;
  }
}

export class SmokeEffect {
  constructor() {
    this.particles = [];
  }

  trigger(x, y, radius) {
    const particleCount = 40 + Math.floor(Math.random() * 20);

    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const speed = radius * (0.5 + Math.random() * 1.5);
      const size = radius * (0.1 + Math.random() * 0.15);

      const offsetX = (Math.random() - 0.5) * radius * 0.3;
      const offsetY = (Math.random() - 0.5) * radius * 0.3;

      const p = new Particle();
      p.reset(x + offsetX, y + offsetY, angle, speed, size);
      this.particles.push(p);
    }

    // Add concentric ring particles
    for (let ring = 0; ring < 3; ring++) {
      const ringParticles = 8 + ring * 4;
      for (let i = 0; i < ringParticles; i++) {
        const angle = (i / ringParticles) * Math.PI * 2;
        const speed = radius * (0.3 + ring * 0.4);
        const size = radius * (0.2 + ring * 0.05);
        const p = new Particle();
        p.reset(x, y, angle, speed, size);
        this.particles.push(p);
      }
    }
  }

  update(deltaTime) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];

      // Move
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;

      // Decelerate (drag)
      p.vx *= (1 - 2.0 * deltaTime);
      p.vy *= (1 - 2.0 * deltaTime);

      // Grow
      p.size = Math.min(p.size + (p.maxSize - p.size) * 3 * deltaTime, p.maxSize);

      // Fade
      p.life -= p.decay * deltaTime;
      p.rotation += p.rotationSpeed * deltaTime;

      // Remove dead particles
      if (p.life <= 0) {
        p.alive = false;
        this.particles.splice(i, 1);
      }
    }
  }

  render(ctx) {
    ctx.save();

    for (const p of this.particles) {
      const alpha = p.opacity * p.life;
      if (alpha < 0.01) continue;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = alpha;

      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
      gradient.addColorStop(0.4, 'rgba(220, 220, 230, 0.5)');
      gradient.addColorStop(1, 'rgba(200, 200, 210, 0)');

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  isActive() {
    return this.particles.length > 0;
  }
}
