import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PauseOverlay, ResultOverlay } from './components/GameOverlays';
import { MainMenu } from './components/MainMenu';
import { MultiplayerLobby } from './components/MultiplayerLobby';
import { soundEngine } from './game/audio';
import { GAME_CONSTANTS, TowerType } from './game/constants';
import { HudSnapshot, KingdomDefenderEngine } from './game/engine';
import { isFirebaseConfigured } from './multiplayer/firebaseConfig';
import { multiplayerService } from './multiplayer/multiplayerService';
import { RoomSnapshot } from './multiplayer/types';

type UiRoute = 'menu' | 'lobby' | 'game';

const INITIAL_HUD: HudSnapshot = {
  screenState: 'menu',
  mode: 'solo',
  wave: 1,
  maxWaves: GAME_CONSTANTS.MAX_WAVES,
  waveActive: false,
  waveTitle: 'Goblin Vanguard',
  castleHp: GAME_CONSTANTS.MAX_CASTLE_HP,
  maxCastleHp: GAME_CONSTANTS.MAX_CASTLE_HP,
  coins: GAME_CONSTANTS.INITIAL_SOLO_COINS,
  partnerCoins: GAME_CONSTANTS.INITIAL_COOP_COINS,
  activeSeat: 1,
  score: 0,
  enemiesRemaining: 0,
  enemiesSlain: 0,
  towersBuilt: 0,
  speed: 1,
  nextWaveCountdown: 0,
  bossName: '',
  bossHp: 0,
  bossMaxHp: 0,
  bannerText: '',
  bannerIsBoss: false,
  selectedPad: null,
  toastText: '',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KingdomDefenderEngine | null>(null);

  const [uiRoute, setUiRoute] = useState<UiRoute>('menu');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);

  // Firebase multiplayer state
  const firebaseConfigured = isFirebaseConfigured();
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [lobbyBusy, setLobbyBusy] = useState(false);
  const [lobbyError, setLobbyError] = useState('');

  // Refs for callbacks used inside the long-lived Three.js engine
  const roomRef = useRef<RoomSnapshot | null>(null);
  const uidRef = useRef<string | null>(null);
  const uiRouteRef = useRef<UiRoute>('menu');
  const gameStartedForRoomRef = useRef<string | null>(null);
  const unsubRoomRef = useRef<(() => void) | null>(null);
  const unsubActionsRef = useRef<(() => void) | null>(null);

  roomRef.current = room;
  uidRef.current = currentUid;
  uiRouteRef.current = uiRoute;

  const isHost = Boolean(
    room && currentUid && room.meta?.hostUid === currentUid,
  );

  // Mount Three.js engine once in dedicated container ref
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new KingdomDefenderEngine(mount, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onOnlineStatePush: (payload) => {
        const activeRoom = roomRef.current;
        const myUid = uidRef.current;
        if (!activeRoom || !myUid || activeRoom.meta?.hostUid !== myUid) return;

        void multiplayerService.syncGameState(activeRoom.code, {
          wave: payload.wave,
          maxWaves: GAME_CONSTANTS.MAX_WAVES,
          castleHp: payload.castleHp,
          maxCastleHp: GAME_CONSTANTS.MAX_CASTLE_HP,
          score: payload.score,
          waveActive: payload.waveActive,
          speed: payload.speed,
          enemiesRemaining: payload.enemiesRemaining,
          enemiesSlain: payload.enemiesSlain,
          nextWaveCountdown: payload.nextWaveCountdown,
          bossName: payload.bossName,
          bossHp: payload.bossHp,
          bossMaxHp: payload.bossMaxHp,
          enemies: payload.enemies,
          updatedAt: Date.now(),
        });

        const players = Object.values(activeRoom.players ?? {});
        const hostPlayer = players.find((p) => p.uid === activeRoom.meta.hostUid);
        const guestPlayer = players.find((p) => p.uid !== activeRoom.meta.hostUid);

        if (hostPlayer) {
          void multiplayerService.syncPlayerCoins(
            activeRoom.code,
            hostPlayer.uid,
            payload.coinsP1,
            payload.killsP1,
          );
        }
        if (guestPlayer) {
          void multiplayerService.syncPlayerCoins(
            activeRoom.code,
            guestPlayer.uid,
            payload.coinsP2,
            payload.killsP2,
          );
        }
        if (payload.status !== activeRoom.meta.status) {
          void multiplayerService.setRoomStatus(activeRoom.code, payload.status);
        }
      },
      onOnlineTowerMutate: (action) => {
        const activeRoom = roomRef.current;
        if (!activeRoom) return;
        if (action.kind === 'build' && action.type) {
          void multiplayerService.requestTowerBuild(activeRoom.code, action.padId, action.type);
        } else if (action.kind === 'upgrade') {
          void multiplayerService.requestTowerUpgrade(activeRoom.code, action.padId);
        } else if (action.kind === 'sell') {
          void multiplayerService.requestTowerSell(activeRoom.code, action.padId);
        }
      },
      onOnlineHostTowerCommit: (tower, padId) => {
        const activeRoom = roomRef.current;
        if (!activeRoom) return;
        if (tower) {
          void multiplayerService.upsertTower(activeRoom.code, tower);
        } else {
          void multiplayerService.removeTower(activeRoom.code, padId);
        }
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Cleanup multiplayer subscriptions on unmount
  useEffect(() => {
    return () => {
      unsubRoomRef.current?.();
      unsubActionsRef.current?.();
    };
  }, []);

  const detachRoomListeners = useCallback(() => {
    unsubRoomRef.current?.();
    unsubRoomRef.current = null;
    unsubActionsRef.current?.();
    unsubActionsRef.current = null;
    gameStartedForRoomRef.current = null;
  }, []);

  const attachRoomListeners = useCallback(
    (code: string, myUid: string) => {
      detachRoomListeners();

      unsubRoomRef.current = multiplayerService.subscribeRoom(
        code,
        (snapshot) => {
          if (!snapshot) {
            setRoom(null);
            setLobbyError('The room was closed by the host.');
            if (uiRouteRef.current === 'game') {
              setUiRoute('lobby');
              engineRef.current?.setMenuState();
            }
            return;
          }

          setRoom(snapshot);
          const playerList = Object.values(snapshot.players ?? {});
          const amHost = snapshot.meta?.hostUid === myUid;
          const guest = playerList.find((p) => p.uid !== snapshot.meta.hostUid);

          if (amHost && snapshot.meta.playerCount !== playerList.length) {
            void multiplayerService.setPlayerCount(code, playerList.length);
          }

          // Transition both players into the 3D battle when host starts
          if (
            snapshot.meta.status === 'playing' &&
            gameStartedForRoomRef.current !== `${code}-${snapshot.meta.createdAt}`
          ) {
            gameStartedForRoomRef.current = `${code}-${snapshot.meta.createdAt}`;
            setUiRoute('game');
            engineRef.current?.startGame({
              mode: 'online',
              isHost: amHost,
              localUid: myUid,
              hostUid: snapshot.meta.hostUid,
              guestUid: guest?.uid ?? 'guest',
              localSeat: amHost ? 1 : 2,
            });
          }

          // Guest reconciles authoritative host game state & towers
          if (!amHost && uiRouteRef.current === 'game' && snapshot.gameState) {
            const hostPlayer = snapshot.players?.[snapshot.meta.hostUid];
            const myPlayer = snapshot.players?.[myUid];
            engineRef.current?.applyRemoteTowers(snapshot.towers ?? {});
            engineRef.current?.applyRemoteGameState({
              wave: snapshot.gameState.wave,
              castleHp: snapshot.gameState.castleHp,
              score: snapshot.gameState.score,
              waveActive: snapshot.gameState.waveActive,
              speed: snapshot.gameState.speed,
              enemiesSlain: snapshot.gameState.enemiesSlain,
              nextWaveCountdown: snapshot.gameState.nextWaveCountdown,
              coinsP1: hostPlayer?.coins ?? 0,
              coinsP2: myPlayer?.coins ?? 0,
              enemies: snapshot.gameState.enemies,
              status: snapshot.meta.status,
            });
          }
        },
        (err) => {
          setLobbyError(err.message);
        },
      );

      // Host listens for guest action requests (build/upgrade/sell/wave/speed)
      unsubActionsRef.current = multiplayerService.subscribeActions(code, (action) => {
        const activeRoom = roomRef.current;
        if (!activeRoom || activeRoom.meta.hostUid !== myUid) return;
        const seat: 1 | 2 = action.uid === activeRoom.meta.hostUid ? 1 : 2;
        if (action.type === 'build' && typeof action.padId === 'number' && action.towerType) {
          engineRef.current?.commitTowerBuild(action.padId, action.towerType, seat, action.uid);
        } else if (action.type === 'upgrade' && typeof action.padId === 'number') {
          engineRef.current?.commitTowerUpgrade(action.padId, seat);
        } else if (action.type === 'sell' && typeof action.padId === 'number') {
          engineRef.current?.commitTowerSell(action.padId, seat);
        } else if (action.type === 'send_wave') {
          engineRef.current?.triggerNextWave();
        } else if (action.type === 'set_speed' && (action.value === 1 || action.value === 2)) {
          engineRef.current?.setSpeed(action.value);
        }
      });
    },
    [detachRoomListeners],
  );

  // -------------------- UI Handlers --------------------
  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handlePlaySolo = () => {
    soundEngine.unlock();
    setUiRoute('game');
    engineRef.current?.startGame({ mode: 'solo', isHost: true, localSeat: 1 });
  };

  const handlePlayLocalDemo = () => {
    soundEngine.unlock();
    setUiRoute('game');
    engineRef.current?.startGame({
      mode: 'local-demo',
      isHost: true,
      localSeat: 1,
      hostUid: 'local-p1',
      guestUid: 'local-p2',
    });
  };

  const handleOpenLobby = () => {
    soundEngine.unlock();
    setLobbyError('');
    setUiRoute('lobby');
    engineRef.current?.setMenuState();
  };

  const handleCreateRoom = async (playerName: string) => {
    setLobbyBusy(true);
    setLobbyError('');
    try {
      const code = await multiplayerService.createRoom(playerName);
      const uid = multiplayerService.getCurrentUid();
      if (!uid) throw new Error('Anonymous sign-in did not return a user ID.');
      setCurrentUid(uid);
      attachRoomListeners(code, uid);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Failed to create room.');
    } finally {
      setLobbyBusy(false);
    }
  };

  const handleJoinRoom = async (code: string, playerName: string) => {
    setLobbyBusy(true);
    setLobbyError('');
    try {
      const joinedCode = await multiplayerService.joinRoom(code, playerName);
      const uid = multiplayerService.getCurrentUid();
      if (!uid) throw new Error('Anonymous sign-in did not return a user ID.');
      setCurrentUid(uid);
      attachRoomListeners(joinedCode, uid);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Failed to join room.');
    } finally {
      setLobbyBusy(false);
    }
  };

  const handleToggleReady = () => {
    if (!room || !currentUid) return;
    const me = room.players?.[currentUid];
    if (!me) return;
    void multiplayerService.setReady(room.code, !me.ready);
  };

  const handleStartOnlineMatch = async () => {
    if (!room || !isHost) return;
    await multiplayerService.clearTowers(room.code);
    await multiplayerService.setRoomStatus(room.code, 'playing');
  };

  const handleLeaveRoom = async () => {
    const amHost = Boolean(room && currentUid && room.meta?.hostUid === currentUid);
    detachRoomListeners();
    await multiplayerService.leaveRoom(amHost);
    setRoom(null);
    setLobbyError('');
    setUiRoute('menu');
    engineRef.current?.setMenuState();
  };

  const handleExitToMenu = () => {
    if (room) {
      void handleLeaveRoom();
      return;
    }
    setUiRoute('menu');
    engineRef.current?.setMenuState();
  };

  const handleRestartMatch = () => {
    if (hud.mode === 'online' && room && isHost) {
      void multiplayerService.clearTowers(room.code);
      const guest = Object.values(room.players ?? {}).find((p) => p.uid !== room.meta.hostUid);
      engineRef.current?.startGame({
        mode: 'online',
        isHost: true,
        localUid: currentUid ?? 'host',
        hostUid: room.meta.hostUid,
        guestUid: guest?.uid ?? 'guest',
        localSeat: 1,
      });
      return;
    }
    engineRef.current?.startGame({
      mode: hud.mode,
      isHost: true,
      localSeat: 1,
    });
  };

  const handleSelectBuildType = (type: TowerType | null) => {
    engineRef.current?.selectBuildType(type);
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0e131b]">
      {/* Isolated WebGL canvas container (never torn down by React state updates) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Kingdom Defender 3D Battlefield"
      />

      {uiRoute === 'menu' && (
        <MainMenu
          firebaseConfigured={firebaseConfigured}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPlaySolo={handlePlaySolo}
          onOpenMultiplayer={handleOpenLobby}
          onPlayLocalDemo={handlePlayLocalDemo}
        />
      )}

      {uiRoute === 'lobby' && (
        <MultiplayerLobby
          firebaseConfigured={firebaseConfigured}
          room={room}
          currentUid={currentUid}
          busy={lobbyBusy}
          error={lobbyError}
          onBack={() => setUiRoute('menu')}
          onCreateRoom={(name) => void handleCreateRoom(name)}
          onJoinRoom={(code, name) => void handleJoinRoom(code, name)}
          onToggleReady={handleToggleReady}
          onStartMatch={() => void handleStartOnlineMatch()}
          onLeaveRoom={() => void handleLeaveRoom()}
          onLaunchLocalDemo={handlePlayLocalDemo}
        />
      )}

      {uiRoute === 'game' && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            roomCode={room?.code ?? null}
            isHost={hud.mode !== 'online' || isHost}
            onToggleMute={handleToggleMute}
            onTogglePause={() => engineRef.current?.setPaused(hud.screenState !== 'paused')}
            onToggleSpeed={() => engineRef.current?.setSpeed(hud.speed === 1 ? 2 : 1)}
            onSendWave={() => engineRef.current?.triggerNextWave()}
            onResetCamera={() => engineRef.current?.resetCameraForViewport()}
            onSelectBuildType={handleSelectBuildType}
            onUpgradeTower={(padId) => engineRef.current?.upgradeTower(padId)}
            onSellTower={(padId) => engineRef.current?.sellTower(padId)}
            onClearSelection={() => engineRef.current?.clearSelection()}
            onSelectDemoSeat={(seat) => engineRef.current?.setActiveDemoSeat(seat)}
          />

          {hud.screenState === 'paused' && (
            <PauseOverlay
              muted={muted}
              isHost={isHost}
              isOnline={hud.mode === 'online'}
              onResume={() => engineRef.current?.setPaused(false)}
              onRestart={handleRestartMatch}
              onToggleMute={handleToggleMute}
              onResetCamera={() => engineRef.current?.resetCameraForViewport()}
              onExitToMenu={handleExitToMenu}
            />
          )}

          {(hud.screenState === 'victory' || hud.screenState === 'defeat') && (
            <ResultOverlay
              hud={hud}
              isHost={isHost}
              onPlayAgain={handleRestartMatch}
              onOpenLobby={handleOpenLobby}
              onExitToMenu={handleExitToMenu}
            />
          )}
        </>
      )}
    </div>
  );
}
