import { Crown, Play, Users, Volume2, VolumeX, Swords } from 'lucide-react';

interface MainMenuProps {
  firebaseConfigured: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onPlaySolo: () => void;
  onOpenMultiplayer: () => void;
  onPlayLocalDemo: () => void;
}

export function MainMenu({
  firebaseConfigured,
  muted,
  onToggleMute,
  onPlaySolo,
  onOpenMultiplayer,
  onPlayLocalDemo,
}: MainMenuProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-top safe-bottom safe-x">
      {/* Subtle dark top/bottom scrims for crisp contrast without hiding the sunlit 3D castle */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#0b1018]/65 via-transparent to-[#0b1018]/78"
      />

      {/* Top row: sound toggle */}
      <div className="relative z-10 flex items-center justify-between pt-1">
        <div className="text-xs font-medium tracking-wide text-[#f4efe4]/85">
          {firebaseConfigured ? 'Online Multiplayer Ready' : 'Local Demo Mode · Firebase Not Configured'}
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#e0b35e]/30 bg-[#101620]/85 text-[#f4efe4] transition-colors hover:border-[#e0b35e]/70 hover:text-[#f0ca7b] active:scale-95"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Centered floating royal title + primary actions */}
      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center text-center pb-4 sm:pb-6">
        <div className="mb-2 flex items-center justify-center gap-2 text-[#f0ca7b]">
          <Crown className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.8} />
        </div>
        <h1
          className="font-display text-4xl font-extrabold tracking-wide text-[#f4efe4] sm:text-6xl"
          style={{ textShadow: '0 4px 24px rgba(0, 0, 0, 0.72)', textWrap: 'balance' }}
        >
          Kingdom Defender
        </h1>
        <p
          className="mt-2 max-w-md text-sm text-[#e8e0cf] sm:text-base"
          style={{ textShadow: '0 2px 12px rgba(0, 0, 0, 0.75)' }}
        >
          Build Archer, Cannon, Magic, and Ice towers to hold the castle across ten siege waves.
        </p>

        <div className="pointer-events-auto mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onPlaySolo}
            className="flex min-h-[48px] items-center gap-2 rounded-xl bg-[#e0b35e] px-6 py-3 text-sm font-bold text-[#14110b] shadow-lg transition-all hover:bg-[#f0ca7b] active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            Play Solo
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[#e0b35e]/45 bg-[#101620]/90 px-5 py-3 text-sm font-semibold text-[#f4efe4] transition-all hover:border-[#f0ca7b] hover:bg-[#182130] active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <Users className="h-4 w-4 text-[#f0ca7b]" />
            Multiplayer
          </button>

          <button
            type="button"
            onClick={onPlayLocalDemo}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/20 bg-[#101620]/85 px-5 py-3 text-sm font-semibold text-[#f4efe4] transition-all hover:border-white/45 hover:bg-[#182130] active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <Swords className="h-4 w-4 text-[#5fc4e8]" />
            Local 2P Demo
          </button>
        </div>

        <p className="mt-4 text-xs text-[#d6cbb6]/80">
          Tap stone pads to build · Drag to pan · Pinch or scroll to zoom
        </p>
      </div>
    </div>
  );
}
