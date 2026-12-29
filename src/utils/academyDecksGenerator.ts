export type DeckTrackId =
  | 'all'
  | 'openings'
  | 'tactics'
  | 'checkmates'
  | 'endgames'
  | 'strategy'
  | 'pawns'
  | 'traps'
  | 'masters';

export interface DeckSlide {
  slideNumber: number;
  kind: 'cover' | 'concept' | 'board' | 'comparison' | 'quiz' | 'summary';
  titleAr: string;
  titleEn: string;
  bulletsAr: string[];
  bulletsEn: string[];
  fen?: string;
  highlightSquares?: [string, string];
  keyMoveSan?: string;
  notesAr: string;
  notesEn: string;
}

export interface AcademyDeck {
  id: number; // 1 .. 1000
  track: Exclude<DeckTrackId, 'all'>;
  trackLabelAr: string;
  trackLabelEn: string;
  levelAr: string;
  levelEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  coverFen: string;
  accentHex: string;
  slidesCount: number;
  estimatedMinutes: number;
}

export const TOTAL_ACADEMY_DECKS = 1000;

export const DECK_TRACKS: Array<{
  id: DeckTrackId;
  labelAr: string;
  labelEn: string;
  accentHex: string;
  startId: number;
  endId: number;
}> = [
  { id: 'all', labelAr: 'الكل (1,000)', labelEn: 'All (1,000)', accentHex: '#81b64c', startId: 1, endId: 1000 },
  { id: 'openings', labelAr: 'الافتتاحيات', labelEn: 'Openings', accentHex: '#81b64c', startId: 1, endId: 125 },
  { id: 'tactics', labelAr: 'التكتيك', labelEn: 'Tactics', accentHex: '#e6912c', startId: 126, endId: 250 },
  { id: 'checkmates', labelAr: 'الهجوم والمات', labelEn: 'Checkmates', accentHex: '#e06356', startId: 251, endId: 375 },
  { id: 'endgames', labelAr: 'النهايات', labelEn: 'Endgames', accentHex: '#5fa4c7', startId: 376, endId: 500 },
  { id: 'strategy', labelAr: 'الاستراتيجية', labelEn: 'Strategy', accentHex: '#1baca6', startId: 501, endId: 625 },
  { id: 'pawns', labelAr: 'هياكل البيادق', labelEn: 'Pawn Structures', accentHex: '#b6e088', startId: 626, endId: 750 },
  { id: 'traps', labelAr: 'الفخاخ والردود', labelEn: 'Traps & Refutations', accentHex: '#ff6ba8', startId: 751, endId: 875 },
  { id: 'masters', labelAr: 'تحليل الأساطير', labelEn: 'Master Studies', accentHex: '#f7c045', startId: 876, endId: 1000 },
];

interface TrackTemplate {
  fen: string;
  arrow: [string, string];
  keyMoveSan: string;
  topicAr: string;
  topicEn: string;
  conceptAr: string;
  conceptEn: string;
  mistakeAr: string;
  mistakeEn: string;
  quizAr: string;
  quizEn: string;
}

const TRACK_TEMPLATES: Record<Exclude<DeckTrackId, 'all'>, TrackTemplate[]> = {
  openings: [
    {
      fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
      arrow: ['f8', 'c5'],
      keyMoveSan: 'Bc5',
      topicAr: 'الافتتاح الإيطالي',
      topicEn: 'Italian Game',
      conceptAr: 'السيطرة المبكرة على الوسط وتوجيه الفيل نحو أضعف مربع حول ملك الخصم (f7).',
      conceptEn: 'Early center control with active bishop pressure against f7.',
      mistakeAr: 'تحريك الملكة مبكراً وإضاعة الوقت في مطاردتها بدلاً من نشر القطع.',
      mistakeEn: 'Early queen sorties that lose crucial development tempi.',
      quizAr: 'ما الهدف الرئيسي من التبييت المبكر في الافتتاح الإيطالي؟',
      quizEn: 'Why is early castling prioritized in the Italian Game?',
    },
    {
      fen: 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
      arrow: ['a7', 'a6'],
      keyMoveSan: 'a6',
      topicAr: 'دفاع روي لوبيز',
      topicEn: 'Ruy Lopez',
      conceptAr: 'الضغط غير المباشر على البيدق e5 عبر تهديد المدافع c6 وتحضير مركز قوي.',
      conceptEn: 'Indirect pressure on e5 by challenging its knight defender on c6.',
      mistakeAr: 'كسر البنية الوسطى سريعاً بدون تجهيز خطوط القلاع.',
      mistakeEn: 'Releasing central tension prematurely without rook coordination.',
      quizAr: 'ماذا يكسب الأسود بنقلة a6 الكلاسيكية؟',
      quizEn: 'What does the classic pawn kick a6 gain for Black?',
    },
    {
      fen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
      arrow: ['d7', 'd6'],
      keyMoveSan: 'd6',
      topicAr: 'الدفاع الصقلي',
      topicEn: 'Sicilian Defense',
      conceptAr: 'لعب غير متماثل يخلق فرص فوز حقيقية للأسود عبر السيطرة على المربع d4.',
      conceptEn: 'Asymmetrical counterplay fighting dynamically over the d4 square.',
      mistakeAr: 'إهمال سلامة الملك في وسط الرقعة أمام فتح الأعمدة.',
      mistakeEn: 'Leaving the king stranded in the center as files burst open.',
      quizAr: 'أي عمود يُعد شريان الهجوم المضاد للأسود في الصقلي؟',
      quizEn: 'Which file fuels Black’s classic counterattack in the Sicilian?',
    },
    {
      fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3',
      arrow: ['b1', 'c3'],
      keyMoveSan: 'Nc3',
      topicAr: 'الدفاع الفرنسي',
      topicEn: 'French Defense',
      conceptAr: 'معركة سلاسل البيادق: الأبيض يبني مساحة والأسود يضرب القاعدة d4 بنقلة c5.',
      conceptEn: 'Pawn-chain duel: White grabs space while Black undermines d4 via c5.',
      mistakeAr: 'حبس فيل الخانات الفاتحة دون خطة واضحة لتفعيله.',
      mistakeEn: 'Trapping the light-squared bishop passively behind pawns.',
      quizAr: 'ما النقلة النموذجية لمهاجمة قاعدة سلسلة الأبيض؟',
      quizEn: 'Which pawn break typically strikes White’s center chain?',
    },
    {
      fen: 'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2',
      arrow: ['e7', 'e6'],
      keyMoveSan: 'e6',
      topicAr: 'جامبيت الوزير',
      topicEn: "Queen's Gambit",
      conceptAr: 'عرض بيدق الجناح c4 لإبعاد بيدق الأسود عن المركز وبسط السيطرة.',
      conceptEn: 'Offering the wing c-pawn to deflect Black’s center pawn d5.',
      mistakeAr: 'التمسك المستميت بالبيدق الإضافي وإهمال انتشار القطع.',
      mistakeEn: 'Clinging greedily to the extra pawn while lagging in development.',
      quizAr: 'لماذا لا يُعد جامبيت الوزير تضحية حقيقية دائماً؟',
      quizEn: 'Why can White usually recover the c4 pawn safely?',
    },
  ],
  tactics: [
    {
      fen: 'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 5',
      arrow: ['c4', 'f7'],
      keyMoveSan: 'Bxf7+',
      topicAr: 'الشوكة والتكتيكات السريعة',
      topicEn: 'Forks & Quick Tactics',
      conceptAr: 'مهاجمة هدفين حيويين في آنٍ واحد لإرغام الخصم على خسارة قطعة.',
      conceptEn: 'Attacking two vulnerable targets simultaneously to win material.',
      mistakeAr: 'عدم فحص الكشات والأخذ والتهديدات قبل تنفيذ النقلة.',
      mistakeEn: 'Skipping the checks-captures-threats scan before moving.',
      quizAr: 'أي قطعة تتفوق في تنفيذ الشوكات داخل الزحام؟',
      quizEn: 'Which piece excels at tricky forks in crowded positions?',
    },
    {
      fen: 'r2qkb1r/ppp2ppp/2n1bn2/3pp3/4P3/2NP1N2/PPP1BPPP/R1BQK2R w KQkq - 4 6',
      arrow: ['c1', 'g5'],
      keyMoveSan: 'Bg5',
      topicAr: 'التثبيت النسبي والمطلق',
      topicEn: 'Pins & Skewers',
      conceptAr: 'شلّ قطعة مدافعة عبر استهداف ملك أو ملكة خلفها مباشرة.',
      conceptEn: 'Immobilizing a defender positioned in front of a king or queen.',
      mistakeAr: 'ترك قطعة غير محمية على نفس الخط مع الملك.',
      mistakeEn: 'Aligning undefended pieces along the king’s line.',
      quizAr: 'كيف تكسر تثبيتاً مزعجاً على حصانك؟',
      quizEn: 'What is the cleanest method to break an annoying pin?',
    },
    {
      fen: '6k1/5ppp/8/8/8/2B5/5PPP/4R1K1 w - - 0 1',
      arrow: ['e1', 'e8'],
      keyMoveSan: 'Re8#',
      topicAr: 'الهجوم المكشوف والصف الخلفي',
      topicEn: 'Back-Rank & Discovered Attacks',
      conceptAr: 'فتح مسار خاطف باستغلال ضعف تهوية الملك خلف جدار البيادق.',
      conceptEn: 'Exploiting an unvented king trapped behind its own pawns.',
      mistakeAr: 'نسيان إنشاء مربع تنفس (Luft) قبل فتح الأعمدة.',
      mistakeEn: 'Forgetting to create luft before trading central defenders.',
      quizAr: 'ما النقلة الوقائية البسيطة ضد مات الصف الخلفي؟',
      quizEn: 'Which simple move prevents back-rank checkmates?',
    },
  ],
  checkmates: [
    {
      fen: '6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1',
      arrow: ['h6', 'f7'],
      keyMoveSan: 'Nf7#',
      topicAr: 'مات الخنق بالحصان',
      topicEn: 'Smothered Mate Patterns',
      conceptAr: 'حبس الملك بين قطعه الخاصة وتوجيه ضربة حاسمة بالحصان.',
      conceptEn: 'Boxing the enemy king inside its own pieces for a knight mate.',
      mistakeAr: 'إعطاء الخصم مربع هروب عند التضحية بالملكة.',
      mistakeEn: 'Leaving a flight square open during the forcing sequence.',
      quizAr: 'لماذا لا يستطيع الملك أخذ أو صد كش الحصان هنا؟',
      quizEn: 'Why can no defender block a knight check?',
    },
    {
      fen: '7k/5pR1/5N2/8/8/8/8/6K1 w - - 0 1',
      arrow: ['g7', 'g8'],
      keyMoveSan: 'Rg8#',
      topicAr: 'المات العربي والتنسيق',
      topicEn: 'Arabian Mate Coordination',
      conceptAr: 'أروع تنسيق ثنائي بين الحصان والقلعة لإنهاء الملك في زاوية الرقعة.',
      conceptEn: 'Iconic knight-and-rook synergy trapping the king in the corner.',
      mistakeAr: 'دفع القلعة دون حماية الحصان المسبقة.',
      mistakeEn: 'Checking with the rook without supporting squares covered.',
      quizAr: 'ما المربعان اللذان يغطيهما الحصان في المات العربي؟',
      quizEn: 'Which critical escape squares does the knight control?',
    },
    {
      fen: '6k1/6p1/5B2/8/8/8/6Q1/6K1 w - - 0 1',
      arrow: ['g2', 'g7'],
      keyMoveSan: 'Qxg7#',
      topicAr: 'هجوم الملكة والفيل',
      topicEn: 'Queen & Bishop Mating Net',
      conceptAr: 'إنشاء بطارية قطرية قوية تضرب نقطة g7 أو f7 دون دفاع.',
      conceptEn: 'Building a diagonal battery to shatter g7 or f7 decisively.',
      mistakeAr: 'فقدان التنسيق بين الملكة والقطع الداعمة.',
      mistakeEn: 'Launching solo queen checks without supporting pieces.',
      quizAr: 'كيف يرد المدافع إذا لاحظ بطارية على القطر الطويل؟',
      quizEn: 'How should a defender neutralize a long-diagonal battery?',
    },
  ],
  endgames: [
    {
      fen: '4k3/8/8/8/4P3/4K3/8/8 w - - 0 1',
      arrow: ['e3', 'e4'],
      keyMoveSan: 'Kd4',
      topicAr: 'المقابلة ونهايات البيادق',
      topicEn: 'Opposition & Pawn Races',
      conceptAr: 'تقدّم الملك أمام البيدق للتحكم في مربعات الترقية الحرجة.',
      conceptEn: 'Leading with the king in front of the pawn to seize key squares.',
      mistakeAr: 'دفع البيدق مبكراً قبل تأمين مربع المقابلة للملك.',
      mistakeEn: 'Pushing the pawn prematurely before gaining king opposition.',
      quizAr: 'كم مربعاً يفصل بين الملكين في المقابلة المباشرة؟',
      quizEn: 'How many squares separate the kings in direct opposition?',
    },
    {
      fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1',
      arrow: ['h1', 'h8'],
      keyMoveSan: 'Rh8#',
      topicAr: 'نهايات القلعة الأساسية',
      topicEn: 'Essential Rook Endgames',
      conceptAr: 'استخدام القلعة لقطع ملك الخصم وتوصيل ملكك للمساندة.',
      conceptEn: 'Cutting off the defending king while activating your own king.',
      mistakeAr: 'إعطاء كشات عشوائية بالقلعة بدلاً من تقييد الملك.',
      mistakeEn: 'Giving aimless rook checks instead of restricting the king.',
      quizAr: 'أين توضع القلعة عادةً مع البيدق السالك؟',
      quizEn: 'Where does a rook belong relative to a passed pawn?',
    },
    {
      fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',
      arrow: ['f7', 'g7'],
      keyMoveSan: 'Qg7#',
      topicAr: 'تجنب الخنق (Stalemate)',
      topicEn: 'Converting Without Stalemate',
      conceptAr: 'التأكد دائماً من ترك نقلة قانونية لملك الخصم عند التقدم المادي.',
      conceptEn: 'Always verify the defending side retains a legal move before mate.',
      mistakeAr: 'محاصرة الملك بدون كش فيُهدر الفوز بتعادل مؤلم.',
      mistakeEn: 'Trapping the king off-check and throwing away a winning game.',
      quizAr: 'ما القاعدة السريعة لمنع الخنق عندما تفوق بملكة؟',
      quizEn: 'What quick check keeps you safe from accidental stalemate?',
    },
  ],
  strategy: [
    {
      fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7',
      arrow: ['c1', 'e3'],
      keyMoveSan: 'Be3',
      topicAr: 'نقاط الارتكاز والمركز',
      topicEn: 'Outposts & Central Dominance',
      conceptAr: 'وضع الحصان أو الفيل في مربع قوي لا تستطيع بيادق الخصم طرده منه.',
      conceptEn: 'Anchoring pieces on permanent squares immune to pawn attacks.',
      mistakeAr: 'قبول تبادلات تُسقط قطعتك النشطة مقابل قطعة خامدة.',
      mistakeEn: 'Trading an active minor piece for a passive defender.',
      quizAr: 'متى يصبح الحصان أقوى من الفيل على الرقعة؟',
      quizEn: 'When does a knight generally outperform a bishop?',
    },
    {
      fen: 'r2q1rk1/1pp1bppp/p1np1n2/4p3/4P3/1NN1B3/PPP1BPPP/R2Q1RK1 w - - 0 10',
      arrow: ['f2', 'f4'],
      keyMoveSan: 'f4',
      topicAr: 'التخطيط وتحسين أسوأ قطعة',
      topicEn: 'Improving Your Worst Piece',
      conceptAr: 'عندما لا يوجد تكتيك مباشر، ابحث عن أكثر قطعك خمولاً وأعد تفعيلها.',
      conceptEn: 'Without immediate tactics, maneuver your least active piece.',
      mistakeAr: 'الاندفاع بهجوم جناح دون تثبيت المركز أولاً.',
      mistakeEn: 'Launching a wing assault before stabilizing the center.',
      quizAr: 'ما السؤال الأول قبل وضع خطة في وسط المباراة؟',
      quizEn: 'What is the first question to ask when forming a plan?',
    },
  ],
  pawns: [
    {
      fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 10',
      arrow: ['d3', 'g6'],
      keyMoveSan: 'Bg5',
      topicAr: 'البيدق المعزول (IQP)',
      topicEn: 'Isolated Queen Pawn Mastery',
      conceptAr: 'يمنح مساحة وهجوماً ديناميكياً في الوسط، لكنه يصبح هدفاً في النهاية.',
      conceptEn: 'Grants dynamic space and open lines, yet needs defense in endgames.',
      mistakeAr: 'تبادل كل القطع وأنت تملك بيدقاً معزولاً.',
      mistakeEn: 'Simplifying into a dry endgame while holding an isolated pawn.',
      quizAr: 'ما المربع الأمثل لحصار البيدق المعزول أمامه؟',
      quizEn: 'Which square is ideal for blockading an isolated pawn?',
    },
    {
      fen: 'r1bqkb1r/pp3ppp/2n1pn2/2pp4/2PP4/2N2N2/PP2PPPP/R1BQKB1R w KQkq - 0 5',
      arrow: ['c4', 'd5'],
      keyMoveSan: 'cxd5',
      topicAr: 'سلاسل البيادق وكسر الوسط',
      topicEn: 'Pawn Chains & Central Breaks',
      conceptAr: 'اضرب قاعدة سلسلة بيادق الخصم لتحرير قطعك وتوسيع المساحة.',
      conceptEn: 'Challenge the base of the pawn chain to unlock your position.',
      mistakeAr: 'تجميد الرقعة دون تخطيط مسبق لفتح الأعمدة.',
      mistakeEn: 'Locking the structure without a concrete plan to open files.',
      quizAr: 'لماذا نضع الفيل خارج سلسلة البيادق إن أمكن؟',
      quizEn: 'Why develop bishops outside your own pawn chain first?',
    },
  ],
  traps: [
    {
      fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
      arrow: ['f1', 'c4'],
      keyMoveSan: 'Bc4',
      topicAr: 'فخاخ الافتتاح السريعة',
      topicEn: 'Sharp Opening Traps',
      conceptAr: 'تعرف على الفخاخ الكلاسيكية وكيفية تفاديها بانتشار سليم.',
      conceptEn: 'Recognize classic traps early and punish hasty opponents safely.',
      mistakeAr: 'أكل بيدق مسموم يفتح خطوطاً نحو ملكك.',
      mistakeEn: 'Grabbing a poisoned pawn that exposes your uncastled king.',
      quizAr: 'كيف تكتشف أن البيدق المعروض قد يكون طعماً؟',
      quizEn: 'What clue warns you that a free pawn is actually a trap?',
    },
    {
      fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
      arrow: ['h5', 'f7'],
      keyMoveSan: 'Qxf7#',
      topicAr: 'ردّ هجوم نابليون المبكر',
      topicEn: 'Refuting Early Queen Attacks',
      conceptAr: 'حماية e5 و f7 مع استغلال هجوم الملكة لاكتساب سرعة انتشار.',
      conceptEn: 'Defend e5 and f7 calmly while gaining tempi against the queen.',
      mistakeAr: 'دفع الحصان f6 قبل تأمين البيدق e5 أو المربع f7.',
      mistakeEn: 'Playing hasty countermoves that leave f7 completely undefended.',
      quizAr: 'ما أفضل رد دفاعي ضد Qh5 في النقلة الثانية؟',
      quizEn: 'Which calm move refutes early Qh5 setups immediately?',
    },
  ],
  masters: [
    {
      fen: '1r2r1k1/p4ppp/2p5/8/3R4/2B5/PPP2PPP/3R2K1 w - - 0 1',
      arrow: ['d4', 'd8'],
      keyMoveSan: 'Rd8',
      topicAr: 'مبادئ مورفي وكاسباروف',
      topicEn: 'Morphy & Kasparov Classics',
      conceptAr: 'حسم المباريات بالنشاط الكامل والتضحيات المحسوبة للسيطرة.',
      conceptEn: 'Decisive mastery through piece activity and calculated sacrifices.',
      mistakeAr: 'اللعب السلبي والاكتفاء بردود الأفعال ضد الأساطير.',
      mistakeEn: 'Passive defense that hands over the entire initiative.',
      quizAr: 'ما الصفة المشتركة بين أعظم هجمات الأساطير؟',
      quizEn: 'What trait unites history’s greatest attacking masterpieces?',
    },
    {
      fen: '5rk1/5ppp/8/8/8/2B5/4QPPP/4R1K1 w - - 0 1',
      arrow: ['e2', 'e8'],
      keyMoveSan: 'Qe8',
      topicAr: 'حسابات تال وفيشر وكارلسن',
      topicEn: 'Tal, Fischer & Carlsen Studies',
      conceptAr: 'الجمع بين الحدس الهجومي والدقة الميكانيكية في النهايات.',
      conceptEn: 'Blending sharp intuition with clinical endgame precision.',
      mistakeAr: 'إهمال دراسة المباريات الخالدة والاكتفاء بالبليتز العشوائي.',
      mistakeEn: 'Relying only on fast blitz without reviewing classic games.',
      quizAr: 'كيف تستفيد من دراسة مباراة أستاذ عالمي خلال 10 دقائق؟',
      quizEn: 'How should you study a master game in 10 focused minutes?',
    },
  ],
};

function getTrackMeta(id: number) {
  for (const t of DECK_TRACKS) {
    if (t.id !== 'all' && id >= t.startId && id <= t.endId) return t;
  }
  return DECK_TRACKS[1];
}

export function getAcademyDeckSummary(rawId: number): AcademyDeck {
  const id = Math.max(1, Math.min(TOTAL_ACADEMY_DECKS, Math.floor(rawId)));
  const trackMeta = getTrackMeta(id);
  const track = trackMeta.id as Exclude<DeckTrackId, 'all'>;
  const templates = TRACK_TEMPLATES[track];
  const localIdx = id - trackMeta.startId;
  const tpl = templates[localIdx % templates.length];
  const tier = localIdx < 40 ? 0 : localIdx < 85 ? 1 : 2;
  const lessonNum = localIdx + 1;

  const levelAr = tier === 0 ? 'مبتدئ' : tier === 1 ? 'متوسط' : 'متقدم';
  const levelEn = tier === 0 ? 'Beginner' : tier === 1 ? 'Intermediate' : 'Advanced';

  return {
    id,
    track,
    trackLabelAr: trackMeta.labelAr,
    trackLabelEn: trackMeta.labelEn,
    levelAr,
    levelEn,
    titleAr: `${tpl.topicAr} — عرض #${lessonNum}`,
    titleEn: `${tpl.topicEn} — Deck #${lessonNum}`,
    subtitleAr: `حقيبة تدريبية احترافية · ${levelAr} · 6 شرائح PowerPoint جاهزة`,
    subtitleEn: `Pro Academy Slides · ${levelEn} · 6 Editable PowerPoint Slides`,
    coverFen: tpl.fen,
    accentHex: trackMeta.accentHex,
    slidesCount: 6,
    estimatedMinutes: 10 + (localIdx % 16),
  };
}

export function getAcademyDeckSlides(rawId: number): DeckSlide[] {
  const summary = getAcademyDeckSummary(rawId);
  const trackMeta = getTrackMeta(summary.id);
  const templates = TRACK_TEMPLATES[summary.track];
  const localIdx = summary.id - trackMeta.startId;
  const tpl = templates[localIdx % templates.length];

  return [
    {
      slideNumber: 1,
      kind: 'cover',
      titleAr: summary.titleAr,
      titleEn: summary.titleEn,
      bulletsAr: [
        `المسار: ${summary.trackLabelAr}`,
        `المستوى: ${summary.levelAr}`,
        `المدة المقترحة للحصة: ${summary.estimatedMinutes} دقيقة`,
      ],
      bulletsEn: [
        `Track: ${summary.trackLabelEn}`,
        `Level: ${summary.levelEn}`,
        `Recommended session: ${summary.estimatedMinutes} min`,
      ],
      fen: tpl.fen,
      highlightSquares: tpl.arrow,
      notesAr: `ابدأ الحصة بسؤال الطلاب عن تقييم الموقف المعروض قبل كشف الفكرة الأساسية.`,
      notesEn: `Kick off by asking students to evaluate the position before revealing the main idea.`,
    },
    {
      slideNumber: 2,
      kind: 'concept',
      titleAr: 'الفكرة الاستراتيجية الأساسية',
      titleEn: 'Core Strategic Concept',
      bulletsAr: [
        tpl.conceptAr,
        'حدّد دائماً القطعة الأنشط وأضعف مربع في معسكر الخصم.',
        'تحقق من النقلات الإجبارية (كش، أخذ، تهديد) في كل موقف.',
      ],
      bulletsEn: [
        tpl.conceptEn,
        'Always spot the most active piece and weakest target square.',
        'Scan forcing moves first: checks, captures, and direct threats.',
      ],
      notesAr: 'اطلب من الطلاب ترديد القاعدة بصوت عالٍ وربطها بمباراة حقيقية لعبوها.',
      notesEn: 'Have learners summarize this rule in their own words and link it to their own games.',
    },
    {
      slideNumber: 3,
      kind: 'board',
      titleAr: `النموذج التطبيقي على الرقعة (${tpl.keyMoveSan})`,
      titleEn: `Interactive Board Study (${tpl.keyMoveSan})`,
      bulletsAr: [
        `النقلة المفتاحية في الموقف: ${tpl.keyMoveSan}`,
        'تابع السهم الأخضر على الرقعة لفهم مسار الفكرة.',
        'ناقش رد الخصم الأقوى بعد تنفيذ النقلة.',
      ],
      bulletsEn: [
        `Key move in this position: ${tpl.keyMoveSan}`,
        'Follow the green arrow to trace the tactical/positional aim.',
        'Discuss the opponent’s strongest defensive reply.',
      ],
      fen: tpl.fen,
      highlightSquares: tpl.arrow,
      keyMoveSan: tpl.keyMoveSan,
      notesAr: `ركّز على سبب تفوق ${tpl.keyMoveSan} مقارنة بالنقلات البطيئة.`,
      notesEn: `Highlight why ${tpl.keyMoveSan} outperforms slower alternatives.`,
    },
    {
      slideNumber: 4,
      kind: 'comparison',
      titleAr: 'الخطأ الشائع مقابل الخطة المثالية',
      titleEn: 'Common Mistake vs Best Plan',
      bulletsAr: [
        `تجنّب: ${tpl.mistakeAr}`,
        `نفّذ: ${tpl.conceptAr}`,
        'راقب تنسيق قطعك وتأكد من عدم ترك أي قطعة معلّقة.',
      ],
      bulletsEn: [
        `Avoid: ${tpl.mistakeEn}`,
        `Play: ${tpl.conceptEn}`,
        'Verify coordination so no piece is left undefended.',
      ],
      notesAr: 'قارن بين النتيجتين بعد 3 نقلات لإيضاح الفرق العملي للطلاب.',
      notesEn: 'Compare both paths 3 moves deeper so students feel the practical difference.',
    },
    {
      slideNumber: 5,
      kind: 'quiz',
      titleAr: 'سؤال تفاعلي للطلاب',
      titleEn: 'Live Classroom Quiz',
      bulletsAr: [
        tpl.quizAr,
        'أعطِ الطلاب دقيقة واحدة للتفكير الصامت قبل الإجابة.',
        `الإجابة النموذجية ترتبط مباشرة بـ: ${tpl.keyMoveSan}`,
      ],
      bulletsEn: [
        tpl.quizEn,
        'Give learners 60 seconds of quiet thinking time before sharing.',
        `Model solution directly connects to: ${tpl.keyMoveSan}`,
      ],
      fen: tpl.fen,
      notesAr: 'شجّع الطلاب على تبرير إجاباتهم لا الاكتفاء بذكر اسم المربع فقط.',
      notesEn: 'Ask students to explain their reasoning instead of guessing squares.',
    },
    {
      slideNumber: 6,
      kind: 'summary',
      titleAr: 'الخلاصة والواجب التدريبي',
      titleEn: 'Takeaways & Homework',
      bulletsAr: [
        `طبّق فكرة (${tpl.topicAr}) في مباراتين سريعـتين اليوم.`,
        'راجع أخطاءك عبر محرك Stockfish 19 Lite داخل شطرنج العرب.',
        'حل 5 ألغاز مرتبطة بنفس المسار قبل الحصة القادمة.',
      ],
      bulletsEn: [
        `Apply ${tpl.topicEn} ideas in two rapid games today.`,
        'Review mistakes using Stockfish 19 Lite inside ArabChess Arena.',
        'Solve 5 themed puzzles before the next training session.',
      ],
      notesAr: 'اختم العرض بتحديد موعد التدريب القادم وتذكير الطلاب بتدوين ملاحظاتهم في دفتر الدراسة.',
      notesEn: 'Close by assigning the next session goal and reminding learners to log ideas in their Notebook.',
    },
  ];
}
