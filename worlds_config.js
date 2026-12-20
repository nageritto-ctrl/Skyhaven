export const WORLDS_CONFIG = {
  worldSwitchCooldownMs: 1500,
  dayCycleDurationSec: 120,
  maxParticles: 180,

  worlds: {
    skyhaven: {
      id: "skyhaven",
      name: "Небесный Хаб (Мир 1)",
      loopDesc: "Тайкун-конвейеры и Архипелаг",
    },
    astral: {
      id: "astral",
      name: "Астральный Разлом (Мир 2)",
      loopDesc: "Экспедиции, Руны Затмения и Гига-Босс",
    },
  },

  astral: {
    sanctuaryRadius: 17.5,
    arenaCenter: { x: 0, z: -38 },
    arenaRadius: 17.0,
    maxDepth: 5,
    startingEssence: 40,
    runes: [
      { id: "resonance", name: "Руна Резонанса", baseCost: 35, mult: 1.55, essenceBonus: 0.25, color: "#38bdf8" },
      { id: "rift", name: "Руна Разлома", baseCost: 65, mult: 1.65, essenceBonus: 0.45, color: "#c084fc" },
      { id: "eclipse", name: "Руна Затмения", baseCost: 110, mult: 1.75, essenceBonus: 0.75, color: "#f43f5e" },
    ],
    forge: {
      maxLevel: 6,
      baseCost: 50,
      mult: 1.65,
      powerPerLevel: 0.06,
      shieldPerLevel: 10,
    },
  },

  gigaBoss: {
    id: "astral_leviathan",
    name: "Астральный Левиафан",
    baseHp: 2400,
    awakeningSec: 3.2,
    rewardSeals: 10,
    rewardEssence: 280,
    rewardShards: 3,
    stage1: {
      attackCd: 2.5,
      pullRadius: 8.5,
      pullDmg: 26,
      crossLen: 16.5,
      crossDmg: 30,
      starRadius: 3.2,
      starDmg: 28,
    },
    stage2: {
      attackCd: 1.95,
      donutInner: 4.6,
      donutOuter: 10.6,
      donutDmg: 42,
      dashLen: 17.0,
      dashWidth: 2.0,
      dashDmg: 36,
      spiralCount: 6,
      spiralDmg: 24,
    },
  },
};

export function getRuneUpgradeCost(cfg, runeIdx, level) {
  var r = cfg.astral.runes[runeIdx];
  if (!r || level >= 6) return null;
  return Math.round(r.baseCost * Math.pow(r.mult, level));
}

export function getForgeUpgradeCost(cfg, level) {
  if (level >= cfg.astral.forge.maxLevel) return null;
  return Math.round(cfg.astral.forge.baseCost * Math.pow(cfg.astral.forge.mult, level));
}

export function computeAstralMultiplier(cfg, runes, forgeLevel) {
  var mul = 1.0;
  for (var i = 0; i < cfg.astral.runes.length; i++) {
    mul += (runes[i] || 0) * cfg.astral.runes[i].essenceBonus;
  }
  mul += (forgeLevel || 0) * 0.15;
  return Math.round(mul * 100) / 100;
}
