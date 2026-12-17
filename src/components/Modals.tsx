import type { RoundOutcome } from '../game/gameLogic';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onReturnTitle }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-5 bg-[#0f0610]/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-md bg-[#1f101d] border border-amber-300/35 rounded-2xl p-6 sm:p-7 shadow-2xl text-center">
        <h2 id="pause-title" className="font-display text-3xl font-bold text-amber-50 mb-2">
          Paused · 暫停休息
        </h2>
        <p className="text-amber-100/80 text-base mb-6">
          Take a breather whenever you like. Your score and progress are safe.
        </p>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="min-h-[52px] w-full px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#1b0d19] font-bold text-lg cursor-pointer"
          >
            Resume Playing · 繼續猜歌
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="min-h-[48px] w-full px-5 py-2.5 rounded-xl bg-[#2f182c] hover:bg-[#3c2038] border border-amber-300/30 text-amber-100 font-semibold text-base cursor-pointer"
          >
            Restart Set · 重新開始
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="min-h-[48px] w-full px-5 py-2.5 rounded-xl bg-transparent hover:bg-[#2a1527] border border-amber-200/20 text-amber-200/85 font-semibold text-base cursor-pointer"
          >
            Back to Title · 返回主頁
          </button>
        </div>
      </div>
    </div>
  );
}

interface EncoreModalProps {
  score: number;
  bestScore: number;
  bestStreak: number;
  outcomes: RoundOutcome[];
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export function EncoreModal({
  score,
  bestScore,
  bestStreak,
  outcomes,
  onPlayAgain,
  onReturnTitle,
}: EncoreModalProps) {
  const firstTryCount = outcomes.filter((o) => o.correctOnFirstTry).length;

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-6 bg-[#0f0610]/78"
      role="dialog"
      aria-modal="true"
      aria-labelledby="encore-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#1f101d] border border-amber-300/40 rounded-2xl p-6 sm:p-7 shadow-2xl">
        <div className="text-center mb-5">
          <div className="text-xs font-semibold uppercase tracking-widest text-amber-300 mb-1">
            Golden Record Encore · 金曲總結
          </div>
          <h2 id="encore-title" className="font-display text-3xl sm:text-4xl font-bold text-amber-50">
            Bravo! What a Wonderful Set
          </h2>
        </div>

        {/* 3 Mastery Stat Tiles */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="bg-[#2b1628] border border-amber-300/25 rounded-xl p-3 text-center">
            <div className="text-xs uppercase tracking-wider text-amber-200/75 font-semibold">
              Final Score
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-amber-300 tabular-nums mt-0.5">
              {score}
            </div>
          </div>
          <div className="bg-[#2b1628] border border-amber-300/25 rounded-xl p-3 text-center">
            <div className="text-xs uppercase tracking-wider text-amber-200/75 font-semibold">
              First-Try Hits
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-emerald-300 tabular-nums mt-0.5">
              {firstTryCount} / {outcomes.length}
            </div>
          </div>
          <div className="bg-[#2b1628] border border-amber-300/25 rounded-xl p-3 text-center">
            <div className="text-xs uppercase tracking-wider text-amber-200/75 font-semibold">
              Best Streak
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-amber-100 tabular-nums mt-0.5">
              {bestStreak}
            </div>
          </div>
        </div>

        {/* Collected Vinyl Setlist */}
        <div className="mb-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-2">
            Tonight&apos;s Golden Vinyl Setlist · 今晚金曲單
          </div>
          <div className="divide-y divide-amber-200/15 border border-amber-200/20 rounded-xl bg-[#271425]">
            {outcomes.map((item) => (
              <div
                key={item.song.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-base font-bold text-amber-50 truncate">
                    {item.song.titleZh} · <span className="font-medium text-amber-100/85">{item.song.titleEn}</span>
                  </div>
                  <div className="text-xs text-amber-200/70 truncate">
                    {item.song.artistZh} ({item.song.artistEn}) · {item.song.year} · {item.song.regionLabel}
                  </div>
                </div>
                <div className="text-sm font-bold text-amber-300 tabular-nums shrink-0">
                  +{item.pointsEarned}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center text-sm text-amber-200/80 mb-4 tabular-nums">
          All-Time Best · 最高紀錄: <span className="font-bold text-amber-300">{bestScore}</span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 min-h-[54px] px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#1b0d19] font-bold text-lg cursor-pointer"
          >
            Play Again · 再唱一局
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="min-h-[54px] px-5 py-3 rounded-xl bg-[#2f182c] hover:bg-[#3c2038] border border-amber-300/30 text-amber-100 font-semibold text-base cursor-pointer"
          >
            Choose Era · 更換曲庫
          </button>
        </div>
      </div>
    </div>
  );
}
