export interface ImmortalGame {
  id: string;
  titleAr: string;
  titleEn: string;
  white: string;
  black: string;
  year: number;
  eventAr: string;
  eventEn: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  eco: string;
  storyAr: string;
  storyEn: string;
  pgn: string;
}

export interface GlossaryTerm {
  id: string;
  termAr: string;
  termEn: string;
  category: 'tactics' | 'strategy' | 'endgame' | 'rules';
  defAr: string;
  defEn: string;
}

export interface ChessIqQuestion {
  id: string;
  questionAr: string;
  questionEn: string;
  optionsAr: string[];
  optionsEn: string[];
  answerIdx: number;
  explainAr: string;
  explainEn: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface GoldenRuleGroup {
  id: 'opening' | 'middlegame' | 'endgame';
  titleAr: string;
  titleEn: string;
  accentHex: string;
  rules: Array<{ ar: string; en: string }>;
}

export const IMMORTAL_GAMES: ImmortalGame[] = [
  {
    id: 'opera-1858',
    titleAr: 'مباراة الأوبرا',
    titleEn: 'The Opera Game',
    white: 'Paul Morphy',
    black: 'Duke Karl & Count Isouard',
    year: 1858,
    eventAr: 'باريس',
    eventEn: 'Paris',
    result: '1-0',
    eco: 'C41',
    storyAr: 'نموذج خالد في سرعة الانتشار والسيطرة على الأعمدة المفتوحة والتضحية بالملكة لإيصال كش مات بالقلعة والفيل.',
    storyEn: 'A timeless showcase of rapid development, open files, and a decisive queen sacrifice leading to mate.',
    pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#',
  },
  {
    id: 'immortal-1851',
    titleAr: 'المباراة الخالدة',
    titleEn: 'The Immortal Game',
    white: 'Adolf Anderssen',
    black: 'Lionel Kieseritzky',
    year: 1851,
    eventAr: 'لندن',
    eventEn: 'London',
    result: '1-0',
    eco: 'C33',
    storyAr: 'هجوم جريء ضحى فيه الأبيض بقلعتيه وفيله وملكته لإنهاء المباراة بكش مات وسط الرقعة بقطع صغيرة.',
    storyEn: 'A daring kingside attack featuring sacrifices of both rooks, a bishop, and the queen to force mate.',
    pgn: '1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#',
  },
  {
    id: 'evergreen-1852',
    titleAr: 'المباراة دائمة الخضرة',
    titleEn: 'The Evergreen Game',
    white: 'Adolf Anderssen',
    black: 'Jean Dufresne',
    year: 1852,
    eventAr: 'برلين',
    eventEn: 'Berlin',
    result: '1-0',
    eco: 'C52',
    storyAr: 'واحدة من أمتع المباريات الهجومية في افتتاح إيفانز جامبيت مع سلسلة نقلات إجبارية مذهلة.',
    storyEn: 'A thrilling Evans Gambit attack crowned by a forcing queen sacrifice and discovered check finish.',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7#',
  },
  {
    id: 'century-1956',
    titleAr: 'مباراة القرن',
    titleEn: 'Game of the Century',
    white: 'Donald Byrne',
    black: 'Bobby Fischer',
    year: 1956,
    eventAr: 'نيويورك',
    eventEn: 'New York',
    result: '0-1',
    eco: 'D92',
    storyAr: 'أبدع بوبي فيشر في سن الثالثة عشرة بتضحية ملكة مبكرة أبهرت عالم الشطرنج وقلبت الموقف لصالحه.',
    storyEn: 'At age 13, Bobby Fischer unleashed a bold queen sacrifice that dismantled White’s position completely.',
    pgn: '1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2#',
  },
  {
    id: 'legal-mate',
    titleAr: 'فخ ليغال الكلاسيكي',
    titleEn: "Legal's Trap",
    white: 'Sire de Legal',
    black: 'Saint Brie',
    year: 1750,
    eventAr: 'باريس',
    eventEn: 'Paris',
    result: '1-0',
    eco: 'C41',
    storyAr: 'أشهر فخ تكتيكي في افتتاحية الشطرنج: تضحية سريعة بالملكة مقابل كش مات خاطف بثلاث قطع خفيفة.',
    storyEn: 'The classic opening trap: ignoring a pin on the knight to deliver a swift minor-piece mate.',
    pgn: '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#',
  },
  {
    id: 'fools-lesson',
    titleAr: 'مات السقوط السريع',
    titleEn: "Scholar's Trap Refuted",
    white: 'Classic Attack',
    black: 'Defense Study',
    year: 1890,
    eventAr: 'مباراة تعليمية',
    eventEn: 'Study Game',
    result: '1-0',
    eco: 'C20',
    storyAr: 'مباراة قصيرة توضّح خطورة تجاهل حماية المربع الضعيف f7 أمام هجوم الملكة والفيل.',
    storyEn: 'A brisk warning about leaving the f7 square undefended against early queen and bishop pressure.',
    pgn: '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#',
  },
  {
    id: 'retis-mate-1910',
    titleAr: 'تحفة ريتي في فيينا',
    titleEn: "Reti's Vienna Mini",
    white: 'Richard Reti',
    black: 'Savielly Tartakower',
    year: 1910,
    eventAr: 'فيينا',
    eventEn: 'Vienna',
    result: '1-0',
    eco: 'B15',
    storyAr: 'مباراة خاطفة من 11 نقلة تنتهي بكش مات مزدوج بالقلعة والفيل بعد تضحية جريئة بالملكة.',
    storyEn: 'An eleven-move miniature concluding with a crisp double checkmate by rook and bishop.',
    pgn: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Qd3 e5 6. dxe5 Qa5+ 7. Bd2 Qxe5 8. O-O-O Nxe4 9. Qd8+ Kxd8 10. Bg5+ Kc7 11. Bd8#',
  },
  {
    id: 'gibbons-mini-1931',
    titleAr: 'ضربة كارو كان الخاطفة',
    titleEn: 'Caro-Kann Smothered Mate',
    white: 'Classical White',
    black: 'Classical Black',
    year: 1931,
    eventAr: 'بطولة أوروبية',
    eventEn: 'European Match',
    result: '1-0',
    eco: 'B17',
    storyAr: 'تطبيق مثالي لفكرة كش مات الخنق بالحصان حين يحبس الملك بين قطعه في الوسط.',
    storyEn: 'A textbook demonstration of a smothered knight mate trapping the king behind its own pieces.',
    pgn: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Qe2 Ngf6 6. Nd6#',
  },
];

export const CHESS_GLOSSARY: GlossaryTerm[] = [
  { id: 'fork', termAr: 'شوكة (Fork)', termEn: 'Fork', category: 'tactics', defAr: 'مهاجمة قطعتين أو أكثر من قطع الخصم في آنٍ واحد بقطعة واحدة.', defEn: 'Attacking two or more enemy pieces simultaneously with a single piece.' },
  { id: 'pin', termAr: 'تثبيت (Pin)', termEn: 'Pin', category: 'tactics', defAr: 'شلّ حركة قطعة لأن تحريكها يكشف ملكاً أو قطعة أثمن خلفها.', defEn: 'Restricting a piece whose move would expose a king or higher-value piece behind it.' },
  { id: 'skewer', termAr: 'سيخ (Skewer)', termEn: 'Skewer', category: 'tactics', defAr: 'مهاجمة قطعة ثمينة لإجبارها على الابتعاد وكشف قطعة أقل قيمة خلفها.', defEn: 'Attacking a valuable piece to force it aside and capture the piece behind it.' },
  { id: 'discovered', termAr: 'هجوم مكشوف', termEn: 'Discovered Attack', category: 'tactics', defAr: 'تحريك قطعة لفتح مسار هجومي أو كش من قطعة أخرى كانت خلفها.', defEn: 'Moving one piece to uncover an attack or check from another piece behind it.' },
  { id: 'zugzwang', termAr: 'تسوغتسفانغ', termEn: 'Zugzwang', category: 'endgame', defAr: 'وضع يكون فيه كل دور متاح للخصم مُضراً به، وأفضل ما يتمناه هو تمرير الدور.', defEn: 'A state where any legal move worsens a player’s position.' },
  { id: 'opposition', termAr: 'المقابلة (Opposition)', termEn: 'Opposition', category: 'endgame', defAr: 'وقوف الملكين متقابلين يفصل بينهما مربع واحد للتحكم في مربعات العبور.', defEn: 'Kings facing each other with one square between them to control key squares.' },
  { id: 'passed-pawn', termAr: 'بيدق سالك', termEn: 'Passed Pawn', category: 'endgame', defAr: 'بيدق لا يعترض طريقه أي بيدق خصم في عموده أو العمودين المجاورين.', defEn: 'A pawn with no enemy pawns able to block or capture it on its path to promotion.' },
  { id: 'fianchetto', termAr: 'فيانكيتو', termEn: 'Fianchetto', category: 'strategy', defAr: 'تطوير الفيل عبر جناح الرقعة بوضعه على b2 أو g2 أو b7 أو g7.', defEn: 'Developing a bishop to the long diagonal on b2, g2, b7, or g7.' },
  { id: 'outpost', termAr: 'نقطة ارتكاز', termEn: 'Outpost', category: 'strategy', defAr: 'مربع متقدم محمي ببيدق لا يمكن لبيادق الخصم طرد القطعة منه.', defEn: 'A strong square protected by a pawn where enemy pawns cannot drive a piece away.' },
  { id: 'tempo', termAr: 'تيمبو (Tempo)', termEn: 'Tempo', category: 'strategy', defAr: 'كسب نقلة أو خطوة زمنية عبر تهديد يجبر الخصم على إضاعة دوره.', defEn: 'A unit of time gained or lost by forcing an opponent to react.' },
  { id: 'gambit', termAr: 'جامبيت', termEn: 'Gambit', category: 'strategy', defAr: 'التضحية ببيدق أو قطعة في الافتتاح مقابل انتشار أسرع أو هجوم.', defEn: 'Offering material in the opening in exchange for initiative or rapid development.' },
  { id: 'en-passant', termAr: 'الأخذ بالتجاوز', termEn: 'En Passant', category: 'rules', defAr: 'أسر بيدق خصم قفز مربعين بجوار بيدقك وكأنه تحرك مربعاً واحداً فقط.', defEn: 'A special pawn capture immediately after an enemy pawn advances two squares beside it.' },
  { id: 'castling', termAr: 'التبييت', termEn: 'Castling', category: 'rules', defAr: 'نقلة مزدوجة تحمي الملك وتدخل القلعة في اللعب بشرط عدم تحركهما مسبقاً.', defEn: 'A king-and-rook safety move allowed when neither piece has moved and the path is safe.' },
  { id: 'stalemate', termAr: 'تعادل بالخنق', termEn: 'Stalemate', category: 'rules', defAr: 'عدم وجود أي نقلة قانونية للاعب مع عدم تعرض ملكه للكش، فينتهي الدور تعادلاً.', defEn: 'A draw occurring when the side to move is not in check yet has no legal moves.' },
  { id: 'smothered', termAr: 'كش مات الخنق', termEn: 'Smothered Mate', category: 'tactics', defAr: 'مات ينفذه الحصان حين يكون ملك الخصم محاطاً بقطعه فلا يجد مهرباً.', defEn: 'A knight checkmate where the king is completely boxed in by its own pieces.' },
  { id: 'back-rank', termAr: 'مات الصف الخلفي', termEn: 'Back-Rank Mate', category: 'tactics', defAr: 'كش مات بالقلعة أو الملكة في الصف الأول أو الثامن خلف جدار البيادق.', defEn: 'Checkmate delivered on the first or eighth rank when pawns trap the king.' },
  { id: 'deflection', termAr: 'إبعاد (Deflection)', termEn: 'Deflection', category: 'tactics', defAr: 'استدراج قطعة مدافعة لترك مهمتها الأساسية عبر تهديد أو تضحية.', defEn: 'Luring a defending piece away from a critical square or duty.' },
  { id: 'decoy', termAr: 'طُعم (Decoy)', termEn: 'Decoy', category: 'tactics', defAr: 'إجبار قطعة أو ملك الخصم على التحرك إلى مربع سيء تكتيكياً.', defEn: 'Forcing an enemy piece or king onto a vulnerable square.' },
  { id: 'zwischenzug', termAr: 'نقلة بينية', termEn: 'Intermezzo', category: 'tactics', defAr: 'نقلة مفاجئة بتهديد قوي تتوسط تسلسلاً متوقعاً قبل استكمال الأخذ.', defEn: 'An unexpected forcing move inserted before completing an expected recapture.' },
  { id: 'isolated-pawn', termAr: 'بيدق معزول', termEn: 'Isolated Pawn', category: 'strategy', defAr: 'بيدق لا يجد بيادق صديقة في العمودين المجاورين لحمايته.', defEn: 'A pawn with no friendly pawns on adjacent files to defend it.' },
  { id: 'doubled-pawns', termAr: 'بيادق مضاعفة', termEn: 'Doubled Pawns', category: 'strategy', defAr: 'بيدقان من نفس اللون يقفان في عمود واحد خلف بعضهما.', defEn: 'Two pawns of the same color positioned on the same file.' },
  { id: 'battery', termAr: 'بطارية هجومية', termEn: 'Battery', category: 'strategy', defAr: 'اصطفاف قطعتين بعيدتي المدى كقلعتين أو فيل وملكة على خط واحد.', defEn: 'Aligning two long-range pieces along the same file, rank, or diagonal.' },
  { id: 'promotion', termAr: 'الترقية', termEn: 'Promotion', category: 'rules', defAr: 'تحويل البيدق عند بلوغه الصف الأخير إلى ملكة أو قلعة أو فيل أو حصان.', defEn: 'Transforming a pawn reaching the final rank into a queen, rook, bishop, or knight.' },
  { id: 'triangulation', termAr: 'التثليث', termEn: 'Triangulation', category: 'endgame', defAr: 'مناورة بالملك في شكل مثلث لتضييع نقلة ووضع الخصم في وضع حرج.', defEn: 'A king maneuver moving in a triangle to lose a tempo and put the opponent in zugzwang.' },
];

export const CHESS_IQ_QUESTIONS: ChessIqQuestion[] = [
  {
    id: 'iq1',
    questionAr: 'ما هو الهدف الأساسي في افتتاحية الشطرنج؟',
    questionEn: 'What is the main objective in the chess opening?',
    optionsAr: ['السيطرة على المركز ونشر القطع وحماية الملك', 'تحريك الملكة في كل نقلة', 'أخذ أكبر عدد من بيادق الحواف', 'دفع كل البيادق للأمام'],
    optionsEn: ['Control the center, develop pieces, and castle', 'Move the queen every turn', 'Capture edge pawns first', 'Push every pawn forward'],
    answerIdx: 0,
    explainAr: 'المبادئ الذهبية للافتتاح: السيطرة على الوسط، نشر القطع الخفيفة، والتبييت المبكر.',
    explainEn: 'Core opening goals are center control, swift development, and early king safety.',
    difficulty: 'easy',
  },
  {
    id: 'iq2',
    questionAr: 'أي قطعة هي الوحيدة القادرة على القفز فوق القطع الأخرى؟',
    questionEn: 'Which piece is the only one that can jump over others?',
    optionsAr: ['الفيل', 'القلعة', 'الحصان', 'الملكة'],
    optionsEn: ['Bishop', 'Rook', 'Knight', 'Queen'],
    answerIdx: 2,
    explainAr: 'الحصان يتحرك على شكل حرف L ويستطيع القفز فوق القطع الصديقة والخصمة.',
    explainEn: 'The knight moves in an L-shape and jumps cleanly over occupied squares.',
    difficulty: 'easy',
  },
  {
    id: 'iq3',
    questionAr: 'ما قيمة القلعة التقريبية مقارنة بالبيادق؟',
    questionEn: 'What is the standard material value of a rook?',
    optionsAr: ['3 بيادق', '5 بيادق', '7 بيادق', '9 بيادق'],
    optionsEn: ['3 pawns', '5 pawns', '7 pawns', '9 pawns'],
    answerIdx: 1,
    explainAr: 'القيم القياسية: بيدق 1، حصان/فيل 3، قلعة 5، ملكة 9.',
    explainEn: 'Standard values: pawn 1, knight/bishop 3, rook 5, queen 9.',
    difficulty: 'easy',
  },
  {
    id: 'iq4',
    questionAr: 'ماذا يسمى الوضع حين يكون الخصم مضطراً للتحرك وأي نقلة تُضعف موقفه؟',
    questionEn: 'What do we call a position where any legal move hurts the player?',
    optionsAr: ['التثبيت', 'الخنق (Stalemate)', 'تسوغتسفانغ (Zugzwang)', 'الفيانكيتو'],
    optionsEn: ['Pin', 'Stalemate', 'Zugzwang', 'Fianchetto'],
    answerIdx: 2,
    explainAr: 'تسوغتسفانغ سلاح حاسم في نهايات البيادق والملوك.',
    explainEn: 'Zugzwang is a decisive weapon especially in king-and-pawn endgames.',
    difficulty: 'medium',
  },
  {
    id: 'iq5',
    questionAr: 'أين توضع القلاع عادةً في وسط المباراة؟',
    questionEn: 'Where do rooks belong most actively in the middlegame?',
    optionsAr: ['على الحواف المغلقة', 'على الأعمدة المفتوحة وشبه المفتوحة', 'خلف البيادق غير المتحركة', 'في الصف الثالث دائماً'],
    optionsEn: ['On closed edges', 'On open and semi-open files', 'Behind unmoved pawns', 'Always on the third rank'],
    answerIdx: 1,
    explainAr: 'الأعمدة المفتوحة تمنح القلاع نشاطاً وقوة اختراق للصف السابع أو الثامن.',
    explainEn: 'Open files maximize rook mobility and entry into the seventh rank.',
    difficulty: 'medium',
  },
  {
    id: 'iq6',
    questionAr: 'لماذا يعتبر وجود الفيلين معاً (ثنائي الفيلة) ميزة غالباً؟',
    questionEn: 'Why is the bishop pair usually considered an advantage?',
    optionsAr: ['لأنهما يغطيان المربعات الفاتحة والداكنة معاً', 'لأنهما أسرع من الحصان في البداية فقط', 'لأن الفيل يعادل القلعة', 'لأنهما لا يمكن أسرهما'],
    optionsEn: ['They cover both light and dark squares', 'They move like queens', 'Each equals a rook', 'They cannot be traded'],
    answerIdx: 0,
    explainAr: 'في المواقف المفتوحة يتعاون الفيلان للسيطرة على كامل ألوان الرقعة.',
    explainEn: 'In open positions, two bishops coordinate to dominate both square colors.',
    difficulty: 'medium',
  },
  {
    id: 'iq7',
    questionAr: 'في قاعدة المربع بنهايات البيدق، متى يلحق الملك بالبيدق السالك؟',
    questionEn: 'In king-and-pawn endgames, when can a king stop a passed pawn?',
    optionsAr: ['إذا دخل مربع البيدق قبل تقدمه', 'إذا كان بعيداً 5 مربعات', 'إذا تحرك قطرياً فقط', 'لا يلحقه أبداً'],
    optionsEn: ['When it steps inside the pawn’s square', 'When 5 files away', 'Only diagonally', 'Never'],
    answerIdx: 0,
    explainAr: 'رسم مربع ذهني من البيدق حتى صف الترقية يحسم سريعاً إن كان الملك سيوقفه.',
    explainEn: 'The Rule of the Square lets you calculate pawn races instantly.',
    difficulty: 'hard',
  },
  {
    id: 'iq8',
    questionAr: 'ما هو التصرف الأفضل إذا كانت قطع خصمك كلها في جهة الملك وملكك في أمان؟',
    questionEn: 'How should you respond to a premature flank attack when your king is safe?',
    optionsAr: ['الهجوم المضاد في الوسط', 'التراجع بكل القطع للخلف', 'تضييع النقلات بالانتظار', 'تقديم بيادق الملك بعشوائية'],
    optionsEn: ['Counterattack in the center', 'Retreat every piece', 'Pass tempo passively', 'Push random wing pawns'],
    answerIdx: 0,
    explainAr: 'القاعدة الكلاسيكية تقول: يُقابل هجوم الجناح برد فعل حاسم في المركز.',
    explainEn: 'A classic rule: answer a wing attack with a central counterstrike.',
    difficulty: 'hard',
  },
  {
    id: 'iq9',
    questionAr: 'أي نتيجة تحصل عند تكرار نفس الموقف ثلاث مرات بنفس حق التبييت والأخذ بالتجاوز؟',
    questionEn: 'What result applies upon threefold repetition of the same position?',
    optionsAr: ['فوز الأبيض', 'فوز الأسود', 'تعادل', 'تُعاد المباراة تلقائياً'],
    optionsEn: ['White wins', 'Black wins', 'Draw', 'Mandatory rematch'],
    answerIdx: 2,
    explainAr: 'تكرار الوضعية ثلاث مرات يتيح المطالبة بالتعادل قانونياً.',
    explainEn: 'Threefold repetition entitles either player to claim a draw.',
    difficulty: 'easy',
  },
  {
    id: 'iq10',
    questionAr: 'في هجوم التثبيت المطلق (Absolute Pin)، متى يكون تحريك القطعة المثبتة ممنوعاً؟',
    questionEn: 'In an absolute pin, what makes moving the pinned piece illegal?',
    optionsAr: ['إذا كان الملك خلفها مباشرة', 'إذا كانت الملكة خلفها', 'إذا كانت القلعة خلفها', 'إذا كانت في المركز'],
    optionsEn: ['The king sits directly behind it', 'The queen is behind it', 'A rook is behind it', 'It stands in the center'],
    answerIdx: 0,
    explainAr: 'لا يُسمح قانونياً بأي نقلة تترك الملك في حالة كش.',
    explainEn: 'Chess rules forbid any move that exposes your own king to check.',
    difficulty: 'medium',
  },
];

export const GOLDEN_RULES: GoldenRuleGroup[] = [
  {
    id: 'opening',
    titleAr: 'قواعد الافتتاح الذهبية',
    titleEn: 'Opening Golden Rules',
    accentHex: '#81b64c',
    rules: [
      { ar: 'سيطر على المربعات الوسطى (e4, d4, e5, d5) منذ النقلة الأولى.', en: 'Fight for the center squares (e4, d4, e5, d5) right away.' },
      { ar: 'انشر الحصانين والفيلين قبل التفكير بتحريك الملكة مبكراً.', en: 'Develop knights and bishops before launching early queen raids.' },
      { ar: 'بيّت مبكراً لحماية الملك وربط القلعتين.', en: 'Castle early to safeguard the king and connect your rooks.' },
      { ar: 'تجنب تحريك نفس القطعة عدة مرات في الافتتاح دون سبب تكتيكي.', en: 'Avoid moving the same piece repeatedly without tactical gain.' },
      { ar: 'لا تضعف محيط ملكك بدفع بيادق الجناح بدون داعٍ.', en: 'Do not needlessly weaken your king’s pawn shield.' },
    ],
  },
  {
    id: 'middlegame',
    titleAr: 'قواعد وسط المباراة',
    titleEn: 'Middlegame Golden Rules',
    accentHex: '#5fa4c7',
    rules: [
      { ar: 'تحقق دائماً من النقلات الإجبارية: كش، أخذ، تهديد.', en: 'Always scan forcing moves first: checks, captures, and threats.' },
      { ar: 'ضع القلاع على الأعمدة المفتوحة واستهدف الصف السابع.', en: 'Place rooks on open files and aim for the seventh rank.' },
      { ar: 'حسّن موقع أسوأ قطعة لديك إن لم تجد ضربة فورية.', en: 'When there is no tactic, improve your least active piece.' },
      { ar: 'رد على هجوم الجناح بهجوم مضاد في وسط الرقعة.', en: 'Meet a flank attack with a counterstrike in the center.' },
      { ar: 'لا تقبل تبادل القطع عندما تمتلك مساحة أكبر أو هجوماً.', en: 'Avoid trading pieces when you hold space or attacking chances.' },
    ],
  },
  {
    id: 'endgame',
    titleAr: 'قواعد النهايات الحاسمة',
    titleEn: 'Endgame Golden Rules',
    accentHex: '#f7c045',
    rules: [
      { ar: 'الملك يتحول إلى قطعة هجومية رئيسية — أدخله للوسط فوراً.', en: 'Activate your king immediately; it becomes a fighting piece.' },
      { ar: 'اصنع بيدقاً سالكاً وادفعه مع دعمه بالملك والقطع.', en: 'Create and push passed pawns supported by your king.' },
      { ar: 'تذكر قاعدة المقابلة (Opposition) في نهايات البيادق.', en: 'Master opposition to escort pawns to promotion.' },
      { ar: 'ضع القلاع خلف البيادق السالكة سواء لك أو لخصمك.', en: 'Keep rooks behind passed pawns—yours and your opponent’s.' },
      { ar: 'راقب خطر التعادل بالخنق (Stalemate) عندما تتقدم بمادة كبيرة.', en: 'Watch out for stalemate when converting a decisive advantage.' },
    ],
  },
];

export const DAILY_ROUTINE_ITEMS = [
  { id: 'puzzles-5', ar: 'حل 5 ألغاز تكتيكية بتركيز كامل', en: 'Solve 5 tactical puzzles carefully' },
  { id: 'rush-1', ar: 'لعب جولة سباق ألغاز (3 دقائق)', en: 'Play one 3-minute Puzzle Rush run' },
  { id: 'opening-1', ar: 'مراجعة افتتاح واحد وتطبيقه بالتدريب', en: 'Drill one opening variation' },
  { id: 'immortal-1', ar: 'تصفّح مباراة خالدة من المتحف', en: 'Replay one classic game in the Museum' },
  { id: 'review-1', ar: 'مراجعة مباراة واحدة وكشف الأخطاء', en: 'Review one played game and spot blunders' },
  { id: 'endgame-1', ar: 'تدريب نهاية واحدة ضد المحرك أو معركة ذهنية', en: 'Practice one endgame drill or IQ check' },
];
