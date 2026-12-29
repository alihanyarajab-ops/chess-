export type Language = 'ar' | 'en';

export type NavTab =
  | 'home'
  | 'online'
  | 'tournaments'
  | 'play'
  | 'local'
  | 'puzzles'
  | 'learn'
  | 'presentations'
  | 'openings'
  | 'vision'
  | 'bots'
  | 'review'
  | 'legends'
  | 'chat'
  | 'profile'
  | 'admin';

export type BoardTheme = 'green' | 'wood' | 'slate' | 'vice' | 'marble' | 'emerald';

export type SoundPack = 'wood' | 'glass' | 'arcade' | 'marble';

export type RatingCategory = 'bullet' | 'blitz' | 'rapid' | 'puzzles';

export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export interface TimeControl {
  id: string;
  labelAr: string;
  labelEn: string;
  initialSeconds: number;
  incrementSeconds: number;
  category: Exclude<RatingCategory, 'puzzles'>;
}

export interface BotProfile {
  id: string;
  nameAr: string;
  nameEn: string;
  titleAr: string;
  titleEn: string;
  elo: number;
  category: 'arab' | 'legend' | 'engine';
  avatarUrl?: string;
  initials: string;
  accentHex: string;
  voiceIdAr: string;
  voiceIdEn: string;
  bioAr: string;
  bioEn: string;
  styleTagAr: string;
  styleTagEn: string;
  greetingAr: string;
  greetingEn: string;
  depth: number;
  skillLevel: number;
  randomness: number;
}

export interface MoveRecord {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  uci: string;
  piece: string;
  captured?: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
  evalCp: number; // White-perspective centipawns
  mateIn: number | null; // White-perspective mate in N
  classification?: MoveClassification;
  bestMoveUci?: string;
  bestMoveSan?: string;
  pvLine?: string[]; // SAN sequence of recommended follow-up
  commentAr?: string;
  commentEn?: string;
  coachAr?: string;
  coachEn?: string;
  openingName?: string;
  cpLoss?: number;
}

export interface SavedGame {
  id: string;
  date: string;
  opponentId: string;
  opponentNameAr: string;
  opponentNameEn: string;
  opponentElo: number;
  playerColor: 'w' | 'b';
  result: 'win' | 'loss' | 'draw';
  resultReason: string;
  timeControlId: string;
  category: Exclude<RatingCategory, 'puzzles'>;
  ratingChange: number;
  pgn: string;
  fen: string;
  movesCount: number;
  accuracyWhite?: number;
  accuracyBlack?: number;
  openingAr?: string;
  openingEn?: string;
}

export interface UserProfile {
  username: string;
  avatarUrl?: string;
  countryCode: string;
  streakDays: number;
  lastActiveDate: string;
  ratings: Record<RatingCategory, number>;
  stats: {
    wins: number;
    losses: number;
    draws: number;
    puzzlesSolved: number;
    puzzleRushBest: number;
    lessonsCompleted: string[];
  };
  preferences: {
    lang: Language;
    boardTheme: BoardTheme;
    soundEnabled: boolean;
    voiceEnabled: boolean;
    commentaryStyle: 'derradji' | 'coach' | 'classic';
    selectedVoiceAr: string;
    selectedVoiceEn: string;
    showCoords: boolean;
    showEvalBar: boolean;
    pieceStyle?: '2d' | '3d';
    voiceMode?: 'recorded' | 'studio_live';
    soundPack?: SoundPack;
    themeMode?: 'dark' | 'light';
  };
}

export interface TacticalPuzzle {
  id: string;
  titleAr: string;
  titleEn: string;
  themeAr: string;
  themeEn: string;
  rating: number;
  fen: string;
  moves: string[]; // UCI sequence: player starts first (after optional setupMove)
  setupMove?: string; // Optional UCI move played automatically when puzzle loads
  hintAr: string;
  hintEn: string;
  explanationAr: string;
  explanationEn: string;
}

export interface InteractiveLesson {
  id: string;
  categoryAr: string;
  categoryEn: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  difficultyAr: string;
  difficultyEn: string;
  fen: string;
  goalAr: string;
  goalEn: string;
  expectedMoveUci: string;
  followUpMoves?: string[];
  hintArrow: [string, string];
  lessonNotesAr: string;
  lessonNotesEn: string;
  successMessageAr: string;
  successMessageEn: string;
}

export interface EngineEvalResult {
  cp: number; // From white's perspective
  mate: number | null; // From white's perspective
  wdl?: [number, number, number]; // Optional Stockfish 19 Win/Draw/Loss permille (White perspective)
  bestMoveUci: string | null;
  pv: string[];
  depth: number;
  source: 'stockfish' | 'minimax';
  lines?: Array<{
    multipv: number;
    cp: number;
    mate: number | null;
    wdl?: [number, number, number];
    pv: string[];
  }>;
}

export type RecordedClipCategory =
  | 'welcome'
  | 'brilliant'
  | 'great'
  | 'best'
  | 'book'
  | 'checkmate'
  | 'check_capture'
  | 'check'
  | 'castle'
  | 'fork'
  | 'capture'
  | 'passed_pawn'
  | 'normal'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'draw';

export interface CommentaryPayload {
  textAr: string;
  textEn: string;
  coachAr: string;
  coachEn: string;
  excitement: 'calm' | 'tense' | 'excited' | 'legendary';
  source: 'recorded';
  clipCategory: RecordedClipCategory;
}

export interface GameReviewSummary {
  moves: MoveRecord[];
  accuracyWhite: number;
  accuracyBlack: number;
  estimatedEloWhite: number;
  estimatedEloBlack: number;
  countsWhite: Record<MoveClassification, number>;
  countsBlack: Record<MoveClassification, number>;
  openingAr: string;
  openingEn: string;
  summaryAr: string;
  summaryEn: string;
}

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
}
