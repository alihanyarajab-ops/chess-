export interface MateInOnePuzzle {
  id: string;
  fen: string;
  mateUci: string;
  themeAr: string;
  themeEn: string;
}

export const MATE_IN_ONE_PUZZLES: MateInOnePuzzle[] = [
  { id: 'm1', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', mateUci: 'd1d8', themeAr: 'مات الصف الخلفي', themeEn: 'Back-Rank Mate' },
  { id: 'm2', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', mateUci: 'h5f7', themeAr: 'مات نابليون', themeEn: "Scholar's Mate" },
  { id: 'm3', fen: '6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1', mateUci: 'h6f7', themeAr: 'مات الخنق', themeEn: 'Smothered Mate' },
  { id: 'm4', fen: '6k1/6p1/5B2/8/8/8/6Q1/6K1 w - - 0 1', mateUci: 'g2g7', themeAr: 'فيل وملكة', themeEn: 'Bishop & Queen' },
  { id: 'm5', fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', mateUci: 'f7g7', themeAr: 'ملكة وملك', themeEn: 'Queen & King' },
  { id: 'm6', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3', mateUci: 'f3f7', themeAr: 'اختراق f7', themeEn: 'f7 Strike' },
  { id: 'm7', fen: '6k1/5ppp/8/8/8/2B5/5PPP/4R1K1 w - - 0 1', mateUci: 'e1e8', themeAr: 'قلعة قاتلة', themeEn: 'Rook Back Rank' },
  { id: 'm8', fen: '6k1/5ppp/8/8/8/8/4QPPP/2Q3K1 w - - 0 1', mateUci: 'c1c8', themeAr: 'الصف الثامن', themeEn: 'Eighth-Rank Mate' },
  { id: 'm9', fen: '6k1/5ppp/8/8/8/1B6/5PPP/R5K1 w - - 0 1', mateUci: 'a1a8', themeAr: 'عمود a المفتوح', themeEn: 'Open a-File Mate' },
  { id: 'm10', fen: '6k1/5ppp/8/8/8/5Q2/5PPP/6K1 w - - 0 1', mateUci: 'f3a8', themeAr: 'قطر الملكة', themeEn: 'Long Diagonal' },
  { id: 'm11', fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1', mateUci: 'h1h8', themeAr: 'مات القلعة', themeEn: 'Rook Edge Mate' },
  { id: 'm12', fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', mateUci: 'd8h4', themeAr: 'مات الحمقى للأسود', themeEn: "Fool's Mate" },
  { id: 'm13', fen: '4r1k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', mateUci: 'e1e8', themeAr: 'عمود e المفتوح', themeEn: 'Open e-File Mate' },
  { id: 'm14', fen: '7k/5pR1/5N2/8/8/8/8/6K1 w - - 0 1', mateUci: 'g7g8', themeAr: 'المات العربي', themeEn: 'Arabian Mate' },
  { id: 'm15', fen: '6k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1', mateUci: 'e2e8', themeAr: 'بطارية العمود', themeEn: 'Battery Mate' },
  { id: 'm16', fen: '6k1/5ppp/8/8/8/8/4RPPP/6K1 w - - 0 1', mateUci: 'e2e8', themeAr: 'القلعة الحاسمة', themeEn: 'Decisive Rook' },
];
