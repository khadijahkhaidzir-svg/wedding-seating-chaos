# Venue Rescue — Wedding Seating Chaos

A static, responsive venue navigation dashboard built from the supplied Python
project and its `locations.csv` / `trails.csv`. `locations.csv` is the current
source of truth for every displayed location. It runs locally or on GitHub
Pages without a backend, API key, package install, or build step.

## Run it

Open `index.html` in a modern browser. For a local HTTP server, run
`python -m http.server` in this folder and visit `http://localhost:8000`.
Publish the project folder, including `assets/locations/`, to host it on
GitHub Pages; all image URLs are relative.

## Preserving the supplied project

`data.js` is a typed, browser-ready copy of `locations.csv` and retains the
supplied trail records:

- 15 locations and all 24 declared trails are retained, including isolated
  location L15 and the originally closed L13–L14 trail.
- Trail distances, legacy `travel_time` source values, danger scores, and
  statuses are unchanged. The dashboard does not use the legacy time values:
  graph edge times are derived from distance in metres at 0.6 metres per
  second, then summed in seconds for each route.
- Trail distance values are displayed as meters exactly as recorded (for
  example, a route may show 8.3 m); values are not converted or multiplied.
- Walking estimates display seconds below one minute and minutes plus seconds
  otherwise; no metre-to-kilometre conversion is applied.
- No locations, connections, or weights are added. The supplied graph module's
  undirected adjacency-list representation and open-trails-only rule are
  reproduced in `buildGraph`.
- DFS, BFS, Dijkstra, path-cost, insertion sort, merge sort, linear search, and
  binary search in `script.js` follow the corresponding supplied Python
  implementations. Dijkstra uses the same three criteria and a binary
  min-heap. The venue map is a floor-plan-inspired illustration, not a
  measured architectural plan.
- Every CSV location has an individual, locally stored vector illustration.
  Illustrations are explicitly labeled as artwork, not real venue photographs.
- The schematic floor plan groups the supplied locations into guest/reception,
  wedding/seating, preparation, kitchen/catering, and perimeter exit areas.
  Group labels do not add locations or categories; every connection still comes
  from the supplied trails.
- Map markers are category-coded and open location details. The image panel
  sits beside the map on desktop and below it on mobile; route endpoints and
  selected paths are highlighted, with a clear-route control.

The updated location CSV does not contain a restroom/washroom location, so the
dashboard does not invent one. The supplied dataset also uses a numeric
`supplies` column, which is preserved.

## Features

- Partial and case-insensitive place/ID search, keyword aliases, and bounded
  edit-distance typo suggestions. Suggestions must be explicitly selected;
  an uncertain fuzzy result is never selected automatically.
- Searchable start and destination selection, quick destinations, and
  guest-friendly route steps.
- BFS fewest-connections and Dijkstra route comparison, route length, estimated
  walking time, connection count, and an interactive SVG graph.
- Live trail opening/closing, graph rebuild, route recalculation, and reset to
  the supplied statuses. Closed edges are visible and excluded from routing.
- An illustrated venue floor plan sits behind the interactive trail network.
  Trails come from the supplied trail data; the floor plan is decorative.
- DFS traversal, insertion/merge sort demonstrations, and exact
  linear/binary-search demonstrations.

The project brief describes the assessed submission as a Python console
application, while this browser dashboard is an additional interface. Keep the
original Python modules intact if they are required for the course checker.
Record this AI-assisted adaptation in the team's `expedition_log.md`, as the
project brief requires.

Run the focused location-data checks with `node --test tests/location-data.test.js`.
