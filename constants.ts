export type TowerType = 'archer' | 'cannon' | 'magic' | 'ice';
export type EnemyType =
  | 'goblin'
  | 'orc'
  | 'knight'
  | 'wyrm'
  | 'golem_boss'
  | 'dragon_boss';

export interface TowerLevelStats {
  damage: number;
  range: number;
  fireRate: number; // shots per second
  splashRadius?: number;
  slowFactor?: number; // speed multiplier when slowed (e.g. 0.52)
  slowDuration?: number; // seconds
  upgradeCost?: number; // cost to go to NEXT level
}

export interface TowerDefinition {
  type: TowerType;
  name: string;
  shortRole: string;
  cost: number;
  color: string;
  hex: number;
  projectileSpeed: number;
  levels: [TowerLevelStats, TowerLevelStats, TowerLevelStats];
}

export interface EnemyDefinition {
  type: EnemyType;
  name: string;
  maxHp: number;
  speed: number; // world units per second
  reward: number;
  castleDamage: number;
  scoreValue: number;
  isBoss?: boolean;
  scale: number;
  flyHeight?: number;
}

export interface WaveGroup {
  type: EnemyType;
  count: number;
  interval: number; // seconds between spawns
  delay?: number; // initial delay before this group starts
}

export interface WaveDefinition {
  wave: number;
  title: string;
  rewardBonus: number;
  bossWave?: boolean;
  groups: WaveGroup[];
}

export interface BuildPadConfig {
  id: number;
  x: number;
  z: number;
}

export const GAME_CONSTANTS = {
  MAX_CASTLE_HP: 20,
  INITIAL_SOLO_COINS: 240,
  INITIAL_COOP_COINS: 170,
  SELL_REFUND_RATIO: 0.72,
  MAX_WAVES: 10,
  PATH_HALF_WIDTH: 1.45,
  PAD_RADIUS: 1.25,
  CASTLE_POS: { x: 22.0, z: 0 },
  PORTAL_POS: { x: -22.0, z: -5.2 },
  MOAT_X: 18.7,
};

export const TOWER_DEFS: Record<TowerType, TowerDefinition> = {
  archer: {
    type: 'archer',
    name: 'Archer',
    shortRole: 'Swift single target',
    cost: 50,
    color: '#3db87e',
    hex: 0x3db87e,
    projectileSpeed: 28,
    levels: [
      { damage: 22, range: 7.4, fireRate: 1.45, upgradeCost: 65 },
      { damage: 38, range: 8.5, fireRate: 1.85, upgradeCost: 110 },
      { damage: 64, range: 9.8, fireRate: 2.35 },
    ],
  },
  ice: {
    type: 'ice',
    name: 'Ice Spire',
    shortRole: 'Frost slow aura',
    cost: 80,
    color: '#5fc4e8',
    hex: 0x5fc4e8,
    projectileSpeed: 20,
    levels: [
      { damage: 16, range: 6.4, fireRate: 1.0, splashRadius: 2.1, slowFactor: 0.56, slowDuration: 2.8, upgradeCost: 85 },
      { damage: 29, range: 7.4, fireRate: 1.2, splashRadius: 2.6, slowFactor: 0.44, slowDuration: 3.4, upgradeCost: 135 },
      { damage: 48, range: 8.6, fireRate: 1.45, splashRadius: 3.2, slowFactor: 0.34, slowDuration: 4.0 },
    ],
  },
  cannon: {
    type: 'cannon',
    name: 'Cannon',
    shortRole: 'Heavy blast splash',
    cost: 90,
    color: '#e08b4c',
    hex: 0xe08b4c,
    projectileSpeed: 16,
    levels: [
      { damage: 46, range: 6.8, fireRate: 0.58, splashRadius: 2.6, upgradeCost: 100 },
      { damage: 82, range: 7.8, fireRate: 0.72, splashRadius: 3.2, upgradeCost: 160 },
      { damage: 135, range: 8.8, fireRate: 0.88, splashRadius: 3.9 },
    ],
  },
  magic: {
    type: 'magic',
    name: 'Magic',
    shortRole: 'Piercing arcane bolt',
    cost: 110,
    color: '#a378f0',
    hex: 0xa378f0,
    projectileSpeed: 22,
    levels: [
      { damage: 54, range: 8.0, fireRate: 0.88, upgradeCost: 120 },
      { damage: 96, range: 9.2, fireRate: 1.12, upgradeCost: 185 },
      { damage: 165, range: 10.6, fireRate: 1.38 },
    ],
  },
};

export const TOWER_ORDER: TowerType[] = ['archer', 'cannon', 'magic', 'ice'];

export const ENEMY_DEFS: Record<EnemyType, EnemyDefinition> = {
  goblin: {
    type: 'goblin',
    name: 'Goblin Scout',
    maxHp: 58,
    speed: 3.3,
    reward: 12,
    castleDamage: 1,
    scoreValue: 25,
    scale: 0.9,
  },
  orc: {
    type: 'orc',
    name: 'Orc Brute',
    maxHp: 145,
    speed: 2.15,
    reward: 20,
    castleDamage: 2,
    scoreValue: 55,
    scale: 1.12,
  },
  knight: {
    type: 'knight',
    name: 'Dark Knight',
    maxHp: 265,
    speed: 1.85,
    reward: 28,
    castleDamage: 2,
    scoreValue: 90,
    scale: 1.16,
  },
  wyrm: {
    type: 'wyrm',
    name: 'Ash Wyrmling',
    maxHp: 155,
    speed: 3.95,
    reward: 26,
    castleDamage: 2,
    scoreValue: 85,
    scale: 1.0,
    flyHeight: 1.35,
  },
  golem_boss: {
    type: 'golem_boss',
    name: 'Siege Golem',
    maxHp: 1450,
    speed: 1.18,
    reward: 160,
    castleDamage: 6,
    scoreValue: 600,
    isBoss: true,
    scale: 1.85,
  },
  dragon_boss: {
    type: 'dragon_boss',
    name: 'Shadow Dragon Lord',
    maxHp: 3400,
    speed: 1.28,
    reward: 320,
    castleDamage: 10,
    scoreValue: 1500,
    isBoss: true,
    scale: 2.05,
    flyHeight: 0.95,
  },
};

export const WAVE_DEFS: WaveDefinition[] = [
  {
    wave: 1,
    title: 'Goblin Vanguard',
    rewardBonus: 40,
    groups: [{ type: 'goblin', count: 7, interval: 1.25 }],
  },
  {
    wave: 2,
    title: 'Raiding Party',
    rewardBonus: 50,
    groups: [
      { type: 'goblin', count: 8, interval: 1.0 },
      { type: 'orc', count: 2, interval: 2.1, delay: 4.5 },
    ],
  },
  {
    wave: 3,
    title: 'Ironhide March',
    rewardBonus: 65,
    groups: [
      { type: 'orc', count: 5, interval: 1.6 },
      { type: 'goblin', count: 8, interval: 0.78, delay: 3.0 },
    ],
  },
  {
    wave: 4,
    title: 'Dark Vanguard',
    rewardBonus: 80,
    groups: [
      { type: 'knight', count: 4, interval: 1.7 },
      { type: 'wyrm', count: 4, interval: 1.35, delay: 2.5 },
    ],
  },
  {
    wave: 5,
    title: 'Siege Golem',
    rewardBonus: 120,
    bossWave: true,
    groups: [
      { type: 'orc', count: 4, interval: 1.45 },
      { type: 'golem_boss', count: 1, interval: 1.0, delay: 4.5 },
      { type: 'goblin', count: 7, interval: 0.85, delay: 7.0 },
    ],
  },
  {
    wave: 6,
    title: 'Winged Skirmish',
    rewardBonus: 95,
    groups: [
      { type: 'wyrm', count: 9, interval: 0.95 },
      { type: 'knight', count: 5, interval: 1.5, delay: 2.0 },
    ],
  },
  {
    wave: 7,
    title: 'Obsidian Phalanx',
    rewardBonus: 110,
    groups: [
      { type: 'knight', count: 8, interval: 1.2 },
      { type: 'orc', count: 7, interval: 1.15, delay: 2.2 },
      { type: 'wyrm', count: 5, interval: 0.95, delay: 6.0 },
    ],
  },
  {
    wave: 8,
    title: 'Crimson Stampede',
    rewardBonus: 130,
    groups: [
      { type: 'goblin', count: 14, interval: 0.5 },
      { type: 'knight', count: 9, interval: 1.05, delay: 2.5 },
      { type: 'wyrm', count: 8, interval: 0.85, delay: 5.5 },
    ],
  },
  {
    wave: 9,
    title: 'Twin Titans',
    rewardBonus: 160,
    bossWave: true,
    groups: [
      { type: 'golem_boss', count: 1, interval: 1.0 },
      { type: 'knight', count: 8, interval: 1.0, delay: 3.0 },
      { type: 'golem_boss', count: 1, interval: 1.0, delay: 9.0 },
      { type: 'wyrm', count: 8, interval: 0.8, delay: 11.0 },
    ],
  },
  {
    wave: 10,
    title: 'Shadow Dragon Lord',
    rewardBonus: 300,
    bossWave: true,
    groups: [
      { type: 'knight', count: 8, interval: 0.95 },
      { type: 'wyrm', count: 8, interval: 0.78, delay: 3.0 },
      { type: 'dragon_boss', count: 1, interval: 1.0, delay: 7.5 },
      { type: 'orc', count: 6, interval: 1.1, delay: 10.5 },
    ],
  },
];

// Winding road waypoints from west spawn portal to east castle gatehouse
export const PATH_WAYPOINTS: Array<{ x: number; z: number }> = [
  { x: -22.2, z: -5.2 },
  { x: -16.2, z: -5.2 },
  { x: -12.6, z: -4.2 },
  { x: -11.4, z: 2.2 },
  { x: -8.8, z: 6.8 },
  { x: -3.2, z: 6.4 },
  { x: -0.4, z: 0.4 },
  { x: 1.8, z: -6.2 },
  { x: 7.2, z: -7.4 },
  { x: 11.2, z: -3.6 },
  { x: 10.4, z: 3.6 },
  { x: 13.6, z: 6.4 },
  { x: 16.8, z: 2.8 },
  { x: 18.7, z: 0.0 },
  { x: 21.8, z: 0.0 },
];

// 14 strategically placed build pads beside road bends, clear of the road & moat
export const BUILD_PADS: BuildPadConfig[] = [
  { id: 0, x: -16.5, z: -1.4 },
  { id: 1, x: -15.6, z: -9.0 },
  { id: 2, x: -7.2, z: -1.5 },
  { id: 3, x: -14.8, z: 4.5 },
  { id: 4, x: -6.5, z: 10.1 },
  { id: 5, x: -4.2, z: 2.2 },
  { id: 6, x: 2.8, z: 4.4 },
  { id: 7, x: 4.0, z: -2.0 },
  { id: 8, x: -2.2, z: -6.6 },
  { id: 9, x: 7.2, z: -2.8 },
  { id: 10, x: 11.6, z: -9.8 },
  { id: 11, x: 6.8, z: 5.2 },
  { id: 12, x: 14.8, z: -2.4 },
  { id: 13, x: 14.8, z: 10.0 },
];

export function getWaveEnemyHpScale(wave: number): number {
  return 1 + (wave - 1) * 0.14;
}

export function getTotalTowerSpent(type: TowerType, level: number): number {
  const def = TOWER_DEFS[type];
  let total = def.cost;
  if (level >= 2 && def.levels[0].upgradeCost) total += def.levels[0].upgradeCost;
  if (level >= 3 && def.levels[1].upgradeCost) total += def.levels[1].upgradeCost;
  return total;
}

export function getUpgradeCost(type: TowerType, currentLevel: number): number | null {
  if (currentLevel >= 3) return null;
  const idx = currentLevel - 1;
  return TOWER_DEFS[type].levels[idx]?.upgradeCost ?? null;
}
