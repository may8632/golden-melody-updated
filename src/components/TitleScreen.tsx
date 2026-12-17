import type { SongCategoryFilter } from '../data/songs';
import type { PlayMode } from '../game/karaokeLogic';

interface TitleScreenProps {
  playMode: PlayMode;
  onSelectPlayMode: (mode: PlayMode) => void;
  selectedCategory: SongCategoryFilter;
  onSelectCategory: (cat: SongCategoryFilter) => void;
  onStart: () => void;
  bestScore: number;
}

const CATEGORIES: { id: SongCategoryFilter; labelZh: string; labelEn: string }[] = [
  { id: 'all', labelZh: '經典全集', labelEn: 'All 1960s–90s Classics' },
  { id: 'hk', labelZh: '香港粵語金曲', labelEn: 'Hong Kong Cantopop' },
  { id: 'sg', labelZh: '新加坡與新謠', labelEn: 'Singapore & Xinyao' },
  { id: 'oldies', labelZh: '懷舊時代老歌', labelEn: '1960s–70s Oldies' },
];

export function TitleScreen({
  playMode,
  onSelectPlayMode,
  selectedCategory,
  onSelectCategory,
  onStart,
  bestScore,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-5 sm:p-8">
      {/* Main Left-Third Title Card leaving center/right 3D Pavilion open */}
      <div className="my-auto max-w-md w-full pointer-events-auto bg-[#1b0d19]/92 border border-amber-300/30 rounded-2xl p-6 shadow-2xl">
        {/* Bespoke Inline SVG Title Lockup */}
        <div className="mb-4">
          <svg
            viewBox="0 0 380 92"
            className="w-full max-w-[340px] h-auto"
            role="img"
            aria-label="Golden Melody Pavilion · 金曲留聲亭"
          >
            <defs>
              <linearGradient id="goldEmblem" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="55%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
            </defs>
            <circle cx="44" cy="46" r="35" fill="#2a1220" stroke="url(#goldEmblem)" strokeWidth="3" />
            <circle cx="44" cy="46" r="23" fill="none" stroke="#fde68a" strokeOpacity="0.35" strokeWidth="1.5" />
            <circle cx="44" cy="46" r="12" fill="url(#goldEmblem)" />
            <circle cx="44" cy="46" r="4" fill="#1b0d19" />
            <path
              d="M72 20 L72 42 M72 20 L84 16 L84 38"
              stroke="#fde68a"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
            <text
              x="98"
              y="42"
              fill="#fff8eb"
              fontSize="31"
              fontWeight="700"
              fontFamily="'Noto Serif SC', 'Playfair Display', serif"
              letterSpacing="2"
            >
              金曲留聲亭
            </text>
            <text
              x="99"
              y="68"
              fill="#fbbf24"
              fontSize="15"
              fontWeight="600"
              fontFamily="'Playfair Display', Georgia, serif"
              letterSpacing="1.2"
            >
              KARAOKE &amp; GOLDEN OLDIES
            </text>
          </svg>
        </div>

        <p className="text-amber-50/90 text-sm sm:text-base leading-relaxed mb-4">
          Sing along to 1960s–1990s classics with live karaoke lyrics &amp; Pinyin/Jyutping, or guess the song title.
        </p>

        {/* Karaoke Style vs Guess & Sing Mode Selector */}
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-300/90 mb-2">
            Activity Mode · 選擇玩法
          </div>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Activity mode">
            <button
              type="button"
              role="radio"
              aria-checked={playMode === 'guess'}
              onClick={() => onSelectPlayMode('guess')}
              className={`text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                playMode === 'guess'
                  ? 'bg-emerald-400 text-[#072116] border-emerald-200 font-bold'
                  : 'bg-[#2a1627] text-amber-50 border-amber-200/20 hover:border-amber-300/60'
              }`}
            >
              <div className="text-sm sm:text-base font-bold leading-snug whitespace-nowrap truncate">
                歡唱猜歌名
              </div>
              <div
                className={`text-xs whitespace-nowrap truncate ${
                  playMode === 'guess' ? 'text-[#072116]/80 font-semibold' : 'text-amber-100/75'
                }`}
              >
                Sing &amp; Guess Quiz
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={playMode === 'karaoke'}
              onClick={() => onSelectPlayMode('karaoke')}
              className={`text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                playMode === 'karaoke'
                  ? 'bg-emerald-400 text-[#072116] border-emerald-200 font-bold'
                  : 'bg-[#2a1627] text-amber-50 border-amber-200/20 hover:border-amber-300/60'
              }`}
            >
              <div className="text-sm sm:text-base font-bold leading-snug whitespace-nowrap truncate">
                卡拉OK歡唱
              </div>
              <div
                className={`text-xs whitespace-nowrap truncate ${
                  playMode === 'karaoke' ? 'text-[#072116]/80 font-semibold' : 'text-amber-100/75'
                }`}
              >
                Karaoke Sing-Along
              </div>
            </button>
          </div>
        </div>

        {/* Era / Region Filter Buttons */}
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-300/90 mb-2">
            Song Collection · 選擇曲庫
          </div>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Song category">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectCategory(cat.id)}
                  className={`text-left px-3 py-2 rounded-xl border transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-amber-300 cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-[#1b0d19] border-amber-200 font-bold shadow-md'
                      : 'bg-[#2a1627] text-amber-50 border-amber-200/20 hover:border-amber-300/60 hover:bg-[#351c31]'
                  }`}
                >
                  <div className="text-sm sm:text-base font-bold leading-snug whitespace-nowrap truncate">
                    {cat.labelZh}
                  </div>
                  <div
                    className={`text-xs whitespace-nowrap truncate ${
                      active ? 'text-[#2a1220]/85 font-semibold' : 'text-amber-100/75'
                    }`}
                  >
                    {cat.labelEn}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Start Action */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="w-full min-h-[54px] px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-[#1b0d19] font-bold text-base sm:text-lg tracking-wide whitespace-nowrap shadow-lg transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 cursor-pointer flex items-center justify-center gap-2.5"
        >
          <span>
            {playMode === 'karaoke' ? 'Open Karaoke · 開始歡唱' : 'Start Singing · 開始點唱'}
          </span>
          <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="currentColor" aria-hidden="true">
            <path d="M8 5.14v14l11-7-11-7z" />
          </svg>
        </button>

        {bestScore > 0 && (
          <div className="mt-3 text-center text-sm text-amber-200/85 tabular-nums">
            Personal Best · 最高紀錄: <span className="font-bold text-amber-300">{bestScore}</span>
          </div>
        )}
      </div>

      {/* Flat Single-Line Control Hint in Bottom Safe Margin */}
      <div className="text-center text-xs sm:text-sm text-amber-100/80 tracking-wide">
        Enter / Space Start · 1–4 Choose Song · R Replay · G Vocal Guide · H Hint · Drag Stage to Orbit
      </div>
    </div>
  );
}
