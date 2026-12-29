import { SavedGame, UserProfile } from '../types/chess';

const PROFILE_KEY = 'arabchess_profile_v4';
const GAMES_KEY = 'arabchess_games_v3';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDefaultProfile(): UserProfile {
  return {
    username: 'لاعب_جديد',
    countryCode: 'SA',
    streakDays: 0,
    lastActiveDate: todayIso(),
    ratings: {
      bullet: 100,
      blitz: 100,
      rapid: 100,
      puzzles: 100,
    },
    stats: {
      wins: 0,
      losses: 0,
      draws: 0,
      puzzlesSolved: 0,
      puzzleRushBest: 0,
      lessonsCompleted: [],
    },
    preferences: {
      lang: 'ar',
      boardTheme: 'green',
      soundEnabled: true,
      voiceEnabled: false,
      commentaryStyle: 'derradji',
      selectedVoiceAr: 'ar-derradji-legend',
      selectedVoiceEn: 'en-US-AndrewNeural',
      showCoords: true,
      showEvalBar: true,
      pieceStyle: '2d',
      voiceMode: 'studio_live',
      themeMode: 'dark',
    },
  };
}

export function getSeedGames(): SavedGame[] {
  return [];
}

// Modular persistence adapter — swap implementation for Firebase Realtime DB when desired
export interface ChessStorageAdapter {
  loadProfile(): UserProfile;
  saveProfile(profile: UserProfile): void;
  loadGames(): SavedGame[];
  saveGames(games: SavedGame[]): void;
  resetAll(): void;
}

export const localChessStorage: ChessStorageAdapter = {
  loadProfile(): UserProfile {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return getDefaultProfile();
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      const def = getDefaultProfile();
      const rawRatings = { ...def.ratings, ...(parsed.ratings || {}) };
      const merged: UserProfile = {
        ...def,
        ...parsed,
        ratings: {
          bullet: Math.max(100, rawRatings.bullet),
          blitz: Math.max(100, rawRatings.blitz),
          rapid: Math.max(100, rawRatings.rapid),
          puzzles: Math.max(100, rawRatings.puzzles),
        },
        stats: { ...def.stats, ...(parsed.stats || {}) },
        preferences: { ...def.preferences, ...(parsed.preferences || {}) },
      };

      const today = todayIso();
      if (merged.lastActiveDate !== today) {
        const prev = new Date(merged.lastActiveDate);
        const now = new Date(today);
        const diffDays = Math.round((now.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
          merged.streakDays = (merged.streakDays || 0) + 1;
        } else if (diffDays > 1) {
          merged.streakDays = 1;
        }
        merged.lastActiveDate = today;
        localStorage.setItem(PROFILE_KEY, JSON.stringify(merged));
      }
      return merged;
    } catch {
      return getDefaultProfile();
    }
  },
  saveProfile(profile: UserProfile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota errors
    }
  },
  loadGames(): SavedGame[] {
    try {
      const raw = localStorage.getItem(GAMES_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  saveGames(games: SavedGame[]) {
    try {
      localStorage.setItem(GAMES_KEY, JSON.stringify(games.slice(0, 60)));
    } catch {
      // Ignore quota errors
    }
  },
  resetAll() {
    try {
      localStorage.removeItem(PROFILE_KEY);
      localStorage.removeItem(GAMES_KEY);
    } catch {
      // Ignore
    }
  },
};

/**
 * Accurate FIDE-standard dynamic K-factor:
 * - K = 40: Provisional / developing players (< 30 games)
 * - K = 20: Established club & intermediate players (rating < 2400)
 * - K = 10: Masters / Grandmasters (rating >= 2400)
 */
export function getFideKFactor(playerElo: number, gamesPlayed = 30): number {
  if (gamesPlayed < 30) return 40;
  if (playerElo >= 2400) return 10;
  return 20;
}

/**
 * Standard Elo logistic expected score (0 to 1).
 * Rating difference is clamped to [-800, 800] per practical online chess rules.
 */
export function calculateExpectedScore(playerElo: number, opponentElo: number): number {
  const diff = Math.max(-800, Math.min(800, opponentElo - playerElo));
  return 1 / (1 + Math.pow(10, diff / 400));
}

/**
 * Accurate Elo rating change using dynamic FIDE K-factor and exact expected score.
 * Guarantees a rating floor of 100 when applied.
 */
export function calculateEloDelta(
  playerElo: number,
  opponentElo: number,
  score: 0 | 0.5 | 1,
  gamesPlayed = 0,
  kOverride?: number
): number {
  const safePlayer = Math.max(100, Math.round(playerElo));
  const safeOpponent = Math.max(100, Math.round(opponentElo));
  const k = kOverride ?? getFideKFactor(safePlayer, gamesPlayed);
  const expected = calculateExpectedScore(safePlayer, safeOpponent);
  const rawDelta = Math.round(k * (score - expected));

  // Prevent dropping below the 100 Elo platform floor
  if (safePlayer + rawDelta < 100) {
    return 100 - safePlayer;
  }
  return rawDelta;
}
