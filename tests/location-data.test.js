const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const data = require("../data.js");
const {
  binarySearch, bfsShortestPath, buildGraph, dfs, dijkstra,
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
