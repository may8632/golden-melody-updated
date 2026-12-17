import { useCallback, useEffect, useRef, useState } from 'react';
import { melodySynth } from './audio/melodySynth';
import { GameHud } from './components/GameHud';
import { EncoreModal, PauseModal } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import {
  SONGS_CATALOG,
  type SongCategoryFilter,
  type SongEntry,
} from './data/songs';
import {
  buildRoundSet,
  calculateRoundPoints,
  computeHintReveal,
  filterSongsByCategory,
  MAX_HINTS,
  ROUNDS_PER_SET,
  type GameRound,
  type RoundOutcome,
} from './game/gameLogic';
import type { PlayMode } from './game/karaokeLogic';
import { PavilionScene, type CameraPreset } from './three/PavilionScene';

type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

const BEST_SCORE_STORAGE_KEY = 'golden_melody_pavilion_best_score';

function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // ignore storage failures
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PavilionScene | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [playMode, setPlayMode] = useState<PlayMode>('guess');
  const [category, setCategory] = useState<SongCategoryFilter>('all');
  const [rounds, setRounds] = useState<GameRound[]>(() => buildRoundSet('all', ROUNDS_PER_SET));
  const [roundIdx, setRoundIdx] = useState(0);
  const [activeKaraokeSong, setActiveKaraokeSong] = useState<SongEntry>(SONGS_CATALOG[0]);

  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => loadBestScore());
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);

  const [hintTier, setHintTier] = useState(0);
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([]);
  const [wrongAttemptIds, setWrongAttemptIds] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [lastPointsEarned, setLastPointsEarned] = useState(0);
  const [outcomes, setOutcomes] = useState<RoundOutcome[]>([]);

  const [isPlayingMelody, setIsPlayingMelody] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [vocalGuide, setVocalGuide] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('stage');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const currentRound = rounds[roundIdx] ?? rounds[0];
  const karaokeSongs = filterSongsByCategory(SONGS_CATALOG, category);

  // Keep latest state in refs for Three.js raycast callback
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const playModeRef = useRef(playMode);
  playModeRef.current = playMode;
  const currentRoundRef = useRef(currentRound);
  currentRoundRef.current = currentRound;
  const activeKaraokeSongRef = useRef(activeKaraokeSong);
  activeKaraokeSongRef.current = activeKaraokeSong;

  const playSongEntry = useCallback((song: SongEntry) => {
    melodySynth.playNeedleDrop();
    sceneRef.current?.setSongStyle(song.vinylColorHex, song.labelColorHex);
    sceneRef.current?.triggerSpinBoost();
    setIsPlayingMelody(true);
    melodySynth.playSong(song.notes, song.bpm, () => {
      setIsPlayingMelody(false);
    });
  }, []);

  // Mount Three.js scene once in isolated sibling container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const pavilion = new PavilionScene(
      mountEl,
      () => melodySynth.getTelemetry(),
      () => {
        if (phaseRef.current === 'playing') {
          const songToReplay =
            playModeRef.current === 'karaoke'
              ? activeKaraokeSongRef.current
              : currentRoundRef.current?.target;
          if (songToReplay) {
            playSongEntry(songToReplay);
          }
        }
      },
    );
    sceneRef.current = pavilion;

    return () => {
      melodySynth.stop();
      pavilion.dispose();
      sceneRef.current = null;
    };
  }, [playSongEntry]);

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  const startNewGame = useCallback(
    (chosenCategory: SongCategoryFilter = category, chosenMode: PlayMode = playMode) => {
      const nextRounds = buildRoundSet(chosenCategory, ROUNDS_PER_SET);
      const filteredKaraoke = filterSongsByCategory(SONGS_CATALOG, chosenCategory);
      const firstKaraoke = filteredKaraoke[0] ?? SONGS_CATALOG[0];

      setRounds(nextRounds);
      setRoundIdx(0);
      setActiveKaraokeSong(firstKaraoke);
      setScore(0);
      setStreak(0);
      setBestStreak(0);
      setHintTier(0);
      setEliminatedIds([]);
      setWrongAttemptIds([]);
      setSolved(false);
      setLastPointsEarned(0);
      setOutcomes([]);
      setDockCollapsed(false);
      setCameraPreset('stage');
      sceneRef.current?.setCameraPreset('stage');

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      document.body.dataset.state = 'playing';
      setPhase('playing');

      const initialSong = chosenMode === 'karaoke' ? firstKaraoke : nextRounds[0].target;
      playSongEntry(initialSong);
    },
    [category, playMode, playSongEntry],
  );

  // ?autostart=1 support
  const autostartDoneRef = useRef(false);
  useEffect(() => {
    if (autostartDoneRef.current) return;
    autostartDoneRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const modeParam: PlayMode = params.get('mode') === 'karaoke' ? 'karaoke' : 'guess';
      setPlayMode(modeParam);
      startNewGame('all', modeParam);
    }
  }, [startNewGame]);

  const handleUseHint = useCallback(() => {
    if (phase !== 'playing' || playMode !== 'guess' || solved || hintTier >= MAX_HINTS) return;
    melodySynth.playUiTap();
    const nextTier = hintTier + 1;
    const reveal = computeHintReveal(currentRound, nextTier, wrongAttemptIds);
    setHintTier(nextTier);
    if (reveal.eliminatedIds.length > 0) {
      setEliminatedIds((prev) => Array.from(new Set([...prev, ...reveal.eliminatedIds])));
    }
  }, [currentRound, hintTier, phase, playMode, solved, wrongAttemptIds]);

  const handleChooseAnswer = useCallback(
    (songId: string) => {
      if (phase !== 'playing' || playMode !== 'guess' || solved) return;
      if (wrongAttemptIds.includes(songId) || eliminatedIds.includes(songId)) return;

      if (songId === currentRound.target.id) {
        const hadWrong = wrongAttemptIds.length > 0;
        const nextStreak = hadWrong ? 0 : streak + 1;
        const points = calculateRoundPoints(hintTier, nextStreak, hadWrong);
        const nextScore = score + points;

        setSolved(true);
        setLastPointsEarned(points);
        setScore(nextScore);
        setStreak(nextStreak);
        setBestStreak((prev) => Math.max(prev, nextStreak));
        if (nextScore > bestScore) {
          setBestScore(nextScore);
          saveBestScore(nextScore);
        }

        setOutcomes((prev) => [
          ...prev,
          {
            song: currentRound.target,
            correctOnFirstTry: !hadWrong,
            pointsEarned: points,
            hintsUsed: hintTier,
          },
        ]);

        melodySynth.playCorrectFanfare();
        sceneRef.current?.triggerCelebrationBurst();
      } else {
        melodySynth.playGentleMiss();
        setWrongAttemptIds((prev) => [...prev, songId]);
        setStreak(0);
      }
    },
    [
      bestScore,
      currentRound.target,
      eliminatedIds,
      hintTier,
      phase,
      playMode,
      score,
      solved,
      streak,
      wrongAttemptIds,
    ],
  );

  const handleNextRound = useCallback(() => {
    if (phase !== 'playing' || playMode !== 'guess' || !solved) return;
    melodySynth.playUiTap();
    const nextIdx = roundIdx + 1;
    if (nextIdx >= rounds.length) {
      melodySynth.stop();
      setIsPlayingMelody(false);
      document.body.dataset.state = 'gameover';
      setPhase('gameover');
      sceneRef.current?.setCameraPreset('panorama');
      sceneRef.current?.triggerCelebrationBurst();
      return;
    }

    const nextRound = rounds[nextIdx];
    setRoundIdx(nextIdx);
    setHintTier(0);
    setEliminatedIds([]);
    setWrongAttemptIds([]);
    setSolved(false);
    setLastPointsEarned(0);
    playSongEntry(nextRound.target);
  }, [phase, playMode, playSongEntry, roundIdx, rounds, solved]);

  const handleSelectKaraokeSong = useCallback(
    (song: SongEntry) => {
      setActiveKaraokeSong(song);
      playSongEntry(song);
    },
    [playSongEntry],
  );

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      melodySynth.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleVocalGuide = useCallback(() => {
    melodySynth.playUiTap();
    setVocalGuide((prev) => {
      const next = !prev;
      melodySynth.setVocalGuide(next);
      return next;
    });
  }, []);

  const handleCycleCamera = useCallback(() => {
    melodySynth.playUiTap();
    setCameraPreset((prev) => {
      const next: CameraPreset =
        prev === 'stage' ? 'turntable' : prev === 'turntable' ? 'panorama' : 'stage';
      sceneRef.current?.setCameraPreset(next);
      return next;
    });
  }, []);

  const handlePause = useCallback(() => {
    if (phase !== 'playing') return;
    melodySynth.stop();
    setIsPlayingMelody(false);
    document.body.dataset.state = 'paused';
    setPhase('paused');
  }, [phase]);

  const handleResume = useCallback(() => {
    if (phase !== 'paused') return;
    document.body.dataset.state = 'playing';
    setPhase('playing');
  }, [phase]);

  const handleReturnTitle = useCallback(() => {
    melodySynth.stop();
    setIsPlayingMelody(false);
    document.body.dataset.state = 'title';
    setPhase('title');
    sceneRef.current?.setCameraPreset('title');
  }, []);

  // Unified keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (phase === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startNewGame(category, playMode);
        }
        return;
      }

      if (phase === 'paused') {
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          handleResume();
        }
        return;
      }

      if (phase === 'playing') {
        const activeSong = playMode === 'karaoke' ? activeKaraokeSong : currentRound.target;
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          handlePause();
        } else if (e.key === 'm' || e.key === 'M') {
          e.preventDefault();
          handleToggleMute();
        } else if (e.key === 'g' || e.key === 'G') {
          e.preventDefault();
          handleToggleVocalGuide();
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          playSongEntry(activeSong);
        } else if (e.key === 'h' || e.key === 'H') {
          e.preventDefault();
          handleUseHint();
        } else if (e.key === 'v' || e.key === 'V') {
          e.preventDefault();
          setDockCollapsed((prev) => !prev);
        } else if (
          playMode === 'guess' &&
          (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4')
        ) {
          const idx = Number.parseInt(e.key, 10) - 1;
          const choice = currentRound.choices[idx];
          if (choice) {
            e.preventDefault();
            handleChooseAnswer(choice.id);
          }
        } else if (e.key === 'Enter' && playMode === 'guess' && solved) {
          e.preventDefault();
          handleNextRound();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeKaraokeSong,
    category,
    currentRound,
    handleChooseAnswer,
    handleNextRound,
    handlePause,
    handleResume,
    handleToggleMute,
    handleToggleVocalGuide,
    handleUseHint,
    phase,
    playMode,
    playSongEntry,
    solved,
    startNewGame,
  ]);

  const activeHintReveal = computeHintReveal(currentRound, hintTier, wrongAttemptIds);
  const mergedHintReveal = {
    ...activeHintReveal,
    eliminatedIds,
  };

  return (
    <main className="relative w-full h-full overflow-hidden select-none bg-[#160c18]">
      {/* Isolated WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        data-testid="three-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {phase === 'title' && (
        <TitleScreen
          playMode={playMode}
          onSelectPlayMode={(mode) => {
            melodySynth.playUiTap();
            setPlayMode(mode);
          }}
          selectedCategory={category}
          onSelectCategory={(cat) => {
            melodySynth.playUiTap();
            setCategory(cat);
          }}
          onStart={() => startNewGame(category, playMode)}
          bestScore={bestScore}
        />
      )}

      {phase === 'playing' && (
        <GameHud
          playMode={playMode}
          round={currentRound}
          totalRounds={rounds.length}
          score={score}
          streak={streak}
          isPlayingMelody={isPlayingMelody}
          isMuted={isMuted}
          vocalGuide={vocalGuide}
          cameraPreset={cameraPreset}
          hintReveal={mergedHintReveal}
          wrongAttemptIds={wrongAttemptIds}
          solved={solved}
          hadWrongAttempt={wrongAttemptIds.length > 0}
          lastPointsEarned={lastPointsEarned}
          dockCollapsed={dockCollapsed}
          karaokeSongs={karaokeSongs}
          activeKaraokeSong={activeKaraokeSong}
          onSelectKaraokeSong={handleSelectKaraokeSong}
          onToggleDock={() => setDockCollapsed((prev) => !prev)}
          onReplay={() =>
            playSongEntry(playMode === 'karaoke' ? activeKaraokeSong : currentRound.target)
          }
          onToggleVocalGuide={handleToggleVocalGuide}
          onUseHint={handleUseHint}
          onChooseAnswer={handleChooseAnswer}
          onNextRound={handleNextRound}
          onToggleMute={handleToggleMute}
          onCycleCamera={handleCycleCamera}
          onPause={handlePause}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          onResume={handleResume}
          onRestart={() => startNewGame(category, playMode)}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {phase === 'gameover' && (
        <EncoreModal
          score={score}
          bestScore={bestScore}
          bestStreak={bestStreak}
          outcomes={outcomes}
          onPlayAgain={() => startNewGame(category, playMode)}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </main>
  );
}
