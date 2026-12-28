import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  LogOut,
  Play,
  ShieldAlert,
  Swords,
  Users,
} from 'lucide-react';
import { RoomSnapshot } from '../multiplayer/types';

interface MultiplayerLobbyProps {
  firebaseConfigured: boolean;
  room: RoomSnapshot | null;
  currentUid: string | null;
  busy: boolean;
  error: string;
  onBack: () => void;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (code: string, playerName: string) => void;
  onToggleReady: () => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onLaunchLocalDemo: () => void;
}

export function MultiplayerLobby({
  firebaseConfigured,
  room,
  currentUid,
  busy,
  error,
  onBack,
  onCreateRoom,
  onJoinRoom,
  onToggleReady,
  onStartMatch,
  onLeaveRoom,
  onLaunchLocalDemo,
}: MultiplayerLobbyProps) {
  const [playerName, setPlayerName] = useState('Knight');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const playersList = room ? Object.values(room.players ?? {}) : [];
  const isHost = Boolean(room && currentUid && room.meta?.hostUid === currentUid);
  const myPlayer = room && currentUid ? room.players?.[currentUid] : undefined;
  const bothReady = playersList.length === 2 && playersList.every((p) => p.ready);

  const handleCopyCode = () => {
    if (!room?.code) return;
    void navigator.clipboard?.writeText(room.code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d14]/78 p-3 safe-top safe-bottom safe-x">
      <div className="kd-panel-in kd-scroll max-h-[92dvh] w-full max-w-2xl rounded-2xl border border-[#e0b35e]/30 bg-[#101620] p-4 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={room ? onLeaveRoom : onBack}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[#d8ceb8] transition-colors hover:bg-white/5 hover:text-white whitespace-nowrap shrink-0"
          >
            {room ? <LogOut className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            {room ? 'Leave Room' : 'Back'}
          </button>
          <h2 className="font-display text-lg font-bold tracking-wide text-[#f0ca7b] sm:text-xl">
            Co-op Lobby
          </h2>
          <div className="w-16 text-right text-xs text-[#b7ad9a]">
            {firebaseConfigured ? 'Online' : 'Setup Req.'}
          </div>
        </div>

        {/* Unconfigured honest state */}
        {!firebaseConfigured && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-[#e0b35e]/35 bg-[#1a1813] p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#f0ca7b]" />
                <div className="space-y-1.5 text-sm">
                  <p className="font-semibold text-[#f4efe4]">
                    Online multiplayer requires Firebase configuration
                  </p>
                  <p className="text-[#c9bfa9] leading-relaxed">
                    Firebase Authentication (Anonymous sign-in) and Realtime Database keys are not set in this environment. Online rooms are disabled until configured.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0c1119] p-4 text-xs text-[#c9bfa9] space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#f4efe4]">
                <KeyRound className="h-4 w-4 text-[#f0ca7b]" />
                Enable Firebase Multiplayer in 3 Steps
              </div>
              <ol className="list-decimal space-y-1 pl-5 leading-relaxed">
                <li>Create a Firebase project, enable <span className="text-[#f4efe4]">Anonymous Authentication</span>, and create a <span className="text-[#f4efe4]">Realtime Database</span>.</li>
                <li>Deploy the included <span className="font-mono text-[#f0ca7b]">database.rules.json</span> security rules in the Firebase Console.</li>
                <li>Copy <span className="font-mono text-[#f0ca7b]">.env.example</span> to <span className="font-mono text-[#f0ca7b]">.env</span> and set <span className="font-mono text-[#f0ca7b]">VITE_FIREBASE_*</span> values (see <span className="font-mono text-[#f0ca7b]">README.md</span>).</li>
              </ol>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onBack}
                className="min-h-[44px] rounded-xl border border-white/15 px-4 text-sm font-medium text-[#d8ceb8] hover:bg-white/5"
              >
                Main Menu
              </button>
              <button
                type="button"
                onClick={onLaunchLocalDemo}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#e0b35e] px-5 text-sm font-bold text-[#14110b] transition-colors hover:bg-[#f0ca7b]"
              >
                <Swords className="h-4 w-4" />
                Play Local 2P Demo
              </button>
            </div>
          </div>
        )}

        {/* Configured: Not in a room yet */}
        {firebaseConfigured && !room && (
          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="kd-player-name"
                className="block text-xs font-medium text-[#b7ad9a] mb-1.5"
              >
                Commander Name
              </label>
              <input
                id="kd-player-name"
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Your name"
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c1119] px-3.5 text-sm text-[#f4efe4] outline-none focus:border-[#e0b35e]"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-[#d94f4f]/50 bg-[#2a1518] px-3.5 py-2.5 text-xs text-[#f6b8b8]">
                {error}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#0d131c] p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[#f4efe4]">Create Private Room</h3>
                  <p className="mt-1 text-xs text-[#b7ad9a]">
                    Generates a 6-character code to share with your co-op partner.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onCreateRoom(playerName)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e0b35e] px-4 text-sm font-bold text-[#14110b] transition-colors hover:bg-[#f0ca7b] disabled:opacity-50"
                >
                  <Users className="h-4 w-4" />
                  {busy ? 'Creating…' : 'Create Room'}
                </button>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0d131c] p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[#f4efe4]">Join Room</h3>
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="Room code (e.g. A7K9P2)"
                    className="mt-2 w-full min-h-[40px] rounded-lg border border-white/15 bg-[#090d14] px-3 font-mono text-sm uppercase tracking-widest text-[#f4efe4] outline-none focus:border-[#e0b35e]"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy || joinCode.length !== 6}
                  onClick={() => onJoinRoom(joinCode, playerName)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#e0b35e]/50 bg-[#182130] px-4 text-sm font-semibold text-[#f4efe4] transition-colors hover:bg-[#223045] disabled:opacity-45"
                >
                  {busy ? 'Joining…' : 'Join Room'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Configured: Inside a room */}
        {firebaseConfigured && room && (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e0b35e]/35 bg-[#151c27] px-4 py-3">
              <div>
                <div className="text-xs text-[#b7ad9a]">Private Room Code</div>
                <div className="font-mono text-2xl font-bold tracking-[0.22em] text-[#f0ca7b] tabular-nums">
                  {room.code}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex min-h-[42px] items-center gap-2 rounded-lg border border-white/15 bg-[#0e141d] px-3.5 text-xs font-semibold text-[#f4efe4] hover:border-[#e0b35e]/60"
              >
                {copied ? <Check className="h-4 w-4 text-[#3db87e]" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1].map((idx) => {
                const p = playersList[idx];
                const isSelf = p?.uid === currentUid;
                return (
                  <div
                    key={p?.uid ?? `empty-${idx}`}
                    className={`rounded-xl border p-4 ${
                      p
                        ? 'border-white/15 bg-[#0d131c]'
                        : 'border-dashed border-white/15 bg-[#0b1017]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#b7ad9a]">
                        {idx === 0 ? 'Player 1 · Host' : 'Player 2 · Ally'}
                      </span>
                      {p && (
                        <span
                          className={`text-xs font-semibold ${
                            p.ready ? 'text-[#3db87e]' : 'text-[#b7ad9a]'
                          }`}
                        >
                          {p.ready ? 'Ready' : 'Not Ready'}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-base font-semibold text-[#f4efe4]">
                      {p ? `${p.name}${isSelf ? ' (You)' : ''}` : 'Waiting for ally…'}
                    </div>
                    {p && (
                      <div className="mt-1 text-xs text-[#b7ad9a]">
                        {p.connected ? 'Connected' : 'Disconnected'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {error && (
              <div className="rounded-xl border border-[#d94f4f]/50 bg-[#2a1518] px-3.5 py-2.5 text-xs text-[#f6b8b8]">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={onToggleReady}
                className={`min-h-[46px] rounded-xl px-5 text-sm font-semibold transition-colors ${
                  myPlayer?.ready
                    ? 'border border-[#3db87e]/60 bg-[#14291f] text-[#8be8b9] hover:bg-[#1a3628]'
                    : 'border border-white/20 bg-[#1a2230] text-[#f4efe4] hover:bg-[#232f42]'
                }`}
              >
                {myPlayer?.ready ? 'Cancel Ready' : 'Mark Ready'}
              </button>

              {isHost ? (
                <button
                  type="button"
                  disabled={!myPlayer?.ready || (playersList.length === 2 && !bothReady)}
                  onClick={onStartMatch}
                  className="flex min-h-[46px] items-center gap-2 rounded-xl bg-[#e0b35e] px-6 text-sm font-bold text-[#14110b] transition-colors hover:bg-[#f0ca7b] disabled:opacity-45"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {playersList.length === 1 ? 'Start Solo in Room' : 'Start Co-op Defense'}
                </button>
              ) : (
                <div className="text-xs text-[#b7ad9a]">
                  Waiting for host to start the match…
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
