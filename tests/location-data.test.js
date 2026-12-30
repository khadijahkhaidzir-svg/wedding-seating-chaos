const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const data = require("../data.js");
const {
  binarySearch, bfsShortestPath, buildGraph, dfs, dijkstra,
  estimateTravelTimeSeconds, formatWalkingTime, pathCost,
  insertionSort, linearSearch, mergeSort, searchLocations
} = require("../script.js");

const projectRoot = path.join(__dirname, "..");
const csvRows = fs.readFileSync(path.join(projectRoot, "locations.csv"), "utf8")
  .trim().split(/\r?\n/).map(row => row.split(","));
const [headers, ...records] = csvRows;

test("dashboard location records exactly match the supplied CSV fields", () => {
  const expectedLocations = records.map(values => Object.fromEntries(
    headers.map((header, index) => [
      header,
      ["elevation", "risk_level", "supplies"].includes(header) ? Number(values[index]) : values[index]
    ])
  ));
  const actualLocations = data.locations.map(({ image_path, ...location }) => location);
  assert.deepEqual(actualLocations, expectedLocations);
});

test("each location has a distinct, existing illustrative image", () => {
  const imagePaths = data.locations.map(location => location.image_path);
  assert.equal(new Set(imagePaths).size, data.locations.length);
  for (const imagePath of imagePaths) {
    const filePath = path.join(projectRoot, imagePath);
    assert.ok(fs.existsSync(filePath), `Missing location image: ${imagePath}`);
    const svg = fs.readFileSync(filePath, "utf8");
    assert.match(svg, /<svg\b/);
    assert.match(svg, /<desc>.*illustrated and not a photograph\.<\/desc>/);
    assert.ok(fs.statSync(filePath).size < 20_000, `Location image is not optimized: ${imagePath}`);
  }
});

test("search and route algorithms use the updated locations", () => {
  assert.deepEqual(searchLocations("L03", data.locations).map(location => location.name), ["Emergency Exit A"]);
  assert.deepEqual(searchLocations("preparation", data.locations).map(location => location.location_id), ["L07", "L12"]);
  assert.deepEqual(searchLocations("Wedding Hall", data.locations).map(location => location.location_id), ["L08"]);
  const lobbyMatches = searchLocations("Main Lobby", data.locations).map(location => location.location_id);
  assert.equal(lobbyMatches[0], "L04");
  assert.ok(!lobbyMatches.includes("L03"));

  const graph = buildGraph(data.locations, data.trails);
  assert.equal(Object.keys(graph).length, 15);
  assert.ok(dijkstra(graph, "L01", "L08").path.length > 0);
});

test("existing graph, sort, and exact-search algorithms remain available", () => {
  const graph = buildGraph(data.locations, data.trails);
  const bfsPath = bfsShortestPath(graph, "L01", "L08");
  const dijkstraPath = dijkstra(graph, "L01", "L08").path;
  assert.deepEqual(bfsPath[0], "L01");
  assert.equal(bfsPath.at(-1), "L08");
  assert.deepEqual(dijkstraPath[0], "L01");
  assert.equal(dijkstraPath.at(-1), "L08");
  assert.ok(dfs(graph, "L01").includes("L08"));

  const insertionSorted = insertionSort(data.locations, "name").map(location => location.location_id);
  const mergeSorted = mergeSort(data.locations, "name").map(location => location.location_id);
  assert.deepEqual(insertionSorted, mergeSorted);
  assert.deepEqual(linearSearch(data.locations, "name", "Wedding Hall").map(location => location.location_id), ["L08"]);
  assert.deepEqual(binarySearch(mergeSort(data.locations, "name"), "name", "Wedding Hall").map(location => location.location_id), ["L08"]);
});

test("walking time is derived from metre distances and displayed in seconds", () => {
  assert.equal(estimateTravelTimeSeconds(12.1), 12.1 / 0.6);
  assert.equal(formatWalkingTime(12.1 / 0.6), "20 sec");
  assert.equal(formatWalkingTime(59), "59 sec");
  assert.equal(formatWalkingTime(60), "1 min 0 sec");
  assert.equal(formatWalkingTime(100 / 0.6), "2 min 47 sec");

  const locations = ["A", "B", "C"].map(location_id => ({ location_id }));
  const trails = [
    { source: "A", destination: "B", distance: 40, travel_time: 999, danger_score: 1, status: "open" },
    { source: "B", destination: "C", distance: 60, travel_time: 999, danger_score: 1, status: "open" }
  ];
  const graph = buildGraph(locations, trails);
  const route = dijkstra(graph, "A", "C", "travel_time");
  assert.deepEqual(route.path, ["A", "B", "C"]);
  assert.equal(route.cost, 100 / 0.6);
  assert.equal(pathCost(graph, route.path, "travel_time"), 100 / 0.6);
  assert.equal(formatWalkingTime(pathCost(graph, route.path, "travel_time")), "2 min 47 sec");
  assert.deepEqual(trails.map(trail => trail.distance), [40, 60]);
});

test("all dashboard graph edge times use the supplied metre distance", () => {
  const graph = buildGraph(data.locations, data.trails);
  for (const trail of data.trails.filter(item => item.status === "open")) {
    assert.equal(
      graph[trail.source][trail.destination].travel_time,
      Number(trail.distance) / 0.6,
      `${trail.source} - ${trail.destination}`
    );
  }

  const shortRoute = dijkstra(graph, "L01", "L02").path;
  assert.equal(pathCost(graph, shortRoute, "distance"), 2.5);
  assert.equal(formatWalkingTime(pathCost(graph, shortRoute, "travel_time")), "4 sec");

  const hallRoute = dijkstra(graph, "L01", "L08").path;
  assert.equal(pathCost(graph, hallRoute, "distance"), 7.6);
  assert.equal(formatWalkingTime(pathCost(graph, hallRoute, "travel_time")), "13 sec");

  const exitRoute = bfsShortestPath(graph, "L01", "L14");
  assert.equal(formatWalkingTime(pathCost(graph, exitRoute, "travel_time")), "24 sec");
});
