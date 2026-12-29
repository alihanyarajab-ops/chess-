import { BOTS } from './bots';
import { BotProfile } from '../types/chess';
import clubMan1 from '../assets/images/bot_club_man_1_1798371603452.jpg';
import salemImg from '../assets/images/bot_salem_classic_1798047709948.jpg';
import fahdImg from '../assets/images/bot_fahd_attacker_1798047708889.jpg';
import saqrImg from '../assets/images/bot_saqr_grandmaster_1798047708408.jpg';
import firouzjaImg from '../assets/images/bot_alireza_male_1798371604249.jpg';
import hikaruImg from '../assets/images/bot_hikaru_speed_1798371588521.jpg';
import gukeshImg from '../assets/images/bot_gukesh_champ_1798371589553.jpg';
import talImg from '../assets/images/bot_mikhail_tal_1798371588250.jpg';
import fischerImg from '../assets/images/bot_bobby_fischer_1798371587151.jpg';
import kasparovImg from '../assets/images/bot_garry_kasparov_1798371588067.jpg';
import magnusImg from '../assets/images/magnus_carlsen_portrait_1798106986981.jpg';
import clubWoman1 from '../assets/images/bot_club_woman_1_1798371604639.jpg';
import starWoman1 from '../assets/images/bot_firouzja_star_1798371589852.jpg';
import reemImg from '../assets/images/bot_reem_coach_1798047710136.jpg';
import nouraImg from '../assets/images/bot_noura_tactician_1798047708593.jpg';

const MALE_AVATARS = [
  clubMan1, salemImg, fahdImg, saqrImg, firouzjaImg,
  hikaruImg, gukeshImg, talImg, fischerImg, kasparovImg, magnusImg,
];
const FEMALE_AVATARS = [clubWoman1, starWoman1, reemImg, nouraImg];

export const TOTAL_BOTS = 10_000;

export type BotFilterCategory =
  | 'all'
  | 'featured'
  | 'arab'
  | 'legend'
  | 'engine'
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'master';

const FIRST_AR = [
  'يوسف', 'أحمد', 'عمر', 'كريم', 'خالد', 'طارق', 'زيد', 'حمزة', 'فيصل', 'رامي',
  'سعد', 'ماجد', 'سامي', 'نور', 'وليد', 'باسل', 'آدم', 'إياد', 'فارس', 'سيف',
  'علي', 'حسن', 'حسين', 'مهدي', 'ياسر', 'بلال', 'عمار', 'جمال', 'نبيل', 'مصطفى',
  'سارة', 'ليلى', 'منى', 'هدى', 'نادية', 'مريم', 'دينا', 'رنا', 'ياسمين', 'زينب',
];

const LAST_AR = [
  'المنصور', 'الهاشمي', 'العربي', 'الرشيد', 'المصري', 'الشامي', 'المغربي', 'السعودي',
  'الخالدي', 'الزهراني', 'القحطاني', 'السيد', 'النجار', 'الخطيب', 'الحسيني', 'الشمري',
  'العتيبي', 'العنزي', 'التميمي', 'الجبوري', 'الفاروق', 'السلطان', 'البدوي', 'الصقر',
];

const FIRST_EN = [
  'Youssef', 'Ahmed', 'Omar', 'Karim', 'Khaled', 'Tarek', 'Zaid', 'Hamza', 'Faisal', 'Rami',
  'Saad', 'Majed', 'Sami', 'Noor', 'Walid', 'Basel', 'Adam', 'Eyad', 'Fares', 'Saif',
  'Ali', 'Hassan', 'Hussein', 'Mehdi', 'Yasser', 'Bilal', 'Ammar', 'Jamal', 'Nabil', 'Mostafa',
  'Sara', 'Layla', 'Mona', 'Huda', 'Nadia', 'Mariam', 'Dina', 'Rana', 'Yasmin', 'Zainab',
];

const LAST_EN = [
  'Al-Mansoor', 'Al-Hashemi', 'Al-Arabi', 'Al-Rashid', 'Al-Masri', 'Al-Shami', 'Al-Maghribi', 'Al-Saudi',
  'Al-Khalidi', 'Al-Zahrani', 'Al-Qahtani', 'El-Sayed', 'Al-Najjar', 'Al-Khatib', 'Al-Husseini', 'Al-Shammari',
  'Al-Otaibi', 'Al-Anzi', 'Al-Tamimi', 'Al-Jubouri', 'Al-Farouq', 'Al-Sultan', 'Al-Badawi', 'Al-Saqr',
];

const STYLES: Array<{
  tagAr: string;
  tagEn: string;
  bioAr: string;
  bioEn: string;
  accent: string;
}> = [
  {
    tagAr: 'هجومي جريء',
    tagEn: 'Aggressive',
    bioAr: 'يعشق التضحيات المبكرة والهجوم المباشر على ملك الخصم.',
    bioEn: 'Loves early sacrifices and relentless attacks on the enemy king.',
    accent: '#e06356',
  },
  {
    tagAr: 'موضعي هادئ',
    tagEn: 'Positional',
    bioAr: 'يبني أفضليته بهدوء ويحاصر القطع بدون مجازفة.',
    bioEn: 'Builds steady pressure and squeezes out positional advantages.',
    accent: '#5fa4c7',
  },
  {
    tagAr: 'تكتيكي حاد',
    tagEn: 'Tactical',
    bioAr: 'يبحث دائماً عن الشوكات والتثبيتات والضربات المفاجئة.',
    bioEn: 'Constantly hunts for forks, pins, and sharp tactical combos.',
    accent: '#e6912c',
  },
  {
    tagAr: 'أستاذ النهايات',
    tagEn: 'Endgame Pro',
    bioAr: 'يصمد في وسط المباراة ويحسم النهايات بدقة حسابية.',
    bioEn: 'Keeps positions clean and converts endgames with precision.',
    accent: '#81b64c',
  },
  {
    tagAr: 'دفاع صلب',
    tagEn: 'Solid Defender',
    bioAr: 'جدار دفاعي منيع يصعب اختراقه ويعاقب المتسرعين.',
    bioEn: 'A brick wall that punishes overambitious attacks.',
    accent: '#1baca6',
  },
  {
    tagAr: 'سريع وخاطف',
    tagEn: 'Blitz Specialist',
    bioAr: 'يتخذ قراراته بسرعة ويفرض إيقاعاً عالياً على الرقعة.',
    bioEn: 'Plays fast and forces a high tempo across the board.',
    accent: '#c084fc',
  },
];

function hashBot(num: number, salt: number): number {
  let h = (num * 2654435761) ^ (salt * 2246822519);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

export function getBotByNumber(num: number): BotProfile {
  const safeNum = Math.max(1, Math.min(TOTAL_BOTS, Math.floor(num)));
  if (safeNum <= BOTS.length) {
    return BOTS[safeNum - 1];
  }

  const idx = safeNum - BOTS.length;
  const fIdx = hashBot(safeNum, 11) % FIRST_AR.length;
  const lIdx = hashBot(safeNum, 23) % LAST_AR.length;
  const style = STYLES[hashBot(safeNum, 37) % STYLES.length];

  // Spread Elo deterministically from 100 to 3200 with rich density in club levels
  const norm = ((hashBot(safeNum, 53) % 10000) / 10000);
  const elo = Math.max(
    100,
    Math.min(3200, Math.round((100 + norm * 3100) / 10) * 10)
  );

  const isArabic = hashBot(safeNum, 71) % 10 < 7;
  const titleAr =
    elo >= 2700
      ? 'سوبر غراند ماستر'
      : elo >= 2400
      ? 'أستاذ دولي كبير (GM)'
      : elo >= 2000
      ? 'أستاذ مرشح (CM)'
      : elo >= 1500
      ? 'لاعب نادي متقدم'
      : elo >= 1000
      ? 'منافس متوسط'
      : 'لاعب مبتدئ';

  const titleEn =
    elo >= 2700
      ? 'Super Grandmaster'
      : elo >= 2400
      ? 'Grandmaster (GM)'
      : elo >= 2000
      ? 'Candidate Master'
      : elo >= 1500
      ? 'Club Player'
      : elo >= 1000
      ? 'Intermediate'
      : 'Beginner';

  const nameAr = `${FIRST_AR[fIdx]} ${LAST_AR[lIdx]} #${safeNum}`;
  const nameEn = `${FIRST_EN[fIdx]} ${LAST_EN[lIdx]} #${safeNum}`;
  const initials = FIRST_AR[fIdx].slice(0, 1);
  // Names index >= 30 in FIRST_AR / FIRST_EN are female names
  const isFemale = fIdx >= 30;
  const avatarPool = isFemale ? FEMALE_AVATARS : MALE_AVATARS;
  const avatarUrl = avatarPool[hashBot(safeNum, 97) % avatarPool.length];

  return {
    id: `bot-${safeNum}`,
    nameAr,
    nameEn,
    titleAr,
    titleEn,
    elo,
    category: isArabic ? 'arab' : elo >= 2400 ? 'legend' : 'arab',
    avatarUrl,
    initials,
    accentHex: style.accent,
    voiceIdAr: elo >= 2200 ? 'ar-SA-HamedNeural' : 'ar-EG-ShakirNeural',
    voiceIdEn: elo >= 2200 ? 'en-GB-RyanNeural' : 'en-US-GuyNeural',
    bioAr: `${style.bioAr} (بوت رقم ${idx + BOTS.length} من أصل 10,000 منافس).`,
    bioEn: `${style.bioEn} (Bot #${idx + BOTS.length} of 10,000).`,
    styleTagAr: style.tagAr,
    styleTagEn: style.tagEn,
    greetingAr: 'جاهز لمباراة ممتعة على الرقعة!',
    greetingEn: 'Ready for a great chess match!',
    depth: elo >= 2600 ? 12 : elo >= 2000 ? 9 : elo >= 1400 ? 6 : elo >= 900 ? 4 : 2,
    skillLevel: Math.max(0, Math.min(20, Math.round((elo - 100) / 155))),
    randomness:
      elo >= 2600 ? 0.02 : elo >= 2000 ? 0.1 : elo >= 1400 ? 0.24 : elo >= 900 ? 0.42 : 0.65,
  };
}

export interface BotQueryResult {
  items: BotProfile[];
  total: number;
  page: number;
  totalPages: number;
}

export function queryBotsCatalog(params: {
  search?: string;
  filter?: BotFilterCategory;
  minElo?: number;
  maxElo?: number;
  page?: number;
  pageSize?: number;
}): BotQueryResult {
  const {
    search = '',
    filter = 'all',
    minElo = 100,
    maxElo = 3200,
    page = 1,
    pageSize = 24,
  } = params;

  const trimmed = search.trim().toLowerCase();
  const numOnly = trimmed.replace('#', '');
  const isDirectNum = /^\d+$/.test(numOnly);

  // Instant direct lookup for #1..#10000
  if (isDirectNum) {
    const num = Math.max(1, Math.min(TOTAL_BOTS, Number(numOnly)));
    return {
      items: [getBotByNumber(num)],
      total: 1,
      page: 1,
      totalPages: 1,
    };
  }

  // Fast path: unfiltered browsing across all 10,000 bots without allocating 10k objects
  if (!trimmed && filter === 'all' && minElo <= 100 && maxElo >= 3200) {
    const totalPages = Math.ceil(TOTAL_BOTS / pageSize);
    const safePage = Math.max(1, Math.min(totalPages, page));
    const start = (safePage - 1) * pageSize + 1;
    const end = Math.min(TOTAL_BOTS, start + pageSize - 1);
    const items: BotProfile[] = [];
    for (let i = start; i <= end; i++) {
      items.push(getBotByNumber(i));
    }
    return { items, total: TOTAL_BOTS, page: safePage, totalPages };
  }

  if (filter === 'featured') {
    const matched = BOTS.filter((b) => {
      if (b.elo < minElo || b.elo > maxElo) return false;
      if (!trimmed) return true;
      return (
        b.nameAr.toLowerCase().includes(trimmed) ||
        b.nameEn.toLowerCase().includes(trimmed) ||
        b.styleTagAr.toLowerCase().includes(trimmed) ||
        b.styleTagEn.toLowerCase().includes(trimmed)
      );
    });
    const totalPages = Math.max(1, Math.ceil(matched.length / pageSize));
    const safePage = Math.max(1, Math.min(totalPages, page));
    const slice = matched.slice((safePage - 1) * pageSize, safePage * pageSize);
    return { items: slice, total: matched.length, page: safePage, totalPages };
  }

  // Filtered scan across the 10,000 bots (fast deterministic loop, ~2-4ms)
  const matchedIds: number[] = [];
  for (let i = 1; i <= TOTAL_BOTS; i++) {
    if (i <= BOTS.length) {
      const b = BOTS[i - 1];
      if (b.elo < minElo || b.elo > maxElo) continue;
      if (filter === 'arab' && b.category !== 'arab') continue;
      if (filter === 'legend' && b.category !== 'legend') continue;
      if (filter === 'engine' && b.category !== 'engine') continue;
      if (filter === 'beginner' && b.elo > 850) continue;
      if (filter === 'intermediate' && (b.elo <= 850 || b.elo > 1500)) continue;
      if (filter === 'advanced' && (b.elo <= 1500 || b.elo > 2200)) continue;
      if (filter === 'master' && b.elo <= 2200) continue;
      if (trimmed) {
        const hay = `${b.nameAr} ${b.nameEn} ${b.styleTagAr} ${b.styleTagEn}`.toLowerCase();
        if (!hay.includes(trimmed)) continue;
      }
      matchedIds.push(i);
      continue;
    }

    if (filter === 'engine') continue;

    // Fast pre-check Elo and category before building full object
    const norm = (hashBot(i, 53) % 10000) / 10000;
    const elo = Math.max(100, Math.min(3200, Math.round((100 + norm * 3100) / 10) * 10));
    if (elo < minElo || elo > maxElo) continue;

    const isArabic = hashBot(i, 71) % 10 < 7;
    if (filter === 'arab' && !isArabic) continue;
    if (filter === 'legend' && !( !isArabic && elo >= 2400)) continue;
    if (filter === 'beginner' && elo > 850) continue;
    if (filter === 'intermediate' && (elo <= 850 || elo > 1500)) continue;
    if (filter === 'advanced' && (elo <= 1500 || elo > 2200)) continue;
    if (filter === 'master' && elo <= 2200) continue;

    if (trimmed) {
      const fIdx = hashBot(i, 11) % FIRST_AR.length;
      const lIdx = hashBot(i, 23) % LAST_AR.length;
      const st = STYLES[hashBot(i, 37) % STYLES.length];
      const hay = `${FIRST_AR[fIdx]} ${LAST_AR[lIdx]} ${FIRST_EN[fIdx]} ${LAST_EN[lIdx]} ${st.tagAr} ${st.tagEn} #${i}`.toLowerCase();
      if (!hay.includes(trimmed)) continue;
    }

    matchedIds.push(i);
  }

  const totalPages = Math.max(1, Math.ceil(matchedIds.length / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, page));
  const pageIds = matchedIds.slice((safePage - 1) * pageSize, safePage * pageSize);
  return {
    items: pageIds.map(getBotByNumber),
    total: matchedIds.length,
    page: safePage,
    totalPages,
  };
}
