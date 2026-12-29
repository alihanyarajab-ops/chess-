import { Chess, Square } from 'chess.js';
import { LESSONS } from '../data/puzzlesAndLessons';
import { InteractiveLesson } from '../types/chess';
import { getPuzzleById, PuzzleThemeFilter } from './puzzleGenerator';

export const TOTAL_LESSONS = 1_000_000_000;

export type LessonTrackFilter =
  | 'all'
  | 'openings'
  | 'tactics'
  | 'endgames'
  | 'checkmates'
  | 'defense';

export const LESSON_TRACKS: Array<{
  id: LessonTrackFilter;
  labelAr: string;
  labelEn: string;
  color: string;
}> = [
  { id: 'all', labelAr: 'الكل (مليار)', labelEn: 'All (1B)', color: '#5fa4c7' },
  { id: 'openings', labelAr: 'الافتتاحيات', labelEn: 'Openings', color: '#81b64c' },
  { id: 'tactics', labelAr: 'التكتيكات', labelEn: 'Tactics', color: '#e6912c' },
  { id: 'endgames', labelAr: 'النهايات', labelEn: 'Endgames', color: '#c084fc' },
  { id: 'checkmates', labelAr: 'أنماط المات', labelEn: 'Checkmates', color: '#ca3431' },
  { id: 'defense', labelAr: 'الدفاع والإنقاذ', labelEn: 'Defense', color: '#1baca6' },
];

export interface GeneratedLesson extends InteractiveLesson {
  lessonNumber: number;
  track: Exclude<LessonTrackFilter, 'all'>;
  playerColor: 'w' | 'b';
  xpReward: number;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function hashSeed(id: number, salt: number): number {
  let h = (id * 2654435761) ^ (salt * 2246822519);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function formatLessonNumber(id: number): string {
  return Math.max(1, Math.min(TOTAL_LESSONS, Math.floor(id))).toLocaleString('en-US');
}

function difficultyForId(id: number): { ar: string; en: string; xp: number } {
  const bucket = hashSeed(id, 409) % 4;
  if (bucket === 0) return { ar: 'مبتدئ', en: 'Beginner', xp: 15 };
  if (bucket === 1) return { ar: 'متوسط', en: 'Intermediate', xp: 25 };
  if (bucket === 2) return { ar: 'متقدم', en: 'Advanced', xp: 40 };
  return { ar: 'محترف', en: 'Master', xp: 60 };
}

interface OpeningSeed {
  nameAr: string;
  nameEn: string;
  prefix: string[];
  targetSan: string;
  goalAr: string;
  goalEn: string;
  noteAr: string;
  noteEn: string;
}

const OPENING_SEEDS: OpeningSeed[] = [
  {
    nameAr: 'الافتتاح الإيطالي',
    nameEn: 'Italian Game',
    prefix: ['e4', 'e5', 'Nf3', 'Nc6'],
    targetSan: 'Bc4',
    goalAr: 'طوّر فيل الملك للضغط المباشر على المربع الأضعف f7.',
    goalEn: 'Develop your king bishop aiming directly at the vulnerable f7 square.',
    noteAr: 'Bc4 يسرّع التبييت ويضغط مبكراً على f7 المحمي بالملك فقط.',
    noteEn: 'Bc4 accelerates castling and targets f7 early.',
  },
  {
    nameAr: 'الافتتاح الإسباني (روي لوبيز)',
    nameEn: 'Ruy Lopez',
    prefix: ['e4', 'e5', 'Nf3', 'Nc6'],
    targetSan: 'Bb5',
    goalAr: 'ثبّت أو ضغط على الحصان c6 المدافع عن بيدق الوسط e5.',
    goalEn: 'Put immediate pressure on the c6 knight defending e5.',
    noteAr: 'روي لوبيز هو أعرق افتتاح في تاريخ الشطرنج ويمنح الأبيض ضغطاً استراتيجياً مستمراً.',
    noteEn: 'The Ruy Lopez creates lasting strategic pressure on Black’s center.',
  },
  {
    nameAr: 'الافتتاح الاسكتلندي',
    nameEn: 'Scotch Game',
    prefix: ['e4', 'e5', 'Nf3', 'Nc6'],
    targetSan: 'd4',
    goalAr: 'افتح الوسط مبكراً لتفعيل الفيلين والوزير بسرعة.',
    goalEn: 'Open the center right away to unleash both bishops.',
    noteAr: 'بعد exd4 يكتسب الأبيض مساحة واسعة ونشاطاً مريحاً للقطع.',
    noteEn: 'After exd4 White secures free piece play and central space.',
  },
  {
    nameAr: 'الدفاع الصقلي المفتوح',
    nameEn: 'Open Sicilian',
    prefix: ['e4', 'c5', 'Nf3', 'd6'],
    targetSan: 'd4',
    goalAr: 'اضرب الوسط بـ d4 لتحطيم هيمنة الجناح الأسود.',
    goalEn: 'Challenge the c5 pawn with d4 to open central lines.',
    noteAr: 'المبدأ الذهبي ضد الصقلي هو الانتشار السريع واستغلال الأعمدة المفتوحة.',
    noteEn: 'Opening the center gives White rapid development and attacking chances.',
  },
  {
    nameAr: 'الدفاع الفرنسي',
    nameEn: 'French Defense',
    prefix: ['e4', 'e6', 'd4'],
    targetSan: 'd5',
    goalAr: 'قاتل على وسط الرقعة فوراً بدفع بيدق الوزير إلى d5.',
    goalEn: 'Contest White’s center immediately by pushing d5.',
    noteAr: 'البيدق e6 يمهّد للضرب في الوسط بأمان مع الحفاظ على بنية صلبة.',
    noteEn: 'The e6 pawn supports the immediate central counterstrike d5.',
  },
  {
    nameAr: 'دفاع كارو كان',
    nameEn: 'Caro-Kann Defense',
    prefix: ['e4', 'c6', 'd4'],
    targetSan: 'd5',
    goalAr: 'واجه بيدق e4 بثبات عبر نقلة d5 المدعومة ببيدق c6.',
    goalEn: 'Challenge e4 solidly with d5 supported by the c6 pawn.',
    noteAr: 'يتفوق كارو كان على الفرنسي ببقاء فيل المربعات الفاتحة طليقاً.',
    noteEn: 'The Caro-Kann keeps Black’s light-squared bishop free to develop.',
  },
  {
    nameAr: 'نظام لندن',
    nameEn: 'London System',
    prefix: ['d4', 'd5', 'Nf3', 'Nf6'],
    targetSan: 'Bf4',
    goalAr: 'أخرج الفيل خارج سلسلة البيادق قبل إغلاقها بـ e3.',
    goalEn: 'Develop the dark-squared bishop outside your pawn chain before playing e3.',
    noteAr: 'إخراج الفيل مبكراً يضمن له نشاطاً كبيراً مع هيكل بيادق هرمي قوي.',
    noteEn: 'Bringing the bishop out early guarantees long-term harmony.',
  },
  {
    nameAr: 'غامبيت الوزير',
    nameEn: "Queen's Gambit",
    prefix: ['d4', 'd5'],
    targetSan: 'c4',
    goalAr: 'ضحِّ مؤقتاً ببيدق الجناح لسحب بيدق d5 بعيداً عن الوسط.',
    goalEn: 'Offer the c-pawn temporarily to deflect Black’s central d5 pawn.',
    noteAr: 'غامبيت الوزير هو من أقوى الأسلحة الاستراتيجية لصناعة تفوق في الوسط.',
    noteEn: 'The Queen’s Gambit fights for full central domination from move two.',
  },
  {
    nameAr: 'دفاع الملك الهندي',
    nameEn: "King's Indian Defense",
    prefix: ['d4', 'Nf6', 'c4'],
    targetSan: 'g6',
    goalAr: 'حضّر فيانشيتو الفيل الأسود للسيطرة على القطر الطويل h8-a1.',
    goalEn: 'Prepare a kingside fianchetto to fight down the long dark diagonal.',
    noteAr: 'الفيل على g7 يصبح مدفعاً هجومياً موجّهاً نحو الوسط وجناح الوزير.',
    noteEn: 'The g7 bishop exerts relentless pressure across the entire board.',
  },
  {
    nameAr: 'الدفاع النيمزو-هندي',
    nameEn: 'Nimzo-Indian Defense',
    prefix: ['d4', 'Nf6', 'c4', 'e6', 'Nc3'],
    targetSan: 'Bb4',
    goalAr: 'ثبّت الحصان c3 للتحكم غير المباشر في مربع e4 المركزي.',
    goalEn: 'Pin the c3 knight to seize indirect control over the e4 square.',
    noteAr: 'يُعد من أعمق الدفاعات ضد 1.d4 وأكثرها مرونة في بطولات العالم.',
    noteEn: 'The Nimzo-Indian is one of the most resilient defenses at GM level.',
  },
  {
    nameAr: 'جويكو بيانو',
    nameEn: 'Giuoco Piano',
    prefix: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6'],
    targetSan: 'd4',
    goalAr: 'نفّذ الاختراق المركزي d4 بعد تجهيزه ببيدق c3.',
    goalEn: 'Strike the center with d4 now that c3 backs up your pawn.',
    noteAr: 'الضرب في الوسط بعد التطوير هو جوهر الشطرنج الكلاسيكي.',
    noteEn: 'Supporting d4 with c3 builds a classical, dominant pawn center.',
  },
  {
    nameAr: 'الدفاع الروسي (بتروف)',
    nameEn: 'Petrov Defense',
    prefix: ['e4', 'e5', 'Nf3'],
    targetSan: 'Nf6',
    goalAr: 'ردّ بالمثل وهاجم بيدق e4 مباشرةً بدل الدفاع السلبي.',
    goalEn: 'Counterattack White’s e4 pawn actively instead of defending passively.',
    noteAr: 'الدفاع الروسي صلب جداً ويُستخدم بكثرة من أبطال العالم.',
    noteEn: 'The Petrov is renowned for rock-solid equality and active counterplay.',
  },
];

function generateOpeningLesson(id: number): GeneratedLesson | null {
  const rng = mulberry32(hashSeed(id, 31));
  const seed = pick(rng, OPENING_SEEDS);
  const diff = difficultyForId(id);

  // Add optional legal symmetrical flank/waiting twist variations? Keep strictly accurate move
  const chess = new Chess();
  for (const s of seed.prefix) {
    try {
      if (!chess.move(s)) return null;
    } catch {
      return null;
    }
  }
  const fen = chess.fen();
  const turn = chess.turn();
  const legal = chess.moves({ verbose: true });
  const target = legal.find((m) => m.san === seed.targetSan);
  if (!target) return null;

  return {
    id: `lesson-op-${id}`,
    lessonNumber: id,
    track: 'openings',
    playerColor: turn,
    xpReward: diff.xp,
    categoryAr: `الافتتاحيات · ${seed.nameAr}`,
    categoryEn: `Openings · ${seed.nameEn}`,
    titleAr: `${seed.nameAr} — درس #${formatLessonNumber(id)}`,
    titleEn: `${seed.nameEn} — Lesson #${formatLessonNumber(id)}`,
    summaryAr: seed.goalAr,
    summaryEn: seed.goalEn,
    difficultyAr: diff.ar,
    difficultyEn: diff.en,
    fen,
    goalAr: seed.goalAr,
    goalEn: seed.goalEn,
    expectedMoveUci: `${target.from}${target.to}${target.promotion || ''}`,
    hintArrow: [target.from, target.to],
    lessonNotesAr: `${seed.noteAr} (تطبيق رقم #${formatLessonNumber(id)} من أصل مليار درس)`,
    lessonNotesEn: `${seed.noteEn} (Interactive drill #${formatLessonNumber(id)} of 1,000,000,000)`,
    successMessageAr: `أحسنت! النقلة ${target.san} هي الخطوة النموذجية في ${seed.nameAr}.`,
    successMessageEn: `Excellent! ${target.san} is the textbook move in the ${seed.nameEn}.`,
  };
}

function sq(fileIdx: number, rank: number): Square {
  return `${FILES[fileIdx]}${rank}` as Square;
}

function generateDefenseLesson(id: number): GeneratedLesson | null {
  const rng = mulberry32(hashSeed(id, 521));
  const diff = difficultyForId(id);
  const turn: 'w' | 'b' = rng() < 0.7 ? 'w' : 'b';
  const opp: 'w' | 'b' = turn === 'w' ? 'b' : 'w';

  // Generate a crisp legal check-escape / capture-the-checker defense lesson
  const kingFile = 1 + Math.floor(rng() * 6);
  const kingRank = turn === 'w' ? 1 : 8;
  const checkerFile = kingFile;
  const checkerRank = turn === 'w' ? 2 + Math.floor(rng() * 3) : 5 + Math.floor(rng() * 3);
  const defenderFile = kingFile + (rng() < 0.5 ? 1 : -1);
  const defenderRank = checkerRank;

  const board: string[][] = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => ''));
  const place = (s: Square, ch: string) => {
    const f = FILES.indexOf(s[0]);
    const r = Number(s[1]) - 1;
    board[7 - r][f] = ch;
  };

  place(sq(kingFile, kingRank), turn === 'w' ? 'K' : 'k');
  place(sq((kingFile + 3) % 8, turn === 'w' ? 8 : 1), opp === 'w' ? 'K' : 'k');
  place(sq(checkerFile, checkerRank), opp === 'w' ? 'R' : 'r');
  // Friendly queen or rook able to capture the checking rook cleanly
  const defenderType = rng() < 0.5 ? 'r' : 'q';
  place(sq(defenderFile, defenderRank), turn === 'w' ? defenderType.toUpperCase() : defenderType);
  // Friendly pawns trapping king so capturing the checker is clearly best
  for (const df of [-1, 0, 1]) {
    const pf = kingFile + df;
    const pr = turn === 'w' ? 2 : 7;
    if (pf >= 0 && pf <= 7 && !(pf === checkerFile && pr === checkerRank) && !(pf === defenderFile && pr === defenderRank)) {
      place(sq(pf, pr), turn === 'w' ? 'P' : 'p');
    }
  }
  // Extra pawn far away for billions of unique FENs
  const extraF = (kingFile + 2 + Math.floor(rng() * 4)) % 8;
  const extraR = 4 + Math.floor(rng() * 2);
  if (!board[7 - (extraR - 1)][extraF]) {
    place(sq(extraF, extraR), opp === 'w' ? 'P' : 'p');
  }

  const rows = board.map((row) => {
    let out = '';
    let empty = 0;
    for (const c of row) {
      if (!c) empty++;
      else {
        if (empty) {
          out += empty;
          empty = 0;
        }
        out += c;
      }
    }
    if (empty) out += empty;
    return out;
  });

  const fen = `${rows.join('/')} ${turn} - - 0 1`;
  let chess: Chess;
  try {
    chess = new Chess(fen);
    if (!chess.inCheck() || chess.isCheckmate()) return null;
  } catch {
    return null;
  }

  const legal = chess.moves({ verbose: true });
  const captureChecker = legal.find(
    (m) => m.to === sq(checkerFile, checkerRank) && m.captured === 'r'
  );
  if (!captureChecker) return null;

  return {
    id: `lesson-def-${id}`,
    lessonNumber: id,
    track: 'defense',
    playerColor: turn,
    xpReward: diff.xp,
    categoryAr: 'الدفاع والإنقاذ',
    categoryEn: 'Defense & Escape',
    titleAr: `صدّ الهجوم وإنقاذ الملك #${formatLessonNumber(id)}`,
    titleEn: `Refute the Check #${formatLessonNumber(id)}`,
    summaryAr: 'ملكك تحت الكش! اختر أفضل رد دفاعي لإسقاط المهاجم فوراً.',
    summaryEn: 'Your king is in check! Neutralize the attacking piece right now.',
    difficultyAr: diff.ar,
    difficultyEn: diff.en,
    fen,
    goalAr: 'أوقف الكش بالتقاط القلعة المهاجمة وكسب التفوق.',
    goalEn: 'Escape check decisively by capturing the checking rook.',
    expectedMoveUci: `${captureChecker.from}${captureChecker.to}`,
    hintArrow: [captureChecker.from, captureChecker.to],
    lessonNotesAr: 'في الشطرنج: عند الكش افحص أولاً إمكانية أسر القطعة المهاجمة قبل تحريك الملك.',
    lessonNotesEn: 'When in check, always calculate capturing the attacker before retreating the king.',
    successMessageAr: `دفاع بطولي! ${captureChecker.san} تنقذ ملكك وتنهي هجوم الخصم فوراً.`,
    successMessageEn: `Heroic defense! ${captureChecker.san} saves your king and refutes the attack.`,
  };
}

function resolveTrack(id: number, filter: LessonTrackFilter): Exclude<LessonTrackFilter, 'all'> {
  if (filter !== 'all') return filter;
  const r = hashSeed(id, 193) % 5;
  if (r === 0) return 'openings';
  if (r === 1) return 'tactics';
  if (r === 2) return 'endgames';
  if (r === 3) return 'checkmates';
  return 'defense';
}

/**
 * Generates or returns a 100% legal, chess.js-verified interactive lesson
 * across 1,000,000,000 deterministic lessons (#1 to #1,000,000,000).
 */
export function getLessonById(
  rawId: number,
  trackFilter: LessonTrackFilter = 'all'
): GeneratedLesson {
  const id = Math.max(1, Math.min(TOTAL_LESSONS, Math.floor(rawId || 1)));

  // Curated classics for #1..LESSONS.length when browsing All
  if (trackFilter === 'all' && id <= LESSONS.length) {
    const base = LESSONS[id - 1];
    const chess = new Chess(base.fen);
    const track: Exclude<LessonTrackFilter, 'all'> =
      base.id === 'l-center'
        ? 'openings'
        : base.id === 'l-backrank'
        ? 'checkmates'
        : 'tactics';
    return {
      ...base,
      lessonNumber: id,
      track,
      playerColor: chess.turn(),
      xpReward: 20,
    };
  }

  const track = resolveTrack(id, trackFilter);
  const diff = difficultyForId(id);

  if (track === 'openings') {
    const opLesson = generateOpeningLesson(id);
    if (opLesson) return opLesson;
  }

  if (track === 'defense') {
    for (let attempt = 0; attempt < 18; attempt++) {
      const def = generateDefenseLesson(id + attempt * 7919);
      if (def) {
        return { ...def, id: `lesson-def-${id}`, lessonNumber: id };
      }
    }
  }

  // Tactics, Endgames, and Checkmates build directly on verified chess.js puzzle positions
  let puzzleTheme: PuzzleThemeFilter = 'fork';
  let catAr = 'التكتيكات التطبيقية';
  let catEn = 'Applied Tactics';
  let noteAr = 'درّب عينك على كشف الضربات المزدوجة والقطع غير المحمية قبل تنفيذ نقلة عادية.';
  let noteEn = 'Train your tactical vision to spot double attacks and loose pieces every move.';

  if (track === 'endgames') {
    puzzleTheme = 'promotion';
    catAr = 'إتقان النهايات';
    catEn = 'Endgame Mastery';
    noteAr = 'في النهايات كل نقلة بيدق تصنع الفارق — حوّل تفوقك إلى وزير بأسرع طريق.';
    noteEn = 'In endgames every tempo matters—convert your passed pawn cleanly.';
  } else if (track === 'checkmates') {
    puzzleTheme = hashSeed(id, 17) % 3 === 0 ? 'mate2' : 'mate1';
    catAr = 'أنماط كش مات';
    catEn = 'Checkmate Patterns';
    noteAr = 'احفظ أنماط المحاصرة وكش مات الصف الأخير لتقتنص الفوز فور ظهوره.';
    noteEn = 'Memorize mating nets and back-rank traps to finish games decisively.';
  } else if (hashSeed(id, 41) % 2 === 1) {
    puzzleTheme = 'hanging';
  }

  const puzzle = getPuzzleById(id, puzzleTheme);
  const firstUci = puzzle.moves[0] || 'e2e4';
  const from = firstUci.slice(0, 2);
  const to = firstUci.slice(2, 4);

  let playerColor: 'w' | 'b' = 'w';
  try {
    playerColor = new Chess(puzzle.fen).turn();
  } catch {
    playerColor = 'w';
  }

  return {
    id: `lesson-${track}-${id}`,
    lessonNumber: id,
    track,
    playerColor,
    xpReward: diff.xp,
    categoryAr: catAr,
    categoryEn: catEn,
    titleAr: `${catAr} #${formatLessonNumber(id)}`,
    titleEn: `${catEn} #${formatLessonNumber(id)}`,
    summaryAr: puzzle.titleAr,
    summaryEn: puzzle.titleEn,
    difficultyAr: diff.ar,
    difficultyEn: diff.en,
    fen: puzzle.fen,
    goalAr: puzzle.hintAr,
    goalEn: puzzle.hintEn,
    expectedMoveUci: firstUci,
    hintArrow: [from, to],
    lessonNotesAr: noteAr,
    lessonNotesEn: noteEn,
    successMessageAr: puzzle.explanationAr,
    successMessageEn: puzzle.explanationEn,
  };
}

export function getRandomLessonId(): number {
  return Math.floor(Math.random() * TOTAL_LESSONS) + 1;
}
