import { CONFIG } from "./config.js";
import { GameLoop } from "./gameLoop.js";
import { getLevel } from "./levels.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Ensure internal resolution is explicitly 800x500
canvas.width = CONFIG.CANVAS_WIDTH;
canvas.height = CONFIG.CANVAS_HEIGHT;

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
};

function updateHUD() {
  const level = getLevel(state.currentLevel);
  levelLabel.textContent = `Level ${level.id} / ${CONFIG.TOTAL_LEVELS}: ${level.name}`;

  levelButtons.forEach((btn) => {
    const isActive = Number(btn.dataset.level) === state.currentLevel;
    btn.classList.toggle("active", isActive);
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
  state.currentLevel = clamped;
  state.elapsed = 0;
  updateHUD();
  render();
}

function update(dt) {
  state.elapsed += dt;
  fpsLabel.textContent = `FPS: ${loop.fps}`;
}

function render() {
  const level = getLevel(state.currentLevel);
  const w = CONFIG.CANVAS_WIDTH;
  const h = CONFIG.CANVAS_HEIGHT;

  // Background
  ctx.fillStyle = "#140c0a";
  ctx.fillRect(0, 0, w, h);

  // Subtle grid
  ctx.strokeStyle = "rgba(255, 130, 80, 0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Animated magma wave preview tied to the current level
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) {
    const wave =
      Math.sin(x * 0.015 + state.elapsed * level.waveSpeed) * level.waveAmplitude;
    ctx.lineTo(x, h * 0.72 + wave);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = level.accent;
  ctx.globalAlpha = 0.25;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Level title on canvas
  ctx.fillStyle = "#f4ece8";
  ctx.font = "600 28px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`LEVEL ${level.id}: ${level.name.toUpperCase()}`, w / 2, h / 2 - 20);

  ctx.fillStyle = "#a68c82";
  ctx.font = "15px ui-monospace, SFMono-Regular, Consolas, monospace";
  ctx.fillText(
    `Canvas ${w}x${h} | Elapsed: ${state.elapsed.toFixed(2)}s`,
    w / 2,
    h / 2 + 16
  );

  if (loop.paused) {
    ctx.fillStyle = "rgba(10, 7, 6, 0.55)";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ff8c61";
    ctx.font = "700 32px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("PAUSED", w / 2, h / 2 + 64);
  }
}

const loop = new GameLoop({
  update,
  render,
  maxDt: CONFIG.MAX_DT,
});

// UI bindings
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
  state.elapsed = 0;
  fpsLabel.textContent = "FPS: 0";
  updateHUD();
  render();
});

levelButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    loadLevel(Number(btn.dataset.level));
  });
});

// Initial render
loadLevel(1);
