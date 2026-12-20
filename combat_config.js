export const COMBAT_CONFIG = {
  travelCooldownMs: 1200,
  wavePauseSec: 3.0,
  bossClearPauseSec: 5.5,
  respawnDelaySec: 4.0,
  primeDurationSec: 7.0,
  reactionCooldownSec: 2.5,
  hardDamageReductionCap: 0.60,

  classes: {
    pyro: {
      id: "pyro",
      name: "Пиромант",
      element: "pyro",
      color: "#f97316",
      baseHp: 110,
      resourceName: "Перегрев",
      resourceStart: 0,
      resourceMax: 100,
      desc: "Накапливает жар. Выше 80 — крит +35%, на 100 — перегрев на 1.5с.",
      basic: { name: "Искра", cd: 0.42, range: 9.0, damage: 22, heatGain: 14, threatMul: 1.0 },
      skills: {
        q: { name: "Веер огня", cd: 3.2, range: 6.2, angle: 0.85, damage: 40, heatGain: 24, threatMul: 1.2 },
        r: { name: "Метеор", cd: 6.0, range: 10.5, radius: 3.2, damage: 64, heatGain: 32, threatMul: 1.4 },
        t: { name: "Сверхновая", cd: 9.0, radius: 5.2, minHeat: 40, baseDamage: 48, bonusPerHeat: 1.05, threatMul: 1.8 },
      },
    },
    cryo: {
      id: "cryo",
      name: "Криомант",
      element: "cryo",
      color: "#38bdf8",
      baseHp: 120,
      resourceName: "Осколки",
      resourceStart: 3,
      resourceMax: 6,
      shardRegenSec: 2.4,
      desc: "Генерирует ледяные осколки, замедляет врагов и накладывает щит.",
      basic: { name: "Ледяная стрела", cd: 0.45, range: 9.5, damage: 20, threatMul: 1.0 },
      skills: {
        q: { name: "Морозный конус", cd: 2.8, cost: 1, range: 6.4, angle: 0.85, damage: 38, slowSec: 2.8, threatMul: 1.1 },
        r: { name: "Ледяной барьер", cd: 7.0, cost: 2, radius: 4.0, shield: 48, damage: 32, threatMul: 1.3 },
        t: { name: "Град кристаллов", cd: 8.5, cost: 3, range: 10.5, radius: 3.8, damage: 78, slowSec: 3.5, threatMul: 1.5 },
      },
    },
    storm: {
      id: "storm",
      name: "Вестник Бури",
      element: "storm",
      color: "#a78bfa",
      baseHp: 105,
      resourceName: "Заряд",
      resourceStart: 25,
      resourceMax: 100,
      moveChargePerSec: 15,
      desc: "Накапливает заряд при беге и атаках. Цепные молнии и рывок.",
      basic: { name: "Разряд", cd: 0.38, range: 9.2, damage: 19, chargeGain: 12, threatMul: 1.0 },
      skills: {
        q: { name: "Цепная молния", cd: 3.0, cost: 25, range: 9.5, chainRadius: 5.5, maxTargets: 4, damage: 44, threatMul: 1.2 },
        r: { name: "Рывок бури", cd: 5.0, cost: 30, dashDist: 6.5, width: 1.4, damage: 46, threatMul: 1.3 },
        t: { name: "Грозовой шквал", cd: 8.0, cost: 55, range: 10.0, radius: 4.2, damage: 88, threatMul: 1.6 },
      },
    },
    terra: {
      id: "terra",
      name: "Страж Земли",
      element: "terra",
      color: "#4ade80",
      baseHp: 145,
      resourceName: "Выносливость",
      resourceStart: 100,
      resourceMax: 100,
      staminaRegenPerSec: 16,
      desc: "Танк с высоким HP, отбрасыванием и стойкой бастиона (+угроза).",
      basic: { name: "Размах молота", cd: 0.48, range: 3.8, angle: 1.05, damage: 26, threatMul: 1.5 },
      skills: {
        q: { name: "Сейсмический удар", cd: 3.2, cost: 25, range: 4.8, angle: 0.95, damage: 46, knockback: 3.6, threatMul: 1.8 },
        r: { name: "Бастион", cd: 7.5, cost: 35, radius: 3.6, shield: 55, damage: 30, durationSec: 4.0, drBonus: 0.25, threatMul: 2.2 },
        t: { name: "Разлом", cd: 9.0, cost: 50, radius: 5.0, damage: 82, knockback: 5.2, threatMul: 2.5 },
      },
    },
  },

  reactions: {
    pyro_cryo: { name: "Таяние!", color: "#fb923c", radius: 3.8, damage: 72 },
    pyro_storm: { name: "Перегрузка!", color: "#f43f5e", radius: 4.5, damage: 64, knockback: 4.2 },
    cryo_storm: { name: "Сверхпроводник!", color: "#38bdf8", radius: 4.2, damage: 54, stunSec: 2.0 },
    pyro_terra: { name: "Кристаллизация!", color: "#fbbf24", radius: 4.6, damage: 46, shield: 36 },
    cryo_terra: { name: "Раскол!", color: "#7dd3fc", radius: 4.0, damage: 68, stunSec: 1.6 },
    storm_terra: { name: "Магнитный импульс!", color: "#a78bfa", radius: 5.0, damage: 52, pull: true, heal: 24 },
  },

  relics: {
    bastion: { id: "bastion", name: "Реликвия Бастиона", desc: "+5% снижения урона за ур.", maxLevel: 5, costs: [2, 4, 7, 11, 16], drPerLevel: 0.05 },
    fury: { id: "fury", name: "Реликвия Ярости", desc: "+8% силы умений за ур.", maxLevel: 5, costs: [2, 4, 7, 11, 16], powerPerLevel: 0.08 },
    haste: { id: "haste", name: "Реликвия Ускорения", desc: "-6% КД умений за ур.", maxLevel: 5, costs: [2, 4, 7, 11, 16], cdPerLevel: 0.06 },
    vitality: { id: "vitality", name: "Реликвия Живучести", desc: "+18 макс. HP за ур.", maxLevel: 5, costs: [2, 4, 7, 11, 16], hpPerLevel: 18 },
  },

  mobs: {
    shielder: { name: "Щитоносец", hp: 130, radius: 0.72, speed: 2.7, damage: 16, frontBlockFactor: 0.35, rewardCash: 25, rewardSeals: 0, color: "#64748b" },
    ranged: { name: "Эфирный стрелок", hp: 85, radius: 0.58, speed: 3.1, damage: 18, prefDist: 8.5, rewardCash: 22, rewardSeals: 0, color: "#38bdf8" },
    kamikaze: { name: "Вспышка", hp: 65, radius: 0.55, speed: 4.3, damage: 34, blastRadius: 3.2, rewardCash: 24, rewardSeals: 0, color: "#f97316" },
    splitter: { name: "Делитель", hp: 115, radius: 0.75, speed: 2.9, damage: 18, rewardCash: 28, rewardSeals: 0, color: "#c084fc" },
    mini_splitter: { name: "Осколок", hp: 45, radius: 0.42, speed: 3.9, damage: 10, rewardCash: 10, rewardSeals: 0, color: "#e879f9" },
  },

  arenas: {
    frost: {
      id: "frost",
      name: "Ледяной Пик",
      desc: "Скользкий лёд и опасный обрыв по краям.",
      color: "#38bdf8",
      cx: 48,
      cz: 0,
      radius: 14.5,
      frictionMul: 0.25,
      accelMul: 0.55,
      dangerousEdge: true,
      pillars: [],
      pylons: [],
      hasArenaBeams: false,
      bossId: "frost_titan",
      bossName: "Ледяной Титан",
      bossHp: 950,
      rewardCash: 180,
      rewardSeals: 3,
      portalHubPos: { x: 0, z: 7.5 },
    },
    citadel: {
      id: "citadel",
      name: "Цитадель Колонн",
      desc: "Колонны блокируют лучи и снаряды босса.",
      color: "#fbbf24",
      cx: -48,
      cz: 0,
      radius: 15.0,
      frictionMul: 1.0,
      accelMul: 1.0,
      dangerousEdge: false,
      pillars: [
        { lx: -5.2, lz: -5.2, r: 1.15 },
        { lx: 5.2, lz: -5.2, r: 1.15 },
        { lx: -5.2, lz: 5.2, r: 1.15 },
        { lx: 5.2, lz: 5.2, r: 1.15 },
      ],
      pylons: [],
      hasArenaBeams: false,
      bossId: "solar_warden",
      bossName: "Солнечный Страж",
      bossHp: 1150,
      rewardCash: 240,
      rewardSeals: 4,
      portalHubPos: { x: 7.5, z: 0 },
    },
    prism: {
      id: "prism",
      name: "Призма Шторма",
      desc: "Пилоны усиливают броню босса и стреляют лучами.",
      color: "#c084fc",
      cx: 0,
      cz: 48,
      radius: 15.0,
      frictionMul: 1.0,
      accelMul: 1.0,
      dangerousEdge: false,
      pillars: [],
      pylons: [
        { lx: -7.5, lz: 0, r: 0.9, maxHp: 140 },
        { lx: 7.5, lz: 0, r: 0.9, maxHp: 140 },
        { lx: 0, lz: -7.5, r: 0.9, maxHp: 140 },
      ],
      hasArenaBeams: true,
      bossId: "prism_archon",
      bossName: "Архонт Призмы",
      bossHp: 1350,
      rewardCash: 320,
      rewardSeals: 5,
      portalHubPos: { x: -7.5, z: 0 },
    },
  },
};

export function getReactionKey(e1, e2) {
  if (!e1 || !e2 || e1 === e2) return null;
  var pair = [e1, e2].sort().join("_");
  return COMBAT_CONFIG.reactions[pair] ? pair : null;
}

export function computePlayerCombatStats(cfg, classId, relics, baseDefense) {
  var cls = cfg.classes[classId] || cfg.classes.pyro;
  var rel = relics || {};
  var bast = Number(rel.bastion) || 0;
  var fury = Number(rel.fury) || 0;
  var haste = Number(rel.haste) || 0;
  var vit = Number(rel.vitality) || 0;

  var maxHp = cls.baseHp + vit * cfg.relics.vitality.hpPerLevel;
  var powerMul = Math.round((1 + fury * cfg.relics.fury.powerPerLevel) * 100) / 100;
  var cdMul = Math.max(0.6, Math.round((1 - haste * cfg.relics.haste.cdPerLevel) * 100) / 100);
  var rawDr = bast * cfg.relics.bastion.drPerLevel + Math.min(0.30, (Number(baseDefense) || 0) * 0.003);
  var damageReduction = Math.min(cfg.hardDamageReductionCap, Math.round(rawDr * 1000) / 1000);

  return {
    cls: cls,
    maxHp: maxHp,
    powerMul: powerMul,
    cdMul: cdMul,
    damageReduction: damageReduction,
  };
}
