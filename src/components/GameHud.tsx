import type { SongEntry } from '../data/songs';
import type { GameRound, HintReveal } from '../game/gameLogic';
import type { PlayMode } from '../game/karaokeLogic';
import type { CameraPreset } from '../three/PavilionScene';
import { KaraokePrompter } from './KaraokePrompter';

interface GameHudProps {
  playMode: PlayMode;
  round: GameRound;
  totalRounds: number;
  score: number;
  streak: number;
  isPlayingMelody: boolean;
  isMuted: boolean;
  vocalGuide: boolean;
  cameraPreset: CameraPreset;
  hintReveal: HintReveal;
  wrongAttemptIds: string[];
  solved: boolean;
  hadWrongAttempt: boolean;
  lastPointsEarned: number;
  dockCollapsed: boolean;
  karaokeSongs: SongEntry[];
  activeKaraokeSong: SongEntry;
  onSelectKaraokeSong: (song: SongEntry) => void;
  onToggleDock: () => void;
  onReplay: () => void;
  onToggleVocalGuide: () => void;
  onUseHint: () => void;
  onChooseAnswer: (songId: string) => void;
  onNextRound: () => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onPause: () => void;
}

export function GameHud({
  playMode,
  round,
  totalRounds,
  score,
  streak,
  isPlayingMelody,
  isMuted,
  vocalGuide,
  cameraPreset,
  hintReveal,
  wrongAttemptIds,
  solved,
  hadWrongAttempt,
  lastPointsEarned,
  dockCollapsed,
  karaokeSongs,
  activeKaraokeSong,
  onSelectKaraokeSong,
  onToggleDock,
  onReplay,
  onToggleVocalGuide,
  onUseHint,
  onChooseAnswer,
  onNextRound,
  onToggleMute,
  onCycleCamera,
  onPause,
}: GameHudProps) {
  const activeSong = playMode === 'karaoke' ? activeKaraokeSong : round.target;
  const { choices } = round;

  const cameraLabel =
    cameraPreset === 'stage'
      ? 'Stage View'
      : cameraPreset === 'turntable'
      ? 'Turntable'
      : 'Lounge Wide';

  const hintNextLabel =
    hintReveal.tier === 0
      ? 'Hint: Era [H]'
      : hintReveal.tier === 1
      ? 'Hint: Lyric [H]'
      : hintReveal.tier === 2
      ? 'Hint: 50/50 [H]'
      : 'All Hints Shown';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:px-5 sm:py-3.5">
      {/* Top Perimeter Clusters */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Top-Left Compact Status Readout */}
        {playMode === 'guess' ? (
          <div
            className="pointer-events-auto bg-[#190c18]/92 border border-amber-300/30 rounded-xl px-4 py-2 shadow-lg flex items-center gap-5"
            aria-label="Game status"
          >
            <div>
              <div className="text-[11px] uppercase tracking-wider text-amber-200/75 font-semibold">
                Song · 曲目
              </div>
              <div className="text-xl sm:text-2xl font-bold text-amber-50 tabular-nums leading-tight">
                {round.roundNumber} / {totalRounds}
              </div>
            </div>

            <div className="h-8 w-px bg-amber-200/20" aria-hidden="true" />

            <div>
              <div className="text-[11px] uppercase tracking-wider text-amber-200/75 font-semibold">
                Score · 分數
              </div>
              <div className="text-xl sm:text-2xl font-bold text-amber-300 tabular-nums leading-tight" data-testid="hud-score">
                {score}
              </div>
            </div>

            <div className="h-8 w-px bg-amber-200/20" aria-hidden="true" />

            <div>
              <div className="text-[11px] uppercase tracking-wider text-amber-200/75 font-semibold">
                Streak · 連中
              </div>
              <div className="text-xl sm:text-2xl font-bold text-emerald-300 tabular-nums leading-tight">
                {streak}
              </div>
            </div>
          </div>
        ) : (
          <div
            className="pointer-events-auto bg-[#190c18]/92 border border-amber-300/30 rounded-xl px-4 py-2 shadow-lg"
            aria-label="Now singing"
          >
            <div className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
              Karaoke Stage · 卡拉OK歡唱
            </div>
            <div className="text-lg sm:text-xl font-bold text-amber-50 leading-tight">
              {activeSong.titleZh} · {activeSong.titleEn}
            </div>
            <div className="text-xs text-amber-200/80">
              {activeSong.artistZh} ({activeSong.artistEn}) · {activeSong.year}
            </div>
          </div>
        )}

        {/* Top-Right Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleVocalGuide();
            }}
            aria-label={vocalGuide ? 'Switch to Karaoke Backing Only' : 'Switch to Vocal Guide'}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              vocalGuide
                ? 'bg-[#190c18]/92 hover:bg-[#2a1528] border-amber-300/30 text-amber-100'
                : 'bg-emerald-500/90 hover:bg-emerald-400 border-emerald-200 text-[#072116]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
            </svg>
            <span className="hidden sm:inline">
              {vocalGuide ? 'Guide Vocal [G]' : 'Karaoke Backing [G]'}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            aria-label={`Switch camera angle, current ${cameraLabel}`}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#190c18]/92 hover:bg-[#2a1528] border border-amber-300/30 text-amber-100 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-amber-300 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span className="hidden md:inline">{cameraLabel}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#190c18]/92 hover:bg-[#2a1528] border border-amber-300/30 text-amber-100 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-amber-300 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              {isMuted ? (
                <path d="M23 9l-6 6M17 9l6 6" />
              ) : (
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />
              )}
            </svg>
            <span className="hidden sm:inline">{isMuted ? 'Muted [M]' : 'Sound [M]'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game"
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#190c18]/92 hover:bg-[#2a1528] border border-amber-300/30 text-amber-100 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-amber-300 shrink-0" fill="currentColor" aria-hidden="true">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
            <span className="hidden sm:inline">Pause [P]</span>
          </button>
        </div>
      </div>

      {/* Bottom-Centered Karaoke Teleprompter & Action Dock */}
      <div className="mx-auto w-full max-w-[940px] flex flex-col items-center">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleDock();
          }}
          className="pointer-events-auto mb-1 px-4 py-1 rounded-t-lg bg-[#190c18]/92 border border-b-0 border-amber-300/30 text-xs font-semibold text-amber-200 hover:text-amber-100 cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? '▴ Show Karaoke & Choices' : '▾ Hide Panel to View 3D Stage'}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full bg-[#190c18]/95 border border-amber-300/35 rounded-2xl p-2.5 sm:p-3 shadow-2xl">
            {/* Live Beat-Synced Karaoke Lyric Teleprompter */}
            <KaraokePrompter
              song={activeSong}
              isPlaying={isPlayingMelody}
              revealAll={playMode === 'karaoke' || solved}
            />

            {/* Controls Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={onReplay}
                  className="min-h-[44px] px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#190c18] font-bold text-sm sm:text-base flex items-center gap-2 transition-transform duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="currentColor" aria-hidden="true">
                    {isPlayingMelody ? (
                      <path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z" />
                    ) : (
                      <path d="M8 5.14v14l11-7-11-7z" />
                    )}
                  </svg>
                  <span>{isPlayingMelody ? 'Sing Again [R]' : 'Start Singing [R]'}</span>
                </button>

                {playMode === 'guess' && !solved && (
                  <button
                    type="button"
                    disabled={hintReveal.tier >= 3}
                    onClick={onUseHint}
                    className={`min-h-[44px] px-3.5 py-1.5 rounded-xl border text-sm sm:text-base font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      hintReveal.tier >= 3
                        ? 'bg-[#241322] border-amber-200/15 text-amber-100/40 cursor-not-allowed'
                        : 'bg-[#2d172a] hover:bg-[#3b1f37] border-amber-300/40 text-amber-200'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 text-amber-300 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2v.3h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z" />
                    </svg>
                    <span>{hintNextLabel}</span>
                  </button>
                )}
              </div>

              <div className="text-xs sm:text-sm text-amber-100/80 font-medium">
                {playMode === 'karaoke' ? (
                  <span>Pick any song below to sing with the 3D KTV stage</span>
                ) : solved ? (
                  <span className="text-emerald-300 font-bold">
                    Correct! +{lastPointsEarned} pts · {activeSong.artistZh} ({activeSong.year})
                  </span>
                ) : hadWrongAttempt ? (
                  <span className="text-amber-300">
                    Almost! Sing the lyrics above or tap a Hint.
                  </span>
                ) : (
                  <span>Sing along with the lyrics &amp; pick the song title</span>
                )}
              </div>
            </div>

            {/* Revealed Extra Hints Strip in Guess Mode */}
            {playMode === 'guess' && hintReveal.tier > 0 && !solved && (
              <div className="mb-2.5 px-3.5 py-1.5 rounded-xl bg-[#271425] border border-amber-400/25 text-sm text-amber-100 flex flex-wrap gap-x-5 gap-y-0.5">
                {hintReveal.eraLabel && (
                  <div>
                    <span className="text-amber-300 font-semibold">Era: </span>
                    <span>{hintReveal.eraLabel}</span>
                  </div>
                )}
                {hintReveal.lyricClue && (
                  <div>
                    <span className="text-amber-300 font-semibold">Clue: </span>
                    <span>{hintReveal.lyricClue}</span>
                  </div>
                )}
                {hintReveal.artistLabel && (
                  <div>
                    <span className="text-amber-300 font-semibold">Artist: </span>
                    <span>{hintReveal.artistLabel}</span>
                  </div>
                )}
              </div>
            )}

            {/* Either 4 Guess Choices OR Karaoke Songbook Selector */}
            {playMode === 'guess' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {choices.map((song, idx) => {
                    const isTarget = song.id === round.target.id;
                    const isEliminated = hintReveal.eliminatedIds.includes(song.id);
                    const isWrong = wrongAttemptIds.includes(song.id);
                    const disabled = solved || isEliminated || isWrong;

                    let cardStyle =
                      'bg-[#fff8eb] hover:bg-[#fef0d1] text-[#1b0d19] border-amber-200 shadow-sm cursor-pointer';
                    if (solved && isTarget) {
                      cardStyle =
                        'bg-emerald-500 text-[#072116] border-emerald-200 shadow-md';
                    } else if (isWrong || isEliminated) {
                      cardStyle =
                        'bg-[#261423] text-amber-100/45 border-amber-200/15 cursor-not-allowed';
                    } else if (solved) {
                      cardStyle =
                        'bg-[#261423] text-amber-100/50 border-amber-200/15';
                    }

                    return (
                      <button
                        key={song.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => onChooseAnswer(song.id)}
                        className={`min-h-[46px] px-3 py-1 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-transform duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-amber-300 ${cardStyle}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 tabular-nums ${
                              solved && isTarget
                                ? 'bg-[#072116] text-emerald-300'
                                : isWrong || isEliminated
                                ? 'bg-[#351d31] text-amber-100/50'
                                : 'bg-[#2a1220] text-amber-300'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-base sm:text-[17px] font-bold leading-snug truncate">
                              {song.titleZh}
                            </div>
                            <div
                              className={`text-xs truncate ${
                                solved && isTarget
                                  ? 'text-[#072116]/85 font-semibold'
                                  : isWrong || isEliminated
                                  ? 'text-amber-100/40'
                                  : 'text-[#4a2618]/85 font-medium'
                              }`}
                            >
                              {song.titleEn}
                            </div>
                          </div>
                        </div>

                        {solved && isTarget && (
                          <span className="shrink-0 flex items-center gap-1 text-xs font-bold uppercase tracking-wide">
                            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Match</span>
                          </span>
                        )}
                        {(isWrong || isEliminated) && !solved && (
                          <span className="shrink-0 text-xs font-semibold text-amber-200/55">
                            {isEliminated ? '50/50 Removed' : 'Not This One'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {solved && (
                  <div className="mt-2.5 pt-2.5 border-t border-amber-200/20 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm sm:text-base text-amber-100">
                      <span className="font-bold text-amber-300">{activeSong.titleZh}</span>
                      <span className="mx-2 text-amber-200/50">·</span>
                      <span>
                        {activeSong.artistZh} ({activeSong.artistEn}) · {activeSong.year}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onNextRound}
                      className="min-h-[46px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#190c18] font-bold text-base cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2"
                    >
                      <span>
                        {round.roundNumber >= totalRounds
                          ? 'See Golden Encore · 查看總結'
                          : 'Next Song · 下一首'}
                      </span>
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                        <path d="M5 12h14M12 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-1.5">
                  Karaoke Songbook · 點歌台 ({karaokeSongs.length} Classics)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-[108px] overflow-y-auto pr-1">
                  {karaokeSongs.map((song) => {
                    const selected = song.id === activeKaraokeSong.id;
                    return (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => onSelectKaraokeSong(song)}
                        className={`min-h-[46px] px-2.5 py-1 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-amber-400 text-[#190c18] border-amber-200 font-bold'
                            : 'bg-[#2a1527] hover:bg-[#381d34] text-amber-50 border-amber-200/20'
                        }`}
                      >
                        <div className="text-sm font-bold truncate">{song.titleZh}</div>
                        <div
                          className={`text-[11px] truncate ${
                            selected ? 'text-[#190c18]/80 font-semibold' : 'text-amber-100/70'
                          }`}
                        >
                          {song.artistZh} · {song.year}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
