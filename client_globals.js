// Auto-generated browser globals bridge for Skyhaven client
import {
  ECONOMY_CONFIG,
  getZoneOrigin,
  getDropperActionCost,
  getScaledLevelCost,
  getAutoCollectUpgradeCost,
  computeZoneStats,
} from "/economy_config.js";
import { COMBAT_CONFIG, computePlayerCombatStats } from "/combat_config.js";
import {
  WORLDS_CONFIG,
  getRuneUpgradeCost,
  getForgeUpgradeCost,
  computeAstralMultiplier,
} from "/worlds_config.js";
import { zoneLocalToWorld } from "/client_render.js";

window.ECONOMY_CONFIG = ECONOMY_CONFIG;
window.COMBAT_CONFIG = COMBAT_CONFIG;
window.WORLDS_CONFIG = WORLDS_CONFIG;
window.getZoneOrigin = getZoneOrigin;
window.getDropperActionCost = getDropperActionCost;
window.getScaledLevelCost = getScaledLevelCost;
window.getAutoCollectUpgradeCost = getAutoCollectUpgradeCost;
window.computeZoneStats = computeZoneStats;
window.computePlayerCombatStats = computePlayerCombatStats;
window.getRuneUpgradeCost = getRuneUpgradeCost;
window.getForgeUpgradeCost = getForgeUpgradeCost;
window.computeAstralMultiplier = computeAstralMultiplier;
window.zoneLocalToWorld = zoneLocalToWorld;
