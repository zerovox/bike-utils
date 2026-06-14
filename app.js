"use strict";

/* ------------------------------------------------------------------ *
 * Bike Utils — Gear Ratio Visualizer
 * Plain vanilla JS, no build step, no dependencies.
 * ------------------------------------------------------------------ */

const SVG_NS = "http://www.w3.org/2000/svg";

const COLORS = {
  A: getCssVar("--setup-a", "#4cc9f0"),
  B: getCssVar("--setup-b", "#f4a259"),
};

function getCssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** Parse a comma/space separated list of positive integers (tooth counts). */
function parseTeeth(raw) {
  const parts = raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const teeth = [];
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) {
      throw new Error(`"${p}" is not a valid tooth count`);
    }
    teeth.push(n);
  }
  return teeth;
}

/** Build the gear data for one setup from its card element. */
function readSetup(card, id) {
  const name = card.querySelector(".setup-name").value.trim() || `Setup ${id}`;
  const chainringInput = card.querySelector(".chainrings");
  const cassetteInput = card.querySelector(".cassette");

  let chainrings, cassette;
  try {
    chainrings = parseTeeth(chainringInput.value);
    chainringInput.classList.remove("invalid");
  } catch (e) {
    chainringInput.classList.add("invalid");
    throw new Error(`${name} chainrings: ${e.message}`);
  }
  try {
    cassette = parseTeeth(cassetteInput.value);
    cassetteInput.classList.remove("invalid");
  } catch (e) {
    cassetteInput.classList.add("invalid");
    throw new Error(`${name} cassette: ${e.message}`);
  }

  if (chainrings.length === 0) throw new Error(`${name}: enter at least one chainring`);
  if (cassette.length === 0) throw new Error(`${name}: enter at least one cog`);

  // Cassette sorted ascending by tooth count (largest tooth = easiest gear).
  const cogs = [...cassette].sort((a, b) => a - b);
  const rings = [...chainrings].sort((a, b) => b - a); // big ring first

  const combos = [];
  for (const ring of rings) {
    for (const cog of cogs) {
      combos.push({ ring, cog, ratio: ring / cog });
    }
  }

  const ratios = combos.map((c) => c.ratio);
  return {
    id,
    name,
    color: COLORS[id],
    chainrings: rings,
    cogs,
    combos,
    min: Math.min(...ratios),
    max: Math.max(...ratios),
  };
}

/** Update the small stats line under a setup. */
function renderStats(setup) {
  const el = document.querySelector(`[data-stats="${setup.id}"]`);
  if (!el) return;
  const spread = (setup.max / setup.min) * 100;
  el.innerHTML = `
    <span>Lowest gear <b>${setup.min.toFixed(2)}</b></span>
    <span>Highest gear <b>${setup.max.toFixed(2)}</b></span>
    <span>Range <b>${spread.toFixed(0)}%</b></span>
    <span>Combos <b>${setup.combos.length}</b></span>
  `;
}

function clearStats(id) {
  const el = document.querySelector(`[data-stats="${id}"]`);
  if (el) el.innerHTML = "";
}

/* ------------------------- Chart rendering ------------------------ */

function el(name, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
}

function renderChart(setups) {
  const chart = document.getElementById("chart");
  chart.innerHTML = "";
  if (setups.length === 0) return;

  // Layout constants
  const padLeft = 90;
  const padRight = 30;
  const padTop = 24;
  const axisH = 34;
  const laneH = 22;
  const trackGap = 26;
  const width = Math.max(chart.clientWidth, 320);
  const plotW = width - padLeft - padRight;

  // Global ratio domain (with a little padding).
  let lo = Math.min(...setups.map((s) => s.min));
  let hi = Math.max(...setups.map((s) => s.max));
  const pad = (hi - lo || 1) * 0.08;
  lo = Math.max(0, lo - pad);
  hi = hi + pad;
  const x = (r) => padLeft + ((r - lo) / (hi - lo)) * plotW;

  // Compute total height.
  let trackHeights = setups.map((s) => s.chainrings.length * laneH + 18);
  const totalTracks = trackHeights.reduce((a, b) => a + b, 0) + (setups.length - 1) * trackGap;
  const height = padTop + totalTracks + axisH;

  const svg = el("svg", {
    width: "100%",
    height,
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
  });

  // Axis ticks
  const axisY = padTop + totalTracks + 4;
  svg.appendChild(el("line", { class: "axis-line", x1: padLeft, y1: axisY, x2: padLeft + plotW, y2: axisY }));
  const ticks = niceTicks(lo, hi, 6);
  for (const t of ticks) {
    const tx = x(t);
    svg.appendChild(el("line", { class: "axis-tick", x1: tx, y1: axisY, x2: tx, y2: axisY + 5 }));
    svg.appendChild(el("text", { class: "axis-text", x: tx, y: axisY + 18, "text-anchor": "middle" }, t.toFixed(2)));
  }
  svg.appendChild(el("text", { class: "axis-text", x: padLeft + plotW, y: axisY + 32, "text-anchor": "end" }, "gear ratio (chainring ÷ cog) →"));

  // Tracks
  let y = padTop;
  setups.forEach((setup, i) => {
    const tHeight = trackHeights[i];
    const centerY = y + tHeight / 2;

    // Setup label
    svg.appendChild(el("text", { class: "track-label", x: 8, y: centerY, "text-anchor": "start", "dominant-baseline": "middle" }, setup.name));

    // Range bar across the whole setup
    const barY = y + tHeight - 6;
    svg.appendChild(el("line", {
      class: setup.id === "A" ? "range-bar-a" : "range-bar-b",
      x1: x(setup.min), y1: barY, x2: x(setup.max), y2: barY,
      opacity: 0.5,
    }));

    // One lane per chainring
    setup.chainrings.forEach((ring, li) => {
      const laneY = y + 8 + li * laneH;
      svg.appendChild(el("text", { class: "axis-text", x: padLeft - 8, y: laneY, "text-anchor": "end", "dominant-baseline": "middle" }, `${ring}T`));

      const ringCombos = setup.combos.filter((c) => c.ring === ring);
      for (const c of ringCombos) {
        const dot = el("circle", {
          class: setup.id === "A" ? "dot-a" : "dot-b",
          cx: x(c.ratio), cy: laneY, r: 4,
        });
        const title = el("title", {}, `${setup.name}: ${c.ring}×${c.cog} = ${c.ratio.toFixed(2)}`);
        dot.appendChild(title);
        svg.appendChild(dot);
      }
    });

    y += tHeight + trackGap;
  });

  chart.appendChild(svg);
}

/** Produce up to ~n "nice" tick values between lo and hi. */
function niceTicks(lo, hi, n) {
  const span = hi - lo || 1;
  const rawStep = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  let step;
  if (norm < 1.5) step = 1;
  else if (norm < 3) step = 2;
  else if (norm < 7) step = 5;
  else step = 10;
  step *= mag;

  const start = Math.ceil(lo / step) * step;
  const ticks = [];
  for (let t = start; t <= hi + 1e-9; t += step) {
    ticks.push(Math.round(t * 1000) / 1000);
  }
  return ticks;
}

/* ----------------------------- Wiring ----------------------------- */

function isSetupBActive() {
  const card = document.querySelector('[data-setup="B"]');
  const body = card.querySelector(".setup-body");
  return !body.hidden;
}

function update() {
  const errorEl = document.getElementById("error");
  const setups = [];
  const cardA = document.querySelector('[data-setup="A"]');
  const cardB = document.querySelector('[data-setup="B"]');

  try {
    setups.push(readSetup(cardA, "A"));
    if (isSetupBActive()) {
      // For setup B the inputs live inside .setup-body, but querySelector
      // from the card still finds them, so readSetup works unchanged.
      setups.push(readSetup(cardB, "B"));
    } else {
      clearStats("B");
    }
    errorEl.hidden = true;
    errorEl.textContent = "";
  } catch (e) {
    errorEl.hidden = false;
    errorEl.textContent = e.message;
    // Still render whatever parsed successfully.
  }

  setups.forEach(renderStats);
  renderChart(setups);
}

function init() {
  // Live updates on any input.
  document.querySelectorAll('input[type="text"]').forEach((inp) => {
    inp.addEventListener("input", update);
  });

  // Toggle for the optional comparison setup.
  const cardB = document.querySelector('[data-setup="B"]');
  const toggle = cardB.querySelector(".toggle-b");
  const body = cardB.querySelector(".setup-body");
  toggle.addEventListener("click", () => {
    const willShow = body.hidden;
    body.hidden = !willShow;
    toggle.textContent = willShow ? "Remove comparison" : "Add comparison";
    toggle.setAttribute("aria-expanded", String(willShow));
    update();
  });

  // Re-render on resize so the chart stays responsive.
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(update, 150);
  });

  update();
}

document.addEventListener("DOMContentLoaded", init);
