import PptxGenJS from 'pptxgenjs';
import { Chess } from 'chess.js';
import { Language } from '../types/chess';
import { AcademyDeck, DeckSlide } from './academyDecksGenerator';

const PIECE_UNICODE: Record<string, string> = {
  wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
  bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟',
};

function drawBoardOnSlide(
  slide: PptxGenJS.Slide,
  fen: string,
  startX: number,
  startY: number,
  size: number,
  highlight?: [string, string]
) {
  const cell = size / 8;
  let board;
  try {
    board = new Chess(fen).board();
  } catch {
    board = new Chess().board();
  }

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = `${String.fromCharCode(97 + c)}${8 - r}`;
      const isLight = (r + c) % 2 === 0;
      const isHl = highlight && (highlight[0] === sq || highlight[1] === sq);
      const fill = isHl ? 'F6F669' : isLight ? 'EBECD0' : '739552';

      slide.addShape('rect', {
        x: startX + c * cell,
        y: startY + r * cell,
        w: cell,
        h: cell,
        fill: { color: fill },
        line: { color: '262522', width: 0.2 },
      });

      const p = board[r][c];
      if (p) {
        const glyph = PIECE_UNICODE[`${p.color}${p.type}`] || '';
        slide.addText(glyph, {
          x: startX + c * cell,
          y: startY + r * cell,
          w: cell,
          h: cell,
          fontSize: 18,
          align: 'center',
          valign: 'middle',
          color: p.color === 'w' ? '1C1B19' : '111111',
          margin: 0,
        });
      }
    }
  }

  slide.addShape('rect', {
    x: startX,
    y: startY,
    w: size,
    h: size,
    fill: { transparency: 100 },
    line: { color: '81B64C', width: 2 },
  });
}

export async function exportAcademyDeckToPptx(
  deck: AcademyDeck,
  slides: DeckSlide[],
  lang: Language
): Promise<void> {
  const isAr = lang === 'ar';
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9'; // 10 x 5.625 in
  pptx.author = 'ArabChess Arena Academy';
  pptx.title = isAr ? deck.titleAr : deck.titleEn;

  const accentHex = deck.accentHex.replace('#', '');

  for (const s of slides) {
    const slide = pptx.addSlide();
    slide.background = { color: '262522' };

    // Top accent bar
    slide.addShape('rect', {
      x: 0,
      y: 0,
      w: 10,
      h: 0.14,
      fill: { color: accentHex },
    });

    // Footer bar
    slide.addText(
      `${isAr ? 'أكاديمية شطرنج العرب' : 'ArabChess Academy'}  ·  #${deck.id}  ·  ${s.slideNumber}/${slides.length}`,
      {
        x: 0.5,
        y: 5.18,
        w: 9,
        h: 0.3,
        fontSize: 10,
        color: 'A8A49E',
        align: isAr ? 'left' : 'right',
      }
    );

    const hasBoard = Boolean(s.fen);
    const titleText = isAr ? s.titleAr : s.titleEn;
    const bullets = isAr ? s.bulletsAr : s.bulletsEn;

    slide.addText(titleText, {
      x: hasBoard ? (isAr ? 4.4 : 0.5) : 0.6,
      y: 0.48,
      w: hasBoard ? 5.1 : 8.8,
      h: 0.9,
      fontSize: s.kind === 'cover' ? 28 : 22,
      bold: true,
      color: 'FFFFFF',
      align: isAr ? 'right' : 'left',
      rtlMode: isAr,
    });

    // Thin divider under title
    slide.addShape('rect', {
      x: hasBoard ? (isAr ? 7.2 : 0.5) : 0.6,
      y: 1.44,
      w: 2.2,
      h: 0.05,
      fill: { color: accentHex },
    });

    slide.addText(
      bullets.map((b) => ({
        text: b,
        options: { bullet: true, breakLine: true },
      })),
      {
        x: hasBoard ? (isAr ? 4.4 : 0.5) : 0.6,
        y: 1.75,
        w: hasBoard ? 5.1 : 8.8,
        h: 2.9,
        fontSize: 15,
        color: 'E6E3DD',
        align: isAr ? 'right' : 'left',
        valign: 'top',
        paraSpaceAfter: 12,
        rtlMode: isAr,
      }
    );

    if (s.fen) {
      drawBoardOnSlide(
        slide,
        s.fen,
        isAr ? 0.5 : 5.95,
        0.95,
        3.55,
        s.highlightSquares
      );
    }

    if (s.keyMoveSan) {
      slide.addShape('roundRect', {
        x: isAr ? 1.55 : 7.0,
        y: 4.6,
        w: 1.5,
        h: 0.36,
        fill: { color: '81B64C' },
      });
      slide.addText(s.keyMoveSan, {
        x: isAr ? 1.55 : 7.0,
        y: 4.6,
        w: 1.5,
        h: 0.36,
        fontSize: 12,
        bold: true,
        color: 'FFFFFF',
        align: 'center',
        valign: 'middle',
      });
    }

    slide.addNotes(isAr ? s.notesAr : s.notesEn);
  }

  const fileName = `ArabChess-Deck-${String(deck.id).padStart(4, '0')}.pptx`;
  await pptx.writeFile({ fileName });
}
