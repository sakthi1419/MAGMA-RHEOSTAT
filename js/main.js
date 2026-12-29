import { AudioEngine } from "./audio.js";
import { CONFIG } from "./config.js";
import { checkDropletCollisions, checkPlayerHazards, checkShadowCollision, validateInteraction } from "./collisions.js";
import { GameLoop } from "./gameLoop.js";
import { createHazardSystem, updateMagmaDroplets } from "./hazards.js";
import { getLevel, LEVELS } from "./levels.js";
import { createMechanicsState, stepMechanics, triggerManualVent } from "./mechanics.js";
import { LAYOUT, renderScene } from "./renderer.js";
import { loadSave, recordBestScore, resetSave, writeSave } from "./storage.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

canvas.width = CONFIG.CANVAS_WIDTH;
canvas.height = CONFIG.CANVAS_HEIGHT;
ctx.imageSmoothingEnabled = false;

const saveData = loadSave();
const audio = new AudioEngine();
audio.setMusicEnabled(saveData.settings.music);
audio.setSfxEnabled(saveData.settings.sfx);

const optMusic = document.getElementById("optMusic");
const optSfx = document.getElementById("optSfx");
if (optMusic) optMusic.checked = saveData.settings.music;
if (optSfx) optSfx.checked = saveData.settings.sfx;

const levelLabel = document.getElementById("levelLabel");
const statusLabel = document.getElementById("statusLabel");
const fpsLabel = document.getElementById("fpsLabel");
const btnMenu = document.getElementById("btnMenu");
const btnStart = document.getElementById("btnStart");
const btnPause = document.getElementById("btnPause");
const btnReset = document.getElementById("btnReset");
const levelButtons = Array.from(document.querySelectorAll(".lvl-btn"));

const menuOverlay = document.getElementById("menuOverlay");
const screenHome = document.getElementById("screenHome");
const screenLevels = document.getElementById("screenLevels");
const screenHow = document.getElementById("screenHow");
const screenSettings = document.getElementById("screenSettings");
const levelCards = document.getElementById("levelCards");
const optTips = document.getElementById("optTips");
const optDifficulty = document.getElementById("optDifficulty");

optTips.checked = saveData.settings.showTips;
optDifficulty.value = saveData.settings.difficulty;

function showMenuScreen(target) {
  menuOverlay.classList.remove("hidden");
  [screenHome, screenLevels, screenHow, screenSettings].forEach((el) =>
    el.classList.toggle("hidden", el !== target)
  );
  if (target === screenLevels) {
    renderLevelCards();
  }
}

function hideMenu() {
  menuOverlay.classList.add("hidden");
}

function renderLevelCards() {
  levelCards.innerHTML = "";
  for (const lvl of LEVELS) {
    const locked = lvl.id > state.unlockedLevel;
    const best = saveData.bestScores[lvl.id] || 0;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-card-btn";
    btn.disabled = locked;
    btn.innerHTML = `<span>${lvl.id}. ${lvl.name}${locked ? " (Locked)" : ""}</span><span class="level-card-meta">Best: ${best}</span>`;
    btn.addEventListener("click", () => {
      if (!locked) {
        loadLevel(lvl.id);
        hideMenu();
        loop.start();
        updateHUD();
      }
    });
    levelCards.appendChild(btn);
  }
}

const PLAYER_MIN_X = 148;
const PLAYER_MAX_X = 652;
const PLAYER_Y = 294;
const PLAYER_SPEED = 220;
const INTERACT_RANGE = 56;
const RHEOSTAT_KEY_SPEED = 45;

const keys = new Set();

const state = {
  currentLevel: 1,
  elapsed: 0,
  rheostat: 45,
  temperature: 30,
  valves: [],
  vents: [],
  particles: [],
  hoveredId: null,
  draggingSlider: false,
  emberTimer: 0,
  player: {
    x: 400,
    y: PLAYER_Y,
    facing: 1,
    moving: false,
    targetX: null,
    invulnTimer: 0,
  },
  nearbyTarget: null,
  health: 3,
  score: 0,
  gameOver: false,
  levelWon: false,
  unlockedLevel: saveData.unlockedLevel,
  statusMessage: "",
  statusColor: "#fff4c2",
  statusTimer: 0,
  training: {
    step: 0,
    movedRheostat: false,
    toggledValve: false,
    holdTime: 0,
    complete: false,
  },
};

function showStatus(message, color = "#fff4c2", duration = 1.6) {
  state.statusMessage = message;
  state.statusColor = color;
  state.statusTimer = duration;
}

function getCanvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CONFIG.CANVAS_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * CONFIG.CANVAS_HEIGHT,
  };
}

function hitTest(x, y) {
  if (
    x >= LAYOUT.SLIDER_X - 14 &&
    x <= LAYOUT.SLIDER_X + LAYOUT.SLIDER_W + 14 &&
    y >= LAYOUT.SLIDER_Y - 12 &&
    y <= LAYOUT.SLIDER_Y + LAYOUT.SLIDER_H + 16
  ) {
    return "slider";
  }

  for (const v of state.valves) {
    const dx = x - v.x;
    const dy = y - v.y;
    if (dx * dx + dy * dy <= (LAYOUT.VALVE_R + 6) * (LAYOUT.VALVE_R + 6)) {
      return v.id;
    }
  }

  for (const c of state.vents) {
    if (
      x >= c.x - LAYOUT.VENT_W / 2 - 4 &&
      x <= c.x + LAYOUT.VENT_W / 2 + 4 &&
      y >= c.y - LAYOUT.VENT_H / 2 - 4 &&
      y <= c.y + LAYOUT.VENT_H / 2 + 4
    ) {
      return c.id;
    }
  }

  return null;
}

function findNearbyTarget() {
  let best = null;
  let bestDist = INTERACT_RANGE;
  const px = state.player.x;

  for (const v of state.valves) {
    const dist = Math.abs(v.x - px);
    if (dist < bestDist) {
      bestDist = dist;
      best = { type: "valve", ref: v, x: v.x, y: v.y };
    }
  }

  for (const c of state.vents) {
    const dist = Math.abs(c.x - px);
    if (dist < bestDist) {
      bestDist = dist;
      best = { type: "vent", ref: c, x: c.x, y: c.y };
    }
  }

  return best;
}

function triggerVent(vent, { requireRange = false } = {}) {
  const check = validateInteraction(
    state.player,
    { type: "vent", ref: vent, x: vent.x, y: vent.y },
    {
      maxRange: INTERACT_RANGE,
      paused: loop.paused,
      gameOver: state.gameOver,
      requireRange,
    }
  );
  if (!check.valid) {
    showStatus(check.reason, "#ffcf40");
    return;
  }
  if (triggerManualVent(vent, state)) {
    audio.playVent();
    spawnSteamBurst(vent.x, vent.y);
    showStatus("COOLANT VENT ACTIVATED", "#8ad8e8");
  }
}

function toggleValve(valve, { requireRange = false } = {}) {
  const check = validateInteraction(
    state.player,
    { type: "valve", ref: valve, x: valve.x, y: valve.y },
    {
      maxRange: INTERACT_RANGE,
      paused: loop.paused,
      gameOver: state.gameOver,
      requireRange,
    }
  );
  if (!check.valid) {
    showStatus(check.reason, "#ffcf40");
    return;
  }
  valve.open = !valve.open;
  audio.playValve();
  if (state.training) {
    state.training.toggledValve = true;
  }
  showStatus(valve.open ? "VALVE OPENED" : "VALVE SHUT", "#49d17c");
}

function interactWithNearby() {
  const target = state.nearbyTarget || findNearbyTarget();
  const check = validateInteraction(state.player, target, {
    maxRange: INTERACT_RANGE,
    paused: loop.paused,
    gameOver: state.gameOver,
  });
  if (!check.valid) {
    showStatus(check.reason, "#ffcf40");
    render();
    return;
  }

  if (target.type === "valve") {
    toggleValve(target.ref, { requireRange: true });
  } else if (target.type === "vent") {
    triggerVent(target.ref, { requireRange: true });
  }
  render();
}

function spawnEmber() {
  const level = getLevel(state.currentLevel);
  state.particles.push({
    x: 20 + Math.random() * (CONFIG.CANVAS_WIDTH - 40),
    y: 350 + Math.random() * 20,
    vx: (Math.random() - 0.5) * 18,
    vy: -28 - Math.random() * 34,
    size: Math.random() > 0.5 ? 4 : 3,
    color: Math.random() > 0.4 ? level.lavaBright : level.accent,
    life: 1.6 + Math.random() * 1.2,
    maxLife: 2.8,
  });
}

function spawnSteamBurst(x, y) {
  for (let i = 0; i < 10; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * 28,
      y: y - 8,
      vx: (Math.random() - 0.5) * 32,
      vy: -45 - Math.random() * 40,
      size: Math.random() > 0.5 ? 6 : 4,
      color: i % 2 === 0 ? "#d7f2f8" : "#9ecbd6",
      life: 0.7 + Math.random() * 0.4,
      maxLife: 1.1,
    });
  }
}

function updateHUD() {
  const level = getLevel(state.currentLevel);
  levelLabel.textContent = `Level ${level.id} / ${CONFIG.TOTAL_LEVELS}: ${level.name}`;

  levelButtons.forEach((btn) => {
    const num = Number(btn.dataset.level);
    btn.classList.toggle("active", num === state.currentLevel);
    const locked = num > state.unlockedLevel;
    btn.disabled = locked;
    btn.title = locked ? `Clear Level ${num - 1} to unlock` : `Play Level ${num}`;
  });

  if (!loop.running) {
    statusLabel.textContent = "READY";
    btnStart.disabled = false;
    btnPause.disabled = true;
    btnPause.textContent = "Pause";
  } else if (loop.paused) {
    statusLabel.textContent = "PAUSED";
    btnStart.disabled = true;
    btnPause.disabled = false;
    btnPause.textContent = "Resume";
  } else {
    statusLabel.textContent = "RUNNING";
    btnStart.disabled = true;
    btnPause.disabled = false;
    btnPause.textContent = "Pause";
  }
}

function loadLevel(levelNumber) {
  const clamped = Math.max(1, Math.min(CONFIG.TOTAL_LEVELS, levelNumber));
  const level = getLevel(clamped);
  const mech = createMechanicsState(level, 400);

  state.currentLevel = clamped;
  Object.assign(state, mech);
  state.valves = level.valves.map((v) => ({ ...v }));
  state.particles = [];
  state.hoveredId = null;
  state.draggingSlider = false;
  state.player.x = 400;
  state.player.y = PLAYER_Y;
  state.player.facing = 1;
  state.player.moving = false;
  state.player.targetX = null;
  state.player.invulnTimer = 0;
  state.health = 3;
  state.score = 0;
  state.gameOver = false;
  state.levelWon = false;
  state.loseReason = "";
  state.statusMessage = "";
  state.statusTimer = 0;
  state.training = {
    step: 0,
    movedRheostat: false,
    toggledValve: false,
    holdTime: 0,
    complete: false,
  };
  state.dualHoldTime = 0;
  state.passageHoldTime = 0;
  state.hazards = createHazardSystem();
  state.droplets = state.hazards.droplets;
  state.nearbyTarget = findNearbyTarget();
  updateHUD();
  render();
}

function update(dt) {
  if (state.gameOver || state.levelWon) {
    fpsLabel.textContent = `FPS: ${loop.fps}`;
    return;
  }

  const level = getLevel(state.currentLevel);

  if (state.statusTimer > 0) {
    state.statusTimer = Math.max(0, state.statusTimer - dt);
  }
  if (state.player.invulnTimer > 0) {
    state.player.invulnTimer = Math.max(0, state.player.invulnTimer - dt);
  }

  // Player horizontal movement (keyboard)
  let moveDir = 0;
  if (keys.has("ArrowLeft") || keys.has("KeyA")) moveDir -= 1;
  if (keys.has("ArrowRight") || keys.has("KeyD")) moveDir += 1;

  if (moveDir !== 0) {
    state.player.targetX = null;
    state.player.x = Math.max(
      PLAYER_MIN_X,
      Math.min(PLAYER_MAX_X, state.player.x + moveDir * PLAYER_SPEED * dt)
    );
    state.player.facing = moveDir;
    state.player.moving = true;
  } else if (state.player.targetX !== null) {
    // Click-to-walk on the deck
    const dx = state.player.targetX - state.player.x;
    if (Math.abs(dx) <= 4) {
      state.player.x = state.player.targetX;
      state.player.targetX = null;
      state.player.moving = false;
    } else {
      const dir = Math.sign(dx);
      state.player.x = Math.max(
        PLAYER_MIN_X,
        Math.min(PLAYER_MAX_X, state.player.x + dir * PLAYER_SPEED * dt)
      );
      state.player.facing = dir;
      state.player.moving = true;
    }
  } else {
    state.player.moving = false;
  }

  state.nearbyTarget = findNearbyTarget();

  // Keyboard rheostat adjustment (W/S or Up/Down)
  if (keys.has("ArrowUp") || keys.has("KeyW")) {
    state.rheostat = Math.min(100, state.rheostat + RHEOSTAT_KEY_SPEED * dt);
    state.training.movedRheostat = true;
  }
  if (keys.has("ArrowDown") || keys.has("KeyS")) {
    state.rheostat = Math.max(0, state.rheostat - RHEOSTAT_KEY_SPEED * dt);
    state.training.movedRheostat = true;
  }

  // Dual-lane resistance controls (Level 2+: Z/X for Lane A, N/M for Lane B)
  if (level.isDualLane) {
    if (keys.has("KeyZ")) state.laneAResistance = Math.max(10, state.laneAResistance - 40 * dt);
    if (keys.has("KeyX")) state.laneAResistance = Math.min(90, state.laneAResistance + 40 * dt);
    if (keys.has("KeyN")) state.laneBResistance = Math.max(10, state.laneBResistance - 40 * dt);
    if (keys.has("KeyM")) state.laneBResistance = Math.min(90, state.laneBResistance + 40 * dt);
  }

  // Step modular mechanics (basalt crust, coil resistance, conveyor, delayed shadow, cycling vents)
  stepMechanics(state, level, state.valves, state.player.x, dt, {
    onVentBurst: (v) => spawnSteamBurst(v.x, v.y),
  });

  // Step falling magma droplets with gravity & splash particles
  updateMagmaDroplets(state.hazards, level, dt, {
    onSplash: (sx, sy) => {
      for (let i = 0; i < 4; i++) {
        state.particles.push({
          x: sx,
          y: sy - 2,
          vx: (Math.random() - 0.5) * 60,
          vy: -30 - Math.random() * 40,
          size: 3,
          color: level.lavaBright,
          life: 0.45,
          maxLife: 0.45,
        });
      }
    },
  });

  // Sprite collision checks against active vents, superheated ingots, droplets, and 3s shadow
  if (state.player.invulnTimer <= 0) {
    const hazard = checkPlayerHazards(state.player, state.ingots, state.vents);
    const dropletHit = checkDropletCollisions(state.player, state.droplets);
    const shadowHit = level.isShadowPassage
      ? checkShadowCollision(state.player, state.shadow, state.elapsed)
      : { hit: false };
    const hitEvent = hazard.hit ? hazard : dropletHit.hit ? dropletHit : shadowHit;
    if (hitEvent.hit) {
      state.health = Math.max(0, state.health - 1);
      state.player.invulnTimer = 1.4;
      const knockDir = state.player.x >= hitEvent.source.x ? 1 : -1;
      state.player.x = Math.max(
        PLAYER_MIN_X,
        Math.min(PLAYER_MAX_X, state.player.x + knockDir * 36)
      );
      showStatus(hitEvent.message, "#ff4d4d", 1.8);
      if (state.health <= 0) {
        state.gameOver = true;
        updateHUD();
      }
    }
  }

  // Score climbs steadily when temperature stays in the target optimal zone
  const inOptimalZone =
    state.temperature >= level.targetMin && state.temperature <= level.targetMax;
  if (inOptimalZone) {
    state.score += dt * 10;
  }

  // Level 1 guided training progression with score rewards & Level 2 unlock
  if (level.isTraining && !state.training.complete) {
    if (state.training.step === 0 && state.training.movedRheostat) {
      state.training.step = 1;
      state.score += 50;
      showStatus("OBJECTIVE 1 DONE! +50 PTS", "#ffcf40", 1.8);
    } else if (state.training.step === 1 && state.training.toggledValve) {
      state.training.step = 2;
      state.score += 75;
      showStatus("OBJECTIVE 2 DONE! +75 PTS", "#49d17c", 1.8);
    } else if (state.training.step === 2) {
      if (inOptimalZone) {
        state.training.holdTime = Math.min(3.0, state.training.holdTime + dt);
        if (state.training.holdTime >= 3.0) {
          state.training.complete = true;
          state.levelWon = true;
          state.score += 200;
          state.unlockedLevel = Math.max(state.unlockedLevel, 2);
          saveData.unlockedLevel = state.unlockedLevel;
          recordBestScore(saveData, level.id, state.score);
          writeSave(saveData);
          showStatus("TRAINING CLEARED! +200 PTS — LVL 2 UNLOCKED", "#49d17c", 3.0);
          updateHUD();
        }
      } else {
        state.training.holdTime = Math.max(0, state.training.holdTime - dt * 0.5);
      }
    }
  }

  // Level 2 & 4 dual-conveyor balance objective (unlocks next level)
  if (level.isDualLane && !state.levelWon) {
    if (state.imbalanceStress >= 60 && !state.imbalanceWarned) {
      state.imbalanceWarned = true;
      showStatus("IMBALANCE RISING! MATCH Z/X & N/M", "#ff9f1c", 2.0);
    }
    if (state.imbalanceStress >= 100) {
      state.gameOver = true;
      state.loseReason = "LANE IMBALANCE!";
      updateHUD();
      return;
    }

    const reqHold = level.isFinalStage ? 8.0 : level.id >= 4 ? 6.0 : 4.0;
    if (inOptimalZone && state.laneBalanced) {
      state.dualHoldTime = Math.min(reqHold, (state.dualHoldTime || 0) + dt);
      if (state.dualHoldTime >= reqHold) {
        state.levelWon = true;
        const baseReward = level.isFinalStage ? 600 : level.id >= 4 ? 400 : 250;
        let bonus = 0;
        if (level.isFinalStage) {
          bonus += state.health * 50;
          if (state.health === 3) bonus += 300; // No-damage bonus
          if ((state.coolant || 0) >= 50) bonus += 150; // Coolant efficiency bonus
        }
        const totalReward = baseReward + bonus;
        const nextUnlock = Math.min(CONFIG.TOTAL_LEVELS, level.id + 1);
        state.score += totalReward;
        state.unlockedLevel = Math.max(state.unlockedLevel, nextUnlock);
        saveData.unlockedLevel = state.unlockedLevel;
        recordBestScore(saveData, level.id, state.score);
        writeSave(saveData);
        showStatus(
          level.isFinalStage
            ? `VICTORY! +${baseReward} (+${bonus} BONUS)`
            : `${level.name.toUpperCase()} CLEARED! +${totalReward} PTS — LVL ${nextUnlock} UNLOCKED`,
          "#49d17c",
          3.8
        );
        updateHUD();
      }
    } else {
      state.dualHoldTime = Math.max(0, (state.dualHoldTime || 0) - dt * 0.4);
    }
  }

  // Level 3 Molten Passage objective (only when not dual-lane)
  if (level.isShadowPassage && !level.isDualLane && !state.levelWon) {
    if (inOptimalZone) {
      state.passageHoldTime = Math.min(5.0, (state.passageHoldTime || 0) + dt);
      if (state.passageHoldTime >= 5.0) {
        state.levelWon = true;
        state.score += 300;
        state.unlockedLevel = Math.max(state.unlockedLevel, 4);
        showStatus("PASSAGE CLEARED! +300 PTS — LVL 4 UNLOCKED", "#49d17c", 3.0);
        updateHUD();
      }
    } else {
      state.passageHoldTime = Math.max(0, (state.passageHoldTime || 0) - dt * 0.35);
    }
  }

  // Ambient rising ember particles
  state.emberTimer += dt;
  if (state.emberTimer >= 0.14) {
    state.emberTimer = 0;
    spawnEmber();
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
    }
  }

  fpsLabel.textContent = `FPS: ${loop.fps}`;
}

function render() {
  renderScene(ctx, getLevel(state.currentLevel), state, { isPaused: loop.paused });
}

const loop = new GameLoop({
  update,
  render,
  maxDt: CONFIG.MAX_DT,
});

function setRheostatFromX(x) {
  const ratio = (x - LAYOUT.SLIDER_X) / LAYOUT.SLIDER_W;
  state.rheostat = Math.max(0, Math.min(100, ratio * 100));
  state.training.movedRheostat = true;
}

// Mouse / pointer controls
canvas.addEventListener("pointerdown", (e) => {
  const { x, y } = getCanvasCoords(e);
  const hit = hitTest(x, y);

  if (hit === "slider") {
    state.draggingSlider = true;
    setRheostatFromX(x);
    render();
    return;
  }

  const valve = state.valves.find((v) => v.id === hit);
  if (valve) {
    toggleValve(valve, { requireRange: false });
    render();
    return;
  }

  const vent = state.vents.find((c) => c.id === hit);
  if (vent) {
    triggerVent(vent, { requireRange: false });
    render();
    return;
  }

  // Click on the basalt deck to walk the player there
  if (y >= 240 && y <= 340) {
    state.player.targetX = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, x));
  }
});

canvas.addEventListener("pointermove", (e) => {
  const { x, y } = getCanvasCoords(e);
  if (state.draggingSlider) {
    setRheostatFromX(x);
    canvas.style.cursor = "grabbing";
    render();
    return;
  }
  const hit = hitTest(x, y);
  state.hoveredId = hit;
  canvas.style.cursor = hit ? "pointer" : "default";
});

window.addEventListener("pointerup", () => {
  state.draggingSlider = false;
  canvas.style.cursor = state.hoveredId ? "pointer" : "default";
});

// Keyboard controls
window.addEventListener("keydown", (e) => {
  if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)
  ) {
    e.preventDefault();
  }

  if (e.repeat) return;
  keys.add(e.code);

  if (e.code === "KeyE" || e.code === "Space") {
    interactWithNearby();
  } else if (e.code === "KeyQ" && state.vents.length > 0) {
    const nearestVent = state.vents.reduce((a, b) =>
      Math.abs(a.x - state.player.x) < Math.abs(b.x - state.player.x) ? a : b
    );
    triggerVent(nearestVent);
    render();
  } else if (e.code === "KeyP") {
    if (loop.running) {
      loop.paused ? loop.resume() : loop.pause();
      updateHUD();
      render();
    }
  } else if (e.code === "Enter" && state.levelWon) {
    const nextLevel = Math.min(CONFIG.TOTAL_LEVELS, state.currentLevel + 1);
    if (nextLevel <= state.unlockedLevel) {
      loadLevel(nextLevel);
    }
  } else if (e.code === "KeyR") {
    loop.stop();
    fpsLabel.textContent = "FPS: 0";
    loadLevel(state.currentLevel);
  } else if (e.code.startsWith("Digit")) {
    const idx = Number(e.code.replace("Digit", "")) - 1;
    if (idx >= 0 && idx < state.valves.length) {
      state.valves[idx].open = !state.valves[idx].open;
      render();
    }
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
});

window.addEventListener("blur", () => {
  keys.clear();
});

// UI controls
btnStart.addEventListener("click", () => {
  loop.start();
  updateHUD();
});

btnPause.addEventListener("click", () => {
  if (loop.paused) {
    loop.resume();
  } else {
    loop.pause();
  }
  updateHUD();
  render();
});

btnReset.addEventListener("click", () => {
  loop.stop();
  fpsLabel.textContent = "FPS: 0";
  loadLevel(state.currentLevel);
});

levelButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const num = Number(btn.dataset.level);
    if (num <= state.unlockedLevel) {
      loadLevel(num);
    }
  });
});

  // Menu screen button bindings
  btnMenu.addEventListener("click", () => {
    loop.pause();
    updateHUD();
    showMenuScreen(screenHome);
  });
  document.getElementById("btnPlayMenu").addEventListener("click", () => {
    audio.startMusic();
    hideMenu();
    loop.start();
    updateHUD();
  });
  document.getElementById("btnLevelsMenu").addEventListener("click", () => showMenuScreen(screenLevels));
  document.getElementById("btnHowMenu").addEventListener("click", () => showMenuScreen(screenHow));
  document.getElementById("btnSettingsMenu").addEventListener("click", () => showMenuScreen(screenSettings));
  document.querySelectorAll(".btn-back").forEach((b) =>
    b.addEventListener("click", () => showMenuScreen(screenHome))
  );

  if (optMusic) {
    optMusic.addEventListener("change", () => {
      saveData.settings.music = optMusic.checked;
      audio.setMusicEnabled(optMusic.checked);
      writeSave(saveData);
    });
  }
  if (optSfx) {
    optSfx.addEventListener("change", () => {
      saveData.settings.sfx = optSfx.checked;
      audio.setSfxEnabled(optSfx.checked);
      writeSave(saveData);
    });
  }
  optTips.addEventListener("change", () => {
    saveData.settings.showTips = optTips.checked;
    writeSave(saveData);
  });
  optDifficulty.addEventListener("change", () => {
    saveData.settings.difficulty = optDifficulty.value;
    writeSave(saveData);
  });
  document.getElementById("btnClearSave").addEventListener("click", () => {
    const fresh = resetSave();
    saveData.unlockedLevel = fresh.unlockedLevel;
    saveData.bestScores = fresh.bestScores;
    saveData.settings = fresh.settings;
    state.unlockedLevel = 1;
    loadLevel(1);
    showStatus("SAVED PROGRESS RESET", "#ffcf40");
  });

// Initial render
loadLevel(1);
showMenuScreen(screenHome);
