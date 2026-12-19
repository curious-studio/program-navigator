// Course data mirrors the adjusted "Curriculum Map — Vertical" frame in Figma.
const CATEGORIES = [
  "Foundations",
  "Programming — choose one",
  "Core Skills",
  "Art History — choose one",
  "Intermediate",
  "Advanced",
  "Culminating"
];

const COURSES = [
  { code: "DAD 110", title: "Introduction to DAD", prereq: [], lane: 0 },
  { code: "CSC 105", title: "Introduction to Computers", prereq: [], lane: 0 },
  { code: "ART 111", title: "Drawing I", prereq: [], lane: 0 },
  { code: "ART 121", title: "Design I 2D", prereq: [], lane: 0 },
  { code: "ART 123", title: "3D Design", prereq: [], lane: 0 },
  { code: "ARTD 1XX", title: "Digital Design", prereq: [], lane: 0 },

  { code: "CSC 123", title: "Problem Solving & Programming", prereq: [], lane: 1 },
  { code: "CSC 150", title: "Computer Science I", prereq: [], lane: 1 },
  { code: "CIS 130", title: "Visual Basic Programming", prereq: [], lane: 1 },

  { code: "ART 231", title: "Painting I", prereq: [], lane: 2 },
  { code: "ART 260", title: "Digital Photography", prereq: [], lane: 2 },
  { code: "DAD 280", title: "Film Editing", prereq: [], lane: 2 },
  { code: "ARTD 245", title: "History of Graphics", prereq: [], lane: 2 },
  { code: "ART 161", title: "Graphic Communication", prereq: ["ART 121", "ARTD 1XX"], lane: 2 },

  { code: "ARTH 211", title: "History of World Art I", prereq: [], lane: 3 },
  { code: "ARTH 212", title: "History of World Art II", prereq: [], lane: 3 },

  { code: "BADM 370", title: "Marketing", prereq: [], lane: 4 },
  { code: "ARTD 215", title: "Typography", prereq: ["ART 161"], lane: 4 },
  { code: "ARTD 257", title: "Int. Graphic Communication", prereq: ["ART 161"], lane: 4 },
  { code: "ART 263", title: "Digital Photography II", prereq: ["ART 260"], lane: 4 },
  { code: "ARTD 286", title: "Motion Graphics & Compositing", prereq: ["DAD 280"], lane: 4 },

  { code: "ARTD 3XX", title: "Publication & Layout", prereq: ["ARTD 215"], lane: 5 },
  { code: "ARTD 315", title: "Brand Identity Design", prereq: ["ARTD 215", "ARTD 257"], lane: 5 },
  { code: "ARTD 480", title: "Digital Photography III", prereq: ["ART 263"], lane: 5 },
  { code: "ARTD 431", title: "Interactive Design", prereq: ["ART 161"], lane: 5 },

  { code: "DAD 494", title: "Internship", prereq: [], lane: 6 },
  { code: "DAD 498", title: "Undergraduate Research", prereq: [], lane: 6 },
  { code: "ARTD 4XX", title: "Graphic Design Studio", prereq: ["ARTD 315", "ARTD 3XX"], lane: 6 }
];

const STATUSES = ["complete", "in-process", "incomplete"];
const STORAGE_KEY = "course-navigator-state-v1";

const map = document.getElementById("map");
const connectionsSvg = document.getElementById("connections");
const resetButton = document.getElementById("reset");
const clearLinksButton = document.getElementById("clear-links");
const SVG_NS = "http://www.w3.org/2000/svg";
const byCode = Object.fromEntries(COURSES.map((course) => [course.code, course]));

// Link each prerequisite course (above) to the course that requires it (below).
function defaultConnections() {
  const links = [];
  for (const course of COURSES) {
    for (const code of course.prereq) {
      const prereq = byCode[code];
      if (!prereq || prereq.lane === course.lane) continue;
      links.push({
        from: { code: prereq.code, port: "bottom" },
        to: { code: course.code, port: "top" }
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
    statuses[course.code] = course.prereq.length ? "incomplete" : "complete";
  }
  return { lanes, statuses, connections: defaultConnections() };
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
          ["top", "bottom"].includes(link.from.port) &&
          ["top", "bottom"].includes(link.to.port)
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
  scheduleConnectionsUpdate();
}

function highlight(card) {
  clearHighlights();
  const code = card.dataset.code;
  const prereqs = (card.dataset.prereqs || "").split(",").filter(Boolean);

  document.querySelectorAll(".course-card").forEach((other) => {
    if (other === card) return;
    const otherCode = other.dataset.code;
    if (prereqs.includes(otherCode)) other.classList.add("is-prereq");
    if ((other.dataset.prereqs || "").split(",").filter(Boolean).includes(code)) {
      other.classList.add("is-dependent");
    }
  });
}

function clearHighlights() {
  document.querySelectorAll(".course-card.is-prereq, .course-card.is-dependent").forEach((card) => {
    card.classList.remove("is-prereq", "is-dependent");
  });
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

// The first level has no top ports; the final level has no bottom ports.
function syncPorts() {
  document.querySelectorAll(".cards").forEach((container) => {
    const lane = Number(container.dataset.lane);
    const wantsTop = lane !== 0;
    const wantsBottom = lane !== CATEGORIES.length - 1;
    container.querySelectorAll(".course-card").forEach((card) => {
      const top = card.querySelector(".port-top");
      const bottom = card.querySelector(".port-bottom");
      if (wantsTop && !top) card.prepend(makePort("top"));
      if (!wantsTop && top) top.remove();
      if (wantsBottom && !bottom) card.appendChild(makePort("bottom"));
      if (!wantsBottom && bottom) bottom.remove();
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
    <span class="card-prereq"></span>
    <button class="status-dot" type="button" tabindex="-1" draggable="false" title="Change status"></button>
  `;
  elements.querySelector(".card-code").textContent = course.code;
  elements.querySelector(".card-title").textContent = course.title;
  elements.querySelector(".card-prereq").textContent =
    course.prereq.length ? `Prereq: ${course.prereq.join(", ")}` : "Prereq: none";
  card.append(...elements.children);

  card.addEventListener("mouseenter", () => highlight(card));
  card.addEventListener("mouseleave", clearHighlights);
  card.addEventListener("focus", () => highlight(card));
  card.addEventListener("blur", clearHighlights);
  card.addEventListener("keydown", (event) => {
    if (event.target === card && moveWithKeyboard(card, event.key)) event.preventDefault();
  });

  return card;
}

function render() {
  map.replaceChildren();

  const lanes = document.createElement("div");
  lanes.className = "lanes";

  CATEGORIES.forEach((name, laneIndex) => {
    const lane = document.createElement("section");
    lane.className = "lane";

    const label = document.createElement("div");
    label.className = "lane-label";
    label.textContent = name;

    const cards = document.createElement("div");
    cards.className = "cards";
    cards.dataset.lane = String(laneIndex);
    state.lanes[laneIndex].forEach((code) => cards.appendChild(createCard(code)));

    lane.append(label, cards);
    lanes.appendChild(lane);
  });

  map.append(connectionsSvg, lanes);
  syncPorts();
  renderConnections();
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
      card.style.transform = `translate(${dx}px, ${dy}px)`;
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

map.addEventListener("click", (event) => {
  // Ports handle their own pointer interactions; everything else on a card cycles status.
  if (event.target.closest(".port")) return;
  const card = event.target.closest(".course-card");
  if (!card) return;
  const code = card.dataset.code;
  const next = STATUSES[(STATUSES.indexOf(state.statuses[code]) + 1) % STATUSES.length];
  state.statuses[code] = next;
  applyCurriculumLogic();
  save();
});

resetButton.addEventListener("click", () => {
  state = defaultState();
  save();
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

function pointerPoint(event) {
  const canvasBox = map.getBoundingClientRect();
  return {
    x: event.clientX - canvasBox.left - map.clientLeft,
    y: event.clientY - canvasBox.top - map.clientTop
  };
}

function pathBetween(a, aPort, b, bPort) {
  const bend = Math.max(36, Math.abs(b.y - a.y) * 0.45);
  const c1y = a.y + (aPort === "bottom" ? bend : -bend);
  const c2y = b.y + (bPort === "bottom" ? bend : -bend);
  return `M ${a.x} ${a.y} C ${a.x} ${c1y}, ${b.x} ${c2y}, ${b.x} ${b.y}`;
}

// A link stays magenta only while its source course is complete or in process.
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

function renderConnections() {
  connectionsSvg.replaceChildren();
  connectionsSvg.setAttribute("viewBox", `0 0 ${map.clientWidth} ${map.clientHeight}`);

  if (linkDraft) {
    const startPort = findPort(linkDraft.from.code, linkDraft.from.port);
    if (startPort) {
      const a = localPoint(startPort);
      const bPort = linkDraft.from.port === "bottom" ? "top" : "bottom";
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
    if (!cardsInDifferentLanes(findCard(link.from.code), findCard(link.to.code))) return;
    const fromPort = findPort(link.from.code, link.from.port);
    const toPort = findPort(link.to.code, link.to.port);
    if (!fromPort || !toPort) return;

    const d = pathBetween(localPoint(fromPort), link.from.port, localPoint(toPort), link.to.port);

    const hit = document.createElementNS(SVG_NS, "path");
    hit.setAttribute("d", d);
    hit.setAttribute("class", "connection-hit");
    hit.dataset.index = String(index);

    const line = document.createElementNS(SVG_NS, "path");
    line.setAttribute("d", d);
    line.setAttribute("class", linkIsMuted(link) ? "connection-line connection-muted" : "connection-line");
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
  let targetPort = under && under.closest(".port");
  let targetCard = targetPort && targetPort.closest(".course-card");

  if (!targetPort) {
    targetCard = under && under.closest(".course-card");
    if (cardsInDifferentLanes(sourceCard, targetCard)) {
      const box = targetCard.getBoundingClientRect();
      targetPort = targetCard.querySelector(event.clientY < box.top + box.height / 2 ? ".port-top" : ".port-bottom");
    }
  }

  if (targetPort && cardsInDifferentLanes(sourceCard, targetCard)) {
    const link = {
      from: linkDraft.from,
      to: { code: targetCard.dataset.code, port: targetPort.dataset.port }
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
  renderConnections();
});

clearLinksButton.addEventListener("click", () => {
  state.connections = [];
  save();
  renderConnections();
});

window.addEventListener("resize", scheduleConnectionsUpdate);
if (typeof ResizeObserver !== "undefined") {
  new ResizeObserver(scheduleConnectionsUpdate).observe(map);
}

propagateIncomplete();
save();
render();
