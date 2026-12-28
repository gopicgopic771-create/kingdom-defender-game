import { onAuthStateChanged, signInAnonymously, User } from 'firebase/auth';
import {
  get,
  onChildAdded,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  set,
  Unsubscribe,
  update,
} from 'firebase/database';
import { GAME_CONSTANTS, TowerType } from '../game/constants';
import { getFirebaseServices, isFirebaseConfigured } from './firebaseConfig';
import {
  RoomAction,
  RoomGameState,
  RoomPlayer,
  RoomSnapshot,
  RoomStatus,
  RoomTower,
} from './types';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

class MultiplayerService {
  private currentUser: User | null = null;
  private roomCode: string | null = null;
  private roomUnsub: Unsubscribe | null = null;
  private actionsUnsub: Unsubscribe | null = null;
  private handledActionIds = new Set<string>();

  public isConfigured(): boolean {
    return isFirebaseConfigured();
  }

  public getCurrentUid(): string | null {
    return this.currentUser?.uid ?? null;
  }

  public getRoomCode(): string | null {
    return this.roomCode;
  }

  public async ensureAnonymousAuth(): Promise<User> {
    const { auth } = getFirebaseServices();
    if (auth.currentUser) {
      this.currentUser = auth.currentUser;
      return auth.currentUser;
    }

    const existing = await new Promise<User | null>((resolve) => {
      const unsub = onAuthStateChanged(auth, (u) => {
        unsub();
        resolve(u);
      });
    });

    if (existing) {
      this.currentUser = existing;
      return existing;
    }

    const cred = await signInAnonymously(auth);
    this.currentUser = cred.user;
    return cred.user;
  }

  public async createRoom(playerName: string): Promise<string> {
    const user = await this.ensureAnonymousAuth();
    const { db } = getFirebaseServices();
    const cleanName = (playerName.trim() || 'Commander').slice(0, 24);

    // Try a few times in case of a rare room code collision
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateRoomCode();
      const metaRef = ref(db, `rooms/${code}/meta`);
      const snap = await get(metaRef);
      if (snap.exists()) continue;

      const now = Date.now();
      const initialPlayer: RoomPlayer = {
        uid: user.uid,
        name: cleanName,
        role: 'host',
        ready: false,
        coins: GAME_CONSTANTS.INITIAL_COOP_COINS,
        kills: 0,
        connected: true,
        lastSeen: now,
      };
      const initialGameState: RoomGameState = {
        wave: 1,
        maxWaves: GAME_CONSTANTS.MAX_WAVES,
        castleHp: GAME_CONSTANTS.MAX_CASTLE_HP,
        maxCastleHp: GAME_CONSTANTS.MAX_CASTLE_HP,
        score: 0,
        waveActive: false,
        speed: 1,
        enemiesRemaining: 0,
        enemiesSlain: 0,
        nextWaveCountdown: 0,
        bossName: '',
        bossHp: 0,
        bossMaxHp: 0,
        updatedAt: now,
      };

      await set(ref(db, `rooms/${code}`), {
        meta: {
          hostUid: user.uid,
          status: 'lobby',
          playerCount: 1,
          createdAt: now,
          updatedAt: now,
          guestJoined: false,
        },
        players: {
          [user.uid]: initialPlayer,
        },
        gameState: initialGameState,
      });

      const connectedRef = ref(db, `rooms/${code}/players/${user.uid}/connected`);
      void onDisconnect(connectedRef).set(false);
      this.roomCode = code;
      return code;
    }

    throw new Error('Could not allocate a unique room code. Please try again.');
  }

  public async joinRoom(rawCode: string, playerName: string): Promise<string> {
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      throw new Error('Enter a valid 6-character room code.');
    }

    const user = await this.ensureAnonymousAuth();
    const { db } = getFirebaseServices();
    const roomRef = ref(db, `rooms/${code}`);
    const snap = await get(roomRef);

    if (!snap.exists()) {
      throw new Error(`Room ${code} was not found.`);
    }

    const data = snap.val() as RoomSnapshot;
    const players = data.players ?? {};
    const alreadyInside = Boolean(players[user.uid]);

    if (!alreadyInside) {
      const playerCount = Object.keys(players).length;
      if (playerCount >= 2) {
        throw new Error(`Room ${code} is already full.`);
      }
      if (data.meta?.status !== 'lobby') {
        throw new Error(`Room ${code} has already started.`);
      }
    }

    const cleanName = (playerName.trim() || 'Defender').slice(0, 24);
    const now = Date.now();
    const isHost = data.meta?.hostUid === user.uid;
    const player: RoomPlayer = alreadyInside
      ? {
          ...players[user.uid],
          name: cleanName,
          connected: true,
          lastSeen: now,
        }
      : {
          uid: user.uid,
          name: cleanName,
          role: isHost ? 'host' : 'guest',
          ready: false,
          coins: GAME_CONSTANTS.INITIAL_COOP_COINS,
          kills: 0,
          connected: true,
          lastSeen: now,
        };

    await set(ref(db, `rooms/${code}/players/${user.uid}`), player);
    if (!isHost) {
      await set(ref(db, `rooms/${code}/meta/guestJoined`), true);
    }
    const connectedRef = ref(db, `rooms/${code}/players/${user.uid}/connected`);
    void onDisconnect(connectedRef).set(false);
    this.roomCode = code;
    return code;
  }

  public subscribeRoom(
    code: string,
    onUpdate: (snapshot: RoomSnapshot | null) => void,
    onError?: (err: Error) => void,
  ): () => void {
    const { db } = getFirebaseServices();
    if (this.roomUnsub) {
      this.roomUnsub();
      this.roomUnsub = null;
    }

    const roomRef = ref(db, `rooms/${code}`);
    this.roomUnsub = onValue(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          onUpdate(null);
          return;
        }
        const val = snap.val();
        onUpdate({
          code,
          meta: val.meta,
          players: val.players ?? {},
          gameState: val.gameState,
          towers: val.towers ?? {},
        });
      },
      (err) => {
        onError?.(err as Error);
      },
    );

    return () => {
      if (this.roomUnsub) {
        this.roomUnsub();
        this.roomUnsub = null;
      }
    };
  }

  public subscribeActions(
    code: string,
    onAction: (action: RoomAction) => void,
  ): () => void {
    const { db } = getFirebaseServices();
    if (this.actionsUnsub) {
      this.actionsUnsub();
      this.actionsUnsub = null;
    }
    this.handledActionIds.clear();
    const mountTime = Date.now() - 2000;

    const actionsRef = ref(db, `rooms/${code}/actions`);
    this.actionsUnsub = onChildAdded(actionsRef, (snap) => {
      const id = snap.key;
      if (!id || this.handledActionIds.has(id)) return;
      this.handledActionIds.add(id);
      const val = snap.val() as RoomAction;
      if (!val || (val.createdAt ?? 0) < mountTime) return;
      onAction({ ...val, id });
    });

    return () => {
      if (this.actionsUnsub) {
        this.actionsUnsub();
        this.actionsUnsub = null;
      }
    };
  }

  public async setReady(code: string, ready: boolean): Promise<void> {
    const user = await this.ensureAnonymousAuth();
    const { db } = getFirebaseServices();
    await update(ref(db, `rooms/${code}/players/${user.uid}`), {
      ready,
      lastSeen: Date.now(),
    });
  }

  public async setPlayerCount(code: string, playerCount: number): Promise<void> {
    const { db } = getFirebaseServices();
    await update(ref(db, `rooms/${code}/meta`), {
      playerCount: Math.min(2, Math.max(0, playerCount)),
      updatedAt: Date.now(),
    });
  }

  public async setRoomStatus(code: string, status: RoomStatus): Promise<void> {
    const { db } = getFirebaseServices();
    await update(ref(db, `rooms/${code}/meta`), {
      status,
      updatedAt: Date.now(),
    });
  }

  public async syncGameState(code: string, state: RoomGameState): Promise<void> {
    const { db } = getFirebaseServices();
    await set(ref(db, `rooms/${code}/gameState`), state);
  }

  public async syncPlayerCoins(
    code: string,
    uid: string,
    coins: number,
    kills?: number,
  ): Promise<void> {
    const { db } = getFirebaseServices();
    const payload: Record<string, number> = {
      coins: Math.max(0, Math.min(999999, Math.round(coins))),
      lastSeen: Date.now(),
    };
    if (typeof kills === 'number') {
      payload.kills = Math.max(0, Math.round(kills));
    }
    await update(ref(db, `rooms/${code}/players/${uid}`), payload);
  }

  public async upsertTower(code: string, tower: RoomTower): Promise<void> {
    const { db } = getFirebaseServices();
    await set(ref(db, `rooms/${code}/towers/${tower.padId}`), tower);
  }

  public async removeTower(code: string, padId: number): Promise<void> {
    const { db } = getFirebaseServices();
    await remove(ref(db, `rooms/${code}/towers/${padId}`));
  }

  public async clearTowers(code: string): Promise<void> {
    const { db } = getFirebaseServices();
    await remove(ref(db, `rooms/${code}/towers`));
  }

  public async sendAction(
    code: string,
    action: Omit<RoomAction, 'uid' | 'createdAt' | 'id'>,
  ): Promise<void> {
    const user = await this.ensureAnonymousAuth();
    const { db } = getFirebaseServices();
    const actionsRef = ref(db, `rooms/${code}/actions`);
    const payload: RoomAction = {
      ...action,
      uid: user.uid,
      createdAt: Date.now(),
    };
    await push(actionsRef, payload);
  }

  public async requestTowerBuild(
    code: string,
    padId: number,
    towerType: TowerType,
  ): Promise<void> {
    await this.sendAction(code, { type: 'build', padId, towerType });
  }

  public async requestTowerUpgrade(code: string, padId: number): Promise<void> {
    await this.sendAction(code, { type: 'upgrade', padId });
  }

  public async requestTowerSell(code: string, padId: number): Promise<void> {
    await this.sendAction(code, { type: 'sell', padId });
  }

  public async leaveRoom(isHost: boolean): Promise<void> {
    const code = this.roomCode;
    if (this.roomUnsub) {
      this.roomUnsub();
      this.roomUnsub = null;
    }
    if (this.actionsUnsub) {
      this.actionsUnsub();
      this.actionsUnsub = null;
    }
    this.roomCode = null;
    if (!code || !this.currentUser || !isFirebaseConfigured()) return;

    try {
      const { db } = getFirebaseServices();
      if (isHost) {
        await remove(ref(db, `rooms/${code}`));
      } else {
        await remove(ref(db, `rooms/${code}/players/${this.currentUser.uid}`));
      }
    } catch {
      // Ignore disconnect errors when leaving cleanly
    }
  }
}

export const multiplayerService = new MultiplayerService();
