import { EnemyType, TowerType } from '../game/constants';

export type RoomStatus = 'lobby' | 'playing' | 'paused' | 'victory' | 'defeat';

export interface RoomMeta {
  hostUid: string;
  status: RoomStatus;
  playerCount: number;
  createdAt: number;
  updatedAt?: number;
  guestJoined?: boolean;
}

export interface RoomPlayer {
  uid: string;
  name: string;
  role: 'host' | 'guest';
  ready: boolean;
  coins: number;
  kills: number;
  connected: boolean;
  lastSeen: number;
}

export interface EnemySnapshot {
  id: string;
  type: EnemyType;
  progress: number;
  hp: number;
  maxHp: number;
  slowed: boolean;
  laneOffset: number;
}

export interface RoomGameState {
  wave: number;
  maxWaves: number;
  castleHp: number;
  maxCastleHp: number;
  score: number;
  waveActive: boolean;
  speed: 1 | 2;
  enemiesRemaining: number;
  enemiesSlain: number;
  nextWaveCountdown: number;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  updatedAt: number;
  enemies?: Record<string, EnemySnapshot>;
}

export interface RoomTower {
  padId: number;
  type: TowerType;
  level: 1 | 2 | 3;
  ownerUid: string;
  ownerSeat: 1 | 2;
  spent: number;
  updatedAt: number;
}

export interface RoomAction {
  id?: string;
  type: 'send_wave' | 'set_speed' | 'toggle_pause' | 'restart' | 'build' | 'upgrade' | 'sell';
  uid: string;
  padId?: number;
  towerType?: TowerType;
  value?: number | boolean;
  createdAt: number;
}

export interface RoomSnapshot {
  code: string;
  meta: RoomMeta;
  players: Record<string, RoomPlayer>;
  gameState?: RoomGameState;
  towers?: Record<string, RoomTower>;
}

export type GameMode = 'solo' | 'local-demo' | 'online';
