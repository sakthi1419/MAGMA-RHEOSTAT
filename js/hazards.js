/**
 * Falling magma droplet physics system with smooth gravity integration
 * and predictable landing warnings on the basalt floor deck.
 */

const FLOOR_Y = 294;
const GRAVITY = 380;

export function createHazardSystem() {
  return {
    droplets: [],
    spawnTimer: 1.2,
  };
}

export function updateMagmaDroplets(hazards, level, dt, { onSplash } = {}) {
  // Scale spawn frequency smoothly with level difficulty (disabled on Level 1 training)
  if (!level.isTraining) {
    const interval = Math.max(1.1, 3.0 - level.id * 0.35);
    hazards.spawnTimer -= dt;
    if (hazards.spawnTimer <= 0) {
      hazards.spawnTimer = interval;
      hazards.droplets.push({
        x: 170 + Math.random() * 460,
        y: 86,
        vy: 30,
        size: 10,
      });
    }
  }

  for (let i = hazards.droplets.length - 1; i >= 0; i--) {
    const d = hazards.droplets[i];
    d.vy += GRAVITY * dt;
    d.y += d.vy * dt;

    if (d.y + d.size >= FLOOR_Y) {
      if (onSplash) onSplash(d.x, FLOOR_Y);
      hazards.droplets.splice(i, 1);
    }
  }
}
