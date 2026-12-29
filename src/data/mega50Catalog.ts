export type MegaCategory = 'all' | 'calc' | 'drill' | 'mind' | 'club' | 'site';

export interface MegaFeatureMeta {
  id: number; // 1..50
  category: Exclude<MegaCategory, 'all'>;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
}

export const MEGA_CATEGORIES: Array<{
  id: MegaCategory;
  labelAr: string;
  labelEn: string;
  accent: string;
}> = [
  { id: 'all', labelAr: 'الكل (50)', labelEn: 'All (50)', accent: '#f7c045' },
  { id: 'calc', labelAr: 'حاسبات المحترفين (10)', labelEn: 'Pro Calculators (10)', accent: '#5fa4c7' },
  { id: 'drill', labelAr: 'التدريب التكتيكي (10)', labelEn: 'Tactical Drills (10)', accent: '#e6912c' },
  { id: 'mind', labelAr: 'العقلية والتخطيط (10)', labelEn: 'Mindset & Planner (10)', accent: '#81b64c' },
  { id: 'club', labelAr: 'النوادي والبطولات (10)', labelEn: 'Clubs & Events (10)', accent: '#ff6ba8' },
  { id: 'site', labelAr: 'تحسين وتخصيص الموقع (10)', labelEn: 'Site Upgrades (10)', accent: '#1baca6' },
];

export const MEGA_50_FEATURES: MegaFeatureMeta[] = [
  // 1..10 Pro Calculators
  { id: 1, category: 'calc', titleAr: 'حاسبة أداء البطولة (TPR)', titleEn: 'Tournament TPR Calculator', descAr: 'احسب تقييم أدائك حسب متوسط الخصوم والنتيجة', descEn: 'Compute Performance Rating from opponent average' },
  { id: 2, category: 'calc', titleAr: 'حاسبة احتمالية الفوز (Elo)', titleEn: 'Elo Win Probability', descAr: 'نسبة الفوز المتوقعة رياضياً أمام أي تصنيف', descEn: 'Exact expected score against any rating' },
  { id: 3, category: 'calc', titleAr: 'عداد القطع والفارق المادي', titleEn: 'FEN Material Counter', descAr: 'الصق أي FEN لمعرفة القطع وفارق القيمة', descEn: 'Paste any FEN for exact piece counts & balance' },
  { id: 4, category: 'calc', titleAr: 'فاحص النقلات القانونية والتبييت', titleEn: 'Legal Moves & Castling Inspector', descAr: 'يعرض كل النقلات القانونية وحقوق التبييت', descEn: 'Lists every legal move, check & castling rights' },
  { id: 5, category: 'calc', titleAr: 'كاشف لون المربع الفوري', titleEn: 'Square Color Checker', descAr: 'اكتب أي مربع (مثل e4) لمعرفة لونه فوراً', descEn: 'Instant dark/light lookup for any coordinate' },
  { id: 6, category: 'calc', titleAr: 'أقصر مسار للحصان (BFS)', titleEn: 'Knight Shortest Path', descAr: 'أقل عدد قفزات ومسار الحصان بين أي مربعين', descEn: 'Minimum hops & exact knight route on the board' },
  { id: 7, category: 'calc', titleAr: 'فاحص خط النظر (فيل/قلعة/وزير)', titleEn: 'Line-of-Sight Checker', descAr: 'هل يقع المربعان على نفس الصف أو العمود أو القطر؟', descEn: 'Check shared rank, file, or diagonal alignment' },
  { id: 8, category: 'calc', titleAr: 'عداد نقلات PGN ومدة المباراة', titleEn: 'PGN Length Estimator', descAr: 'يحسب عدد النقلات والزمن التقريبي للمباراة', descEn: 'Counts moves, captures, checks & estimated length' },
  { id: 9, category: 'calc', titleAr: 'حاسبة جولات النظام السويسري', titleEn: 'Swiss Rounds Calculator', descAr: 'أفضل عدد جولات حسب عدد المشاركين', descEn: 'Optimal Swiss rounds for any player count' },
  { id: 10, category: 'calc', titleAr: 'ميزانية الوقت لكل نقلة', titleEn: 'Move Time Budgeter', descAr: 'كم ثانية تملك لكل نقلة حسب زمن الساعة؟', descEn: 'Plan seconds per move for 30, 40, or 60-move games' },

  // 11..20 Tactical Drills
  { id: 11, category: 'drill', titleAr: 'حكم سباق ترقية البيدق', titleEn: 'Pawn Race Judge', descAr: 'قارن خطوات بيدقك وبيدق خصمك نحو الترقية', descEn: 'Compare promotion tempi between two pawns' },
  { id: 12, category: 'drill', titleAr: 'مدرب التقابل والمربعات المفتاحية', titleEn: 'Opposition Trainer', descAr: 'تحقق من حالة التقابل بين الملكين في النهايات', descEn: 'Verify direct opposition distance between kings' },
  { id: 13, category: 'drill', titleAr: 'قائمة أمان الصف الخلفي', titleEn: 'Back-Rank Safety Audit', descAr: 'تأكد من عدم وجود ثغرة مات في الصف الأخير', descEn: 'Quick checklist to eliminate back-rank mates' },
  { id: 14, category: 'drill', titleAr: 'مدقق مبادئ الافتتاح (10 نقاط)', titleEn: 'Opening Principles Auditor', descAr: 'قيّم جودة افتتاحك بعشر نقاط تفاعلية', descEn: 'Score your opening setup across 10 core rules' },
  { id: 15, category: 'drill', titleAr: 'درع منع الأخطاء الفادحة (CCT)', titleEn: 'CCT Blunder Shield', descAr: 'عداد فحص الكش والأخذ والتهديد قبل كل نقلة', descEn: 'Track checks, captures & threats before moving' },
  { id: 16, category: 'drill', titleAr: 'اختبار ذاكرة الإحداثيات السريع', titleEn: 'Blindfold Color Quiz', descAr: 'تدرّب على معرفة لون المربعات دون رؤية الرقعة', descEn: 'Rapid blindfold light/dark square recall drill' },
  { id: 17, category: 'drill', titleAr: 'محلل صفقات وتبديل القطع', titleEn: 'Piece Trade Comparator', descAr: 'قارن أي صفقة مثل قلعة وبيدق ضد فيل وحصان', descEn: 'Compare exact value of multi-piece exchanges' },
  { id: 18, category: 'drill', titleAr: 'مؤقت التنفس وتهدئة الأعصاب 4-7-8', titleEn: 'Tilt-Control Breathing', descAr: 'استعد هدوءك وتركيزك بعد أي خسارة', descEn: 'Visual 4-7-8 breathing reset after tough losses' },
  { id: 19, category: 'drill', titleAr: 'تدريب رد الفعل السريع (ضغط الوقت)', titleEn: 'Time-Trouble Reflex Drill', descAr: 'اختبر سرعة اتخاذ القرار في ثوانٍ معدودة', descEn: 'Measure reaction speed under 15-second pressure' },
  { id: 20, category: 'drill', titleAr: 'قاعدة المربع في نهايات البيادق', titleEn: 'Rule of the Square Checker', descAr: 'هل يلحق ملك الخصم بالبيدق السالك أم يترقى؟', descEn: 'Verify if the defending king can catch the pawn' },

  // 21..30 Mindset & Planner
  { id: 21, category: 'mind', titleAr: 'متابع هدف التصنيف الأسبوعي', titleEn: 'Weekly Elo Goal Tracker', descAr: 'حدد هدفك الأسبوعي وتابع تقدمك بنسبة مئوية', descEn: 'Track target rating progress dynamically' },
  { id: 22, category: 'mind', titleAr: 'باني ذخيرة الافتتاحيات', titleEn: 'Opening Repertoire Builder', descAr: 'احفظ افتتاحياتك المفضلة للأبيض والأسود', descEn: 'Save your personal White & Black opening lines' },
  { id: 23, category: 'mind', titleAr: 'سجل الأخطاء والدروس المستفادة', titleEn: 'Blunder & Lesson Journal', descAr: 'دوّن أخطاءك المتكررة لتجنبها نهائياً', descEn: 'Log recurring mistakes and practical takeaways' },
  { id: 24, category: 'mind', titleAr: 'طقس الإحماء قبل المباراة', titleEn: 'Pre-Game Warmup Ritual', descAr: '5 خطوات عملية قبل الدخول لأي مباراة مصنفة', descEn: '5-step interactive warmup before rated games' },
  { id: 25, category: 'mind', titleAr: 'مراجعة ما بعد المباراة بهدوء', titleEn: 'Post-Game Reflection', descAr: 'ملخص سريع لتقييم سبب الفوز أو الخسارة', descEn: 'Structured cool-down reflection template' },
  { id: 26, category: 'mind', titleAr: 'مؤقت بومودورو للدراسة (25/5)', titleEn: 'Study Pomodoro Timer', descAr: 'جلسات مذاكرة شطرنج مركّزة مع استراحات', descEn: 'Real 25-min study / 5-min break timer' },
  { id: 27, category: 'mind', titleAr: 'عداد جلسة اليوم (فوز/تعادل/خسارة)', titleEn: 'Daily Session Tally', descAr: 'احسب نتيجتك في جلسة اللعب الحالية لحظياً', descEn: 'Live session W/D/L tally saved locally' },
  { id: 28, category: 'mind', titleAr: 'جدار الأساطير المفضلين لديك', titleEn: 'Favorite Legends Wall', descAr: 'اختر أبطال العالم الملهمين لأسلوبك', descEn: 'Bookmark your inspiring world champions' },
  { id: 29, category: 'mind', titleAr: 'قائمة تجهيز شنطة البطولة', titleEn: 'Tournament Packing List', descAr: 'ساعة، ورقة تسجيل، ماء ووجبة خفيفة', descEn: 'Check off essentials before OTB events' },
  { id: 30, category: 'mind', titleAr: 'فاحص الجاهزية الذهنية والنوم', titleEn: 'Focus Readiness Advisor', descAr: 'يرشّح لك زمن اللعب الأنسب حسب نشاطك اليوم', descEn: 'Suggests best time control based on your energy' },

  // 31..40 Clubs & Events
  { id: 31, category: 'club', titleAr: 'حاسبة كسر التعادل (Buchholz)', titleEn: 'Buchholz Tie-Break Calc', descAr: 'احسب مجموع نقاط الخصوم لحسم الترتيب', descEn: 'Sum opponent scores for fair standings tie-break' },
  { id: 32, category: 'club', titleAr: 'مولّد قرعة الجولة الأولى العشوائية', titleEn: 'Random Round-1 Pairings', descAr: 'أدخل أسماء اللاعبين ليولّد المواجهات فوراً', descEn: 'Paste player names for instant shuffled pairings' },
  { id: 33, category: 'club', titleAr: 'لوحة نتيجة مباراة الفرق المباشرة', titleEn: 'Live Team Scoreboard', descAr: 'تابع نتيجة الفريق (أ) ضد الفريق (ب) بسهولة', descEn: 'Track Team A vs Team B match points live' },
  { id: 34, category: 'club', titleAr: 'مولّد التكافؤ (Odds) مع الأصدقاء', titleEn: 'Friendly Handicap Picker', descAr: 'اقتراحات عادلة لموازنة اللعب بين مستويين', descEn: 'Fair time or piece odds for casual friendlies' },
  { id: 35, category: 'club', titleAr: 'روليت الافتتاحيات العشوائية', titleEn: 'Random Opening Roulette', descAr: 'احصل على افتتاح ممتع لتجربته في مباراتك', descEn: 'Spin a fun classic opening for your next game' },
  { id: 36, category: 'club', titleAr: 'مولّد شطرنج 960 (Fischer Random)', titleEn: 'Chess960 Position Generator', descAr: 'يولّد أي وضعية بداية قانونية من 960 وضعية', descEn: 'Generates all 960 legal Fischer Random setups' },
  { id: 37, category: 'club', titleAr: 'باني ترويسات PGN الرسمية', titleEn: 'PGN Header Tag Builder', descAr: 'جهّز ترويسة المباراة للنسخ والتوثيق', descEn: 'Build clean Event/White/Black/Date PGN headers' },
  { id: 38, category: 'club', titleAr: 'صانع بطاقة مواجهة للطباعة/النسخ', titleEn: 'Pairing Slip Generator', descAr: 'ملخص جاهز لمشاركته في قروب النادي', descEn: 'Copy-ready match slip for club chat groups' },
  { id: 39, category: 'club', titleAr: 'مولّد شريط البث المباشر', titleEn: 'Stream Ticker Banner', descAr: 'نص جاهز للبث أو يوتيوب وتيك توك', descEn: 'Create clean overlay text for chess streams' },
  { id: 40, category: 'club', titleAr: 'ميثاق اللعب النظيف للنادي', titleEn: 'Club Fair-Play Pledge', descAr: 'نص جاهز لمشاركته في بطولاتك الخاصة', descEn: 'Copyable anti-cheat & sportsmanship rules' },

  // 41..50 Site Upgrades & Instant Controls
  { id: 41, category: 'site', titleAr: 'مبدّل القطع الفوري (2D / 3D)', titleEn: 'Instant 2D / 3D Switch', descAr: 'حوّل شكل القطع على كامل الموقع بضغطة واحدة', descEn: 'Toggle sculpted 3D vs classic 2D everywhere' },
  { id: 42, category: 'site', titleAr: 'معرض ألوان الرقعة (6 ثيمات)', titleEn: '6 Board Theme Gallery', descAr: 'جرّب وبدّل بين جميع ثيمات الرقعة الفاخرة', descEn: 'Switch between all 6 curated board palettes' },
  { id: 43, category: 'site', titleAr: 'مختبر باقات الصوت (4 باقات)', titleEn: '4 Sound Packs Tester', descAr: 'اختبر خشب، كريستال، رخام، وآركيد فوراً', descEn: 'Preview and switch Web Audio sound packs' },
  { id: 44, category: 'site', titleAr: 'إظهار/إخفاء إحداثيات الرقعة', titleEn: 'Toggle Coordinates', descAr: 'تحكم في أرقام وحروف المربعات على الرقعة', descEn: 'Show or hide rank/file labels site-wide' },
  { id: 45, category: 'site', titleAr: 'إظهار/إخفاء شريط التقييم', titleEn: 'Toggle Evaluation Bar', descAr: 'تحكم في ظهور شريط أفضلية المحرك', descEn: 'Show or hide the live engine eval bar' },
  { id: 46, category: 'site', titleAr: 'كتم/تشغيل جميع المؤثرات الصوتية', titleEn: 'Master Sound Toggle', descAr: 'تحكم سريع في صوت النقلات والتنبيهات', descEn: 'Quick mute/unmute for all board SFX' },
  { id: 47, category: 'site', titleAr: 'اختصار فتح المراجعة والتحليل المجاني', titleEn: 'Free Review Shortcut', descAr: 'انتقل فوراً لأداة التحليل والمراجعة المجانية', descEn: 'Jump straight to 100% free Game Review' },
  { id: 48, category: 'site', titleAr: 'تصدير نسخة احتياطية كاملة (JSON)', titleEn: 'Full Data Backup Export', descAr: 'حمّل ملف بياناتك وإعداداتك وملاحظاتك', descEn: 'Download a full local backup JSON file' },
  { id: 49, category: 'site', titleAr: 'بطاقة اختصارات لوحة المفاتيح', titleEn: 'Keyboard Shortcuts Sheet', descAr: 'كل اختصارات السرعة للتنقل داخل الموقع', descEn: 'Quick reference for Ctrl+K, Z, Arrows & Esc' },
  { id: 50, category: 'site', titleAr: 'تبديل فوري للغة (عربي ⇄ إنجليزي)', titleEn: 'Instant AR ⇄ EN Switch', descAr: 'بدّل اتجاه الموقع بالكامل RTL / LTR لحظياً', descEn: 'Switch full site layout between RTL & LTR' },
];

export const ROULETTE_OPENINGS: Array<{ ar: string; en: string; moves: string }> = [
  { ar: 'الافتتاح الإيطالي', en: 'Italian Game', moves: '1. e4 e5 2. Nf3 Nc6 3. Bc4' },
  { ar: 'جامبيت الوزير', en: "Queen's Gambit", moves: '1. d4 d5 2. c4' },
  { ar: 'الدفاع الصقلي', en: 'Sicilian Defense', moves: '1. e4 c5' },
  { ar: 'دفاع روي لوبيز', en: 'Ruy Lopez', moves: '1. e4 e5 2. Nf3 Nc6 3. Bb5' },
  { ar: 'نظام لندن', en: 'London System', moves: '1. d4 d5 2. Bf4' },
  { ar: 'الدفاع الفرنسي', en: 'French Defense', moves: '1. e4 e6 2. d4 d5' },
  { ar: 'دفاع كارو-كان', en: 'Caro-Kann Defense', moves: '1. e4 c6 2. d4 d5' },
  { ar: 'دفاع الملك الهندي', en: "King's Indian Defense", moves: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7' },
  { ar: 'جامبيت الملك', en: "King's Gambit", moves: '1. e4 e5 2. f4' },
  { ar: 'افتتاح فيينا', en: 'Vienna Game', moves: '1. e4 e5 2. Nc3' },
  { ar: 'الدفاع الاسكندنافي', en: 'Scandinavian Defense', moves: '1. e4 d5' },
  { ar: 'افتتاح كاتالان', en: 'Catalan Opening', moves: '1. d4 Nf6 2. c4 e6 3. g3' },
];

export const HANDICAP_IDEAS: Array<{ ar: string; en: string }> = [
  { ar: 'أفضلية وقت: 5 دقائق مقابل دقيقتين', en: 'Time Odds: 5 min vs 2 min' },
  { ar: 'أفضلية بيدق f7/f2 بدون حركته', en: 'Pawn Odds: Remove f-pawn' },
  { ar: 'أفضلية حصان إضافي للمبتدئ', en: 'Knight Odds: Extra knight' },
  { ar: 'أفضلية نقلتين في البداية (بدون تخطي المنتصف)', en: 'Two free developing moves' },
  { ar: 'عدم السماح بالتبييت للاعب الأقوى', en: 'Stronger player may not castle' },
  { ar: 'أفضلية وقت مع زيادة: 10+5 مقابل 3+0', en: 'Clock Odds: 10+5 vs 3+0' },
];

export const LEGEND_WALL_NAMES = [
  { id: 'fischer', ar: 'بوبي فيشر', en: 'Bobby Fischer' },
  { id: 'tal', ar: 'ميخائيل تال', en: 'Mikhail Tal' },
  { id: 'kasparov', ar: 'غاري كاسباروف', en: 'Garry Kasparov' },
  { id: 'carlsen', ar: 'ماغنوس كارلسن', en: 'Magnus Carlsen' },
  { id: 'capablanca', ar: 'خوسيه كابابلانكا', en: 'José Capablanca' },
  { id: 'morphy', ar: 'بول مورفي', en: 'Paul Morphy' },
  { id: 'polgar', ar: 'جوديت بولغار', en: 'Judit Polgár' },
  { id: 'alekhine', ar: 'ألكسندر أليخين', en: 'Alexander Alekhine' },
];

export function generateChess960(seedIndex?: number): { index: number; backRank: string; fen: string } {
  const n = seedIndex !== undefined ? ((Math.floor(seedIndex) % 960) + 960) % 960 : Math.floor(Math.random() * 960);
  const rank = new Array<string>(8).fill('');

  // Standard Scharnagl numbering (0..959)
  const b1 = n % 4;
  rank[b1 * 2 + 1] = 'B';
  let q = Math.floor(n / 4);
  const b2 = q % 4;
  rank[b2 * 2] = 'B';
  q = Math.floor(q / 4);
  const queenIdx = q % 6;
  q = Math.floor(q / 6);

  const emptyAfterB = () => rank.map((c, i) => (c === '' ? i : -1)).filter((i) => i >= 0);
  rank[emptyAfterB()[queenIdx]] = 'Q';

  const knightPairs: Array<[number, number]> = [
    [0, 1], [0, 2], [0, 3], [0, 4],
    [1, 2], [1, 3], [1, 4],
    [2, 3], [2, 4],
    [3, 4],
  ];
  const [k1, k2] = knightPairs[q];
  const empN = emptyAfterB();
  rank[empN[k1]] = 'N';
  rank[empN[k2]] = 'N';

  const empR = emptyAfterB();
  rank[empR[0]] = 'R';
  rank[empR[1]] = 'K';
  rank[empR[2]] = 'R';

  const backRank = rank.join('');
  const fen = `${backRank.toLowerCase()}/pppppppp/8/8/8/8/PPPPPPPP/${backRank} w KQkq - 0 1`;
  return { index: n, backRank, fen };
}

export function findKnightShortestPath(fromSq: string, toSq: string): string[] {
  const f1 = fromSq.charCodeAt(0) - 97;
  const r1 = parseInt(fromSq[1], 10) - 1;
  const f2 = toSq.charCodeAt(0) - 97;
  const r2 = parseInt(toSq[1], 10) - 1;
  if ([f1, r1, f2, r2].some((v) => Number.isNaN(v) || v < 0 || v > 7)) return [];
  if (f1 === f2 && r1 === r2) return [fromSq];

  const dirs = [
    [1, 2], [2, 1], [2, -1], [1, -2],
    [-1, -2], [-2, -1], [-2, 1], [-1, 2],
  ];
  const seen = new Set<string>([fromSq]);
  const queue: Array<string[]> = [[fromSq]];

  while (queue.length > 0) {
    const path = queue.shift()!;
    const cur = path[path.length - 1];
    const cf = cur.charCodeAt(0) - 97;
    const cr = parseInt(cur[1], 10) - 1;
    for (const [df, dr] of dirs) {
      const nf = cf + df;
      const nr = cr + dr;
      if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
      const sq = `${String.fromCharCode(97 + nf)}${nr + 1}`;
      if (sq === toSq) return [...path, sq];
      if (!seen.has(sq)) {
        seen.add(sq);
        queue.push([...path, sq]);
      }
    }
  }
  return [];
}
