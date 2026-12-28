import { Crown, Home, Pause, Play, RotateCcw, ShieldX, Users, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/engine';

interface PauseOverlayProps {
  muted: boolean;
  isHost: boolean;
  isOnline: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onResetCamera: () => void;
  onExitToMenu: () => void;
}

export function PauseOverlay({
  muted,
  isHost,
  isOnline,
  onResume,
  onRestart,
  onToggleMute,
  onResetCamera,
  onExitToMenu,
}: PauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d14]/72 p-4">
      <div className="kd-panel-in w-full max-w-xs rounded-2xl border border-[#e0b35e]/35 bg-[#101620] p-5 text-center shadow-2xl">
        <Pause className="mx-auto h-7 w-7 text-[#f0ca7b]" />
        <h2 className="mt-2 font-display text-2xl font-bold text-[#f4efe4]">Paused</h2>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#e0b35e] px-4 text-sm font-bold text-[#14110b] hover:bg-[#f0ca7b]"
          >
            <Play className="h-4 w-4 fill-current" />
            Resume
          </button>

          {(!isOnline || isHost) && (
            <button
              type="button"
              onClick={onRestart}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#182130] px-4 text-sm font-semibold text-[#f4efe4] hover:bg-[#222f44]"
            >
              <RotateCcw className="h-4 w-4" />
              Restart Match
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#141c28] text-xs font-medium text-[#e8e0cf] hover:bg-[#1e2838]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              {muted ? 'Muted' : 'Sound On'}
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#141c28] text-xs font-medium text-[#e8e0cf] hover:bg-[#1e2838]"
            >
              <RotateCcw className="h-4 w-4" />
              Center View
            </button>
          </div>

          <button
            type="button"
            onClick={onExitToMenu}
            className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-xs font-medium text-[#b7ad9a] hover:bg-white/5 hover:text-white"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultOverlayProps {
  hud: HudSnapshot;
  isHost: boolean;
  onPlayAgain: () => void;
  onOpenLobby: () => void;
  onExitToMenu: () => void;
}

export function ResultOverlay({
  hud,
  isHost,
  onPlayAgain,
  onOpenLobby,
  onExitToMenu,
}: ResultOverlayProps) {
  const victory = hud.screenState === 'victory';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d14]/76 p-4">
      <div className="kd-panel-in w-full max-w-md rounded-2xl border border-[#e0b35e]/35 bg-[#101620] p-6 text-center shadow-2xl">
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${
            victory ? 'bg-[#2a2313] text-[#f0ca7b]' : 'bg-[#2c1518] text-[#e86464]'
          }`}
        >
          {victory ? <Crown className="h-7 w-7" /> : <ShieldX className="h-7 w-7" />}
        </div>

        <h2 className="mt-3 font-display text-3xl font-extrabold tracking-wide text-[#f4efe4]">
          {victory ? 'Victory' : 'Castle Fallen'}
        </h2>
        <p className="mt-1 text-sm text-[#c9bfa9]">
          {victory
            ? 'You repelled all ten waves and saved the kingdom.'
            : `The siege broke through on wave ${hud.wave}.`}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#0c1119] p-4 text-left sm:grid-cols-4 sm:text-center">
          <div>
            <div className="text-[11px] text-[#b7ad9a]">Wave</div>
            <div className="text-lg font-bold text-[#f4efe4] tabular-nums">
              {hud.wave}/{hud.maxWaves}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#b7ad9a]">Score</div>
            <div className="text-lg font-bold text-[#f0ca7b] tabular-nums">{hud.score}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#b7ad9a]">Slain</div>
            <div className="text-lg font-bold text-[#f4efe4] tabular-nums">{hud.enemiesSlain}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#b7ad9a]">Castle HP</div>
            <div className="text-lg font-bold text-[#f4efe4] tabular-nums">
              {hud.castleHp}/{hud.maxCastleHp}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {(hud.mode !== 'online' || isHost) && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex min-h-[46px] items-center gap-2 rounded-xl bg-[#e0b35e] px-5 text-sm font-bold text-[#14110b] hover:bg-[#f0ca7b]"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          )}
          <button
            type="button"
            onClick={onOpenLobby}
            className="flex min-h-[46px] items-center gap-2 rounded-xl border border-white/15 bg-[#182130] px-4 text-sm font-semibold text-[#f4efe4] hover:bg-[#223045]"
          >
            <Users className="h-4 w-4 text-[#f0ca7b]" />
            Lobby
          </button>
          <button
            type="button"
            onClick={onExitToMenu}
            className="flex min-h-[46px] items-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-medium text-[#b7ad9a] hover:bg-white/5 hover:text-white"
          >
            <Home className="h-4 w-4" />
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}
