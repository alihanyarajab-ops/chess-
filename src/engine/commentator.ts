import { Chess } from 'chess.js';
import { CommentaryPayload, MoveClassification, RecordedClipCategory } from '../types/chess';

const PIECE_AR: Record<string, string> = {
  p: 'البيدق',
  n: 'الحصان',
  b: 'الفيل',
  r: 'القلعة',
  q: 'الوزير',
  k: 'الملك',
};

const PIECE_EN: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function detectTacticalHints(fenAfter: string, moverColor: 'w' | 'b') {
  const chess = new Chess(fenAfter);
  const inCheck = chess.inCheck();
  const isMate = chess.isCheckmate();
  const isDraw = chess.isDraw() || chess.isStalemate();
  const enemyColor = moverColor === 'w' ? 'b' : 'w';

  const board = chess.board();
  let attackedEnemyCount = 0;
  let passedPawnCount = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const sq = `${'abcdefgh'[c]}${8 - r}`;
      if (p.color === enemyColor && (p.type === 'q' || p.type === 'r' || p.type === 'n' || p.type === 'b')) {
        if (chess.isAttacked(sq as never, moverColor)) {
          attackedEnemyCount++;
        }
      }
      if (p.color === moverColor && p.type === 'p') {
        if ((moverColor === 'w' && r <= 2) || (moverColor === 'b' && r >= 5)) {
          passedPawnCount++;
        }
      }
    }
  }

  return {
    inCheck,
    isMate,
    isDraw,
    isForkThreat: attackedEnemyCount >= 2,
    hasAdvancedPawn: passedPawnCount > 0,
  };
}

export interface CommentaryInput {
  fenBefore: string;
  fenAfter: string;
  san: string;
  piece: string;
  captured?: string;
  color: 'w' | 'b';
  evalBeforeCp: number;
  evalAfterCp: number;
  mateIn: number | null;
  classification?: MoveClassification;
  openingNameAr?: string;
  openingNameEn?: string;
  bestMoveSan?: string;
  moveNumber: number;
  style?: 'derradji' | 'coach' | 'classic';
}

// Expressive, natural human-sounding commentary designed for live Gemini 3.8 TTS vocal performance
export function generateInstantCommentary(input: CommentaryInput): CommentaryPayload {
  const {
    fenAfter,
    san,
    piece,
    captured,
    color,
    evalBeforeCp,
    evalAfterCp,
    mateIn,
    classification,
    openingNameAr,
    openingNameEn,
    bestMoveSan,
    style = 'derradji',
  } = input;

  const sideAr = color === 'w' ? 'الأبيض' : 'الأسود';
  const sideEn = color === 'w' ? 'White' : 'Black';
  const pieceAr = PIECE_AR[piece] || 'القطعة';
  const pieceEn = PIECE_EN[piece] || 'piece';
  const capturedAr = captured ? PIECE_AR[captured] || 'قطعة' : '';
  const capturedEn = captured ? PIECE_EN[captured] || 'piece' : '';

  const tactics = detectTacticalHints(fenAfter, color);
  const swing = (color === 'w' ? 1 : -1) * (evalAfterCp - evalBeforeCp);
  const evalDisplay =
    mateIn !== null
      ? `#${Math.abs(mateIn)}`
      : `${evalAfterCp >= 0 ? '+' : ''}${(evalAfterCp / 100).toFixed(1)}`;

  const payload = (
    textAr: string,
    textEn: string,
    coachAr: string,
    coachEn: string,
    excitement: CommentaryPayload['excitement'],
    clipCategory: RecordedClipCategory
  ): CommentaryPayload => ({
    textAr,
    textEn,
    coachAr,
    coachEn,
    excitement,
    source: 'recorded',
    clipCategory,
  });

  if (tactics.isMate) {
    return payload(
      pick([
        `يا الله… كش مات! انتهت الحكاية يا سادة على يد ${sideAr} بالنقلة الخالدة ${san}!`,
        `كش مات يا إلهي! نهاية سينمائية مذهلة يوقّع عليها ${sideAr} عبر ${san}!`,
        `وليس بعد هذا الكلام كلام… كش مات حاسم بـ ${san}!`,
      ]),
      pick([
        `Oh my goodness… checkmate! ${san} closes out the battle in unforgettable style for ${sideEn}!`,
        `It is all over! A sensational checkmate by ${sideEn} with ${san}!`,
      ]),
      `كش مات حاسم من ${sideAr} بالنقلة ${san}.`,
      `Forced checkmate delivered by ${sideEn} with ${san}.`,
      'legendary',
      'checkmate'
    );
  }

  if (tactics.isDraw) {
    return payload(
      pick([
        `وتنتهي هذه الملحمة بالتعادل… صراع أبطال حقيقي انتهى بعد ${san}.`,
        `مصافحة وتقاسم للنقطة! دور متوازن جداً وصل إلى خط التعادل بـ ${san}.`,
      ]),
      `A hard-fought battle concludes in a well-earned draw after ${san}.`,
      'انتهى الدور بالتعادل — راجع الفرص الضائعة في المراجعة.',
      'The game ends in a draw. Check Game Review for missed chances.',
      'calm',
      'draw'
    );
  }

  if (classification === 'brilliant') {
    return payload(
      pick([
        `يا إلهي! ما الذي فعله الآن؟ ${san} نقلة عبقرية لا تصدق من ${sideAr}!`,
        `لا أصدق عيني! تضحية من ذهب خالص… ${san} تستحق التصفيق وقوفاً!`,
        `الله الله الله! قراءة خيالية للرقعة… ${san} نقلة ستُحفر في الذاكرة!`,
      ]),
      pick([
        `Unbelievable! Simply brilliant! ${san} is an audacious sacrifice by ${sideEn}!`,
        `Oh, what a vision! ${san} is a jaw-dropping tactical masterpiece!`,
      ]),
      `نقلة عبقرية (${san})! تفوق حاسم بفضل الرؤية التكتيكية.`,
      `Brilliant find (${san})! Your sacrifice seizes a decisive initiative.`,
      'legendary',
      'brilliant'
    );
  }

  if (classification === 'blunder' || swing < -220) {
    return payload(
      pick([
        `يا ساتر! لا لا لا… خطأ فادح! ${san} قلبت الطاولة رأساً على عقب! كانت الأفضل ${bestMoveSan || 'غيرها'}.`,
        `آه! هفوة قاتلة بعد ${san}… الآن كل الأوراق صارت بيد الخصم!`,
      ]),
      pick([
        `Oh no! A crushing blunder with ${san}! ${bestMoveSan ? `${bestMoveSan} was so much safer.` : ''}`,
        `Wait a second… ${san} drops everything! A huge turning point!`,
      ]),
      `احذر! النقلة ${san} تسببت في هبوط كبير (${evalDisplay}). الأفضل: ${bestMoveSan || 'حماية القطع'}.`,
      `Watch out! ${san} dropped major value (${evalDisplay}). Consider ${bestMoveSan || 'safer defense'}.`,
      'excited',
      'blunder'
    );
  }

  if (classification === 'mistake') {
    return payload(
      pick([
        `انتبه هنا يا ${sideAr}… ${san} فتحت ثغرة واضحة، والتقييم صار ${evalDisplay}.`,
        `تراجع ملموس بعد ${san}، كان بالإمكان اللعب بدقة أعلى بكثير.`,
      ]),
      `A real mistake with ${san}… the evaluation swings to ${evalDisplay}.`,
      `تراجع بعد ${san}. جرّب البحث عن ${bestMoveSan || 'نقلة أنشط'} المرة القادمة.`,
      `Slip with ${san}. ${bestMoveSan ? `${bestMoveSan} kept tighter control.` : 'Keep pieces active.'}`,
      'tense',
      'mistake'
    );
  }

  if (classification === 'inaccuracy') {
    return payload(
      pick([
        `نقلة غير دقيقة قليلاً… كانت ${bestMoveSan || 'تقوية الوسط'} تعطي سيطرة أهدأ وأدق.`,
        `دقة أقل هنا مع ${san}، ما زالت المعركة مفتوحة.`,
      ]),
      `A slight inaccuracy with ${san}. ${bestMoveSan ? `${bestMoveSan} looked sharper.` : ''}`,
      `كانت ${bestMoveSan || 'نقلة أهدأ'} تحافظ على دقة أكبر.`,
      `${bestMoveSan ? `${bestMoveSan} was slightly sharper.` : 'Aim for more active squares.'}`,
      'calm',
      'inaccuracy'
    );
  }

  if (tactics.inCheck && captured) {
    return payload(
      pick([
        `كش وأخذ في ضربة واحدة! ${sideAr} يقتنص ${capturedAr} عبر ${san}!`,
        `يا سلام! اقتناص مباشر لـ${capturedAr} مع كش على الملك!`,
      ]),
      `Check and capture! ${sideEn} rips off the ${capturedEn} with ${san}!`,
      'نقلة قوية تجمع بين المكسب المادي والكش المباشر.',
      'Forcing move combining a capture with direct check.',
      'excited',
      'check_capture'
    );
  }

  if (tactics.inCheck) {
    return payload(
      pick([
        `كش ملك! ${sideAr} يشدد الخناق بالنقلة ${san}!`,
        `الملك تحت التهديد الآن… كش مباشر عبر ${san}!`,
      ]),
      `Check! ${sideEn} keeps the king firmly on the run with ${san}.`,
      'تحقق من مربعات هروب الملك بعد الكش.',
      'Checks force replies and build momentum.',
      'tense',
      'check'
    );
  }

  if (san === 'O-O' || san === 'O-O-O') {
    return payload(
      style === 'derradji'
        ? pick([
            `تأمين الحصن! ${sideAr} يبيّت ويدخل القلعة قلب المعركة.`,
            `خطوة العقل والحكمة… تبييت هادئ يؤمّن الملك ويفتح الطريق للقلعة.`,
          ])
        : `${sideAr} يبيّت لتأمين الملك وربط القلعتين.`,
      `${sideEn} castles safely, tucking the king away and bringing the rook into play.`,
      'خطوة ممتازة: التبييت يحمي الملك ويفعّل القلعة.',
      'Great principle play: castling secures king safety.',
      'calm',
      'castle'
    );
  }

  if (tactics.isForkThreat) {
    return payload(
      pick([
        `يا خطورة الموقف! شوكة تكتيكية مزدوجة بالنقلة ${san}!`,
        `ضربة على وترين! ${san} تهدد أكثر من قطعة في نفس اللحظة!`,
      ]),
      `Oh, watch that double attack! ${san} goes after two targets at once!`,
      'ممتاز: خلق تهديدين في نقلة واحدة يربك الدفاع.',
      'Creating two threats at once stretches defense thin.',
      'excited',
      'fork'
    );
  }

  if (classification === 'great') {
    return payload(
      pick([
        `يا سلام على الإحساس العالي! نقلة رائعة جداً (${san}) تقلب الموقف!`,
        `ما أجمل هذه الدقة! ${san} هي النقلة الوحيدة التي تصنع الفارق!`,
      ]),
      `What a great move! ${san} keeps the opponent under tremendous pressure!`,
      'رؤية تكتيكية رائعة في لحظة مهمة.',
      'Sharp tactical find in a critical moment.',
      'excited',
      'great'
    );
  }

  if (captured) {
    return payload(
      pick([
        `التقاط مباشر! ${sideAr} يزيح ${capturedAr} عن الرقعة بـ ${san}.`,
        `تبادل حاسم الآن… ${sideAr} يأخذ ${capturedAr}.`,
      ]),
      `${sideEn} captures the ${capturedEn} with ${san}.`,
      `انتبه لإعادة التوازن المادي بعد أخذ ${capturedAr}.`,
      `Check recaptures and open lines after capturing the ${capturedEn}.`,
      'tense',
      'capture'
    );
  }

  if (openingNameAr) {
    return payload(
      `نحن الآن في قلب ${openingNameAr}… و${sideAr} يتقدم بـ ${san} بثقة.`,
      `${openingNameEn} — ${sideEn} follows theory cleanly with ${san}.`,
      `استمر على أفكار ${openingNameAr}: السيطرة على الوسط والانتشار.`,
      `Stay true to ${openingNameEn} plans: center control and development.`,
      'calm',
      'book'
    );
  }

  if (tactics.hasAdvancedPawn) {
    return payload(
      `يا خطورة هذا البيدق المتقدم… ${san} تقرّبه خطوة من المجد!`,
      `That passed pawn is getting dangerous after ${san}!`,
      'البيادق السالكة المتقدمة حاسمة في نهاية الدور.',
      'Advanced passed pawns are decisive in the endgame.',
      'tense',
      'passed_pawn'
    );
  }

  if (classification === 'best') {
    return payload(
      pick([
        `اختيار مثالي! ${san} هي أقوى نقلة في الموقف الآن.`,
        `دقة جراحية من ${sideAr}… ${san} تحافظ على كامل الأفضلية.`,
      ]),
      `Top engine precision! ${san} keeps rock-solid control.`,
      `دقة ممتازة مع النقلة ${san}.`,
      `Crisp precision with ${san}.`,
      'calm',
      'best'
    );
  }

  return payload(
    style === 'derradji'
      ? pick([
          `هدوء ما قبل العاصفة… ${san} تعيد ترتيب ${pieceAr} بذكاء.`,
          `تحريك متزن لـ${pieceAr}… ${sideAr} يجهز لخطة قادمة.`,
          `كل نقلة تبني قصة… وهذه ${san} تزيد تماسك الموقف.`,
        ])
      : `${sideAr} يحرك ${pieceAr} عبر ${san}.`,
    `${sideEn} repositions the ${pieceEn} calmly with ${san}.`,
    `نقلة صلبة (${san}). ابحث عن القطعة الأقل نشاطاً لتفعيلها.`,
    `Solid move (${san}). Look to improve your least active piece next.`,
    'calm',
    'normal'
  );
}
