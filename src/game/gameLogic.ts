import { SONGS_CATALOG, type SongCategoryFilter, type SongEntry } from '../data/songs';

export interface GameRound {
  roundNumber: number;
  target: SongEntry;
  choices: SongEntry[];
}

export interface RoundOutcome {
  song: SongEntry;
  correctOnFirstTry: boolean;
  pointsEarned: number;
  hintsUsed: number;
}

export const ROUNDS_PER_SET = 6;
export const BASE_ROUND_POINTS = 100;
export const STREAK_BONUS_STEP = 25;
export const HINT_PENALTY = 15;
export const MAX_HINTS = 3;

export function filterSongsByCategory(
  songs: SongEntry[],
  category: SongCategoryFilter,
): SongEntry[] {
  if (category === 'all') return songs;
  return songs.filter((song) => song.region === category);
}

/** Deterministic-friendly Fisher-Yates shuffle supporting an optional PRNG. */
export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds a complete set of rounds without duplicate target songs.
 * Always supplies 4 distinct choices per round containing the target song.
 */
export function buildRoundSet(
  category: SongCategoryFilter,
  roundCount: number = ROUNDS_PER_SET,
  rng: () => number = Math.random,
  catalog: SongEntry[] = SONGS_CATALOG,
): GameRound[] {
  const pool = filterSongsByCategory(catalog, category);
  const effectivePool = pool.length >= roundCount ? pool : catalog;
  const targets = shuffleArray(effectivePool, rng).slice(0, Math.min(roundCount, effectivePool.length));

  return targets.map((target, index) => {
    // Prefer distractors from the same category when possible so choices feel cohesive
    const sameCategoryOthers = pool.filter((s) => s.id !== target.id);
    const fallbackOthers = catalog.filter((s) => s.id !== target.id && !sameCategoryOthers.includes(s));

    const distractorCandidates = [
      ...shuffleArray(sameCategoryOthers, rng),
      ...shuffleArray(fallbackOthers, rng),
    ].slice(0, 3);

    const choices = shuffleArray([target, ...distractorCandidates], rng);
    return {
      roundNumber: index + 1,
      target,
      choices,
    };
  });
}

/**
 * Computes points earned for guessing a song.
 * Seniors are always rewarded warmly (>= 40 pts even with all hints used).
 */
export function calculateRoundPoints(
  hintsUsed: number,
  nextStreak: number,
  hadWrongAttempt: boolean,
): number {
  const base = hadWrongAttempt ? 60 : BASE_ROUND_POINTS;
  const streakBonus = nextStreak > 1 ? Math.min((nextStreak - 1) * STREAK_BONUS_STEP, 100) : 0;
  const penalty = Math.max(0, hintsUsed) * HINT_PENALTY;
  return Math.max(40, base + streakBonus - penalty);
}

export interface HintReveal {
  tier: number;
  eraLabel: string | null;
  lyricClue: string | null;
  artistLabel: string | null;
  eliminatedIds: string[];
}

/**
 * Computes progressive senior-friendly hints:
 * Tier 1: Decade + Origin (e.g. "1970s · Classic Mandopop")
 * Tier 2: Famous Lyric Clue (Chinese + English)
 * Tier 3: Artist Reveal + eliminates 2 wrong options (50/50)
 */
export function computeHintReveal(
  round: GameRound,
  hintLevel: number,
  alreadyEliminatedWrongIds: string[] = [],
): HintReveal {
  const { target, choices } = round;
  let eliminatedIds: string[] = [];

  if (hintLevel >= 3) {
    const wrongChoices = choices.filter(
      (c) => c.id !== target.id && !alreadyEliminatedWrongIds.includes(c.id),
    );
    eliminatedIds = wrongChoices.slice(0, 2).map((c) => c.id);
  }

  return {
    tier: hintLevel,
    eraLabel: hintLevel >= 1 ? `${target.decade} (${target.year}) · ${target.regionLabel}` : null,
    lyricClue: hintLevel >= 2 ? `“${target.lyricClueZh}” — ${target.lyricClueEn}` : null,
    artistLabel: hintLevel >= 3 ? `${target.artistZh} · ${target.artistEn}` : null,
    eliminatedIds,
  };
}

export function getCategoryDisplayName(category: SongCategoryFilter): string {
  switch (category) {
    case 'hk':
      return 'Hong Kong Cantopop · 香港粵語金曲';
    case 'sg':
      return 'Singapore Classics · 新加坡與新謠';
    case 'oldies':
      return '1960s–70s Oldies · 懷舊金曲';
    default:
      return 'All Golden Classics · 經典全集';
  }
}
