"""Multiplayer room state machines and server directory for BlockCity Arcade."""

from __future__ import annotations

import math
import random
import time
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, Dict, List, Optional, Set, Tuple

from worlds import (
    AIR,
    CITY_PORTALS,
    COLOR_DROP_BLOCKS,
    COLOR_DROP_NAMES,
    GOLD,
    HAT_SHOP_ZONE,
    SOLID_EXCLUDED,
    VoxelGrid,
    build_block_drop_arena,
    build_bomb_tag_arena,
    build_hub_city,
    build_sandbox_island,
    build_spleef_arena,
    fill_color_drop_floor,
)

SendFn = Callable[[Any, Dict[str, Any]], Awaitable[None]]
SaveProfileFn = Callable[[str, str, str, str, int, int, str], None]
SaveSandboxBlockFn = Callable[[str, int, int, int, int], None]
LoadSandboxBlocksFn = Callable[[str], List[Tuple[int, int, int, int]]]

HATS_CATALOG: Dict[str, Dict[str, Any]] = {
    "none": {"id": "none", "name": "No Hat", "cost": 0, "color": "#ffffff"},
    "cap": {"id": "cap", "name": "Block Cap", "cost": 0, "color": "#38bdf8"},
    "tophat": {"id": "tophat", "name": "Top Hat", "cost": 25, "color": "#1e293b"},
    "crown": {"id": "crown", "name": "Gold Crown", "cost": 50, "color": "#facc15"},
    "halo": {"id": "halo", "name": "Sky Halo", "cost": 75, "color": "#67e8f9"},
    "viking": {"id": "viking", "name": "Viking Helm", "cost": 100, "color": "#f97316"},
}


@dataclass
class PlayerState:
    conn: Any
    player_id: str
    name: str
    skin_color: str = "#38bdf8"
    hat_id: str = "cap"
    unlocked_hats: Set[str] = field(default_factory=lambda: {"none", "cap"})
    coins: int = 20
    wins: int = 0
    room_id: str = ""
    x: float = 24.5
    y: float = 3.1
    z: float = 28.5
    yaw: float = 0.0
    speed: float = 0.0
    alive: bool = True
    ready: bool = False
    last_chat: str = ""
    last_chat_at: float = 0.0
    last_active: float = field(default_factory=time.time)

    def to_public(self) -> Dict[str, Any]:
        return {
            "id": self.player_id,
            "name": self.name,
            "skin": self.skin_color,
            "hat": self.hat_id,
            "x": round(self.x, 3),
            "y": round(self.y, 3),
            "z": round(self.z, 3),
            "yaw": round(self.yaw, 3),
            "spd": round(self.speed, 2),
            "alive": self.alive,
            "ready": self.ready,
            "coins": self.coins,
            "wins": self.wins,
        }


class BaseRoom:
    def __init__(
        self,
        room_id: str,
        game_type: str,
        title: str,
        max_players: int,
        grid: VoxelGrid,
        meta: Dict[str, Any],
        manager: "RoomManager",
        persistent: bool = False,
    ) -> None:
        self.room_id = room_id
        self.game_type = game_type
        self.title = title
        self.max_players = max_players
        self.grid = grid
        self.meta = meta
        self.manager = manager
        self.persistent = persistent
        self.players: Dict[str, PlayerState] = {}
        self.phase = "open"
        self.phase_timer = 0.0
        self.banner = ""
        self.created_at = time.time()

    def is_full(self) -> bool:
        return len(self.players) >= self.max_players

    def summary(self) -> Dict[str, Any]:
        return {
            "roomId": self.room_id,
            "gameType": self.game_type,
            "title": self.title,
            "players": len(self.players),
            "maxPlayers": self.max_players,
            "phase": self.phase,
            "persistent": self.persistent,
        }

    def spawn_pos(self, index: int = 0) -> Tuple[float, float, float]:
        base = self.meta["spawn"]
        angle = (index * 2.39996) % (2 * math.pi)
        r = 0.0 if index == 0 else min(2.4, 0.8 + index * 0.25)
        sx = float(base[0]) + math.cos(angle) * r
        sz = float(base[2]) + math.sin(angle) * r
        sx = max(1.5, min(self.grid.w - 1.5, sx))
        sz = max(1.5, min(self.grid.d - 1.5, sz))
        return sx, float(base[1]), sz

    async def add_player(self, p: PlayerState) -> None:
        sx, sy, sz = self.spawn_pos(len(self.players))
        p.room_id = self.room_id
        p.x, p.y, p.z = sx, sy, sz
        p.yaw = 0.0
        p.speed = 0.0
        p.alive = True
        p.ready = False
        self.players[p.player_id] = p

        await self.manager.send(
            p.conn,
            {
                "type": "room_joined",
                "room": self.summary(),
                "meta": self.meta,
                "world": self.grid.serialize(),
                "hatsCatalog": list(HATS_CATALOG.values()),
                "self": {
                    "id": p.player_id,
                    "name": p.name,
                    "skin": p.skin_color,
                    "hat": p.hat_id,
                    "unlockedHats": sorted(p.unlocked_hats),
                    "coins": p.coins,
                    "wins": p.wins,
                },
                "players": [pl.to_public() for pl in self.players.values()],
                "banner": self.banner,
            },
        )
        await self.broadcast(
            {"type": "player_join", "player": p.to_public()},
            exclude_id=p.player_id,
        )

    async def remove_player(self, player_id: str) -> None:
        p = self.players.pop(player_id, None)
        if p is not None:
            await self.broadcast({"type": "player_leave", "id": player_id})

    async def broadcast(
        self, payload: Dict[str, Any], exclude_id: Optional[str] = None
    ) -> None:
        for pid, pl in list(self.players.items()):
            if exclude_id and pid == exclude_id:
                continue
            await self.manager.send(pl.conn, payload)

    async def handle_move(self, p: PlayerState, msg: Dict[str, Any]) -> None:
        x = float(msg.get("x", p.x))
        y = float(msg.get("y", p.y))
        z = float(msg.get("z", p.z))
        yaw = float(msg.get("yaw", p.yaw))
        spd = float(msg.get("spd", 0.0))

        # Clamp within world bounds
        p.x = max(0.4, min(self.grid.w - 0.4, x))
        p.y = max(-6.0, min(self.grid.h + 6.0, y))
        p.z = max(0.4, min(self.grid.d - 0.4, z))
        p.yaw = yaw
        p.speed = max(0.0, min(20.0, spd))
        p.last_active = time.time()

    async def handle_action(self, p: PlayerState, msg: Dict[str, Any]) -> None:
        pass

    async def handle_chat(self, p: PlayerState, text: str) -> None:
        cleaned = str(text or "").strip()[:120]
        if not cleaned:
            return
        p.last_chat = cleaned
        p.last_chat_at = time.time()
        await self.broadcast(
            {
                "type": "chat",
                "id": p.player_id,
                "name": p.name,
                "text": cleaned,
            }
        )

    async def tick(self, dt: float) -> None:
        if not self.players:
            return
        await self.broadcast_state()

    async def broadcast_state(self, extra: Optional[Dict[str, Any]] = None) -> None:
        payload: Dict[str, Any] = {
            "type": "state",
            "phase": self.phase,
            "timer": round(max(0.0, self.phase_timer), 1),
            "banner": self.banner,
            "players": [pl.to_public() for pl in self.players.values()],
        }
        if extra:
            payload.update(extra)
        await self.broadcast(payload)


class CityRoom(BaseRoom):
    """Social 3D Hub City where players walk around, customize hats, and enter portals."""

    def __init__(self, room_id: str, title: str, manager: "RoomManager") -> None:
        grid, meta = build_hub_city()
        super().__init__(
            room_id=room_id,
            game_type="city",
            title=title,
            max_players=40,
            grid=grid,
            meta=meta,
            manager=manager,
            persistent=True,
        )
        self.banner = "Walk to any glowing building portal to play with friends!"

    async def handle_action(self, p: PlayerState, msg: Dict[str, Any]) -> None:
        action = msg.get("action")
        if action == "buy_hat":
            hat_id = str(msg.get("hatId", ""))
            hat = HATS_CATALOG.get(hat_id)
            if not hat:
                return
            if hat_id in p.unlocked_hats:
                p.hat_id = hat_id
                self.manager.persist_player(p)
                await self.manager.send(
                    p.conn,
                    {
                        "type": "profile_update",
                        "hat": p.hat_id,
                        "unlockedHats": sorted(p.unlocked_hats),
                        "coins": p.coins,
                        "wins": p.wins,
                        "message": f"Equipped {hat['name']}!",
                    },
                )
                return
            cost = int(hat["cost"])
            if p.coins < cost:
                await self.manager.send(
                    p.conn,
                    {
                        "type": "toast",
                        "message": f"Need {cost} coins for {hat['name']} (you have {p.coins}). Play mini-games to earn coins!",
                    },
                )
                return
            p.coins -= cost
            p.unlocked_hats.add(hat_id)
            p.hat_id = hat_id
            self.manager.persist_player(p)
            await self.manager.send(
                p.conn,
                {
                    "type": "profile_update",
                    "hat": p.hat_id,
                    "unlockedHats": sorted(p.unlocked_hats),
                    "coins": p.coins,
                    "wins": p.wins,
                    "message": f"Unlocked & equipped {hat['name']}!",
                },
            )


class SandboxRoom(BaseRoom):
    """Persistent cooperative Minecraft-style block building & breaking plot."""

    def __init__(self, room_id: str, title: str, manager: "RoomManager") -> None:
        grid, meta = build_sandbox_island()
        super().__init__(
            room_id=room_id,
            game_type="sandbox",
            title=title,
            max_players=24,
            grid=grid,
            meta=meta,
            manager=manager,
            persistent=True,
        )
        # Replay persisted sandbox edits from SQLite
        for bx, by, bz, block_id in manager.load_sandbox_blocks(room_id):
            self.grid.set(bx, by, bz, block_id)
        self.banner = "Sandbox Island: Tap Break or Place to build together!"

    async def handle_action(self, p: PlayerState, msg: Dict[str, Any]) -> None:
        action = msg.get("action")
        if action != "set_block":
            return
        bx = int(msg.get("x", -1))
        by = int(msg.get("y", -1))
        bz = int(msg.get("z", -1))
        block_id = int(msg.get("blockId", 0))
        if not self.grid.in_bounds(bx, by, bz):
            return
        # Protect bedrock layer y=0
        if by == 0:
            return
        if block_id < 0 or block_id > 20:
            return
        # Prevent placing block directly inside a player's feet/head
        if block_id not in SOLID_EXCLUDED:
            for pl in self.players.values():
                if (
                    abs(pl.x - (bx + 0.5)) < 0.72
                    and abs(pl.z - (bz + 0.5)) < 0.72
                    and (pl.y - 0.1) < (by + 1.0)
                    and (pl.y + 1.7) > by
                ):
                    return
        self.grid.set(bx, by, bz, block_id)
        self.manager.save_sandbox_block(self.room_id, bx, by, bz, block_id)
        await self.broadcast(
            {"type": "block_set", "x": bx, "y": by, "z": bz, "blockId": block_id}
        )


class MiniGameRoom(BaseRoom):
    """Shared lifecycle helper for round-based mini-games (waiting -> countdown -> playing -> ended)."""

    min_players_to_auto = 2

    def __init__(
        self,
        room_id: str,
        game_type: str,
        title: str,
        max_players: int,
        grid: VoxelGrid,
        meta: Dict[str, Any],
        manager: "RoomManager",
    ) -> None:
        super().__init__(
            room_id=room_id,
            game_type=game_type,
            title=title,
            max_players=max_players,
            grid=grid,
            meta=meta,
            manager=manager,
            persistent=True,
        )
        self.phase = "waiting"
        self.banner = "Waiting for players (or tap Start Now to play solo!)"
        self.solo_mode = False

    def rebuild_arena(self) -> Tuple[VoxelGrid, Dict[str, Any]]:
        raise NotImplementedError

    async def reset_arena(self) -> None:
        grid, meta = self.rebuild_arena()
        self.grid = grid
        self.meta = meta
        self.phase = "waiting"
        self.phase_timer = 0.0
        self.solo_mode = False
        self.banner = "Waiting for players (or tap Start Now!)"
        for idx, pl in enumerate(self.players.values()):
            sx, sy, sz = self.spawn_pos(idx)
            pl.x, pl.y, pl.z = sx, sy, sz
            pl.alive = True
            pl.ready = False
        await self.broadcast(
            {
                "type": "arena_reset",
                "meta": self.meta,
                "world": self.grid.serialize(),
                "players": [pl.to_public() for pl in self.players.values()],
                "banner": self.banner,
            }
        )

    async def add_player(self, p: PlayerState) -> None:
        await super().add_player(p)
        if self.phase == "playing":
            p.alive = False
            await self.manager.send(
                p.conn,
                {
                    "type": "toast",
                    "message": "Round in progress — spectating until next round!",
                },
            )
        elif self.phase == "waiting" and len(self.players) >= self.min_players_to_auto:
            await self.begin_countdown()

    async def remove_player(self, player_id: str) -> None:
        await super().remove_player(player_id)
        if not self.players:
            # Cleanly reset empty arena so next visitors get a fresh map
            grid, meta = self.rebuild_arena()
            self.grid = grid
            self.meta = meta
            self.phase = "waiting"
            self.phase_timer = 0.0
            self.solo_mode = False
            self.banner = "Waiting for players (or tap Start Now!)"

    async def begin_countdown(self, solo: bool = False) -> None:
        self.solo_mode = solo
        self.phase = "countdown"
        self.phase_timer = 3.5 if solo else 5.0
        self.banner = "Starting round..."

    async def begin_round(self) -> None:
        self.phase = "playing"
        self.phase_timer = 0.0
        for idx, pl in enumerate(self.players.values()):
            sx, sy, sz = self.spawn_pos(idx)
            pl.x, pl.y, pl.z = sx, sy, sz
            pl.alive = True
        await self.broadcast(
            {
                "type": "round_start",
                "players": [pl.to_public() for pl in self.players.values()],
            }
        )

    async def finish_round(self, winner: Optional[PlayerState], message: str) -> None:
        self.phase = "ended"
        self.phase_timer = 4.0
        self.banner = message
        if winner is not None:
            reward = 8 if self.solo_mode else 25
            winner.coins += reward
            winner.wins += 1
            self.manager.persist_player(winner)
            await self.manager.send(
                winner.conn,
                {
                    "type": "profile_update",
                    "hat": winner.hat_id,
                    "unlockedHats": sorted(winner.unlocked_hats),
                    "coins": winner.coins,
                    "wins": winner.wins,
                    "message": f"+{reward} Coins! Total: {winner.coins}",
                },
            )
        # Participation reward for others in multiplayer
        for pl in self.players.values():
            if winner is None or pl.player_id != winner.player_id:
                if not self.solo_mode:
                    pl.coins += 5
                    self.manager.persist_player(pl)
                    await self.manager.send(
                        pl.conn,
                        {
                            "type": "profile_update",
                            "hat": pl.hat_id,
                            "unlockedHats": sorted(pl.unlocked_hats),
                            "coins": pl.coins,
                            "wins": pl.wins,
                        },
                    )
        await self.broadcast({"type": "round_end", "banner": message})

    async def handle_action(self, p: PlayerState, msg: Dict[str, Any]) -> None:
        action = msg.get("action")
        if action == "start_now" and self.phase == "waiting":
            await self.begin_countdown(solo=(len(self.players) < 2))

    async def tick_round(self, dt: float) -> None:
        if self.phase == "waiting":
            if len(self.players) >= self.min_players_to_auto:
                await self.begin_countdown(solo=False)
            return
        if self.phase == "countdown":
            self.phase_timer -= dt
            self.banner = f"Match starts in {max(1, math.ceil(self.phase_timer))}..."
            if self.phase_timer <= 0:
                await self.begin_round()
            return
        if self.phase == "ended":
            self.phase_timer -= dt
            if self.phase_timer <= 0:
                await self.reset_arena()


class SpleefRoom(MiniGameRoom):
    """Break destructible floors beneath opponents; don't fall into lava!"""

    def __init__(self, room_id: str, title: str, manager: "RoomManager") -> None:
        grid, meta = build_spleef_arena()
        super().__init__(
            room_id=room_id,
            game_type="spleef",
            title=title,
            max_players=12,
            grid=grid,
            meta=meta,
            manager=manager,
        )

    def rebuild_arena(self) -> Tuple[VoxelGrid, Dict[str, Any]]:
        return build_spleef_arena()

    async def handle_action(self, p: PlayerState, msg: Dict[str, Any]) -> None:
        await super().handle_action(p, msg)
        if msg.get("action") != "set_block" or self.phase != "playing" or not p.alive:
            return
        bx = int(msg.get("x", -1))
        by = int(msg.get("y", -1))
        bz = int(msg.get("z", -1))
        if not self.grid.in_bounds(bx, by, bz):
            return
        # Only breakable floor layers (y=4, 8, 12 inside inner arena)
        if by in (4, 8, 12) and 2 <= bx <= self.grid.w - 3 and 2 <= bz <= self.grid.d - 3:
            if self.grid.get(bx, by, bz) != AIR:
                self.grid.set(bx, by, bz, AIR)
                await self.broadcast(
                    {"type": "block_set", "x": bx, "y": by, "z": bz, "blockId": AIR}
                )

    async def tick(self, dt: float) -> None:
        if not self.players:
            return
        await self.tick_round(dt)
        if self.phase == "playing":
            self.banner = "Break blocks beneath rivals — stay out of the lava!"
            hazard_y = float(self.meta.get("hazardY", 2.4))
            for pl in self.players.values():
                if pl.alive and pl.y <= hazard_y:
                    pl.alive = False
                    await self.broadcast(
                        {"type": "toast", "message": f"{pl.name} fell into the lava!"}
                    )
            alive = [pl for pl in self.players.values() if pl.alive]
            if self.solo_mode:
                if not alive:
                    await self.finish_round(
                        next(iter(self.players.values()), None),
                        "Practice run complete! +8 Coins",
                    )
            else:
                if len(alive) <= 1:
                    winner = alive[0] if alive else None
                    msg = (
                        f"{winner.name} wins Block Spleef! (+25 Coins)"
                        if winner
                        else "Draw! Everyone fell!"
                    )
                    await self.finish_round(winner, msg)
        await self.broadcast_state()


class BombTagRoom(MiniGameRoom):
    """Pass the ticking TNT block on your head before the fuse hits 0!"""

    def __init__(self, room_id: str, title: str, manager: "RoomManager") -> None:
        grid, meta = build_bomb_tag_arena()
        super().__init__(
            room_id=room_id,
            game_type="bomb_tag",
            title=title,
            max_players=12,
            grid=grid,
            meta=meta,
            manager=manager,
        )
        self.holder_id: Optional[str] = None
        self.fuse = 12.0
        self.pass_cooldown_until = 0.0

    def rebuild_arena(self) -> Tuple[VoxelGrid, Dict[str, Any]]:
        return build_bomb_tag_arena()

    async def begin_round(self) -> None:
        await super().begin_round()
        alive = [pl for pl in self.players.values() if pl.alive]
        if alive:
            self.holder_id = random.choice(alive).player_id
            self.fuse = 12.0
            self.pass_cooldown_until = time.time() + 1.0

    async def reset_arena(self) -> None:
        self.holder_id = None
        self.fuse = 12.0
        await super().reset_arena()

    async def handle_action(self, p: PlayerState, msg: Dict[str, Any]) -> None:
        await super().handle_action(p, msg)
        if msg.get("action") == "tag" and self.phase == "playing":
            self._try_pass_bomb(p, radius=2.6)

    def _try_pass_bomb(self, holder: PlayerState, radius: float = 1.9) -> bool:
        now = time.time()
        if holder.player_id != self.holder_id or now < self.pass_cooldown_until:
            return False
        best: Optional[PlayerState] = None
        best_d2 = radius * radius
        for pl in self.players.values():
            if not pl.alive or pl.player_id == holder.player_id:
                continue
            dx = pl.x - holder.x
            dy = pl.y - holder.y
            dz = pl.z - holder.z
            d2 = dx * dx + dy * dy + dz * dz
            if d2 <= best_d2:
                best_d2 = d2
                best = pl
        if best is not None:
            self.holder_id = best.player_id
            self.pass_cooldown_until = now + 0.9
            return True
        return False

    async def tick(self, dt: float) -> None:
        if not self.players:
            return
        await self.tick_round(dt)
        if self.phase == "playing":
            alive = [pl for pl in self.players.values() if pl.alive]
            if self.holder_id not in {pl.player_id for pl in alive}:
                self.holder_id = random.choice(alive).player_id if alive else None
                self.fuse = 12.0
            holder = self.players.get(self.holder_id or "")
            if holder and not self.solo_mode:
                if self._try_pass_bomb(holder, radius=1.85):
                    new_holder = self.players.get(self.holder_id or "")
                    if new_holder:
                        await self.broadcast(
                            {"type": "toast", "message": f"{new_holder.name} has the TNT!"}
                        )
            self.fuse -= dt
            holder = self.players.get(self.holder_id or "")
            h_name = holder.name if holder else "?"
            self.banner = f"TNT on {h_name}! Fuse: {max(0.0, self.fuse):.1f}s"

            if self.fuse <= 0:
                if holder:
                    holder.alive = False
                    await self.broadcast(
                        {
                            "type": "toast",
                            "message": f"BOOM! {holder.name} was eliminated!",
                        }
                    )
                alive = [pl for pl in self.players.values() if pl.alive]
                if self.solo_mode:
                    await self.finish_round(
                        next(iter(self.players.values()), None),
                        "BOOM! Warmup done (+8 Coins)",
                    )
                elif len(alive) <= 1:
                    winner = alive[0] if alive else None
                    msg = (
                        f"{winner.name} survived TNT Bomb Tag! (+25 Coins)"
                        if winner
                        else "Everyone exploded!"
                    )
                    await self.finish_round(winner, msg)
                else:
                    self.holder_id = random.choice(alive).player_id
                    self.fuse = 10.0
                    self.pass_cooldown_until = time.time() + 1.0
        await self.broadcast_state(
            {
                "bombHolderId": self.holder_id,
                "fuse": round(max(0.0, self.fuse), 1),
            }
        )


class BlockDropRoom(MiniGameRoom):
    """Stand on the announced voxel color before all other tiles drop away!"""

    def __init__(self, room_id: str, title: str, manager: "RoomManager") -> None:
        grid, meta = build_block_drop_arena()
        super().__init__(
            room_id=room_id,
            game_type="block_drop",
            title=title,
            max_players=16,
            grid=grid,
            meta=meta,
            manager=manager,
        )
        self.subphase = "pick"
        self.subtimer = 4.0
        self.target_block = GOLD
        self.wave = 0

    def rebuild_arena(self) -> Tuple[VoxelGrid, Dict[str, Any]]:
        return build_block_drop_arena()

    async def begin_round(self) -> None:
        self.wave = 1
        self.subphase = "pick"
        self.subtimer = 4.0
        self.target_block = random.choice(COLOR_DROP_BLOCKS)
        await super().begin_round()

    async def tick(self, dt: float) -> None:
        if not self.players:
            return
        await self.tick_round(dt)
        if self.phase == "playing":
            self.subtimer -= dt
            cname, chex = COLOR_DROP_NAMES[self.target_block]
            if self.subphase == "pick":
                self.banner = f"Wave {self.wave}: STEP ON {cname}! ({max(0.0, self.subtimer):.1f}s)"
                if self.subtimer <= 0:
                    # Drop all non-target tiles on y=6
                    for tz in range(2, 22):
                        for tx in range(2, 22):
                            if self.grid.get(tx, 6, tz) != self.target_block:
                                self.grid.set(tx, 6, tz, AIR)
                    self.subphase = "fallen"
                    self.subtimer = 2.4
                    await self.broadcast({"type": "world_sync", "world": self.grid.serialize()})
            elif self.subphase == "fallen":
                self.banner = f"HOLD ON! Safe color: {cname} ({max(0.0, self.subtimer):.1f}s)"
                if self.subtimer <= 0:
                    self.wave += 1
                    fill_color_drop_floor(self.grid)
                    self.target_block = random.choice(COLOR_DROP_BLOCKS)
                    self.subphase = "pick"
                    self.subtimer = max(1.9, 4.1 - self.wave * 0.28)
                    await self.broadcast({"type": "world_sync", "world": self.grid.serialize()})

            hazard_y = float(self.meta.get("hazardY", 2.4))
            for pl in self.players.values():
                if pl.alive and pl.y <= hazard_y:
                    pl.alive = False
                    await self.broadcast(
                        {"type": "toast", "message": f"{pl.name} splashed into the sea!"}
                    )
            alive = [pl for pl in self.players.values() if pl.alive]
            if self.solo_mode:
                if not alive or self.wave > 6:
                    await self.finish_round(
                        next(iter(self.players.values()), None),
                        f"Survived {self.wave - 1} waves! (+8 Coins)",
                    )
            else:
                if len(alive) <= 1:
                    winner = alive[0] if alive else None
                    msg = (
                        f"{winner.name} wins Color Block Drop! (+25 Coins)"
                        if winner
                        else "Everyone fell!"
                    )
                    await self.finish_round(winner, msg)

        cname, chex = COLOR_DROP_NAMES[self.target_block]
        await self.broadcast_state(
            {
                "targetColorName": cname if self.phase == "playing" else "",
                "targetColorHex": chex if self.phase == "playing" else "",
                "wave": self.wave,
            }
        )


class RoomManager:
    """Manages persistent Cities, Sandbox Islands, and Mini-Game Lobbies."""

    def __init__(
        self,
        send_fn: SendFn,
        save_profile_fn: SaveProfileFn,
        save_sandbox_block_fn: SaveSandboxBlockFn,
        load_sandbox_blocks_fn: LoadSandboxBlocksFn,
    ) -> None:
        self.send = send_fn
        self.persist_player_cb = save_profile_fn
        self.save_sandbox_block = save_sandbox_block_fn
        self.load_sandbox_blocks = load_sandbox_blocks_fn

        self.rooms: Dict[str, BaseRoom] = {}
        self.players_by_id: Dict[str, PlayerState] = {}

        # Always-available City Servers + Game Arenas
        self._add_room(CityRoom("city-1", "Central Block Plaza #1", self))
        self._add_room(CityRoom("city-2", "Sunset District #2", self))
        self._add_room(SandboxRoom("sandbox-1", "Freebuild Island #1", self))
        self._add_room(SpleefRoom("spleef-1", "Block Spleef #1", self))
        self._add_room(BombTagRoom("bomb_tag-1", "TNT Bomb Tag #1", self))
        self._add_room(BlockDropRoom("block_drop-1", "Color Block Drop #1", self))

    def _add_room(self, room: BaseRoom) -> None:
        self.rooms[room.room_id] = room

    def persist_player(self, p: PlayerState) -> None:
        self.persist_player_cb(
            p.player_id,
            p.name,
            p.skin_color,
            p.hat_id,
            p.coins,
            p.wins,
            ",".join(sorted(p.unlocked_hats)),
        )

    def get_directory(self) -> Dict[str, Any]:
        cities = []
        games = []
        total_online = 0
        for r in self.rooms.values():
            s = r.summary()
            if r.game_type == "city":
                cities.append(s)
            else:
                games.append(s)
            total_online += len(r.players)
        return {
            "totalOnline": total_online,
            "cities": cities,
            "games": games,
            "portals": CITY_PORTALS,
        }

    def create_overflow_room(self, game_type: str) -> BaseRoom:
        idx = sum(1 for r in self.rooms.values() if r.game_type == game_type) + 1
        rid = f"{game_type}-{idx}"
        if game_type == "city":
            room: BaseRoom = CityRoom(rid, f"Block Plaza #{idx}", self)
        elif game_type == "sandbox":
            room = SandboxRoom(rid, f"Freebuild Island #{idx}", self)
        elif game_type == "spleef":
            room = SpleefRoom(rid, f"Block Spleef #{idx}", self)
        elif game_type == "bomb_tag":
            room = BombTagRoom(rid, f"TNT Bomb Tag #{idx}", self)
        elif game_type == "block_drop":
            room = BlockDropRoom(rid, f"Color Block Drop #{idx}", self)
        else:
            room = CityRoom(rid, f"Block Plaza #{idx}", self)
        self._add_room(room)
        return room

    def find_best_room(self, game_type: str, preferred_room_id: Optional[str] = None) -> BaseRoom:
        if preferred_room_id and preferred_room_id in self.rooms:
            r = self.rooms[preferred_room_id]
            if not r.is_full():
                return r
        candidates = [
            r for r in self.rooms.values() if r.game_type == game_type and not r.is_full()
        ]
        # Prefer waiting/open rooms with players already inside
        candidates.sort(
            key=lambda r: (
                0 if r.phase in ("open", "waiting") else 1,
                -len(r.players),
            )
        )
        if candidates:
            return candidates[0]
        return self.create_overflow_room(game_type)

    async def move_player_to_room(
        self, p: PlayerState, game_type: str, room_id: Optional[str] = None
    ) -> None:
        old_room = self.rooms.get(p.room_id)
        if old_room is not None:
            await old_room.remove_player(p.player_id)
        target = self.find_best_room(game_type, room_id)
        await target.add_player(p)

    async def tick_all(self, dt: float) -> None:
        for room in list(self.rooms.values()):
            await room.tick(dt)
