"""Deterministic 3D voxel world blueprints and RLE serializer for BlockCity Arcade."""

from __future__ import annotations

import random
from typing import Dict, List, Tuple

# Block IDs (kept in sync with client/voxel-engine.js)
AIR = 0
GRASS = 1
DIRT = 2
STONE = 3
BRICK_ROAD = 4
WOOD_LOG = 5
LEAVES = 6
PLANKS = 7
RED_BRICK = 8
GOLD = 9
CYAN_GLOW = 10
MAGENTA_GLOW = 11
EMERALD = 12
PURPLE_WOOL = 13
BLUE_WOOL = 14
TNT_RED = 15
LAVA = 16
WATER = 17
SNOW = 18
SANDSTONE = 19
LAMP = 20

SOLID_EXCLUDED = {AIR, WATER, LAVA}


class VoxelGrid:
    """Compact flat bytearray voxel grid with RLE compression."""

    def __init__(self, w: int, h: int, d: int, fill: int = AIR) -> None:
        self.w = w
        self.h = h
        self.d = d
        self.blocks = bytearray([fill] * (w * h * d))

    def idx(self, x: int, y: int, z: int) -> int:
        return (y * self.d + z) * self.w + x

    def in_bounds(self, x: int, y: int, z: int) -> bool:
        return 0 <= x < self.w and 0 <= y < self.h and 0 <= z < self.d

    def get(self, x: int, y: int, z: int) -> int:
        if not self.in_bounds(x, y, z):
            return AIR
        return self.blocks[self.idx(x, y, z)]

    def set(self, x: int, y: int, z: int, block_id: int) -> bool:
        if not self.in_bounds(x, y, z):
            return False
        self.blocks[self.idx(x, y, z)] = block_id & 0xFF
        return True

    def fill_box(
        self, x0: int, y0: int, z0: int, x1: int, y1: int, z1: int, block_id: int
    ) -> None:
        for y in range(max(0, y0), min(self.h - 1, y1) + 1):
            for z in range(max(0, z0), min(self.d - 1, z1) + 1):
                for x in range(max(0, x0), min(self.w - 1, x1) + 1):
                    self.blocks[self.idx(x, y, z)] = block_id & 0xFF

    def to_rle(self) -> List[int]:
        """Run-length encode flat block buffer as [blockId, count, ...]."""
        rle: List[int] = []
        data = self.blocks
        if not data:
            return rle
        prev = data[0]
        count = 1
        for b in data[1:]:
            if b == prev:
                count += 1
            else:
                rle.append(prev)
                rle.append(count)
                prev = b
                count = 1
        rle.append(prev)
        rle.append(count)
        return rle

    def serialize(self) -> Dict[str, object]:
        return {
            "w": self.w,
            "h": self.h,
            "d": self.d,
            "rle": self.to_rle(),
        }


def _place_tree(grid: VoxelGrid, x: int, y: int, z: int) -> None:
    for dy in range(4):
        grid.set(x, y + dy, z, WOOD_LOG)
    for dy in (3, 4):
        r = 2 if dy == 3 else 1
        for dz in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if abs(dx) == 2 and abs(dz) == 2:
                    continue
                if dx == 0 and dz == 0 and dy == 3:
                    continue
                grid.set(x + dx, y + dy, z + dz, LEAVES)
    grid.set(x, y + 5, z, LEAVES)


def _place_portal_pavilion(
    grid: VoxelGrid,
    cx: int,
    base_y: int,
    cz: int,
    pillar_block: int,
    roof_block: int,
    pad_block: int,
    facing: str,
) -> None:
    """Builds a 7x6x7 open-sided game building with a glowing portal pad."""
    # Floor & glowing portal pad
    grid.fill_box(cx - 3, base_y, cz - 3, cx + 3, base_y, cz + 3, BRICK_ROAD)
    grid.fill_box(cx - 1, base_y, cz - 1, cx + 1, base_y, cz + 1, pad_block)
    # Four corner pillars
    for dx in (-3, 3):
        for dz in (-3, 3):
            grid.fill_box(cx + dx, base_y + 1, cz + dz, cx + dx, base_y + 4, cz + dz, pillar_block)
    # Back wall (opposite entrance) for visual silhouette
    if facing == "south":  # entrance faces south (+z), back wall at -z
        grid.fill_box(cx - 2, base_y + 1, cz - 3, cx + 2, base_y + 4, cz - 3, roof_block)
    elif facing == "north":
        grid.fill_box(cx - 2, base_y + 1, cz + 3, cx + 2, base_y + 4, cz + 3, roof_block)
    elif facing == "west":
        grid.fill_box(cx + 3, base_y + 1, cz - 2, cx + 3, base_y + 4, cz + 2, roof_block)
    elif facing == "east":
        grid.fill_box(cx - 3, base_y + 1, cz - 2, cx - 3, base_y + 4, cz + 2, roof_block)

    # Stepped voxel roof + beacon top
    grid.fill_box(cx - 3, base_y + 5, cz - 3, cx + 3, base_y + 5, cz + 3, roof_block)
    grid.fill_box(cx - 2, base_y + 6, cz - 2, cx + 2, base_y + 6, cz + 2, pillar_block)
    grid.set(cx, base_y + 7, cz, pad_block)
    grid.set(cx, base_y + 8, cz, LAMP)


CITY_PORTALS = [
    {
        "id": "sandbox",
        "gameType": "sandbox",
        "name": "Sandbox Island",
        "subtitle": "Build & Break Blocks Together",
        "x": 24.0,
        "y": 3.0,
        "z": 9.0,
        "radius": 2.6,
        "color": "#22d3ee",
    },
    {
        "id": "spleef",
        "gameType": "spleef",
        "name": "Block Spleef",
        "subtitle": "Break Floors Under Friends",
        "x": 39.0,
        "y": 3.0,
        "z": 24.0,
        "radius": 2.6,
        "color": "#f59e0b",
    },
    {
        "id": "bomb_tag",
        "gameType": "bomb_tag",
        "name": "TNT Bomb Tag",
        "subtitle": "Pass The Ticking Bomb!",
        "x": 24.0,
        "y": 3.0,
        "z": 39.0,
        "radius": 2.6,
        "color": "#ec4899",
    },
    {
        "id": "block_drop",
        "gameType": "block_drop",
        "name": "Color Block Drop",
        "subtitle": "Stand On Target Color!",
        "x": 9.0,
        "y": 3.0,
        "z": 24.0,
        "radius": 2.6,
        "color": "#34d399",
    },
]

HAT_SHOP_ZONE = {
    "id": "hat_shop",
    "name": "Voxel Hat Shop",
    "x": 24.0,
    "y": 3.0,
    "z": 20.0,
    "radius": 2.3,
}


def build_hub_city() -> Tuple[VoxelGrid, Dict[str, object]]:
    """Builds the 48x18x48 BlockCity Hub Plaza with 4 game buildings & central fountain."""
    w, h, d = 48, 18, 48
    g = VoxelGrid(w, h, d, AIR)

    # Bedrock/dirt & grass base
    g.fill_box(0, 0, 0, w - 1, 1, d - 1, DIRT)
    g.fill_box(0, 2, 0, w - 1, 2, d - 1, GRASS)

    # Perimeter low stone wall with corner lamps
    for x in range(w):
        g.set(x, 3, 0, STONE)
        g.set(x, 3, d - 1, STONE)
    for z in range(d):
        g.set(0, 3, z, STONE)
        g.set(w - 1, 3, z, STONE)
    for cx, cz in ((1, 1), (w - 2, 1), (1, d - 2), (w - 2, d - 2)):
        g.fill_box(cx, 3, cz, cx, 5, cz, WOOD_LOG)
        g.set(cx, 6, cz, LAMP)

    # Main cross-roads & central plaza
    g.fill_box(22, 2, 4, 26, 2, d - 5, BRICK_ROAD)
    g.fill_box(4, 2, 22, w - 5, 2, 26, BRICK_ROAD)
    g.fill_box(18, 2, 18, 30, 2, 30, BRICK_ROAD)
    g.fill_box(21, 2, 21, 27, 2, 27, SANDSTONE)

    # Central fountain (centered at x=24, z=24)
    g.fill_box(22, 3, 22, 26, 3, 26, STONE)
    g.fill_box(23, 3, 23, 25, 3, 25, WATER)
    g.fill_box(24, 3, 24, 24, 5, 24, STONE)
    g.set(24, 6, 24, CYAN_GLOW)

    # Hat Shop stand just north of fountain
    g.fill_box(22, 3, 19, 26, 3, 19, PLANKS)
    g.set(22, 4, 19, WOOD_LOG)
    g.set(26, 4, 19, WOOD_LOG)
    g.fill_box(22, 5, 19, 26, 5, 19, GOLD)

    # Four Game Portal Pavilions
    _place_portal_pavilion(g, 24, 2, 9, PLANKS, EMERALD, CYAN_GLOW, "south")
    _place_portal_pavilion(g, 39, 2, 24, SANDSTONE, RED_BRICK, GOLD, "west")
    _place_portal_pavilion(g, 24, 2, 39, STONE, PURPLE_WOOL, MAGENTA_GLOW, "north")
    _place_portal_pavilion(g, 9, 2, 24, PLANKS, BLUE_WOOL, EMERALD, "east")

    # Trees and park lamps in the four grass quadrants
    tree_spots = [
        (7, 7), (14, 12), (34, 11), (40, 7),
        (7, 40), (13, 35), (35, 36), (40, 40),
        (15, 15), (33, 15), (15, 33), (33, 33),
    ]
    for tx, tz in tree_spots:
        _place_tree(g, tx, 3, tz)

    lamp_spots = [
        (19, 17), (29, 17), (19, 31), (29, 31),
        (17, 21), (31, 21), (17, 27), (31, 27),
    ]
    for lx, lz in lamp_spots:
        g.fill_box(lx, 3, lz, lx, 5, lz, STONE)
        g.set(lx, 6, lz, LAMP)

    meta = {
        "spawn": [24.5, 3.1, 28.5],
        "portals": CITY_PORTALS,
        "hatShop": HAT_SHOP_ZONE,
        "sky": [0.48, 0.78, 0.99],
        "fog": [0.68, 0.87, 1.0],
        "canBreak": False,
        "canPlace": False,
    }
    return g, meta


def build_sandbox_island() -> Tuple[VoxelGrid, Dict[str, object]]:
    """Builds a 36x20x36 cooperative sandbox building plot."""
    w, h, d = 36, 20, 36
    g = VoxelGrid(w, h, d, AIR)
    g.fill_box(0, 0, 0, w - 1, 0, d - 1, STONE)
    g.fill_box(0, 1, 0, w - 1, 2, d - 1, DIRT)
    g.fill_box(0, 3, 0, w - 1, 3, d - 1, GRASS)

    # Starter welcome house frame in one corner so the world feels alive
    g.fill_box(4, 4, 4, 10, 4, 10, PLANKS)
    for dx in (4, 10):
        for dz in (4, 10):
            g.fill_box(dx, 5, dz, dx, 7, dz, WOOD_LOG)
    g.fill_box(4, 8, 4, 10, 8, 10, RED_BRICK)
    g.set(7, 5, 11, LAMP)
    _place_tree(g, 28, 4, 8)
    _place_tree(g, 28, 4, 28)

    # Spawn platform marker
    g.fill_box(16, 3, 16, 20, 3, 20, BRICK_ROAD)
    g.set(18, 3, 18, CYAN_GLOW)

    meta = {
        "spawn": [18.5, 4.1, 18.5],
        "portals": [],
        "sky": [0.46, 0.80, 0.99],
        "fog": [0.66, 0.88, 1.0],
        "canBreak": True,
        "canPlace": True,
    }
    return g, meta


def build_spleef_arena() -> Tuple[VoxelGrid, Dict[str, object]]:
    """Builds a 26x18x26 3-layer destructible Spleef arena above lava."""
    w, h, d = 26, 18, 26
    g = VoxelGrid(w, h, d, AIR)

    # Lava pit at bottom
    g.fill_box(0, 0, 0, w - 1, 0, d - 1, STONE)
    g.fill_box(1, 1, 1, w - 2, 1, d - 2, LAVA)

    # Outer bedrock/brick walls
    for y in range(1, 16):
        for x in range(w):
            g.set(x, y, 0, STONE)
            g.set(x, y, d - 1, STONE)
        for z in range(d):
            g.set(0, y, z, STONE)
            g.set(w - 1, y, z, STONE)

    # Ring lamps on walls
    for p in (4, 13, 21):
        g.set(p, 14, 1, LAMP)
        g.set(p, 14, d - 2, LAMP)
        g.set(1, 14, p, LAMP)
        g.set(w - 2, 14, p, LAMP)

    # Three breakable layers: y=4 (sandstone), y=8 (gold/planks), y=12 (snow)
    g.fill_box(2, 4, 2, w - 3, 4, d - 3, SANDSTONE)
    g.fill_box(2, 8, 2, w - 3, 8, d - 3, PLANKS)
    g.fill_box(2, 12, 2, w - 3, 12, d - 3, SNOW)

    meta = {
        "spawn": [13.0, 13.1, 13.0],
        "portals": [],
        "sky": [0.16, 0.06, 0.08],
        "fog": [0.22, 0.08, 0.10],
        "canBreak": True,
        "canPlace": False,
        "hazardY": 2.4,
    }
    return g, meta


def build_bomb_tag_arena() -> Tuple[VoxelGrid, Dict[str, object]]:
    """Builds a 28x16x28 obstacle courtyard for TNT Bomb Tag."""
    w, h, d = 28, 16, 28
    g = VoxelGrid(w, h, d, AIR)
    g.fill_box(0, 0, 0, w - 1, 0, d - 1, STONE)
    g.fill_box(1, 1, 1, w - 2, 1, d - 2, BRICK_ROAD)

    # Arena border walls
    for y in range(1, 6):
        for x in range(w):
            g.set(x, y, 0, RED_BRICK)
            g.set(x, y, d - 1, RED_BRICK)
        for z in range(d):
            g.set(0, y, z, RED_BRICK)
            g.set(w - 1, y, z, RED_BRICK)

    # Jumpable obstacles & pillars
    blocks = [
        (6, 2, 6, 9, 3, 9, PLANKS),
        (18, 2, 6, 21, 3, 9, PLANKS),
        (6, 2, 18, 9, 3, 21, PLANKS),
        (18, 2, 18, 21, 3, 21, PLANKS),
        (12, 2, 12, 15, 4, 15, MAGENTA_GLOW),
        (11, 2, 13, 11, 2, 14, STONE),
        (16, 2, 13, 16, 2, 14, STONE),
        (13, 2, 11, 14, 2, 11, STONE),
        (13, 2, 16, 14, 2, 16, STONE),
    ]
    for box in blocks:
        g.fill_box(*box)

    for lx, lz in ((2, 2), (25, 2), (2, 25), (25, 25)):
        g.fill_box(lx, 2, lz, lx, 5, lz, WOOD_LOG)
        g.set(lx, 6, lz, LAMP)

    meta = {
        "spawn": [14.0, 5.1, 14.0],
        "portals": [],
        "sky": [0.10, 0.08, 0.22],
        "fog": [0.14, 0.10, 0.28],
        "canBreak": False,
        "canPlace": False,
    }
    return g, meta


COLOR_DROP_BLOCKS = [TNT_RED, BLUE_WOOL, GOLD, EMERALD, PURPLE_WOOL]
COLOR_DROP_NAMES = {
    TNT_RED: ("RED", "#ef4444"),
    BLUE_WOOL: ("BLUE", "#3b82f6"),
    GOLD: ("GOLD", "#f59e0b"),
    EMERALD: ("GREEN", "#10b981"),
    PURPLE_WOOL: ("PURPLE", "#a855f7"),
}


def fill_color_drop_floor(grid: VoxelGrid, seed: int | None = None) -> None:
    """Fills the 20x20 dancing floor with 2x2 color tiles."""
    rng = random.Random(seed)
    for tz in range(2, 22, 2):
        for tx in range(2, 22, 2):
            b = rng.choice(COLOR_DROP_BLOCKS)
            grid.fill_box(tx, 6, tz, tx + 1, 6, tz + 1, b)


def build_block_drop_arena() -> Tuple[VoxelGrid, Dict[str, object]]:
    """Builds a 24x16x24 Color Block Drop platform over deep water."""
    w, h, d = 24, 16, 24
    g = VoxelGrid(w, h, d, AIR)
    g.fill_box(0, 0, 0, w - 1, 0, d - 1, STONE)
    g.fill_box(1, 1, 1, w - 2, 1, d - 2, WATER)

    # Outer rim frame around floor (y=6)
    for x in range(w):
        g.set(x, 6, 1, STONE)
        g.set(x, 6, d - 2, STONE)
    for z in range(d):
        g.set(1, 6, z, STONE)
        g.set(w - 2, 6, z, STONE)

    for lx, lz in ((1, 1), (w - 2, 1), (1, d - 2), (w - 2, d - 2)):
        g.fill_box(lx, 7, lz, lx, 9, lz, WOOD_LOG)
        g.set(lx, 10, lz, LAMP)

    fill_color_drop_floor(g, seed=42)

    meta = {
        "spawn": [12.0, 7.2, 12.0],
        "portals": [],
        "sky": [0.06, 0.14, 0.24],
        "fog": [0.10, 0.20, 0.34],
        "canBreak": False,
        "canPlace": False,
        "hazardY": 2.4,
    }
    return g, meta
