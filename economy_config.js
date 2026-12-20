export const ECONOMY_CONFIG = {
  maxZones: 4,
  maxCash: 999999999,
  startingCash: 60,
  actionCooldownMs: 120,
  collectCooldownMs: 250,
  returnBaseCooldownMs: 800,
  collectRange: 4.5,
  padAutoCollectRange: 1.85,
  conveyorLength: 6.4,

  droppers: {
    maxSlots: 3,
    slotLocalPos: [
      { lx: -1.8, lz: -2.2 },
      { lx: 1.8, lz: -0.6 },
      { lx: -1.8, lz: 1.0 },
    ],
    slotDropPos: [0.12, 0.38, 0.62],
    tiers: [
      { name: "Медный дроппер", baseCost: 30, upgradeMult: 1.65, baseValue: 6, intervalSec: 2.2, color: "#f59e0b" },
      { name: "Железный дроппер", baseCost: 85, upgradeMult: 1.75, baseValue: 14, intervalSec: 1.9, color: "#94a3b8" },
      { name: "Кобальтовый дроппер", baseCost: 220, upgradeMult: 1.85, baseValue: 32, intervalSec: 1.65, color: "#38bdf8" },
      { name: "Аметистовый дроппер", baseCost: 540, upgradeMult: 1.95, baseValue: 74, intervalSec: 1.4, color: "#c084fc" },
      { name: "Солнечный дроппер", baseCost: 1300, upgradeMult: 2.1, baseValue: 165, intervalSec: 1.15, color: "#fbbf24" },
    ],
  },

  conveyor: {
    maxLevel: 8,
    baseCost: 45,
    costMult: 1.55,
    baseSpeed: 1.8,
    speedPerLevel: 0.45,
    baseCapacity: 10,
    capacityPerLevel: 3,
  },

  chest: {
    maxLevel: 8,
    baseCost: 55,
    costMult: 1.6,
    baseCapacity: 160,
    capMult: 1.75,
  },

  autoCollect: {
    maxLevel: 5,
    levels: [
      { intervalSec: 0, fraction: 0, cost: 0 },
      { intervalSec: 8.0, fraction: 0.25, cost: 160 },
      { intervalSec: 6.0, fraction: 0.40, cost: 420 },
      { intervalSec: 4.5, fraction: 0.60, cost: 980 },
      { intervalSec: 3.0, fraction: 0.80, cost: 2200 },
      { intervalSec: 2.0, fraction: 1.00, cost: 4800 },
    ],
  },

  wall: {
    maxLevel: 5,
    baseCost: 80,
    costMult: 1.65,
    defensePerLevel: 8,
  },

  turret: {
    maxLevel: 5,
    baseCost: 120,
    costMult: 1.75,
    defensePerLevel: 12,
    aggroRangeBase: 6.0,
    aggroPerLevel: 2.5,
  },
};

export function getCoopScaling(cfg, playerCount) {
  var cnt = Math.max(1, Math.min(4, Math.floor(Number(playerCount) || 1)));
  return {
    costMul: 1 + (cnt - 1) * 0.12,
    intervalMul: 1 / (1 + (cnt - 1) * 0.08),
    incomeMul: 1 + (cnt - 1) * 0.15,
  };
}

export function getZoneOrigin(cfg, slot) {
  var count = cfg.maxZones || 4;
  var angle = ((Number(slot) || 0) / count) * Math.PI * 2 + Math.PI / 4;
  var radius = 12.2;
  return {
    cx: -Math.sin(angle) * radius,
    cz: -Math.cos(angle) * radius,
    yaw: angle,
  };
}

export function getDropperActionCost(cfg, slotIndex, currentTier, zoneCount) {
  var tiers = cfg.droppers.tiers;
  if (currentTier >= tiers.length) return null;
  var sc = getCoopScaling(cfg, zoneCount);
  var slotFactor = 1 + (slotIndex || 0) * 0.65;
  var tCfg = tiers[currentTier];
  return Math.round(tCfg.baseCost * slotFactor * sc.costMul);
}

export function getScaledLevelCost(cfg, baseCost, mult, currentStep, zoneCount) {
  var sc = getCoopScaling(cfg, zoneCount);
  return Math.round(baseCost * Math.pow(mult, Math.max(0, currentStep)) * sc.costMul);
}

export function getAutoCollectUpgradeCost(cfg, currentLevel, zoneCount) {
  if (currentLevel >= cfg.autoCollect.maxLevel) return null;
  var sc = getCoopScaling(cfg, zoneCount);
  var next = cfg.autoCollect.levels[currentLevel + 1];
  return next ? Math.round(next.cost * sc.costMul) : null;
}

export function computeZoneStats(cfg, zone, zoneCount) {
  var sc = getCoopScaling(cfg, zoneCount);
  var convLvl = Math.max(1, Number(zone.conveyorLevel != null ? zone.conveyorLevel : zone.convLvl) || 1);
  var chestLvl = Math.max(1, Number(zone.chestLevel != null ? zone.chestLevel : zone.chestLvl) || 1);
  var wallLvl = Math.max(0, Number(zone.wallLevel != null ? zone.wallLevel : zone.wallLvl) || 0);
  var turretLvl = Math.max(0, Number(zone.turretLevel != null ? zone.turretLevel : zone.turretLvl) || 0);
  var droppers = Array.isArray(zone.droppers) ? zone.droppers : [];

  var conveyorSpeed = Math.round((cfg.conveyor.baseSpeed + (convLvl - 1) * cfg.conveyor.speedPerLevel) * 100) / 100;
  var conveyorCapacity = cfg.conveyor.baseCapacity + (convLvl - 1) * cfg.conveyor.capacityPerLevel;
  var chestCapacity = Math.round(cfg.chest.baseCapacity * Math.pow(cfg.chest.capMult, chestLvl - 1));
  var incomeMultiplier = Math.round(sc.incomeMul * 100) / 100;

  var rawPerSec = 0;
  for (var i = 0; i < droppers.length; i++) {
    var d = droppers[i];
    var tier = typeof d === "number" ? d : (d && d.tier ? d.tier : 0);
    if (tier > 0 && tier <= cfg.droppers.tiers.length) {
      var tc = cfg.droppers.tiers[tier - 1];
      rawPerSec += tc.baseValue / Math.max(0.4, tc.intervalSec * sc.intervalMul);
    }
  }

  return {
    conveyorSpeed: conveyorSpeed,
    conveyorCapacity: conveyorCapacity,
    chestCapacity: chestCapacity,
    incomeMultiplier: incomeMultiplier,
    incomePerSec: Math.round(rawPerSec * incomeMultiplier * 10) / 10,
    defense: wallLvl * cfg.wall.defensePerLevel + turretLvl * cfg.turret.defensePerLevel,
    aggroRange: turretLvl > 0 ? Math.round((cfg.turret.aggroRangeBase + turretLvl * cfg.turret.aggroPerLevel) * 10) / 10 : 0,
  };
}
