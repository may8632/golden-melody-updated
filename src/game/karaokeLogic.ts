import type { KaraokeLine, KaraokeSyllable, SongEntry } from '../data/songs';

export type PlayMode = 'guess' | 'karaoke';

export interface ActiveKaraokeFrame {
  lineIndex: number;
  currentLine: KaraokeLine | null;
  nextLine: KaraokeLine | null;
  /** Progress for each syllable in currentLine: 0 (not sung), 0..1 (sweeping), 1 (sung) */
  syllableProgress: number[];
  activeSyllableIndex: number;
  totalBeats: number;
}

export function getKaraokeTotalBeats(lines: KaraokeLine[]): number {
  let total = 0;
  for (const line of lines) {
    for (const s of line.syllables) {
      total += s.beats;
    }
  }
  return total;
}

/**
 * Resolves the active karaoke lyric line and per-syllable sweep progress
 * from the current beat position.
 */
export function computeKaraokeFrame(
  lines: KaraokeLine[],
  elapsedBeats: number,
): ActiveKaraokeFrame {
  if (lines.length === 0) {
    return {
      lineIndex: 0,
      currentLine: null,
      nextLine: null,
      syllableProgress: [],
      activeSyllableIndex: -1,
      totalBeats: 0,
    };
  }

  const totalBeats = getKaraokeTotalBeats(lines);
  let cursor = 0;

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const lineStart = cursor;
    let lineBeats = 0;
    for (const s of line.syllables) lineBeats += s.beats;
    const lineEnd = lineStart + lineBeats;

    if (elapsedBeats < lineEnd || li === lines.length - 1) {
      const syllableProgress: number[] = [];
      let sCursor = lineStart;
      let activeSyllableIndex = -1;

      for (let si = 0; si < line.syllables.length; si++) {
        const syl = line.syllables[si];
        const sStart = sCursor;
        const sEnd = sStart + syl.beats;
        sCursor = sEnd;

        if (elapsedBeats <= sStart) {
          syllableProgress.push(0);
        } else if (elapsedBeats >= sEnd) {
          syllableProgress.push(1);
        } else {
          const frac = (elapsedBeats - sStart) / Math.max(0.001, syl.beats);
          syllableProgress.push(Math.max(0, Math.min(1, frac)));
          activeSyllableIndex = si;
        }
      }

      return {
        lineIndex: li,
        currentLine: line,
        nextLine: li + 1 < lines.length ? lines[li + 1] : null,
        syllableProgress,
        activeSyllableIndex,
        totalBeats,
      };
    }

    cursor = lineEnd;
  }

  return {
    lineIndex: 0,
    currentLine: lines[0],
    nextLine: lines[1] ?? null,
    syllableProgress: lines[0].syllables.map(() => 0),
    activeSyllableIndex: -1,
    totalBeats,
  };
}

/**
 * Formats a syllable for display: masks exact song-title spoilers in Guess mode
 * until the player solves the round, while showing everything in Karaoke mode.
 */
export function getVisibleSyllableDisplay(
  syl: KaraokeSyllable,
  revealAll: boolean,
): { char: string; roman: string; masked: boolean } {
  if (!revealAll && syl.isTitleMask) {
    return {
      char: '＿',
      roman: '···',
      masked: true,
    };
  }
  return {
    char: syl.char,
    roman: syl.roman,
    masked: false,
  };
}

export function getSongTotalNoteBeats(song: SongEntry): number {
  let sum = 0;
  for (const n of song.notes) sum += n.beats;
  return sum;
}
