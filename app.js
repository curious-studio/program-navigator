// Course data mirrors the adjusted "Curriculum Map — Vertical" frame in Figma.
const CATEGORIES = [
  "Foundations",
  "Programming — choose one",
  "Core Skills",
  "Art History — choose one",
  "Intermediate",
  "Advanced",
  "Capstone"
];

const COURSES = [
  { code: "DAD 110", title: "Introduction to DAD", prereq: [], lane: 0 },
  { code: "CSC 105", title: "Introduction to Computers", prereq: [], lane: 0 },
  { code: "ART 111", title: "Drawing I", prereq: [], lane: 0 },
  { code: "ART 121", title: "Design I 2D", prereq: [], lane: 0 },
  { code: "ART 123", title: "3D Design", prereq: [], lane: 0 },

  { code: "CSC 123", title: "Problem Solving & Programming", prereq: [], lane: 1 },
  { code: "CSC 150", title: "Computer Science I", prereq: [], lane: 1 },
  { code: "CIS 130", title: "Visual Basic Programming", prereq: [], lane: 1 },

  { code: "ART 231", title: "Painting I", prereq: [], lane: 2 },
  { code: "ARTD 245", title: "History of Graphics", prereq: [], lane: 2 },
  { code: "ARTD 1XX", title: "Digital Design", prereq: ["ART 121"], lane: 2 },
  { code: "ART 161", title: "Graphic Communication", prereq: ["ART 121", "ARTD 1XX"], lane: 2 },
  { code: "ART 260", title: "Digital Photography", prereq: [], lane: 2 },
  { code: "DAD 280", title: "Film Editing", prereq: [], lane: 2 },

  { code: "ARTH 211", title: "History of World Art I", prereq: [], lane: 3 },
  { code: "ARTH 212", title: "History of World Art II", prereq: [], lane: 3 },

  { code: "BADM 370", title: "Marketing", prereq: [], lane: 4 },
  { code: "ARTD 215", title: "Typography", prereq: ["ART 161", "ARTD 1XX"], lane: 4 },
  { code: "ARTD 257", title: "Int. Graphic Communication", prereq: ["ART 161"], lane: 4 },
  { code: "ART 263", title: "Digital Photography II", prereq: ["ART 260"], lane: 4 },
  { code: "ARTD 286", title: "Motion Graphics & Compositing", prereq: ["DAD 280"], lane: 4 },

  { code: "ARTD 315", title: "Brand Identity Design", prereq: ["ARTD 215"], lane: 5 },
  { code: "ARTD 431", title: "Interactive Design", prereq: ["ART 161"], lane: 5 },
  { code: "ARTD 3XX", title: "Publication & Layout", prereq: ["ARTD 257"], lane: 5 },
  { code: "ARTD 480", title: "Digital Photography III", prereq: ["ART 263"], lane: 5 },

  { code: "DAD 494", title: "Internship", prereq: [], lane: 6 },
  { code: "DAD 498", title: "Undergraduate Research", prereq: [], lane: 6 },
  { code: "ARTD 4XX", title: "Graphic Design Studio", prereq: ["ARTD 286", "ARTD 315", "ARTD 3XX", "ARTD 431"], lane: 6 }
];

const STATUSES = ["incomplete", "in-process", "complete"];
const STORAGE_KEY = "course-navigator-state-v4";

const map = document.getElementById("map");
const connectionsSvg = document.getElementById("connections");
const resetButton = document.getElementById("reset");
const markIncompleteButton = document.getElementById("mark-incomplete");
const SVG_NS = "http://www.w3.org/2000/svg";
const byCode = Object.fromEntries(COURSES.map((course) => [course.code, course]));
const PREREQ_CODES = new Set(COURSES.flatMap((course) => course.prereq));
const ONBOARDING_CODE = "ART 121";

// Link each prerequisite course (above) to the course that requires it (below).
function defaultConnections() {
  const links = [];
  for (const course of COURSES) {
    for (const code of course.prereq) {
      const prereq = byCode[code];
      if (!prereq) continue;
      links.push({
        from: { code: prereq.code, port: "bottom" },
        to: { code: course.code, port: "top" },
        prereq: true
      });
    }
  }
  return links;
}

function defaultState() {
  const lanes = CATEGORIES.map(() => []);
  const statuses = {};
  for (const course of COURSES) {
    lanes[course.lane].push(course.code);
    statuses[course.code] = "incomplete";
  }
  return { lanes, statuses, connections: defaultConnections(), onboardingDismissed: false };
}

function isStoredStateValid(state) {
  if (!state || !Array.isArray(state.lanes) || state.lanes.length !== CATEGORIES.length || !state.statuses) {
    return false;
  }
  const codes = state.lanes.flat();
  const validConnections =
    !state.connections ||
    (Array.isArray(state.connections) &&
      state.connections.every(
        (link) =>
          link &&
          link.from &&
          link.to &&
          byCode[link.from.code] &&
          byCode[link.to.code] &&
          ["top", "bottom", "left", "right"].includes(link.from.port) &&
          ["top", "bottom", "left", "right"].includes(link.to.port)
      ));
  return (
    codes.length === COURSES.length &&
    new Set(codes).size === COURSES.length &&
    codes.every((code) => byCode[code]) &&
    COURSES.every((course) => STATUSES.includes(state.statuses[course.code])) &&
    validConnections
  );
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!isStoredStateValid(parsed)) return defaultState();
    if (!parsed.connections) parsed.connections = [];
    return parsed;
  } catch (error) {
    return defaultState();
  }
}

let state = loadState();
let draggedCard = null;

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    // Storage may be unavailable (e.g. private browsing); the page still works.
  }
}

function syncStateFromDOM() {
  document.querySelectorAll(".cards").forEach((container) => {
    state.lanes[Number(container.dataset.lane)] = Array.from(
      container.querySelectorAll(".course-card"),
      (card) => card.dataset.code
    );
  });
}

function laneOf(code) {
  return state.lanes.findIndex((lane) => lane.includes(code));
}

// A linked course in a lower level is downstream, regardless of link direction.
function connectedLowerCourses(code) {
  const lane = laneOf(code);
  const result = [];
  for (const link of state.connections) {
    let other = null;
    if (link.from.code === code) other = link.to.code;
    else if (link.to.code === code) other = link.from.code;
    if (other && laneOf(other) > lane) result.push(other);
  }
  return result;
}

function propagateIncomplete() {
  const queue = COURSES.filter((course) => state.statuses[course.code] === "incomplete").map((course) => course.code);
  const visited = new Set(queue);
  while (queue.length) {
    const code = queue.shift();
    for (const next of connectedLowerCourses(code)) {
      state.statuses[next] = "incomplete";
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
}

function syncCardStatus(card) {
  const status = state.statuses[card.dataset.code];
  card.classList.remove(...STATUSES.map((name) => `status-${name}`));
  card.classList.add(`status-${status}`);
  const label = card.getAttribute("aria-label") || "";
  card.setAttribute("aria-label", label.replace(/Status: [\w -]+$/, `Status: ${status}`));
}

function applyCurriculumLogic() {
  propagateIncomplete();
  document.querySelectorAll(".course-card").forEach(syncCardStatus);
  updateLaneStatuses();
  if (stickyCard) applyHighlight(stickyCard);
  scheduleConnectionsUpdate();
}

// Walk the prerequisite graph upward to include indirect prerequisites too.
function upstreamCodes(code, found = new Set()) {
  const course = byCode[code];
  if (!course) return found;
  for (const prereq of course.prereq) {
    if (found.has(prereq)) continue;
    found.add(prereq);
    upstreamCodes(prereq, found);
  }
  return found;
}

function downstreamCodes(code, found = new Set()) {
  for (const course of COURSES) {
    if (!course.prereq.includes(code) || found.has(course.code)) continue;
    found.add(course.code);
    downstreamCodes(course.code, found);
  }
  return found;
}

let stickyCard = null;
let highlightedCodes = new Set();

function applyHighlight(card) {
  clearHighlights();
  if (!card) return;
  const code = card.dataset.code;
  highlightedCodes = new Set([code]);
  card.classList.add("is-focused");
  const upstream = upstreamCodes(code);
  const downstream = downstreamCodes(code);

  document.querySelectorAll(".course-card").forEach((other) => {
    if (other === card) return;
    const otherCode = other.dataset.code;
    if (!upstream.has(otherCode) && !downstream.has(otherCode)) return;
    highlightedCodes.add(otherCode);
    // Magenta marks the courses in this path that are still incomplete;
    // complete / in-process path courses get a blue ring.
    other.classList.add(state.statuses[otherCode] === "incomplete" ? "is-path-incomplete" : "is-path-active");
  });
  scheduleConnectionsUpdate();
}

// Hover/focus only drives the highlight while nothing is pinned by a click.
function hoverHighlight(card) {
  if (!stickyCard) applyHighlight(card);
}

function hoverEnd() {
  if (!stickyCard) clearHighlights();
}

function clearHighlights() {
  highlightedCodes = new Set();
  document
    .querySelectorAll(".course-card.is-path-incomplete, .course-card.is-path-active, .course-card.is-focused")
    .forEach((card) => {
      card.classList.remove("is-path-incomplete", "is-path-active", "is-focused");
    });
  scheduleConnectionsUpdate();
}

function moveWithKeyboard(card, key) {
  const container = card.parentElement;
  const lane = Number(container.dataset.lane);
  const siblings = Array.from(container.querySelectorAll(".course-card"));
  const index = siblings.indexOf(card);
  let handled = true;

  if (key === "ArrowLeft" && index > 0) {
    container.insertBefore(card, siblings[index - 1]);
  } else if (key === "ArrowRight" && index < siblings.length - 1) {
    container.insertBefore(siblings[index + 1], card);
  } else if (key === "ArrowUp" && lane > 0) {
    const target = map.querySelector(`.cards[data-lane="${lane - 1}"]`);
    target.insertBefore(card, target.children[index] || null);
  } else if (key === "ArrowDown" && lane < CATEGORIES.length - 1) {
    const target = map.querySelector(`.cards[data-lane="${lane + 1}"]`);
    target.insertBefore(card, target.children[index] || null);
  } else {
    handled = false;
  }

  if (handled) {
    syncStateFromDOM();
    syncPorts();
    applyCurriculumLogic();
    save();
    scheduleConnectionsUpdate();
    card.focus();
  }
  return handled;
}

function makePort(port) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `port port-${port}`;
  button.dataset.port = port;
  button.draggable = false;
  button.tabIndex = -1;
  button.title = "Drag to connect";
  return button;
}

// Prerequisites sharing a level are linked sideways: each card gets a port on
// the side facing the other card.
function sameLanePrereqPairs() {
  const position = new Map();
  document.querySelectorAll(".cards").forEach((container) => {
    Array.from(container.querySelectorAll(".course-card")).forEach((card, index) => {
      position.set(card.dataset.code, { container, index });
    });
  });

  const pairs = [];
  for (const course of COURSES) {
    for (const prereqCode of course.prereq) {
      const from = position.get(prereqCode);
      const to = position.get(course.code);
      if (!from || !to || from.container !== to.container) continue;
      const fromRight = from.index < to.index;
      pairs.push({
        from: prereqCode,
        to: course.code,
        fromPort: fromRight ? "right" : "left",
        toPort: fromRight ? "left" : "right"
      });
    }
  }
  return pairs;
}

// A course that requires others gets a top port; a course required by others
// gets a bottom port. Same-level prerequisites use side ports instead.
function syncPorts() {
  const sidePorts = new Map();
  let portsChanged = false;

  for (const pair of sameLanePrereqPairs()) {
    const link = state.connections.find((item) => item.from.code === pair.from && item.to.code === pair.to);
    if (!link) continue;
    if (link.from.port !== pair.fromPort || link.to.port !== pair.toPort) {
      link.from.port = pair.fromPort;
      link.to.port = pair.toPort;
      portsChanged = true;
    }
    if (!sidePorts.has(pair.from)) sidePorts.set(pair.from, new Set());
    if (!sidePorts.has(pair.to)) sidePorts.set(pair.to, new Set());
    sidePorts.get(pair.from).add(pair.fromPort);
    sidePorts.get(pair.to).add(pair.toPort);
  }

  // Once cards are in different levels, the same link returns to vertical ports.
  for (const link of state.connections) {
    const fromCard = findCard(link.from.code);
    const toCard = findCard(link.to.code);
    if (!fromCard || !toCard || fromCard.parentElement === toCard.parentElement) continue;
    if (link.from.port === "left" || link.from.port === "right") {
      link.from.port = "bottom";
      portsChanged = true;
    }
    if (link.to.port === "left" || link.to.port === "right") {
      link.to.port = "top";
      portsChanged = true;
    }
  }
  if (portsChanged) save();

  document.querySelectorAll(".cards").forEach((container) => {
    container.querySelectorAll(".course-card").forEach((card) => {
      const code = card.dataset.code;
      const course = byCode[code];
      const wantsTop = Boolean(course && course.prereq.length);
      const wantsBottom = PREREQ_CODES.has(code);
      const top = card.querySelector(".port-top");
      const bottom = card.querySelector(".port-bottom");
      if (wantsTop && !top) card.prepend(makePort("top"));
      if (!wantsTop && top) top.remove();
      if (wantsBottom && !bottom) card.appendChild(makePort("bottom"));
      if (!wantsBottom && bottom) bottom.remove();

      const wantedSides = sidePorts.get(code) || new Set();
      ["left", "right"].forEach((port) => {
        const existing = card.querySelector(`.port-${port}`);
        if (wantedSides.has(port) && !existing) card.appendChild(makePort(port));
        if (!wantedSides.has(port) && existing) existing.remove();
      });
    });
  });
}

function createCard(code) {
  const course = byCode[code];
  const status = state.statuses[code];
  const card = document.createElement("article");
  card.className = `course-card status-${status}`;
  card.draggable = true;
  card.tabIndex = 0;
  card.dataset.code = code;
  card.dataset.prereqs = course.prereq.join(",");
  card.setAttribute(
    "aria-label",
    `${course.code}, ${course.title}. Prerequisites: ${course.prereq.join(", ") || "none"}. Status: ${status}.`
  );

  const elements = document.createElement("div");
  elements.innerHTML = `
    <span class="card-code"></span>
    <span class="card-title"></span>
    <div class="prereq-block">
      <span class="prereq-label">Prerequisites</span>
      <span class="card-prereq"></span>
    </div>
    <button class="status-dot" type="button" tabindex="-1" draggable="false" title="Change status"></button>
  `;
  elements.querySelector(".card-code").textContent = course.code;
  elements.querySelector(".card-title").textContent = course.title;
  elements.querySelector(".card-prereq").textContent =
    course.prereq.length ? course.prereq.join(", ") : "None";
  card.append(...elements.children);

  card.addEventListener("mouseenter", () => hoverHighlight(card));
  card.addEventListener("mouseleave", hoverEnd);
  card.addEventListener("focus", () => hoverHighlight(card));
  card.addEventListener("blur", hoverEnd);
  card.addEventListener("keydown", (event) => {
    if (event.target === card && moveWithKeyboard(card, event.key)) event.preventDefault();
  });

  if (code === ONBOARDING_CODE && !state.onboardingDismissed) card.classList.add("onboarding");

  return card;
}

function render() {
  map.replaceChildren();

  const lanes = document.createElement("div");
  lanes.className = "lanes";

  CATEGORIES.forEach((name, laneIndex) => {
    const lane = document.createElement("section");
    lane.className = "lane";
    lane.dataset.lane = String(laneIndex);

    const laneStatus = document.createElement("button");
    laneStatus.type = "button";
    laneStatus.className = "lane-status";
    laneStatus.addEventListener("click", () => toggleLaneStatus(laneIndex));

    const label = document.createElement("div");
    label.className = "lane-label";
    label.textContent = name;

    const cards = document.createElement("div");
    cards.className = "cards";
    cards.dataset.lane = String(laneIndex);
    state.lanes[laneIndex].forEach((code) => cards.appendChild(createCard(code)));

    lane.append(laneStatus, label, cards);
    lanes.appendChild(lane);
  });

  map.append(connectionsSvg, lanes);
  syncPorts();
  updateLaneStatuses();
  renderConnections();
}

// "Choose one" levels (Programming and Art History) only require one course,
// so the best progress among their courses becomes the level's status.
function isChoiceLane(laneIndex) {
  return Boolean(CATEGORIES[laneIndex]?.includes("choose one"));
}

function laneStatusFor(codes, laneIndex) {
  if (!codes.length) return "incomplete";
  if (isChoiceLane(laneIndex)) {
    if (codes.some((code) => state.statuses[code] === "complete")) return "complete";
    if (codes.some((code) => state.statuses[code] === "in-process")) return "in-process";
    return "incomplete";
  }
  if (codes.every((code) => state.statuses[code] === "complete")) return "complete";
  if (codes.every((code) => ["complete", "in-process"].includes(state.statuses[code]))) return "in-process";
  return "incomplete";
}

function updateLaneStatuses() {
  document.querySelectorAll(".lane").forEach((lane) => {
    const laneIndex = Number(lane.dataset.lane);
    const codes = state.lanes[laneIndex] || [];
    const status = laneStatusFor(codes, laneIndex);
    const indicator = lane.querySelector(".lane-status");
    if (!indicator) return;
    indicator.classList.remove(...STATUSES.map((name) => `status-${name}`));
    indicator.classList.add(`status-${status}`);
    const name = lane.querySelector(".lane-label")?.textContent || "Lane";
    const action = isChoiceLane(laneIndex) ? "click to mark all incomplete" : "click to toggle all complete / incomplete";
    indicator.title = `${name}: ${status} — ${action}`;
    indicator.setAttribute("aria-label", `${name}: ${status}. ${action}.`);
  });
}

// Normal levels toggle between the two end states. "Choose one" levels can
// only be marked incomplete from the indicator — completing a course is what
// marks them complete.
function toggleLaneStatus(laneIndex) {
  const codes = state.lanes[laneIndex] || [];
  if (!codes.length) return;
  let next = "incomplete";
  if (!isChoiceLane(laneIndex) && laneStatusFor(codes, laneIndex) !== "complete") next = "complete";
  for (const code of codes) state.statuses[code] = next;
  applyCurriculumLogic();
  save();
}

// Cached layout positions keep insertion decisions stable while cards are
// mid-slide (getBoundingClientRect would report their animated positions).
let layoutBoxes = new WeakMap();

const OVERLAP_THRESHOLD = 0.3;
let dragOffset = { x: 0, y: 0 };

function measureBox(card) {
  const box = card.getBoundingClientRect();
  return {
    top: box.top,
    bottom: box.bottom,
    left: box.left,
    right: box.right,
    width: box.width,
    height: box.height
  };
}

// Move the dragged card in the DOM, then animate the other cards from where
// they were to where they now sit, so they visibly slide open a gap.
function reflowForDrag(mutate) {
  const cards = Array.from(map.querySelectorAll(".course-card"));
  const before = new Map(cards.map((card) => [card, measureBox(card)]));

  cards.forEach((card) => {
    card.style.transition = "none";
    card.style.transform = "";
  });

  mutate();

  const moved = [];
  for (const card of cards) {
    if (card === draggedCard || !card.isConnected) continue;
    const after = measureBox(card);
    layoutBoxes.set(card, after);
    const dx = before.get(card).left - after.left;
    const dy = before.get(card).top - after.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      card.style.transform = `translate(${dx}px, ${dy}px) scale(var(--card-scale))`;
      moved.push(card);
    } else {
      card.style.transition = "";
    }
  }

  if (moved.length) {
    void map.offsetWidth;
    requestAnimationFrame(() => {
      moved.forEach((card) => {
        card.style.transition = "";
        card.style.transform = "";
      });
      scheduleConnectionsUpdate();
    });
  }
}

function clearReflow() {
  map.querySelectorAll(".course-card").forEach((card) => {
    card.style.transition = "";
    card.style.transform = "";
  });
  layoutBoxes = new WeakMap();
}

function overlapOf(a, b) {
  const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return { x, y, ratio: (x * y) / (a.width * a.height || 1) };
}

// The real card is invisible in its current slot, so reconstruct its box from
// the pointer position and where the pointer grabbed it.
function draggedBox(event) {
  const { width, height } = measureBox(draggedCard);
  const left = event.clientX - dragOffset.x;
  const top = event.clientY - dragOffset.y;
  return { left, top, right: left + width, bottom: top + height, width, height };
}

// Returns the element to insert before, null to append, or undefined to leave
// the card where it is. A slide only happens once overlap reaches 30%.
function getDragInsertion(container, event) {
  const cards = Array.from(container.querySelectorAll(".course-card:not(.dragging)"));
  if (!cards.length) return null;

  const box = draggedBox(event);
  let best = null;
  for (const card of cards) {
    const target = layoutBoxes.get(card) || measureBox(card);
    const hit = overlapOf(box, target);
    if (hit.ratio >= OVERLAP_THRESHOLD && (!best || hit.ratio > best.hit.ratio)) {
      best = { card, target, hit };
    }
  }
  if (!best) return undefined;

  const { card, target, hit } = best;
  const horizontal = hit.x / box.width >= hit.y / box.height;
  const before = horizontal
    ? box.left + box.width / 2 < target.left + target.width / 2
    : box.top + box.height / 2 < target.top + target.height / 2;
  if (before) return card;

  let next = card.nextElementSibling;
  while (next && next.classList.contains("dragging")) next = next.nextElementSibling;
  return next;
}

map.addEventListener("dragstart", (event) => {
  if (event.target.closest(".port, .status-dot")) {
    event.preventDefault();
    return;
  }
  const card = event.target.closest(".course-card");
  if (!card) return;
  draggedCard = card;
  const rect = card.getBoundingClientRect();
  dragOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", card.dataset.code);
  requestAnimationFrame(() => card.classList.add("dragging"));
});

map.addEventListener("dragover", (event) => {
  const container = event.target.closest(".cards");
  if (!container || !draggedCard) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";

  const after = getDragInsertion(container, event);
  if (after === undefined) return;

  reflowForDrag(() => {
    if (after) container.insertBefore(draggedCard, after);
    else container.appendChild(draggedCard);
  });
  syncPorts();
  scheduleConnectionsUpdate();
});

map.addEventListener("drop", (event) => {
  if (event.target.closest(".cards")) event.preventDefault();
});

map.addEventListener("dragend", () => {
  if (draggedCard) draggedCard.classList.remove("dragging");
  draggedCard = null;
  clearReflow();
  syncStateFromDOM();
  syncPorts();
  applyCurriculumLogic();
  save();
  scheduleConnectionsUpdate();
});

function dismissOnboarding() {
  if (state.onboardingDismissed) return;
  state.onboardingDismissed = true;
  document.querySelectorAll(".course-card.onboarding").forEach((card) => card.classList.remove("onboarding"));
  save();
}

map.addEventListener("click", (event) => {
  const dot = event.target.closest(".status-dot");
  if (!dot) return;
  const card = dot.closest(".course-card");
  const code = card.dataset.code;
  if (code === ONBOARDING_CODE) dismissOnboarding();
  const next = STATUSES[(STATUSES.indexOf(state.statuses[code]) + 1) % STATUSES.length];
  state.statuses[code] = next;
  applyCurriculumLogic();
  save();
});

// A click pins the current path; any other click clears it.
document.addEventListener("click", (event) => {
  const card = event.target.closest(".course-card");
  if (card) {
    stickyCard = card;
    applyHighlight(card);
  } else {
    stickyCard = null;
    clearHighlights();
  }
});

resetButton.addEventListener("click", () => {
  state = defaultState();
  save();
  stickyCard = null;
  render();
});

// --- Persistent connections between card ports ---

let linkDraft = null;
let connectionFrame = null;

function findPort(code, port) {
  const card = Array.from(map.querySelectorAll(".course-card")).find((node) => node.dataset.code === code);
  return card ? card.querySelector(`.port-${port}`) : null;
}

function localPoint(element) {
  const canvasBox = map.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  return {
    x: box.left + box.width / 2 - canvasBox.left - map.clientLeft,
    y: box.top + box.height / 2 - canvasBox.top - map.clientTop
  };
}

// Link endpoints fall back to the card edge when that card has no port.
function connectionPoint(code, port) {
  const portElement = findPort(code, port);
  if (portElement) return localPoint(portElement);
  const card = findCard(code);
  if (!card) return null;
  const canvasBox = map.getBoundingClientRect();
  const box = card.getBoundingClientRect();
  const x = port === "left" ? box.left : port === "right" ? box.right : box.left + box.width / 2;
  const y = port === "top" ? box.top : port === "bottom" ? box.bottom : box.top + box.height / 2;
  return {
    x: x - canvasBox.left - map.clientLeft,
    y: y - canvasBox.top - map.clientTop
  };
}

function pointerPoint(event) {
  const canvasBox = map.getBoundingClientRect();
  return {
    x: event.clientX - canvasBox.left - map.clientLeft,
    y: event.clientY - canvasBox.top - map.clientTop
  };
}

function controlPoint(point, port, bend) {
  if (port === "left") return { x: point.x - bend, y: point.y };
  if (port === "right") return { x: point.x + bend, y: point.y };
  return { x: point.x, y: point.y + (port === "bottom" ? bend : -bend) };
}

function pathBetween(a, aPort, b, bPort) {
  const sideToSide = aPort === "left" || aPort === "right";
  const distance = Math.abs(sideToSide ? b.x - a.x : b.y - a.y);
  const bend = sideToSide ? Math.max(16, distance * 0.35) : Math.max(36, distance * 0.45);
  const c1 = controlPoint(a, aPort, bend);
  const c2 = controlPoint(b, bPort, bend);
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
}

// A link stays muted grey while its source course is incomplete.
function linkIsMuted(link) {
  return state.statuses[link.from.code] === "incomplete";
}

function isSameLink(a, b) {
  return (
    (a.from.code === b.from.code &&
      a.from.port === b.from.port &&
      a.to.code === b.to.code &&
      a.to.port === b.to.port) ||
    (a.from.code === b.to.code &&
      a.from.port === b.to.port &&
      a.to.code === b.from.code &&
      a.to.port === b.from.port)
  );
}

function syncConnectionClasses() {
  const connected = new Set();
  for (const link of state.connections) {
    connected.add(link.from.code);
    connected.add(link.to.code);
  }
  document.querySelectorAll(".course-card").forEach((card) => {
    card.classList.toggle("no-connections", !connected.has(card.dataset.code));
  });
}

function renderConnections() {
  syncConnectionClasses();
  connectionsSvg.replaceChildren();
  connectionsSvg.setAttribute("viewBox", `0 0 ${map.clientWidth} ${map.clientHeight}`);

  if (linkDraft) {
    const startPort = findPort(linkDraft.from.code, linkDraft.from.port);
    if (startPort) {
      const a = localPoint(startPort);
      const bPort = { top: "bottom", bottom: "top", left: "right", right: "left" }[linkDraft.from.port];
      const draftPath = document.createElementNS(SVG_NS, "path");
      draftPath.setAttribute("d", pathBetween(a, linkDraft.from.port, linkDraft.point, bPort));
      draftPath.setAttribute(
        "class",
        linkIsMuted({ from: linkDraft.from }) ? "connection-draft connection-muted" : "connection-draft"
      );
      connectionsSvg.appendChild(draftPath);
    }
  }

  state.connections.forEach((link, index) => {
    const sameLane = findCard(link.from.code)?.parentElement === findCard(link.to.code)?.parentElement;
    if (sameLane && !link.prereq) return;
    const from = connectionPoint(link.from.code, link.from.port);
    const to = connectionPoint(link.to.code, link.to.port);
    if (!from || !to) return;

    const d = pathBetween(from, link.from.port, to, link.to.port);

    const hit = document.createElementNS(SVG_NS, "path");
    hit.setAttribute("d", d);
    hit.setAttribute("class", "connection-hit");
    hit.dataset.index = String(index);

    const inPath = highlightedCodes.has(link.from.code) && highlightedCodes.has(link.to.code);
    const line = document.createElementNS(SVG_NS, "path");
    line.setAttribute("d", d);
    line.setAttribute(
      "class",
      ["connection-line", linkIsMuted(link) ? "connection-muted" : "", inPath ? "connection-in-path" : ""]
        .filter(Boolean)
        .join(" ")
    );
    const title = document.createElementNS(SVG_NS, "title");
    title.textContent = `${link.from.code} → ${link.to.code} — click to remove`;
    line.appendChild(title);

    connectionsSvg.append(hit, line);
  });
}

function scheduleConnectionsUpdate() {
  if (connectionFrame) return;
  connectionFrame = requestAnimationFrame(() => {
    connectionFrame = null;
    renderConnections();
  });
}

function clearPortTargets() {
  document.querySelectorAll(".port.drop-target").forEach((port) => port.classList.remove("drop-target"));
}

function findCard(code) {
  return Array.from(map.querySelectorAll(".course-card")).find((card) => card.dataset.code === code);
}

// Connections are only allowed between different level lanes.
function cardsInDifferentLanes(sourceCard, targetCard) {
  return Boolean(sourceCard && targetCard && sourceCard !== targetCard && sourceCard.parentElement !== targetCard.parentElement);
}

map.addEventListener("pointerdown", (event) => {
  const port = event.target.closest(".port");
  if (!port) return;
  event.preventDefault();
  event.stopPropagation();
  const card = port.closest(".course-card");
  linkDraft = { from: { code: card.dataset.code, port: port.dataset.port }, point: localPoint(port) };
  port.setPointerCapture(event.pointerId);
  map.classList.add("is-connecting");
  renderConnections();
});

map.addEventListener("pointermove", (event) => {
  if (!linkDraft) return;
  linkDraft.point = pointerPoint(event);
  const under = document.elementFromPoint(event.clientX, event.clientY);
  const targetPort = under && under.closest(".port");
  clearPortTargets();
  if (targetPort) {
    const targetCard = targetPort.closest(".course-card");
    if (cardsInDifferentLanes(findCard(linkDraft.from.code), targetCard)) targetPort.classList.add("drop-target");
  }
  scheduleConnectionsUpdate();
});

function finishLink(event) {
  if (!linkDraft) return;
  const sourceCard = findCard(linkDraft.from.code);
  const under = document.elementFromPoint(event.clientX, event.clientY);
  const targetPort = under && under.closest(".port");
  const targetCard = targetPort ? targetPort.closest(".course-card") : under && under.closest(".course-card");

  if (cardsInDifferentLanes(sourceCard, targetCard)) {
    let targetPortName = targetPort && targetPort.dataset.port;
    if (!targetPortName) {
      const box = targetCard.getBoundingClientRect();
      targetPortName = event.clientY < box.top + box.height / 2 ? "top" : "bottom";
    }
    const link = {
      from: linkDraft.from,
      to: { code: targetCard.dataset.code, port: targetPortName }
    };
    if (!state.connections.some((existing) => isSameLink(existing, link))) {
      state.connections.push(link);
      applyCurriculumLogic();
      save();
    }
  }

  linkDraft = null;
  map.classList.remove("is-connecting");
  clearPortTargets();
  renderConnections();
}

map.addEventListener("pointerup", finishLink);
map.addEventListener("pointercancel", () => {
  linkDraft = null;
  map.classList.remove("is-connecting");
  clearPortTargets();
  renderConnections();
});

connectionsSvg.addEventListener("click", (event) => {
  const hit = event.target.closest(".connection-hit");
  if (!hit) return;
  state.connections.splice(Number(hit.dataset.index), 1);
  save();
  syncPorts();
  renderConnections();
});

markIncompleteButton.addEventListener("click", () => {
  for (const course of COURSES) state.statuses[course.code] = "incomplete";
  applyCurriculumLogic();
  save();
});

window.addEventListener("resize", scheduleConnectionsUpdate);
if (typeof ResizeObserver !== "undefined") {
  new ResizeObserver(scheduleConnectionsUpdate).observe(map);
}

propagateIncomplete();
save();
render();
