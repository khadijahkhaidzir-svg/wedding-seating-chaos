/* Location records mirror locations.csv; trails remain from the supplied trail data. */
const VENUE_DATA = {
  locations: [
    { location_id: "L01", name: "Main Entrance", type: "entrance", elevation: 100, risk_level: 1, supplies: 10, image_path: "assets/locations/L01-main-entrance.svg" },
    { location_id: "L02", name: "Guest Registration", type: "reception", elevation: 150, risk_level: 2, supplies: 8, image_path: "assets/locations/L02-guest-registration.svg" },
    { location_id: "L03", name: "Emergency Exit A", type: "exit", elevation: 200, risk_level: 2, supplies: 5, image_path: "assets/locations/L03-emergency-exit-a.svg" },
    { location_id: "L04", name: "Main Lobby", type: "lobby", elevation: 220, risk_level: 3, supplies: 6, image_path: "assets/locations/L04-main-lobby.svg" },
    { location_id: "L05", name: "Reception Area", type: "reception", elevation: 180, risk_level: 1, supplies: 12, image_path: "assets/locations/L05-reception-area.svg" },
    { location_id: "L06", name: "Dining Area", type: "dining", elevation: 310, risk_level: 3, supplies: 4, image_path: "assets/locations/L06-dining-area.svg" },
    { location_id: "L07", name: "Bridal Preparation Room", type: "preparation", elevation: 260, risk_level: 2, supplies: 9, image_path: "assets/locations/L07-bridal-preparation-room.svg" },
    { location_id: "L08", name: "Wedding Hall", type: "hall", elevation: 290, risk_level: 2, supplies: 15, image_path: "assets/locations/L08-wedding-hall.svg" },
    { location_id: "L09", name: "Guest Table Area", type: "dining", elevation: 330, risk_level: 4, supplies: 3, image_path: "assets/locations/L09-guest-table-area.svg" },
    { location_id: "L10", name: "Main Kitchen", type: "kitchen", elevation: 380, risk_level: 4, supplies: 2, image_path: "assets/locations/L10-main-kitchen.svg" },
    { location_id: "L11", name: "Service Corridor", type: "corridor", elevation: 400, risk_level: 4, supplies: 5, image_path: "assets/locations/L11-service-corridor.svg" },
    { location_id: "L12", name: "Groom Preparation Room", type: "preparation", elevation: 540, risk_level: 2, supplies: 14, image_path: "assets/locations/L12-groom-preparation-room.svg" },
    { location_id: "L13", name: "Catering Storage", type: "storage", elevation: 430, risk_level: 3, supplies: 7, image_path: "assets/locations/L13-catering-storage.svg" },
    { location_id: "L14", name: "Emergency Exit B", type: "exit", elevation: 460, risk_level: 2, supplies: 11, image_path: "assets/locations/L14-emergency-exit-b.svg" },
    { location_id: "L15", name: "Storage Room", type: "storage", elevation: 500, risk_level: 5, supplies: 1, image_path: "assets/locations/L15-storage-room.svg" }
  ],
  trails: [
    { source: "L01", destination: "L02", distance: 2.5, travel_time: 35, danger_score: 2, status: "open" },
    { source: "L01", destination: "L04", distance: 4, travel_time: 55, danger_score: 3, status: "open" },
    { source: "L02", destination: "L03", distance: 3, travel_time: 40, danger_score: 2, status: "open" },
    { source: "L02", destination: "L05", distance: 3.5, travel_time: 50, danger_score: 1, status: "open" },
    { source: "L03", destination: "L06", distance: 2.8, travel_time: 42, danger_score: 3, status: "open" },
    { source: "L03", destination: "L07", distance: 3.2, travel_time: 45, danger_score: 2, status: "open" },
    { source: "L04", destination: "L05", distance: 2, travel_time: 28, danger_score: 1, status: "open" },
    { source: "L04", destination: "L08", distance: 3.6, travel_time: 52, danger_score: 3, status: "open" },
    { source: "L05", destination: "L08", distance: 2.4, travel_time: 34, danger_score: 2, status: "open" },
    { source: "L06", destination: "L10", distance: 3.1, travel_time: 48, danger_score: 4, status: "open" },
    { source: "L06", destination: "L09", distance: 4.2, travel_time: 60, danger_score: 3, status: "open" },
    { source: "L07", destination: "L08", distance: 2.7, travel_time: 38, danger_score: 2, status: "open" },
    { source: "L07", destination: "L12", distance: 3.9, travel_time: 56, danger_score: 2, status: "open" },
    { source: "L08", destination: "L09", distance: 3.3, travel_time: 47, danger_score: 3, status: "open" },
    { source: "L08", destination: "L12", distance: 2.9, travel_time: 41, danger_score: 2, status: "open" },
    { source: "L09", destination: "L12", distance: 2.2, travel_time: 30, danger_score: 2, status: "open" },
    { source: "L09", destination: "L14", distance: 3.4, travel_time: 50, danger_score: 3, status: "open" },
    { source: "L10", destination: "L13", distance: 2.6, travel_time: 39, danger_score: 3, status: "open" },
    { source: "L10", destination: "L11", distance: 3, travel_time: 45, danger_score: 4, status: "open" },
    { source: "L11", destination: "L13", distance: 2.1, travel_time: 32, danger_score: 3, status: "open" },
    { source: "L11", destination: "L04", distance: 4.5, travel_time: 65, danger_score: 4, status: "open" },
    { source: "L12", destination: "L14", distance: 2.8, travel_time: 40, danger_score: 2, status: "open" },
    { source: "L13", destination: "L14", distance: 1.9, travel_time: 25, danger_score: 5, status: "closed" },
    { source: "L05", destination: "L07", distance: 3.8, travel_time: 54, danger_score: 2, status: "open" }
  ]
};

if (typeof window !== "undefined") window.VENUE_DATA = VENUE_DATA;
if (typeof module !== "undefined" && module.exports) module.exports = VENUE_DATA;
