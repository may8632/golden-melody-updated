import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS_CATALOG } from '../data/songs';
import {
  buildRoundSet,
  calculateRoundPoints,
  computeHintReveal,
  filterSongsByCategory,
  ROUNDS_PER_SET,
} from './gameLogic';
import {
  computeKaraokeFrame,
  getKaraokeTotalBeats,
  getVisibleSyllableDisplay,
} from './karaokeLogic';

function createSeededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

test('song catalog contains rich 1960s-1990s HK, SG, and Oldies repertoire with valid notes and karaoke lyrics', () => {
  assert.ok(SONGS_CATALOG.length >= 16, 'Catalog should include at least 16 songs');
  const ids = new Set<string>();
  const regions = new Set<string>();

  for (const song of SONGS_CATALOG) {
    assert.ok(!ids.has(song.id), `Duplicate song id: ${song.id}`);
    ids.add(song.id);
    regions.add(song.region);

    assert.ok(song.year >= 1960 && song.year <= 1999, `${song.id} year out of 1960s-1990s range`);
    assert.ok(song.titleZh.trim().length > 0);
    assert.ok(song.titleEn.trim().length > 0);
    assert.ok(song.lyricClueZh.trim().length > 0);
    assert.ok(song.notes.length >= 8, `${song.id} should have at least 8 notes`);
    for (const note of song.notes) {
      assert.ok(note.midi === 0 || (note.midi >= 48 && note.midi <= 96), `Invalid MIDI ${note.midi}`);
      assert.ok(note.beats > 0, 'Beat duration must be positive');
    }

    assert.ok(song.karaokeLines.length >= 2, `${song.id} should have at least 2 karaoke lyric lines`);
    for (const line of song.karaokeLines) {
      assert.ok(line.syllables.length >= 3, `${song.id} line needs at least 3 syllables`);
      assert.ok(line.translationEn.trim().length > 0);
      for (const syl of line.syllables) {
        assert.ok(syl.char.trim().length > 0);
        assert.ok(syl.beats > 0);
      }
    }
  }

  assert.equal(regions.has('hk'), true);
  assert.equal(regions.has('sg'), true);
  assert.equal(regions.has('oldies'), true);
});

test('karaokeLogic tracks line transitions, syllable sweep progress, and title masking', () => {
  const moonHeart = SONGS_CATALOG.find((s) => s.id === 'moon-heart')!;
  const totalBeats = getKaraokeTotalBeats(moonHeart.karaokeLines);
  assert.ok(totalBeats > 10);

  const startFrame = computeKaraokeFrame(moonHeart.karaokeLines, 0.25);
  assert.equal(startFrame.lineIndex, 0);
  assert.equal(startFrame.activeSyllableIndex, 0);
  assert.equal(startFrame.syllableProgress[0], 0.5);
  assert.equal(startFrame.syllableProgress[1], 0);

  const lastLineFrame = computeKaraokeFrame(moonHeart.karaokeLines, totalBeats - 1.5);
  assert.equal(lastLineFrame.lineIndex, moonHeart.karaokeLines.length - 1);
  assert.equal(lastLineFrame.nextLine, null);

  const maskedSyl = moonHeart.karaokeLines[3].syllables[0];
  assert.equal(maskedSyl.isTitleMask, true);
  assert.equal(getVisibleSyllableDisplay(maskedSyl, false).masked, true);
  assert.equal(getVisibleSyllableDisplay(maskedSyl, false).char, '＿');
  assert.equal(getVisibleSyllableDisplay(maskedSyl, true).masked, false);
  assert.equal(getVisibleSyllableDisplay(maskedSyl, true).char, maskedSyl.char);
});

test('buildRoundSet produces unique targets and 4 distinct choices containing target', () => {
  const rng = createSeededRng(42);
  const rounds = buildRoundSet('all', ROUNDS_PER_SET, rng);

  assert.equal(rounds.length, ROUNDS_PER_SET);
  const seenTargetIds = new Set<string>();

  for (const round of rounds) {
    assert.equal(seenTargetIds.has(round.target.id), false);
    seenTargetIds.add(round.target.id);

    assert.equal(round.choices.length, 4);
    const choiceIds = new Set(round.choices.map((c) => c.id));
    assert.equal(choiceIds.size, 4, 'Choices must be unique');
    assert.equal(choiceIds.has(round.target.id), true, 'Choices must include the target song');
  }
});

test('category filters match HK Cantopop, Singaporean, and 1960s-70s Oldies sets', () => {
  assert.ok(filterSongsByCategory(SONGS_CATALOG, 'hk').length >= 5);
  assert.ok(filterSongsByCategory(SONGS_CATALOG, 'sg').length >= 5);
  assert.ok(filterSongsByCategory(SONGS_CATALOG, 'oldies').length >= 5);

  const sgRounds = buildRoundSet('sg', 5, createSeededRng(7));
  assert.equal(sgRounds.length, 5);
  for (const r of sgRounds) {
    assert.equal(r.target.region, 'sg');
  }
});

test('progressive 3-tier hint reveals era, lyric clue, artist, and 50/50 elimination', () => {
  const rounds = buildRoundSet('all', 1, createSeededRng(99));
  const round = rounds[0];

  const h0 = computeHintReveal(round, 0);
  assert.equal(h0.eraLabel, null);
  assert.equal(h0.lyricClue, null);
  assert.equal(h0.artistLabel, null);
  assert.equal(h0.eliminatedIds.length, 0);

  const h1 = computeHintReveal(round, 1);
  assert.ok(h1.eraLabel?.includes(round.target.decade));
  assert.equal(h1.lyricClue, null);

  const h2 = computeHintReveal(round, 2);
  assert.ok(h2.lyricClue?.includes(round.target.lyricClueZh));
  assert.equal(h2.artistLabel, null);

  const h3 = computeHintReveal(round, 3);
  assert.ok(h3.artistLabel?.includes(round.target.artistZh));
  assert.equal(h3.eliminatedIds.length, 2);
  assert.equal(h3.eliminatedIds.includes(round.target.id), false);
});

test('calculateRoundPoints rewards streaks and keeps a warm floor for seniors', () => {
  assert.equal(calculateRoundPoints(0, 1, false), 100);
  assert.equal(calculateRoundPoints(0, 3, false), 150);
  assert.equal(calculateRoundPoints(3, 1, true), 40);
  assert.equal(calculateRoundPoints(1, 2, false), 110);
});
