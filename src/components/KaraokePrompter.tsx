import { useEffect, useState } from 'react';
import { melodySynth } from '../audio/melodySynth';
import type { SongEntry } from '../data/songs';
import {
  computeKaraokeFrame,
  getVisibleSyllableDisplay,
} from '../game/karaokeLogic';

interface KaraokePrompterProps {
  song: SongEntry;
  isPlaying: boolean;
  revealAll: boolean;
  showRomanization?: boolean;
}

export function KaraokePrompter({
  song,
  isPlaying,
  revealAll,
  showRomanization = true,
}: KaraokePrompterProps) {
  const [elapsedBeats, setElapsedBeats] = useState(0);

  useEffect(() => {
    if (!isPlaying) {
      setElapsedBeats(0);
      return;
    }

    const update = () => {
      const telemetry = melodySynth.getTelemetry();
      setElapsedBeats(telemetry.elapsedBeats);
    };
    update();
    const timer = window.setInterval(update, 65);
    return () => window.clearInterval(timer);
  }, [isPlaying, song.id]);

  const frame = computeKaraokeFrame(song.karaokeLines, elapsedBeats);
  const currentLine = frame.currentLine ?? song.karaokeLines[0];
  const nextLine = frame.nextLine;

  if (!currentLine) return null;

  return (
    <div
      className="mb-2 px-3.5 py-2 rounded-xl bg-[#271223] border border-amber-300/30"
      aria-label="Karaoke lyrics prompter"
      data-testid="karaoke-prompter"
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-amber-300">
          {isPlaying ? 'Sing Along · 歡唱歌詞' : 'Ready to Sing · 準備開唱'}
        </span>
        <span className="text-xs text-amber-100/75 truncate">
          {currentLine.translationEn}
        </span>
      </div>

      {/* Primary Active Karaoke Line */}
      <div className="flex flex-wrap items-end justify-center gap-x-2.5 gap-y-0.5 py-0.5">
        {currentLine.syllables.map((syl, idx) => {
          const progress = isPlaying ? frame.syllableProgress[idx] ?? 0 : 0;
          const isActive = isPlaying && idx === frame.activeSyllableIndex;
          const isSung = isPlaying && progress >= 0.99;
          const { char, roman, masked } = getVisibleSyllableDisplay(syl, revealAll);

          return (
            <div
              key={`${frame.lineIndex}-${idx}`}
              className="flex flex-col items-center leading-none"
            >
              {showRomanization && (
                <span
                  className={`text-[11px] font-medium mb-0.5 ${
                    isActive || isSung
                      ? 'text-amber-300'
                      : masked
                      ? 'text-amber-200/45'
                      : 'text-amber-100/65'
                  }`}
                >
                  {roman}
                </span>
              )}
              <span
                className={`relative text-2xl sm:text-[26px] font-bold transition-transform duration-100 ${
                  isActive ? 'scale-110' : 'scale-100'
                }`}
              >
                {/* Base unhighlighted character */}
                <span
                  className={
                    masked
                      ? 'text-amber-300/70'
                      : isSung
                      ? 'text-amber-300'
                      : 'text-amber-50'
                  }
                >
                  {char}
                </span>

                {/* Active golden sweep highlight overlay */}
                {isActive && !masked && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 overflow-hidden text-amber-300 whitespace-nowrap"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  >
                    {char}
                  </span>
                )}
              </span>
              {/* Subtle active beat bar */}
              <span
                aria-hidden="true"
                className={`mt-0.5 h-0.5 w-full rounded-full ${
                  isActive
                    ? 'bg-amber-300'
                    : isSung
                    ? 'bg-amber-400/50'
                    : 'bg-transparent'
                }`}
              />
            </div>
          );
        })}
      </div>

      {/* Upcoming Line Preview */}
      {nextLine && (
        <div className="mt-1 pt-1 border-t border-amber-200/15 text-center text-xs sm:text-sm text-amber-100/65 tracking-wide truncate">
          Next:{' '}
          {nextLine.syllables
            .map((s) => getVisibleSyllableDisplay(s, revealAll).char)
            .join(' ')}
        </div>
      )}
    </div>
  );
}
