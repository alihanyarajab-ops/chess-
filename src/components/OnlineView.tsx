import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Users,
  Trophy,
  Copy,
  Check,
  Flag,
  Repeat2,
  ArrowRight,
  ArrowLeft,
  BarChart3,
  Loader2,
  LogIn,
  XCircle,
  MessageSquareText,
  Edit3,
  RefreshCw,
  Swords,
  ShieldCheck,
  ShieldAlert,
  Search,
  AlertTriangle,
  Film,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Box,
  MailCheck,
  UserPlus,
  Ban,
} from 'lucide-react';
import { getCountryByCode } from '../data/countries';
import { TIME_CONTROLS } from '../data/bots';
import { detectOpening } from '../data/openings';
import { Language, SavedGame, TimeControl, UserProfile } from '../types/chess';
import { PlayerPublicProfile, STARTING_ELO, useAuth } from '../firebase/authContext';
import { formatFriendlyFirestoreError } from '../firebase/config';
import {
  MAX_USERNAME_LEN,
  MIN_USERNAME_LEN,
  validateUsername,
} from '../firebase/usernameUtils';
import {
  acceptFriendChallenge,
  cancelMatchmakingGame,
  createFriendChallenge,
  declineFriendChallenge,
  findOrCreateMatch,
  findPlayerByUsername,
  fetchOnlineLeaderboard,
  getCategoryFromTimeControlId,
  getPlayerEloForCategory,
  MAX_ANTI_CHEAT_WARNINGS,
  OnlineGameDoc,
  playOnlineMove,
  recordAntiCheatWarning,
  resignOnlineGame,
  subscribeGame,
  subscribeIncomingChallenges,
  subscribeMyGames,
  subscribeWaitingCount,
  timeoutOnlineGame,
  updatePlayerEloAfterOnlineGame,
} from '../firebase/onlineService';
import { calculateEloDelta } from '../utils/storage';
import { buildShareableAnalysisUrl, copyToClipboard } from '../utils/export';
import {
  playCaptureSound,
  playCastleSound,
  playCheckSound,
  playGameEndSound,
  playGameStartSound,
  playLowTimeSound,
  playMoveSound,
  unlockAudio,
} from '../utils/sound';
import { generateInstantCommentary } from '../engine/commentator';
import { ChessBoard } from './ChessBoard';
import { FigurineMove } from './FigurineMove';
import { HighlightVideoModal } from './HighlightVideoModal';
import { OnlineVideoPanel } from './OnlineVideoPanel';

interface OnlineViewProps {
  profile: UserProfile;
  lang: Language;
  initialTimeControl?: TimeControl;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onSaveGame: (game: SavedGame) => void;
  onReviewGame: (pgn: string) => void;
  onOpenAuth?: () => void;
}

function formatClockMs(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getTcLabel(tcId: string, isAr: boolean): string {
  const found = TIME_CONTROLS.find((t) => t.id === tcId);
  if (found) return isAr ? found.labelAr : found.labelEn;
  return tcId;
}

export const OnlineView: React.FC<OnlineViewProps> = ({
  profile,
  lang,
  initialTimeControl,
  onUpdateProfile,
  onSaveGame,
  onReviewGame,
  onOpenAuth,
}) => {
  const isAr = lang === 'ar';
  const {
    authReady,
    user,
    playerProfile,
    loadingProfile,
    signInWithGoogle,
    resendVerificationEmail,
    checkUsernameAvailable,
    updateUsername,
    applyLocalProfilePatch,
  } = useAuth();

  const [selectedTc, setSelectedTc] = useState<TimeControl>(
    initialTimeControl || TIME_CONTROLS[3]
  );

  useEffect(() => {
    if (initialTimeControl) {
      setSelectedTc(initialTimeControl);
    }
  }, [initialTimeControl]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [waitingCount, setWaitingCount] = useState(0);
  const [myGames, setMyGames] = useState<OnlineGameDoc[]>([]);
  const [leaderboard, setLeaderboard] = useState<PlayerPublicProfile[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [activeGame, setActiveGame] = useState<OnlineGameDoc | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showVideoModal, setShowVideoModal] = useState(false);

  // Pre-game optional Camera & Mic opt-in (both OFF by default)
  const [wantCamera, setWantCamera] = useState(false);
  const [wantMic, setWantMic] = useState(false);
  const [showLiveAvPanel, setShowLiveAvPanel] = useState(true);
  const [verifySentMsg, setVerifySentMsg] = useState<string | null>(null);

  // Unique Username Editor state
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameStatus, setNameStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [checkingName, setCheckingName] = useState(false);

  // Friend Search by Username (Unrated — NO Elo change)
  const [friendQuery, setFriendQuery] = useState('');
  const [friendResult, setFriendResult] = useState<PlayerPublicProfile | null>(null);
  const [friendSearching, setFriendSearching] = useState(false);
  const [friendError, setFriendError] = useState<string | null>(null);
  const [incomingChallenges, setIncomingChallenges] = useState<OnlineGameDoc[]>([]);

  // Anti-cheat banner & timing monitors
  const [antiCheatAlert, setAntiCheatAlert] = useState<string | null>(null);
  const lastLeaveReportRef = useRef<number>(0);
  const turnStartRef = useRef<number>(Date.now());
  const fastMoveStreakRef = useRef<number>(0);
  const activeGameRef = useRef<OnlineGameDoc | null>(null);
  const whiteMsRef = useRef<number>(600000);
  const blackMsRef = useRef<number>(600000);

  // Live ticking display clocks (ms)
  const [whiteMs, setWhiteMs] = useState(600000);
  const [blackMs, setBlackMs] = useState(600000);
  const lastSyncRef = useRef<number>(Date.now());
  const prevMovesCountRef = useRef<number>(0);
  const prevStatusRef = useRef<string>('');
  const timeoutSentRef = useRef<string | null>(null);
  const eloAppliedRef = useRef<Set<string>>(new Set());
  const moveListContainerRef = useRef<HTMLDivElement>(null);

  const [commentaryText, setCommentaryText] = useState(
    isAr
      ? 'اضغط "ابحث عن خصم" وسنجد لك منافساً حقيقياً فوراً. اللعب محمي بنظام مانع الغش!'
      : 'Press "Find Opponent" to get auto-matched immediately. Protected by Fair Play anti-cheat!'
  );
  const [coachText, setCoachText] = useState(
    isAr
      ? 'النقلات تتزامن لحظياً بدون تلميحات محرك أو تراجع لضمان النزاهة.'
      : 'Real-time fair play: engine hints, eval bar, and takebacks are disabled.'
  );

  useEffect(() => {
    activeGameRef.current = activeGame;
  }, [activeGame]);
  useEffect(() => {
    whiteMsRef.current = whiteMs;
    blackMsRef.current = blackMs;
  }, [whiteMs, blackMs]);

  useEffect(() => {
    if (playerProfile?.username) {
      setNameDraft(playerProfile.username);
    }
  }, [playerProfile?.username]);

  const loadLeaderboard = useCallback(async () => {
    if (!user) return;
    setLoadingBoard(true);
    try {
      const list = await fetchOnlineLeaderboard();
      setLeaderboard(list);
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setLoadingBoard(false);
    }
  }, [user, isAr]);

  useEffect(() => {
    if (authReady && user) {
      void loadLeaderboard();
    }
  }, [authReady, user, loadLeaderboard]);

  // Subscribe to waiting queue count & my matches while in lobby
  useEffect(() => {
    if (!authReady || !user || activeGameId) return;
    const unsubCount = subscribeWaitingCount(
      (c) => setWaitingCount(c),
      (err) => setErrorMsg(formatFriendlyFirestoreError(err, isAr))
    );
    const unsubMine = subscribeMyGames(
      user.uid,
      (list) => setMyGames(list),
      (err) => setErrorMsg(formatFriendlyFirestoreError(err, isAr))
    );
    const unsubChallenges = subscribeIncomingChallenges(user.uid, (list) => {
      setIncomingChallenges(list);
    });
    return () => {
      unsubCount();
      unsubMine();
      unsubChallenges();
    };
  }, [authReady, user, activeGameId, isAr]);

  // Subscribe to active match
  useEffect(() => {
    if (!authReady || !user || !activeGameId) {
      setActiveGame(null);
      setAntiCheatAlert(null);
      return;
    }
    prevMovesCountRef.current = 0;
    prevStatusRef.current = '';
    fastMoveStreakRef.current = 0;
    timeoutSentRef.current = null;
    const unsub = subscribeGame(
      activeGameId,
      (docData) => {
        if (docData && prevStatusRef.current === 'waiting' && docData.status === 'active') {
          playGameStartSound();
        }
        prevStatusRef.current = docData?.status || '';
        setActiveGame(docData);
        if (docData) {
          setWhiteMs(docData.whiteTimeMs);
          setBlackMs(docData.blackTimeMs);
          lastSyncRef.current = Date.now();
          turnStartRef.current = Date.now();
          if (user.uid === docData.blackUid) {
            setFlipped(true);
          } else if (user.uid === docData.whiteUid) {
            setFlipped(false);
          }
        }
      },
      (err) => setErrorMsg(formatFriendlyFirestoreError(err, isAr))
    );
    return () => {
      unsub();
    };
  }, [authReady, user, activeGameId, isAr]);

  // ANTI-CHEAT MONITOR: Tab-switch / window blur detection during active online matches
  useEffect(() => {
    if (!user || !activeGameId) return;

    const triggerViolation = (reasonCode: string, msgAr: string, msgEn: string) => {
      const game = activeGameRef.current;
      if (!game || game.status !== 'active') return;
      if (user.uid !== game.whiteUid && user.uid !== game.blackUid) return;

      const now = Date.now();
      // 2.5s debounce so simultaneous blur + visibilitychange counts as 1 warning
      if (now - lastLeaveReportRef.current < 2500) return;
      lastLeaveReportRef.current = now;

      const currentCount = user.uid === game.whiteUid ? game.whiteWarnings || 0 : game.blackWarnings || 0;
      const nextPreview = Math.min(MAX_ANTI_CHEAT_WARNINGS, currentCount + 1);

      setAntiCheatAlert(
        isAr
          ? `تحذير مانع الغش (${nextPreview}/${MAX_ANTI_CHEAT_WARNINGS}): ${msgAr}`
          : `Fair Play Warning (${nextPreview}/${MAX_ANTI_CHEAT_WARNINGS}): ${msgEn}`
      );

      void recordAntiCheatWarning(
        game,
        user.uid,
        `${reasonCode} (${nextPreview}/${MAX_ANTI_CHEAT_WARNINGS})`,
        whiteMsRef.current,
        blackMsRef.current
      ).catch(() => {});
    };

    const onVisibility = () => {
      if (document.hidden) {
        triggerViolation(
          'Tab switch detected',
          'تم رصد مغادرة صفحة المباراة! تكرار ذلك 5 مرات يؤدي لخسارة تلقائية.',
          'Leaving the game tab was detected! 5 warnings cause auto-forfeit.'
        );
      }
    };

    const onBlur = () => {
      triggerViolation(
        'Window focus lost',
        'تم رصد الخروج من نافذة اللعب. التزم باللعب النزيه!',
        'Window focus left the match. Please stay on the board for fair play!'
      );
    };

    const onPaste = (e: ClipboardEvent) => {
      const game = activeGameRef.current;
      if (game && game.status === 'active') {
        e.preventDefault();
        setAntiCheatAlert(
          isAr
            ? 'اللصق معطّل أثناء المباريات الأونلاين لحماية النزاهة.'
            : 'Paste is disabled during live online matches.'
        );
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('paste', onPaste);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('paste', onPaste);
    };
  }, [user, activeGameId, isAr]);

  // React to incoming moves with sound + live commentary
  useEffect(() => {
    if (!activeGame || !user) return;
    if (activeGame.movesCount > prevMovesCountRef.current) {
      prevMovesCountRef.current = activeGame.movesCount;
      const san = activeGame.lastMoveSan || '';
      if (san.includes('#') || san.includes('+')) playCheckSound();
      else if (san === 'O-O' || san === 'O-O-O') playCastleSound();
      else if (san.includes('x')) playCaptureSound();
      else playMoveSound();

      const lastColor: 'w' | 'b' = activeGame.turn === 'w' ? 'b' : 'w';
      const moveNumber = Math.ceil(activeGame.movesCount / 2);
      const historySans: string[] = [];
      if (activeGame.pgn) {
        try {
          const ch = new Chess();
          ch.loadPgn(activeGame.pgn);
          historySans.push(...ch.history());
        } catch {
          // ignore
        }
      }
      const opening = detectOpening(historySans);

      const nlg = generateInstantCommentary({
        fenBefore: activeGame.fen,
        fenAfter: activeGame.fen,
        san,
        piece: san.startsWith('N')
          ? 'n'
          : san.startsWith('B')
          ? 'b'
          : san.startsWith('R')
          ? 'r'
          : san.startsWith('Q')
          ? 'q'
          : san.startsWith('K')
          ? 'k'
          : 'p',
        captured: san.includes('x') ? 'p' : undefined,
        color: lastColor,
        evalBeforeCp: 0,
        evalAfterCp: 0,
        mateIn: san.includes('#') ? 0 : null,
        classification: san.includes('#') ? 'great' : opening ? 'book' : 'good',
        openingNameAr: opening?.nameAr,
        openingNameEn: opening?.nameEn,
        moveNumber,
        style: profile.preferences.commentaryStyle,
      });

      setCommentaryText(isAr ? nlg.textAr : nlg.textEn);
      setCoachText(isAr ? nlg.coachAr : nlg.coachEn);
    }
  }, [activeGame, user, isAr, lang, profile.preferences]);

  // Apply Elo update ONCE when a match finishes
  useEffect(() => {
    if (!activeGame || !playerProfile || !user) return;
    if (activeGame.status !== 'finished') return;
    const isParticipant = user.uid === activeGame.whiteUid || user.uid === activeGame.blackUid;
    if (!isParticipant) return;

    const flagKey = `arabchess_elo_applied_${activeGame.gameId}_${user.uid}`;
    if (eloAppliedRef.current.has(flagKey)) return;
    try {
      if (localStorage.getItem(flagKey) === '1') {
        eloAppliedRef.current.add(flagKey);
        return;
      }
    } catch {
      // ignore
    }

    eloAppliedRef.current.add(flagKey);
    try {
      localStorage.setItem(flagKey, '1');
    } catch {
      // ignore
    }

    const iAmWhite = user.uid === activeGame.whiteUid;
    const outcome: 'win' | 'loss' | 'draw' =
      activeGame.result === 'draw'
        ? 'draw'
        : (activeGame.result === 'white' && iAmWhite) || (activeGame.result === 'black' && !iAmWhite)
        ? 'win'
        : 'loss';

    playGameEndSound(outcome === 'win');

    const category = getCategoryFromTimeControlId(activeGame.timeControlId);
    const isUnratedFriendly = activeGame.isRated === false;
    const myElo = getPlayerEloForCategory(playerProfile, category);
    const oppElo = iAmWhite ? activeGame.blackElo : activeGame.whiteElo;
    const score = outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;
    const gamesPlayed = (playerProfile.wins || 0) + (playerProfile.losses || 0) + (playerProfile.draws || 0);
    const delta = isUnratedFriendly
      ? 0
      : calculateEloDelta(myElo, oppElo || STARTING_ELO, score, gamesPlayed);

    if (!isUnratedFriendly) {
      void (async () => {
        try {
          const nextElo = await updatePlayerEloAfterOnlineGame(playerProfile, category, delta, outcome);
          const field =
            category === 'bullet' ? 'eloBullet' : category === 'blitz' ? 'eloBlitz' : 'eloRapid';
          applyLocalProfilePatch({
            [field]: nextElo,
            wins: playerProfile.wins + (outcome === 'win' ? 1 : 0),
            losses: playerProfile.losses + (outcome === 'loss' ? 1 : 0),
            draws: playerProfile.draws + (outcome === 'draw' ? 1 : 0),
          });
          onUpdateProfile((prev) => ({
            ...prev,
            ratings: { ...prev.ratings, [category]: nextElo },
            stats: {
              ...prev.stats,
              wins: prev.stats.wins + (outcome === 'win' ? 1 : 0),
              losses: prev.stats.losses + (outcome === 'loss' ? 1 : 0),
              draws: prev.stats.draws + (outcome === 'draw' ? 1 : 0),
            },
          }));
        } catch (err) {
          console.error('Online Elo update failed:', err);
        }
      })();
    }

    const oppName = iAmWhite ? activeGame.blackName : activeGame.whiteName;
    onSaveGame({
      id: `online-${activeGame.gameId}`,
      date: new Date().toISOString(),
      opponentId: 'online',
      opponentNameAr: oppName || 'لاعب أونلاين',
      opponentNameEn: oppName || 'Online Player',
      opponentElo: oppElo || STARTING_ELO,
      playerColor: iAmWhite ? 'w' : 'b',
      result: outcome,
      resultReason: isUnratedFriendly
        ? isAr ? 'مباراة ودية (بدون إيلو)' : 'Unrated Friendly'
        : activeGame.resultReason || 'Finished',
      timeControlId: activeGame.timeControlId,
      category,
      ratingChange: delta,
      pgn: activeGame.pgn,
      fen: activeGame.fen,
      movesCount: activeGame.movesCount,
    });
  }, [activeGame, playerProfile, user, isAr, applyLocalProfilePatch, onUpdateProfile, onSaveGame]);

  // Live clock countdown when active & at least 1 move played
  useEffect(() => {
    if (!activeGame || activeGame.status !== 'active' || activeGame.movesCount === 0) return;
    const timer = setInterval(() => {
      const elapsed = Date.now() - lastSyncRef.current;
      if (activeGame.turn === 'w') {
        const next = Math.max(0, activeGame.whiteTimeMs - elapsed);
        setWhiteMs(next);
        if (next <= 10000 && next > 9000) playLowTimeSound();
        if (next <= 0 && timeoutSentRef.current !== `${activeGame.gameId}-w`) {
          timeoutSentRef.current = `${activeGame.gameId}-w`;
          void timeoutOnlineGame(activeGame, 'w').catch(() => {});
        }
      } else {
        const next = Math.max(0, activeGame.blackTimeMs - elapsed);
        setBlackMs(next);
        if (next <= 10000 && next > 9000) playLowTimeSound();
        if (next <= 0 && timeoutSentRef.current !== `${activeGame.gameId}-b`) {
          timeoutSentRef.current = `${activeGame.gameId}-b`;
          void timeoutOnlineGame(activeGame, 'b').catch(() => {});
        }
      }
    }, 250);
    return () => clearInterval(timer);
  }, [activeGame]);

  const movePairs = useMemo(() => {
    if (!activeGame?.pgn) return [];
    try {
      const c = new Chess();
      c.loadPgn(activeGame.pgn);
      const hist = c.history();
      const pairs: Array<{ num: number; white?: string; black?: string }> = [];
      for (let i = 0; i < hist.length; i += 2) {
        pairs.push({ num: Math.floor(i / 2) + 1, white: hist[i], black: hist[i + 1] });
      }
      return pairs;
    } catch {
      return [];
    }
  }, [activeGame?.pgn]);

  // Keep move list scrolled internally (never scroll page)
  useEffect(() => {
    const el = moveListContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [movePairs.length]);

  const handleCopy = async (id: string, value: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  // ONE-CLICK AUTO MATCHMAKING
  const handleFindOpponent = async () => {
    if (!playerProfile) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const { game, matched } = await findOrCreateMatch(playerProfile, selectedTc);
      setActiveGameId(game.gameId);
      setFlipped(matched);
      if (matched) playGameStartSound();
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  // SEARCH & CHALLENGE FRIEND BY USERNAME (STRICTLY UNRATED — NO ELO CHANGE)
  const handleSearchFriend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = friendQuery.trim();
    if (!trimmed) return;
    setFriendSearching(true);
    setFriendError(null);
    setFriendResult(null);
    try {
      const found = await findPlayerByUsername(trimmed);
      if (!found) {
        setFriendError(
          isAr
            ? 'لم يتم العثور على لاعب بهذا الاسم. تأكد من كتابة اليوزر بشكل صحيح.'
            : 'No player found with that exact username.'
        );
      } else if (found.uid === user?.uid) {
        setFriendError(isAr ? 'لا يمكنك تحدي نفسك!' : 'You cannot challenge yourself!');
      } else if (found.banned) {
        setFriendError(isAr ? 'هذا الحساب محظور حالياً.' : 'This account is currently suspended.');
      } else {
        setFriendResult(found);
      }
    } catch (err) {
      setFriendError(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setFriendSearching(false);
    }
  };

  const handleSendFriendChallenge = async (target: PlayerPublicProfile) => {
    if (!playerProfile) return;
    setBusy(true);
    setFriendError(null);
    try {
      const game = await createFriendChallenge(playerProfile, target, selectedTc);
      setActiveGameId(game.gameId);
      setFlipped(false);
      setFriendResult(null);
      setFriendQuery('');
    } catch (err) {
      setFriendError(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptChallenge = async (gameId: string) => {
    if (!playerProfile) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const joined = await acceptFriendChallenge(gameId, playerProfile);
      if (joined) {
        setActiveGameId(joined.gameId);
        setFlipped(true);
        playGameStartSound();
      } else {
        setErrorMsg(isAr ? 'لم يعد هذا التحدي متاحاً.' : 'This challenge is no longer available.');
      }
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  const handleDeclineChallenge = async (gameId: string) => {
    try {
      await declineFriendChallenge(gameId);
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    }
  };

  const handleCheckName = async () => {
    setCheckingName(true);
    setNameStatus(null);
    try {
      const res = await checkUsernameAvailable(nameDraft);
      if (res.available) {
        setNameStatus({
          ok: true,
          msg: isAr ? 'الاسم متاح ويمكنك استخدامه!' : 'Username is available!',
        });
      } else {
        setNameStatus({
          ok: false,
          msg: (isAr ? res.errorAr : res.errorEn) || (isAr ? 'الاسم غير متاح.' : 'Unavailable.'),
        });
      }
    } catch (err) {
      setNameStatus({ ok: false, msg: formatFriendlyFirestoreError(err, isAr) });
    } finally {
      setCheckingName(false);
    }
  };

  const handleSaveUsername = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNameStatus(null);
    try {
      const res = await updateUsername(nameDraft);
      if (!res.ok) {
        setNameStatus({
          ok: false,
          msg: (isAr ? res.errorAr : res.errorEn) || (isAr ? 'تعذر حفظ الاسم.' : 'Failed.'),
        });
      } else {
        setEditingName(false);
        setNotice(isAr ? 'تم تغيير اسم المستخدم الفريد بنجاح!' : 'Unique username updated!');
        setTimeout(() => setNotice(null), 2200);
      }
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  const handleBoardMove = (from: string, to: string, promotion?: string): boolean => {
    if (!activeGame || !user || activeGame.status !== 'active') return false;
    const myColor: 'w' | 'b' | null =
      user.uid === activeGame.whiteUid
        ? 'w'
        : user.uid === activeGame.blackUid
        ? 'b'
        : null;
    if (!myColor || activeGame.turn !== myColor) return false;

    unlockAudio();
    const chess = new Chess(activeGame.fen);
    const legalCount = chess.moves().length;
    try {
      const check = chess.move({ from, to, promotion });
      if (!check) return false;
    } catch {
      return false;
    }

    // Mechanical bot-like timing anti-cheat heuristic (after opening moves in complex positions)
    const thinkMs = Date.now() - turnStartRef.current;
    if (activeGame.movesCount >= 10 && legalCount >= 22 && thinkMs < 900) {
      fastMoveStreakRef.current += 1;
      if (fastMoveStreakRef.current >= 4) {
        fastMoveStreakRef.current = 0;
        setAntiCheatAlert(
          isAr
            ? 'تنبيه النزاهة: تم رصد إيقاع لعب غير معتاد (نقلات فائقة السرعة متتالية).'
            : 'Fair Play notice: unusually rapid consecutive moves detected.'
        );
        void recordAntiCheatWarning(
          activeGame,
          user.uid,
          'Suspicious rapid move pattern',
          whiteMs,
          blackMs
        ).catch(() => {});
      }
    } else {
      fastMoveStreakRef.current = 0;
    }

    const elapsed = Date.now() - lastSyncRef.current;
    const sendWhiteMs = activeGame.turn === 'w' ? Math.max(0, activeGame.whiteTimeMs - elapsed) : whiteMs;
    const sendBlackMs = activeGame.turn === 'b' ? Math.max(0, activeGame.blackTimeMs - elapsed) : blackMs;

    void playOnlineMove(activeGame, from, to, promotion, sendWhiteMs, sendBlackMs).catch((err) => {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    });
    return true;
  };

  const liveValidation = validateUsername(nameDraft);
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  // 1. Auth Loading Gate
  if (!authReady) {
    return (
      <div className="w-full max-w-[960px] mx-auto px-4 py-16 flex items-center justify-center gap-3 text-[#a1a1aa]">
        <Loader2 className="w-5 h-5 animate-spin text-[#e4e4e7]" />
        <span className="text-sm font-bold">{isAr ? 'جارٍ تحميل الحساب...' : 'Loading account...'}</span>
      </div>
    );
  }

  // 2. Sign-In Gate (Google Login)
  if (!user) {
    return (
      <div className="w-full max-w-[760px] mx-auto px-4 py-10 pb-24">
        <div className="bg-[#0d0d12] border border-white/10 rounded-xl p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#e4e4e7]/15 border border-[#e4e4e7]/30 flex items-center justify-center mx-auto">
            <Users className="w-8 h-8 text-[#e4e4e7]" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-white">
              {isAr ? 'اللعب أونلاين ضد خصم حقيقي فوراً' : 'Instant Online Matchmaking'}
            </h1>
            <p className="text-sm text-[#a1a1aa] max-w-md mx-auto leading-relaxed">
              {isAr
                ? 'سجّل الدخول بحساب Google، يبدأ رصيدك ومبارياتك من الصفر وتصنيف الإيلو من 100. بدون أكواد غرف — اضغط ابحث عن خصم فقط، تحت حماية مانع الغش!'
                : 'Sign in with Google. All stats start at 0 with 100 Elo. No room codes—press Find Opponent for instant fair-play matches!'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 max-w-md mx-auto text-xs">
            <div className="bg-[#121218] rounded-lg p-3 border border-white/5">
              <div className="text-[#e4e4e7] font-mono font-extrabold text-lg">100</div>
              <div className="text-[#a1a1aa] mt-0.5">{isAr ? 'بداية الإيلو' : 'Starting Elo'}</div>
            </div>
            <div className="bg-[#121218] rounded-lg p-3 border border-white/5">
              <div className="text-[#f4f4f5] font-extrabold text-lg">0</div>
              <div className="text-[#a1a1aa] mt-0.5">{isAr ? 'بداية من الصفر' : 'Fresh Start'}</div>
            </div>
            <div className="bg-[#121218] rounded-lg p-3 border border-white/5">
              <div className="text-[#5fa4c7] font-extrabold text-lg flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="text-[#a1a1aa] mt-0.5">{isAr ? 'مانع الغش' : 'Anti-Cheat'}</div>
            </div>
          </div>

          {errorMsg && (
            <div className="text-xs font-bold text-[#ff8784] bg-[#ca3431]/20 border border-[#ca3431]/30 rounded-md p-2.5">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 max-w-md mx-auto">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (onOpenAuth) {
                  onOpenAuth();
                } else {
                  setBusy(true);
                  setErrorMsg(null);
                  void signInWithGoogle()
                    .catch((err) => setErrorMsg(formatFriendlyFirestoreError(err, isAr)))
                    .finally(() => setBusy(false));
                }
              }}
              className="w-full py-3.5 px-5 rounded-md chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>{isAr ? 'تسجيل الدخول / إنشاء حساب' : 'Sign In / Register'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg(null);
                try {
                  await signInWithGoogle();
                } catch (err) {
                  setErrorMsg(formatFriendlyFirestoreError(err, isAr));
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-3.5 px-5 rounded-md chess-btn-secondary text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{isAr ? 'Google سريع' : 'Quick Google'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2b. Unverified Email/Password Account Notice (firestore.rules enforces email_verified == true)
  if (!user.emailVerified) {
    return (
      <div className="w-full max-w-[640px] mx-auto px-4 py-12 pb-24">
        <div className="bg-[#0d0d12] border border-[#e6912c]/40 rounded-xl p-6 text-center space-y-4">
          <MailCheck className="w-10 h-10 text-[#f4f4f5] mx-auto" />
          <h2 className="text-xl font-extrabold text-white">
            {isAr ? 'يرجى تفعيل بريدك الإلكتروني للعب أونلاين' : 'Please verify your email to play online'}
          </h2>
          <p className="text-xs text-[#a1a1aa] leading-relaxed">
            {isAr
              ? `أرسلنا رابط التفعيل إلى ${user.email}. اضغط على الرابط ثم أعد تحديث الصفحة، أو سجّل الدخول بـ Google للبدء فوراً.`
              : `We sent a verification link to ${user.email}. Open it and refresh, or sign in with Google for instant verified access.`}
          </p>
          {verifySentMsg && (
            <div className="text-xs font-bold text-[#f4f4f5]">{verifySentMsg}</div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await resendVerificationEmail();
                  setVerifySentMsg(isAr ? 'تم إعادة إرسال رابط التفعيل!' : 'Verification email resent!');
                } catch (err) {
                  setVerifySentMsg(formatFriendlyFirestoreError(err, isAr));
                } finally {
                  setBusy(false);
                }
              }}
              className="px-4 py-2.5 rounded-md chess-btn-primary text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {isAr ? 'إعادة إرسال رابط التفعيل' : 'Resend Verification'}
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-md chess-btn-secondary text-xs font-bold cursor-pointer"
            >
              {isAr ? 'تم التفعيل · تحديث' : "Verified · Refresh"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Loading Profile
  if (loadingProfile && !playerProfile) {
    return (
      <div className="w-full max-w-[960px] mx-auto px-4 py-16 flex items-center justify-center gap-3 text-[#a1a1aa]">
        <Loader2 className="w-5 h-5 animate-spin text-[#e4e4e7]" />
        <span className="text-sm font-bold">
          {isAr ? 'جارٍ تصفير البيانات وتجهيز حسابك (100 إيلو)...' : 'Setting up your fresh 100 Elo account...'}
        </span>
      </div>
    );
  }

  // 3b. Suspended / Banned Account Lockout
  if (playerProfile?.banned) {
    return (
      <div className="w-full max-w-[600px] mx-auto px-4 py-14 pb-24">
        <div className="bg-[#111116] border border-rose-500/40 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center mx-auto text-rose-400">
            <Ban className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#f4f4f5]">
            {isAr ? 'تم إيقاف حسابك عن اللعب أونلاين' : 'Account Suspended from Online Play'}
          </h2>
          <p className="text-sm text-[#a1a1aa] leading-relaxed">
            {isAr
              ? 'تم طرد أو حظر هذا الحساب بواسطة إدارة المنصة. لا يمكنك بدء مباريات أونلاين أو إرسال تحديات حتى يتم فك الحظر.'
              : 'This account has been suspended by the platform administrator. Online play and friend challenges are disabled.'}
          </p>
        </div>
      </div>
    );
  }

  // 4. WAITING / MATCHMAKING RADAR SCREEN (NO ROOM CODES)
  if (activeGameId && activeGame && activeGame.status === 'waiting') {
    return (
      <div className="w-full max-w-[600px] mx-auto px-4 py-14 pb-24">
        <div className="bg-[#0d0d12] border border-[#e4e4e7]/35 rounded-xl p-8 text-center space-y-5 shadow-xl">
          <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-4 border-[#e4e4e7]/25 animate-ping" />
            <div className="relative w-16 h-16 rounded-full bg-[#e4e4e7]/20 border-2 border-[#e4e4e7] flex items-center justify-center">
              <Search className="w-7 h-7 text-[#e4e4e7]" />
            </div>
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-[#f4f4f5]">
              {activeGame.inviteTargetName
                ? isAr
                  ? `بانتظار قبول ${activeGame.inviteTargetName}...`
                  : `Waiting for ${activeGame.inviteTargetName}...`
                : isAr
                  ? 'جارٍ البحث عن خصم...'
                  : 'Searching for an opponent...'}
            </h2>
            <p className="text-sm text-[#a1a1aa]">
              {getTcLabel(activeGame.timeControlId, isAr)} ·{' '}
              {activeGame.isRated === false ? (
                <span className="font-extrabold text-[#ffffff]">
                  {isAr ? 'مباراة ودية (لا تغيّر الإيلو)' : 'Unrated Friendly (No Elo change)'}
                </span>
              ) : (
                <span className="font-mono font-bold text-[#e4e4e7]">Elo {activeGame.whiteElo}</span>
              )}
            </p>
            <p className="text-xs text-[#a1a1aa]">
              {activeGame.inviteTargetName
                ? isAr
                  ? 'سيبدأ اللعب مباشرة فور قبول صديقك للتحدي من صفحته.'
                  : 'The match starts automatically once your friend accepts the invite.'
                : isAr
                  ? 'بمجرد دخول أي لاعب ستبدأ المباراة تلقائياً بدون أي كود!'
                  : 'Your match starts automatically the instant another player joins.'}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await cancelMatchmakingGame(activeGame.gameId);
                setActiveGameId(null);
              } catch (err) {
                setErrorMsg(formatFriendlyFirestoreError(err, isAr));
              } finally {
                setBusy(false);
              }
            }}
            className="px-6 py-2.5 rounded-md bg-[#ca3431]/20 hover:bg-[#ca3431]/35 border border-[#ca3431]/40 text-sm font-bold text-[#ff8784] inline-flex items-center gap-2 cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
            <span>{isAr ? 'إلغاء البحث' : 'Cancel Search'}</span>
          </button>
        </div>
      </div>
    );
  }

  // 5. ACTIVE / FINISHED ONLINE GAME VIEW (NO Eval Bar, NO Hint, NO Takeback + Anti-Cheat Shield)
  if (activeGameId && activeGame) {
    const iAmWhite = user.uid === activeGame.whiteUid;
    const iAmBlack = user.uid === activeGame.blackUid;
    const myColor: 'w' | 'b' = iAmBlack ? 'b' : 'w';
    const isMyTurn = activeGame.status === 'active' && activeGame.turn === myColor;
    const myWarnings = iAmWhite ? activeGame.whiteWarnings || 0 : activeGame.blackWarnings || 0;
    const oppWarnings = iAmWhite ? activeGame.blackWarnings || 0 : activeGame.whiteWarnings || 0;

    const topIsBlack = !flipped;
    const topName = topIsBlack ? activeGame.blackName : activeGame.whiteName;
    const topElo = topIsBlack ? activeGame.blackElo : activeGame.whiteElo;
    const topTime = topIsBlack ? blackMs : whiteMs;
    const topTurn = topIsBlack ? activeGame.turn === 'b' : activeGame.turn === 'w';
    const topWarn = topIsBlack ? activeGame.blackWarnings || 0 : activeGame.whiteWarnings || 0;

    const bottomName = !topIsBlack ? activeGame.blackName : activeGame.whiteName;
    const bottomElo = !topIsBlack ? activeGame.blackElo : activeGame.whiteElo;
    const bottomTime = !topIsBlack ? blackMs : whiteMs;
    const bottomTurn = !topIsBlack ? activeGame.turn === 'b' : activeGame.turn === 'w';
    const bottomWarn = !topIsBlack ? activeGame.blackWarnings || 0 : activeGame.whiteWarnings || 0;

    const lastMoveObj =
      activeGame.lastMoveUci && activeGame.lastMoveUci.length >= 4
        ? { from: activeGame.lastMoveUci.slice(0, 2), to: activeGame.lastMoveUci.slice(2, 4) }
        : null;

    const didIWin =
      activeGame.status === 'finished' &&
      ((activeGame.result === 'white' && iAmWhite) || (activeGame.result === 'black' && iAmBlack));

    return (
      <div className="w-full max-w-[1260px] mx-auto px-3 sm:px-5 py-3 pb-24 lg:pb-8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveGameId(null)}
            className="px-3 py-1.5 rounded-md bg-[#0d0d12] hover:bg-[#16161c] text-xs font-bold text-[#e4e4e7] flex items-center gap-1.5 cursor-pointer"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{isAr ? 'العودة للأونلاين' : 'Back'}</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() =>
                onUpdateProfile((prev) => ({
                  ...prev,
                  preferences: {
                    ...prev.preferences,
                    pieceStyle: prev.preferences.pieceStyle === '3d' ? '2d' : '3d',
                  },
                }))
              }
              className={`px-2.5 py-1 rounded-md border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                profile.preferences.pieceStyle === '3d'
                  ? 'bg-[#1baca6]/20 border-[#1baca6]/50 text-[#5eead4]'
                  : 'bg-[#0d0d12] border-white/10 text-[#a1a1aa]'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>{profile.preferences.pieceStyle === '3d' ? '3D' : '2D'}</span>
            </button>

            {activeGame.status === 'active' && (iAmWhite || iAmBlack) && (
              <button
                type="button"
                onClick={() => setShowLiveAvPanel((v) => !v)}
                className={`px-2.5 py-1 rounded-md border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  showLiveAvPanel && (wantCamera || wantMic)
                    ? 'bg-[#e4e4e7]/20 border-[#e4e4e7]/45 text-[#f5d98a]'
                    : 'bg-[#0d0d12] border-white/10 text-[#a1a1aa]'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>{isAr ? 'كاميرا/مايك' : 'Cam/Mic'}</span>
              </button>
            )}

            {activeGame.isRated === false && (
              <div className="px-3 py-1 rounded-md border border-[#e4e4e7]/50 bg-[#e4e4e7]/15 text-[#ffffff] text-xs font-extrabold">
                {isAr ? 'مباراة ودية · لا تغيّر الإيلو' : 'Friendly · Unrated'}
              </div>
            )}

            {/* Fair Play / Anti-Cheat Live Badge */}
            <div
              className={`px-3 py-1 rounded-md border text-xs font-bold flex items-center gap-1.5 ${
                myWarnings > 0 || oppWarnings > 0
                  ? 'bg-[#e6912c]/15 border-[#e6912c]/45 text-[#f4f4f5]'
                  : 'bg-[#e4e4e7]/12 border-[#e4e4e7]/35 text-[#ffffff]'
              }`}
            >
              {myWarnings > 0 ? (
                <ShieldAlert className="w-3.5 h-3.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>
                {myWarnings > 0
                  ? isAr
                    ? `مانع الغش: تحذيرك ${myWarnings}/${MAX_ANTI_CHEAT_WARNINGS}`
                    : `Anti-Cheat: ${myWarnings}/${MAX_ANTI_CHEAT_WARNINGS} warnings`
                  : isAr
                  ? 'مانع الغش نشط · لعب نزيه'
                  : 'Anti-Cheat Active · Fair Play'}
              </span>
            </div>
          </div>
        </div>

        {antiCheatAlert && (
          <div className="text-xs font-bold text-[#f4f4f5] bg-[#e6912c]/15 border border-[#e6912c]/40 rounded-md p-2.5 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{antiCheatAlert}</span>
          </div>
        )}

        {errorMsg && (
          <div className="text-xs font-bold text-[#ff8784] bg-[#ca3431]/20 border border-[#ca3431]/30 rounded-md p-2.5">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Board column (strictly NO eval bar in live online play!) */}
          <div className="lg:col-span-7 max-w-[640px] mx-auto w-full space-y-2">
            <div className="flex items-center justify-between px-2 py-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-md bg-[#22201b] flex items-center justify-center font-extrabold text-white text-sm shrink-0">
                  {topName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-white truncate flex items-center gap-1.5">
                    <span>{topName}</span>
                    {topWarn > 0 && (
                      <span className="text-[10px] font-mono text-[#f4f4f5]">
                        ({topWarn}/{MAX_ANTI_CHEAT_WARNINGS})
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#a1a1aa] tabular-nums">Elo {topElo}</div>
                </div>
              </div>
              <div
                className={`px-3 py-1.5 rounded font-mono font-bold text-[15px] tabular-nums ${
                  topTurn && activeGame.status === 'active'
                    ? topTime <= 20000
                      ? 'bg-[#ca3431] text-white'
                      : 'bg-[#f2f1ed] text-[#09090d]'
                    : 'bg-[#0d0d12] text-[#a1a1aa]'
                }`}
              >
                {formatClockMs(topTime)}
              </div>
            </div>

            <ChessBoard
              fen={activeGame.fen}
              flipped={flipped}
              theme={profile.preferences.boardTheme}
              pieceStyle={profile.preferences.pieceStyle || '2d'}
              showCoords={profile.preferences.showCoords}
              showEvalBar={false}
              interactive={activeGame.status === 'active' && (iAmWhite || iAmBlack) && isMyTurn}
              playerColor={myColor}
              lastMove={lastMoveObj}
              lang={lang}
              onMove={handleBoardMove}
            />

            <div className="flex items-center justify-between px-2 py-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-md bg-[#e4e4e7]/25 border border-[#e4e4e7]/40 flex items-center justify-center font-extrabold text-[#f5d98a] text-sm shrink-0">
                  {bottomName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-white truncate flex items-center gap-1.5">
                    <span>{bottomName}</span>
                    {bottomWarn > 0 && (
                      <span className="text-[10px] font-mono text-[#f4f4f5]">
                        ({bottomWarn}/{MAX_ANTI_CHEAT_WARNINGS})
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#a1a1aa] tabular-nums">
                    Elo {bottomElo}
                    {isMyTurn ? (isAr ? ' · دورك الآن!' : ' · Your turn!') : ''}
                  </div>
                </div>
              </div>
              <div
                className={`px-3 py-1.5 rounded font-mono font-bold text-[15px] tabular-nums ${
                  bottomTurn && activeGame.status === 'active'
                    ? bottomTime <= 20000
                      ? 'bg-[#ca3431] text-white'
                      : 'bg-[#f2f1ed] text-[#09090d]'
                    : 'bg-[#0d0d12] text-[#a1a1aa]'
                }`}
              >
                {formatClockMs(bottomTime)}
              </div>
            </div>
          </div>

          {/* Right/Side panel */}
          <div className="lg:col-span-5 space-y-3">
            {activeGame.status === 'active' &&
              (iAmWhite || iAmBlack) &&
              showLiveAvPanel &&
              (wantCamera || wantMic) && (
                <OnlineVideoPanel
                  gameId={activeGame.gameId}
                  myUid={user.uid}
                  isWhite={iAmWhite}
                  opponentName={iAmWhite ? activeGame.blackName : activeGame.whiteName}
                  enableCamera={wantCamera}
                  enableMic={wantMic}
                  lang={lang}
                  onClose={() => setShowLiveAvPanel(false)}
                />
              )}

            <div className="bg-[#0d0d12] rounded-lg p-3.5 border border-white/5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <MessageSquareText className="w-4 h-4 text-[#e4e4e7]" />
                  <span>{isAr ? 'التعليق الكتابي المباشر' : 'Live Text Commentary'}</span>
                </div>
              </div>
              <div className="bg-[#09090d] rounded-md p-3 h-[112px] overflow-y-auto overscroll-contain space-y-1 border border-white/5">
                <p className="text-[13px] font-semibold text-[#f5f3ee] leading-relaxed">{commentaryText}</p>
                <p className="text-xs text-[#c4b078]">{coachText}</p>
              </div>
            </div>

            <div className="bg-[#0d0d12] rounded-lg border border-white/5 overflow-hidden">
              <div className="px-3.5 py-2 border-b border-white/5 flex items-center justify-between">
                <span className="text-sm font-extrabold text-white">{isAr ? 'سجل النقلات' : 'Moves'}</span>
                <span className="text-xs text-[#a1a1aa] tabular-nums">{getTcLabel(activeGame.timeControlId, isAr)}</span>
              </div>
              <div
                ref={moveListContainerRef}
                dir="ltr"
                className="h-[208px] overflow-y-auto overscroll-contain bg-[#0d0d12]"
              >
                {movePairs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#a1a1aa]" dir={isAr ? 'rtl' : 'ltr'}>
                    {isAr ? 'بانتظار النقلة الأولى...' : 'Waiting for first move...'}
                  </div>
                ) : (
                  movePairs.map((pair, rowIdx) => {
                    const whitePly = rowIdx * 2 + 1;
                    const blackPly = rowIdx * 2 + 2;
                    const totalPlies = activeGame.movesCount || 0;
                    const isWhiteLast = whitePly === totalPlies;
                    const isBlackLast = blackPly === totalPlies;
                    return (
                      <div
                        key={pair.num}
                        className={`grid grid-cols-[38px_1fr_1fr] items-center text-[13px] ${
                          rowIdx % 2 === 0 ? 'bg-[#14141b]' : 'bg-[#0d0d12]'
                        }`}
                      >
                        <span className="text-center text-[#8e8a84] font-semibold text-[12px] tabular-nums py-1.5 select-none">
                          {pair.num}.
                        </span>
                        <span
                          className={`flex items-center px-2 py-1 mx-0.5 my-0.5 rounded-[3px] ${
                            isWhiteLast
                              ? 'bg-[#22201b] text-white font-bold border-b-2 border-[#e4e4e7]'
                              : 'text-[#d8d5cf] font-semibold'
                          }`}
                        >
                          {pair.white ? <FigurineMove san={pair.white} active={isWhiteLast} /> : ''}
                        </span>
                        <span
                          className={`flex items-center px-2 py-1 mx-0.5 my-0.5 rounded-[3px] ${
                            isBlackLast
                              ? 'bg-[#22201b] text-white font-bold border-b-2 border-[#e4e4e7]'
                              : 'text-[#d8d5cf] font-semibold'
                          }`}
                        >
                          {pair.black ? <FigurineMove san={pair.black} active={isBlackLast} /> : ''}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 p-2 bg-[#09090d] border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="py-2 rounded hover:bg-white/5 text-xs font-bold text-[#d4d4d8] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Repeat2 className="w-4 h-4" />
                  <span>{isAr ? 'اقلب' : 'Flip'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy('pgn-link', buildShareableAnalysisUrl(activeGame.pgn || ''))}
                  disabled={!activeGame.pgn || activeGame.status === 'active'}
                  className="py-2 rounded hover:bg-white/5 disabled:opacity-35 text-xs font-bold text-[#f5d98a] flex items-center justify-center gap-1 cursor-pointer"
                >
                  {copiedId === 'pgn-link' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{isAr ? 'تحليل' : 'Link'}</span>
                </button>
                <button
                  type="button"
                  disabled={activeGame.status !== 'active' || (!iAmWhite && !iAmBlack)}
                  onClick={async () => {
                    try {
                      await resignOnlineGame(activeGame, user.uid, whiteMs, blackMs);
                    } catch (err) {
                      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
                    }
                  }}
                  className="py-2 rounded hover:bg-[#ca3431]/20 disabled:opacity-35 text-xs font-bold text-[#e06356] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Flag className="w-4 h-4" />
                  <span>{isAr ? 'استسلام' : 'Resign'}</span>
                </button>
              </div>
            </div>

            {activeGame.status === 'finished' && (
              <div className="bg-[#0d0d12] border border-[#e4e4e7]/40 rounded-lg p-4 space-y-3 text-center">
                <Trophy
                  className={`w-8 h-8 mx-auto ${
                    activeGame.result === 'draw'
                      ? 'text-[#f4f4f5]'
                      : didIWin
                      ? 'text-[#e4e4e7]'
                      : 'text-[#e06356]'
                  }`}
                />
                <div className="text-lg font-extrabold text-white">
                  {activeGame.result === 'draw'
                    ? isAr
                      ? 'تعادل!'
                      : 'Draw!'
                    : didIWin
                    ? isAr
                      ? 'مبروك، فزت بالمباراة!'
                      : 'Victory!'
                    : isAr
                    ? 'انتهت المباراة بالخسارة'
                    : 'Match Lost'}
                </div>
                <div className="text-xs text-[#a1a1aa]">
                  {activeGame.resultReason === 'Anti-cheat forfeit'
                    ? isAr
                      ? 'إنهاء تلقائي بواسطة مانع الغش'
                      : 'Automatic anti-cheat forfeit'
                    : activeGame.resultReason}
                </div>
                {activeGame.isRated === false && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[#e4e4e7]/40 bg-[#e4e4e7]/12 text-[#ffffff] text-xs font-extrabold">
                    {isAr
                      ? 'مباراة ودية — لم يتغيّر تصنيف الإيلو'
                      : 'Friendly Match — No Elo Change'}
                  </div>
                )}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowVideoModal(true)}
                    className="w-full py-2.5 rounded-md bg-[#1baca6] hover:bg-[#199e99] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
                  >
                    <Film className="w-4 h-4" />
                    <span>{isAr ? 'تصميم فيديو فانك أسطوري' : 'Create Phonk Video Edit'}</span>
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onReviewGame(activeGame.pgn || '')}
                      className="flex-1 py-2.5 rounded-md chess-btn-primary text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4" />
                      <span>{isAr ? 'مراجعة المباراة 2.0' : 'Review Game'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveGameId(null);
                        void handleFindOpponent();
                      }}
                      className="py-2.5 px-4 rounded-md chess-btn-secondary text-xs font-bold cursor-pointer"
                    >
                      {isAr ? 'خصم جديد' : 'New Opponent'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {activeGame.status === 'finished' && (
          <HighlightVideoModal
            open={showVideoModal}
            onClose={() => setShowVideoModal(false)}
            game={{
              pgn: activeGame.pgn || '',
              playerName: iAmWhite ? activeGame.whiteName : activeGame.blackName,
              playerElo: iAmWhite ? activeGame.whiteElo : activeGame.blackElo,
              opponentName: iAmWhite ? activeGame.blackName : activeGame.whiteName,
              opponentElo: iAmWhite ? activeGame.blackElo : activeGame.whiteElo,
              result:
                activeGame.result === 'draw' ? 'draw' : didIWin ? 'win' : 'loss',
              reasonLabel:
                activeGame.resultReason === 'Anti-cheat forfeit'
                  ? isAr
                    ? 'إنهاء تلقائي بواسطة مانع الغش'
                    : 'Anti-cheat forfeit'
                  : activeGame.resultReason || (isAr ? 'انتهت المباراة' : 'Game Over'),
              boardTheme: profile.preferences.boardTheme,
              flipped,
              lang,
            }}
          />
        )}
      </div>
    );
  }

  // 6. MAIN ONLINE HUB (NO ROOM CODES — ONE-CLICK MATCHMAKING + UNIQUE USERNAME + ANTI-CHEAT INFO)
  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-5">
      {/* Player Profile Strip with Unique Username Editor */}
      <div className="bg-[#0d0d12] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-lg bg-[#e4e4e7]/20 border border-[#e4e4e7]/40 flex items-center justify-center text-xl font-extrabold text-[#f5d98a] shrink-0">
              {playerProfile?.avatarLetter || '♟'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold text-white truncate">
                  {playerProfile?.username || user.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingName((v) => !v);
                    setNameStatus(null);
                  }}
                  className="px-2 py-0.5 rounded bg-[#121218] hover:bg-[#16161c] text-[11px] font-bold text-[#a1a1aa] flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>{isAr ? 'تغيير الاسم' : 'Rename'}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#a1a1aa] mt-0.5 tabular-nums">
                <span>{isAr ? `سريع ${playerProfile?.eloRapid ?? 100}` : `Rapid ${playerProfile?.eloRapid ?? 100}`}</span>
                <span>·</span>
                <span>{isAr ? `بليتز ${playerProfile?.eloBlitz ?? 100}` : `Blitz ${playerProfile?.eloBlitz ?? 100}`}</span>
                <span>·</span>
                <span>{isAr ? `بوليت ${playerProfile?.eloBullet ?? 100}` : `Bullet ${playerProfile?.eloBullet ?? 100}`}</span>
                <span>·</span>
                <span className="text-[#e4e4e7] font-bold">
                  {playerProfile?.wins ?? 0}W / {playerProfile?.draws ?? 0}D / {playerProfile?.losses ?? 0}L
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#f4f4f5] font-bold">
            <ShieldCheck className="w-4 h-4" />
            <span>{isAr ? 'مانع الغش مفعّل' : 'Fair Play Protected'}</span>
          </div>
        </div>

        {/* Inline Unique Username Editor + Conditions */}
        {editingName && (
          <div className="bg-[#09090d] border border-white/10 rounded-lg p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={nameDraft}
                maxLength={MAX_USERNAME_LEN}
                onChange={(e) => {
                  setNameDraft(e.target.value);
                  setNameStatus(null);
                }}
                placeholder={isAr ? 'اكتب اسماً فريداً...' : 'Enter unique username...'}
                className="flex-1 min-w-[180px] bg-[#121218] border border-white/15 focus:border-[#e4e4e7] rounded-md px-3 py-2 text-sm font-bold text-white focus:outline-none"
              />
              <button
                type="button"
                disabled={checkingName || !liveValidation.valid}
                onClick={() => void handleCheckName()}
                className="px-3 py-2 rounded-md chess-btn-secondary text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                {checkingName ? (isAr ? 'يفحص...' : 'Checking...') : isAr ? 'تحقق من التوفر' : 'Check'}
              </button>
              <button
                type="button"
                disabled={busy || !liveValidation.valid}
                onClick={() => void handleSaveUsername()}
                className="px-4 py-2 rounded-md chess-btn-primary text-xs font-extrabold cursor-pointer disabled:opacity-45"
              >
                {isAr ? 'حفظ الاسم' : 'Save'}
              </button>
            </div>

            <div className="text-[11px] text-[#a1a1aa] leading-relaxed">
              {isAr
                ? `الشروط: من ${MIN_USERNAME_LEN} إلى ${MAX_USERNAME_LEN} حرفاً، حروف عربية أو إنجليزية وأرقام و(_) فقط بدون مسافات، يحتوي حرفاً واحداً على الأقل، غير مأخوذ من لاعب آخر، وغير محجوز.`
                : `Rules: ${MIN_USERNAME_LEN}-${MAX_USERNAME_LEN} chars, Arabic/English letters, numbers & (_) only, no spaces, at least 1 letter, unique & non-reserved.`}
            </div>

            {!liveValidation.valid && nameDraft.length > 0 && (
              <div className="text-xs font-bold text-[#ff8784]">
                {isAr ? liveValidation.errorAr : liveValidation.errorEn}
              </div>
            )}
            {nameStatus && (
              <div className={`text-xs font-bold ${nameStatus.ok ? 'text-[#f4f4f5]' : 'text-[#ff8784]'}`}>
                {nameStatus.msg}
              </div>
            )}
          </div>
        )}
      </div>

      {notice && (
        <div className="text-xs font-bold text-[#f4f4f5] bg-[#e4e4e7]/15 border border-[#e4e4e7]/30 rounded-md p-2.5">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="text-xs font-bold text-[#ff8784] bg-[#ca3431]/20 border border-[#ca3431]/30 rounded-md p-2.5">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          {/* Live Incoming Friend Challenges */}
          {incomingChallenges.length > 0 && (
            <div className="bg-gradient-to-l from-[#1c170c] to-[#101015] border border-[#e4e4e7]/50 rounded-2xl p-4 space-y-3 shadow-lg">
              <div className="text-sm font-black text-[#ffffff] flex items-center gap-2">
                <UserPlus className="w-4 h-4" />
                <span>
                  {isAr
                    ? `تحديات ودية واردة (${incomingChallenges.length})`
                    : `Incoming Friendly Challenges (${incomingChallenges.length})`}
                </span>
              </div>
              <div className="space-y-2">
                {incomingChallenges.map((ch) => (
                  <div
                    key={ch.gameId}
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#0b0b0f] p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-black text-[#f4f4f5] truncate">
                        {ch.whiteName}{' '}
                        <span className="text-[11px] font-bold text-[#e4e4e7]">
                          ({isAr ? 'ودي · بدون إيلو' : 'Unrated'})
                        </span>
                      </div>
                      <div className="text-xs text-[#a1a1aa]">
                        {getTcLabel(ch.timeControlId, isAr)} · Elo {ch.whiteElo}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAcceptChallenge(ch.gameId)}
                        className="chess-btn-primary px-3.5 py-1.5 rounded-lg text-xs font-black cursor-pointer"
                      >
                        {isAr ? 'قبول اللعب' : 'Accept'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeclineChallenge(ch.gameId)}
                        className="px-3 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/12 text-xs font-bold text-rose-300 cursor-pointer"
                      >
                        {isAr ? 'رفض' : 'Decline'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Challenge a Friend by Username (Unrated — NO Elo change) */}
          <div className="bg-[#111116] border border-[#e4e4e7]/30 rounded-2xl p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-[#f4f4f5] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#e4e4e7]" />
                <span>{isAr ? 'العب مع صديق عبر اليوزر' : 'Play a Friend by Username'}</span>
              </h2>
              <span className="rounded-md border border-[#e4e4e7]/40 bg-[#e4e4e7]/12 px-2 py-0.5 text-[10px] font-black text-[#ffffff]">
                {isAr ? 'لا يرفع الإيلو' : 'No Elo Change'}
              </span>
            </div>
            <p className="text-xs text-[#a1a1aa]">
              {isAr
                ? 'ابحث عن اسم مستخدم صديقك الدقيق وأرسل له تحدياً ودياً لا يؤثر على تصنيف الإيلو.'
                : 'Search your friend’s exact username and send a private friendly match (strictly unrated).'}
            </p>
            <form onSubmit={(e) => void handleSearchFriend(e)} className="flex gap-2">
              <input
                type="text"
                value={friendQuery}
                onChange={(e) => {
                  setFriendQuery(e.target.value);
                  setFriendError(null);
                }}
                placeholder={isAr ? 'اكتب يوزر صديقك...' : "Friend's exact username..."}
                className="flex-1 rounded-xl border border-white/10 bg-[#09090d] px-3.5 py-2.5 text-sm text-[#f4f4f5] placeholder:text-[#6b675f] focus:border-[#e4e4e7]/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={friendSearching || friendQuery.trim().length < 2}
                className="chess-btn-secondary px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {friendSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>{isAr ? 'بحث' : 'Search'}</span>
              </button>
            </form>

            {friendError && (
              <div className="text-xs font-bold text-rose-300 bg-rose-500/12 border border-rose-500/30 rounded-xl px-3 py-2">
                {friendError}
              </div>
            )}

            {friendResult && (() => {
              const c = getCountryByCode(friendResult.countryCode);
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e4e4e7]/40 bg-[#171510] p-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full border border-[#e4e4e7]/45 bg-[#09090c] flex items-center justify-center font-black text-[#ffffff]">
                      {friendResult.username.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-black text-[#f4f4f5] truncate">
                        <span>{friendResult.username}</span>
                        <span>{c.flag}</span>
                      </div>
                      <div className="text-[11px] text-[#a1a1aa] tabular-nums">
                        Rapid {friendResult.eloRapid} · Blitz {friendResult.eloBlitz}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSendFriendChallenge(friendResult)}
                    className="chess-btn-primary px-4 py-2 rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {isAr ? `تحدي ودي (${selectedTc.labelAr})` : `Challenge (${selectedTc.labelEn})`}
                  </button>
                </div>
              );
            })()}
          </div>
          {/* One-Click Auto Matchmaking Card */}
          <div className="bg-[#0d0d12] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Swords className="w-5 h-5 text-[#e4e4e7]" />
                <span>{isAr ? 'مباراة أونلاين سريعة' : 'Quick Online Match'}</span>
              </h2>
              <span className="text-xs text-[#a1a1aa] tabular-nums">
                {waitingCount > 0
                  ? isAr
                    ? `${waitingCount} يبحث الآن`
                    : `${waitingCount} searching`
                  : isAr
                  ? 'جاهز للمطابقة'
                  : 'Ready to match'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TIME_CONTROLS.map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  onClick={() => setSelectedTc(tc)}
                  className={`py-2.5 px-3 rounded-md text-xs font-bold border cursor-pointer transition-colors ${
                    selectedTc.id === tc.id
                      ? 'bg-[#16161c] border-[#e4e4e7] text-white'
                      : 'bg-[#121218] border-transparent text-[#a1a1aa] hover:bg-[#16161c]'
                  }`}
                >
                  {isAr ? tc.labelAr : tc.labelEn}
                </button>
              ))}
            </div>

            {/* Pre-Game Optional Camera & Microphone Opt-In (both OFF by default) */}
            <div className="bg-[#09090d] rounded-lg p-3 border border-white/10 space-y-2">
              <div className="text-[11px] font-bold text-[#a1a1aa]">
                {isAr
                  ? 'خيارات التواصل المباشر قبل اللعب (اختياري):'
                  : 'Optional Live Video & Voice before matching:'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWantCamera((v) => !v);
                    setShowLiveAvPanel(true);
                  }}
                  className={`py-2 px-3 rounded-md text-xs font-bold border flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    wantCamera
                      ? 'bg-[#e4e4e7]/20 border-[#e4e4e7]/55 text-[#f5d98a]'
                      : 'bg-[#121218] border-white/10 text-[#a1a1aa] hover:bg-[#16161c]'
                  }`}
                >
                  {wantCamera ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                  <span>
                    {isAr
                      ? wantCamera
                        ? 'الكاميرا: مفعّلة'
                        : 'فتح الكاميرا'
                      : wantCamera
                      ? 'Camera: ON'
                      : 'Enable Camera'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWantMic((v) => !v);
                    setShowLiveAvPanel(true);
                  }}
                  className={`py-2 px-3 rounded-md text-xs font-bold border flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    wantMic
                      ? 'bg-[#e4e4e7]/20 border-[#e4e4e7]/55 text-[#f5d98a]'
                      : 'bg-[#121218] border-white/10 text-[#a1a1aa] hover:bg-[#16161c]'
                  }`}
                >
                  {wantMic ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                  <span>
                    {isAr
                      ? wantMic
                        ? 'المايك: مفعّل'
                        : 'فتح المايك'
                      : wantMic
                      ? 'Mic: ON'
                      : 'Enable Mic'}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={busy || !playerProfile}
              onClick={() => void handleFindOpponent()}
              className="w-full py-4 px-5 rounded-md chess-btn-primary text-[17px] font-extrabold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
              <span>{isAr ? 'ابحث عن خصم الآن' : 'Find Opponent Now'}</span>
            </button>

            <div className="bg-[#09090d] rounded-lg p-3.5 border border-white/5 space-y-1.5 text-xs text-[#a1a1aa]">
              <div className="font-extrabold text-[#f4f4f5] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>{isAr ? 'قواعد مانع الغش والنزاهة:' : 'Anti-Cheat & Fair Play Rules:'}</span>
              </div>
              <p className="leading-relaxed">
                {isAr
                  ? '• شريط التقييم، التلميحات، والتراجع معطّلة تماماً في اللعب الأونلاين.'
                  : '• Eval bar, engine hints, and takebacks are completely disabled online.'}
              </p>
              <p className="leading-relaxed">
                {isAr
                  ? `• مغادرة صفحة المباراة تُسجّل تحذيراً تلقائياً (الخسارة التلقائية عند ${MAX_ANTI_CHEAT_WARNINGS} تحذيرات).`
                  : `• Tab switching triggers warnings (auto-forfeit at ${MAX_ANTI_CHEAT_WARNINGS} warnings).`}
              </p>
              <p className="leading-relaxed">
                {isAr
                  ? '• جميع النقلات والأدوار محقّقة برمجياً وعلى الخادم لمنع التلاعب.'
                  : '• All moves and turns are validated strictly against tampering.'}
              </p>
            </div>
          </div>

          {/* My Active / Recent Online Matches */}
          {myGames.length > 0 && (
            <div className="bg-[#0d0d12] border border-white/5 rounded-lg p-4 space-y-2.5">
              <h2 className="text-base font-extrabold text-white">
                {isAr ? 'مبارياتك الأونلاين' : 'Your Online Matches'}
              </h2>
              <div className="divide-y divide-white/5">
                {myGames.slice(0, 8).map((g) => {
                  const iAmWhite = g.whiteUid === user.uid;
                  const oppName = iAmWhite ? g.blackName || (isAr ? 'جارٍ البحث...' : 'Searching...') : g.whiteName;
                  return (
                    <div key={g.gameId} className="py-2 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {isAr ? `ضد ${oppName}` : `vs ${oppName}`}
                        </div>
                        <div className="text-xs text-[#a1a1aa]">
                          {g.status === 'active'
                            ? isAr
                              ? 'مباراة جارية'
                              : 'Active'
                            : g.status === 'waiting'
                            ? isAr
                              ? 'في قائمة البحث'
                              : 'Searching'
                            : g.result === 'draw'
                            ? isAr
                              ? 'تعادل'
                              : 'Draw'
                            : (g.result === 'white' && iAmWhite) || (g.result === 'black' && !iAmWhite)
                            ? isAr
                              ? 'فوز'
                              : 'Win'
                            : isAr
                            ? 'خسارة'
                            : 'Loss'}
                          {' · '}
                          {g.movesCount} {isAr ? 'نقلة' : 'plies'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveGameId(g.gameId)}
                        className="px-3 py-1.5 rounded bg-[#121218] hover:bg-[#16161c] text-xs font-bold text-[#e4e4e7] cursor-pointer"
                      >
                        {isAr ? 'دخول' : 'Open'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Current Player's Own Official Online Record (no other players listed) */}
        <div className="lg:col-span-5 bg-[#0d0d12] border border-white/5 rounded-lg p-4 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#f4f4f5]" />
              <span>{isAr ? 'إحصائياتك الرسمية' : 'Your Official Stats'}</span>
            </h2>
            <span className="text-[11px] font-bold text-[#e4e4e7]">
              {isAr ? 'خاص بك' : 'Private'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 tabular-nums">
            <div className="bg-[#121218] rounded-md p-2.5 text-center border border-white/5">
              <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'سريع' : 'Rapid'}</div>
              <div className="text-lg font-mono font-extrabold text-[#e4e4e7]">
                {playerProfile?.eloRapid ?? STARTING_ELO}
              </div>
            </div>
            <div className="bg-[#121218] rounded-md p-2.5 text-center border border-white/5">
              <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'بليتز' : 'Blitz'}</div>
              <div className="text-lg font-mono font-extrabold text-[#f4f4f5]">
                {playerProfile?.eloBlitz ?? STARTING_ELO}
              </div>
            </div>
            <div className="bg-[#121218] rounded-md p-2.5 text-center border border-white/5">
              <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'بوليت' : 'Bullet'}</div>
              <div className="text-lg font-mono font-extrabold text-[#e06356]">
                {playerProfile?.eloBullet ?? STARTING_ELO}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center bg-[#09090d] rounded-md p-3 border border-white/5 tabular-nums">
            <div>
              <div className="text-lg font-mono font-extrabold text-[#e4e4e7]">
                {playerProfile?.wins ?? 0}
              </div>
              <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'فوز' : 'Wins'}</div>
            </div>
            <div>
              <div className="text-lg font-mono font-extrabold text-[#d9c382]">
                {playerProfile?.draws ?? 0}
              </div>
              <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'تعادل' : 'Draws'}</div>
            </div>
            <div>
              <div className="text-lg font-mono font-extrabold text-[#e06356]">
                {playerProfile?.losses ?? 0}
              </div>
              <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'خسارة' : 'Losses'}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
