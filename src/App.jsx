import React, { useState, useEffect, useRef } from 'react';
import { createQuizRound, filterPlayers } from './quizLogic.js';
import { parseBackupPayload } from './backupLogic.js';
import { getMediaForPlayer } from './playerMedia.js';
import { loadMediaVault, saveMediaVaultAndBackup, loadBackupSnapshot } from './mediaStorage.js';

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

function compressFileToSquareDataUrl(file, cropBox = null, outputSize = 360) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = outputSize;
        canvas.height = outputSize;
        const ctx = canvas.getContext('2d');

        let sx = 0;
        let sy = 0;
        let sSize = Math.min(img.width, img.height);

        if (cropBox) {
          sx = Math.max(0, Math.min(img.width - 1, cropBox.sx));
          sy = Math.max(0, Math.min(img.height - 1, cropBox.sy));
          sSize = Math.max(16, Math.min(img.width - sx, img.height - sy, cropBox.sSize));
        } else {
          sx = Math.max(0, (img.width - sSize) / 2);
          sy = Math.max(0, (img.height - sSize) / 2);
        }

        ctx.fillStyle = '#071b3a';
        ctx.fillRect(0, 0, outputSize, outputSize);
        ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, outputSize, outputSize);

        let quality = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 260000 && quality > 0.45) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [players] = useState(INITIAL_PLAYERS);
  const [mediaVault, setMediaVault] = useState({});
  const [isVaultLoaded, setIsVaultLoaded] = useState(false);
  const vaultSaveQueueRef = useRef(Promise.resolve());
  const [masteredIds, setMasteredIds] = useState(() => {
    try {
      const saved = localStorage.getItem(MASTERED_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [mode, setMode] = useState('flashcards'); // 'flashcards' | 'quiz' | 'edit'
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

  // Cropper modal state
  const [cropModalPlayer, setCropModalPlayer] = useState(null);
  const [cropSourceUrl, setCropSourceUrl] = useState('');
  const [cropNaturalSize, setCropNaturalSize] = useState({ width: 1, height: 1 });
  const [cropBox, setCropBox] = useState({ sx: 0, sy: 0, sSize: 100 });
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const cropStageRef = useRef(null);

  // Backup & Android-friendly text import/export state
  const [backupText, setBackupText] = useState('');
  const [statusBanner, setStatusBanner] = useState('');
  const fileInputRef = useRef(null);
  const importFileRef = useRef(null);

  useEffect(() => {
    let isActive = true;
    loadMediaVault().then(vault => {
      if (isActive) {
        // Preserve any photo edits made while the initial IndexedDB load was pending.
        setMediaVault(currentVault => ({ ...(vault || {}), ...currentVault }));
        setIsVaultLoaded(true);
      }
    });
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (!isVaultLoaded) return;
    vaultSaveQueueRef.current = vaultSaveQueueRef.current
      .then(() => saveMediaVaultAndBackup(mediaVault))
      .then(result => {
        if (!result.ok) {
          setStatusBanner('Browser storage is unavailable or full. Your latest photo changes may not be saved; export a backup before leaving this page.');
        } else if (result.backupAvailable === false) {
          setStatusBanner('Photos were saved, but automatic restore is unavailable in this browser. Export a backup JSON to keep a separate copy.');
        }
      });
  }, [mediaVault, isVaultLoaded]);

  useEffect(() => {
    try {
      localStorage.setItem(MASTERED_KEY, JSON.stringify(masteredIds));
    } catch {
      // ignore storage errors
    }
  }, [masteredIds]);

  const filteredPlayers = filterPlayers(players, filterPos);
  const currentCard = filteredPlayers[currentIndex] || filteredPlayers[0];

  const updatePlayerMedia = (player, patch) => {
    setMediaVault(prev => {
      const existing = getMediaForPlayer(prev, player);
      return {
        ...prev,
        [player.id]: {
          ...existing,
          ...patch,
          playerName: player.name,
          number: player.number,
          updatedAt: new Date().toISOString()
        }
      };
    });
  };

  const openCropperWithDataUrl = (player, dataUrl) => {
    const img = new Image();
    img.onload = () => {
      const minSide = Math.min(img.width, img.height);
      const initialSize = Math.max(40, Math.round(minSide * 0.8));
      const sx = Math.max(0, Math.round((img.width - initialSize) / 2));
      const sy = Math.max(0, Math.round((img.height - initialSize) / 4));
      setCropModalPlayer(player);
      setCropSourceUrl(dataUrl);
      setCropNaturalSize({ width: img.width, height: img.height });
      setCropBox({ sx, sy, sSize: initialSize });
    };
    img.src = dataUrl;
  };

  const handleFileChosen = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !cropModalPlayer) return;
    const reader = new FileReader();
    reader.onload = () => {
      openCropperWithDataUrl(cropModalPlayer, reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCropPointerDown = (e) => {
    e.preventDefault();
    setIsDraggingCrop(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      sx: cropBox.sx,
      sy: cropBox.sy
    };
  };

  const handleCropPointerMove = (e) => {
    if (!isDraggingCrop || !cropStageRef.current) return;
    const rect = cropStageRef.current.getBoundingClientRect();
    const scaleX = cropNaturalSize.width / rect.width;
    const scaleY = cropNaturalSize.height / rect.height;
    const dx = (e.clientX - dragStartRef.current.x) * scaleX;
    const dy = (e.clientY - dragStartRef.current.y) * scaleY;

    const maxSx = Math.max(0, cropNaturalSize.width - cropBox.sSize);
    const maxSy = Math.max(0, cropNaturalSize.height - cropBox.sSize);

    setCropBox(prev => ({
      ...prev,
      sx: Math.max(0, Math.min(maxSx, Math.round(dragStartRef.current.sx + dx))),
      sy: Math.max(0, Math.min(maxSy, Math.round(dragStartRef.current.sy + dy)))
    }));
  };

  const handleCropPointerUp = () => {
    setIsDraggingCrop(false);
  };

  const handleCropZoomChange = (newSize) => {
    const maxAllowed = Math.min(cropNaturalSize.width, cropNaturalSize.height);
    const clampedSize = Math.max(32, Math.min(maxAllowed, Number(newSize)));
    const maxSx = Math.max(0, cropNaturalSize.width - clampedSize);
    const maxSy = Math.max(0, cropNaturalSize.height - clampedSize);
    setCropBox(prev => ({
      sSize: clampedSize,
      sx: Math.max(0, Math.min(maxSx, prev.sx)),
      sy: Math.max(0, Math.min(maxSy, prev.sy))
    }));
  };

  const applyCroppedScreenshot = async () => {
    if (!cropModalPlayer || !cropSourceUrl) return;
    const blob = await (await fetch(cropSourceUrl)).blob();
    const file = new File([blob], 'screenshot.png', { type: blob.type || 'image/png' });
    const compressed = await compressFileToSquareDataUrl(file, cropBox, 360);
    updatePlayerMedia(cropModalPlayer, {
      image: compressed,
      cropX: 50,
      cropY: 50,
      zoom: 1
    });
    setStatusBanner(`Saved cropped photo for #${cropModalPlayer.number} ${cropModalPlayer.name}.`);
    setCropModalPlayer(null);
    setCropSourceUrl('');
  };

  const generateBackupPayloadString = () => {
    return JSON.stringify({
      version: 1,
      exportedAt: new Date().toISOString(),
      mediaVault,
      masteredIds
    }, null, 2);
  };

  const handlePrepareBackupText = () => {
    const payload = generateBackupPayloadString();
    setBackupText(payload);
    setStatusBanner('Backup JSON generated below. Copy it or share it to keep your photos safe.');
  };

  const handleCopyBackup = async () => {
    const payload = generateBackupPayloadString();
    setBackupText(payload);
    try {
      await navigator.clipboard.writeText(payload);
      setStatusBanner('Copied backup JSON to clipboard.');
    } catch {
      setStatusBanner('Backup JSON placed in text box below—select and copy it manually.');
    }
  };

  const handleShareBackup = async () => {
    const payload = generateBackupPayloadString();
    setBackupText(payload);
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Sea Lions Flashcards Backup',
          text: payload
        });
        setStatusBanner('Opened share sheet for your backup JSON.');
      } catch {
        setStatusBanner('Share canceled or unavailable; use Copy Backup JSON below.');
      }
    } else {
      handleCopyBackup();
    }
  };

  const applyImportedBackupJson = (rawText) => {
    const result = parseBackupPayload(rawText);
    if (!result.ok) {
      setStatusBanner(
        result.reason === 'invalid-json'
          ? 'Invalid JSON format. Check your pasted text and try again.'
          : 'Could not find valid player photo data in that JSON.'
      );
      return;
    }

    setMediaVault(prev => ({ ...prev, ...result.mediaVault }));
    if (result.masteredIds) {
      setMasteredIds(prev => Array.from(new Set([...prev, ...result.masteredIds])));
    }
    setStatusBanner(`Restored ${Object.keys(result.mediaVault).length} player photo entries.`);
  };

  const handleRestoreSnapshot = async () => {
    try {
      const snapshot = await loadBackupSnapshot();
      if (!snapshot?.vault) {
        setStatusBanner('No automatic backup snapshot found in this browser.');
        return;
      }
      setMediaVault(snapshot.vault);
      setStatusBanner('Restored automatic backup snapshot.');
    } catch {
      setStatusBanner('Could not restore automatic backup snapshot.');
    }
  };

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
    const media = getMediaForPlayer(mediaVault, player);
    const src = media.image || createPlaceholderAvatar(player);
    const hasCustomPhoto = Boolean(media.image);

    return (
      <div className={`${sizeClass} rounded-full overflow-hidden border-4 border-blue-500/40 bg-slate-900 flex items-center justify-center shadow-lg`}>
        <img
          src={src}
          alt={player.name}
          className="w-full h-full object-cover select-none"
          style={hasCustomPhoto ? {
            objectPosition: `${media.cropX}% ${media.cropY}%`,
            transform: `scale(${media.zoom || 1})`
          } : undefined}
        />
      </div>
    );
  };

  const maxCropSize = Math.max(32, Math.min(cropNaturalSize.width, cropNaturalSize.height));

  return (
    <div data-testid="app-root" data-storage-ready={isVaultLoaded ? 'true' : 'false'} className="min-h-screen bg-[#061b34] text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-blue-900/50 pb-5 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-[#42b5ff]">
              PWHL San Jose Sea Lions
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Roster Flashcards, Jersey Number & Name Trainer, and Photo Vault
            </p>
          </div>

          <nav className="flex flex-wrap gap-2">
            {[
              { id: 'flashcards', label: 'Flashcards' },
              { id: 'quiz', label: 'Quiz Mode' },
              { id: 'edit', label: 'Manage Photos' }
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

        {statusBanner && (
          <div className="mb-6 bg-blue-950/60 border border-blue-700/50 text-blue-200 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-3">
            <span>{statusBanner}</span>
            <button onClick={() => setStatusBanner('')} className="text-xs text-blue-300 hover:text-white">
              Dismiss
            </button>
          </div>
        )}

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

        {/* MANAGE PHOTOS & BACKUP TAB */}
        {mode === 'edit' && (
          <div className="space-y-6">
            <div className="bg-[#0b3d66] border border-blue-300/40 rounded-2xl p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-lg font-bold text-blue-400">Photo Vault & Backup Tools</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Crop uploaded screenshots to a square frame and export/copy JSON to carry photos across versions.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleCopyBackup}
                    className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold transition"
                  >
                    Copy Backup JSON
                  </button>
                  <button
                    onClick={handleShareBackup}
                    className="px-3 py-2 rounded-lg bg-[#145a91] hover:bg-[#1b6eaa] border border-blue-300/30 text-xs font-semibold text-blue-50 transition"
                  >
                    Share JSON
                  </button>
                  <button
                    onClick={handleRestoreSnapshot}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition"
                  >
                    Restore Auto-Snapshot
                  </button>
                  <button
                    onClick={() => importFileRef.current?.click()}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition"
                  >
                    Load .json File
                  </button>
                  <input
                    ref={importFileRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => applyImportedBackupJson(String(reader.result || ''));
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-slate-300">
                    Backup / Restore JSON Text (works on Android without file downloads)
                  </label>
                  <button
                    onClick={handlePrepareBackupText}
                    className="text-xs text-blue-300 hover:text-blue-200 underline"
                  >
                    Refresh JSON Text
                  </button>
                </div>
                <textarea
                  data-testid="backup-json-text"
                  rows={4}
                  value={backupText}
                  onChange={(e) => setBackupText(e.target.value)}
                  placeholder='Click "Copy Backup JSON" to generate your backup here, or paste exported JSON here to restore...'
                  className="w-full bg-[#082f50] border border-blue-300/30 rounded-xl p-3 text-xs text-white font-mono focus:outline-none focus:border-blue-300"
                />
                {backupText.trim() && (
                  <button
                    data-testid="apply-backup-json"
                    onClick={() => applyImportedBackupJson(backupText)}
                    className="px-4 py-2 rounded-lg bg-orange-400 hover:bg-orange-300 text-slate-950 text-xs font-bold transition"
                  >
                    Apply Pasted JSON Backup
                  </button>
                )}
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <h3 className="text-base font-bold text-white mb-4">Player Roster Photos ({players.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
                {players.map(player => {
                  const media = getMediaForPlayer(mediaVault, player);
                  return (
                    <div key={player.id} className="flex items-center justify-between gap-3 bg-[#145a91] border border-blue-300/30 rounded-xl p-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {renderPlayerAvatar(player, 'w-14 h-14 flex-shrink-0')}
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">
                            #{player.number} {player.name}
                          </div>
                          <div className="text-xs text-slate-400">
                            {player.position} · {media.image ? 'Custom photo saved' : 'Default badge'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => {
                            setCropModalPlayer(player);
                            setCropSourceUrl(media.image || '');
                            if (media.image) {
                              const img = new Image();
                              img.onload = () => {
                                const minSide = Math.min(img.width, img.height);
                                const sz = Math.max(32, Math.round(minSide * 0.8));
                                setCropNaturalSize({ width: img.width, height: img.height });
                                setCropBox({ sx: 0, sy: 0, sSize: sz });
                              };
                              img.src = media.image;
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold transition"
                        >
                          Upload / Crop
                        </button>
                        {media.image && (
                          <button
                            onClick={() => updatePlayerMedia(player, { image: '' })}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0b3152] hover:bg-rose-950 border border-blue-200/20 text-xs text-blue-50 hover:text-rose-200 transition"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SCREENSHOT CROPPER MODAL */}
        {cropModalPlayer && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-[#0b3d66] border border-blue-300/40 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Crop Photo — #{cropModalPlayer.number} {cropModalPlayer.name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Choose a screenshot file and drag the square crop box to frame the player cleanly.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setCropModalPlayer(null);
                    setCropSourceUrl('');
                  }}
                  className="text-slate-400 hover:text-white text-sm"
                >
                  Close
                </button>
              </div>

              <div className="mb-4">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-blue-300 transition"
                >
                  Choose Screenshot / Image File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  data-testid="player-photo-file"
                  className="hidden"
                  onChange={handleFileChosen}
                />
              </div>

              {cropSourceUrl ? (
                <>
                  <div className="w-full flex justify-center mb-4">
                    <div
                      ref={cropStageRef}
                      onPointerDown={handleCropPointerDown}
                      onPointerMove={handleCropPointerMove}
                      onPointerUp={handleCropPointerUp}
                      onPointerLeave={handleCropPointerUp}
                      className="relative inline-block max-w-full max-h-72 overflow-hidden rounded-xl bg-[#071b3a] border border-slate-800 touch-none select-none"
                    >
                      <img
                        src={cropSourceUrl}
                        alt="Crop preview"
                        className="block max-h-72 max-w-full object-contain pointer-events-none"
                      />
                    <div
                      className="absolute border-2 border-orange-400 bg-orange-400/10 cursor-move"
                      style={{
                        left: `${(cropBox.sx / cropNaturalSize.width) * 100}%`,
                        top: `${(cropBox.sy / cropNaturalSize.height) * 100}%`,
                        width: `${(cropBox.sSize / cropNaturalSize.width) * 100}%`,
                        height: `${(cropBox.sSize / cropNaturalSize.height) * 100}%`
                      }}
                    />
                    </div>
                  </div>

                  <div className="mb-5">
                    <label className="block text-xs text-slate-300 mb-1">
                      Crop Box Size (Zoom)
                    </label>
                    <input
                      type="range"
                      min={32}
                      max={maxCropSize}
                      value={Math.min(cropBox.sSize, maxCropSize)}
                      onChange={(e) => handleCropZoomChange(e.target.value)}
                      className="w-full accent-blue-500"
                    />
                  </div>

                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => {
                        setCropModalPlayer(null);
                        setCropSourceUrl('');
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      data-testid="save-cropped-photo"
                      onClick={applyCroppedScreenshot}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
                    >
                      Save Cropped Photo
                    </button>
                  </div>
                </>
              ) : (
                <div className="bg-[#082f50] border border-dashed border-blue-300/40 rounded-xl p-8 text-center text-xs text-blue-100">
                  Select a screenshot image to position and crop it for #{cropModalPlayer.number} {cropModalPlayer.name}.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}