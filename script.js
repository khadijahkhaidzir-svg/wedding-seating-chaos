/* Browser implementation of the algorithms in graph.py, pathfinding.py,
   sorting.py and searching.py. */

const VENUE_ALIASES = {
  L01: ["entrance", "arrival", "gate"],
  L02: ["registration", "check in", "check-in", "welcome"],
  L03: ["emergency", "exit", "emergency exit"],
  L04: ["lobby", "foyer"],
  L05: ["reception", "welcome"],
  L06: ["food", "meal", "dining"],
  L07: ["bridal", "bride", "getting ready"],
  L08: ["wedding hall", "main hall", "celebration"],
  L09: ["tables", "seating", "guest tables", "dining"],
  L10: ["food", "catering", "kitchen"],
  L11: ["service", "corridor", "passage"],
  L12: ["groom", "getting ready"],
  L13: ["catering", "supplies", "storage"],
  L14: ["emergency", "exit", "emergency exit"],
  L15: ["storage", "supplies"]
};

const NODE_POSITIONS = {
  L01: [105, 290], L02: [215, 190], L03: [80, 78], L04: [215, 325],
  L05: [340, 270], L06: [525, 205], L07: [130, 560], L08: [690, 360],
  L09: [690, 565], L10: [1015, 500], L11: [875, 330], L12: [300, 560],
  L13: [1015, 230], L14: [1140, 665], L15: [875, 580]
};

const QUICK_DESTINATIONS = ["L03", "L14", "L06", "L09", "L08", "L07", "L12", "L01", "L02", "L10"];
const WALKING_SPEED_METRES_PER_SECOND = 0.6;
const CATEGORY_ICONS = {
  entrance: "↗", reception: "▤", exit: "⇱", lobby: "⌂", dining: "♧",
  preparation: "♡", hall: "✦", kitchen: "♨", corridor: "↔", storage: "▣"
};

function estimateTravelTimeSeconds(distanceMetres) {
  return Number(distanceMetres) / WALKING_SPEED_METRES_PER_SECOND;
}

function formatWalkingTime(seconds) {
  const roundedSeconds = Math.round(seconds);
  if (roundedSeconds < 60) return `${roundedSeconds} sec`;
  const minutes = Math.floor(roundedSeconds / 60);
  const remainingSeconds = roundedSeconds % 60;
  return `${minutes} min ${remainingSeconds} sec`;
}

function normalizeText(value) {
  return String(value ?? "").toLocaleLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

function canonicalId(value) {
  const id = String(value ?? "").trim().toUpperCase();
  const match = id.match(/^([A-Z]+)0*(\d+)$/);
  return match ? `${match[1]}${Number(match[2])}` : id;
}

function editDistance(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i += 1) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const above = previous[j];
      previous[j] = Math.min(
        previous[j] + 1,
        previous[j - 1] + 1,
        diagonal + (left[i - 1] === right[j - 1] ? 0 : 1)
      );
      diagonal = above;
    }
  }
  return previous[right.length];
}

function searchLocations(query, locations) {
  const raw = String(query ?? "").trim();
  if (!raw) return [];
  const normalized = normalizeText(raw);
  const idQuery = canonicalId(raw);
  const matches = [];
  for (const location of locations) {
    const name = normalizeText(location.name);
    const id = canonicalId(location.location_id);
    const terms = [location.name, location.type, ...(VENUE_ALIASES[location.location_id] || [])]
      .map(normalizeText).filter(Boolean);
    let rank = Infinity;
    if (id === idQuery || name === normalized || terms.includes(normalized)) rank = 0;
    else if (id.startsWith(idQuery) || name.startsWith(normalized) || terms.some(term => term.startsWith(normalized))) rank = 1;
    else if (id.includes(idQuery) || name.includes(normalized) || terms.some(term => term.includes(normalized))) rank = 2;
    else if (normalized.length >= 3) {
      const queryTokens = raw.toLocaleLowerCase().split(/[\s\W_]+/).filter(Boolean).map(normalizeText);
      const allTokens = [location.name, location.type, ...(VENUE_ALIASES[location.location_id] || [])]
        .flatMap(term => term.toLocaleLowerCase().split(/[\s\W_]+/).filter(Boolean).map(normalizeText));
      const threshold = normalized.length >= 7 ? 2 : 1;
      if (queryTokens.some(token => allTokens.some(candidate => Math.abs(token.length - candidate.length) <= threshold && editDistance(token, candidate) <= threshold))) {
        rank = 3;
      }
    }
    if (Number.isFinite(rank)) matches.push({ location, rank });
  }
  matches.sort((a, b) => a.rank - b.rank || a.location.name.localeCompare(b.location.name));
  return matches.map(match => match.location);
}

function buildGraph(locations, trails) {
  const graph = {};
  for (const location of locations) {
    const id = location.location_id;
    if (Object.hasOwn(graph, id)) throw new Error(`Duplicate location ID: ${id}`);
    graph[id] = {};
  }
  for (const trail of trails) {
    const { source, destination, status } = trail;
    if (!Object.hasOwn(graph, source) || !Object.hasOwn(graph, destination)) {
      throw new Error(`Unknown location: ${source} - ${destination}`);
    }
    for (const weight of ["distance", "travel_time", "danger_score"]) {
      const value = Number(trail[weight]);
      if (!Number.isFinite(value) || value < 0) throw new Error("Trail weights must be non-negative numbers.");
    }
    if (!["open", "closed"].includes(String(status).toLowerCase())) {
      throw new Error(`Invalid trail status: ${status}`);
    }
    if (String(status).toLowerCase() !== "open") continue;
    const edge = {
      distance: Number(trail.distance),
      travel_time: estimateTravelTimeSeconds(trail.distance),
      danger_score: Number(trail.danger_score)
    };
    graph[source][destination] = edge;
    graph[destination][source] = { ...edge };
  }
  return graph;
}

function updateTrailStatus(trails, source, destination, status) {
  const normalized = String(status).toLowerCase();
  if (!["open", "closed"].includes(normalized)) throw new Error("Status must be 'open' or 'closed'.");
  const trail = trails.find(item =>
    (item.source === source && item.destination === destination) ||
    (item.source === destination && item.destination === source)
  );
  if (!trail) return false;
  trail.status = normalized;
  return true;
}

function dfs(graph, start) {
  if (!Object.hasOwn(graph, start)) throw new Error(`Starting location '${start}' is not in the graph.`);
  const visited = [];
  const seen = new Set();
  const stack = [start];
  while (stack.length) {
    const current = stack.pop();
    if (seen.has(current)) continue;
    seen.add(current);
    visited.push(current);
    const neighbours = Object.keys(graph[current]);
    for (let i = neighbours.length - 1; i >= 0; i -= 1) {
      if (!seen.has(neighbours[i])) stack.push(neighbours[i]);
    }
  }
  return visited;
}

function bfsShortestPath(graph, start, destination) {
  if (!Object.hasOwn(graph, start)) throw new Error(`Starting location '${start}' is not in the graph.`);
  if (!Object.hasOwn(graph, destination)) throw new Error(`Destination '${destination}' is not in the graph.`);
  const queue = [start];
  let head = 0;
  const previous = new Map([[start, null]]);
  while (head < queue.length) {
    const current = queue[head++];
    if (current === destination) break;
    for (const neighbour of Object.keys(graph[current])) {
      if (!previous.has(neighbour)) {
        previous.set(neighbour, current);
        queue.push(neighbour);
      }
    }
  }
  if (!previous.has(destination)) return [];
  const path = [];
  for (let current = destination; current !== null; current = previous.get(current)) path.push(current);
  return path.reverse();
}

class MinHeap {
  constructor() { this.values = []; }
  static less(a, b) { return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]); }
  push(value) {
    const values = this.values;
    values.push(value);
    let index = values.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!MinHeap.less(values[index], values[parent])) break;
      [values[index], values[parent]] = [values[parent], values[index]];
      index = parent;
    }
  }
  pop() {
    const values = this.values;
    const first = values[0];
    const last = values.pop();
    if (values.length) {
      values[0] = last;
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < values.length && MinHeap.less(values[left], values[smallest])) smallest = left;
        if (right < values.length && MinHeap.less(values[right], values[smallest])) smallest = right;
        if (smallest === index) break;
        [values[index], values[smallest]] = [values[smallest], values[index]];
        index = smallest;
      }
    }
    return first;
  }
  get length() { return this.values.length; }
}

function dijkstra(graph, start, destination, weight = "distance") {
  const validWeights = ["distance", "travel_time", "danger_score"];
  if (!validWeights.includes(weight)) throw new Error(`Unsupported weight: ${weight}`);
  if (!Object.hasOwn(graph, start)) throw new Error(`Starting location '${start}' is not in the graph.`);
  if (!Object.hasOwn(graph, destination)) throw new Error(`Destination '${destination}' is not in the graph.`);
  const distances = Object.fromEntries(Object.keys(graph).map(vertex => [vertex, Infinity]));
  distances[start] = 0;
  const previous = new Map([[start, null]]);
  const queue = new MinHeap();
  queue.push([0, start]);
  while (queue.length) {
    const [currentDistance, current] = queue.pop();
    if (currentDistance > distances[current]) continue;
    if (current === destination) break;
    for (const [neighbour, edge] of Object.entries(graph[current])) {
      const edgeWeight = Number(edge[weight]);
      if (edgeWeight < 0) throw new Error("Dijkstra does not support negative weights.");
      const candidate = currentDistance + edgeWeight;
      if (candidate < distances[neighbour]) {
        distances[neighbour] = candidate;
        previous.set(neighbour, current);
        queue.push([candidate, neighbour]);
      }
    }
  }
  if (distances[destination] === Infinity) return { path: [], cost: Infinity };
  const path = [];
  for (let current = destination; current !== null; current = previous.get(current)) path.push(current);
  return { path: path.reverse(), cost: distances[destination] };
}

function pathCost(graph, path, weight) {
  if (!["distance", "travel_time", "danger_score"].includes(weight)) throw new Error(`Unsupported weight: ${weight}`);
  if (path.length <= 1) return 0;
  let total = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const edge = graph[path[i]]?.[path[i + 1]];
    if (!edge) throw new Error(`No connection exists between ${path[i]} and ${path[i + 1]}.`);
    total += Number(edge[weight]);
  }
  return total;
}

function insertionSort(records, key, descending = false) {
  const result = records.slice();
  for (let i = 1; i < result.length; i += 1) {
    const current = result[i];
    let j = i - 1;
    while (j >= 0 && (descending ? result[j][key] < current[key] : result[j][key] > current[key])) {
      result[j + 1] = result[j];
      j -= 1;
    }
    result[j + 1] = current;
  }
  return result;
}

function mergeSort(records, key, descending = false) {
  if (records.length <= 1) return records.slice();
  const middle = Math.floor(records.length / 2);
  const left = mergeSort(records.slice(0, middle), key, descending);
  const right = mergeSort(records.slice(middle), key, descending);
  const merged = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    const takeRight = descending ? right[j][key] > left[i][key] : right[j][key] < left[i][key];
    if (takeRight) merged.push(right[j++]);
    else merged.push(left[i++]);
  }
  return merged.concat(left.slice(i), right.slice(j));
}

function linearSearch(records, key, target) {
  const matches = [];
  for (const record of records) {
    if (!Object.hasOwn(record, key)) throw new Error(`Missing key: ${key}`);
    if (record[key] === target) matches.push(record);
  }
  return matches;
}

function binarySearch(sortedRecords, key, target) {
  let low = 0;
  let high = sortedRecords.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (!Object.hasOwn(sortedRecords[middle], key)) throw new Error(`Missing key: ${key}`);
    const value = sortedRecords[middle][key];
    if (value < target) low = middle + 1;
    else if (value > target) high = middle - 1;
    else {
      let first = middle;
      while (first > 0 && sortedRecords[first - 1][key] === target) first -= 1;
      let last = middle;
      while (last < sortedRecords.length - 1 && sortedRecords[last + 1][key] === target) last += 1;
      return sortedRecords.slice(first, last + 1);
    }
  }
  return [];
}

const API = {
  normalizeText, canonicalId, editDistance, searchLocations,
  estimateTravelTimeSeconds, formatWalkingTime, buildGraph,
  updateTrailStatus, dfs, bfsShortestPath, dijkstra, pathCost,
  insertionSort, mergeSort, linearSearch, binarySearch
};

if (typeof module !== "undefined" && module.exports) module.exports = API;
if (typeof window !== "undefined") {
  window.VenueRescue = API;
  document.addEventListener("DOMContentLoaded", () => initializeVenueRescue(window.VENUE_DATA));
}

function initializeVenueRescue(data) {
  if (!data) throw new Error("Venue data is unavailable.");
  const locations = data.locations;
  const originalTrails = data.trails.map(trail => ({ ...trail }));
  let trails = originalTrails.map(trail => ({ ...trail }));
  let graph = buildGraph(locations, trails);
  let selectedStart = null;
  let selectedDestination = null;
  let selectedLocationId = null;
  let currentRoutes = null;
  let activeMode = "distance";

  const byId = id => document.getElementById(id);
  const locationById = id => locations.find(location => location.location_id === id);
  const formatName = id => {
    const location = locationById(id);
    return location ? `${location.name} (${id})` : id;
  };
  const formatNumber = number => Number.isInteger(number) ? String(number) : Number(number).toFixed(1).replace(/\.0$/, "");
  const formatDistance = meters => formatNumber(meters);
  const formatPath = path => path.length ? path.map(formatName).join(" → ") : "No route available.";

  function locationDescription(location) {
    const descriptions = {
      L01: "The main arrival point for guests entering the venue.",
      L02: "A welcome and registration point where guests check in.",
      L03: "A designated emergency exit in the supplied venue data.",
      L04: "The central lobby and circulation space.",
      L05: "A reception space for welcoming guests.",
      L06: "A dining area for guests.",
      L07: "A dedicated bridal preparation room.",
      L08: "The main wedding hall for the celebration.",
      L09: "An area for guest tables and seating.",
      L10: "The main kitchen for food preparation.",
      L11: "A service corridor connecting venue spaces.",
      L12: "A dedicated groom preparation room.",
      L13: "Storage for catering supplies.",
      L14: "A designated emergency exit in the supplied venue data.",
      L15: "A general storage room."
    };
    return descriptions[location.location_id] || `${location.name} (${location.type}).`;
  }

  function showLocationDetails(location) {
    selectedLocationId = location.location_id;
    const panel = byId("location-details");
    byId("map-layout").classList.add("details-open");
    const image = byId("location-image");
    byId("location-name").textContent = location.name;
    byId("location-id").textContent = location.location_id;
    byId("location-category").textContent = location.type;
    byId("location-description").textContent = locationDescription(location);
    const caption = byId("location-image-caption");
    caption.textContent = "Illustration · not a real venue photograph.";
    image.dataset.fallbackApplied = "";
    image.alt = `Illustration of ${location.name}`;
    image.onerror = () => {
      if (image.dataset.fallbackApplied === "true") return;
      image.dataset.fallbackApplied = "true";
      image.src = "assets/locations/placeholder.svg";
      image.alt = `Illustrative placeholder for ${location.name}; no photograph is available`;
      caption.textContent = "Illustrative fallback · no photograph available.";
    };
    image.src = location.image_path || "assets/locations/placeholder.svg";

    const metadata = byId("location-metadata");
    metadata.replaceChildren();
    [["Elevation", location.elevation], ["Risk level", location.risk_level], ["Supplies", location.supplies]]
      .forEach(([label, value]) => {
        const item = document.createElement("div");
        const term = document.createElement("dt");
        term.textContent = label;
        const detail = document.createElement("dd");
        detail.textContent = String(value);
        item.append(term, detail);
        metadata.append(item);
      });
    panel.hidden = false;
  }

  function renderCategoryLegend() {
    const legend = byId("category-legend");
    legend.replaceChildren();
    const categories = [...new Set(locations.map(location => location.type))].sort();
    for (const category of categories) {
      const item = document.createElement("span");
      item.className = "category-legend-item";
      item.dataset.type = category;
      const icon = document.createElement("span");
      icon.className = "category-legend-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = CATEGORY_ICONS[category] || "•";
      const name = document.createElement("span");
      name.textContent = category;
      item.append(icon, name);
      legend.append(item);
    }
  }

  function chooseLocation(which, location, inputElement, suggestionsElement) {
    const isStart = which === "start";
    if (isStart) selectedStart = location.location_id;
    else selectedDestination = location.location_id;
    showLocationDetails(location);
    inputElement.value = `${location.name} (${location.location_id})`;
    inputElement.dataset.selectedId = location.location_id;
    suggestionsElement.hidden = true;
    byId(`${which}-selected`).textContent = `Selected: ${location.name} · ${location.location_id}`;
    byId("form-message").textContent = "";
    clearPreviousRoute();
    renderGraph();
  }

  function clearPreviousRoute() {
    currentRoutes = null;
    byId("distance-path").textContent = "Your route will appear here.";
    byId("fewest-path").textContent = "Your route will appear here.";
    document.querySelectorAll(".choose-route").forEach(button => { button.disabled = true; });
    document.querySelectorAll(".route-option").forEach(option => option.classList.remove("selected"));
    byId("directions-card").innerHTML = `<div class="directions-empty"><span aria-hidden="true">✧</span><strong>Your directions will show up here</strong><p>Select your current place and a destination, then choose <em>Find my way</em>.</p></div>`;
    byId("algorithm-output").textContent = "Calculate a route to see BFS and Dijkstra results.";
    setRouteStatus("Choose a start and destination", "");
  }

  function clearRouteSelections() {
    selectedStart = null;
    selectedDestination = null;
    selectedLocationId = null;
    activeMode = "distance";
    for (const which of ["start", "destination"]) {
      const input = byId(`${which}-search`);
      input.value = "";
      input.dataset.selectedId = "";
      byId(`${which}-selected`).textContent = "";
      byId(`${which}-suggestions`).hidden = true;
    }
    document.querySelector('input[name="route-mode"][value="distance"]').checked = true;
    byId("form-message").textContent = "";
    byId("location-details").hidden = true;
    byId("map-layout").classList.remove("details-open");
    clearPreviousRoute();
    renderGraph();
  }

  function populateSuggestions(which) {
    const input = byId(`${which}-search`);
    const list = byId(`${which}-suggestions`);
    const query = input.value;
    input.dataset.selectedId = "";
    if (which === "start") selectedStart = null;
    else selectedDestination = null;
    byId(`${which}-selected`).textContent = "";
    clearPreviousRoute();
    if (!query.trim()) {
      list.hidden = true;
      renderGraph();
      return;
    }
    const matches = searchLocations(query, locations).slice(0, 7);
    list.replaceChildren();
    if (!matches.length) {
      const empty = document.createElement("div");
      empty.className = "suggestion-empty";
      empty.textContent = "No matching place in the supplied venue map. Try a name or location ID.";
      list.append(empty);
    } else {
      for (const location of matches) {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "suggestion-option";
        option.setAttribute("role", "option");
        const main = document.createElement("span");
        main.className = "suggestion-main";
        main.textContent = location.name;
        const id = document.createElement("span");
        id.className = "suggestion-id";
        id.textContent = location.location_id;
        main.append(id);
        const type = document.createElement("span");
        type.className = "suggestion-type";
        type.textContent = location.type;
        option.append(main, type);
        option.addEventListener("click", () => chooseLocation(which, location, input, list));
        list.append(option);
      }
    }
    list.hidden = false;
    renderGraph();
  }

  function renderQuickDestinations() {
    const container = byId("quick-destinations");
    container.replaceChildren();
    for (const id of QUICK_DESTINATIONS) {
      const location = locationById(id);
      if (!location) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `quick-destination category-${location.type}`;
      button.setAttribute("aria-label", `Set destination to ${location.name}, ${id}`);
      const glyph = document.createElement("span");
      glyph.className = "quick-icon";
      glyph.setAttribute("aria-hidden", "true");
      glyph.textContent = CATEGORY_ICONS[location.type] || "•";
      const copy = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = location.name;
      const code = document.createElement("small");
      code.textContent = id;
      copy.append(title, code);
      button.append(glyph, copy);
      button.addEventListener("click", () => chooseLocation(
        "destination", location, byId("destination-search"), byId("destination-suggestions")
      ));
      container.append(button);
    }
  }

  function renderTrailSelect() {
    const select = byId("trail-select");
    const current = select.value;
    select.replaceChildren();
    trails.forEach((trail, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${trail.source} ↔ ${trail.destination} · ${trail.status.toUpperCase()}`;
      select.append(option);
    });
    if (current && Number(current) < trails.length) select.value = current;
    syncTrailButton();
  }

  function syncTrailButton() {
    const trail = trails[Number(byId("trail-select").value)];
    if (!trail) return;
    byId("toggle-trail").textContent = trail.status.toLowerCase() === "open" ? "Close trail" : "Open trail";
    byId("toggle-trail").dataset.status = trail.status.toLowerCase() === "open" ? "closed" : "open";
  }

  function renderGraph() {
    const svg = byId("venue-graph");
    if (!svg) return;
    const ns = "http://www.w3.org/2000/svg";
    svg.replaceChildren();
    const backdrop = document.createElementNS(ns, "image");
    backdrop.setAttribute("href", "venue-map-art.svg");
    backdrop.setAttribute("x", "0");
    backdrop.setAttribute("y", "0");
    backdrop.setAttribute("width", "1200");
    backdrop.setAttribute("height", "760");
    backdrop.setAttribute("aria-hidden", "true");
    backdrop.setAttribute("pointer-events", "none");
    svg.append(backdrop);
    const edgesGroup = document.createElementNS(ns, "g");
    for (const trail of trails) {
      const [x1, y1] = NODE_POSITIONS[trail.source];
      const [x2, y2] = NODE_POSITIONS[trail.destination];
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", x1); line.setAttribute("y1", y1);
      line.setAttribute("x2", x2); line.setAttribute("y2", y2);
      const isSelectedRoute = currentRoutes?.selectedPath?.some((id, pathIndex, route) =>
        pathIndex < route.length - 1 &&
        ((id === trail.source && route[pathIndex + 1] === trail.destination) ||
          (id === trail.destination && route[pathIndex + 1] === trail.source)));
      let edgeClass = trail.status.toLowerCase() === "open" ? "trail-edge" : "trail-edge closed";
      if (isSelectedRoute) {
        edgeClass += activeMode === "fewest" ? " route-fewest" : " route";
      }
      line.setAttribute("class", edgeClass);
      const edgeTitle = document.createElementNS(ns, "title");
      edgeTitle.textContent = `${locationById(trail.source).name} ↔ ${locationById(trail.destination).name} · ${formatDistance(trail.distance)} m · ${trail.status}`;
      line.append(edgeTitle);
      edgesGroup.append(line);
      const label = document.createElementNS(ns, "text");
      label.setAttribute("x", (x1 + x2) / 2);
      label.setAttribute("y", (y1 + y2) / 2 - 5);
      label.setAttribute("class", `edge-label${isSelectedRoute ? " edge-label-route" : ""}`);
      label.setAttribute("text-anchor", "middle");
      label.textContent = `${formatDistance(trail.distance)} m`;
      edgesGroup.append(label);
    }
    svg.append(edgesGroup);

    for (const location of locations) {
      const position = NODE_POSITIONS[location.location_id];
      if (!position) throw new Error(`Map position is missing for ${location.location_id}.`);
      const [x, y] = position;
      const group = document.createElementNS(ns, "g");
      const isStart = location.location_id === selectedStart;
      const isDestination = location.location_id === selectedDestination;
      const onRoute = currentRoutes?.selectedPath?.includes(location.location_id);
      const isSelected = location.location_id === selectedLocationId;
      group.setAttribute("class", `location-node${isStart ? " node-start" : ""}${isDestination ? " node-destination" : ""}${onRoute && !isStart && !isDestination ? " node-on-route" : ""}${isSelected ? " node-selected" : ""}`);
      group.setAttribute("data-type", location.type);
      group.setAttribute("transform", `translate(${x} ${y})`);
      group.setAttribute("tabindex", "0");
      group.setAttribute("role", "button");
      group.setAttribute("aria-label", `${location.name}, ${location.location_id}, category ${location.type}. View location details.`);
      const title = document.createElementNS(ns, "title");
      title.textContent = `${location.name} · ${location.location_id}`;
      const circle = document.createElementNS(ns, "circle");
      circle.setAttribute("r", "15");
      circle.setAttribute("class", "node-circle");
      const icon = document.createElementNS(ns, "text");
      icon.setAttribute("x", "0");
      icon.setAttribute("y", "0");
      icon.setAttribute("class", "node-category-icon");
      icon.textContent = CATEGORY_ICONS[location.type] || "•";
      const id = document.createElementNS(ns, "text");
      id.setAttribute("class", "node-id");
      id.setAttribute("y", "28");
      id.textContent = location.location_id;
      const name = document.createElementNS(ns, "text");
      name.setAttribute("class", "node-name");
      name.setAttribute("y", "43");
      name.textContent = location.name;
      group.append(title, circle, icon, id, name);
      group.addEventListener("click", () => {
        showLocationDetails(location);
        renderGraph();
        byId("location-details").scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      group.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          group.click();
        }
      });
      svg.append(group);
    }
  }

  function setRouteStatus(text, status) {
    const element = byId("route-status");
    element.textContent = text;
    element.className = `route-status${status ? ` ${status}` : ""}`;
  }

  function showNoRoute() {
    currentRoutes = null;
    byId("distance-path").textContent = "No route available.";
    byId("fewest-path").textContent = "No route available.";
    document.querySelectorAll(".choose-route").forEach(button => { button.disabled = true; });
    byId("directions-card").innerHTML = `<div class="directions-empty"><span aria-hidden="true">!</span><strong>This destination can’t be reached from here</strong><p>The current open trails do not connect these locations. Try another starting point or reopen a trail.</p></div>`;
    byId("algorithm-output").textContent = "The destination is unreachable using currently open trails.";
    setRouteStatus("No open route", "unavailable");
    renderGraph();
  }

  function renderSelectedRoute() {
    if (!currentRoutes) return;
    const path = currentRoutes.selectedPath;
    const distanceMeters = formatDistance(pathCost(graph, path, "distance"));
    const travelTimeSeconds = pathCost(graph, path, "travel_time");
    const names = path.map(id => locationById(id).name);
    const list = document.createElement("ol");
    list.className = "instruction-list";
    const steps = [`Start at <strong>${names[0]} (${path[0]})</strong>.`];
    for (let i = 1; i < path.length - 1; i += 1) {
      steps.push(`Follow the open trail to <strong>${names[i]} (${path[i]})</strong>.`);
    }
    if (path.length === 1) steps.push("You are already at your destination.");
    else steps.push(`You have arrived at <strong>${names[names.length - 1]} (${path[path.length - 1]})</strong>.`);
    steps.forEach(text => {
      const item = document.createElement("li");
      item.innerHTML = text;
      list.append(item);
    });

    const header = document.createElement("div");
    header.className = "directions-header";
    const title = document.createElement("div");
    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = activeMode === "distance" ? "Recommended · shortest distance" : "Recommended · fewest connections";
    const heading = document.createElement("h3");
    heading.textContent = locationById(selectedDestination).name;
    const subtitle = document.createElement("p");
    subtitle.textContent = `${locationById(selectedStart).name} → ${locationById(selectedDestination).name}`;
    title.append(eyebrow, heading, subtitle);
    const metrics = document.createElement("div");
    metrics.className = "route-metrics";
    const metricItems = [
      [distanceMeters, "meters total"],
      [formatWalkingTime(travelTimeSeconds), "estimated walk"],
      [String(path.length - 1), "connections"]
    ];
    metricItems.forEach(([value, label]) => {
      const metric = document.createElement("div");
      metric.className = "metric";
      const strong = document.createElement("strong");
      strong.textContent = value;
      const small = document.createElement("small");
      small.textContent = label;
      metric.append(strong, small);
      metrics.append(metric);
    });
    header.append(title, metrics);
    const caveat = document.createElement("p");
    caveat.className = "route-caveat";
    caveat.textContent = "Directions follow the supplied trail connections only; no left/right instructions are inferred. Follow venue staff instructions if conditions change.";
    const card = byId("directions-card");
    card.replaceChildren(header, list, caveat);
    document.querySelectorAll(".route-option").forEach(option => option.classList.toggle(
      "selected", option.id === (activeMode === "distance" ? "distance-option" : "fewest-option")
    ));
    renderGraph();
  }

  function calculateRoutes(announce = true) {
    if (!selectedStart || !selectedDestination) return;
    graph = buildGraph(locations, trails);
    const weight = byId("route-weight").value;
    const shortestDistance = dijkstra(graph, selectedStart, selectedDestination, weight);
    const fewestPath = bfsShortestPath(graph, selectedStart, selectedDestination);
    if (!shortestDistance.path.length && !fewestPath.length) {
      showNoRoute();
      return;
    }
    currentRoutes = { distance: shortestDistance.path, fewest: fewestPath };
    currentRoutes.selectedPath = activeMode === "fewest" ? fewestPath : shortestDistance.path;
    const shortestWalkingTime = shortestDistance.path.length
      ? formatWalkingTime(pathCost(graph, shortestDistance.path, "travel_time"))
      : "";
    const costUnits = { distance: "m", danger_score: "score" };
    const shortestCost = weight === "travel_time"
      ? formatWalkingTime(shortestDistance.cost)
      : `${formatNumber(shortestDistance.cost)} ${costUnits[weight]}`;
    byId("distance-path").textContent = shortestDistance.path.length
      ? `${formatPath(shortestDistance.path)} · ${shortestCost}${weight === "travel_time" ? "" : ` · ${shortestWalkingTime} estimated walk`}`
      : "No route available.";
    byId("fewest-path").textContent = fewestPath.length
      ? `${formatPath(fewestPath)} · ${fewestPath.length - 1} connections · ${formatWalkingTime(pathCost(graph, fewestPath, "travel_time"))} estimated walk`
      : "No route available.";
    document.querySelectorAll(".choose-route").forEach(button => {
      button.disabled = button.dataset.route === "distance" ? !shortestDistance.path.length : !fewestPath.length;
    });
    const chosen = activeMode === "fewest" ? fewestPath : shortestDistance.path;
    currentRoutes.selectedPath = chosen;
    setRouteStatus("Route available", "available");
    if (announce) byId("form-message").textContent = "Route ready. Follow the step-by-step directions below.";
    const dfsResult = dfs(graph, selectedStart);
    byId("algorithm-output").textContent =
      `BFS (fewest edges): ${fewestPath.length ? `${fewestPath.length - 1} connections · ${formatPath(fewestPath)} · ${formatWalkingTime(pathCost(graph, fewestPath, "travel_time"))} estimated walk` : "unreachable"}\n` +
      `Dijkstra (${weight.replace("_", " ")}): ${shortestDistance.path.length ? `${shortestCost} · ${formatPath(shortestDistance.path)}${weight === "travel_time" ? "" : ` · ${shortestWalkingTime} estimated walk`}` : "unreachable"}\n` +
      `DFS from ${selectedStart}: ${dfsResult.join(" → ")}`;
    renderSelectedRoute();
  }

  function findRoute() {
    const startInput = byId("start-search");
    const destinationInput = byId("destination-search");
    if (!selectedStart || startInput.dataset.selectedId !== selectedStart) {
      byId("form-message").textContent = "Choose your current location from the suggestions or tap it on the map.";
      startInput.focus();
      return;
    }
    if (!selectedDestination || destinationInput.dataset.selectedId !== selectedDestination) {
      byId("form-message").textContent = "Choose a destination from the suggestions or use a quick destination.";
      destinationInput.focus();
      return;
    }
    activeMode = document.querySelector('input[name="route-mode"]:checked').value;
    calculateRoutes();
    byId("route-results").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function helpWhenLost() {
    if (selectedStart && selectedDestination) {
      findRoute();
      return;
    }
    if (!selectedStart) {
      byId("form-message").textContent = "First choose your current location from the suggestions or tap it on the map.";
      byId("start-search").focus();
      return;
    }
    byId("form-message").textContent = "Your current place is set. Choose where you need to go from the suggestions or Popular Places.";
    byId("destination-search").focus();
  }

  function updateTrail() {
    const trail = trails[Number(byId("trail-select").value)];
    if (!trail) return;
    const oldStatus = trail.status;
    const newStatus = byId("toggle-trail").dataset.status;
    if (!updateTrailStatus(trails, trail.source, trail.destination, newStatus)) return;
    graph = buildGraph(locations, trails);
    renderTrailSelect();
    renderGraph();
    if (selectedStart && selectedDestination && currentRoutes) {
      calculateRoutes(false);
      byId("form-message").textContent = `${trail.source} ↔ ${trail.destination} is now ${newStatus}. Routes were recalculated using open trails only.`;
    } else {
      byId("form-message").textContent = `Trail ${trail.source} ↔ ${trail.destination} changed from ${oldStatus} to ${newStatus}.`;
    }
  }

  function renderSortedTable(records, key, algorithm) {
    const output = byId("sort-output");
    output.replaceChildren();
    const label = document.createElement("p");
    label.textContent = `${algorithm === "merge" ? "Merge sort" : "Insertion sort"} by ${key} · ${records.length} records`;
    const table = document.createElement("table");
    table.className = "demo-table";
    const head = document.createElement("thead");
    const row = document.createElement("tr");
    ["ID", "Location", key.replace("_", " ")].forEach(text => {
      const cell = document.createElement("th");
      cell.textContent = text;
      row.append(cell);
    });
    head.append(row);
    const body = document.createElement("tbody");
    records.forEach(location => {
      const item = document.createElement("tr");
      [location.location_id, location.name, String(location[key])].forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        item.append(cell);
      });
      body.append(item);
    });
    table.append(head, body);
    output.append(label, table);
  }

  function runExactSearch(algorithm) {
    const key = byId("search-key").value;
    const raw = byId("exact-search").value.trim();
    const output = byId("search-output");
    if (!raw) {
      output.textContent = "Enter an exact value to search for.";
      return;
    }
    const sample = locations.length ? locations[0][key] : "";
    const target = typeof sample === "number" && raw !== "" && Number.isFinite(Number(raw)) ? Number(raw) : raw;
    const records = algorithm === "linear"
      ? linearSearch(locations, key, target)
      : binarySearch(mergeSort(locations, key), key, target);
    output.textContent = `${algorithm === "linear" ? "Linear search" : "Binary search (after merge-sorting a copy)"}: ${records.length} exact match${records.length === 1 ? "" : "es"}.\n` +
      (records.length ? records.map(record => `${record.name} (${record.location_id}) — ${key}: ${record[key]}`).join("\n") : "No exact match found.");
  }

  for (const which of ["start", "destination"]) {
    byId(`${which}-search`).addEventListener("input", () => populateSuggestions(which));
    byId(`${which}-search`).addEventListener("focus", () => {
      if (byId(`${which}-search`).value.trim()) populateSuggestions(which);
    });
    byId(`${which}-search`).addEventListener("keydown", event => {
      if (event.key === "Escape") byId(`${which}-suggestions`).hidden = true;
    });
  }
  document.addEventListener("click", event => {
    for (const which of ["start", "destination"]) {
      const wrapper = byId(`${which}-search`).parentElement;
      if (!wrapper.contains(event.target)) byId(`${which}-suggestions`).hidden = true;
    }
  });
  byId("find-route").addEventListener("click", findRoute);
  byId("clear-route").addEventListener("click", clearRouteSelections);
  byId("lost-button").addEventListener("click", helpWhenLost);
  byId("location-close").addEventListener("click", () => {
    selectedLocationId = null;
    byId("location-details").hidden = true;
    byId("map-layout").classList.remove("details-open");
    renderGraph();
  });
  byId("location-use-start").addEventListener("click", () => {
    const location = locationById(selectedLocationId);
    if (location) chooseLocation("start", location, byId("start-search"), byId("start-suggestions"));
  });
  byId("location-use-destination").addEventListener("click", () => {
    const location = locationById(selectedLocationId);
    if (location) chooseLocation("destination", location, byId("destination-search"), byId("destination-suggestions"));
  });
  document.querySelectorAll(".choose-route").forEach(button => button.addEventListener("click", () => {
    activeMode = button.dataset.route;
    document.querySelector(`input[name="route-mode"][value="${activeMode}"]`).checked = true;
    calculateRoutes(false);
    byId("route-results").scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  byId("route-weight").addEventListener("change", () => {
    if (selectedStart && selectedDestination && currentRoutes) calculateRoutes(false);
  });
  byId("trail-select").addEventListener("change", syncTrailButton);
  byId("toggle-trail").addEventListener("click", updateTrail);
  byId("reset-trails").addEventListener("click", () => {
    trails = originalTrails.map(trail => ({ ...trail }));
    graph = buildGraph(locations, trails);
    renderTrailSelect();
    if (selectedStart && selectedDestination && currentRoutes) calculateRoutes(false);
    else renderGraph();
    byId("form-message").textContent = "Trail statuses restored to the supplied CSV data.";
  });
  byId("run-dfs").addEventListener("click", () => {
    if (!selectedStart) {
      byId("dfs-output").textContent = "Choose your current location in the wayfinder first.";
      return;
    }
    const traversal = dfs(graph, selectedStart);
    byId("dfs-output").textContent = `DFS from ${formatName(selectedStart)}\n${traversal.map((id, index) => `${index + 1}. ${formatName(id)}`).join("\n")}\n${traversal.length} reachable location${traversal.length === 1 ? "" : "s"}.`;
  });
  byId("run-sort").addEventListener("click", () => {
    const key = byId("sort-key").value;
    const algorithm = byId("sort-algorithm").value;
    const sorted = algorithm === "merge" ? mergeSort(locations, key) : insertionSort(locations, key);
    renderSortedTable(sorted, key, algorithm);
  });
  byId("run-linear").addEventListener("click", () => runExactSearch("linear"));
  byId("run-binary").addEventListener("click", () => runExactSearch("binary"));

  renderCategoryLegend();
  renderQuickDestinations();
  renderTrailSelect();
  renderGraph();
}
