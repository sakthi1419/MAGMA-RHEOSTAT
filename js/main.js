import { CONFIG } from "./config.js";
import { GameLoop } from "./gameLoop.js";
import { getLevel } from "./levels.js";
import { LAYOUT, renderScene } from "./renderer.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

canvas.width = CONFIG.CANVAS_WIDTH;
canvas.height = CONFIG.CANVAS_HEIGHT;
ctx.imageSmoothingEnabled = false;

const levelLabel = document.getElementById("levelLabel");
const statusLabel = document.getElementById("statusLabel");
const fpsLabel = document.getElementById("fpsLabel");
const btnStart = document.getElementById("btnStart");
const btnPause = document.getElementById("btnPause");
const btnReset = document.getElementById("btnReset");
const levelButtons = Array.from(document.querySelectorAll(".lvl-btn"));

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
};

function getCanvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CONFIG.CANVAS_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * CONFIG.CANVAS_HEIGHT,
  };
}

function hitTest(x, y) {
  // Check slider bar
  if (
    x >= LAYOUT.SLIDER_X - 14 &&
    x <= LAYOUT.SLIDER_X + LAYOUT.SLIDER_W + 14 &&
    y >= LAYOUT.SLIDER_Y - 12 &&
    y <= LAYOUT.SLIDER_Y + LAYOUT.SLIDER_H + 16
  ) {
    return "slider";
  }

  // Check valves
  for (const v of state.valves) {
    const dx = x - v.x;
    const dy = y - v.y;
    if (dx * dx + dy * dy <= (LAYOUT.VALVE_R + 4) * (LAYOUT.VALVE_R + 4)) {
      return v.id;
    }
  }

  // Check coolant vents
  for (const c of state.vents) {
    if (
      x >= c.x - LAYOUT.VENT_W / 2 &&
      x <= c.x + LAYOUT.VENT_W / 2 &&
      y >= c.y - LAYOUT.VENT_H / 2 &&
      y <= c.y + LAYOUT.VENT_H / 2
    ) {
      return c.id;
    }
  }

  return null;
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
    btn.classList.toggle("active", Number(btn.dataset.level) === state.currentLevel);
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
  state.currentLevel = clamped;
  state.elapsed = 0;
  state.rheostat = 45;
  state.temperature = level.ambientHeat;
  state.valves = level.valves.map((v) => ({ ...v }));
  state.vents = level.vents.map((c) => ({ ...c }));
  state.particles = [];
  state.hoveredId = null;
  state.draggingSlider = false;
  updateHUD();
  render();
}

function update(dt) {
  const level = getLevel(state.currentLevel);
  state.elapsed += dt;

  // Target temperature based on ambient heat, rheostat setting, and open valves
  const valveBoost = state.valves.reduce((sum, v) => sum + (v.open ? v.power : 0), 0);
  const desiredTemp = Math.min(
    100,
    level.ambientHeat + state.rheostat * 0.45 + valveBoost * 0.45
  );
  state.temperature += (desiredTemp - state.temperature) * Math.min(1, dt * 1.4);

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

// Pointer interactions for rheostat slider, brass valves, and coolant vents
function setRheostatFromX(x) {
  const ratio = (x - LAYOUT.SLIDER_X) / LAYOUT.SLIDER_W;
  state.rheostat = Math.max(0, Math.min(100, ratio * 100));
}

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
    valve.open = !valve.open;
    render();
    return;
  }

  const vent = state.vents.find((c) => c.id === hit);
  if (vent) {
    state.temperature = Math.max(0, state.temperature - 10);
    spawnSteamBurst(vent.x, vent.y);
    render();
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
    loadLevel(Number(btn.dataset.level));
  });
});

// Initial render
loadLevel(1);
