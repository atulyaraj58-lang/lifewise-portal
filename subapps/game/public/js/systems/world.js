/**
 * Module 3 — Physical World Design: Naya Nagar District, India + 10 Enterable Interiors
 */

import { buildBox, buildCylinder, buildPlane, buildSphere } from "../engine/geometry.js";
import { mat4TRS } from "../engine/math.js";

export function createWorldSystem(renderer, mats) {
  const meshes = {
    box: renderer.createMesh(buildBox(1, 1, 1, [0.25, 0.25])),
    unitBox: renderer.createMesh(buildBox(1, 1, 1, [1, 1])),
    signBox: renderer.createMesh(buildBox(1, 1, 1, [1, 1])),
    groundPlane: renderer.createMesh(buildPlane(340, 340, [26, 26])),
    roadH: renderer.createMesh(buildPlane(320, 12, [28, 1])),
    roadV: renderer.createMesh(buildPlane(12, 320, [1, 28])),
    sidewalk: renderer.createMesh(buildPlane(1, 1, [0.35, 0.35])),
    cylinder: renderer.createMesh(buildCylinder(0.5, 0.5, 1, 12)),
    sphere: renderer.createMesh(buildSphere(0.5, 10, 12)),
    floor16: renderer.createMesh(buildPlane(20, 16, [5, 4])),
  };

  // Sign textures
  const signs = {
    pg: mats.createSign("SHANTI RESIDENCY", "PG & Rental Flats", "#1f3a2e", "#f4f1ea", "#63b38d"),
    bank: mats.createSign("NATIONAL BANK OF INDIA", "Savings · FD · Loans · Locker", "#172d47", "#f4f1ea", "#d4a648"),
    atm: mats.createSign("24x7 ATM", "Cash & Balance", "#172d47", "#ffffff", "#63b38d"),
    mart: mats.createSign("APNA MART", "Fresh Groceries & Essentials", "#2d4c3e", "#f4f1ea", "#e29a48"),
    office: mats.createSign("APEX TECH PARK", "Corporate Offices & Careers", "#202730", "#f4f1ea", "#6c9ed1"),
    college: mats.createSign("NAYA NAGAR COLLEGE", "Library · Skills · Exams", "#462926", "#f4f1ea", "#d89c4a"),
    cafe: mats.createSign("FILTER KAAPI CO.", "Cafe & Business Hub", "#3d2c22", "#f4f1ea", "#c98552"),
    transit: mats.createSign("NAYA NAGAR TERMINAL", "Railway & Domestic Airport", "#1b2c3d", "#f4f1ea", "#78b5d6"),
    hospital: mats.createSign("CITY HOSPITAL", "Clinic · Emergency · Pharmacy", "#1c3f42", "#ffffff", "#df6a5e"),
    gym: mats.createSign("IRONPULSE GYM", "Fitness & Cardio", "#242428", "#f4f1ea", "#58a883"),
    property: mats.createSign("SHASTRI PROPERTIES", "Rentals & Home Buying", "#2c3442", "#f4f1ea", "#d4a648"),
    chai: mats.createSign("RAJU CHAI CORNER", "Hot Chai & Samosa ₹20", "#4d2f1c", "#f4f1ea", "#e5a952"),
  };

  const staticDrawables = [];
  const staticColliders = [];
  const outdoorInteractables = [];
  const streetlights = [];
  const trees = [];

  function addBox(x, y, z, w, h, d, mat, collidable = false, uvUnit = false) {
    staticDrawables.push({
      mesh: uvUnit ? meshes.unitBox : meshes.box,
      mat,
      model: mat4TRS([x, y + h / 2, z], 0, [w, h, d]),
    });
    if (collidable) {
      staticColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    }
  }

  function addBuilding({ id, name, zone, x, z, w, h, d, wallMat, trimMat, signMat, doorSide = "south", stories = 2 }) {
    // Main structure
    addBox(x, 0, z, w, h, d, wallMat, true, false);
    // Roof parapet & water tank (authentic Indian urban detail)
    addBox(x, h, z, w + 0.4, 0.55, d + 0.4, trimMat, false, false);
    addBox(x - w * 0.25, h + 0.55, z - d * 0.2, 1.8, 1.5, 1.8, mats.metalDark, false, true);

    // Architectural window bands (left/right bays on ground floor, wide bands upper floors)
    for (let fl = 0; fl < stories; fl++) {
      const wy = 2.0 + fl * 3.4;
      if (wy + 1.2 < h) {
        if (fl === 0) {
          const offsetW = w * 0.30;
          const winW = w * 0.24;
          addBox(x - offsetW, wy, z + d / 2 + 0.04, winW, 1.45, 0.08, mats.glass, false, true);
          addBox(x + offsetW, wy, z + d / 2 + 0.04, winW, 1.45, 0.08, mats.glass, false, true);
          addBox(x - offsetW, wy, z - d / 2 - 0.04, winW, 1.45, 0.08, mats.glass, false, true);
          addBox(x + offsetW, wy, z - d / 2 - 0.04, winW, 1.45, 0.08, mats.glass, false, true);
        } else {
          addBox(x, wy, z + d / 2 + 0.04, w * 0.72, 1.45, 0.08, mats.glass, false, true);
          addBox(x, wy, z - d / 2 - 0.04, w * 0.72, 1.45, 0.08, mats.glass, false, true);
        }
      }
    }

    // Entrance door, frame, canopy & signage
    const dz = doorSide === "south" ? z + d / 2 + 0.08 : z - d / 2 - 0.08;
    const doorOutZ = doorSide === "south" ? z + d / 2 + 1.8 : z - d / 2 - 1.8;
    addBox(x, 0, dz, 2.7, 2.85, 0.22, mats.metalDark, false, true);
    addBox(x, 0, dz + (doorSide === "south" ? 0.05 : -0.05), 2.3, 2.68, 0.22, mats.glass, false, true);
    addBox(x, 2.88, doorSide === "south" ? z + d / 2 + 0.9 : z - d / 2 - 0.9, 3.8, 0.22, 1.8, trimMat, false, true);
    staticDrawables.push({
      mesh: meshes.signBox,
      mat: signMat,
      model: mat4TRS([x, 4.15, doorSide === "south" ? z + d / 2 + 0.14 : z - d / 2 - 0.14], doorSide === "south" ? 0 : Math.PI, [5.4, 1.55, 0.14]),
    });

    outdoorInteractables.push({
      id: `enter_${id}`,
      type: "enter_building",
      buildingId: id,
      zoneLabel: zone,
      label: `ENTER — ${name.toUpperCase()}`,
      x,
      z: doorOutZ,
      radius: 2.8,
      exitPos: { x, z: doorOutZ + (doorSide === "south" ? 1.4 : -1.4) },
    });
  }

  // Ground Grass & Urban Blocks
  staticDrawables.push({
    mesh: meshes.groundPlane,
    mat: mats.grass,
    model: mat4TRS([0, -0.04, 0], 0, [1, 1, 1]),
    noShadow: true,
  });

  // Sidewalk Plazas under quadrants
  for (const [px, pz, pw, pd] of [
    [-34, -34, 42, 42],
    [34, -34, 42, 42],
    [-34, 34, 42, 42],
    [34, 34, 42, 42],
    [-82, -34, 36, 40],
    [-82, 34, 36, 40],
    [82, -34, 36, 40],
    [84, 36, 40, 40],
    [-36, -84, 36, 34],
    [36, -84, 36, 34],
    [-22, -22, 18, 18],
  ]) {
    addBox(px, -0.02, pz, pw, 0.14, pd, mats.pavement, false, false);
  }

  // Main Roads (Asphalt)
  for (const rz of [0, -58, 58]) {
    staticDrawables.push({
      mesh: meshes.roadH,
      mat: mats.asphalt,
      model: mat4TRS([0, 0.01, rz], 0, [1, 1, 1]),
      noShadow: true,
    });
    // Dashed centre lines
    for (let lx = -140; lx <= 140; lx += 8) {
      addBox(lx, 0.02, rz, 3.2, 0.02, 0.22, mats.whiteLine, false, true);
    }
  }
  for (const rx of [0, -58, 58]) {
    staticDrawables.push({
      mesh: meshes.roadV,
      mat: mats.asphalt,
      model: mat4TRS([rx, 0.01, 0], 0, [1, 1, 1]),
      noShadow: true,
    });
    for (let lz = -140; lz <= 140; lz += 8) {
      if (Math.abs(lz) < 8 || Math.abs(lz - 58) < 8 || Math.abs(lz + 58) < 8) continue;
      addBox(rx, 0.02, lz, 0.22, 0.02, 3.2, mats.whiteLine, false, true);
    }
  }

  // All 10 Purposeful District Buildings
  addBuilding({
    id: "pg_home", name: "Shanti Residency (PG & Flats)", zone: "Shanti Residency",
    x: -42, z: -38, w: 14, h: 11, d: 12,
    wallMat: mats.plasterCream, trimMat: mats.plasterTerracotta, signMat: signs.pg, doorSide: "south", stories: 3,
  });
  addBuilding({
    id: "bank", name: "National Bank of India", zone: "National Bank Branch",
    x: 34, z: -34, w: 16, h: 9, d: 12,
    wallMat: mats.plasterSlate, trimMat: mats.metalDark, signMat: signs.bank, doorSide: "south", stories: 2,
  });
  addBuilding({
    id: "mart", name: "Apna Mart Supermarket", zone: "Apna Mart",
    x: -34, z: 34, w: 16, h: 7.5, d: 12,
    wallMat: mats.plasterSand, trimMat: mats.plasterTerracotta, signMat: signs.mart, doorSide: "north", stories: 2,
  });
  addBuilding({
    id: "office", name: "Apex Tech Park", zone: "Apex Tech Office",
    x: 38, z: 36, w: 18, h: 16, d: 14,
    wallMat: mats.glass, trimMat: mats.metalDark, signMat: signs.office, doorSide: "north", stories: 4,
  });
  addBuilding({
    id: "college", name: "Naya Nagar College", zone: "Naya Nagar College",
    x: -82, z: 34, w: 18, h: 10.5, d: 14,
    wallMat: mats.brick, trimMat: mats.plasterCream, signMat: signs.college, doorSide: "north", stories: 3,
  });
  addBuilding({
    id: "cafe", name: "Filter Kaapi Co.", zone: "Filter Kaapi Co.",
    x: 82, z: -34, w: 14, h: 7, d: 12,
    wallMat: mats.brick, trimMat: mats.wood, signMat: signs.cafe, doorSide: "south", stories: 2,
  });
  addBuilding({
    id: "transit", name: "Naya Nagar Terminal", zone: "Railway & Airport Terminal",
    x: 84, z: 36, w: 22, h: 10, d: 14,
    wallMat: mats.plasterSlate, trimMat: mats.metalSilver, signMat: signs.transit, doorSide: "north", stories: 2,
  });
  addBuilding({
    id: "hospital", name: "City Hospital & Pharmacy", zone: "City Hospital",
    x: -82, z: -36, w: 16, h: 11, d: 14,
    wallMat: mats.plasterCream, trimMat: mats.plasterSlate, signMat: signs.hospital, doorSide: "south", stories: 3,
  });
  addBuilding({
    id: "gym", name: "IronPulse Gym", zone: "IronPulse Gym",
    x: -36, z: -84, w: 14, h: 7.5, d: 12,
    wallMat: mats.plasterSlate, trimMat: mats.metalDark, signMat: signs.gym, doorSide: "north", stories: 2,
  });
  addBuilding({
    id: "property", name: "Shastri Properties", zone: "Shastri Property Office",
    x: 36, z: -84, w: 14, h: 7.5, d: 12,
    wallMat: mats.plasterSand, trimMat: mats.plasterCream, signMat: signs.property, doorSide: "north", stories: 2,
  });

  // Outdoor 24x7 ATM Kiosk outside Bank
  addBox(22, 0, -24, 2.2, 2.6, 1.8, mats.metalDark, true, true);
  addBox(22, 1.2, -23.06, 1.1, 0.9, 0.1, mats.lampGlow, false, true);
  staticDrawables.push({
    mesh: meshes.signBox,
    mat: signs.atm,
    model: mat4TRS([22, 2.95, -23.02], 0, [2.1, 0.7, 0.1]),
  });
  outdoorInteractables.push({
    id: "atm_outdoor",
    type: "atm",
    label: "USE ATM — WITHDRAW / DEPOSIT / BALANCE",
    x: 22,
    z: -21.8,
    radius: 2.8,
  });

  // Raju Chai Corner Stall near Park
  addBox(-18, 0, -14, 3.0, 1.1, 1.8, mats.wood, true, true);
  addBox(-18, 2.3, -14, 3.4, 0.18, 2.2, mats.plasterTerracotta, false, true);
  staticDrawables.push({
    mesh: meshes.signBox,
    mat: signs.chai,
    model: mat4TRS([-18, 2.75, -13.0], 0, [3.0, 0.75, 0.1]),
  });
  outdoorInteractables.push({
    id: "chai_stall",
    type: "chai",
    label: "BUY CHAI & SNACKS (₹20)",
    x: -18,
    z: -12.0,
    radius: 2.6,
  });

  // Bus Stop Shelter
  addBox(-14, 0, 9.5, 4.4, 2.6, 1.8, mats.metalSilver, true, true);
  outdoorInteractables.push({
    id: "bus_stop",
    type: "bus_stop",
    label: "CITY BUS STOP — FAST COMMUTE (₹25)",
    x: -14,
    z: 7.4,
    radius: 2.8,
  });

  // Park Benches & Trees
  for (const [bx, bz] of [[-24, -18], [-15, -24]]) {
    addBox(bx, 0, bz, 2.0, 0.52, 0.65, mats.wood, true, true);
  }
  const treeCoords = [
    [-26, -26], [-12, -26], [-26, -12], [-10, -10],
    [-46, -18], [16, -22], [-22, 16], [22, 18],
    [-70, -18], [70, -18], [-70, 18], [70, 18],
  ];
  for (const [tx, tz] of treeCoords) {
    trees.push({ x: tx, z: tz, phase: Math.random() * 6.28 });
    staticColliders.push({ minX: tx - 0.5, maxX: tx + 0.5, minZ: tz - 0.5, maxZ: tz + 0.5 });
  }

  // Streetlights along main avenues
  for (const [lx, lz] of [
    [-12, -8], [14, -8], [-44, -8], [44, -8],
    [-12, 8], [14, 8], [-44, 8], [44, 8],
    [-8, -32], [-8, 32], [8, -32], [8, 32],
  ]) {
    addBox(lx, 0, lz, 0.22, 5.4, 0.22, mats.metalDark, true, true);
    addBox(lx, 5.4, lz, 0.65, 0.2, 0.45, mats.lampGlow, false, true);
    streetlights.push({ pos: [lx, 5.1, lz], color: [1.0, 0.85, 0.58] });
  }

  // Traffic Signals at central intersection
  const trafficState = { timer: 0, phase: "NS_GREEN" };
  const signalPositions = [
    [-7.5, -7.5],
    [7.5, 7.5],
  ];
  for (const [sx, sz] of signalPositions) {
    addBox(sx, 0, sz, 0.28, 4.4, 0.28, mats.metalDark, true, true);
  }

  // Moving Ambient City Traffic
  const vehicles = [
    { x: -60, z: -2.6, dir: [1, 0], yaw: Math.PI / 2, speed: 9.0, mat: mats.carWhite, scale: [1.85, 1.35, 4.1] },
    { x: 55, z: 2.6, dir: [-1, 0], yaw: -Math.PI / 2, speed: 8.5, mat: mats.carTaxi, scale: [1.85, 1.35, 4.0] },
    { x: 2.6, z: -70, dir: [0, 1], yaw: 0, speed: 8.0, mat: mats.carBlue, scale: [2.1, 2.2, 6.4] },
    { x: -2.6, z: 62, dir: [0, -1], yaw: Math.PI, speed: 9.5, mat: mats.carWhite, scale: [1.8, 1.3, 3.9] },
  ];

  // Player-owned / unlocked vehicles
  const playerVehicles = [
    { id: "scooter", name: "Commuter Scooter", x: -48, z: -28, yaw: 0, speed: 0, maxSpeed: 15, owned: true, mat: mats.carBlue, scale: [0.85, 0.95, 1.9] },
    { id: "hatchback", name: "City Hatchback Car", x: -51, z: -28, yaw: 0, speed: 0, maxSpeed: 22, owned: false, mat: mats.carWhite, scale: [1.85, 1.35, 4.1] },
  ];

  // Build Interior Layouts dynamically when entered
  const INTERIORS = {
    pg_home: {
      name: "Shanti Residency — Your Room",
      bounds: { minX: -7, maxX: 7, minZ: -6, maxZ: 6 },
      floorMat: mats.wood,
      wallMat: mats.plasterCream,
      spawn: { x: 0, z: 4.2, yaw: Math.PI },
      furniture: [
        { x: -4.2, y: 0, z: -3.2, w: 2.6, h: 0.65, d: 3.4, mat: mats.fabricNavy, collide: true }, // Bed
        { x: 3.8, y: 0, z: -3.5, w: 2.6, h: 0.85, d: 1.2, mat: mats.wood, collide: true }, // Study desk
        { x: 3.8, y: 0.85, z: -3.5, w: 0.6, h: 0.4, d: 0.4, mat: mats.metalDark, collide: false }, // Laptop
        { x: -4.5, y: 0, z: 2.4, w: 1.8, h: 0.9, d: 1.0, mat: mats.metalSilver, collide: true }, // Kitchen counter
        { x: 4.8, y: 0, z: 1.6, w: 1.2, h: 2.1, d: 1.8, mat: mats.wood, collide: true }, // Wardrobe
      ],
      interactables: [
        { id: "pg_bed", type: "sleep", label: "SLEEP / REST UNTIL MORNING", x: -3.5, z: -1.4, radius: 2.5 },
        { id: "pg_laptop", type: "laptop", label: "USE LAPTOP — STUDY / APPLY JOBS", x: 3.8, z: -2.0, radius: 2.4 },
        { id: "pg_cook", type: "cook", label: "COOK MEAL IN KITCHEN", x: -3.8, z: 1.5, radius: 2.4 },
        { id: "pg_wardrobe", type: "customise", label: "WARDROBE — CUSTOMISE APPEARANCE", x: 3.7, z: 1.6, radius: 2.4 },
        { id: "pg_exit", type: "exit_building", label: "EXIT TO STREET", x: 0, z: 5.2, radius: 2.3 },
      ],
    },
    bank: {
      name: "National Bank of India — Branch Interior",
      bounds: { minX: -9, maxX: 9, minZ: -7, maxZ: 7 },
      floorMat: mats.tile,
      wallMat: mats.plasterSlate,
      spawn: { x: 0, z: 5.2, yaw: Math.PI },
      furniture: [
        { x: 0, y: 0, z: -4.2, w: 10, h: 1.1, d: 1.2, mat: mats.wood, collide: true },
        { x: -5.5, y: 0, z: 1.0, w: 3.2, h: 0.55, d: 1.0, mat: mats.fabricNavy, collide: true },
        { x: 5.5, y: 0, z: 1.0, w: 3.2, h: 0.55, d: 1.0, mat: mats.fabricNavy, collide: true },
      ],
      interactables: [
        { id: "bank_counter", type: "bank_counter", label: "BANK COUNTER — FD / SIP / LOAN / ACCOUNT", x: 0, z: -2.5, radius: 3.0 },
        { id: "bank_exit", type: "exit_building", label: "EXIT BANK", x: 0, z: 6.2, radius: 2.3 },
      ],
    },
    mart: {
      name: "Apna Mart Supermarket",
      bounds: { minX: -9, maxX: 9, minZ: -7, maxZ: 7 },
      floorMat: mats.tile,
      wallMat: mats.plasterSand,
      spawn: { x: 0, z: 5.2, yaw: Math.PI },
      furniture: [
        { x: -4.5, y: 0, z: -2.2, w: 1.4, h: 1.8, d: 6.0, mat: mats.plasterTerracotta, collide: true },
        { x: 0.5, y: 0, z: -2.2, w: 1.4, h: 1.8, d: 6.0, mat: mats.fabricOlive, collide: true },
        { x: 5.8, y: 0, z: 1.0, w: 1.6, h: 1.0, d: 3.2, mat: mats.metalDark, collide: true },
      ],
      interactables: [
        { id: "mart_checkout", type: "shop", label: "SHOP GROCERIES, MEALS & ESSENTIALS", x: 4.5, z: 1.0, radius: 3.2 },
        { id: "mart_exit", type: "exit_building", label: "EXIT APNA MART", x: 0, z: 6.2, radius: 2.3 },
      ],
    },
    office: {
      name: "Apex Tech Corporate Office",
      bounds: { minX: -9, maxX: 9, minZ: -7, maxZ: 7 },
      floorMat: mats.tile,
      wallMat: mats.plasterCream,
      spawn: { x: 0, z: 5.2, yaw: Math.PI },
      furniture: [
        { x: -4.5, y: 0, z: -3.0, w: 4.0, h: 0.85, d: 1.4, mat: mats.wood, collide: true },
        { x: 4.5, y: 0, z: -3.0, w: 4.0, h: 0.85, d: 1.4, mat: mats.wood, collide: true },
        { x: 0, y: 0, z: 1.2, w: 3.4, h: 1.0, d: 1.1, mat: mats.metalDark, collide: true },
      ],
      interactables: [
        { id: "office_work", type: "work_office", label: "WORK SHIFT / INTERVIEW ROOM", x: -4.0, z: -1.4, radius: 3.2 },
        { id: "office_exit", type: "exit_building", label: "EXIT OFFICE", x: 0, z: 6.2, radius: 2.3 },
      ],
    },
    college: {
      name: "Naya Nagar College & Skill Library",
      bounds: { minX: -9, maxX: 9, minZ: -7, maxZ: 7 },
      floorMat: mats.wood,
      wallMat: mats.plasterCream,
      spawn: { x: 0, z: 5.2, yaw: Math.PI },
      furniture: [
        { x: -4.0, y: 0, z: -2.0, w: 4.4, h: 0.85, d: 1.8, mat: mats.wood, collide: true },
        { x: 4.0, y: 0, z: -2.0, w: 4.4, h: 0.85, d: 1.8, mat: mats.wood, collide: true },
      ],
      interactables: [
        { id: "college_study", type: "study_college", label: "ATTEND CLASS & SKILL LAB", x: 0, z: -1.0, radius: 3.4 },
        { id: "college_exit", type: "exit_building", label: "EXIT CAMPUS", x: 0, z: 6.2, radius: 2.3 },
      ],
    },
    cafe: {
      name: "Filter Kaapi Co. & Startup Hub",
      bounds: { minX: -8, maxX: 8, minZ: -6, maxZ: 6 },
      floorMat: mats.wood,
      wallMat: mats.brick,
      spawn: { x: 0, z: 4.5, yaw: Math.PI },
      furniture: [
        { x: -4.2, y: 0, z: -3.6, w: 5.0, h: 1.05, d: 1.2, mat: mats.wood, collide: true },
        { x: 3.6, y: 0, z: -1.5, w: 2.2, h: 0.8, d: 2.2, mat: mats.plasterTerracotta, collide: true },
      ],
      interactables: [
        { id: "cafe_order", type: "chai", label: "ORDER COFFEE / MEAL", x: -4.0, z: -2.0, radius: 2.8 },
        { id: "cafe_biz", type: "business_hub", label: "MANAGE YOUR BUSINESS VENTURE", x: 3.6, z: 0.4, radius: 2.8 },
        { id: "cafe_exit", type: "exit_building", label: "EXIT CAFE", x: 0, z: 5.3, radius: 2.3 },
      ],
    },
    transit: {
      name: "Naya Nagar Railway & Airport Terminal",
      bounds: { minX: -10, maxX: 10, minZ: -7, maxZ: 7 },
      floorMat: mats.tile,
      wallMat: mats.plasterSlate,
      spawn: { x: 0, z: 5.4, yaw: Math.PI },
      furniture: [
        { x: -5.5, y: 0, z: -3.6, w: 4.5, h: 1.1, d: 1.2, mat: mats.metalDark, collide: true },
        { x: 0.5, y: 0, z: -3.6, w: 2.2, h: 2.3, d: 1.0, mat: mats.metalSilver, collide: true },
        { x: 6.2, y: 0, z: -3.6, w: 4.0, h: 1.1, d: 1.2, mat: mats.fabricNavy, collide: true },
      ],
      interactables: [
        { id: "transit_checkin", type: "travel_terminal", label: "TRAVEL DESK — CHECK-IN, SECURITY & BOARDING", x: 0, z: -1.8, radius: 4.8 },
        { id: "transit_exit", type: "exit_building", label: "EXIT TERMINAL", x: 0, z: 6.2, radius: 2.3 },
      ],
    },
    hospital: {
      name: "City Hospital & Clinic",
      bounds: { minX: -8, maxX: 8, minZ: -6, maxZ: 6 },
      floorMat: mats.tile,
      wallMat: mats.plasterCream,
      spawn: { x: 0, z: 4.5, yaw: Math.PI },
      furniture: [
        { x: 0, y: 0, z: -3.5, w: 6.0, h: 1.0, d: 1.2, mat: mats.metalSilver, collide: true },
      ],
      interactables: [
        { id: "hosp_doc", type: "clinic", label: "DOCTOR CONSULTATION & HEALTH CHECKUP", x: 0, z: -1.8, radius: 3.2 },
        { id: "hosp_exit", type: "exit_building", label: "EXIT HOSPITAL", x: 0, z: 5.3, radius: 2.3 },
      ],
    },
    gym: {
      name: "IronPulse Fitness",
      bounds: { minX: -8, maxX: 8, minZ: -6, maxZ: 6 },
      floorMat: mats.asphalt,
      wallMat: mats.plasterSlate,
      spawn: { x: 0, z: 4.5, yaw: Math.PI },
      furniture: [
        { x: -3.8, y: 0, z: -2.2, w: 1.8, h: 1.1, d: 2.4, mat: mats.metalDark, collide: true },
        { x: 3.6, y: 0, z: -2.2, w: 2.4, h: 1.0, d: 1.4, mat: mats.metalDark, collide: true },
      ],
      interactables: [
        { id: "gym_workout", type: "workout", label: "WORKOUT — BOOST FITNESS & LOWER STRESS", x: 0, z: -1.4, radius: 3.8 },
        { id: "gym_exit", type: "exit_building", label: "EXIT GYM", x: 0, z: 5.3, radius: 2.3 },
      ],
    },
    property: {
      name: "Shastri Property Office",
      bounds: { minX: -8, maxX: 8, minZ: -6, maxZ: 6 },
      floorMat: mats.wood,
      wallMat: mats.plasterSand,
      spawn: { x: 0, z: 4.5, yaw: Math.PI },
      furniture: [
        { x: 0, y: 0, z: -2.5, w: 4.2, h: 0.9, d: 1.6, mat: mats.wood, collide: true },
      ],
      interactables: [
        { id: "prop_desk", type: "housing_office", label: "RENT / INSPECT / BUY PROPERTIES", x: 0, z: -0.9, radius: 3.0 },
        { id: "prop_exit", type: "exit_building", label: "EXIT OFFICE", x: 0, z: 5.3, radius: 2.3 },
      ],
    },
  };

  let activeInterior = null;
  let lastOutdoorExit = { x: -42, z: -26 };
  let interiorDrawables = [];
  let interiorColliders = [];

  function enterBuilding(buildingId, exitPos) {
    const def = INTERIORS[buildingId];
    if (!def) return null;
    activeInterior = { id: buildingId, ...def };
    if (exitPos) lastOutdoorExit = { ...exitPos };

    interiorDrawables = [];
    interiorColliders = [];
    const { minX, maxX, minZ, maxZ } = def.bounds;
    const w = maxX - minX, d = maxZ - minZ;

    // Floor & ceiling
    interiorDrawables.push({
      mesh: meshes.floor16,
      mat: def.floorMat,
      model: mat4TRS([0, 0, 0], 0, [w / 20, 1, d / 16]),
      noShadow: true,
    });
    // Walls
    const addWall = (wx, wz, ww, wd) => {
      interiorDrawables.push({
        mesh: meshes.box,
        mat: def.wallMat,
        model: mat4TRS([wx, 2.0, wz], 0, [ww, 4.0, wd]),
      });
    };
    addWall(0, minZ, w, 0.3);
    addWall(0, maxZ, w, 0.3);
    addWall(minX, 0, 0.3, d);
    addWall(maxX, 0, 0.3, d);
    // Exit door marker
    interiorDrawables.push({
      mesh: meshes.unitBox,
      mat: mats.glass,
      model: mat4TRS([0, 1.35, maxZ - 0.16], 0, [2.4, 2.7, 0.15]),
    });

    for (const f of def.furniture) {
      interiorDrawables.push({
        mesh: meshes.unitBox,
        mat: f.mat,
        model: mat4TRS([f.x, f.y + f.h / 2, f.z], 0, [f.w, f.h, f.d]),
      });
      if (f.collide) {
        interiorColliders.push({
          minX: f.x - f.w / 2, maxX: f.x + f.w / 2,
          minZ: f.z - f.d / 2, maxZ: f.z + f.d / 2,
        });
      }
    }

    return def.spawn;
  }

  function exitBuilding() {
    activeInterior = null;
    interiorDrawables = [];
    interiorColliders = [];
    return lastOutdoorExit;
  }

  function update(dtSec) {
    trafficState.timer += dtSec;
    const cyc = trafficState.timer % 24;
    trafficState.phase = cyc < 10 ? "NS_GREEN" : cyc < 12 ? "AMBER" : cyc < 22 ? "EW_GREEN" : "AMBER";

    for (const v of vehicles) {
      let stopped = false;
      const nearCross = Math.abs(v.x) < 12 && Math.abs(v.z) < 12;
      if (nearCross) {
        if (Math.abs(v.dir[0]) > 0 && trafficState.phase !== "EW_GREEN") stopped = true;
        if (Math.abs(v.dir[1]) > 0 && trafficState.phase !== "NS_GREEN") stopped = true;
      }
      if (!stopped) {
        v.x += v.dir[0] * v.speed * dtSec;
        v.z += v.dir[1] * v.speed * dtSec;
      }
      if (v.x > 150) v.x = -150;
      if (v.x < -150) v.x = 150;
      if (v.z > 150) v.z = -150;
      if (v.z < -150) v.z = 150;
    }
  }

  function appendVehicleMesh(drawables, v, lampGlow) {
    const [w, h, l] = v.scale;
    const sinY = Math.sin(v.yaw), cosY = Math.cos(v.yaw);
    if (v.id === "scooter") {
      // Two-wheeler silhouette
      drawables.push({
        mesh: meshes.unitBox,
        mat: v.mat,
        model: mat4TRS([v.x, 0.56, v.z], v.yaw, [0.42, 0.34, 1.45]),
      });
      drawables.push({
        mesh: meshes.unitBox,
        mat: mats.metalDark,
        model: mat4TRS([v.x + sinY * 0.55, 0.95, v.z + cosY * 0.55], v.yaw, [0.58, 0.42, 0.14]),
      });
      for (const sz of [-0.55, 0.55]) {
        drawables.push({
          mesh: meshes.cylinder,
          mat: mats.metalDark,
          model: mat4TRS([v.x + sz * sinY, 0.26, v.z + sz * cosY], v.yaw, [0.5, 0.18, 0.5], 0, Math.PI / 2),
        });
      }
      return;
    }

    // 4-wheeler sedan / bus silhouette
    drawables.push({
      mesh: meshes.unitBox,
      mat: v.mat,
      model: mat4TRS([v.x, h * 0.38 + 0.22, v.z], v.yaw, [w, h * 0.48, l]),
    });
    drawables.push({
      mesh: meshes.unitBox,
      mat: mats.glass,
      model: mat4TRS([v.x - sinY * 0.18, h * 0.78 + 0.22, v.z - cosY * 0.18], v.yaw, [w * 0.84, h * 0.36, l * 0.52]),
    });
    for (const sx of [-w * 0.45, w * 0.45]) {
      for (const sz of [-l * 0.33, l * 0.33]) {
        drawables.push({
          mesh: meshes.cylinder,
          mat: mats.metalDark,
          model: mat4TRS([v.x + sx * cosY + sz * sinY, 0.28, v.z - sx * sinY + sz * cosY], v.yaw, [0.56, 0.24, 0.56], 0, Math.PI / 2),
        });
      }
    }
    if (lampGlow > 0.2) {
      drawables.push({
        mesh: meshes.unitBox,
        mat: mats.lampGlow,
        model: mat4TRS([v.x + sinY * (l * 0.51), 0.55, v.z + cosY * (l * 0.51)], v.yaw, [w * 0.72, 0.16, 0.08]),
      });
    }
  }

  function getRenderList(playerPos, lampGlow, timeSec) {
    if (activeInterior) {
      return {
        drawables: [...interiorDrawables],
        pointLights: [{ pos: [0, 3.6, 0], color: [1.0, 0.94, 0.84] }],
      };
    }

    const drawables = [...staticDrawables];

    // Swaying trees
    for (const tr of trees) {
      const sway = Math.sin(timeSec * 1.4 + tr.phase) * 0.04;
      drawables.push({
        mesh: meshes.cylinder,
        mat: mats.bark,
        model: mat4TRS([tr.x, 1.5, tr.z], 0, [0.42, 3.0, 0.42]),
      });
      drawables.push({
        mesh: meshes.sphere,
        mat: mats.foliage,
        model: mat4TRS([tr.x + sway * 1.4, 3.8, tr.z], 0, [3.2, 2.7, 3.2], sway, 0),
      });
    }

    // Vehicles
    for (const v of vehicles) appendVehicleMesh(drawables, v, lampGlow);
    for (const pv of playerVehicles) {
      if (pv.owned) appendVehicleMesh(drawables, pv, lampGlow);
    }

    // Nearest 6 streetlights at evening/night
    let pointLights = [];
    if (lampGlow > 0.1) {
      pointLights = streetlights
        .map((sl) => ({
          ...sl,
          dist: Math.hypot(sl.pos[0] - playerPos.x, sl.pos[2] - playerPos.z),
          color: sl.color.map((c) => c * lampGlow * 1.3),
        }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 6);
    }

    return { drawables, pointLights };
  }

  function getZoneLabel(pos) {
    if (activeInterior) return activeInterior.name;
    if (pos.x < 0 && pos.z < 0) return "North-West · Residential Enclave";
    if (pos.x >= 0 && pos.z < 0) return "North-East · Bank & Commercial";
    if (pos.x < 0 && pos.z >= 0) return "South-West · College & Mart";
    return "South-East · Tech Park & Terminal";
  }

  return {
    meshes,
    get activeInterior() {
      return activeInterior;
    },
    enterBuilding,
    exitBuilding,
    update,
    getRenderList,
    getActiveColliders: () => (activeInterior ? interiorColliders : staticColliders),
    getActiveInteractables: (playerDriving) => {
      if (activeInterior) return activeInterior.interactables;
      const list = [...outdoorInteractables];
      if (!playerDriving) {
        for (const pv of playerVehicles) {
          if (pv.owned) {
            list.push({
              id: `drive_${pv.id}`,
              type: "vehicle",
              vehicleId: pv.id,
              label: `DRIVE — ${pv.name.toUpperCase()}`,
              x: pv.x,
              z: pv.z,
              radius: 3.0,
            });
          }
        }
      }
      return list;
    },
    getPlayerVehicle: (id) => playerVehicles.find((v) => v.id === id),
    unlockHatchback: () => {
      const car = playerVehicles.find((v) => v.id === "hatchback");
      if (car) car.owned = true;
    },
    getPlayerVehiclesState: () => playerVehicles.map((v) => ({ id: v.id, x: v.x, z: v.z, yaw: v.yaw, owned: v.owned })),
    restorePlayerVehiclesState: (arr) => {
      if (!Array.isArray(arr)) return;
      for (const s of arr) {
        const target = playerVehicles.find((v) => v.id === s.id);
        if (target) {
          target.x = s.x; target.z = s.z; target.yaw = s.yaw; target.owned = Boolean(s.owned);
        }
      }
    },
    getZoneLabel,
    getTrafficPhase: () => trafficState.phase,
    landmarks: [
      { name: "Shanti Residency (Home)", x: -42, z: -26, color: "#56a887" },
      { name: "National Bank & ATM", x: 26, z: -22, color: "#d4a648" },
      { name: "Apna Mart", x: -34, z: 24, color: "#e29a48" },
      { name: "Apex Tech Office", x: 38, z: 24, color: "#6c9ed1" },
      { name: "College & Library", x: -82, z: 22, color: "#d89c4a" },
      { name: "Filter Kaapi Co.", x: 82, z: -24, color: "#c98552" },
      { name: "Railway & Airport", x: 84, z: 24, color: "#78b5d6" },
      { name: "City Hospital", x: -82, z: -24, color: "#df6a5e" },
      { name: "IronPulse Gym", x: -36, z: -72, color: "#58a883" },
      { name: "Shastri Properties", x: 36, z: -72, color: "#d4a648" },
    ],
  };
}
