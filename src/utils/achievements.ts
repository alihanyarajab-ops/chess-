import { SavedGame, UserProfile } from '../types/chess';

export interface PlayerLevelInfo {
  xp: number;
  level: number;
  levelXpStart: number;
  levelXpEnd: number;
  progressPct: number;
  titleAr: string;
  titleEn: string;
  accentHex: string;
}

export interface AchievementBadge {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  icon: 'trophy' | 'puzzle' | 'flame' | 'sword' | 'crown' | 'book' | 'zap' | 'star' | 'shield';
  colorHex: string;
  current: number;
  target: number;
  unlocked: boolean;
}

const RANK_TITLES: Array<{ minLevel: number; titleAr: string; titleEn: string; accentHex: string }> = [
  { minLevel: 1, titleAr: 'مبتدئ', titleEn: 'Beginner', accentHex: '#a8a49e' },
  { minLevel: 3, titleAr: 'لاعب واعد', titleEn: 'Rising Player', accentHex: '#81b64c' },
  { minLevel: 6, titleAr: 'تكتيكي', titleEn: 'Tactician', accentHex: '#5fa4c7' },
  { minLevel: 10, titleAr: 'منافس قوي', titleEn: 'Contender', accentHex: '#e6912c' },
  { minLevel: 15, titleAr: 'مرشح أستاذ', titleEn: 'Candidate Master', accentHex: '#1baca6' },
  { minLevel: 22, titleAr: 'أستاذ دولي', titleEn: 'International Master', accentHex: '#f7c045' },
  { minLevel: 30, titleAr: 'أسطورة العرب', titleEn: 'ArabChess Legend', accentHex: '#c084fc' },
];

export function computePlayerLevel(
  profile: UserProfile,
  games: SavedGame[],
  tournamentsJoined = 0
): PlayerLevelInfo {
  const xp = Math.max(
    0,
    profile.stats.wins * 45 +
      profile.stats.draws * 15 +
      profile.stats.losses * 5 +
      profile.stats.puzzlesSolved * 12 +
      profile.stats.puzzleRushBest * 18 +
      profile.stats.lessonsCompleted.length * 40 +
      profile.streakDays * 20 +
      games.length * 10 +
      tournamentsJoined * 60
  );

  // Smooth progressive curve: each level needs 120 + (level-1)*60 XP
  let level = 1;
  let threshold = 120;
  let start = 0;
  while (xp >= start + threshold && level < 99) {
    start += threshold;
    level += 1;
    threshold = 120 + (level - 1) * 60;
  }

  const progressPct = Math.min(100, Math.round(((xp - start) / threshold) * 100));
  let rank = RANK_TITLES[0];
  for (const r of RANK_TITLES) {
    if (level >= r.minLevel) rank = r;
  }

  return {
    xp,
    level,
    levelXpStart: start,
    levelXpEnd: start + threshold,
    progressPct,
    titleAr: rank.titleAr,
    titleEn: rank.titleEn,
    accentHex: rank.accentHex,
  };
}

export function computeAchievements(
  profile: UserProfile,
  games: SavedGame[],
  tournamentsJoined = 0
): AchievementBadge[] {
  const wins = Math.max(profile.stats.wins, games.filter((g) => g.result === 'win').length);
  const totalGames = Math.max(
    profile.stats.wins + profile.stats.losses + profile.stats.draws,
    games.length
  );
  const bestElo = Math.max(profile.ratings.rapid, profile.ratings.blitz, profile.ratings.bullet);
  const solved = profile.stats.puzzlesSolved;
  const rushBest = profile.stats.puzzleRushBest;
  const lessons = profile.stats.lessonsCompleted.length;
  const streak = profile.streakDays;

  const list: Array<Omit<AchievementBadge, 'unlocked'>> = [
    {
      id: 'first_win',
      titleAr: 'أول انتصار',
      titleEn: 'First Victory',
      descAr: 'حقق فوزك الأول على الرقعة',
      descEn: 'Win your first chess match',
      icon: 'sword',
      colorHex: '#81b64c',
      current: Math.min(1, wins),
      target: 1,
    },
    {
      id: 'puzzle_hunter',
      titleAr: 'صائد الألغاز',
      titleEn: 'Puzzle Hunter',
      descAr: 'حل 10 ألغاز تكتيكية بنجاح',
      descEn: 'Solve 10 tactical puzzles',
      icon: 'puzzle',
      colorHex: '#e6912c',
      current: Math.min(10, solved),
      target: 10,
    },
    {
      id: 'puzzle_master',
      titleAr: 'عقل تكتيكي خارق',
      titleEn: 'Tactics Virtuoso',
      descAr: 'حل 50 لغزاً من بنك المليار لغز',
      descEn: 'Solve 50 puzzles from the 1B bank',
      icon: 'crown',
      colorHex: '#f7c045',
      current: Math.min(50, solved),
      target: 50,
    },
    {
      id: 'rush_sprinter',
      titleAr: 'برق السباق',
      titleEn: 'Rush Sprinter',
      descAr: 'سجّل 8 نقاط في سباق 3 دقائق',
      descEn: 'Score 8 in 3-minute Puzzle Rush',
      icon: 'zap',
      colorHex: '#fbbf24',
      current: Math.min(8, rushBest),
      target: 8,
    },
    {
      id: 'streak_keeper',
      titleAr: 'شعلة الاستمرارية',
      titleEn: 'Daily Flame',
      descAr: 'حافظ على سلسلة لعب 3 أيام',
      descEn: 'Reach a 3-day active streak',
      icon: 'flame',
      colorHex: '#f97316',
      current: Math.min(3, streak),
      target: 3,
    },
    {
      id: 'scholar',
      titleAr: 'تلميذ الأستاذ',
      titleEn: 'Chess Scholar',
      descAr: 'أكمل 3 دروس تفاعلية',
      descEn: 'Complete 3 interactive lessons',
      icon: 'book',
      colorHex: '#5fa4c7',
      current: Math.min(3, lessons),
      target: 3,
    },
    {
      id: 'tournament_player',
      titleAr: 'نجم البطولات',
      titleEn: 'Arena Challenger',
      descAr: 'انضم إلى أو أنشئ بطولة حية',
      descEn: 'Join or create a live tournament',
      icon: 'trophy',
      colorHex: '#1baca6',
      current: Math.min(1, tournamentsJoined),
      target: 1,
    },
    {
      id: 'veteran_10',
      titleAr: 'محارب الرقعة',
      titleEn: 'Board Veteran',
      descAr: 'العب 10 مباريات مكتملة',
      descEn: 'Play 10 completed games',
      icon: 'shield',
      colorHex: '#94a3b8',
      current: Math.min(10, totalGames),
      target: 10,
    },
    {
      id: 'elo_1000',
      titleAr: 'نادي الألف',
      titleEn: '1000 Elo Club',
      descAr: 'ارفع أي تصنيف إلى 1000 نقطة',
      descEn: 'Reach 1000 Elo in any mode',
      icon: 'star',
      colorHex: '#c084fc',
      current: Math.min(1000, bestElo),
      target: 1000,
    },
  ];

  return list.map((item) => ({
    ...item,
    unlocked: item.current >= item.target,
  }));
}
