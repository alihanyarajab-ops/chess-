import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Presentation,
  Search,
  Lock,
  Crown,
  Download,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  StickyNote,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Hash,
  Clock,
  Layers,
  X,
  Eye,
} from 'lucide-react';
import {
  AcademyDeck,
  DECK_TRACKS,
  DeckSlide,
  DeckTrackId,
  TOTAL_ACADEMY_DECKS,
  getAcademyDeckSlides,
  getAcademyDeckSummary,
} from '../utils/academyDecksGenerator';
import { exportAcademyDeckToPptx } from '../utils/exportPptx';
import { BoardArrow, Language, UserProfile } from '../types/chess';
import { ChessBoard, MiniBoard } from './ChessBoard';
import { useSubscription } from '../context/SubscriptionContext';

interface AcademyPresentationsViewProps {
  profile: UserProfile;
  lang: Language;
}

const PAGE_SIZE = 12;

export const AcademyPresentationsView: React.FC<AcademyPresentationsViewProps> = ({
  profile,
  lang,
}) => {
  const isAr = lang === 'ar';
  const { canUsePresentations: isPro, openUpgrade } = useSubscription();

  const [trackFilter, setTrackFilter] = useState<DeckTrackId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [jumpValue, setJumpValue] = useState('');
  const [page, setPage] = useState(1);

  // Active Presenter state
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [showNotes, setShowNotes] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<'idle' | 'done' | 'error'>('idle');
  const presenterRef = useRef<HTMLDivElement>(null);

  // Precompute lightweight index of all 1,000 deck summaries once (fast deterministic math)
  const allDecks = useMemo<AcademyDeck[]>(() => {
    const out: AcademyDeck[] = new Array(TOTAL_ACADEMY_DECKS);
    for (let i = 1; i <= TOTAL_ACADEMY_DECKS; i++) {
      out[i - 1] = getAcademyDeckSummary(i);
    }
    return out;
  }, []);

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allDecks.filter((d) => {
      if (trackFilter !== 'all' && d.track !== trackFilter) return false;
      if (!q) return true;
      return (
        String(d.id) === q ||
        `#${d.id}`.includes(q) ||
        d.titleAr.toLowerCase().includes(q) ||
        d.titleEn.toLowerCase().includes(q) ||
        d.trackLabelAr.toLowerCase().includes(q) ||
        d.trackLabelEn.toLowerCase().includes(q) ||
        d.levelAr.toLowerCase().includes(q) ||
        d.levelEn.toLowerCase().includes(q)
      );
    });
  }, [allDecks, trackFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredDecks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredDecks.slice(start, start + PAGE_SIZE);
  }, [filteredDecks, safePage]);

  useEffect(() => {
    setPage(1);
  }, [trackFilter, searchQuery]);

  const selectedDeck = useMemo(
    () => (selectedDeckId ? getAcademyDeckSummary(selectedDeckId) : null),
    [selectedDeckId]
  );

  const selectedSlides = useMemo<DeckSlide[]>(
    () => (selectedDeckId ? getAcademyDeckSlides(selectedDeckId) : []),
    [selectedDeckId]
  );

  const currentSlide = selectedSlides[slideIdx] || null;
  const isFreePreviewDeck = selectedDeckId === 1;
  const isSlideLocked = (idx: number) => !isPro && (!isFreePreviewDeck || idx >= 2);

  const handleOpenDeck = (deckId: number) => {
    // Allow Deck #1 to open directly for a 2-slide free preview; gate Decks #2..#1000
    if (!isPro && deckId !== 1) {
      openUpgrade('presentations');
      return;
    }
    setSelectedDeckId(deckId);
    setSlideIdx(0);
    setExportStatus('idle');
  };

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(jumpValue.trim(), 10);
    if (!Number.isFinite(num) || num < 1 || num > TOTAL_ACADEMY_DECKS) return;
    handleOpenDeck(num);
  };

  const goToSlide = useCallback(
    (nextIdx: number) => {
      if (!selectedSlides.length) return;
      const clamped = Math.max(0, Math.min(selectedSlides.length - 1, nextIdx));
      if (isSlideLocked(clamped)) {
        openUpgrade('presentations');
        return;
      }
      setSlideIdx(clamped);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedSlides.length, isPro, isFreePreviewDeck, openUpgrade]
  );

  // Keyboard navigation while presenter is open
  useEffect(() => {
    if (!selectedDeck) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        goToSlide(isAr ? slideIdx - 1 : slideIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        goToSlide(isAr ? slideIdx + 1 : slideIdx - 1);
      } else if (e.key === 'Escape' && !document.fullscreenElement) {
        setSelectedDeckId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedDeck, slideIdx, isAr, goToSlide]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    if (!isPro) {
      openUpgrade('presentations');
      return;
    }
    try {
      if (!document.fullscreenElement && presenterRef.current) {
        await presenterRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // fullscreen blocked by browser/iframe policy — safe to ignore
    }
  };

  const handleExportPptx = async (deck: AcademyDeck, slides: DeckSlide[]) => {
    if (!isPro) {
      openUpgrade('presentations');
      return;
    }
    setExporting(true);
    setExportStatus('idle');
    try {
      await exportAcademyDeckToPptx(deck, slides, lang);
      setExportStatus('done');
      setTimeout(() => setExportStatus('idle'), 3000);
    } catch {
      setExportStatus('error');
    } finally {
      setExporting(false);
    }
  };

  const slideArrows: BoardArrow[] = useMemo(() => {
    if (!currentSlide?.highlightSquares) return [];
    return [
      {
        from: currentSlide.highlightSquares[0],
        to: currentSlide.highlightSquares[1],
        color: '#e4e4e7',
      },
    ];
  }, [currentSlide]);

  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;

  // LIVE SLIDE PRESENTER VIEW
  if (selectedDeck && currentSlide) {
    return (
      <div
        ref={presenterRef}
        className={`w-full max-w-[1200px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-4 ${
          isFullscreen ? 'bg-[#1c1b19] min-h-screen max-w-none flex flex-col justify-center' : ''
        }`}
      >
        {/* Top Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#0d0d12] px-4 py-3 rounded-xl border border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                setSelectedDeckId(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#121218] hover:bg-[#16161c] text-xs font-extrabold text-white flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <BackIcon className="w-4 h-4" />
              <span>{isAr ? 'المكتبة' : 'Library'}</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono font-extrabold text-[#f4f4f5]">
                  #{selectedDeck.id}
                </span>
                <h1 className="text-sm sm:text-base font-extrabold text-white truncate">
                  {isAr ? selectedDeck.titleAr : selectedDeck.titleEn}
                </h1>
              </div>
              <div className="text-[11px] text-[#a1a1aa]">
                {isAr ? selectedDeck.trackLabelAr : selectedDeck.trackLabelEn} ·{' '}
                {isAr ? selectedDeck.levelAr : selectedDeck.levelEn} ·{' '}
                {isAr
                  ? `شريحة ${currentSlide.slideNumber} من ${selectedSlides.length}`
                  : `Slide ${currentSlide.slideNumber} of ${selectedSlides.length}`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                showNotes
                  ? 'bg-[#f4f4f5]/15 text-[#f4f4f5] border-[#f4f4f5]/40'
                  : 'bg-[#121218] text-[#a1a1aa] border-white/10 hover:text-white'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span>{isAr ? 'ملاحظات المدرب' : 'Notes'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              className="px-3 py-1.5 rounded-lg bg-[#121218] hover:bg-[#16161c] border border-white/10 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : isPro ? (
                <Maximize2 className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-[#f4f4f5]" />
              )}
              <span>{isAr ? 'ملء الشاشة' : 'Fullscreen'}</span>
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportPptx(selectedDeck, selectedSlides)}
              className="px-3.5 py-1.5 rounded-lg bg-[#e4e4e7] hover:bg-[#f4f4f5] disabled:opacity-60 text-xs font-extrabold text-[#0a0a0f] flex items-center gap-1.5 cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : exportStatus === 'done' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : isPro ? (
                <Download className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>
                {exporting
                  ? isAr
                    ? 'جارٍ التصدير...'
                    : 'Exporting...'
                  : exportStatus === 'done'
                  ? isAr
                    ? 'تم التحميل!'
                    : 'Downloaded!'
                  : isAr
                  ? 'تحميل PPTX'
                  : 'Download .pptx'}
              </span>
            </button>
          </div>
        </div>

        {/* Free preview notice for Deck #1 */}
        {!isPro && isFreePreviewDeck && (
          <div className="px-4 py-2.5 rounded-xl bg-[#f4f4f5]/12 border border-[#f4f4f5]/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#f4f4f5]">
              <Eye className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'معاينة مجانية للعرض #1 (الشريحتان 1 و 2 فقط). اشترك لفتح كل الشرائح و1,000 عرض وتحميل PPTX.'
                  : 'Free preview of Deck #1 (slides 1–2 only). Upgrade to unlock all 1,000 decks & .pptx export.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => openUpgrade('presentations')}
              className="px-3 py-1 rounded-md bg-[#f4f4f5] hover:bg-[#ffffff] text-[#1c1b19] text-[11px] font-extrabold cursor-pointer"
            >
              {isAr ? 'فتح الاشتراك Pro' : 'Unlock Pro'}
            </button>
          </div>
        )}

        {/* Export error notice */}
        {exportStatus === 'error' && (
          <div className="px-4 py-2 rounded-lg bg-[#ca3431]/20 border border-[#ca3431]/40 text-xs font-bold text-[#ff9b98]">
            {isAr
              ? 'تعذّر إنشاء ملف PowerPoint في هذه المحاولة. حاول مرة أخرى.'
              : 'Could not generate the .pptx file. Please try again.'}
          </div>
        )}

        {/* 16:9 Slide Stage */}
        <div className="relative rounded-2xl overflow-hidden bg-[#0d0d12] border border-white/10 shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
          {/* Top Accent Bar */}
          <div className="h-2 w-full" style={{ backgroundColor: selectedDeck.accentHex }} />

          <div className="p-5 sm:p-8 lg:p-10 min-h-[380px] sm:min-h-[440px] flex flex-col justify-between gap-6">
            <div
              className={`grid grid-cols-1 ${
                currentSlide.fen ? 'lg:grid-cols-12 items-center gap-6' : ''
              }`}
            >
              {/* Slide Copy */}
              <div className={currentSlide.fen ? 'lg:col-span-7 space-y-5' : 'max-w-4xl space-y-5'}>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: selectedDeck.accentHex }}>
                    <Presentation className="w-4 h-4" />
                    <span>
                      {isAr ? selectedDeck.trackLabelAr : selectedDeck.trackLabelEn} ·{' '}
                      {isAr
                        ? `شريحة ${currentSlide.slideNumber}`
                        : `Slide ${currentSlide.slideNumber}`}
                    </span>
                  </div>
                  <h2
                    className={`font-extrabold text-white leading-tight ${
                      currentSlide.kind === 'cover' ? 'text-2xl sm:text-4xl' : 'text-xl sm:text-3xl'
                    }`}
                  >
                    {isAr ? currentSlide.titleAr : currentSlide.titleEn}
                  </h2>
                  <div className="h-1 w-24 rounded-full" style={{ backgroundColor: selectedDeck.accentHex }} />
                </div>

                <ul className="space-y-3">
                  {(isAr ? currentSlide.bulletsAr : currentSlide.bulletsEn).map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm sm:text-lg text-[#e4e4e7] leading-relaxed">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 mt-2.5"
                        style={{ backgroundColor: selectedDeck.accentHex }}
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>

                {currentSlide.keyMoveSan && (
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#e4e4e7]/20 border border-[#e4e4e7]/45 text-sm font-extrabold text-[#f4f4f5]">
                    <span>{isAr ? 'النقلة المفتاحية:' : 'Key Move:'}</span>
                    <span className="font-mono text-white" dir="ltr">
                      {currentSlide.keyMoveSan}
                    </span>
                  </div>
                )}
              </div>

              {/* Optional Interactive Chessboard */}
              {currentSlide.fen && (
                <div className="lg:col-span-5 flex flex-col items-center gap-2">
                  <div className="w-full max-w-[330px]">
                    <ChessBoard
                      fen={currentSlide.fen}
                      theme={profile.preferences.boardTheme}
                      pieceStyle={profile.preferences.pieceStyle || '2d'}
                      flipped={false}
                      showCoords={profile.preferences.showCoords}
                      arrows={slideArrows}
                      interactive={false}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Slide Footer */}
            <div className="flex items-center justify-between text-[11px] font-bold text-[#71717a] pt-4 border-t border-white/5">
              <span>{isAr ? 'أكاديمية شطرنج العرب · PowerPoint Pro' : 'ArabChess Academy · PowerPoint Pro'}</span>
              <span className="font-mono tabular-nums">
                #{selectedDeck.id} · {currentSlide.slideNumber}/{selectedSlides.length}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation + Thumbnail Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-3 flex items-center gap-2">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => goToSlide(slideIdx - 1)}
              className="flex-1 py-2.5 px-3 rounded-lg chess-btn-secondary text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <PrevIcon className="w-4 h-4" />
              <span>{isAr ? 'السابقة' : 'Prev'}</span>
            </button>
            <button
              type="button"
              disabled={slideIdx >= selectedSlides.length - 1}
              onClick={() => goToSlide(slideIdx + 1)}
              className="flex-1 py-2.5 px-3 rounded-lg chess-btn-primary text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <span>{isAr ? 'التالية' : 'Next'}</span>
              <NextIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-9 grid grid-cols-3 sm:grid-cols-6 gap-2">
            {selectedSlides.map((s, idx) => {
              const active = idx === slideIdx;
              const locked = isSlideLocked(idx);
              return (
                <button
                  key={s.slideNumber}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className={`relative p-2 rounded-lg border text-start transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#16161c] border-[#e4e4e7] text-white'
                      : 'bg-[#0d0d12] border-white/10 text-[#a1a1aa] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono font-bold mb-0.5">
                    <span>{s.slideNumber}</span>
                    {locked && <Lock className="w-3 h-3 text-[#f4f4f5]" />}
                  </div>
                  <div className="text-[10px] font-bold truncate">
                    {isAr ? s.titleAr : s.titleEn}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Speaker Notes */}
        {showNotes && (
          <div className="bg-[#09090d] rounded-xl p-4 border border-[#f4f4f5]/25 space-y-1">
            <div className="text-xs font-extrabold text-[#f4f4f5] flex items-center gap-1.5">
              <StickyNote className="w-3.5 h-3.5" />
              <span>{isAr ? 'ملاحظات المدرب لهذه الشريحة' : 'Coach Speaker Notes'}</span>
            </div>
            <p className="text-xs sm:text-sm text-[#d4d4d8] leading-relaxed">
              {isAr ? currentSlide.notesAr : currentSlide.notesEn}
            </p>
          </div>
        )}
      </div>
    );
  }

  // LIBRARY BROWSER VIEW (1,000 DECKS)
  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-5">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#121216] via-[#0d0d12] to-[#1e272b] border border-[#f4f4f5]/40 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#f4f4f5]/20 border border-[#f4f4f5]/40 text-[#f4f4f5] text-[11px] font-extrabold">
            <Crown className="w-3.5 h-3.5" />
            <span>
              {isPro
                ? isAr
                  ? 'اشتراك Pro مفعّل بالكامل'
                  : 'Pro Subscription Active'
                : isAr
                ? 'حصري لمشتركي Pro · معاينة العرض #1 مجاناً'
                : 'Pro Exclusive · Free Preview on Deck #1'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
            {isAr
              ? '1,000 عرض PowerPoint جاهز لأكاديمية الشطرنج'
              : '1,000 Academy PowerPoint Presentations'}
          </h1>
          <p className="text-xs sm:text-sm text-[#a1a1aa] leading-relaxed">
            {isAr
              ? '6,000 شريحة تدريبية منظمة في 8 مسارات احترافية (افتتاحيات، تكتيك، مات، نهايات، استراتيجية، بيادق، فخاخ، أساطير) جاهزة للعرض المباشر والتحميل بصيغة .pptx الحقيقية.'
              : '6,000 structured slides across 8 training tracks ready for live classroom presentation and real downloadable .pptx export.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0">
          {!isPro ? (
            <button
              type="button"
              onClick={() => openUpgrade('presentations')}
              className="py-3 px-5 rounded-xl bg-[#f4f4f5] hover:bg-[#ffffff] text-[#1c1b19] text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>{isAr ? 'اشترك لفتح الـ 1,000 عرض' : 'Upgrade to Unlock All 1,000'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleOpenDeck(1)}
              className="py-3 px-5 rounded-xl bg-[#e4e4e7] hover:bg-[#f4f4f5] text-[#0a0a0f] text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Presentation className="w-4 h-4" />
              <span>{isAr ? 'ابدأ العرض #1' : 'Launch Deck #1'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleOpenDeck(1)}
            className="py-2.5 px-4 rounded-xl bg-[#121218] hover:bg-[#16161c] border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#e4e4e7]" />
            <span>{isAr ? 'معاينة العرض #1' : 'Preview Deck #1'}</span>
          </button>
        </div>
      </div>

      {/* Track Filters */}
      <div className="flex flex-wrap gap-2">
        {DECK_TRACKS.map((track) => {
          const active = trackFilter === track.id;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => setTrackFilter(track.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#16161c] text-white border-[#e4e4e7]'
                  : 'bg-[#0d0d12] text-[#a1a1aa] border-white/10 hover:border-white/25 hover:text-white'
              }`}
            >
              {isAr ? track.labelAr : track.labelEn}
            </button>
          );
        })}
      </div>

      {/* Search & Jump Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
        <div className="md:col-span-8 relative">
          <Search className="w-4 h-4 text-[#71717a] absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isAr
                ? 'ابحث بعنوان العرض، الموضوع، أو المسار...'
                : 'Search by deck title, topic, level, or track...'
            }
            className="w-full ps-9 pe-9 py-2.5 rounded-lg bg-[#0d0d12] border border-white/10 text-xs sm:text-sm text-white placeholder-[#71717a] focus:outline-none focus:border-[#e4e4e7]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute top-1/2 -translate-y-1/2 end-2.5 text-[#71717a] hover:text-white cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleJump} className="md:col-span-4 flex gap-2">
          <div className="relative flex-1">
            <Hash className="w-3.5 h-3.5 text-[#71717a] absolute top-1/2 -translate-y-1/2 start-2.5" />
            <input
              type="number"
              min={1}
              max={TOTAL_ACADEMY_DECKS}
              value={jumpValue}
              onChange={(e) => setJumpValue(e.target.value)}
              placeholder={isAr ? 'رقم العرض 1 - 1000' : 'Deck #1 - 1000'}
              className="w-full ps-8 pe-2 py-2.5 rounded-lg bg-[#0d0d12] border border-white/10 text-xs sm:text-sm text-white placeholder-[#71717a] focus:outline-none focus:border-[#f4f4f5] tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-lg chess-btn-secondary text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            {isAr ? 'انتقال' : 'Go'}
          </button>
        </form>
      </div>

      {/* Results Info */}
      <div className="flex items-center justify-between text-xs text-[#a1a1aa] tabular-nums">
        <span>
          {isAr
            ? `عرض ${pageItems.length} من أصل ${filteredDecks.length} عرض`
            : `Showing ${pageItems.length} of ${filteredDecks.length} decks`}
        </span>
        <span>
          {isAr ? `صفحة ${safePage} / ${totalPages}` : `Page ${safePage} / ${totalPages}`}
        </span>
      </div>

      {/* Decks Grid */}
      {pageItems.length === 0 ? (
        <div className="bg-[#0d0d12] rounded-xl p-10 text-center border border-white/5 text-sm text-[#a1a1aa]">
          {isAr ? 'لا توجد عروض مطابقة لبحثك.' : 'No presentations match your search.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pageItems.map((deck) => {
            const locked = !isPro && deck.id !== 1;
            return (
              <div
                key={deck.id}
                className="group bg-[#0d0d12] rounded-xl overflow-hidden border border-white/8 hover:border-white/20 transition-colors flex flex-col justify-between"
              >
                <div className="p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-mono font-extrabold px-2 py-0.5 rounded bg-black/30 tabular-nums"
                      style={{ color: deck.accentHex }}
                    >
                      #{String(deck.id).padStart(4, '0')}
                    </span>
                    <span className="text-[11px] font-bold flex items-center gap-1">
                      {locked ? (
                        <span className="text-[#f4f4f5] inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Pro</span>
                        </span>
                      ) : deck.id === 1 && !isPro ? (
                        <span className="text-[#e4e4e7]">{isAr ? 'معاينة مجانية' : 'Free Preview'}</span>
                      ) : (
                        <span className="text-[#e4e4e7]">{isAr ? 'مفتوح' : 'Unlocked'}</span>
                      )}
                    </span>
                  </div>

                  <div className="relative rounded-lg overflow-hidden">
                    <MiniBoard fen={deck.coverFen} theme={profile.preferences.boardTheme} />
                    {locked && (
                      <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="px-3 py-1.5 rounded-lg bg-[#0d0d12]/95 border border-[#f4f4f5]/50 text-[#f4f4f5] text-xs font-extrabold flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          <span>{isAr ? 'يتطلب اشتراك Pro' : 'Pro Required'}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 px-0.5">
                    <h3 className="text-sm font-extrabold text-white leading-snug line-clamp-2">
                      {isAr ? deck.titleAr : deck.titleEn}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#a1a1aa]">
                      <span style={{ color: deck.accentHex }} className="font-bold">
                        {isAr ? deck.trackLabelAr : deck.trackLabelEn}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Layers className="w-3 h-3" />
                        <span>{isAr ? `${deck.slidesCount} شرائح` : `${deck.slidesCount} slides`}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        <span>{isAr ? `${deck.estimatedMinutes} د` : `${deck.estimatedMinutes}m`}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-3 pb-3 grid grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenDeck(deck.id)}
                    className={`col-span-3 py-2 px-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                      locked
                        ? 'bg-[#121218] hover:bg-[#16161c] text-[#f4f4f5] border border-[#f4f4f5]/30'
                        : 'chess-btn-primary'
                    }`}
                  >
                    {locked ? <Lock className="w-3.5 h-3.5" /> : <Presentation className="w-3.5 h-3.5" />}
                    <span>
                      {locked
                        ? isAr
                          ? 'فتح بـ Pro'
                          : 'Unlock'
                        : isAr
                        ? 'عرض الشرائح'
                        : 'Present'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const slides = getAcademyDeckSlides(deck.id);
                      void handleExportPptx(deck, slides);
                    }}
                    className="col-span-2 py-2 px-2 rounded-lg chess-btn-secondary text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                    title={isAr ? 'تحميل PowerPoint (.pptx)' : 'Download PowerPoint (.pptx)'}
                  >
                    {isPro ? (
                      <Download className="w-3.5 h-3.5 text-[#e4e4e7]" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#f4f4f5]" />
                    )}
                    <span>PPTX</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3.5 py-2 rounded-lg chess-btn-secondary text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <PrevIcon className="w-4 h-4" />
            <span>{isAr ? 'السابق' : 'Prev'}</span>
          </button>
          <span className="px-4 py-2 rounded-lg bg-[#0d0d12] border border-white/10 text-xs font-mono font-bold text-white tabular-nums">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3.5 py-2 rounded-lg chess-btn-secondary text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <span>{isAr ? 'التالي' : 'Next'}</span>
            <NextIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
