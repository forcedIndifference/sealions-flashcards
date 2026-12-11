import React, { useState, useEffect, useRef } from 'react';
import { createQuizRound, filterPlayers } from './quizLogic.js';
import { getPlayerImagePath } from './playerMedia.js';

const INITIAL_PLAYERS = [
  // Goalies
  { id: 30, name: "Corinne Schroeder", number: 30, position: "Goalie", hometown: "Elm Creek, MB", shoots: "Catches L" },
  { id: 35, name: "Sandra Abstreiter", number: 35, position: "Goalie", hometown: "Freising, GER", shoots: "Catches L" },
  { id: 39, name: "Abbey Levy", number: 39, position: "Goalie", hometown: "Congers, NY", shoots: "Catches L" },
  { id: 88, name: "Tia Chan", number: 88, position: "Goalie", hometown: "Hamilton, ON", shoots: "Catches R" },

  // Defenders
  { id: 2, name: "Mariah Keopple", number: 2, position: "Defense", hometown: "Menomonie, WI", shoots: "Shoots L" },
  { id: 5, name: "Rory Guilday", number: 5, position: "Defense", hometown: "Chanhassen, MN", shoots: "Shoots L" },
  { id: 8, name: "Ava Rinker", number: 8, position: "Defense", hometown: "Elverson, PA", shoots: "Shoots R" },
  { id: 10, name: "Laila Edwards", number: 10, position: "Defense", hometown: "Cleveland Heights, OH", shoots: "Shoots R" },
  { id: 11, name: "Katina Duscio", number: 11, position: "Defense", hometown: "Kitchener, ON", shoots: "Shoots R" },
  { id: 55, name: "Daniela Pejšová", number: 55, position: "Defense", hometown: "Teplice, CZE", shoots: "Shoots L" },
  { id: 77, name: "Stephanie Bourque", number: 77, position: "Defense", hometown: "Moncton, NB", shoots: "Shoots L" },
  { id: 78, name: "Hadley Hartmetz", number: 78, position: "Defense", hometown: "Phoenixville, PA", shoots: "Shoots R" },

  // Forwards
  { id: 9, name: "Rhea Hicks", number: 9, position: "Forward", hometown: "Brampton, ON", shoots: "Shoots R" },
  { id: 12, name: "Lily Shannon", number: 12, position: "Forward", hometown: "Andover, MA", shoots: "Shoots R" },
  { id: 14, name: "Justine Reyes", number: 14, position: "Forward", hometown: "Chino Hills, CA", shoots: "Shoots R" },
  { id: 17, name: "Brooke Bryant", number: 17, position: "Forward", hometown: "Linden, CA", shoots: "Shoots R" },
  { id: 19, name: "Kristin Della Rovere", number: 19, position: "Forward", hometown: "Caledon East, ON", shoots: "Shoots R" },
  { id: 20, name: "Sloane Matthews", number: 20, position: "Forward", hometown: "Wayzata, MN", shoots: "Shoots R" },
  { id: 22, name: "Maggie Connors", number: 22, position: "Forward", hometown: "St. John's, NL", shoots: "Shoots L" },
  { id: 24, name: "Anne Cherkowski", number: 24, position: "Forward", hometown: "Coldstream, BC", shoots: "Shoots R" },
  { id: 28, name: "Maddi Wheeler", number: 28, position: "Forward", hometown: "Erinsville, ON", shoots: "Shoots L" },
  { id: 43, name: "Kristin O'Neill", number: 43, position: "Forward", hometown: "Oakville, ON", shoots: "Shoots L" },
  { id: 76, name: "Mckenna Van Gelder", number: 76, position: "Forward", hometown: "Etobicoke, ON", shoots: "Shoots R" },
  { id: 91, name: "Reichen Kirchmair", number: 91, position: "Forward", hometown: "Oakville, ON", shoots: "Shoots L" },
  { id: 96, name: "Natálie Mlýnková", number: 96, position: "Forward", hometown: "Zlin, CZE", shoots: "Shoots L" }
];

const MASTERED_KEY = 'sealion_mastered_v1';

function createPlaceholderAvatar(player) {
  const initials = player.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#2563eb"/>
        <stop offset="100%" stop-color="#071b3a"/>
      </linearGradient>
    </defs>
    <rect width="240" height="240" rx="120" fill="url(#bg)"/>
    <circle cx="120" cy="120" r="112" fill="none" stroke="#f97316" stroke-width="4" stroke-opacity="0.65"/>
    <text x="120" y="108" text-anchor="middle" fill="#f8fafc" font-family="system-ui, -apple-system, sans-serif" font-size="56" font-weight="800">${initials}</text>
    <text x="120" y="156" text-anchor="middle" fill="#f97316" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="900">#${player.number}</text>
    <text x="120" y="186" text-anchor="middle" fill="#bfdbfe" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="700" letter-spacing="1">${player.position.toUpperCase()}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function App() {
  const [players] = useState(INITIAL_PLAYERS);
  const [masteredIds, setMasteredIds] = useState(() => {
    try {
      const saved = localStorage.getItem(MASTERED_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [mode, setMode] = useState('flashcards');
  const [filterPos, setFilterPos] = useState('All');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Quiz state
  const [quizQuestionType, setQuizQuestionType] = useState('number'); // 'number' | 'name' | 'mixed'
  const [activeQuizType, setActiveQuizType] = useState('number');
  const [quizDifficulty, setQuizDifficulty] = useState('hard'); // 'easy' | 'hard'
  const [showPositionHint, setShowPositionHint] = useState(false);
  const [showPhotoClue, setShowPhotoClue] = useState(false);
  const [quizTarget, setQuizTarget] = useState(null);
  const [quizOptions, setQuizOptions] = useState([]);
  const [quizScore, setQuizScore] = useState(0);
  const [quizTotal, setQuizTotal] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState(null);
  const quizAdvanceTimerRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(MASTERED_KEY, JSON.stringify(masteredIds));
    } catch {
      // ignore storage errors
    }
  }, [masteredIds]);

  const filteredPlayers = filterPlayers(players, filterPos);
  const currentCard = filteredPlayers[currentIndex] || filteredPlayers[0];

  const buildQuizRound = (preferredType = quizQuestionType) => {
    const round = createQuizRound(players, preferredType);
    if (!round) return;
    setQuizFeedback(null);
    setShowPositionHint(false);
    setActiveQuizType(round.chosenType);
    setQuizTarget(round.target);
    setQuizOptions(round.options);
  };

  useEffect(() => {
    if (mode === 'quiz') {
      buildQuizRound(quizQuestionType);
    }

    return () => {
      if (quizAdvanceTimerRef.current !== null) {
        clearTimeout(quizAdvanceTimerRef.current);
        quizAdvanceTimerRef.current = null;
      }
    };
  }, [mode, quizQuestionType]);

  const handleQuizOptionClick = (option) => {
    if (!quizTarget || quizFeedback) return;
    setQuizTotal(t => t + 1);
    const isCorrect = option.id === quizTarget.id;
    if (isCorrect) {
      setQuizScore(s => s + 1);
      setQuizStreak(st => st + 1);
      setQuizFeedback({
        correct: true,
        text: `Correct! ${quizTarget.name} (${quizTarget.position}) wears #${quizTarget.number}.`
      });
    } else {
      setQuizStreak(0);
      setQuizFeedback({
        correct: false,
        text: `Not quite — ${quizTarget.name} (${quizTarget.position}) wears #${quizTarget.number}.`
      });
    }
    if (quizAdvanceTimerRef.current !== null) {
      clearTimeout(quizAdvanceTimerRef.current);
    }
    quizAdvanceTimerRef.current = setTimeout(() => {
      quizAdvanceTimerRef.current = null;
      buildQuizRound(quizQuestionType);
    }, 1500);
  };

  const toggleMastered = (id) => {
    setMasteredIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const renderPlayerAvatar = (player, sizeClass = 'w-32 h-32') => {
    const imagePath = getPlayerImagePath(player, import.meta.env.BASE_URL);
    const src = imagePath || createPlaceholderAvatar(player);

    return (
      <div className={`${sizeClass} rounded-full overflow-hidden border-4 border-blue-500/40 bg-slate-900 flex items-center justify-center shadow-lg`}>
        <img
          src={src}
          alt={player.name}
          className="w-full h-full object-cover select-none"
          onError={imagePath ? (event) => { event.currentTarget.src = createPlaceholderAvatar(player); } : undefined}
        />
      </div>
    );
  };

  return (
    <div data-testid="app-root" className="min-h-screen bg-[#061b34] text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-blue-900/50 pb-5 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-[#42b5ff]">
              PWHL San Jose Sea Lions
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Roster Flashcards and Jersey Number & Name Trainer
            </p>
          </div>

          <nav className="flex flex-wrap gap-2">
            {[
              { id: 'flashcards', label: 'Flashcards' },
              { id: 'quiz', label: 'Quiz Mode' }
            ].map(tab => (
              <button
                key={tab.id}
                data-testid={`nav-${tab.id}`}
                onClick={() => setMode(tab.id)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  mode === tab.id
                    ? 'bg-[#168bd2] text-white shadow-lg shadow-blue-950/60'
                    : 'bg-[#123b61] text-blue-100 border border-blue-400/30 hover:bg-[#18517f]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </header>

        {/* FLASHCARDS TAB */}
        {mode === 'flashcards' && currentCard && (
          <div>
            <div className="flex flex-wrap justify-center gap-2 mb-6">
              {['All', 'Forward', 'Defense', 'Goalie'].map(pos => (
                <button
                  key={pos}
                  onClick={() => {
                    setFilterPos(pos);
                    setCurrentIndex(0);
                    setIsFlipped(false);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition ${
                    filterPos === pos
                      ? 'bg-[#168bd2] text-white border border-blue-200 shadow-md shadow-blue-950/50'
                      : 'bg-[#123b61] text-blue-100 border border-blue-300/40 hover:bg-[#18517f] hover:border-blue-200'
                  }`}
                >
                  {pos} ({pos === 'All' ? players.length : players.filter(p => p.position === pos).length})
                </button>
              ))}
            </div>

            <div className="max-w-md mx-auto">
              <div className="flex justify-between text-xs text-slate-400 mb-2 px-1">
                <span>Card {currentIndex + 1} of {filteredPlayers.length}</span>
                <span>Mastered: {masteredIds.length} / {players.length}</span>
              </div>

              <div
                data-testid="flashcard"
                onClick={() => setIsFlipped(f => !f)}
                className="w-full h-[430px] cursor-pointer perspective-1000 mb-6"
              >
                <div className={`relative w-full h-full duration-500 transform-style-3d flip-card-inner rounded-2xl shadow-2xl ${isFlipped ? 'rotate-y-180' : ''}`}>
                  {/* Front */}
                  <div className="absolute inset-0 w-full h-full backface-hidden flip-card-face bg-gradient-to-b from-[#145a91] to-[#0a2c50] border-2 border-blue-300/50 rounded-2xl p-6 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="bg-blue-950 text-blue-300 border border-blue-800/60 text-xs font-bold px-3 py-1 rounded-md">
                        {currentCard.position}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleMastered(currentCard.id);
                        }}
                        className={`text-xl transition ${masteredIds.includes(currentCard.id) ? 'text-orange-400' : 'text-slate-600 hover:text-slate-400'}`}
                        title="Toggle mastered"
                      >
                        ★
                      </button>
                    </div>

                    <div className="flex flex-col items-center justify-center my-auto">
                      {renderPlayerAvatar(currentCard, 'w-32 h-32 mb-4')}
                      <div className="text-5xl font-black text-orange-400 tracking-tight">
                        #{currentCard.number}
                      </div>
                      <h2 className="text-2xl font-bold text-white mt-2 text-center">
                        {currentCard.name}
                      </h2>
                    </div>

                    <div className="text-center text-xs uppercase tracking-widest text-blue-400/80">
                      Click card to flip for bio
                    </div>
                  </div>

                  {/* Back */}
                  <div className="absolute inset-0 w-full h-full backface-hidden flip-card-face rotate-y-180 bg-gradient-to-b from-[#145a91] to-[#0a2c50] border-2 border-orange-400/60 rounded-2xl p-6 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="bg-orange-950 text-orange-300 border border-orange-800/60 text-xs font-bold px-3 py-1 rounded-md">
                        Player Details
                      </span>
                      <span className="text-2xl font-black text-orange-400">#{currentCard.number}</span>
                    </div>

                    <div className="space-y-3 my-auto">
                      <div className="bg-[#071b3a]/80 border border-slate-800 rounded-xl p-3">
                        <div className="text-[11px] uppercase tracking-wider text-slate-400">Name</div>
                        <div className="text-lg font-bold text-white">{currentCard.name}</div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-[#071b3a]/80 border border-slate-800 rounded-xl p-3">
                          <div className="text-[11px] uppercase tracking-wider text-slate-400">Position</div>
                          <div className="text-sm font-bold text-blue-300">{currentCard.position}</div>
                        </div>
                        <div className="bg-[#071b3a]/80 border border-slate-800 rounded-xl p-3">
                          <div className="text-[11px] uppercase tracking-wider text-slate-400">{currentCard.position === 'Goalie' ? 'Catches' : 'Shoots'}</div>
                          <div className="text-sm font-bold text-slate-100">{currentCard.shoots.endsWith('L') ? 'Left' : 'Right'}</div>
                        </div>
                      </div>
                      <div className="bg-[#071b3a]/80 border border-slate-800 rounded-xl p-3">
                        <div className="text-[11px] uppercase tracking-wider text-slate-400">Hometown</div>
                        <div className="text-sm font-bold text-slate-100">{currentCard.hometown}</div>
                      </div>
                    </div>

                    <div className="text-center text-xs uppercase tracking-widest text-orange-400/80">
                      Click card to flip front
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setIsFlipped(false);
                    setCurrentIndex(i => (i - 1 + filteredPlayers.length) % filteredPlayers.length);
                  }}
                  className="flex-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 py-3 rounded-xl font-semibold transition"
                >
                  Previous
                </button>
                <button
                  onClick={() => {
                    setIsFlipped(false);
                    setCurrentIndex(i => (i + 1) % filteredPlayers.length);
                  }}
                  className="flex-1 bg-blue-600 hover:bg-blue-500 py-3 rounded-xl font-semibold transition"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}

        {/* QUIZ TAB */}
        {mode === 'quiz' && quizTarget && (
          <div className="max-w-lg mx-auto bg-[#0b3d66] border border-blue-300/40 rounded-2xl p-6 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-800">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'face', label: 'Face → Name' },
                  { id: 'number', label: 'Number → Name' },
                  { id: 'name', label: 'Name → Number' },
                  { id: 'mixed', label: 'Mixed' }
                ].map(qType => (
                  <button
                    key={qType.id}
                    data-testid={`quiz-type-${qType.id}`}
                    onClick={() => setQuizQuestionType(qType.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                      quizQuestionType === qType.id
                        ? 'bg-orange-400 text-slate-950'
                        : 'bg-[#145a91] text-blue-100 border border-blue-300/40 hover:bg-[#1b6eaa] hover:text-white'
                    }`}
                  >
                    {qType.label}
                  </button>
                ))}
              </div>
              <div className="text-xs font-semibold text-slate-300">
                Score: {quizScore}/{quizTotal} · Streak: {quizStreak}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Difficulty</span>
                <div className="flex rounded-lg border border-blue-300/40 p-0.5 bg-[#0d4775]">
                  {['easy', 'hard'].map(level => (
                    <button
                      key={level}
                      onClick={() => setQuizDifficulty(level)}
                      className={`px-3 py-1 rounded-md text-xs font-bold capitalize transition ${
                        quizDifficulty === level
                          ? 'bg-orange-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
              {activeQuizType === 'number' && (
                <button
                  onClick={() => setShowPhotoClue(s => !s)}
                  className="text-xs text-blue-300 hover:text-blue-200 underline"
                >
                  {showPhotoClue ? 'Hide Photo' : 'Show Photo'}
                </button>
              )}
            </div>

            <div data-testid="quiz-prompt" className="text-center bg-[#145a91] border border-blue-300/40 rounded-2xl p-5 mb-4">
              {(activeQuizType === 'face' || (activeQuizType === 'number' && showPhotoClue)) && (
                <div className="flex justify-center mb-3">
                  {renderPlayerAvatar(quizTarget, 'w-28 h-28')}
                </div>
              )}

              {activeQuizType === 'face' && (
                <div className="text-sm font-semibold text-slate-300">Who is this player?</div>
              )}

              {activeQuizType === 'number' && (
                <>
                  <div className="text-4xl font-black text-orange-400">#{quizTarget.number}</div>
                  <div className="text-sm font-semibold text-slate-300 mt-2">Who wears this number?</div>
                </>
              )}

              {activeQuizType === 'name' && (
                <>
                  <div className="text-2xl font-black text-white">{quizTarget.name}</div>
                  <div className="text-sm font-semibold text-slate-300 mt-2">What is this player's jersey number?</div>
                </>
              )}

              {activeQuizType !== 'name' && (quizDifficulty === 'easy' || showPositionHint) && (
                <div className="mt-3 inline-block bg-blue-950 text-blue-300 border border-blue-800/60 px-3 py-1 rounded-full text-xs font-bold">
                  Position: {quizTarget.position}
                </div>
              )}
            </div>

            {activeQuizType !== 'name' && quizDifficulty === 'hard' && !showPositionHint && !quizFeedback && (
              <div className="text-center mb-4">
                <button
                  onClick={() => setShowPositionHint(true)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-semibold text-blue-300 transition"
                >
                  Show Position Hint
                </button>
              </div>
            )}

            {quizFeedback ? (
              <div data-testid="quiz-feedback" className={`p-4 rounded-xl text-sm font-semibold text-center border ${
                quizFeedback.correct
                  ? 'bg-[#0d4775] text-blue-50 border-blue-300/50'
                  : 'bg-rose-950/80 text-rose-200 border-rose-700'
              }`}>
                {quizFeedback.text}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {quizOptions.map(opt => (
                  <button
                    key={opt.id}
                    data-testid={`quiz-option-${opt.id}`}
                    onClick={() => handleQuizOptionClick(opt)}
                    className="bg-[#145a91] hover:bg-[#1b6eaa] border border-blue-300/40 hover:border-blue-200 p-4 rounded-xl text-left transition flex items-center justify-between"
                  >
                    {activeQuizType === 'name' ? (
                      <span className="text-2xl font-black text-orange-400">#{opt.number}</span>
                    ) : (
                      <span className="font-bold text-white">{opt.name}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <footer className="mt-8 border-t border-blue-900/50 pt-4 text-center text-xs text-slate-400">
          Unofficial fan app. Not affiliated with or endorsed by the PWHL or the San Jose Sea Lions.
        </footer>
      </div>
    </div>
  );
}