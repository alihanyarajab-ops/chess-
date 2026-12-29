export interface OpeningEntry {
  eco: string;
  moves: string[];
  nameAr: string;
  nameEn: string;
}

const OPENINGS: OpeningEntry[] = [
  { eco: 'C50', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], nameAr: 'الافتتاح الإيطالي — جويكو بيانو', nameEn: 'Italian Game — Giuoco Piano' },
  { eco: 'C55', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'], nameAr: 'دفاع الحصانين', nameEn: 'Two Knights Defense' },
  { eco: 'C50', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], nameAr: 'الافتتاح الإيطالي', nameEn: 'Italian Game' },
  { eco: 'C60', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'], nameAr: 'روي لوبيز — الدفاع الرئيسي', nameEn: 'Ruy Lopez — Morphy Defense' },
  { eco: 'C60', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], nameAr: 'الافتتاح الإسباني (روي لوبيز)', nameEn: 'Ruy Lopez' },
  { eco: 'C45', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'], nameAr: 'الافتتاح الاسكتلندي', nameEn: 'Scotch Game' },
  { eco: 'C42', moves: ['e4', 'e5', 'Nf3', 'Nf6'], nameAr: 'الدفاع الروسي (بتروف)', nameEn: 'Petrov Defense' },
  { eco: 'C30', moves: ['e4', 'e5', 'f4'], nameAr: 'غامبيت الملك', nameEn: "King's Gambit" },
  { eco: 'C20', moves: ['e4', 'e5', 'Qh5'], nameAr: 'هجوم الوزير المبكر', nameEn: 'Wayward Queen Attack' },
  { eco: 'C23', moves: ['e4', 'e5', 'Bc4'], nameAr: 'افتتاح الفيل', nameEn: "Bishop's Opening" },
  { eco: 'C40', moves: ['e4', 'e5', 'Nf3'], nameAr: 'افتتاح بيدق الملك', nameEn: "King's Pawn Game" },
  { eco: 'C20', moves: ['e4', 'e5'], nameAr: 'افتتاح بيدق الملك المفتوح', nameEn: "King's Pawn Opening" },
  { eco: 'B90', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], nameAr: 'الدفاع الصقلي — ناجدورف', nameEn: 'Sicilian Defense — Najdorf' },
  { eco: 'B70', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'], nameAr: 'الدفاع الصقلي — التنين', nameEn: 'Sicilian Defense — Dragon' },
  { eco: 'B23', moves: ['e4', 'c5', 'Nc3'], nameAr: 'الصقلي المغلق', nameEn: 'Closed Sicilian' },
  { eco: 'B20', moves: ['e4', 'c5'], nameAr: 'الدفاع الصقلي', nameEn: 'Sicilian Defense' },
  { eco: 'C00', moves: ['e4', 'e6', 'd4', 'd5'], nameAr: 'الدفاع الفرنسي', nameEn: 'French Defense' },
  { eco: 'C00', moves: ['e4', 'e6'], nameAr: 'الدفاع الفرنسي', nameEn: 'French Defense' },
  { eco: 'B12', moves: ['e4', 'c6', 'd4', 'd5'], nameAr: 'دفاع كارو كان', nameEn: 'Caro-Kann Defense' },
  { eco: 'B10', moves: ['e4', 'c6'], nameAr: 'دفاع كارو كان', nameEn: 'Caro-Kann Defense' },
  { eco: 'B01', moves: ['e4', 'd5'], nameAr: 'الدفاع الاسكندنافي', nameEn: 'Scandinavian Defense' },
  { eco: 'B07', moves: ['e4', 'd6'], nameAr: 'دفاع بيرك', nameEn: 'Pirc Defense' },
  { eco: 'B00', moves: ['e4'], nameAr: 'افتتاح بيدق الملك', nameEn: "King's Pawn" },
  { eco: 'D30', moves: ['d4', 'd5', 'c4', 'e6'], nameAr: 'غامبيت الوزير المرفوض', nameEn: "Queen's Gambit Declined" },
  { eco: 'D20', moves: ['d4', 'd5', 'c4', 'dxc4'], nameAr: 'غامبيت الوزير المقبول', nameEn: "Queen's Gambit Accepted" },
  { eco: 'D10', moves: ['d4', 'd5', 'c4', 'c6'], nameAr: 'الدفاع السلافي', nameEn: 'Slav Defense' },
  { eco: 'D06', moves: ['d4', 'd5', 'c4'], nameAr: 'غامبيت الوزير', nameEn: "Queen's Gambit" },
  { eco: 'D02', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'], nameAr: 'نظام لندن', nameEn: 'London System' },
  { eco: 'D00', moves: ['d4', 'd5', 'Bf4'], nameAr: 'نظام لندن', nameEn: 'London System' },
  { eco: 'D00', moves: ['d4', 'd5'], nameAr: 'افتتاح بيدق الوزير', nameEn: "Queen's Pawn Game" },
  { eco: 'E60', moves: ['d4', 'Nf6', 'c4', 'g6'], nameAr: 'دفاع الملك الهندي', nameEn: "King's Indian Defense" },
  { eco: 'E20', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'], nameAr: 'الدفاع النيمزو-هندي', nameEn: 'Nimzo-Indian Defense' },
  { eco: 'A45', moves: ['d4', 'Nf6'], nameAr: 'الدفاع الهندي', nameEn: 'Indian Defense' },
  { eco: 'A40', moves: ['d4'], nameAr: 'افتتاح بيدق الوزير', nameEn: "Queen's Pawn" },
  { eco: 'A10', moves: ['c4'], nameAr: 'الافتتاح الإنجليزي', nameEn: 'English Opening' },
  { eco: 'A04', moves: ['Nf3'], nameAr: 'افتتاح ريتي', nameEn: 'Réti Opening' },
];

export function detectOpening(sans: string[]): OpeningEntry | null {
  if (!sans.length) return null;
  let best: OpeningEntry | null = null;
  for (const op of OPENINGS) {
    if (op.moves.length > sans.length) continue;
    let matches = true;
    for (let i = 0; i < op.moves.length; i++) {
      if (op.moves[i] !== sans[i]) {
        matches = false;
        break;
      }
    }
    if (matches && (!best || op.moves.length > best.moves.length)) {
      best = op;
    }
  }
  return best;
}
