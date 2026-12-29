import { CONFIG } from "./config.js";

// Layout constants shared with hit-testing in main.js
export const LAYOUT = {
  SLIDER_X: 160,
  SLIDER_Y: 422,
  SLIDER_W: 480,
  SLIDER_H: 20,
  VALVE_R: 22,
  VENT_W: 48,
  VENT_H: 20,
};

const PX = 4; // Base pixel-art block size for crisp retro look

function pxRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawBevelBox(ctx, x, y, w, h, fill, light, dark, border = "#0e0807") {
  pxRect(ctx, x, y, w, h, border);
  pxRect(ctx, x + PX, y + PX, w - PX * 2, h - PX * 2, fill);
  // Top & left highlight
  pxRect(ctx, x + PX, y + PX, w - PX * 2, PX, light);
  pxRect(ctx, x + PX, y + PX, PX, h - PX * 2, light);
  // Bottom & right shadow
  pxRect(ctx, x + PX, y + h - PX * 2, w - PX * 2, PX, dark);
  pxRect(ctx, x + w - PX * 2, y + PX, PX, h - PX * 2, dark);
}

function drawCavernBackground(ctx, level, time) {
  const w = CONFIG.CANVAS_WIDTH;
  const h = CONFIG.CANVAS_HEIGHT;

  // Deep volcanic cavern sky
  pxRect(ctx, 0, 0, w, h, "#180d0b");
  pxRect(ctx, 0, 48, w, 120, "#21110e");
  pxRect(ctx, 0, 128, w, 110, "#2b1612");

  // Distant basalt pillars (pixel stepped silhouettes)
  const pillars = [
    { x: 64, w: 48, top: 68 },
    { x: 240, w: 36, top: 96 },
    { x: 432, w: 52, top: 60 },
    { x: 632, w: 44, top: 88 },
  ];
  for (const p of pillars) {
    pxRect(ctx, p.x, p.top, p.w, 280 - p.top, "#1e100e");
    pxRect(ctx, p.x + PX, p.top, PX * 2, 280 - p.top, "#2e1915");
    pxRect(ctx, p.x + p.w - PX * 2, p.top, PX, 280 - p.top, "#120908");
  }

  // Glowing distant magma fissures
  const pulse = 0.55 + Math.sin(time * 2.1) * 0.2;
  ctx.globalAlpha = pulse;
  pxRect(ctx, 136, 120, 4, 36, level.accent);
  pxRect(ctx, 140, 152, 4, 24, level.accent);
  pxRect(ctx, 352, 108, 4, 44, level.accent);
  pxRect(ctx, 560, 132, 4, 32, level.accent);
  pxRect(ctx, 564, 160, 4, 20, level.lavaBright);
  ctx.globalAlpha = 1;

  // Overhead steel gantry beam
  drawBevelBox(ctx, 0, 60, w, 20, "#3a2a24", "#594138", "#211612");
  for (let x = 24; x < w; x += 64) {
    pxRect(ctx, x, 68, 6, 4, "#8a6857");
  }
}

function drawPlayFloorAndMagmaBasin(ctx, level, state, time) {
  const w = CONFIG.CANVAS_WIDTH;
  const h = CONFIG.CANVAS_HEIGHT;

  // Main basalt floor deck (clear play area)
  drawBevelBox(ctx, 0, 292, w, 40, "#3b2a26", "#5c433c", "#241815");
  for (let x = 0; x < w; x += 40) {
    pxRect(ctx, x, 296, PX, 32, "#241815");
    // Floor rivets
    pxRect(ctx, x + 10, 304, 4, 4, "#7a5b4f");
    pxRect(ctx, x + 28, 320, 4, 4, "#241815");
  }

  // Animated pixel-stepped magma river beneath the deck
  const basinTop = 340;
  pxRect(ctx, 0, 332, w, h - 332, "#120807");

  for (let x = 0; x < w; x += 16) {
    const heatFactor = 0.5 + state.temperature / 140;
    const wave =
      Math.round(
        (Math.sin(x * 0.025 + time * level.waveSpeed) *
          level.waveAmplitude *
          heatFactor) /
          PX
      ) * PX;
    const y = basinTop + 12 + wave;
    // Lava crust highlight
    pxRect(ctx, x, y, 16, PX, level.lavaBright);
    // Mid molten body
    pxRect(ctx, x, y + PX, 16, 20, level.accent);
    // Deep magma
    pxRect(ctx, x, y + 24, 16, h - y, "#8f210d");
  }

  // Lower control deck panel
  drawBevelBox(ctx, 112, 384, 576, 88, "#261a16", "#422d26", "#160d0b");
  // Brass corner brackets
  pxRect(ctx, 116, 388, 12, 12, "#c8963e");
  pxRect(ctx, 672, 388, 12, 12, "#c8963e");
  pxRect(ctx, 116, 456, 12, 12, "#c8963e");
  pxRect(ctx, 672, 456, 12, 12, "#c8963e");
}

function drawPipesAndChambers(ctx, level, state, time) {
  // Horizontal main magma conduit pipe connecting Intake -> Core Tank
  const pipeY = 186;
  const pipeH = 38;
  drawBevelBox(ctx, 112, pipeY, 576, pipeH, "#45332d", "#6e5248", "#261a16");

  // Animated molten flow window inside pipe (driven by conveyor speed)
  const flowColor = state.temperature > level.targetMax ? "#ff4020" : level.accent;
  pxRect(ctx, 120, pipeY + 12, 560, 14, "#1c0e0b");
  const offset = Math.floor(state.conveyorOffset || 0);
  for (let x = 120; x < 676; x += 28) {
    const segX = x + offset;
    if (segX < 670) {
      const segW = Math.min(16, 676 - segX);
      pxRect(ctx, segX, pipeY + 14, segW, 10, flowColor);
      pxRect(ctx, segX, pipeY + 14, Math.max(4, segW - 6), 4, level.lavaBright);
    }
  }

  // Basalt crust layer along the top inside edge of the conduit pipe
  const crustH = Math.round((state.crustThickness || 0.5) * 8);
  if (crustH > 0) {
    pxRect(ctx, 120, pipeY + 12, 560, crustH, "#3b2c2a");
  }

  // Conveyor basalt ingots moving across the deck
  if (state.ingots) {
    for (const ing of state.ingots) {
      const ix = Math.round(ing.x);
      const iy = ing.lane === "B" ? 256 : 278;
      drawBevelBox(ctx, ix - 10, iy, 20, 14, "#3b2a26", "#6e5248", "#1f1512");
      pxRect(ctx, ix - 6, iy + 4, 12, 6, ing.lane === "B" ? "#ff9f1c" : level.accent);
      if (ing.heat > 0.55) {
        pxRect(ctx, ix - 4, iy + 4, 8, 2, level.lavaBright);
      }
    }
  }

  // Left Chamber: Magma Intake Furnace
  drawBevelBox(ctx, 28, 124, 96, 172, "#382924", "#594138", "#1f1512");
  pxRect(ctx, 44, 144, 64, 100, "#140908");
  const intakeFill = 40 + Math.round(state.rheostat * 0.56);
  pxRect(ctx, 48, 240 - intakeFill, 56, intakeFill, level.accent);
  pxRect(ctx, 48, 240 - intakeFill, 56, 6, level.lavaBright);
  // Steel grate bars
  for (let y = 160; y < 240; y += 20) {
    pxRect(ctx, 44, y, 64, 4, "#382924");
  }
  ctx.fillStyle = "#e8d2c3";
  ctx.font = "bold 11px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText("INTAKE", 76, 266);
  ctx.fillStyle = level.lavaBright;
  ctx.fillText(`${Math.round(state.rheostat)}%`, 76, 282);

  // Right Chamber: Core Rheostat Tank
  drawBevelBox(ctx, 676, 124, 96, 172, "#382924", "#594138", "#1f1512");
  pxRect(ctx, 692, 140, 64, 112, "#140908");

  const tempRatio = Math.max(0, Math.min(1, state.temperature / 100));
  const fillH = Math.round(tempRatio * 104);
  const inZone =
    state.temperature >= level.targetMin && state.temperature <= level.targetMax;
  const tankColor = inZone ? "#49d17c" : state.temperature > level.targetMax ? "#ff3333" : level.accent;

  pxRect(ctx, 696, 248 - fillH, 56, fillH, tankColor);
  if (fillH > 4) {
    pxRect(ctx, 696, 248 - fillH, 56, 4, "#fff4d6");
  }

  // Target zone bracket markers on Core Tank
  const minY = 248 - Math.round((level.targetMin / 100) * 104);
  const maxY = 248 - Math.round((level.targetMax / 100) * 104);
  pxRect(ctx, 686, maxY, 8, Math.max(4, minY - maxY), "#49d17c");
  pxRect(ctx, 754, maxY, 8, Math.max(4, minY - maxY), "#49d17c");

  ctx.fillStyle = "#e8d2c3";
  ctx.fillText("CORE", 724, 268);
  ctx.fillStyle = tankColor;
  ctx.fillText(`${Math.round(state.temperature)}°C`, 724, 284);
}

function drawValves(ctx, valves, hoveredId) {
  for (const v of valves) {
    const isHovered = hoveredId === v.id;
    const x = v.x;
    const y = v.y;
    const r = LAYOUT.VALVE_R;

    // Outer pixel ring
    const ringColor = isHovered ? "#fff2c2" : v.open ? "#d4a046" : "#6e5248";
    pxRect(ctx, x - r, y - r + 6, r * 2, (r - 6) * 2, "#0e0807");
    pxRect(ctx, x - r + 6, y - r, (r - 6) * 2, r * 2, "#0e0807");
    pxRect(ctx, x - r + 4, y - r + 4, (r - 4) * 2, (r - 4) * 2, ringColor);
    pxRect(ctx, x - r + 10, y - r + 10, (r - 10) * 2, (r - 10) * 2, "#1c120f");

    // Valve cross spokes (rotated style for open vs closed)
    const spokeColor = v.open ? "#ffcf40" : "#8a6857";
    if (v.open) {
      pxRect(ctx, x - 3, y - r + 6, 6, (r - 6) * 2, spokeColor);
      pxRect(ctx, x - r + 6, y - 3, (r - 6) * 2, 6, spokeColor);
    } else {
      pxRect(ctx, x - 10, y - 10, 6, 6, spokeColor);
      pxRect(ctx, x + 4, y - 10, 6, 6, spokeColor);
      pxRect(ctx, x - 10, y + 4, 6, 6, spokeColor);
      pxRect(ctx, x + 4, y + 4, 6, 6, spokeColor);
    }
    pxRect(ctx, x - 4, y - 4, 8, 8, v.open ? "#49d17c" : "#ff4d4d");

    // Label below valve
    ctx.fillStyle = isHovered ? "#ffffff" : "#cbb3a6";
    ctx.font = "bold 10px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(v.open ? "OPEN" : "SHUT", x, y + 38);
  }
}

function drawVents(ctx, vents, hoveredId) {
  for (const c of vents) {
    const isHovered = hoveredId === c.id;
    const x = c.x - LAYOUT.VENT_W / 2;
    const y = c.y - LAYOUT.VENT_H / 2;

    const isWarn = c.phase === "warning";
    const isActive = c.phase === "active";

    drawBevelBox(
      ctx,
      x,
      y,
      LAYOUT.VENT_W,
      LAYOUT.VENT_H,
      isActive ? "#60b8c9" : isWarn ? "#a66c2e" : isHovered ? "#4f6d75" : "#2d3b3f",
      isActive ? "#c2f6ff" : isWarn ? "#ffcf40" : isHovered ? "#8ad8e8" : "#567077",
      "#182022"
    );
    // Grate slits
    for (let sx = x + 10; sx < x + LAYOUT.VENT_W - 8; sx += 8) {
      pxRect(ctx, sx, y + 6, 4, 8, isActive ? "#d7f2f8" : "#0f1517");
    }
    const label = isActive ? "ACTIVE" : isWarn ? "WARN" : c.phase === "cooldown" ? "COOL" : "VENT";
    ctx.fillStyle = isActive ? "#d7f2f8" : isWarn ? "#ffcf40" : isHovered ? "#b8f3ff" : "#8ba8b0";
    ctx.font = "bold 9px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(label, c.x, y - 6);
  }
}

function drawRheostatSlider(ctx, state, level, hoveredId) {
  const { SLIDER_X, SLIDER_Y, SLIDER_W, SLIDER_H } = LAYOUT;

  // Header label
  ctx.fillStyle = "#e8d2c3";
  ctx.font = "bold 12px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillText("MAGMA RHEOSTAT CONTROL", SLIDER_X, SLIDER_Y - 12);

  ctx.textAlign = "right";
  ctx.fillStyle = "#49d17c";
  ctx.fillText(
    `TARGET: ${level.targetMin}°–${level.targetMax}°C`,
    SLIDER_X + SLIDER_W,
    SLIDER_Y - 12
  );

  // Track recess
  drawBevelBox(ctx, SLIDER_X, SLIDER_Y, SLIDER_W, SLIDER_H, "#140c0a", "#2d1d18", "#080403");

  // Active molten fill
  const fillW = Math.round((state.rheostat / 100) * (SLIDER_W - 8));
  pxRect(ctx, SLIDER_X + 4, SLIDER_Y + 4, fillW, SLIDER_H - 8, level.accent);
  pxRect(ctx, SLIDER_X + 4, SLIDER_Y + 4, fillW, 4, level.lavaBright);

  // Tick marks
  for (let i = 0; i <= 10; i++) {
    const tx = SLIDER_X + Math.round((i / 10) * SLIDER_W);
    pxRect(ctx, tx - 1, SLIDER_Y + SLIDER_H + 4, 2, i % 5 === 0 ? 8 : 4, "#8a6857");
  }

  // Draggable pixel knob
  const knobX = SLIDER_X + Math.round((state.rheostat / 100) * SLIDER_W) - 12;
  const knobY = SLIDER_Y - 6;
  const isHot = hoveredId === "slider" || state.draggingSlider;
  drawBevelBox(
    ctx,
    knobX,
    knobY,
    24,
    32,
    isHot ? "#ffcf40" : "#c8963e",
    isHot ? "#fff4c2" : "#f0cb75",
    "#6e4b16"
  );
  pxRect(ctx, knobX + 10, knobY + 8, 4, 16, "#2b1c08");
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    pxRect(ctx, p.x, p.y, p.size, p.size, p.color);
  }
  ctx.globalAlpha = 1;
}

function drawTopHUD(ctx, level, state, isPaused) {
  const w = CONFIG.CANVAS_WIDTH;
  drawBevelBox(ctx, 0, 0, w, 46, "#1f1411", "#3b2822", "#120b09");

  ctx.fillStyle = "#f4ece8";
  ctx.font = "bold 14px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`LVL ${level.id}: ${level.name.toUpperCase()}`, 18, 28);

  // Temperature bar in center
  const barX = 270;
  const barY = 14;
  const barW = 260;
  const barH = 18;
  drawBevelBox(ctx, barX, barY, barW, barH, "#100807", "#2e1e19", "#050202");

  // Target zone highlight
  const tStart = barX + Math.round((level.targetMin / 100) * (barW - 8)) + 4;
  const tWidth = Math.max(
    6,
    Math.round(((level.targetMax - level.targetMin) / 100) * (barW - 8))
  );
  pxRect(ctx, tStart, barY + 4, tWidth, barH - 8, "rgba(73, 209, 124, 0.35)");

  // Current temp needle
  const needleX =
    barX + Math.round((Math.max(0, Math.min(100, state.temperature)) / 100) * (barW - 8)) + 2;
  pxRect(ctx, needleX, barY + 2, 4, barH - 4, "#fff2c2");

  // Delayed shadow marker on temp bar
  if (state.shadow) {
    const shX =
      barX + Math.round((Math.max(0, Math.min(100, state.shadow.temp)) / 100) * (barW - 8)) + 2;
    ctx.globalAlpha = 0.55;
    pxRect(ctx, shX, barY + 4, 4, barH - 8, "#ff9f1c");
    ctx.globalAlpha = 1;
  }

  // Coil resistance & conveyor speed readout strip under top HUD
  ctx.fillStyle = "#cbb3a6";
  ctx.font = "bold 10px ui-monospace, monospace";
  ctx.textAlign = "left";
  const coolantText = state.usesCoolant
    ? `  |  COOLANT ${Math.round(state.coolant || 0)}%`
    : "";
  ctx.fillText(
    `CRUST ${Math.round((state.crustThickness || 0) * 100)}%  |  COIL ${Math.round(state.coilResistance || 0)}Ω  |  CONVEYOR ${Math.round(state.conveyorSpeed || 0)} m/s${coolantText}`,
    18,
    58
  );

  // Score & HP pips readout on right of readout strip
  ctx.textAlign = "right";
  ctx.fillStyle = "#f4c430";
  ctx.fillText(`SCORE ${Math.floor(state.score || 0)}`, w - 92, 58);

  const hp = state.health ?? 3;
  for (let i = 0; i < 3; i++) {
    pxRect(ctx, w - 74 + i * 20, 49, 14, 10, i < hp ? "#ff4d4d" : "#2e1e19");
    if (i < hp) {
      pxRect(ctx, w - 72 + i * 20, 51, 4, 4, "#ffb3b3");
    }
  }

  // Transient interaction / collision status toast
  if (state.statusMessage && state.statusTimer > 0) {
    ctx.globalAlpha = Math.min(1, state.statusTimer);
    drawBevelBox(ctx, w / 2 - 140, 344, 280, 28, "#1f1411", state.statusColor || "#c8963e", "#0e0807");
    ctx.fillStyle = state.statusColor || "#fff4c2";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(state.statusMessage, w / 2, 362);
    ctx.globalAlpha = 1;
  }

  if (state.levelWon) {
    ctx.fillStyle = "rgba(10, 14, 10, 0.72)";
    ctx.fillRect(0, 0, w, CONFIG.CANVAS_HEIGHT);
    drawBevelBox(ctx, w / 2 - 165, CONFIG.CANVAS_HEIGHT / 2 - 56, 330, 112, "#18241a", "#49d17c", "#0c140e");
    ctx.fillStyle = "#49d17c";
    ctx.font = "bold 24px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      level.isFinalStage ? "VICTORY! CORE SAVED" : "CHAMBER CLEARED!",
      w / 2,
      CONFIG.CANVAS_HEIGHT / 2 - 14
    );
    ctx.fillStyle = "#f4c430";
    ctx.font = "bold 14px ui-monospace, monospace";
    ctx.fillText(`FINAL SCORE: ${Math.floor(state.score)}`, w / 2, CONFIG.CANVAS_HEIGHT / 2 + 12);
    ctx.fillStyle = "#e8d2c3";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillText(
      level.isFinalStage
        ? "All 5 levels cleared! Press R to replay"
        : `Level ${Math.min(5, level.id + 1)} Unlocked! Press Enter`,
      w / 2,
      CONFIG.CANVAS_HEIGHT / 2 + 36
    );
  } else if (state.gameOver) {
    ctx.fillStyle = "rgba(10, 6, 5, 0.72)";
    ctx.fillRect(0, 0, w, CONFIG.CANVAS_HEIGHT);
    drawBevelBox(ctx, w / 2 - 140, CONFIG.CANVAS_HEIGHT / 2 - 48, 280, 96, "#241612", "#ff4d4d", "#120b09");
    ctx.fillStyle = "#ff4d4d";
    ctx.font = "bold 22px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(state.loseReason || "SYSTEM OVERLOAD", w / 2, CONFIG.CANVAS_HEIGHT / 2 - 6);
    ctx.fillStyle = "#e8d2c3";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.fillText("Press R or Reset to retry", w / 2, CONFIG.CANVAS_HEIGHT / 2 + 24);
  }

  // Live run timer (MM:SS) next to level name
  const mins = Math.floor((state.elapsed || 0) / 60);
  const secs = Math.floor((state.elapsed || 0) % 60);
  const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  // Status text + live timer
  const inZone =
    state.temperature >= level.targetMin && state.temperature <= level.targetMax;
  ctx.textAlign = "right";
  ctx.fillStyle = "#e8d2c3";
  ctx.font = "bold 11px ui-monospace, monospace";
  ctx.fillText(timeStr, w - 122, 28);

  // Active warning summary
  const warning =
    level.isDualLane && (state.imbalanceStress || 0) >= 60
      ? "STRESS!"
      : state.usesCoolant && (state.coolant || 0) < 35
        ? "LOW COOL!"
        : inZone
          ? "OPTIMAL"
          : "ADJUST";
  ctx.fillStyle =
    warning === "STRESS!" || warning === "LOW COOL!"
      ? "#ff4d4d"
      : inZone
        ? "#49d17c"
        : "#ff9f70";
  ctx.font = "bold 12px ui-monospace, monospace";
  ctx.fillText(warning, w - 18, 28);

  if (isPaused) {
    ctx.fillStyle = "rgba(10, 6, 5, 0.6)";
    ctx.fillRect(0, 0, w, CONFIG.CANVAS_HEIGHT);
    drawBevelBox(ctx, w / 2 - 110, CONFIG.CANVAS_HEIGHT / 2 - 36, 220, 72, "#241612", "#594138", "#120b09");
    ctx.fillStyle = "#ffcf40";
    ctx.font = "bold 26px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", w / 2, CONFIG.CANVAS_HEIGHT / 2 + 10);
  }
}

function drawDelayedShadow(ctx, shadow, playerY, isDanger = false, elapsed = 0) {
  if (!shadow) return;
  const sx = Math.round(shadow.playerX);
  const sy = Math.round(playerY);
  const armed = isDanger && elapsed >= 3.5;

  ctx.globalAlpha = armed ? 0.65 : 0.28;
  pxRect(ctx, sx - 10, sy - 40, 20, 40, armed ? "#ff2442" : "#ffcf40");
  pxRect(ctx, sx - 12, sy - 34, 24, 4, armed ? "#ffbe0b" : "#ff5c24");
  ctx.globalAlpha = 1;

  if (armed) {
    ctx.fillStyle = "#ff4d4d";
    ctx.font = "bold 9px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("SHADOW", sx, sy - 46);
  }
}

function drawPlayer(ctx, player, time) {
  if (!player) return;
  if (player.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
    return; // Blink during brief hit invulnerability
  }
  const x = Math.round(player.x);
  const y = Math.round(player.y);
  const dir = player.facing || 1;
  const bob = player.moving ? Math.round(Math.sin(time * 16) * 2) : 0;

  // Ground shadow
  pxRect(ctx, x - 12, y - 2, 24, 4, "rgba(0, 0, 0, 0.45)");

  // Boots / legs
  const legOffset = player.moving ? Math.round(Math.sin(time * 16) * 4) : 0;
  pxRect(ctx, x - 8, y - 10 + Math.max(0, legOffset), 6, 10, "#241815");
  pxRect(ctx, x + 2, y - 10 + Math.max(0, -legOffset), 6, 10, "#241815");

  // Thermal suit torso
  pxRect(ctx, x - 10, y - 28 + bob, 20, 18, "#d97a2b");
  pxRect(ctx, x - 8, y - 26 + bob, 16, 14, "#f09d42");
  // Chest gauge stripe
  pxRect(ctx, x - 4, y - 22 + bob, 8, 6, "#2d3b3f");
  pxRect(ctx, x - 2, y - 20 + bob, 4, 2, "#49d17c");

  // Hard hat & visor
  pxRect(ctx, x - 10, y - 40 + bob, 20, 12, "#f4c430");
  pxRect(ctx, x - 12, y - 34 + bob, 24, 4, "#c8961e");
  // Visor facing direction
  const visorX = dir >= 0 ? x : x - 8;
  pxRect(ctx, visorX, y - 32 + bob, 8, 6, "#5cd6f2");

  // Brass wrench held at side
  const wrenchX = dir >= 0 ? x + 10 : x - 14;
  pxRect(ctx, wrenchX, y - 24 + bob, 4, 14, "#c8963e");
  pxRect(ctx, wrenchX - 2, y - 26 + bob, 8, 4, "#f0cb75");
}

function drawInteractPrompt(ctx, target) {
  if (!target) return;
  const x = Math.round(target.x);
  const y = Math.round(target.y - 38);
  drawBevelBox(ctx, x - 16, y - 14, 32, 20, "#1f1411", "#c8963e", "#0e0807");
  ctx.fillStyle = "#fff4c2";
  ctx.font = "bold 11px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText("E", x, y);
}

function drawTrainingGuide(ctx, level, training) {
  if (!level.isTraining || !training) return;

  const boxX = 180;
  const boxY = 88;
  const boxW = 440;
  const boxH = 44;

  const done = training.complete;
  drawBevelBox(
    ctx,
    boxX,
    boxY,
    boxW,
    boxH,
    "#1d1411",
    done ? "#49d17c" : "#d4a046",
    "#0e0807"
  );

  ctx.textAlign = "center";
  ctx.font = "bold 11px ui-monospace, monospace";
  ctx.fillStyle = done ? "#49d17c" : "#ffcf40";

  let text = "";
  if (done) {
    text = "TRAINING COMPLETE! Click Level 2 when ready.";
  } else if (training.step === 0) {
    text = "STEP 1/3: Drag the Rheostat or press W/S to adjust heat.";
  } else if (training.step === 1) {
    text = "STEP 2/3: Toggle a Valve (click it, press 1/2, or walk + E).";
  } else {
    text = `STEP 3/3: Hold Optimal Flow (${training.holdTime.toFixed(1)}s / 3.0s) safely!`;
  }

  ctx.fillText(text, boxX + boxW / 2, boxY + 20);

  // Small progress bar inside guide box
  const pct = done
    ? 1
    : training.step === 0
      ? 0.15
      : training.step === 1
        ? 0.45
        : Math.min(1, 0.5 + (training.holdTime / 3.0) * 0.5);

  pxRect(ctx, boxX + 24, boxY + 29, boxW - 48, 6, "#0e0807");
  pxRect(ctx, boxX + 24, boxY + 29, Math.round((boxW - 48) * pct), 6, done ? "#49d17c" : "#ffcf40");
}

function drawDualLaneGuide(ctx, level, state) {
  if (!level.isDualLane) return;

  const boxX = 160;
  const boxY = 82;
  const boxW = 480;
  const boxH = 54;
  const balanced = Boolean(state.laneBalanced);
  const done = Boolean(state.levelWon);

  drawBevelBox(
    ctx,
    boxX,
    boxY,
    boxW,
    boxH,
    "#1d1411",
    done || balanced ? "#49d17c" : "#ffa02e",
    "#0e0807"
  );

  ctx.font = "bold 10px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffcf40";
  ctx.fillText(`LANE A [Z/X]: ${Math.round(state.laneAResistance)}Ω`, boxX + 16, boxY + 20);

  ctx.textAlign = "right";
  ctx.fillStyle = "#ff9f1c";
  ctx.fillText(`LANE B [N/M]: ${Math.round(state.laneBResistance)}Ω`, boxX + boxW - 16, boxY + 20);

  ctx.textAlign = "center";
  ctx.fillStyle = balanced ? "#49d17c" : "#ff9f70";
  const status = done
    ? "FOUNDRY BALANCED!"
    : balanced
      ? `BALANCED — HOLD OPTIMAL FLOW (${(state.dualHoldTime || 0).toFixed(1)}s / 4.0s)`
      : "MATCH LANE A & B RESISTANCE (WITHIN 12Ω)";
  ctx.fillText(status, boxX + boxW / 2, boxY + 38);

  const pct = done ? 1 : Math.min(1, (state.dualHoldTime || 0) / 4.0);
  pxRect(ctx, boxX + 24, boxY + 44, boxW - 48, 4, "#0e0807");
  pxRect(ctx, boxX + 24, boxY + 44, Math.round((boxW - 48) * pct), 4, "#49d17c");

  // Fair imbalance stress bar directly beneath the guide box
  const stress = Math.max(0, Math.min(100, state.imbalanceStress || 0));
  const stressColor = stress >= 70 ? "#ff4d4d" : stress >= 40 ? "#ff9f1c" : "#49d17c";
  pxRect(ctx, boxX + 90, boxY + boxH + 4, boxW - 180, 6, "#0e0807");
  pxRect(ctx, boxX + 90, boxY + boxH + 4, Math.round((boxW - 180) * (stress / 100)), 6, stressColor);
  ctx.fillStyle = stressColor;
  ctx.font = "bold 9px ui-monospace, monospace";
  ctx.textAlign = "right";
  ctx.fillText(`STRESS ${Math.round(stress)}%`, boxX + 84, boxY + boxH + 10);
}

function drawShadowPassageGuide(ctx, level, state) {
  if (!level.isShadowPassage) return;

  // Narrow basalt route pillars on the deck
  for (const gx of [290, 510]) {
    drawBevelBox(ctx, gx - 8, 224, 16, 68, "#2b1d19", "#5c433c", "#140c0a");
  }

  const boxX = 170;
  const boxY = 82;
  const boxW = 460;
  const boxH = 44;
  const armed = state.elapsed >= 3.5;
  const done = Boolean(state.levelWon);

  drawBevelBox(
    ctx,
    boxX,
    boxY,
    boxW,
    boxH,
    "#1d1411",
    done ? "#49d17c" : armed ? "#ff4d4d" : "#ffcf40",
    "#0e0807"
  );

  ctx.textAlign = "center";
  ctx.font = "bold 11px ui-monospace, monospace";
  ctx.fillStyle = done ? "#49d17c" : armed ? "#ff8888" : "#ffcf40";
  const text = done
    ? "MOLTEN PASSAGE CLEARED!"
    : armed
      ? `DODGE 3s SHADOW & HOLD OPTIMAL FLOW (${(state.passageHoldTime || 0).toFixed(1)}s / 5.0s)`
      : `SHADOW ARMS IN ${Math.max(0, 3.5 - state.elapsed).toFixed(1)}s — KEEP MOVING!`;
  ctx.fillText(text, boxX + boxW / 2, boxY + 20);

  const pct = done ? 1 : Math.min(1, (state.passageHoldTime || 0) / 5.0);
  pxRect(ctx, boxX + 24, boxY + 29, boxW - 48, 6, "#0e0807");
  pxRect(ctx, boxX + 24, boxY + 29, Math.round((boxW - 48) * pct), 6, "#49d17c");
}

function drawDroplets(ctx, droplets, level) {
  if (!droplets || droplets.length === 0) return;
  for (const d of droplets) {
    // Landing warning shadow on the basalt floor
    const progress = Math.max(0, Math.min(1, (d.y - 86) / (294 - 86)));
    ctx.globalAlpha = 0.25 + progress * 0.45;
    pxRect(ctx, d.x - 8, 290, 16, 4, "#ff4d4d");
    ctx.globalAlpha = 1;

    // Falling magma droplet body & hot core
    pxRect(ctx, d.x - 5, d.y, 10, 10, level.accent);
    pxRect(ctx, d.x - 3, d.y + 2, 6, 6, level.lavaBright);
  }
}

export function renderScene(ctx, level, state, { isPaused = false } = {}) {
  ctx.imageSmoothingEnabled = false;

  drawCavernBackground(ctx, level, state.elapsed);
  drawPlayFloorAndMagmaBasin(ctx, level, state, state.elapsed);
  drawPipesAndChambers(ctx, level, state, state.elapsed);
  drawValves(ctx, state.valves, state.hoveredId);
  drawVents(ctx, state.vents, state.hoveredId);
  drawDelayedShadow(ctx, state.shadow, state.player.y, Boolean(level.isShadowPassage), state.elapsed);
  drawDroplets(ctx, state.droplets, level);
  drawPlayer(ctx, state.player, state.elapsed);
  drawInteractPrompt(ctx, state.nearbyTarget);
  drawParticles(ctx, state.particles);
  drawRheostatSlider(ctx, state, level, state.hoveredId);
  drawTrainingGuide(ctx, level, state.training);
  drawDualLaneGuide(ctx, level, state);
  drawShadowPassageGuide(ctx, level, state);
  drawTopHUD(ctx, level, state, isPaused);
}
