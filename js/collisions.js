/**
 * Sprite AABB collision detection and interaction validation helpers
 * for Magma Rheostat.
 */

export function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function getPlayerBounds(player) {
  return {
    x: player.x - 10,
    y: player.y - 40,
    w: 20,
    h: 40,
  };
}

export function getIngotBounds(ingot) {
  return {
    x: ingot.x - 10,
    y: 278,
    w: 20,
    h: 14,
  };
}

export function getVentBounds(vent) {
  return {
    x: vent.x - 24,
    y: vent.y - 26,
    w: 48,
    h: 36,
  };
}

/**
 * Validates whether the player can interact with a valve or vent.
 */
export function validateInteraction(
  player,
  target,
  { maxRange = 64, paused = false, gameOver = false, requireRange = true } = {}
) {
  if (gameOver) return { valid: false, reason: "GAME OVER — PRESS R" };
  if (paused) return { valid: false, reason: "GAME PAUSED" };
  if (!target) return { valid: false, reason: "NO TARGET NEARBY" };

  if (requireRange) {
    const dist = Math.abs(target.x - player.x);
    if (dist > maxRange) {
      return { valid: false, reason: "MOVE CLOSER TO INTERACT" };
    }
  }

  if (target.type === "vent" && target.ref.manualCooldown > 0) {
    return {
      valid: false,
      reason: `VENT COOLDOWN (${target.ref.manualCooldown.toFixed(1)}s)`,
    };
  }

  return { valid: true, reason: "OK" };
}

/**
 * Checks player sprite collisions against active steam vents
 * and superheated conveyor ingots.
 */
export function checkShadowCollision(player, shadow, elapsed, { grace = 3.5 } = {}) {
  if (!shadow || elapsed < grace) {
    return { hit: false, type: null, source: null, message: "" };
  }
  const pBox = getPlayerBounds(player);
  const sBox = { x: shadow.playerX - 10, y: player.y - 40, w: 20, h: 40 };
  if (rectsOverlap(pBox, sBox)) {
    return {
      hit: true,
      type: "shadow",
      source: { x: shadow.playerX },
      message: "3s SHADOW HIT!",
    };
  }
  return { hit: false, type: null, source: null, message: "" };
}

export function checkDropletCollisions(player, droplets) {
  if (!droplets || droplets.length === 0) {
    return { hit: false, type: null, source: null, message: "" };
  }
  const pBox = getPlayerBounds(player);
  for (const d of droplets) {
    const dBox = { x: d.x - d.size / 2, y: d.y, w: d.size, h: d.size };
    if (rectsOverlap(pBox, dBox)) {
      return {
        hit: true,
        type: "droplet",
        source: d,
        message: "MAGMA DROPLET HIT!",
      };
    }
  }
  return { hit: false, type: null, source: null, message: "" };
}

export function checkPlayerHazards(player, ingots, vents) {
  const pBox = getPlayerBounds(player);

  for (const vent of vents) {
    if (vent.phase === "active" && rectsOverlap(pBox, getVentBounds(vent))) {
      return {
        hit: true,
        type: "steam",
        source: vent,
        message: "STEAM JET HIT!",
      };
    }
  }

  for (const ingot of ingots) {
    if (ingot.heat >= 0.72 && rectsOverlap(pBox, getIngotBounds(ingot))) {
      return {
        hit: true,
        type: "ingot",
        source: ingot,
        message: "HOT INGOT COLLISION!",
      };
    }
  }

  return { hit: false, type: null, source: null, message: "" };
}
