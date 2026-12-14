const MAX_COUNT = 1000;
const SVG_NS = "http://www.w3.org/2000/svg";

const form = document.getElementById("fib-form");
const input = document.getElementById("count");
const result = document.getElementById("result");
const error = document.getElementById("error");
const stats = document.getElementById("stats");
const statCount = document.getElementById("stat-count");
const statLast = document.getElementById("stat-last");
const statRatio = document.getElementById("stat-ratio");
const resultToolbar = document.getElementById("result-toolbar");
const copyBtn = document.getElementById("copy-btn");
const presetButtons = Array.from(document.querySelectorAll(".preset-btn"));
const spiralSvg = document.getElementById("spiral-svg");
const spiralActiveLabel = document.getElementById("spiral-active-label");
const themeToggle = document.getElementById("theme-toggle");

const SPIRAL_TILES = [
  { index: 1, value: 1, x: 0, y: 0, size: 1, arc: "M 0 1 A 1 1 0 0 1 1 0" },
  { index: 2, value: 1, x: 1, y: 0, size: 1, arc: "M 1 0 A 1 1 0 0 1 2 1" },
  { index: 3, value: 2, x: 0, y: 1, size: 2, arc: "M 2 1 A 2 2 0 0 1 0 3" },
  { index: 4, value: 3, x: -3, y: 0, size: 3, arc: "M 0 3 A 3 3 0 0 1 -3 0" },
  { index: 5, value: 5, x: -3, y: -5, size: 5, arc: "M -3 0 A 5 5 0 0 1 2 -5" },
  { index: 6, value: 8, x: 2, y: -5, size: 8, arc: "M 2 -5 A 8 8 0 0 1 10 3" },
  { index: 7, value: 13, x: -3, y: 3, size: 13, arc: "M 10 3 A 13 13 0 0 1 -3 16" },
  { index: 8, value: 21, x: -24, y: -5, size: 21, arc: "M -3 16 A 21 21 0 0 1 -24 -5" }
];

let lastSequence = [];
let copyResetTimer = null;

function fibonacci(n) {
  const numbers = [];
  let a = 0n;
  let b = 1n;
  for (let i = 0; i < n; i++) {
    numbers.push(a);
    [a, b] = [b, a + b];
  }
  return numbers;
}

function formatBigNumber(value) {
  const str = value.toString();
  if (str.length <= 16) {
    return str;
  }
  return str.slice(0, 6) + "…" + str.slice(-4) + " (" + str.length + " цифр)";
}

function computeRatio(numbers) {
  if (numbers.length < 3) {
    return "—";
  }
  const prev = numbers[numbers.length - 2];
  const last = numbers[numbers.length - 1];
  if (prev === 0n) {
    return "—";
  }
  const scaled = (last * 1000000n) / prev;
  const intPart = scaled / 1000000n;
  const fracPart = (scaled % 1000000n).toString().padStart(6, "0");
  return intPart.toString() + "." + fracPart;
}

function updatePresets(n) {
  for (const btn of presetButtons) {
    const active = Number(btn.dataset.count) === n;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  }
}

function showError(message) {
  error.textContent = message;
  input.setAttribute("aria-invalid", "true");
  stats.classList.add("is-hidden");
  resultToolbar.classList.add("is-hidden");
  result.replaceChildren();
  lastSequence = [];
  updatePresets(null);
}

function renderSpiral(activeCount) {
  if (!spiralSvg) return;

  const activeTiles = Math.max(0, Math.min(SPIRAL_TILES.length, activeCount - 1));
  const fragment = document.createDocumentFragment();
  let guidePath = "";
  let activePath = "";

  for (let i = 0; i < SPIRAL_TILES.length; i++) {
    const tile = SPIRAL_TILES[i];
    const isActive = i < activeTiles;
    guidePath += (guidePath ? " " : "") + tile.arc;

    const rect = document.createElementNS(SVG_NS, "rect");
    rect.setAttribute("x", String(tile.x));
    rect.setAttribute("y", String(tile.y));
    rect.setAttribute("width", String(tile.size));
    rect.setAttribute("height", String(tile.size));
    rect.setAttribute("tabindex", "0");
    rect.setAttribute("aria-label", "F" + tile.index + " = " + tile.value);
    rect.classList.add("spiral-tile");
    if (isActive) {
      rect.classList.add("is-active");
      activePath += (activePath ? " " : "") + tile.arc;
    }

    const announceTile = function () {
      spiralActiveLabel.textContent = "F" + tile.index + " = " + tile.value;
    };
    const resetLabel = function () {
      spiralActiveLabel.textContent = "1, 1, 2, 3, 5, 8, 13, 21";
    };

    rect.addEventListener("mouseenter", announceTile);
    rect.addEventListener("focus", announceTile);
    rect.addEventListener("mouseleave", resetLabel);
    rect.addEventListener("blur", resetLabel);

    fragment.appendChild(rect);

    if (tile.size >= 2) {
      const text = document.createElementNS(SVG_NS, "text");
      text.setAttribute("x", String(tile.x + tile.size / 2));
      text.setAttribute("y", String(tile.y + tile.size / 2));
      text.setAttribute("font-size", String(Math.max(0.95, tile.size * 0.24)));
      text.classList.add("spiral-tile-label");
      text.textContent = String(tile.value);
      fragment.appendChild(text);
    }
  }

  if (guidePath) {
    const guide = document.createElementNS(SVG_NS, "path");
    guide.setAttribute("d", guidePath);
    guide.classList.add("spiral-curve-guide");
    fragment.appendChild(guide);
  }

  if (activePath) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", activePath);
    path.classList.add("spiral-curve");
    fragment.appendChild(path);
  }

  const existingTitle = spiralSvg.querySelector("title");
  spiralSvg.replaceChildren();
  if (existingTitle) {
    spiralSvg.appendChild(existingTitle);
  }
  spiralSvg.appendChild(fragment);
}

function render() {
  const raw = input.value.trim();

  if (!/^\d+$/.test(raw)) {
    showError("Введіть ціле число.");
    return;
  }

  const n = Number(raw);
  if (n < 1 || n > MAX_COUNT) {
    showError("Число має бути від 1 до " + MAX_COUNT + ".");
    return;
  }

  error.textContent = "";
  input.removeAttribute("aria-invalid");
  stats.classList.remove("is-hidden");
  resultToolbar.classList.remove("is-hidden");

  const numbers = fibonacci(n);
  lastSequence = numbers;

  statCount.textContent = String(n);
  const lastVal = numbers[numbers.length - 1];
  statLast.textContent = formatBigNumber(lastVal);
  statLast.title = lastVal.toString();
  statRatio.textContent = computeRatio(numbers);

  updatePresets(n);
  renderSpiral(n);

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < numbers.length; i++) {
    const li = document.createElement("li");

    const idx = document.createElement("span");
    idx.className = "fib-index";
    idx.textContent = "F" + i;

    const val = document.createElement("span");
    val.className = "fib-value";
    val.textContent = numbers[i].toString();

    li.append(idx, val);
    fragment.appendChild(li);
  }
  result.replaceChildren(fragment);
}

function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem("fib-theme");
  } catch (_) {
    saved = null;
  }

  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initial = saved || (prefersDark ? "dark" : "light");
  applyTheme(initial);
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  if (themeToggle) {
    themeToggle.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
  }
}

if (themeToggle) {
  themeToggle.addEventListener("click", function () {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem("fib-theme", next);
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  });
}

for (const btn of presetButtons) {
  btn.addEventListener("click", function () {
    input.value = btn.dataset.count;
    render();
  });
}

if (copyBtn) {
  copyBtn.addEventListener("click", async function () {
    if (!lastSequence.length) return;
    const text = lastSequence.map(function (v) { return v.toString(); }).join(", ");
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = "Скопійовано";
      clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(function () {
        copyBtn.textContent = "Копіювати";
      }, 1800);
    } catch (_) {
      copyBtn.textContent = "Не вдалося";
      clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(function () {
        copyBtn.textContent = "Копіювати";
      }, 1800);
    }
  });
}

form.addEventListener("submit", function (event) {
  event.preventDefault();
  render();
});

initTheme();
render();
