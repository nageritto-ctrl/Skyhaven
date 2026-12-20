import {
  ECONOMY_CONFIG,
  getZoneOrigin,
  getDropperActionCost,
  getScaledLevelCost,
  getAutoCollectUpgradeCost,
  computeZoneStats,
} from "./economy_config.js";
import { COMBAT_CONFIG, computePlayerCombatStats } from "./combat_config.js";
import {
  WORLDS_CONFIG,
  getRuneUpgradeCost,
  getForgeUpgradeCost,
  computeAstralMultiplier,
} from "./worlds_config.js";

const TICK_MS = 50;
const DT = TICK_MS / 1000;
const MAX_PLAYERS = 16;
const MAX_ZONES = 4;
const ISLAND_RADIUS = 22.0;

function randColor() {
  const c = ["#4fd1c5", "#63b3ed", "#f6ad55", "#fc8181", "#b794f4", "#68d391"];
  return c[Math.floor(Math.random() * c.length)];
}

export class RoomDO {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.roomCode = "HUB1";
    this.sockets = new Map(); // ws -> meta
    this.players = new Map(); // playerId -> playerState
    this.zones = new Map();   // slot -> zoneState
    this.combat = {
      arenas: {
        eclipse: { mode: "idle", phaseState: "idle", enemies: [], projs: [], telegraphs: [] },
      },
      cds: {},
      fx: [],
    };
    this.loopStarted = false;
    this.lastTickAt = Date.now();
    this.ecoAccum = 0;
    this.initZones();
  }

  initZones() {
    for (let slot = 0; slot < MAX_ZONES; slot++) {
      this.zones.set(slot, {
        slot,
        ownerId: null,
        ownerName: "Свободно",
        ownerColor: "#64748b",
        cash: 120,
        chestCash: 0,
        droppers: [1, 0, 0, 0],
        items: [],
        convLvl: 1,
        chestLvl: 1,
        acLvl: 0,
        wallLvl: 0,
        turretLvl: 0,
        spawnAcc: 0,
        autoAcc: 0,
      });
    }
  }

  ensureLoop() {
    if (this.loopStarted) return;
    this.loopStarted = true;
    this.state.blockConcurrencyWhile(async () => {
      const saved = await this.state.storage.get("room_snapshot");
      if (saved && typeof saved === "object") {
        if (saved.roomCode) this.roomCode = saved.roomCode;
        if (Array.isArray(saved.zones)) {
          for (const z of saved.zones) this.zones.set(z.slot, z);
        }
        if (saved.players && typeof saved.players === "object") {
          for (const [pid, p] of Object.entries(saved.players)) {
            this.players.set(pid, { ...p, vx: 0, vz: 0, mx: 0, mz: 0, tabs: 0, online: false });
          }
        }
      }
    });
    setInterval(() => this.onTick(), TICK_MS);
  }

  async saveSnapshot() {
    const playersObj = {};
    for (const [pid, p] of this.players.entries()) {
      playersObj[pid] = {
        id: p.id, name: p.name, color: p.color,
        x: p.x, y: p.y, z: p.z, yaw: p.yaw,
        worldId: p.worldId, arenaId: p.arenaId, zoneSlot: p.zoneSlot,
        classId: p.classId, hp: p.hp, maxHp: p.maxHp, shield: p.shield,
        res: p.res, resMax: p.resMax, seals: p.seals, relics: p.relics, w2: p.w2,
      };
    }
    await this.state.storage.put("room_snapshot", {
      roomCode: this.roomCode,
      zones: Array.from(this.zones.values()),
      players: playersObj,
    });
  }

  async fetch(request) {
    this.ensureLoop();
    const url = new URL(request.url);
    const code = (url.searchParams.get("room") || "HUB1").toUpperCase();
    this.roomCode = code;

    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    const meta = { playerId: null, authed: false, lastMsgAt: Date.now(), msgCount: 0 };
    this.sockets.set(server, meta);

    server.addEventListener("message", (ev) => {
      this.onMessage(server, meta, ev.data).catch(() => {});
    });
    server.addEventListener("close", () => this.onClose(server, meta));
    server.addEventListener("error", () => this.onClose(server, meta));

    return new Response(null, { status: 101, webSocket: client });
  }

  send(ws, obj) {
    try { ws.send(JSON.stringify(obj)); } catch {}
  }

  broadcast(obj, filterWorld = null) {
    const raw = JSON.stringify(obj);
    for (const [ws, meta] of this.sockets.entries()) {
      if (!meta.authed || !meta.playerId) continue;
      if (filterWorld) {
        const p = this.players.get(meta.playerId);
        if (!p || p.worldId !== filterWorld) continue;
      }
      try { ws.send(raw); } catch {}
    }
  }

  assignZone(playerId, name, color) {
    for (const z of this.zones.values()) {
      if (z.ownerId === playerId) {
        z.ownerName = name;
        z.ownerColor = color;
        return { slot: z.slot, isOwner: true };
      }
    }
    for (const z of this.zones.values()) {
      if (!z.ownerId) {
        z.ownerId = playerId;
        z.ownerName = name;
        z.ownerColor = color;
        return { slot: z.slot, isOwner: true };
      }
    }
    return { slot: 0, isOwner: false };
  }

  recalcTabs() {
    const counts = new Map();
    for (const meta of this.sockets.values()) {
      if (meta.authed && meta.playerId) {
        counts.set(meta.playerId, (counts.get(meta.playerId) || 0) + 1);
      }
    }
    for (const [pid, p] of this.players.entries()) {
      p.tabs = counts.get(pid) || 0;
      p.online = p.tabs > 0;
    }
  }

  serializePlayers() {
    const list = [];
    for (const p of this.players.values()) {
      if (!p.online) continue;
      list.push({
        id: p.id, name: p.name, color: p.color,
        x: p.x, y: p.y, z: p.z, vx: p.vx, vz: p.vz, yaw: p.yaw,
        worldId: p.worldId, arenaId: p.arenaId, zoneSlot: p.zoneSlot,
        classId: p.classId, hp: p.hp, maxHp: p.maxHp, shield: p.shield,
        res: p.res, resMax: p.resMax, seals: p.seals, relics: p.relics,
        w2: p.w2, tabs: p.tabs || 1,
      });
    }
    return list;
  }

  async onMessage(ws, meta, rawData) {
    const now = Date.now();
    if (now - meta.lastMsgAt > 1000) {
      meta.lastMsgAt = now;
      meta.msgCount = 0;
    }
    if (++meta.msgCount > 120) {
      this.send(ws, { t: "toast", message: "Слишком много запросов" });
      return;
    }

    let msg;
    try { msg = JSON.parse(String(rawData || "")); } catch { return; }
    if (!msg || typeof msg.t !== "string") return;

    if (msg.t === "ping") {
      this.send(ws, { t: "pong", ts: msg.ts || now });
      return;
    }

    if (msg.t === "hello") {
      const pid = String(msg.playerId || "").slice(0, 48);
      if (!/^[a-zA-Z0-9_-]{8,48}$/.test(pid)) {
        ws.close(4001, "Invalid playerId");
        return;
      }
      meta.playerId = pid;
      meta.authed = true;

      let p = this.players.get(pid);
      const safeName = String(msg.name || "Игрок").slice(0, 16);
      const safeColor = /^#[0-9a-fA-F]{6}$/.test(msg.color || "") ? msg.color : randColor();
      const zoneInfo = this.assignZone(pid, safeName, safeColor);

      if (!p) {
        p = {
          id: pid, name: safeName, color: safeColor,
          x: 0, y: 0, z: 4, vx: 0, vz: 0, mx: 0, mz: 0, yaw: 0,
          worldId: "skyhaven", arenaId: "hub", zoneSlot: zoneInfo.slot,
          classId: "pyro", hp: 110, maxHp: 110, shield: 0, res: 0, resMax: 100,
          seals: 0, relics: { bastion: 0, fury: 0, haste: 0, vitality: 0 },
          w2: { ess: 40, sh: 0, dep: 1, runes: [1, 0, 0], frg: 0, clr: 0 },
          tabs: 1, online: true,
        };
        this.players.set(pid, p);
      } else {
        p.name = safeName;
        p.color = safeColor;
        p.zoneSlot = zoneInfo.slot;
        p.online = true;
      }
      this.recalcTabs();

      this.send(ws, {
        t: "welcome",
        roomCode: this.roomCode,
        islandRadius: ISLAND_RADIUS,
        maxPlayers: MAX_PLAYERS,
        zoneSlot: zoneInfo.slot,
        isZoneOwner: zoneInfo.isOwner,
        players: this.serializePlayers(),
        zones: Array.from(this.zones.values()),
        combat: this.combat,
      });

      this.broadcast({ t: "player_join", player: {
        id: p.id, name: p.name, color: p.color, x: p.x, z: p.z, yaw: p.yaw,
        worldId: p.worldId, arenaId: p.arenaId, classId: p.classId,
      }});
      return;
    }

    if (!meta.authed || !meta.playerId) return;
    const p = this.players.get(meta.playerId);
    if (!p) return;

    if (msg.t === "in") {
      const mx = Number(msg.mx) || 0;
      const mz = Number(msg.mz) || 0;
      const len = Math.hypot(mx, mz);
      p.mx = len > 1 ? mx / len : mx;
      p.mz = len > 1 ? mz / len : mz;
      if (Number.isFinite(msg.yaw)) p.yaw = Number(msg.yaw);
    } else if (msg.t === "set_profile") {
      p.name = String(msg.name || p.name).slice(0, 16);
      if (/^#[0-9a-fA-F]{6}$/.test(msg.color || "")) p.color = msg.color;
      const z = this.zones.get(p.zoneSlot);
      if (z && z.ownerId === p.id) { z.ownerName = p.name; z.ownerColor = p.color; }
      this.broadcast({ t: "profile", playerId: p.id, name: p.name, color: p.color });
    } else if (msg.t === "set_class") {
      if (COMBAT_CONFIG.classes[msg.classId]) {
        p.classId = msg.classId;
        this.send(ws, { t: "toast", message: "Класс: " + COMBAT_CONFIG.classes[msg.classId].name });
      }
    } else if (msg.t === "switch_world") {
      const target = msg.worldId === "astral" ? "astral" : "skyhaven";
      p.worldId = target;
      p.arenaId = target === "astral" ? "sanctuary" : "hub";
      p.x = 0; p.z = 0; p.vx = 0; p.vz = 0;
      this.send(ws, { t: "toast", message: target === "astral" ? "Астральный Разлом" : "Небесный Хаб" });
    } else if (msg.t === "travel") {
      const aid = String(msg.arenaId || "hub");
      p.arenaId = aid;
      if (aid === "eclipse") {
        p.x = WORLDS_CONFIG.astral.arenaCenter.x;
        p.z = WORLDS_CONFIG.astral.arenaCenter.z + 6;
      } else if (COMBAT_CONFIG.arenas[aid]) {
        p.x = COMBAT_CONFIG.arenas[aid].cx;
        p.z = COMBAT_CONFIG.arenas[aid].cz + 4;
      } else {
        p.x = 0; p.z = 4;
      }
    } else if (msg.t === "return_base") {
      const org = getZoneOrigin(ECONOMY_CONFIG, p.zoneSlot);
      p.arenaId = "hub";
      p.x = org.cx; p.z = org.cz;
    } else if (msg.t === "collect_chest") {
      const z = this.zones.get(p.zoneSlot);
      if (z && z.chestCash > 0) {
        const amt = Math.floor(z.chestCash);
        z.cash += amt;
        z.chestCash = 0;
        this.broadcast({ t: "eco", zones: Array.from(this.zones.values()), events: [{ type: "collect", slot: z.slot, amount: amt }] }, "skyhaven");
      }
    } else if (msg.t === "eco_action") {
      this.handleEcoAction(ws, p, msg);
    } else if (msg.t === "w2_action") {
      this.handleW2Action(ws, p, msg);
    } else if (msg.t === "upgrade_relic") {
      const rid = msg.relicId;
      const rc = COMBAT_CONFIG.relics[rid];
      if (!rc) return;
      const cur = p.relics[rid] || 0;
      if (cur >= rc.maxLevel) return;
      const cost = rc.costs[cur];
      if ((p.seals || 0) < cost) { this.send(ws, { t: "toast", message: "Недостаточно печатей" }); return; }
      p.seals -= cost;
      p.relics[rid] = cur + 1;
      this.send(ws, { t: "toast", message: rc.name + " Lv." + p.relics[rid] });
    } else if (msg.t === "cast") {
      const skill = String(msg.skill || "basic");
      const aimX = Number.isFinite(msg.aimX) ? Number(msg.aimX) : p.x;
      const aimZ = Number.isFinite(msg.aimZ) ? Number(msg.aimZ) : p.z;
      const cls = COMBAT_CONFIG.classes[p.classId] || COMBAT_CONFIG.classes.pyro;
      const col = cls.color || "#38bdf8";
      this.combat.fx = [{ type: skill === "q" || skill === "r" ? "ring" : "cast", x: p.x, z: p.z, tx: aimX, tz: aimZ, r: skill === "r" ? 5.5 : 2.6, color: col }];
      const ar = this.combat.arenas[p.arenaId];
      if (ar && Array.isArray(ar.enemies) && ar.enemies.length > 0) {
        const z = this.zones.get(p.zoneSlot);
        const def = z ? (z.wallLvl * ECONOMY_CONFIG.wall.defensePerLevel + z.turretLvl * ECONOMY_CONFIG.turret.defensePerLevel) : 0;
        const st = computePlayerCombatStats(COMBAT_CONFIG, p.classId, p.relics, def);
        const dmg = Math.round((skill === "basic" ? 18 : 42) * st.powerMul);
        const target = ar.enemies[0];
        target.hp = Math.max(0, target.hp - dmg);
        this.combat.fx.push({ type: "dmg", x: target.x, z: target.z, amount: dmg, color: col });
        if (target.hp <= 0) {
          ar.enemies.shift();
          p.seals = (p.seals || 0) + 1;
          p.w2.ess = (p.w2.ess || 0) + Math.round(15 * computeAstralMultiplier(WORLDS_CONFIG, p.w2.runes, p.w2.frg));
          this.send(ws, { t: "toast", message: "Цель повержена! +1 печать" });
        }
      }
      this.broadcast({ t: "combat", arenas: this.combat.arenas, cds: this.combat.cds, fx: this.combat.fx });
    } else if (msg.t === "reset_player") {
      p.x = 0; p.z = 4; p.vx = 0; p.vz = 0; p.yaw = 0;
      p.worldId = "skyhaven"; p.arenaId = "hub";
      p.seals = 0; p.relics = { bastion: 0, fury: 0, haste: 0, vitality: 0 };
      p.w2 = { ess: 40, sh: 0, dep: 1, runes: [1, 0, 0], frg: 0, clr: 0 };
      this.send(ws, { t: "reset_ok", x: p.x, z: p.z, yaw: p.yaw });
    }
  }

  handleEcoAction(ws, p, msg) {
    const z = this.zones.get(p.zoneSlot);
    if (!z) return;
    const cnt = Math.max(1, this.zones.size);
    const ECO = ECONOMY_CONFIG;
    let cost = null, text = "Апгрейд!";

    if (msg.action === "buy_or_upgrade_dropper") {
      const idx = Number(msg.slotIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= ECO.droppers.maxSlots) return;
      const cur = z.droppers[idx] || 0;
      cost = getDropperActionCost(ECO, idx, cur, cnt);
      if (cost === null || z.cash < cost) return;
      z.cash -= cost;
      z.droppers[idx] = cur + 1;
      text = `Дроппер #${idx + 1} T${z.droppers[idx]}`;
    } else if (msg.action === "upgrade_conveyor" && z.convLvl < ECO.conveyor.maxLevel) {
      cost = getScaledLevelCost(ECO, ECO.conveyor.baseCost, ECO.conveyor.costMult, z.convLvl - 1, cnt);
      if (z.cash < cost) return;
      z.cash -= cost; z.convLvl += 1; text = `Конвейер Lv.${z.convLvl}`;
    } else if (msg.action === "upgrade_chest" && z.chestLvl < ECO.chest.maxLevel) {
      cost = getScaledLevelCost(ECO, ECO.chest.baseCost, ECO.chest.costMult, z.chestLvl - 1, cnt);
      if (z.cash < cost) return;
      z.cash -= cost; z.chestLvl += 1; text = `Сундук Lv.${z.chestLvl}`;
    } else if (msg.action === "upgrade_autocollect") {
      cost = getAutoCollectUpgradeCost(ECO, z.acLvl, cnt);
      if (cost === null || z.cash < cost) return;
      z.cash -= cost; z.acLvl += 1; text = `Автосбор Lv.${z.acLvl}`;
    } else if (msg.action === "upgrade_wall" && z.wallLvl < ECO.wall.maxLevel) {
      cost = getScaledLevelCost(ECO, ECO.wall.baseCost, ECO.wall.costMult, z.wallLvl, cnt);
      if (z.cash < cost) return;
      z.cash -= cost; z.wallLvl += 1; text = `Стены Lv.${z.wallLvl}`;
    } else if (msg.action === "upgrade_turret" && z.turretLvl < ECO.turret.maxLevel) {
      cost = getScaledLevelCost(ECO, ECO.turret.baseCost, ECO.turret.costMult, z.turretLvl, cnt);
      if (z.cash < cost) return;
      z.cash -= cost; z.turretLvl += 1; text = `Турели Lv.${z.turretLvl}`;
    } else {
      return;
    }

    this.broadcast({ t: "eco", zones: Array.from(this.zones.values()), events: [{ type: "upgrade", slot: z.slot, text }] }, "skyhaven");
  }

  handleW2Action(ws, p, msg) {
    const WLD = WORLDS_CONFIG;
    const w2 = p.w2;
    if (msg.action === "upgrade_rune") {
      const idx = Number(msg.runeIndex);
      const rCfg = WLD.astral.runes[idx];
      if (!rCfg) return;
      const lvl = w2.runes[idx] || 0;
      const cost = getRuneUpgradeCost(WLD, idx, lvl);
      if (cost === null || w2.ess < cost) return;
      w2.ess -= cost;
      w2.runes[idx] = lvl + 1;
      this.send(ws, { t: "toast", message: `${rCfg.name} Lv.${w2.runes[idx]}` });
    } else if (msg.action === "upgrade_forge") {
      const cost = getForgeUpgradeCost(WLD, w2.frg);
      if (cost === null || w2.ess < cost) return;
      w2.ess -= cost;
      w2.frg += 1;
      this.send(ws, { t: "toast", message: `Кузница Lv.${w2.frg}` });
    } else if (msg.action === "start_expedition") {
      p.arenaId = "eclipse";
      p.x = WLD.astral.arenaCenter.x; p.z = WLD.astral.arenaCenter.z + 5;
      this.combat.arenas.eclipse = {
        mode: "expedition", phaseState: "active",
        enemies: [{ id: "e1", name: "Страж Разлома", kind: "brute", x: WLD.astral.arenaCenter.x, z: WLD.astral.arenaCenter.z, yaw: 0, r: 1.1, hp: 180, maxHp: 180, boss: false }],
        projs: [], telegraphs: [],
      };
      this.broadcast({ t: "combat", arenas: this.combat.arenas, cds: this.combat.cds, fx: [] });
    } else if (msg.action === "summon_gigaboss") {
      p.arenaId = "eclipse";
      p.x = WLD.astral.arenaCenter.x; p.z = WLD.astral.arenaCenter.z + 7;
      this.combat.arenas.eclipse = {
        mode: "gigaboss", phaseState: "active",
        enemies: [{ id: "giga", name: WLD.gigaBoss.name, kind: "boss", x: WLD.astral.arenaCenter.x, z: WLD.astral.arenaCenter.z, yaw: 0, r: 1.8, hp: 900, maxHp: 900, boss: true, giga: true, phase: 1 }],
        projs: [], telegraphs: [],
      };
      this.combat.fx = [{ type: "awaken", x: WLD.astral.arenaCenter.x, z: WLD.astral.arenaCenter.z, text: WLD.gigaBoss.name + " пробудился!", color: "#f43f5e" }];
      this.broadcast({ t: "combat", arenas: this.combat.arenas, cds: this.combat.cds, fx: this.combat.fx });
    }
  }

  onTick() {
    if (this.sockets.size === 0) return;
    const cnt = Math.max(1, this.zones.size);
    const ECO = ECONOMY_CONFIG;

    for (const p of this.players.values()) {
      if (!p.online) continue;
      const spd = 7.5;
      p.vx = p.mx * spd;
      p.vz = p.mz * spd;
      p.x += p.vx * DT;
      p.z += p.vz * DT;
      const r = Math.hypot(p.x, p.z);
      if (r > ISLAND_RADIUS - 0.6) {
        p.x *= (ISLAND_RADIUS - 0.6) / r;
        p.z *= (ISLAND_RADIUS - 0.6) / r;
      }
    }

    const ecoEvents = [];
    for (const z of this.zones.values()) {
      const st = computeZoneStats(ECO, z, cnt);
      z.spawnAcc = (z.spawnAcc || 0) + DT;
      if (z.spawnAcc >= 1.2) {
        z.spawnAcc = 0;
        const activeTier = z.droppers.find((t) => t > 0) || 1;
        const val = ECO.droppers.tiers[Math.min(ECO.droppers.tiers.length - 1, activeTier - 1)].baseValue;
        if (z.items.length < st.maxItems) z.items.push([val, activeTier, 0]);
      }
      const nextItems = [];
      for (const it of z.items) {
        const prog = (it[2] || 0) + (st.conveyorSpeed * DT) / ECO.conveyorLength;
        if (prog >= 1) {
          const add = Math.min(it[0], Math.max(0, st.chestCapacity - z.chestCash));
          if (add > 0) {
            z.chestCash += add;
            ecoEvents.push({ type: "chest_in", slot: z.slot, amount: add });
          }
        } else {
          nextItems.push([it[0], it[1], prog]);
        }
      }
      z.items = nextItems;

      if (z.acLvl > 0 && z.chestCash > 0) {
        z.autoAcc = (z.autoAcc || 0) + DT;
        const interval = Math.max(4, ECO.autoCollect.baseIntervalSec - (z.acLvl - 1) * ECO.autoCollect.intervalStepSec);
        if (z.autoAcc >= interval) {
          z.autoAcc = 0;
          const amt = Math.floor(z.chestCash);
          z.cash += amt;
          z.chestCash = 0;
          ecoEvents.push({ type: "autocollect", slot: z.slot, amount: amt });
        }
      }
    }

    this.broadcast({ t: "snap", players: this.serializePlayers() });
    if (ecoEvents.length > 0) {
      this.broadcast({ t: "eco", zones: Array.from(this.zones.values()), events: ecoEvents }, "skyhaven");
    }
  }

  onClose(ws, meta) {
    this.sockets.delete(ws);
    this.recalcTabs();
    if (meta.playerId) {
      const p = this.players.get(meta.playerId);
      if (p && !p.online) {
        this.broadcast({ t: "player_left", playerId: p.id });
        this.saveSnapshot().catch(() => {});
      }
    }
  }
}
