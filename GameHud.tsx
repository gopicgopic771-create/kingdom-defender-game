import { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  ChevronDown,
  ChevronUp,
  Coins,
  Crosshair,
  FastForward,
  Flame,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TOWER_DEFS, TOWER_ORDER, TowerType } from '../game/constants';
import { HudSnapshot } from '../game/engine';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  roomCode: string | null;
  isHost: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onToggleSpeed: () => void;
  onSendWave: () => void;
  onResetCamera: () => void;
  onSelectBuildType: (type: TowerType | null) => void;
  onUpgradeTower: (padId: number) => void;
  onSellTower: (padId: number) => void;
  onClearSelection: () => void;
  onSelectDemoSeat: (seat: 1 | 2) => void;
}

function TowerGlyph({ type, className }: { type: TowerType; className?: string }) {
  switch (type) {
    case 'archer':
      return <Crosshair className={className} />;
    case 'cannon':
      return <Flame className={className} />;
    case 'magic':
      return <Sparkles className={className} />;
    case 'ice':
      return <Snowflake className={className} />;
  }
}

export function GameHud({
  hud,
  muted,
  roomCode,
  isHost,
  onToggleMute,
  onTogglePause,
  onToggleSpeed,
  onSendWave,
  onResetCamera,
  onSelectBuildType,
  onUpgradeTower,
  onSellTower,
  onClearSelection,
  onSelectDemoSeat,
}: GameHudProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [selectedBuildHint, setSelectedBuildHint] = useState<TowerType | null>(null);
  const [isNarrowPortrait, setIsNarrowPortrait] = useState(false);
  const [dismissRotate, setDismissRotate] = useState(false);

  useEffect(() => {
    const check = () => {
      setIsNarrowPortrait(window.innerWidth < 600 && window.innerHeight > window.innerWidth * 1.15);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const hpPct = Math.max(0, Math.min(100, (hud.castleHp / Math.max(1, hud.maxCastleHp)) * 100));
  const selectedTower = hud.selectedPad?.tower;
  const canStartNextWave =
    !hud.waveActive && hud.wave <= hud.maxWaves && (hud.mode !== 'online' || isHost);

  const handleTowerButtonClick = (type: TowerType) => {
    if (hud.selectedPad && !hud.selectedPad.tower) {
      onSelectBuildType(type);
      setSelectedBuildHint(null);
      return;
    }
    const next = selectedBuildHint === type ? null : type;
    setSelectedBuildHint(next);
    onSelectBuildType(next);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-top safe-bottom safe-x">
      {/* Compact Landscape Top HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        {/* Left: Core Kingdom Stats */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#e0b35e]/28 bg-[#101620]/90 px-3 py-1.5 shadow-md">
          <div className="flex items-center gap-1.5">
            <Heart className="h-4 w-4 text-[#e05252]" />
            <div className="flex flex-col">
              <div className="flex items-baseline gap-1 text-xs font-bold text-[#f4efe4] tabular-nums leading-none">
                <span>{hud.castleHp}</span>
                <span className="text-[10px] font-medium text-[#b7ad9a]">/{hud.maxCastleHp}</span>
              </div>
              <div className="mt-1 h-1.5 w-14 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full transition-transform origin-left"
                  style={{
                    width: '100%',
                    transform: `scaleX(${hpPct / 100})`,
                    backgroundColor: hpPct > 50 ? '#3db87e' : hpPct > 25 ? '#e0b35e' : '#d94f4f',
                  }}
                />
              </div>
            </div>
          </div>

          <span className="h-5 w-px bg-white/15" aria-hidden="true" />

          <div className="flex items-center gap-1.5 text-sm font-bold text-[#f0ca7b] tabular-nums">
            <Coins className="h-4 w-4" />
            <span>{hud.coins}</span>
            {hud.mode !== 'solo' && (
              <span className="ml-1 text-[11px] font-medium text-[#8fc7ee]">
                · Ally {hud.partnerCoins}
              </span>
            )}
          </div>

          <span className="h-5 w-px bg-white/15 hidden sm:block" aria-hidden="true" />

          <div className="hidden sm:flex items-baseline gap-1.5 text-xs text-[#e8e0cf] tabular-nums">
            <span className="font-semibold text-[#f4efe4]">
              Wave {hud.wave}/{hud.maxWaves}
            </span>
            <span className="text-[#b7ad9a]">· Score {hud.score}</span>
            {roomCode && <span className="font-mono text-[#f0ca7b]">· {roomCode}</span>}
          </div>
        </div>

        {/* Center/Right: Action Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {hud.mode === 'local-demo' && (
            <div className="flex items-center rounded-xl border border-white/15 bg-[#101620]/90 p-0.5">
              {([1, 2] as const).map((seat) => (
                <button
                  key={seat}
                  type="button"
                  onClick={() => onSelectDemoSeat(seat)}
                  className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition-colors ${
                    hud.activeSeat === seat
                      ? seat === 1
                        ? 'bg-[#e0b35e] text-[#14110b]'
                        : 'bg-[#4ca6e8] text-[#0c141d]'
                      : 'text-[#c9bfa9] hover:text-white'
                  }`}
                >
                  P{seat}
                </button>
              ))}
            </div>
          )}

          {canStartNextWave && (
            <button
              type="button"
              onClick={onSendWave}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#e0b35e] px-3 text-xs font-bold text-[#14110b] shadow-md transition-colors hover:bg-[#f0ca7b] active:scale-95 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {hud.nextWaveCountdown > 0 ? `Wave ${hud.wave} (${hud.nextWaveCountdown}s)` : `Send Wave ${hud.wave}`}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSpeed}
            aria-label="Toggle game speed"
            className={`flex min-h-[38px] min-w-[40px] items-center justify-center gap-1 rounded-xl border px-2 text-xs font-bold transition-colors tabular-nums ${
              hud.speed === 2
                ? 'border-[#e0b35e] bg-[#2a2314] text-[#f0ca7b]'
                : 'border-white/15 bg-[#101620]/90 text-[#f4efe4] hover:border-white/35'
            }`}
          >
            <FastForward className="h-3.5 w-3.5" />
            {hud.speed}×
          </button>

          <button
            type="button"
            onClick={onResetCamera}
            aria-label="Reset camera"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-white/15 bg-[#101620]/90 text-[#f4efe4] hover:border-white/35"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-white/15 bg-[#101620]/90 text-[#f4efe4] hover:border-white/35"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            aria-label="Pause game"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-white/15 bg-[#101620]/90 text-[#f4efe4] hover:border-[#e0b35e]/60"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Compact mobile wave line when screen is tiny */}
      <div className="flex sm:hidden items-center justify-center mt-1">
        <div className="rounded-lg bg-[#101620]/85 px-2.5 py-0.5 text-[11px] font-medium text-[#e8e0cf] tabular-nums">
          Wave {hud.wave}/{hud.maxWaves} · {hud.enemiesRemaining} foes · Score {hud.score}
        </div>
      </div>

      {/* Boss HP bar (only visible when a boss is active) */}
      {hud.bossMaxHp > 0 && hud.bossHp > 0 && (
        <div className="mx-auto mt-1 w-full max-w-sm rounded-xl border border-[#d94f4f]/60 bg-[#181014]/92 px-3 py-1.5 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold text-[#ffb4b4] tabular-nums">
            <span>{hud.bossName}</span>
            <span>
              {hud.bossHp} / {hud.bossMaxHp}
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full bg-[#d94f4f] origin-left transition-transform"
              style={{
                width: '100%',
                transform: `scaleX(${Math.max(0, Math.min(1, hud.bossHp / hud.bossMaxHp))})`,
              }}
            />
          </div>
        </div>
      )}

      {/* Center wave / boss announcement banner (non-blocking) */}
      <div className="flex flex-1 flex-col items-center justify-start pt-4">
        {hud.bannerText && (
          <div
            className={`kd-panel-in rounded-xl border px-4 py-2 text-center shadow-lg ${
              hud.bannerIsBoss
                ? 'border-[#d94f4f]/70 bg-[#261115]/92 text-[#ffcfc9]'
                : 'border-[#e0b35e]/45 bg-[#101620]/90 text-[#f4efe4]'
            }`}
          >
            <div className="font-display text-sm font-bold tracking-wide sm:text-base">
              {hud.bannerText}
            </div>
          </div>
        )}
      </div>

      {/* Toast message right above dock */}
      {hud.toastText && (
        <div className="mx-auto mb-1.5 rounded-lg bg-[#101620]/92 px-3 py-1 text-xs font-medium text-[#f0ca7b] shadow-md">
          {hud.toastText}
        </div>
      )}

      {/* Portrait hint banner (dismissible) */}
      {isNarrowPortrait && !dismissRotate && (
        <div className="pointer-events-auto mx-auto mb-2 flex items-center gap-2 rounded-xl border border-[#e0b35e]/35 bg-[#101620]/92 px-3 py-1.5 text-xs text-[#e8e0cf]">
          <span>Rotate to landscape for the best battlefield view</span>
          <button
            type="button"
            onClick={() => setDismissRotate(true)}
            className="text-[#b7ad9a] hover:text-white"
            aria-label="Dismiss rotate tip"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Collapsible Tower Dock / Inspector */}
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-[#e0b35e]/28 bg-[#101620]/92 px-3 py-0.5 text-[11px] font-medium text-[#c9bfa9] hover:text-[#f4efe4]"
        >
          {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {dockCollapsed ? 'Show Towers' : 'Hide Bar'}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border border-[#e0b35e]/30 bg-[#101620]/92 p-1.5 shadow-xl">
            {selectedTower && hud.selectedPad ? (
              /* Tower Upgrade / Sell Inspector */
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#182130]"
                    style={{ color: TOWER_DEFS[selectedTower.type].color }}
                  >
                    <TowerGlyph type={selectedTower.type} className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#f4efe4]">
                      <span>{TOWER_DEFS[selectedTower.type].name}</span>
                      <span className="text-xs font-semibold text-[#f0ca7b]">
                        Lv {selectedTower.level}
                      </span>
                      <span className="text-[11px] font-normal text-[#b7ad9a]">
                        · P{selectedTower.ownerSeat}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#c9bfa9] tabular-nums">
                      Dmg {selectedTower.damage}
                      {selectedTower.nextDamage ? ` → ${selectedTower.nextDamage}` : ''} · Rng{' '}
                      {selectedTower.range.toFixed(1)}
                      {selectedTower.nextRange ? ` → ${selectedTower.nextRange.toFixed(1)}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedTower.upgradeCost !== null ? (
                    <button
                      type="button"
                      disabled={hud.coins < selectedTower.upgradeCost}
                      onClick={() => onUpgradeTower(hud.selectedPad!.padId)}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#e0b35e] px-3.5 text-xs font-bold text-[#14110b] transition-colors hover:bg-[#f0ca7b] disabled:opacity-45 whitespace-nowrap shrink-0 tabular-nums"
                    >
                      <ArrowUpCircle className="h-4 w-4" />
                      Upgrade ({selectedTower.upgradeCost}g)
                    </button>
                  ) : (
                    <span className="px-2 text-xs font-semibold text-[#3db87e]">Max Level</span>
                  )}

                  <button
                    type="button"
                    onClick={() => onSellTower(hud.selectedPad!.padId)}
                    className="flex min-h-[42px] items-center gap-1 rounded-xl border border-[#d94f4f]/50 bg-[#2a1518] px-3 text-xs font-semibold text-[#f6b8b8] hover:bg-[#3a1c20] whitespace-nowrap shrink-0 tabular-nums"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    +{selectedTower.refund}g
                  </button>

                  <button
                    type="button"
                    onClick={onClearSelection}
                    aria-label="Close inspector"
                    className="flex min-h-[42px] min-w-[38px] items-center justify-center rounded-xl border border-white/15 bg-white/5 text-[#d8ceb8] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              /* Tower Placement Selector */
              <div className="grid grid-cols-4 gap-1.5">
                {TOWER_ORDER.map((type) => {
                  const def = TOWER_DEFS[type];
                  const affordable = hud.coins >= def.cost;
                  const active = selectedBuildHint === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleTowerButtonClick(type)}
                      className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-1.5 py-1.5 transition-all active:scale-[0.97] sm:flex-row sm:justify-start sm:gap-2.5 sm:px-3 ${
                        active
                          ? 'border-[#f0ca7b] bg-[#242117]'
                          : 'border-white/10 bg-[#141c28] hover:border-white/28'
                      } ${affordable ? 'opacity-100' : 'opacity-55'}`}
                    >
                      <div
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/30 sm:h-8 sm:w-8"
                        style={{ color: def.color }}
                      >
                        <TowerGlyph type={type} className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                      <div className="min-w-0 text-center sm:text-left">
                        <div className="truncate text-xs font-bold text-[#f4efe4] leading-tight">
                          {def.name}
                        </div>
                        <div className="text-[11px] font-semibold text-[#f0ca7b] tabular-nums leading-tight">
                          {def.cost}g
                          <span className="hidden md:inline font-normal text-[#b7ad9a]">
                            {' '}
                            · {def.shortRole}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
