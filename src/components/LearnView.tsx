import React, { useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  GraduationCap,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Shuffle,
  ChevronLeft,
  ChevronRight,
  Search,
  BookOpen,
  Crosshair,
  Award,
} from 'lucide-react';
import { LESSONS } from '../data/puzzlesAndLessons';
import {
  LESSON_TRACKS,
  LessonTrackFilter,
  TOTAL_LESSONS,
  formatLessonNumber,
  getLessonById,
  getRandomLessonId,
} from '../utils/lessonGenerator';
import { Language, UserProfile } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import {
  playMoveSound,
  playPuzzleErrorSound,
  playPuzzleSuccessSound,
} from '../utils/sound';

interface LearnViewProps {
  profile: UserProfile;
  lang: Language;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onOpenOpenings?: () => void;
  onOpenVision?: () => void;
}

export const LearnView: React.FC<LearnViewProps> = ({
  profile,
  lang,
  onUpdateProfile,
  onOpenOpenings,
  onOpenVision,
}) => {
  const isAr = lang === 'ar';
  const [trackFilter, setTrackFilter] = useState<LessonTrackFilter>('all');
  const [lessonId, setLessonId] = useState<number>(1);
  const [jumpInput, setJumpInput] = useState<string>('1');

  const lesson = useMemo(
    () => getLessonById(lessonId, trackFilter),
    [lessonId, trackFilter]
  );

  const chessRef = useRef(new Chess(lesson.fen));
  const [fen, setFen] = useState(lesson.fen);
  const [showArrow, setShowArrow] = useState(true);
  const [feedback, setFeedback] = useState<'idle' | 'success' | 'retry'>('idle');
  const [sessionDone, setSessionDone] = useState<number>(0);

  const loadLesson = (nextId: number, nextTrack: LessonTrackFilter = trackFilter) => {
    const clamped = Math.max(1, Math.min(TOTAL_LESSONS, Math.floor(nextId || 1)));
    const nextLesson = getLessonById(clamped, nextTrack);
    setLessonId(clamped);
    setJumpInput(String(clamped));
    if (nextTrack !== trackFilter) setTrackFilter(nextTrack);
    chessRef.current = new Chess(nextLesson.fen);
    setFen(nextLesson.fen);
    setShowArrow(nextId <= LESSONS.length && nextTrack === 'all');
    setFeedback('idle');
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = parseInt(jumpInput.replace(/[^\d]/g, ''), 10);
    if (!Number.isFinite(cleaned) || cleaned < 1) return;
    loadLesson(Math.min(TOTAL_LESSONS, cleaned));
  };

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    if (feedback === 'success') return false;
    const uci = `${from}${to}${promotion || ''}`;
    if (!uci.startsWith(lesson.expectedMoveUci.slice(0, 4))) {
      setFeedback('retry');
      playPuzzleErrorSound();
      setTimeout(() => setFeedback('idle'), 950);
      return false;
    }

    try {
      const m = chessRef.current.move({ from, to, promotion: promotion || 'q' });
      if (!m) return false;
      setFen(chessRef.current.fen());
      setShowArrow(false);
      setFeedback('success');
      setSessionDone((c) => c + 1);
      playMoveSound();
      playPuzzleSuccessSound();

      onUpdateProfile((prev) => ({
        ...prev,
        stats: {
          ...prev.stats,
          lessonsCompleted: prev.stats.lessonsCompleted.includes(lesson.id)
            ? prev.stats.lessonsCompleted
            : [...prev.stats.lessonsCompleted, lesson.id],
        },
      }));
      return true;
    } catch {
      return false;
    }
  };

  const completedCount = profile.stats.lessonsCompleted.length;
  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;

  // Quick curated + milestone shortcut lessons
  const quickLessons = useMemo(() => {
    const ids = [1, 2, 3, 4, 5, 1000, 100000, 1000000000];
    return ids.map((id) => getLessonById(id, trackFilter));
  }, [trackFilter]);

  return (
    <div className="w-full max-w-[1220px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-5">
      {/* Header + 1B Bank Counter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-[#5fa4c7]" />
            <span>{isAr ? 'أكاديمية المليار درس التفاعلي' : '1 Billion Interactive Lessons'}</span>
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#a1a1aa] tabular-nums">
            <span>{isAr ? `الرصيد المتاح: 1,000,000,000 درس` : `1,000,000,000 verified lessons`}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#e4e4e7] font-bold">
              {isAr ? `أتممت ${completedCount} درساً` : `${completedCount} completed`}
            </span>
            {sessionDone > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#f4f4f5] font-bold">
                  {isAr ? `جلستك: +${sessionDone}` : `Session: +${sessionDone}`}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Cross-links to Openings & Skills Lab */}
        <div className="flex flex-wrap items-center gap-2">
          {onOpenOpenings && (
            <button
              type="button"
              onClick={onOpenOpenings}
              className="px-3 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#e4e4e7]" />
              <span>{isAr ? 'موسوعة الافتتاحيات' : 'Openings'}</span>
            </button>
          )}
          {onOpenVision && (
            <button
              type="button"
              onClick={onOpenVision}
              className="px-3 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Crosshair className="w-4 h-4 text-[#e6912c]" />
              <span>{isAr ? 'مختبر المهارات' : 'Skills Lab'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Track Filters + Jump to Lesson ID */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#0d0d12] p-3 rounded-xl border border-white/5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {LESSON_TRACKS.map((t) => {
            const active = trackFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => loadLesson(lessonId, t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#16161c] text-white border border-white/15'
                    : 'text-[#a1a1aa] hover:bg-white/5 hover:text-white border border-transparent'
                }`}
              >
                {isAr ? t.labelAr : t.labelEn}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleJumpSubmit} className="flex items-center gap-2 shrink-0">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#a1a1aa] absolute start-2.5 pointer-events-none" />
            <input
              type="text"
              inputMode="numeric"
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder={isAr ? 'رقم الدرس (1 - مليار)' : 'Lesson # (1 - 1B)'}
              className="w-40 ps-8 pe-2.5 py-1.5 rounded-md bg-[#08080b] border border-white/10 text-xs font-mono text-white placeholder-[#7d7973] focus:outline-none focus:border-[#5fa4c7] tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-md chess-btn-primary text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {isAr ? 'انتقال' : 'Go'}
          </button>
          <button
            type="button"
            onClick={() => loadLesson(getRandomLessonId())}
            className="p-1.5 rounded-md chess-btn-secondary cursor-pointer"
            title={isAr ? 'درس عشوائي من المليار' : 'Random lesson from 1B'}
          >
            <Shuffle className="w-4 h-4 text-[#f4f4f5]" />
          </button>
        </form>
      </div>

      {/* Main Split: Interactive Board + Coach Guide + Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Shortcut Track List */}
        <div className="lg:col-span-3 space-y-2 order-3 lg:order-1">
          <div className="text-xs font-bold text-[#a1a1aa] px-1">
            {isAr ? 'دروس مميزة ومحطات' : 'Featured Milestones'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {quickLessons.map((l) => {
              const done = profile.stats.lessonsCompleted.includes(l.id);
              const active = l.lessonNumber === lesson.lessonNumber;
              return (
                <button
                  key={`${l.id}-${l.lessonNumber}`}
                  type="button"
                  onClick={() => loadLesson(l.lessonNumber)}
                  className={`w-full text-start p-3 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#16161c] border-[#5fa4c7]'
                      : 'bg-[#0d0d12] border-white/5 hover:bg-[#121218]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#5fa4c7] font-bold tabular-nums">
                    <span>#{formatLessonNumber(l.lessonNumber)}</span>
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#e4e4e7] shrink-0" />}
                  </div>
                  <div className="text-xs font-extrabold text-white mt-0.5 truncate">
                    {isAr ? l.summaryAr : l.summaryEn}
                  </div>
                  <div className="text-[11px] text-[#a1a1aa] mt-0.5">
                    {isAr ? l.difficultyAr : l.difficultyEn} · +{l.xpReward} XP
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Board */}
        <div className="lg:col-span-5 max-w-[540px] mx-auto w-full order-1 lg:order-2 space-y-3">
          <ChessBoard
            fen={fen}
            theme={profile.preferences.boardTheme}
            pieceStyle={profile.preferences.pieceStyle || '2d'}
            showCoords={profile.preferences.showCoords}
            interactive={feedback !== 'success'}
            playerColor={lesson.playerColor}
            arrows={
              showArrow
                ? [{ from: lesson.hintArrow[0], to: lesson.hintArrow[1], color: '#e4e4e7' }]
                : []
            }
            onMove={handleMove}
          />

          <div className="flex items-center justify-between gap-2 bg-[#0d0d12] px-3 py-2 rounded-lg border border-white/5">
            <button
              type="button"
              onClick={() => loadLesson(Math.max(1, lessonId - 1))}
              disabled={lessonId <= 1}
              className="px-2.5 py-1.5 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <PrevIcon className="w-4 h-4" />
              <span>{isAr ? 'السابق' : 'Prev'}</span>
            </button>

            <span className="text-xs font-mono font-bold text-[#a1a1aa] tabular-nums">
              #{formatLessonNumber(lessonId)} / 1,000,000,000
            </span>

            <button
              type="button"
              onClick={() => loadLesson(lessonId >= TOTAL_LESSONS ? 1 : lessonId + 1)}
              className="px-2.5 py-1.5 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>{isAr ? 'التالي' : 'Next'}</span>
              <NextIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Lesson Guide & Actions */}
        <div className="lg:col-span-4 bg-[#0d0d12] rounded-xl p-4 sm:p-5 border border-white/5 space-y-4 order-2 lg:order-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[#a1a1aa]">
            <span className="font-bold text-[#5fa4c7]">
              {isAr ? lesson.categoryAr : lesson.categoryEn}
            </span>
            <span className="font-mono tabular-nums">
              {isAr ? lesson.difficultyAr : lesson.difficultyEn}
            </span>
          </div>

          <h2 className="text-lg font-extrabold text-white leading-snug">
            {isAr ? lesson.titleAr : lesson.titleEn}
          </h2>

          <p className="text-xs text-[#b8b5af] font-semibold">
            {lesson.playerColor === 'w'
              ? isAr ? 'دور الأبيض للعب' : 'White to move'
              : isAr ? 'دور الأسود للعب' : 'Black to move'}
          </p>

          <p className="text-sm text-[#f0efe9] leading-relaxed">
            {isAr ? lesson.goalAr : lesson.goalEn}
          </p>

          <p className="text-xs text-[#a1a1aa] leading-relaxed bg-[#1f1e1b] p-3.5 rounded-lg">
            {isAr ? lesson.lessonNotesAr : lesson.lessonNotesEn}
          </p>

          {feedback === 'success' && (
            <div className="p-3.5 rounded-lg bg-[#e4e4e7]/20 text-[#ffffff] text-xs font-bold space-y-2">
              <div className="flex items-center gap-1.5">
                <Award className="w-4 h-4 shrink-0" />
                <span>{isAr ? `إجابة صحيحة! +${lesson.xpReward} XP` : `Correct! +${lesson.xpReward} XP`}</span>
              </div>
              <p className="text-[#dcefd0] font-normal leading-relaxed">
                {isAr ? lesson.successMessageAr : lesson.successMessageEn}
              </p>
              <button
                type="button"
                onClick={() => loadLesson(lessonId >= TOTAL_LESSONS ? 1 : lessonId + 1)}
                className="w-full mt-1 py-2 rounded-md chess-btn-primary text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'الدرس التالي' : 'Next Lesson'}
              </button>
            </div>
          )}

          {feedback === 'retry' && (
            <div className="p-3 rounded-lg bg-[#ca3431]/20 text-[#ff9491] text-xs font-bold">
              {isAr
                ? 'ليست هذه النقلة المطلوبة. فعّل السهم الإرشادي إن أردت تلميحاً!'
                : 'Not quite the right move. Toggle the guide arrow for a hint!'}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowArrow((s) => !s)}
              className="flex-1 py-2.5 px-3 rounded-md chess-btn-secondary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4 text-[#f4f4f5]" />
              <span>{showArrow ? (isAr ? 'إخفاء التلميح' : 'Hide Hint') : (isAr ? 'إظهار التلميح' : 'Show Hint')}</span>
            </button>
            <button
              type="button"
              onClick={() => loadLesson(lessonId)}
              className="p-2.5 rounded-md chess-btn-secondary cursor-pointer"
              aria-label="Reset lesson"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
