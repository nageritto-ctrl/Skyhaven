import "/client_globals.js";
import { createRenderer, zoneLocalToWorld } from "/client_render.js";

var ECO = window.ECONOMY_CONFIG, CMB = window.COMBAT_CONFIG, WLD = window.WORLDS_CONFIG;
var COLORS = ["#4fd1c5", "#63b3ed", "#f6ad55", "#fc8181", "#b794f4", "#68d391"];
var ROOM_RE = /^[A-Z0-9]{4,8}$/, MAX_SPEED = 7.5, ACCEL = 42.0, FRICTION = 28.0, PLAYER_RADIUS = 0.6;

function fmtMoney(n) { var v = Math.floor(Number(n) || 0); return v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : v >= 1e4 ? "$" + (v / 1e3).toFixed(1) + "K" : "$" + v; }
function randTok(n) { var c = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-", a = new Uint8Array(n), o = ""; crypto.getRandomValues(a); for (var i = 0; i < n; i++) o += c[a[i] % c.length]; return o; }
function randRoom() { var c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", a = new Uint8Array(4), o = ""; crypto.getRandomValues(a); for (var i = 0; i < 4; i++) o += c[a[i] % c.length]; return o; }
function lsGet(k, f) { try { var v = localStorage.getItem(k); return v !== null ? v : f; } catch { return f; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch {} }

var up = new URLSearchParams(location.search), initRoom = (up.get("room") || "").trim().toUpperCase();
if (!ROOM_RE.test(initRoom)) { initRoom = "HUB1"; var u = new URL(location.href); u.searchParams.set("room", initRoom); history.replaceState(null, "", u.toString()); }

var playerId = lsGet("skyhaven_pid", "");
if (!/^[a-zA-Z0-9_-]{8,48}$/.test(playerId)) { playerId = "p_" + randTok(14); lsSet("skyhaven_pid", playerId); }
var sessionToken = lsGet("skyhaven_tok", "");
if (!/^[a-zA-Z0-9_-]{16,64}$/.test(sessionToken)) { sessionToken = randTok(28); lsSet("skyhaven_tok", sessionToken); }

var prefs = {
  name: lsGet("skyhaven_name", "Игрок_" + playerId.slice(2, 6)),
  color: lsGet("skyhaven_color", COLORS[Math.floor(Math.random() * COLORS.length)]),
  quality: lsGet("skyhaven_quality", "medium"),
  shadows: lsGet("skyhaven_shadows", "blob"),
  dayNight: lsGet("skyhaven_daynight", "auto"),
  joyMode: lsGet("skyhaven_joy", "auto"),
  muted: lsGet("skyhaven_muted", "0") === "1",
  volMaster: Number(lsGet("skyhaven_vm", "65")) || 65,
  volSfx: Number(lsGet("skyhaven_vs", "75")) || 75,
  volMusic: Number(lsGet("skyhaven_vmus", "40")) || 40,
};

var currentRoom = initRoom, isTouch = matchMedia("(pointer: coarse)").matches || ("ontouchstart" in window);

// --- Web Audio API Synthesizer (Master + SFX + Background Music Loop) ---
var audioCtx = null, masterGain = null, sfxGain = null, musicGain = null, musicStep = 0, musicTimer = null;
function syncAudioGains() {
  if (!audioCtx) return;
  masterGain.gain.value = prefs.muted ? 0 : (prefs.volMaster / 100);
  sfxGain.gain.value = prefs.volSfx / 100;
  musicGain.gain.value = prefs.volMusic / 100;
}
function ensureAudio() {
  if (!audioCtx) {
    var Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain(); sfxGain = audioCtx.createGain(); musicGain = audioCtx.createGain();
    sfxGain.connect(masterGain); musicGain.connect(masterGain); masterGain.connect(audioCtx.destination);
    syncAudioGains();
  }
  if (audioCtx.state === "suspended") audioCtx.resume().catch(function () {});
  if (!musicTimer) {
    musicTimer = setInterval(function () {
      if (!audioCtx || audioCtx.state !== "running" || prefs.muted || prefs.volMaster <= 0 || prefs.volMusic <= 0) return;
      var notes = localPlayer.worldId === "astral" ? [220, 261.63, 311.13, 392, 466.16, 392, 311.13, 261.63] : [261.63, 293.66, 329.63, 392, 440, 392, 329.63, 293.66];
      var f = notes[musicStep++ % notes.length], now = audioCtx.currentTime;
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = localPlayer.worldId === "astral" ? "triangle" : "sine"; o.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.045, now + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
      o.connect(g); g.connect(musicGain); o.start(now); o.stop(now + 0.6);
    }, 620);
  }
}
function playSfx(freq, dur, type, mul) {
  if (prefs.muted || prefs.volMaster <= 0 || prefs.volSfx <= 0) return;
  ensureAudio(); if (!audioCtx || audioCtx.state !== "running") return;
  var now = audioCtx.currentTime, o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type || "sine"; o.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.14 * (mul || 1), now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g); g.connect(sfxGain); o.start(now); o.stop(now + dur + 0.02);
}

// --- DOM & Floating Label Pool ---
var $ = function (id) { return document.getElementById(id); };
var glCanvas = $("gl"), hudCanvas = $("hud2d"), fxLayer = $("fx-layer");
var renderer = createRenderer(glCanvas, hudCanvas, ECO, CMB, WLD);

var labelPool = [];
for (var li = 0; li < 32; li++) {
  var el = document.createElement("div");
  el.className = "float-label";
  fxLayer.appendChild(el);
  labelPool.push({ el: el, active: false, wx: 0, wy: 1.5, wz: 0, age: 0, life: 1.0, vy: 1.2 });
}
var labelCursor = 0;
function spawnFloatLabel(wx, wy, wz, text, color, life) {
  var item = labelPool[labelCursor];
  labelCursor = (labelCursor + 1) % labelPool.length;
  item.active = true; item.wx = wx; item.wy = wy; item.wz = wz;
  item.age = 0; item.life = life || 1.05; item.vy = 1.35;
  item.el.textContent = text;
  item.el.style.color = color || "#f8fafc";
  item.el.style.display = "block";
  item.el.style.opacity = "1";
}

// --- Runtime Client State ---
var ws = null, reconnectAttempt = 0, reconnectTimer = null, pingTimer = null;
var connected = false, islandRadius = 22.0, maxPlayers = 16;
var myZoneSlot = 0, myIsZoneOwner = false, selectedZoneSlot = 0;
var zonesMap = new Map(), remotePlayers = new Map(), combatArenas = {}, visualFx = [], myCooldowns = {};

var localPlayer = {
  id: playerId, name: prefs.name, color: prefs.color,
  x: 0, y: 0, z: 0, vx: 0, vz: 0, yaw: 0, walkPhase: 0,
  worldId: "skyhaven", arenaId: "hub", zoneSlot: 0, classId: "pyro",
  hp: 110, maxHp: 110, shield: 0, res: 0, resMax: 100, seals: 0,
  relics: { bastion: 0, fury: 0, haste: 0, vitality: 0 },
  w2: { ess: 40, sh: 0, dep: 1, runes: [1, 0, 0], frg: 0, clr: 0 },
};

var cam = { targetX: 0, targetZ: 0, yaw: 0.45, pitch: 0.62, dist: 19.5 };
var keys = new Set(), joyVec = { x: 0, z: 0, active: false }, seqCounter = 0, lastInSentAt = 0;
var lastRenderTime = performance.now(), cssW = window.innerWidth, cssH = window.innerHeight, lastProjectFn = null;
var toastTimer = null, resetConfirmTimer = null;

function showToast(msg) {
  var t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
}

function setBanner(text, show) {
  var b = $("banner");
  if (show) { $("banner-text").textContent = text; b.classList.add("show"); }
  else b.classList.remove("show");
}

function setConnStatus(state, text) {
  var dot = $("status-dot");
  dot.className = "dot" + (state === "ok" ? " ok" : state === "err" ? " err" : "");
  $("status-text").textContent = text;
}

function sendWs(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    try { ws.send(JSON.stringify(obj)); } catch {}
  }
}

// --- Canvas Sizing & Quality DPR ---
function updateCanvasSize() {
  cssW = Math.max(1, window.innerWidth);
  cssH = Math.max(1, window.innerHeight);
  var maxDpr = prefs.quality === "low" ? 1.0 : prefs.quality === "medium" ? 1.5 : 2.0;
  var dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  glCanvas.width = Math.round(cssW * dpr);
  glCanvas.height = Math.round(cssH * dpr);
  hudCanvas.width = Math.round(cssW * dpr);
  hudCanvas.height = Math.round(cssH * dpr);
  var hCtx = hudCanvas.getContext("2d");
  if (hCtx) hCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", updateCanvasSize);
updateCanvasSize();

function updateJoyVisibility() {
  var show = prefs.joyMode === "on" || (prefs.joyMode === "auto" && isTouch);
  $("joy-zone").classList.toggle("active", show);
  $("zoom-controls").classList.toggle("show", show || isTouch);
}
updateJoyVisibility();

// --- WebSocket Connection & Handling ---
function connectWs() {
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (ws) { try { ws.close(); } catch {} ws = null; }
  setConnStatus("warn", "Подключение...");
  var proto = location.protocol === "https:" ? "wss:" : "ws:";
  var url = proto + "//" + location.host + "/ws?room=" + encodeURIComponent(currentRoom);
  ws = new WebSocket(url);

  ws.onopen = function () {
    reconnectAttempt = 0;
    connected = true;
    setConnStatus("ok", "В сети");
    setBanner("", false);
    sendWs({ t: "hello", playerId: playerId, sessionToken: sessionToken, name: prefs.name, color: prefs.color });
    clearInterval(pingTimer);
    pingTimer = setInterval(function () {
      if (connected) sendWs({ t: "ping", ts: Date.now() });
    }, 2000);
  };

  ws.onmessage = function (ev) {
    var msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (!msg || typeof msg.t !== "string") return;

    if (msg.t === "pong") {
      var rtt = Math.max(1, Date.now() - (msg.ts || Date.now()));
      $("ping-pill").textContent = rtt + " мс";
    } else if (msg.t === "welcome") {
      islandRadius = msg.islandRadius || 22.0;
      maxPlayers = msg.maxPlayers || 16;
      myZoneSlot = msg.zoneSlot || 0;
      myIsZoneOwner = !!msg.isZoneOwner;
      selectedZoneSlot = myZoneSlot;
      $("room-label").textContent = msg.roomCode || currentRoom;
      $("room-input").value = msg.roomCode || currentRoom;
      applyPlayersArray(msg.players || [], true);
      applyZonesArray(msg.zones || []);
      if (msg.combat) applyCombatPayload(msg.combat);
      cam.targetX = localPlayer.x;
      cam.targetZ = localPlayer.z;
      refreshAllUi();
    } else if (msg.t === "snap") {
      applyPlayersArray(msg.players || [], false);
      updateTopHud();
      updateCombatHud();
    } else if (msg.t === "eco") {
      applyZonesArray(msg.zones || []);
      handleEcoEvents(msg.events || []);
      updateTopHud();
      if ($("tycoon-drawer").classList.contains("open")) renderTycoonOrWorld2Drawer();
    } else if (msg.t === "combat") {
      applyCombatPayload(msg);
      updateCombatHud();
      updateBossBar();
      if ($("tycoon-drawer").classList.contains("open") && localPlayer.worldId === "astral") renderTycoonOrWorld2Drawer();
      if ($("combat-drawer").classList.contains("open")) renderCombatDrawer();
    } else if (msg.t === "player_join" && msg.player) {
      if (msg.player.id !== playerId) {
        upsertRemotePlayer(msg.player, true);
        updatePlayerCountHud();
      }
    } else if (msg.t === "player_left") {
      remotePlayers.delete(msg.playerId);
      updatePlayerCountHud();
    } else if (msg.t === "profile") {
      if (msg.playerId === playerId) {
        localPlayer.name = msg.name; localPlayer.color = msg.color;
      } else {
        var rp = remotePlayers.get(msg.playerId);
        if (rp) { rp.name = msg.name; rp.color = msg.color; }
      }
    } else if (msg.t === "reset_ok") {
      localPlayer.x = msg.x || 0; localPlayer.z = msg.z || 0; localPlayer.yaw = msg.yaw || 0;
      localPlayer.vx = 0; localPlayer.vz = 0; localPlayer.worldId = "skyhaven"; localPlayer.arenaId = "hub";
      cam.targetX = localPlayer.x; cam.targetZ = localPlayer.z;
      showToast("Прогресс сброшен");
      refreshAllUi();
    } else if (msg.t === "toast") {
      showToast(msg.message || "");
      playSfx(520, 0.12, "triangle", 0.7);
    } else if (msg.t === "error") {
      setBanner(msg.message || "Ошибка соединения", true);
      showToast(msg.message || "Ошибка");
    }
  };

  ws.onclose = function (ev) {
    connected = false;
    clearInterval(pingTimer);
    setConnStatus("err", "Отключено");
    if (ev.code === 4001 || ev.code === 4002 || ev.code === 4003) {
      setBanner(ev.reason || "Соединение закрыто сервером", true);
      return;
    }
    var delay = Math.min(8000, 1000 * Math.pow(1.6, reconnectAttempt++));
    setBanner("Связь потеряна. Повтор через " + (delay / 1000).toFixed(1) + "с", true);
    reconnectTimer = setTimeout(connectWs, delay);
  };

  ws.onerror = function () { setConnStatus("err", "Ошибка"); };
}

function applyPlayersArray(list, isInit) {
  var seen = new Set();
  for (var i = 0; i < list.length; i++) {
    var p = list[i];
    seen.add(p.id);
    if (p.id === playerId) {
      var prevWorld = localPlayer.worldId;
      localPlayer.name = p.name; localPlayer.color = p.color;
      localPlayer.zoneSlot = p.zoneSlot; localPlayer.worldId = p.worldId || "skyhaven";
      localPlayer.arenaId = p.arenaId || "hub"; localPlayer.classId = p.classId || "pyro";
      localPlayer.hp = p.hp; localPlayer.maxHp = p.maxHp; localPlayer.shield = p.shield;
      localPlayer.res = p.res; localPlayer.resMax = p.resMax; localPlayer.seals = p.seals || 0;
      localPlayer.relics = p.relics || localPlayer.relics;
      if (p.w2) localPlayer.w2 = p.w2;
      myZoneSlot = p.zoneSlot;
      $("tabs-badge").style.display = p.tabs > 1 ? "inline" : "none";
      $("tabs-badge").textContent = p.tabs > 1 ? ("+" + (p.tabs - 1) + " вкл.") : "";

      if (isInit || prevWorld !== localPlayer.worldId || Math.hypot(p.x - localPlayer.x, p.z - localPlayer.z) > 2.4) {
        localPlayer.x = p.x; localPlayer.z = p.z; localPlayer.vx = p.vx || 0; localPlayer.vz = p.vz || 0;
        if (isInit || prevWorld !== localPlayer.worldId) { localPlayer.yaw = p.yaw || 0; cam.targetX = p.x; cam.targetZ = p.z; }
        if (prevWorld !== localPlayer.worldId) refreshAllUi();
      } else {
        localPlayer.x += (p.x - localPlayer.x) * 0.25;
        localPlayer.z += (p.z - localPlayer.z) * 0.25;
      }
    } else {
      upsertRemotePlayer(p, isInit);
    }
  }
  for (var rid of remotePlayers.keys()) {
    if (!seen.has(rid)) remotePlayers.delete(rid);
  }
  updatePlayerCountHud();
}

function upsertRemotePlayer(p, snap) {
  var ex = remotePlayers.get(p.id);
  if (!ex || snap || ex.worldId !== (p.worldId || "skyhaven")) {
    remotePlayers.set(p.id, {
      id: p.id, name: p.name, color: p.color, worldId: p.worldId || "skyhaven", arenaId: p.arenaId || "hub",
      classId: p.classId || "pyro", x: p.x, z: p.z, tx: p.x, tz: p.z, yaw: p.yaw || 0, tyaw: p.yaw || 0,
      speed: Math.hypot(p.vx || 0, p.vz || 0), walkPhase: 0,
    });
  } else {
    ex.name = p.name; ex.color = p.color; ex.worldId = p.worldId || "skyhaven";
    ex.arenaId = p.arenaId || "hub"; ex.classId = p.classId || "pyro";
    ex.tx = p.x; ex.tz = p.z; ex.tyaw = p.yaw || 0;
    ex.speed = Math.hypot(p.vx || 0, p.vz || 0);
  }
}

function applyZonesArray(list) {
  zonesMap.clear();
  for (var i = 0; i < list.length; i++) zonesMap.set(list[i].slot, list[i]);
  if (!zonesMap.has(selectedZoneSlot) && zonesMap.size > 0) {
    selectedZoneSlot = zonesMap.has(myZoneSlot) ? myZoneSlot : zonesMap.keys().next().value;
  }
  renderZoneSwitcher();
}

function handleEcoEvents(events) {
  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    if (!zonesMap.has(ev.slot)) continue;
    var org = window.getZoneOrigin(ECO, ev.slot);
    var ch = zoneLocalToWorld(org, 0, 3.35);
    if (ev.type === "chest_in") {
      if (localPlayer.worldId === "skyhaven") {
        spawnFloatLabel(ch.x, 1.9, ch.z, "+" + fmtMoney(ev.amount), "#fbbf24", 0.9);
      }
    } else if (ev.type === "collect" || ev.type === "autocollect") {
      if (localPlayer.worldId === "skyhaven") {
        spawnFloatLabel(ch.x, 2.2, ch.z, "Собрано " + fmtMoney(ev.amount), "#4ade80", 1.15);
        renderer.spawnParticles(ch.x, 1.0, ch.z, "#fbbf24", 10, 3.2, prefs.quality);
      }
      if (ev.slot === myZoneSlot) playSfx(ev.type === "collect" ? 660 : 540, 0.14, "sine", 0.8);
    } else if (ev.type === "upgrade") {
      if (localPlayer.worldId === "skyhaven") {
        spawnFloatLabel(org.cx, 2.2, org.cz, ev.text || "Апгрейд!", "#38bdf8", 1.25);
        renderer.spawnParticles(org.cx, 1.2, org.cz, "#38bdf8", 14, 4.0, prefs.quality);
      }
      if (ev.slot === myZoneSlot) playSfx(780, 0.18, "triangle", 0.9);
    }
  }
}

function applyCombatPayload(data) {
  combatArenas = data.arenas || {};
  if (data.cds && data.cds[playerId]) myCooldowns = data.cds[playerId];
  var fxList = data.fx || [];
  for (var i = 0; i < fxList.length; i++) {
    var fx = fxList[i];
    if (fx.type === "ring" || fx.type === "cast") {
      visualFx.push({ type: fx.type, x: fx.x, z: fx.z, tx: fx.tx || fx.x, tz: fx.tz || fx.z, r: fx.r || 1, color: fx.color || "#38bdf8", age: 0 });
      renderer.spawnParticles(fx.tx || fx.x, 0.9, fx.tz || fx.z, fx.color || "#38bdf8", 8, 3.6, prefs.quality);
      playSfx(fx.type === "ring" ? 280 : 420, 0.12, "sawtooth", 0.55);
    } else if (fx.type === "dmg") {
      spawnFloatLabel(fx.x + (Math.random() - 0.5) * 0.5, 1.8, fx.z, "-" + fx.amount, fx.color || "#ef4444", 0.85);
      renderer.spawnParticles(fx.x, 1.0, fx.z, fx.color || "#ef4444", 6, 3.0, prefs.quality);
    } else if (fx.type === "text" || fx.type === "awaken") {
      spawnFloatLabel(fx.x, 2.5, fx.z, fx.text, fx.color || "#fbbf24", fx.type === "awaken" ? 2.2 : 1.3);
      if (fx.type === "awaken") {
        renderer.spawnParticles(fx.x, 1.5, fx.z, "#f43f5e", 26, 6.0, prefs.quality);
        showToast(fx.text);
        playSfx(140, 0.45, "sawtooth", 1.0);
      }
    }
  }
}

// --- HUD & Drawers ---
function updatePlayerCountHud() {
  $("players-count").textContent = (1 + remotePlayers.size) + "/" + maxPlayers;
}

function updateTopHud() {
  var myZ = zonesMap.get(myZoneSlot);
  if (myZ) {
    var st = window.computeZoneStats(ECO, myZ, Math.max(1, zonesMap.size));
    $("cash-val").textContent = fmtMoney(myZ.cash);
    $("rate-val").textContent = "+" + fmtMoney(st.incomePerSec) + "/с";
    $("chest-pill").textContent = "Сундук: " + fmtMoney(myZ.chestCash);
    $("collect-btn").disabled = localPlayer.worldId !== "skyhaven" || myZ.chestCash <= 0;
  } else {
    $("cash-val").textContent = "$0"; $("rate-val").textContent = "+0/с";
    $("chest-pill").textContent = "Сундук: $0"; $("collect-btn").disabled = true;
  }
  $("seals-val").textContent = String(localPlayer.seals || 0);
  $("ess-val").textContent = String((localPlayer.w2 && localPlayer.w2.ess) || 0);
  var inAstral = localPlayer.worldId === "astral";
  $("world-switch-btn").textContent = inAstral ? "Мир 1: Небесный Хаб" : "Мир 2: Разлом";
  $("shop-toggle-btn").textContent = inAstral ? "Руны / Экспедиция" : "База / Апгрейды";
  $("return-base-btn").textContent = inAstral ? "В Святилище" : "На базу";
}

function updateCombatHud() {
  var cls = CMB.classes[localPlayer.classId] || CMB.classes.pyro;
  var hpPct = Math.max(0, Math.min(100, (localPlayer.hp / Math.max(1, localPlayer.maxHp)) * 100));
  $("hp-txt").textContent = Math.max(0, Math.round(localPlayer.hp)) + (localPlayer.shield > 0 ? ("+" + Math.round(localPlayer.shield)) : "") + "/" + Math.round(localPlayer.maxHp);
  $("hp-fill").style.width = hpPct + "%";

  $("res-name").textContent = myCooldowns.ovh ? "ПЕРЕГРЕВ!" : cls.resourceName;
  var resPct = Math.max(0, Math.min(100, (localPlayer.res / Math.max(1, localPlayer.resMax)) * 100));
  $("res-fill").style.width = resPct + "%";
  $("res-fill").style.background = myCooldowns.ovh ? "#ef4444" : cls.color;
  $("res-txt").textContent = cls.id === "cryo" ? (Math.floor(localPlayer.res) + "/" + localPlayer.resMax) : String(Math.floor(localPlayer.res));

  $("sk-basic-lbl").textContent = cls.basic.name;
  $("sk-q-lbl").textContent = cls.skills.q.name;
  $("sk-r-lbl").textContent = cls.skills.r.name;
  $("sk-t-lbl").textContent = cls.skills.t.name;

  ["q", "r", "t"].forEach(function (k) {
    var cd = Number(myCooldowns[k]) || 0;
    var el = $("cd-" + k);
    if (cd > 0.05) { el.textContent = cd.toFixed(1); el.classList.add("show"); }
    else { el.textContent = ""; el.classList.remove("show"); }
  });
}

function updateBossBar() {
  var ar = combatArenas[localPlayer.arenaId];
  var boss = null;
  if (ar && ar.enemies) {
    for (var i = 0; i < ar.enemies.length; i++) if (ar.enemies[i].boss) { boss = ar.enemies[i]; break; }
  }
  var wrap = $("boss-bar-wrap");
  if (!boss) { wrap.classList.remove("show"); return; }
  wrap.classList.add("show");
  var stageTxt = boss.giga ? (boss.phase === "awakening" ? " [ПРОБУЖДЕНИЕ! ИММУНИТЕТ]" : (" [Стадия " + boss.phase + "]")) : (boss.phase === 2 ? " [Ярость]" : "");
  $("boss-name-lbl").textContent = boss.name + stageTxt;
  $("boss-hp-lbl").textContent = boss.hp + " / " + boss.maxHp;
  $("boss-hp-fill").style.width = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100)) + "%";
  $("boss-sub-lbl").textContent = ar.mode === "gigaboss" ? "Арена Затмения · Мир 2" : (CMB.arenas[localPlayer.arenaId]?.name || "Арена");
}

function renderZoneSwitcher() {
  var host = $("zone-switcher");
  host.innerHTML = "";
  var sorted = Array.from(zonesMap.values()).sort(function (a, b) { return a.slot - b.slot; });
  for (var i = 0; i < sorted.length; i++) {
    var z = sorted[i];
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn zone-tab" + (z.slot === selectedZoneSlot ? " active" : "");
    btn.textContent = (z.ownerId === playerId ? "Моя база" : z.ownerName) + " #" + (z.slot + 1);
    btn.dataset.slot = String(z.slot);
    btn.onclick = (function (sl) {
      return function () {
        selectedZoneSlot = sl;
        renderZoneSwitcher();
        if ($("tycoon-drawer").classList.contains("open")) renderTycoonOrWorld2Drawer();
      };
    })(z.slot);
    host.appendChild(btn);
  }
}

function makeUpgradeCard(title, desc, btnText, disabled, dotColor, onClick) {
  var card = document.createElement("div");
  card.className = "upgrade-card";
  var info = document.createElement("div");
  info.className = "upgrade-info";
  var nm = document.createElement("div");
  nm.className = "upgrade-name";
  if (dotColor) {
    var d = document.createElement("span");
    d.className = "tier-dot"; d.style.background = dotColor;
    nm.appendChild(d);
  }
  nm.appendChild(document.createTextNode(title));
  var ds = document.createElement("div");
  ds.className = "upgrade-desc"; ds.textContent = desc;
  info.appendChild(nm); info.appendChild(ds);
  var btn = document.createElement("button");
  btn.type = "button"; btn.className = "btn btn-accent";
  btn.textContent = btnText; btn.disabled = !!disabled;
  btn.onclick = onClick;
  card.appendChild(info); card.appendChild(btn);
  return card;
}

function renderTycoonOrWorld2Drawer() {
  var shop = $("shop-content");
  shop.innerHTML = "";

  if (localPlayer.worldId === "astral") {
    var w2 = localPlayer.w2 || { ess: 0, sh: 0, dep: 1, runes: [1, 0, 0], frg: 0, clr: 0 };
    var mul = window.computeAstralMultiplier(WLD, w2.runes, w2.frg);
    $("drawer-zone-title").textContent = "Астральный Разлом (Мир 2)";
    $("drawer-zone-sub").textContent = "Множитель эссенции x" + mul + " · Осколки: " + w2.sh + " · Побед над Левиафаном: " + w2.clr;
    $("drawer-stats-grid").style.display = "none";

    var g1 = document.createElement("div"); g1.className = "shop-group-title"; g1.textContent = "Руны Затмения и Кузница";
    shop.appendChild(g1);

    for (var i = 0; i < WLD.astral.runes.length; i++) {
      var rCfg = WLD.astral.runes[i], rLvl = w2.runes[i] || 0;
      var rCost = window.getRuneUpgradeCost(WLD, i, rLvl);
      shop.appendChild(makeUpgradeCard(
        rCfg.name + " (Lv." + rLvl + "/6)",
        "+" + Math.round(rCfg.essenceBonus * 100) + "% эссенции за ур.",
        rCost === null ? "МАКС" : (rCost + " Эсс"),
        rCost === null || w2.ess < rCost,
        rCfg.color,
        (function (idx) { return function () { sendWs({ t: "w2_action", action: "upgrade_rune", runeIndex: idx }); }; })(i)
      ));
    }

    var fCost = window.getForgeUpgradeCost(WLD, w2.frg);
    shop.appendChild(makeUpgradeCard(
      "Кузница Затмения (Lv." + w2.frg + "/" + WLD.astral.forge.maxLevel + ")",
      "+" + Math.round(WLD.astral.forge.powerPerLevel * 100) + "% урона и +" + WLD.astral.forge.shieldPerLevel + " HP/ур.",
      fCost === null ? "МАКС" : (fCost + " Эсс"),
      fCost === null || w2.ess < fCost,
      "#fbbf24",
      function () { sendWs({ t: "w2_action", action: "upgrade_forge" }); }
    ));

    var g2 = document.createElement("div"); g2.className = "shop-group-title"; g2.textContent = "Трон Затмения (Арена Мира 2)";
    shop.appendChild(g2);
    var eclipseSt = combatArenas.eclipse;
    var busy = eclipseSt && eclipseSt.phaseState !== "idle" && eclipseSt.phaseState !== "cleared";
    shop.appendChild(makeUpgradeCard(
      "Экспедиция (Глубина " + w2.dep + "/" + WLD.astral.maxDepth + ")",
      "Волна элитных мобов, награда эссенцией и осколками",
      busy ? "Идёт бой" : "В бой",
      false, "#c084fc",
      function () { sendWs({ t: "w2_action", action: "start_expedition" }); $("tycoon-drawer").classList.remove("open"); }
    ));
    shop.appendChild(makeUpgradeCard(
      "Гига-Босс: " + WLD.gigaBoss.name,
      "2 стадии + фаза Пробуждения · +" + WLD.gigaBoss.rewardSeals + " печ., +" + WLD.gigaBoss.rewardEssence + " эсс.",
      busy ? "Идёт бой" : "Призвать",
      false, "#f43f5e",
      function () { sendWs({ t: "w2_action", action: "summon_gigaboss" }); $("tycoon-drawer").classList.remove("open"); }
    ));
    return;
  }

  $("drawer-stats-grid").style.display = "grid";
  var z = zonesMap.get(selectedZoneSlot);
  if (!z) {
    $("drawer-zone-title").textContent = "База не выбрана";
    $("drawer-zone-sub").textContent = "Ожидание синхронизации";
    return;
  }
  var cnt = Math.max(1, zonesMap.size);
  var st = window.computeZoneStats(ECO, z, cnt);
  var canEdit = z.ownerId === playerId || !myIsZoneOwner;
  $("drawer-zone-title").textContent = (z.ownerId === playerId ? "Моя база" : ("База: " + z.ownerName)) + " (#" + (z.slot + 1) + ")";
  $("drawer-zone-sub").textContent = canEdit ? ("Баланс: " + fmtMoney(z.cash) + " · Сундук: " + fmtMoney(z.chestCash) + "/" + fmtMoney(st.chestCapacity)) : "Режим просмотра базы союзника";
  $("stat-income").textContent = fmtMoney(st.incomePerSec) + "/с";
  $("stat-conv").textContent = st.conveyorSpeed + " м/с";
  $("stat-def").textContent = st.defense + " / 100";
  $("stat-aggro").textContent = st.aggroRange + " м";

  var dg = document.createElement("div"); dg.className = "shop-group-title"; dg.textContent = "Дропперы";
  shop.appendChild(dg);
  for (var s = 0; s < ECO.droppers.maxSlots; s++) {
    var curTier = z.droppers[s] || 0;
    var cost = window.getDropperActionCost(ECO, s, curTier, cnt);
    var tCfg = curTier > 0 ? ECO.droppers.tiers[curTier - 1] : null;
    var nextCfg = cost !== null ? ECO.droppers.tiers[curTier] : null;
    shop.appendChild(makeUpgradeCard(
      "Слот " + (s + 1) + ": " + (tCfg ? tCfg.name + " (T" + curTier + ")" : "Пусто"),
      nextCfg ? ("След.: " + nextCfg.name + " (+$" + nextCfg.baseValue + ")") : "Максимальный тир",
      cost === null ? "МАКС" : fmtMoney(cost),
      !canEdit || cost === null || z.cash < cost,
      tCfg ? tCfg.color : "#475569",
      (function (slotIdx) { return function () { sendWs({ t: "eco_action", action: "buy_or_upgrade_dropper", slotIndex: slotIdx }); }; })(s)
    ));
  }

  var ug = document.createElement("div"); ug.className = "shop-group-title"; ug.textContent = "Логистика и Защита базы";
  shop.appendChild(ug);

  var convCost = z.convLvl < ECO.conveyor.maxLevel ? window.getScaledLevelCost(ECO, ECO.conveyor.baseCost, ECO.conveyor.costMult, z.convLvl - 1, cnt) : null;
  shop.appendChild(makeUpgradeCard("Конвейер Lv." + z.convLvl, "Скорость и лимит предметов на ленте", convCost === null ? "МАКС" : fmtMoney(convCost), !canEdit || convCost === null || z.cash < convCost, "#38bdf8", function () { sendWs({ t: "eco_action", action: "upgrade_conveyor" }); }));

  var chestCost = z.chestLvl < ECO.chest.maxLevel ? window.getScaledLevelCost(ECO, ECO.chest.baseCost, ECO.chest.costMult, z.chestLvl - 1, cnt) : null;
  shop.appendChild(makeUpgradeCard("Сундук Lv." + z.chestLvl, "Вместимость: " + fmtMoney(st.chestCapacity), chestCost === null ? "МАКС" : fmtMoney(chestCost), !canEdit || chestCost === null || z.cash < chestCost, "#fbbf24", function () { sendWs({ t: "eco_action", action: "upgrade_chest" }); }));

  var acCost = window.getAutoCollectUpgradeCost(ECO, z.acLvl, cnt);
  shop.appendChild(makeUpgradeCard("Автосбор Lv." + z.acLvl, "Периодически переносит кэш из сундука", acCost === null ? "МАКС" : fmtMoney(acCost), !canEdit || acCost === null || z.cash < acCost, "#22c55e", function () { sendWs({ t: "eco_action", action: "upgrade_autocollect" }); }));

  var wallCost = z.wallLvl < ECO.wall.maxLevel ? window.getScaledLevelCost(ECO, ECO.wall.baseCost, ECO.wall.costMult, z.wallLvl, cnt) : null;
  shop.appendChild(makeUpgradeCard("Стены Lv." + z.wallLvl, "+" + ECO.wall.defensePerLevel + " защиты базы (снижение урона)", wallCost === null ? "МАКС" : fmtMoney(wallCost), !canEdit || wallCost === null || z.cash < wallCost, "#94a3b8", function () { sendWs({ t: "eco_action", action: "upgrade_wall" }); }));

  var turCost = z.turretLvl < ECO.turret.maxLevel ? window.getScaledLevelCost(ECO, ECO.turret.baseCost, ECO.turret.costMult, z.turretLvl, cnt) : null;
  shop.appendChild(makeUpgradeCard("Турели Lv." + z.turretLvl, "+" + ECO.turret.defensePerLevel + " защиты и +" + ECO.turret.aggroPerLevel + "м агро-зоны", turCost === null ? "МАКС" : fmtMoney(turCost), !canEdit || turCost === null || z.cash < turCost, "#f87171", function () { sendWs({ t: "eco_action", action: "upgrade_turret" }); }));
}

function renderCombatDrawer() {
  var body = $("combat-drawer-body");
  body.innerHTML = "";
  var myZ = zonesMap.get(myZoneSlot);
  var baseDef = myZ ? (myZ.wallLvl * ECO.wall.defensePerLevel + myZ.turretLvl * ECO.turret.defensePerLevel) : 0;
  var stats = window.computePlayerCombatStats(CMB, localPlayer.classId, localPlayer.relics, baseDef);
  $("combat-drawer-sub").textContent = "Снижение урона: " + Math.round(stats.damageReduction * 100) + "% (кап " + Math.round(CMB.hardDamageReductionCap * 100) + "%) · Урон x" + stats.powerMul;

  var cg = document.createElement("div"); cg.className = "shop-group-title"; cg.textContent = "Классы и Стихии";
  body.appendChild(cg);
  for (var cid in CMB.classes) {
    var cl = CMB.classes[cid], active = cid === localPlayer.classId;
    body.appendChild(makeUpgradeCard(
      cl.name + (active ? " (Активен)" : ""),
      cl.desc,
      active ? "Выбран" : "Выбрать",
      active, cl.color,
      (function (id) { return function () { sendWs({ t: "set_class", classId: id }); }; })(cid)
    ));
  }

  var rg = document.createElement("div"); rg.className = "shop-group-title"; rg.textContent = "Реликвии (Печати: " + (localPlayer.seals || 0) + ")";
  body.appendChild(rg);
  for (var rid in CMB.relics) {
    var rc = CMB.relics[rid], lvl = (localPlayer.relics && localPlayer.relics[rid]) || 0;
    var cost = lvl < rc.maxLevel ? rc.costs[lvl] : null;
    body.appendChild(makeUpgradeCard(
      rc.name + " Lv." + lvl + "/" + rc.maxLevel,
      rc.desc,
      cost === null ? "МАКС" : (cost + " Печ."),
      cost === null || (localPlayer.seals || 0) < cost, "#a78bfa",
      (function (id) { return function () { sendWs({ t: "upgrade_relic", relicId: id }); }; })(rid)
    ));
  }

  var ag = document.createElement("div"); ag.className = "shop-group-title"; ag.textContent = localPlayer.worldId === "astral" ? "Локации Мира 2" : "Архипелаг Арен (Мир 1)";
  body.appendChild(ag);
  if (localPlayer.worldId === "astral") {
    body.appendChild(makeUpgradeCard("Святилище Разлома", "Безопасная зона и Руны", "Туда", localPlayer.arenaId === "sanctuary", "#c084fc", function () { sendWs({ t: "travel", arenaId: "sanctuary" }); $("combat-drawer").classList.remove("open"); }));
    body.appendChild(makeUpgradeCard("Трон Затмения", "Арена экспедиций и Гига-босса", "Туда", localPlayer.arenaId === "eclipse", "#f43f5e", function () { sendWs({ t: "travel", arenaId: "eclipse" }); $("combat-drawer").classList.remove("open"); }));
  } else {
    body.appendChild(makeUpgradeCard("Небесный Хаб", "Ваша тайкун-база и сундуки", "Туда", localPlayer.arenaId === "hub", "#4ade80", function () { sendWs({ t: "travel", arenaId: "hub" }); $("combat-drawer").classList.remove("open"); }));
    for (var aid in CMB.arenas) {
      var ar = CMB.arenas[aid];
      body.appendChild(makeUpgradeCard(ar.name, ar.desc + " · Босс: " + ar.bossName, "В бой", localPlayer.arenaId === aid, ar.color, (function (id) { return function () { sendWs({ t: "travel", arenaId: id }); $("combat-drawer").classList.remove("open"); }; })(aid)));
    }
  }
}

function refreshAllUi() {
  updateTopHud();
  updateCombatHud();
  updateBossBar();
  updatePlayerCountHud();
  renderZoneSwitcher();
  if ($("tycoon-drawer").classList.contains("open")) renderTycoonOrWorld2Drawer();
  if ($("combat-drawer").classList.contains("open")) renderCombatDrawer();
  $("class-select").value = localPlayer.classId;
}

// --- Settings & UI Listeners ---
$("name-input").value = prefs.name;
$("quality-select").value = prefs.quality;
$("shadow-select").value = prefs.shadows;
$("daynight-select").value = prefs.dayNight;
$("joy-mode-select").value = prefs.joyMode;
$("vol-master").value = String(prefs.volMaster);
$("vol-sfx").value = String(prefs.volSfx);
$("vol-music").value = String(prefs.volMusic);
$("mute-btn").textContent = prefs.muted ? "Звук: Выкл" : "Звук: Вкл";

for (var cid in CMB.classes) {
  var opt = document.createElement("option");
  opt.value = cid; opt.textContent = CMB.classes[cid].name;
  $("class-select").appendChild(opt);
}
$("class-select").value = localPlayer.classId;
$("class-select").onchange = function () { sendWs({ t: "set_class", classId: $("class-select").value }); };

var swWrap = $("color-swatches");
COLORS.forEach(function (col) {
  var sw = document.createElement("button");
  sw.type = "button";
  sw.className = "swatch" + (col === prefs.color ? " selected" : "");
  sw.style.background = col;
  sw.onclick = function () {
    prefs.color = col; lsSet("skyhaven_color", col);
    Array.from(swWrap.children).forEach(function (c) { c.classList.toggle("selected", c === sw); });
    sendWs({ t: "set_profile", name: prefs.name, color: prefs.color });
  };
  swWrap.appendChild(sw);
});

$("save-profile-btn").onclick = function () {
  var nn = $("name-input").value.trim() || prefs.name;
  prefs.name = nn.slice(0, 16); lsSet("skyhaven_name", prefs.name);
  sendWs({ t: "set_profile", name: prefs.name, color: prefs.color });
  showToast("Профиль обновлён");
};

$("join-room-btn").onclick = function () {
  var rc = $("room-input").value.trim().toUpperCase();
  if (!ROOM_RE.test(rc)) { showToast("Код комнаты: 4-8 латинских букв/цифр"); return; }
  currentRoom = rc;
  var nu = new URL(location.href); nu.searchParams.set("room", currentRoom); history.replaceState(null, "", nu.toString());
  $("settings-backdrop").classList.remove("open");
  connectWs();
};
$("random-room-btn").onclick = function () { $("room-input").value = randRoom(); $("join-room-btn").click(); };
$("copy-link-btn").onclick = function () {
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(function () { showToast("Ссылка скопирована!"); }, function () { showToast(location.href); });
  else showToast(location.href);
};

$("quality-select").onchange = function () { prefs.quality = $("quality-select").value; lsSet("skyhaven_quality", prefs.quality); updateCanvasSize(); };
$("shadow-select").onchange = function () { prefs.shadows = $("shadow-select").value; lsSet("skyhaven_shadows", prefs.shadows); };
$("daynight-select").onchange = function () { prefs.dayNight = $("daynight-select").value; lsSet("skyhaven_daynight", prefs.dayNight); };
$("joy-mode-select").onchange = function () { prefs.joyMode = $("joy-mode-select").value; lsSet("skyhaven_joy", prefs.joyMode); updateJoyVisibility(); };

$("mute-btn").onclick = function () {
  ensureAudio(); prefs.muted = !prefs.muted; lsSet("skyhaven_muted", prefs.muted ? "1" : "0");
  $("mute-btn").textContent = prefs.muted ? "Звук: Выкл" : "Звук: Вкл";
  syncAudioGains();
};
$("vol-master").oninput = function () { prefs.volMaster = Number($("vol-master").value); lsSet("skyhaven_vm", String(prefs.volMaster)); syncAudioGains(); };
$("vol-sfx").oninput = function () { prefs.volSfx = Number($("vol-sfx").value); lsSet("skyhaven_vs", String(prefs.volSfx)); syncAudioGains(); };
$("vol-music").oninput = function () { prefs.volMusic = Number($("vol-music").value); lsSet("skyhaven_vmus", String(prefs.volMusic)); syncAudioGains(); };
$("test-sound-btn").onclick = function () { ensureAudio(); playSfx(587.33, 0.18, "triangle", 1.0); };

$("reset-save-btn").onclick = function () {
  var btn = $("reset-save-btn");
  if (!btn.classList.contains("confirming")) {
    btn.classList.add("confirming");
    btn.textContent = "Точно сбросить? Нажмите ещё раз (5с)";
    clearTimeout(resetConfirmTimer);
    resetConfirmTimer = setTimeout(function () { btn.classList.remove("confirming"); btn.textContent = "Сбросить позицию, оба мира и сейв"; }, 5000);
  } else {
    clearTimeout(resetConfirmTimer);
    btn.classList.remove("confirming"); btn.textContent = "Сбросить позицию, оба мира и сейв";
    sendWs({ t: "reset_player" });
    $("settings-backdrop").classList.remove("open");
  }
};

$("settings-btn").onclick = function () { $("settings-backdrop").classList.add("open"); };
$("close-settings-btn").onclick = function () { $("settings-backdrop").classList.remove("open"); };
$("settings-backdrop").onclick = function (e) { if (e.target === $("settings-backdrop")) $("settings-backdrop").classList.remove("open"); };
$("retry-btn").onclick = function () { reconnectAttempt = 0; connectWs(); };

$("shop-toggle-btn").onclick = function () {
  $("combat-drawer").classList.remove("open");
  var d = $("tycoon-drawer"); d.classList.toggle("open");
  if (d.classList.contains("open")) renderTycoonOrWorld2Drawer();
};
$("close-drawer-btn").onclick = function () { $("tycoon-drawer").classList.remove("open"); };
$("combat-toggle-btn").onclick = function () {
  $("tycoon-drawer").classList.remove("open");
  var d = $("combat-drawer"); d.classList.toggle("open");
  if (d.classList.contains("open")) renderCombatDrawer();
};
$("close-combat-btn").onclick = function () { $("combat-drawer").classList.remove("open"); };
$("boss-collapse-btn").onclick = function () { $("boss-bar-wrap").classList.toggle("collapsed"); };

$("collect-btn").onclick = function () { ensureAudio(); sendWs({ t: "collect_chest" }); };
$("return-base-btn").onclick = function () {
  ensureAudio();
  if (localPlayer.worldId === "astral") sendWs({ t: "travel", arenaId: "sanctuary" });
  else sendWs({ t: "return_base" });
};
$("world-switch-btn").onclick = function () {
  ensureAudio();
  var target = localPlayer.worldId === "astral" ? "skyhaven" : "astral";
  sendWs({ t: "switch_world", worldId: target });
  playSfx(target === "astral" ? 330 : 494, 0.28, "triangle", 0.9);
};

// --- Combat Cast Helpers ---
function castSkill(skill, aimX, aimZ) {
  ensureAudio();
  var ax = Number.isFinite(aimX) ? aimX : (localPlayer.x + Math.sin(localPlayer.yaw) * 6);
  var az = Number.isFinite(aimZ) ? aimZ : (localPlayer.z + Math.cos(localPlayer.yaw) * 6);
  sendWs({ t: "cast", skill: skill, aimX: ax, aimZ: az });
}
$("sk-basic").onclick = function () { castSkill("basic"); };
$("sk-q").onclick = function () { castSkill("q"); };
$("sk-r").onclick = function () { castSkill("r"); };
$("sk-t").onclick = function () { castSkill("t"); };

// --- Input: Keyboard, Camera Drag, Wheel & Touch Joystick ---
window.addEventListener("keydown", function (e) {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;
  ensureAudio();
  keys.add(e.code);
  if (e.code === "Space") { e.preventDefault(); castSkill("basic"); }
  else if (e.code === "KeyQ") castSkill("q");
  else if (e.code === "KeyR") castSkill("r");
  else if (e.code === "KeyT") castSkill("t");
  else if (e.code === "KeyE") sendWs({ t: "collect_chest" });
});
window.addEventListener("keyup", function (e) { keys.delete(e.code); });
window.addEventListener("blur", function () { keys.clear(); joyVec.x = 0; joyVec.z = 0; joyVec.active = false; });

var dragState = { active: false, moved: false, startX: 0, startY: 0, lastX: 0, lastY: 0 };
glCanvas.addEventListener("pointerdown", function (e) {
  ensureAudio();
  dragState.active = true; dragState.moved = false;
  dragState.startX = e.clientX; dragState.startY = e.clientY;
  dragState.lastX = e.clientX; dragState.lastY = e.clientY;
  glCanvas.setPointerCapture(e.pointerId);
});
glCanvas.addEventListener("pointermove", function (e) {
  if (!dragState.active) return;
  var dx = e.clientX - dragState.lastX, dy = e.clientY - dragState.lastY;
  if (Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 6) dragState.moved = true;
  if (dragState.moved) {
    cam.yaw -= dx * 0.0065;
    cam.pitch = Math.max(0.24, Math.min(1.22, cam.pitch + dy * 0.005));
  }
  dragState.lastX = e.clientX; dragState.lastY = e.clientY;
});
glCanvas.addEventListener("pointerup", function (e) {
  if (dragState.active && !dragState.moved && e.button === 0) {
    // Aim toward clicked screen point projected onto ground plane
    var nx = (e.clientX / Math.max(1, cssW)) * 2 - 1;
    var ny = 1 - (e.clientY / Math.max(1, cssH)) * 2;
    var fwdX = -Math.sin(cam.yaw), fwdZ = -Math.cos(cam.yaw);
    var rightX = Math.cos(cam.yaw), rightZ = -Math.sin(cam.yaw);
    var aimX = cam.targetX + rightX * nx * cam.dist * 0.5 + fwdX * ny * cam.dist * 0.65;
    var aimZ = cam.targetZ + rightZ * nx * cam.dist * 0.5 + fwdZ * ny * cam.dist * 0.65;
    castSkill("basic", aimX, aimZ);
  }
  dragState.active = false;
});
glCanvas.addEventListener("wheel", function (e) {
  cam.dist = Math.max(9.0, Math.min(34.0, cam.dist + Math.sign(e.deltaY) * 1.4));
}, { passive: true });
$("zoom-in-btn").onclick = function () { cam.dist = Math.max(9.0, cam.dist - 2.5); };
$("zoom-out-btn").onclick = function () { cam.dist = Math.min(34.0, cam.dist + 2.5); };

var joyZone = $("joy-zone"), joyKnob = $("joy-knob"), joyPid = null;
function updateJoyFromPointer(cx, cy) {
  var rect = joyZone.getBoundingClientRect();
  var dx = cx - (rect.left + rect.width / 2), dy = cy - (rect.top + rect.height / 2);
  var maxR = rect.width * 0.42, dist = Math.hypot(dx, dy);
  if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
  joyKnob.style.transform = "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px))";
  joyVec.x = dx / maxR; joyVec.z = dy / maxR;
}
joyZone.addEventListener("pointerdown", function (e) {
  ensureAudio(); joyPid = e.pointerId; joyVec.active = true;
  joyZone.setPointerCapture(e.pointerId); updateJoyFromPointer(e.clientX, e.clientY);
});
joyZone.addEventListener("pointermove", function (e) { if (joyVec.active && e.pointerId === joyPid) updateJoyFromPointer(e.clientX, e.clientY); });
function endJoy(e) {
  if (e.pointerId !== joyPid) return;
  joyVec.active = false; joyVec.x = 0; joyVec.z = 0; joyPid = null;
  joyKnob.style.transform = "translate(-50%, -50%)";
}
joyZone.addEventListener("pointerup", endJoy);
joyZone.addEventListener("pointercancel", endJoy);

function clampLocalPlayer() {
  if (localPlayer.worldId === "astral" && localPlayer.arenaId === "sanctuary") {
    var rMax = WLD.astral.sanctuaryRadius - PLAYER_RADIUS;
    var d = Math.hypot(localPlayer.x, localPlayer.z);
    if (d > rMax) { localPlayer.x *= rMax / d; localPlayer.z *= rMax / d; }
    return;
  }
  if (localPlayer.arenaId === "hub") {
    var mr = islandRadius - PLAYER_RADIUS, d0 = Math.hypot(localPlayer.x, localPlayer.z);
    if (d0 > mr) { localPlayer.x *= mr / d0; localPlayer.z *= mr / d0; }
    return;
  }
  var arCfg = localPlayer.arenaId === "eclipse" ? { cx: WLD.astral.arenaCenter.x, cz: WLD.astral.arenaCenter.z, radius: WLD.astral.arenaRadius, dangerousEdge: false } : CMB.arenas[localPlayer.arenaId];
  if (!arCfg) return;
  if (!arCfg.dangerousEdge) {
    var dx = localPlayer.x - arCfg.cx, dz = localPlayer.z - arCfg.cz, dist = Math.hypot(dx, dz), maxR = arCfg.radius - PLAYER_RADIUS;
    if (dist > maxR) { localPlayer.x = arCfg.cx + (dx / dist) * maxR; localPlayer.z = arCfg.cz + (dz / dist) * maxR; }
  }
}

// --- Main Loop ---
function tickFrame(nowMs) {
  var dt = Math.min(0.1, Math.max(0.001, (nowMs - lastRenderTime) / 1000));
  lastRenderTime = nowMs;
  var timeSec = nowMs / 1000;

  if (keys.has("KeyZ")) cam.yaw += 2.0 * dt;
  if (keys.has("KeyC")) cam.yaw -= 2.0 * dt;

  // Camera-relative movement vector
  var rawX = 0, rawZ = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) rawZ -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) rawZ += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) rawX -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) rawX += 1;
  if (joyVec.active) { rawX += joyVec.x; rawZ += joyVec.z; }

  var rLen = Math.hypot(rawX, rawZ);
  if (rLen > 1) { rawX /= rLen; rawZ /= rLen; }

  var sc = Math.sin(cam.yaw), cc = Math.cos(cam.yaw);
  var mx = rawX * cc + rawZ * sc;
  var mz = -rawX * sc + rawZ * cc;
  var hasIn = Math.hypot(mx, mz) > 0.02;
  if (hasIn) localPlayer.yaw = Math.atan2(mx, mz);

  var arCfg = localPlayer.arenaId === "frost" ? CMB.arenas.frost : null;
  var fricMul = arCfg ? arCfg.frictionMul : 1.0, accMul = arCfg ? arCfg.accelMul : 1.0;
  var tvx = mx * MAX_SPEED, tvz = mz * MAX_SPEED;
  var rate = (hasIn ? ACCEL * accMul : FRICTION * fricMul) * dt;
  var dvx = tvx - localPlayer.vx, dvz = tvz - localPlayer.vz, dvl = Math.hypot(dvx, dvz);
  if (dvl <= rate) { localPlayer.vx = tvx; localPlayer.vz = tvz; }
  else if (dvl > 0) { localPlayer.vx += (dvx / dvl) * rate; localPlayer.vz += (dvz / dvl) * rate; }

  if (localPlayer.hp > 0) {
    localPlayer.x += localPlayer.vx * dt;
    localPlayer.z += localPlayer.vz * dt;
    clampLocalPlayer();
  }
  var spd = Math.hypot(localPlayer.vx, localPlayer.vz);
  if (spd > 0.25) localPlayer.walkPhase += spd * dt * 2.4;

  if (nowMs - lastInSentAt >= 50) {
    lastInSentAt = nowMs;
    sendWs({ t: "in", mx: Math.round(mx * 1000) / 1000, mz: Math.round(mz * 1000) / 1000, yaw: Math.round(localPlayer.yaw * 1000) / 1000, seq: ++seqCounter });
  }

  for (var rp of remotePlayers.values()) {
    rp.x += (rp.tx - rp.x) * Math.min(1, dt * 12);
    rp.z += (rp.tz - rp.z) * Math.min(1, dt * 12);
    var dy = rp.tyaw - rp.yaw;
    if (dy > Math.PI) dy -= Math.PI * 2;
    if (dy < -Math.PI) dy += Math.PI * 2;
    rp.yaw += dy * Math.min(1, dt * 14);
    if (rp.speed > 0.25) rp.walkPhase += rp.speed * dt * 2.4;
  }

  cam.targetX += (localPlayer.x - cam.targetX) * Math.min(1, dt * 10);
  cam.targetZ += (localPlayer.z - cam.targetZ) * Math.min(1, dt * 10);

  lastProjectFn = renderer.render({
    timeSec: timeSec, dt: dt, cssW: cssW, cssH: cssH,
    localPlayer: localPlayer, cam: cam,
    prefs: { quality: prefs.quality, shadowMode: prefs.shadows, dayNight: prefs.dayNight },
    zonesMap: zonesMap, remotePlayers: remotePlayers, combatArenas: combatArenas, visualFx: visualFx,
  });

  if (lastProjectFn) {
    for (var fi = 0; fi < labelPool.length; fi++) {
      var lb = labelPool[fi];
      if (!lb.active) continue;
      lb.age += dt;
      if (lb.age >= lb.life) { lb.active = false; lb.el.style.display = "none"; continue; }
      var wy = lb.wy + lb.age * lb.vy;
      var p2 = lastProjectFn(lb.wx, wy, lb.wz, cssW, cssH);
      if (!p2) { lb.el.style.display = "none"; continue; }
      lb.el.style.display = "block";
      lb.el.style.opacity = String(Math.max(0, 1 - lb.age / lb.life));
      lb.el.style.transform = "translate3d(" + Math.round(p2.x) + "px," + Math.round(p2.y) + "px,0) translate(-50%,-50%)";
    }
  }

  requestAnimationFrame(tickFrame);
}

connectWs();
requestAnimationFrame(tickFrame);

