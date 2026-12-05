"use strict";

const canvas = document.querySelector("#course");
const ctx = canvas.getContext("2d");
const race = document.querySelector("#race");
const status = document.querySelector("#status");
const controls = new Set();
const length = 600;
const riderY = 354;
const halfTrail = 76;
const storageKey = "ridge-bike-rally-best";
const instructions = "Hold ← / → or A / D to steer. Press P to pause.";
let best = 0;
let mode = "ready";
let distance = 0;
let elapsed = 0;
let speed = 10;
let x = 240;
let previousFrame;

try {
  const stored = Number(localStorage.getItem(storageKey));
  if (Number.isFinite(stored) && stored > 0) best = stored;
} catch {
  // The game remains playable with storage disabled.
}

function trailCenter(metres) {
  return 240 + 85 * Math.sin(metres / 36) + 34 * Math.sin(metres / 15);
}

function updateStats() {
  document.querySelector("#distance").textContent = Math.floor(distance) + " m";
  document.querySelector("#time").textContent = elapsed.toFixed(2) + " s";
  document.querySelector("#best").textContent = best ? best.toFixed(2) + " s" : "—";
}

function draw() {
  ctx.fillStyle = "#254a39";
  ctx.fillRect(0, 0, 480, 460);
  for (let y = 0; y < 460; y += 4) {
    const metres = distance + (riderY - y) / 4;
    const center = trailCenter(metres);
    ctx.fillStyle = "#c69d6a";
    ctx.fillRect(center - halfTrail, y, halfTrail * 2, 4);
    ctx.fillStyle = "#ad8458";
    ctx.fillRect(center - 28, y, 3, 4);
    ctx.fillRect(center + 25, y, 3, 4);
    if (Math.abs(metres - length) < 2) {
      for (let tile = 0; tile < 16; tile++) {
        ctx.fillStyle = (tile + Math.floor(y / 4)) % 2 ? "#fff" : "#24211e";
        ctx.fillRect(center - halfTrail + tile * 9.5, y, 9.5, 4);
      }
    }
  }
  ctx.save();
  ctx.translate(x, riderY);
  ctx.rotate((Number(controls.has("right")) - Number(controls.has("left"))) * 0.22);
  ctx.fillStyle = "#171917";
  ctx.fillRect(-4, -24, 8, 49);
  ctx.fillStyle = "#ffd070";
  ctx.fillRect(-7, -13, 14, 29);
  ctx.fillRect(-13, -12, 26, 4);
  ctx.fillStyle = "#233858";
  ctx.fillRect(-9, -4, 18, 16);
  ctx.fillStyle = "#fff7df";
  ctx.beginPath();
  ctx.arc(0, -4, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function toggleRace() {
  controls.clear();
  if (mode === "running") {
    mode = "paused";
    race.textContent = "Resume";
    status.textContent = "Race paused.";
    return;
  }
  if (mode !== "paused") {
    distance = 0;
    elapsed = 0;
    speed = 10;
    x = 240;
    updateStats();
  }
  mode = "running";
  previousFrame = undefined;
  race.textContent = "Pause";
  status.textContent = instructions;
  draw();
}

function finish() {
  mode = "finished";
  controls.clear();
  race.textContent = "Race again";
  status.textContent = "Finished in " + elapsed.toFixed(2) + " seconds.";
  if (!best || elapsed < best) {
    best = elapsed;
    status.textContent += " New best time!";
    try {
      localStorage.setItem(storageKey, String(best));
    } catch {
      // Keep the record for the current session.
    }
  }
}

function frame(now) {
  if (mode === "running") {
    const dt = previousFrame === undefined ? 0 : Math.min((now - previousFrame) / 1000, 0.05);
    previousFrame = now;
    const direction = Number(controls.has("right")) - Number(controls.has("left"));
    x = Math.max(14, Math.min(466, x + direction * 205 * dt));
    const onTrail = Math.abs(x - trailCenter(distance)) < halfTrail - 7;
    const target = onTrail ? 31 : 8;
    speed += (target - speed) * Math.min(1, dt * 3);
    const step = Math.min(dt, (length - distance) / speed);
    elapsed += step;
    distance = Math.min(length, distance + speed * step);
    if (length - distance < 0.000001) {
      distance = length;
      finish();
    }
    updateStats();
    draw();
  }
  requestAnimationFrame(frame);
}

const keys = new Map([["arrowleft", "left"], ["a", "left"], ["arrowright", "right"], ["d", "right"]]);
const held = new Map();
function refreshControls() {
  controls.clear();
  for (const direction of held.values()) controls.add(direction);
}
function releaseAll() {
  held.clear();
  refreshControls();
}

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "p" && !event.repeat && (mode === "running" || mode === "paused")) {
    releaseAll();
    toggleRace();
  }
  if (mode === "running" && keys.has(key)) {
    event.preventDefault();
    held.set(key, keys.get(key));
    refreshControls();
  }
});
document.addEventListener("keyup", (event) => {
  held.delete(event.key.toLowerCase());
  refreshControls();
});
for (const direction of ["left", "right"]) {
  const button = document.getElementById(direction);
  button.addEventListener("pointerdown", (event) => {
    if (mode !== "running" || event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    held.set(event.pointerId, direction);
    refreshControls();
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(type, (event) => {
      held.delete(event.pointerId);
      refreshControls();
    });
  }
}
race.addEventListener("click", () => {
  releaseAll();
  toggleRace();
});
window.addEventListener("blur", () => {
  releaseAll();
  if (mode === "running") toggleRace();
});
updateStats();
draw();
requestAnimationFrame(frame);
