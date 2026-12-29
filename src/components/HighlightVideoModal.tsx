import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Download,
  Upload,
  Film,
  Loader2,
  Share2,
  Sparkles,
  Scissors,
  Volume2,
  Flame,
} from 'lucide-react';
import {
  buildTrackFromSegment,
  createSilentPreviewTrack,
  loadCustomAudioFile,
  LoadedCustomAudio,
  MAX_SEGMENT_SEC,
  MIN_SEGMENT_SEC,
  PhonkTrackData,
} from '../utils/phonkAudio';
import {
  createHighlightSession,
  exportHighlightVideo,
  HighlightGameInput,
  HighlightSession,
  VideoStylePreset,
} from '../utils/videoHighlight';

interface HighlightVideoModalProps {
  open: boolean;
  game: HighlightGameInput;
  onClose: () => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
}

type DragMode = 'move' | 'start' | 'end' | null;

export const HighlightVideoModal: React.FC<HighlightVideoModalProps> = ({
  open,
  game,
  onClose,
}) => {
  const isAr = game.lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);

  const [loadedAudio, setLoadedAudio] = useState<LoadedCustomAudio | null>(null);
  const [segStart, setSegStart] = useState(0);
  const [segLength, setSegLength] = useState(14);
  const [analyzingSlice, setAnalyzingSlice] = useState(false);

  const [track, setTrack] = useState<PhonkTrackData | null>(null);
  const [session, setSession] = useState<HighlightSession | null>(null);
  const [building, setBuilding] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [previewingAudioOnly, setPreviewingAudioOnly] = useState(false);
  const [videoStyle, setVideoStyle] = useState<VideoStylePreset>('editorial');
  const [customHeadline, setCustomHeadline] = useState('');

  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportedVideo, setExportedVideo] = useState<{
    blob: Blob;
    ext: string;
    url: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number>(0);
  const startedAtRef = useRef<number>(0);
  const abortExportRef = useRef<AbortController | null>(null);
  const exportedUrlRef = useRef<string | null>(null);
  const sessionGenRef = useRef(0);
  const headlineTimerRef = useRef<number>(0);

  const dragStateRef = useRef<{
    mode: DragMode;
    pointerId: number;
    originX: number;
    originStart: number;
    originEnd: number;
  } | null>(null);
  const latestRangeRef = useRef<{ start: number; length: number }>({ start: 0, length: 14 });
  latestRangeRef.current = { start: segStart, length: segLength };

  const stopPreview = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setIsPlaying(false);
    setPreviewingAudioOnly(false);
  }, []);

  const drawAtTime = useCallback(
    (sess: HighlightSession | null, t: number) => {
      if (!sess || !canvasRef.current) return;
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;
      sess.renderFrame(ctx, t);
    },
    []
  );

  const prepareSessionWithTrack = useCallback(
    async (nextTrack: PhonkTrackData) => {
      stopPreview();
      setCurrentTime(0);
      if (exportedUrlRef.current) {
        URL.revokeObjectURL(exportedUrlRef.current);
        exportedUrlRef.current = null;
      }
      setExportedVideo(null);

      const builtSession = await createHighlightSession(
        {
          ...game,
          videoStyle,
          customHeadline: customHeadline.trim() || undefined,
        },
        nextTrack
      );
      setTrack(nextTrack);
      setSession(builtSession);
      requestAnimationFrame(() => {
        drawAtTime(
          builtSession,
          Math.min(builtSession.duration - 0.5, builtSession.dropTime + 0.55)
        );
      });
    },
    [customHeadline, drawAtTime, game, stopPreview, videoStyle]
  );

  const applyCustomSegment = useCallback(
    async (loaded: LoadedCustomAudio, startSec: number, lengthSec: number) => {
      stopPreview();
      setAnalyzingSlice(true);
      setErrorMsg(null);
      try {
        const slicedTrack = await buildTrackFromSegment(loaded, startSec, lengthSec);
        await prepareSessionWithTrack(slicedTrack);
      } catch (err) {
        setErrorMsg(
          isAr
            ? 'تعذر تحليل هذا المقطع من الأغنية. جرّب اختيار جزء آخر.'
            : 'Could not analyze that audio segment. Try another section.'
        );
        console.error(err);
      } finally {
        setAnalyzingSlice(false);
      }
    },
    [isAr, prepareSessionWithTrack, stopPreview]
  );

  // Initialize clean silent visual preview when opened (no preset songs!)
  useEffect(() => {
    if (open) {
      setBuilding(true);
      setErrorMsg(null);
      setLoadedAudio(null);
      setSegStart(0);
      setSegLength(14);
      const silentTrack = createSilentPreviewTrack(12);
      void prepareSessionWithTrack(silentTrack)
        .catch(() => {
          setErrorMsg(
            isAr ? 'تعذر تجهيز معاينة الفيديو على هذا الجهاز.' : 'Failed to prepare video preview.'
          );
        })
        .finally(() => setBuilding(false));
    } else {
      stopPreview();
      abortExportRef.current?.abort();
    }
    return () => {
      stopPreview();
      abortExportRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    return () => {
      if (exportedUrlRef.current) {
        URL.revokeObjectURL(exportedUrlRef.current);
      }
    };
  }, []);

  const startPreviewFrom = useCallback(
    async (offsetSec: number) => {
      if (!track || !session) return;
      stopPreview();
      const safeOffset = Math.max(0, Math.min(session.duration - 0.1, offsetSec));

      if (track.buffer) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        const src = ctx.createBufferSource();
        src.buffer = track.buffer;
        src.connect(ctx.destination);
        sourceRef.current = src;
        src.start(0, safeOffset);
      }

      startedAtRef.current = performance.now() - safeOffset * 1000;
      setIsPlaying(true);

      const tick = () => {
        const elapsed = (performance.now() - startedAtRef.current) / 1000;
        if (elapsed >= session.duration) {
          drawAtTime(session, session.duration - 0.05);
          setCurrentTime(session.duration);
          stopPreview();
          return;
        }
        drawAtTime(session, elapsed);
        setCurrentTime(elapsed);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [drawAtTime, session, stopPreview, track]
  );

  // Quick preview of just the currently trimmed audio slice inside the full song
  const handleAuditionSlice = async () => {
    if (!loadedAudio) return;
    if (previewingAudioOnly) {
      stopPreview();
      return;
    }
    stopPreview();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    const src = ctx.createBufferSource();
    src.buffer = loadedAudio.fullBuffer;
    src.connect(ctx.destination);
    sourceRef.current = src;
    const start = Math.max(0, Math.min(loadedAudio.duration - 0.5, segStart));
    const dur = Math.max(0.5, Math.min(loadedAudio.duration - start, segLength));
    src.onended = () => setPreviewingAudioOnly(false);
    src.start(0, start, dur);
    setPreviewingAudioOnly(true);
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPreview();
    } else {
      const from = currentTime >= (session?.duration || 10) - 0.2 ? 0 : currentTime;
      void startPreviewFrom(from);
    }
  };

  const handleUploadCustomSong = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopPreview();
    setBuilding(true);
    setErrorMsg(null);
    try {
      const loaded = await loadCustomAudioFile(file);
      setLoadedAudio(loaded);
      setSegStart(loaded.suggestedStartSec);
      setSegLength(loaded.suggestedLengthSec);
      await applyCustomSegment(loaded, loaded.suggestedStartSec, loaded.suggestedLengthSec);
    } catch {
      setErrorMsg(
        isAr
          ? 'تعذر قراءة الملف الصوتي. استخدم ملف MP3 أو WAV أو M4A صالح.'
          : 'Could not decode audio file. Please choose a valid MP3, WAV, or M4A.'
      );
    } finally {
      setBuilding(false);
    }
  };

  // Interactive waveform pointer handlers (mouse + Android touch)
  const handleWaveformPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    mode: DragMode
  ) => {
    if (!loadedAudio || exporting || analyzingSlice) return;
    e.stopPropagation();
    const rect = waveformRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;

    if (mode === null) {
      // Tap anywhere on waveform to jump selection window there
      const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const targetCenter = pct * loadedAudio.duration;
      const newStart = Math.max(
        0,
        Math.min(loadedAudio.duration - segLength, targetCenter - segLength / 2)
      );
      setSegStart(newStart);
      latestRangeRef.current = { start: newStart, length: segLength };
      void applyCustomSegment(loadedAudio, newStart, segLength);
      return;
    }

    stopPreview();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      pointerId: e.pointerId,
      originX: e.clientX,
      originStart: segStart,
      originEnd: segStart + segLength,
    };
  };

  const handleWaveformPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId || !loadedAudio) return;
    const rect = waveformRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const deltaSec = ((e.clientX - st.originX) / rect.width) * loadedAudio.duration;
    const maxAllowedLen = Math.min(MAX_SEGMENT_SEC, loadedAudio.duration);
    const minAllowedLen = Math.min(MIN_SEGMENT_SEC, loadedAudio.duration);

    if (st.mode === 'move') {
      const len = st.originEnd - st.originStart;
      const nextStart = Math.max(0, Math.min(loadedAudio.duration - len, st.originStart + deltaSec));
      setSegStart(nextStart);
      latestRangeRef.current = { start: nextStart, length: len };
    } else if (st.mode === 'start') {
      const rawStart = Math.max(0, st.originStart + deltaSec);
      const maxStart = st.originEnd - minAllowedLen;
      const minStart = Math.max(0, st.originEnd - maxAllowedLen);
      const nextStart = Math.max(minStart, Math.min(maxStart, rawStart));
      const nextLen = st.originEnd - nextStart;
      setSegStart(nextStart);
      setSegLength(nextLen);
      latestRangeRef.current = { start: nextStart, length: nextLen };
    } else if (st.mode === 'end') {
      const rawEnd = Math.min(loadedAudio.duration, st.originEnd + deltaSec);
      const minEnd = st.originStart + minAllowedLen;
      const maxEnd = Math.min(loadedAudio.duration, st.originStart + maxAllowedLen);
      const nextEnd = Math.max(minEnd, Math.min(maxEnd, rawEnd));
      const nextLen = nextEnd - st.originStart;
      setSegLength(nextLen);
      latestRangeRef.current = { start: st.originStart, length: nextLen };
    }
  };

  const handleWaveformPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId || !loadedAudio) return;
    dragStateRef.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    void applyCustomSegment(loadedAudio, latestRangeRef.current.start, latestRangeRef.current.length);
  };

  const handleExport = async () => {
    if (!session || !track || !track.buffer || exporting) return;
    stopPreview();
    setExporting(true);
    setExportPct(0);
    setErrorMsg(null);
    if (exportedUrlRef.current) {
      URL.revokeObjectURL(exportedUrlRef.current);
      exportedUrlRef.current = null;
    }
    setExportedVideo(null);

    const controller = new AbortController();
    abortExportRef.current = controller;
    try {
      const res = await exportHighlightVideo(
        session,
        track,
        (pct) => setExportPct(pct),
        controller.signal
      );
      exportedUrlRef.current = res.url;
      setExportedVideo({ blob: res.blob, ext: res.ext, url: res.url });

      const a = document.createElement('a');
      a.href = res.url;
      a.download = `arabchess-edit.${res.ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      if ((err as Error)?.message !== 'Cancelled') {
        setErrorMsg(
          isAr
            ? 'المتصفح لا يدعم تسجيل الفيديو هنا أو حدث خطأ أثناء التصدير.'
            : 'Video export failed in this browser.'
        );
      }
    } finally {
      setExporting(false);
      abortExportRef.current = null;
    }
  };

  const handleShare = async () => {
    if (!exportedVideo) return;
    try {
      const file = new File(
        [exportedVideo.blob],
        `arabchess-edit.${exportedVideo.ext}`,
        { type: exportedVideo.blob.type || 'video/webm' }
      );
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: isAr ? 'مونتاج شطرنج أسطوري' : 'ArabChess Highlight Edit',
        });
      }
    } catch {
      // User dismissed share sheet
    }
  };

  if (!open) return null;

  const canShareFiles =
    Boolean(exportedVideo) &&
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function';

  const hasCustomAudio = Boolean(loadedAudio && track?.buffer);
  const segStartPct = loadedAudio ? (segStart / loadedAudio.duration) * 100 : 0;
  const segWidthPct = loadedAudio ? Math.max(2, (segLength / loadedAudio.duration) * 100) : 100;
  const maxAllowedStart = loadedAudio ? Math.max(0, loadedAudio.duration - segLength) : 0;
  const maxAllowedLength = loadedAudio
    ? Math.max(1, Math.min(MAX_SEGMENT_SEC, loadedAudio.duration))
    : DEFAULT_MAX_SAFE;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="bg-[#09090d] border border-[#1baca6]/35 rounded-2xl w-full max-w-[940px] shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#0d0d12] border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1baca6]/20 border border-[#1baca6]/40 flex items-center justify-center shrink-0">
              <Film className="w-4 h-4 text-[#5ce1db]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                {isAr ? 'استوديو مونتاج الفيديو · 9:16' : 'Highlight Video Studio · 9:16'}
              </h2>
              <p className="text-[11px] text-[#a1a1aa] truncate">
                {isAr
                  ? 'ارفع أغنيتك، قص الجزء اللي يعجبك، ويُبرز تلقائياً البرلينت (!!) وكش مات (#)'
                  : 'Upload your track, trim the exact part you want, and showcase !! & #'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopPreview();
              abortExportRef.current?.abort();
              onClose();
            }}
            className="p-2 rounded-lg bg-[#121218] hover:bg-[#16161c] text-[#a1a1aa] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 items-center">
          {/* Vertical 9:16 Canvas Preview */}
          <div className="md:col-span-5 flex flex-col items-center gap-2.5">
            <div className="relative w-[225px] sm:w-[250px] aspect-[9/16] bg-black rounded-xl overflow-hidden border border-white/15 shadow-[0_0_32px_rgba(27,172,166,0.2)]">
              <canvas
                ref={canvasRef}
                width={720}
                height={1280}
                onClick={handleTogglePlay}
                className="w-full h-full object-contain cursor-pointer block"
              />
              {(building || analyzingSlice) && (
                <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-2 text-white">
                  <Loader2 className="w-7 h-7 animate-spin text-[#1baca6]" />
                  <span className="text-xs font-bold text-center px-3">
                    {analyzingSlice
                      ? isAr
                        ? 'جارٍ تحليل الجزء المختار من الأغنية...'
                        : 'Analyzing your selected segment...'
                      : isAr
                      ? 'جارٍ تجهيز المعاينة...'
                      : 'Preparing preview...'}
                  </span>
                </div>
              )}
              {!building && !analyzingSlice && !isPlaying && !exporting && (
                <button
                  type="button"
                  onClick={() => void startPreviewFrom(0)}
                  className="absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/15 transition-colors cursor-pointer"
                  aria-label="Play preview"
                >
                  <span className="w-14 h-14 rounded-full bg-[#1baca6]/90 text-white flex items-center justify-center shadow-lg border-2 border-white/60">
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  </span>
                </button>
              )}
            </div>

            {/* Playback Controls with Event Markers */}
            <div className="space-y-1.5 w-[225px] sm:w-[250px]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={building || analyzingSlice || exporting}
                  onClick={handleTogglePlay}
                  className="px-3 py-1.5 rounded-md bg-[#121218] hover:bg-[#16161c] text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  disabled={building || analyzingSlice || exporting}
                  onClick={() => void startPreviewFrom(0)}
                  className="p-1.5 rounded-md bg-[#121218] hover:bg-[#16161c] text-[#a1a1aa] cursor-pointer disabled:opacity-50"
                  title={isAr ? 'إعادة من البداية' : 'Replay'}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <div
                  className="relative flex-1 h-3 bg-[#121218] rounded-full overflow-hidden cursor-pointer"
                  dir="ltr"
                  onClick={(e) => {
                    if (!session || building || analyzingSlice || exporting) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    void startPreviewFrom(pct * session.duration);
                  }}
                >
                  <div
                    className="h-full bg-[#1baca6]/85"
                    style={{
                      width: `${session ? Math.min(100, (currentTime / session.duration) * 100) : 0}%`,
                    }}
                  />
                  {hasCustomAudio &&
                    track &&
                    session &&
                    track.analysis.majorEvents.map((ev, idx) => {
                      const leftPct = Math.max(1, Math.min(99, (ev.time / session.duration) * 100));
                      const colorClass =
                        ev.kind === 'drop'
                          ? 'bg-[#5ce1db] w-1.5'
                          : ev.kind === 'switch'
                          ? 'bg-[#f4f4f5] w-1'
                          : ev.kind === 'breakdown'
                          ? 'bg-[#a78bfa] w-1'
                          : 'bg-white/85 w-0.5';
                      return (
                        <span
                          key={`${ev.kind}-${idx}`}
                          title={`${ev.kind.toUpperCase()} @ ${ev.time.toFixed(1)}s`}
                          style={{ left: `${leftPct}%` }}
                          className={`absolute top-0 bottom-0 -translate-x-1/2 pointer-events-none ${colorClass}`}
                        />
                      );
                    })}
                </div>
                <span className="text-[11px] font-mono text-[#a1a1aa] tabular-nums">
                  {currentTime.toFixed(1)}s
                </span>
              </div>

              {hasCustomAudio && track && (
                <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10px] text-[#a1a1aa] tabular-nums">
                  <span className="text-[#5ce1db] font-bold">
                    ● {track.analysis.majorEvents.length}{' '}
                    {isAr ? 'لحظة قوية' : 'events'}
                  </span>
                  <span>
                    {track.analysis.bassHits.length} {isAr ? 'باس' : 'bass'}
                  </span>
                  <span>
                    {track.analysis.snareHits.length} {isAr ? 'سنير' : 'snares'}
                  </span>
                  <span className="font-mono">{track.bpm} BPM</span>
                </div>
              )}

              {/* Detected Brilliant (!!) & Checkmate (#) chips */}
              {session && (session.brilliantSans.length > 0 || session.checkmateSan) && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {session.brilliantSans.length > 0 && (
                    <div className="px-2 py-0.5 rounded-md bg-[#1baca6]/15 border border-[#1baca6]/45 text-[10px] font-bold text-[#70fff9]">
                      !! {isAr ? 'برلينت:' : 'Brilliant:'}{' '}
                      <span className="font-mono" dir="ltr">
                        {session.brilliantSans.join(', ')}
                      </span>
                    </div>
                  )}
                  {session.checkmateSan && (
                    <div className="px-2 py-0.5 rounded-md bg-[#e4e4e7]/15 border border-[#e4e4e7]/45 text-[10px] font-bold text-[#b6e67e]">
                      # {isAr ? 'كش مات:' : 'Mate:'}{' '}
                      <span className="font-mono" dir="ltr">
                        {session.checkmateSan}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Controls & Custom Song Trimmer Column */}
          <div className="md:col-span-7 space-y-3.5">
            {/* Cinema Video Style Preset & Optional Hook Title */}
            <div className="bg-[#0d0d12] rounded-xl p-3 border border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#a1a1aa]">
                  {isAr ? 'تصميم الرقعة السينمائي:' : 'Cinema Board Theme:'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'editorial', labelAr: 'فضي سينمائي', labelEn: 'Silver Edit', swatch: '#7c7887' },
                      { id: 'green', labelAr: 'أخضر', labelEn: 'Green', swatch: '#769656' },
                      { id: 'wood', labelAr: 'خشبي', labelEn: 'Wood', swatch: '#b58863' },
                      { id: 'slate', labelAr: 'أزرق ملكي', labelEn: 'Royal Slate', swatch: '#5d738d' },
                    ] as const
                  ).map((st) => {
                    const active = videoStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setVideoStyle(st.id);
                          if (track) {
                            const gen = ++sessionGenRef.current;
                            void createHighlightSession(
                              {
                                ...game,
                                videoStyle: st.id,
                                customHeadline: customHeadline.trim() || undefined,
                              },
                              track
                            ).then((nextSess) => {
                              if (gen !== sessionGenRef.current) return;
                              setSession(nextSess);
                              drawAtTime(
                                nextSess,
                                isPlaying
                                  ? currentTime
                                  : Math.min(nextSess.duration - 0.5, nextSess.dropTime + 0.55)
                              );
                            });
                          }
                        }}
                        className={`px-2 py-1 rounded-md text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#16161c] border-[#23e5d7] text-white'
                            : 'bg-[#121218] border-transparent text-[#a1a1aa] hover:bg-[#16161c]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/25"
                          style={{ backgroundColor: st.swatch }}
                        />
                        <span>{isAr ? st.labelAr : st.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <input
                type="text"
                maxLength={40}
                value={customHeadline}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomHeadline(val);
                  window.clearTimeout(headlineTimerRef.current);
                  if (track) {
                    const gen = ++sessionGenRef.current;
                    headlineTimerRef.current = window.setTimeout(() => {
                      void createHighlightSession(
                        {
                          ...game,
                          videoStyle,
                          customHeadline: val.trim() || undefined,
                        },
                        track
                      ).then((nextSess) => {
                        if (gen !== sessionGenRef.current) return;
                        setSession(nextSess);
                        drawAtTime(nextSess, 0.75);
                      });
                    }, 180);
                  }
                }}
                placeholder={
                  isAr
                    ? 'عنوان افتتاحي اختياري (مثال: عقوبة الخطأ الفادح!)'
                    : 'Optional intro title (e.g. PUNISH THE BLUNDER)'
                }
                className="w-full bg-[#1f1e1b] border border-white/10 focus:border-[#23e5d7] rounded-md px-3 py-1.5 text-xs font-bold text-white placeholder-[#7c7972] focus:outline-none"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/mpeg,audio/mp3,audio/wav,audio/x-m4a,audio/*"
              className="hidden"
              onChange={(e) => void handleUploadCustomSong(e)}
            />

            {!loadedAudio ? (
              /* Clean Upload Card (No Preset Songs!) */
              <div className="bg-[#0d0d12] rounded-xl p-5 border border-dashed border-[#f4f4f5]/50 space-y-3.5 text-center">
                <div className="w-12 h-12 rounded-full bg-[#f4f4f5]/15 border border-[#f4f4f5]/35 flex items-center justify-center mx-auto">
                  <Sparkles className="w-6 h-6 text-[#f4f4f5]" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-extrabold text-white">
                    {isAr
                      ? 'ارفع أغنيتك الخاصة لصناعة الفيديو'
                      : 'Upload Your Own Song to Build the Edit'}
                  </h3>
                  <p className="text-xs text-[#a1a1aa] leading-relaxed max-w-md mx-auto">
                    {isAr
                      ? 'بعد رفع الملف الصوتي (MP3 / WAV / M4A) يمكنك تحديد الجزء اللي تريده بالضبط من الأغنية، وسيتفاعل المونتاج تلقائياً مع كل ضربة باس وسنير ودروب مع إبراز البرلينت (!!) وكش مات (#).'
                      : 'After uploading your audio file, trim the exact part you want. Every bass hit, snare, drop, and switch will sync with your Brilliant (!!) and Checkmate (#) moments.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={building || exporting}
                  onClick={() => fileInputRef.current?.click()}
                  className="mx-auto py-3 px-5 rounded-lg bg-[#f4f4f5] hover:bg-[#e5af36] text-[#1a1917] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {isAr ? 'اختر أغنية من جهازك (.mp3 / .wav)' : 'Choose Audio File (.mp3 / .wav)'}
                  </span>
                </button>
              </div>
            ) : (
              /* Interactive Exact-Segment Waveform Trimmer */
              <div className="bg-[#0d0d12] rounded-xl p-3.5 border border-[#1baca6]/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Scissors className="w-4 h-4 text-[#5ce1db] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">
                        {isAr ? 'اختر الحتة اللي تريدها من الأغنية' : 'Pick the Exact Song Section'}
                      </div>
                      <div className="text-[10px] text-[#a1a1aa] truncate" dir="ltr">
                        {loadedAudio.fileName} · {formatClock(loadedAudio.duration)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={building || analyzingSlice || exporting}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-md bg-[#121218] hover:bg-[#16161c] text-[11px] font-bold text-[#ffe68c] flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تغيير' : 'Replace'}</span>
                  </button>
                </div>

                {/* Visual Full-Song Waveform with Draggable Window & Handles */}
                <div className="space-y-1.5">
                  <div
                    ref={waveformRef}
                    dir="ltr"
                    onPointerDown={(e) => handleWaveformPointerDown(e, null)}
                    onPointerMove={handleWaveformPointerMove}
                    onPointerUp={handleWaveformPointerUp}
                    onPointerCancel={handleWaveformPointerUp}
                    className="relative h-20 bg-[#191815] rounded-lg border border-white/10 overflow-hidden select-none touch-none cursor-pointer"
                  >
                    {/* Bars */}
                    <div className="absolute inset-0 flex items-center gap-[1px] px-1">
                      {loadedAudio.waveformPeaks.map((peak, i) => {
                        const pct = (i / loadedAudio.waveformPeaks.length) * 100;
                        const inside = pct >= segStartPct && pct <= segStartPct + segWidthPct;
                        return (
                          <div
                            key={i}
                            className={`flex-1 rounded-full transition-colors ${
                              inside ? 'bg-[#5ce1db]' : 'bg-white/20'
                            }`}
                            style={{ height: `${Math.round(peak * 82)}%` }}
                          />
                        );
                      })}
                    </div>

                    {/* Draggable Highlight Window */}
                    <div
                      onPointerDown={(e) => handleWaveformPointerDown(e, 'move')}
                      style={{
                        left: `${segStartPct}%`,
                        width: `${segWidthPct}%`,
                      }}
                      className="absolute top-0 bottom-0 bg-[#1baca6]/20 border-y-2 border-[#5ce1db] cursor-grab active:cursor-grabbing"
                    >
                      {/* Start Handle */}
                      <div
                        onPointerDown={(e) => handleWaveformPointerDown(e, 'start')}
                        title={isAr ? 'اسحب لتحديد البداية' : 'Drag start'}
                        className="absolute top-0 bottom-0 left-0 w-3.5 bg-[#5ce1db] hover:bg-white cursor-ew-resize flex items-center justify-center"
                      >
                        <span className="w-0.5 h-6 bg-[#0d1f1e] rounded-full" />
                      </div>
                      {/* End Handle */}
                      <div
                        onPointerDown={(e) => handleWaveformPointerDown(e, 'end')}
                        title={isAr ? 'اسحب لتحديد النهاية' : 'Drag end'}
                        className="absolute top-0 bottom-0 right-0 w-3.5 bg-[#5ce1db] hover:bg-white cursor-ew-resize flex items-center justify-center"
                      >
                        <span className="w-0.5 h-6 bg-[#0d1f1e] rounded-full" />
                      </div>
                    </div>
                  </div>

                  {/* Exact Timestamp Readout */}
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums" dir="ltr">
                    <span className="text-[#5ce1db] font-bold">
                      {formatClock(segStart)} → {formatClock(segStart + segLength)}
                    </span>
                    <span className="text-[#a1a1aa]">
                      {segLength.toFixed(1)}s
                    </span>
                  </div>
                </div>

                {/* Fine-Tune Start & Duration Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                  <label className="space-y-1 block">
                    <div className="flex items-center justify-between text-[#a1a1aa] font-bold">
                      <span>{isAr ? 'نقطة البداية' : 'Start Time'}</span>
                      <span className="font-mono tabular-nums" dir="ltr">
                        {formatClock(segStart)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.1, maxAllowedStart)}
                      step={0.2}
                      value={Math.min(segStart, maxAllowedStart)}
                      disabled={analyzingSlice || exporting || maxAllowedStart <= 0.1}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setSegStart(v);
                        latestRangeRef.current = { start: v, length: segLength };
                      }}
                      onMouseUp={() =>
                        void applyCustomSegment(
                          loadedAudio,
                          latestRangeRef.current.start,
                          latestRangeRef.current.length
                        )
                      }
                      onTouchEnd={() =>
                        void applyCustomSegment(
                          loadedAudio,
                          latestRangeRef.current.start,
                          latestRangeRef.current.length
                        )
                      }
                      onKeyUp={() =>
                        void applyCustomSegment(
                          loadedAudio,
                          latestRangeRef.current.start,
                          latestRangeRef.current.length
                        )
                      }
                      className="w-full accent-[#1baca6] cursor-pointer"
                    />
                  </label>

                  <label className="space-y-1 block">
                    <div className="flex items-center justify-between text-[#a1a1aa] font-bold">
                      <span>{isAr ? 'مدة الفيديو' : 'Clip Length'}</span>
                      <span className="font-mono tabular-nums" dir="ltr">
                        {segLength.toFixed(1)}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={Math.min(MIN_SEGMENT_SEC, loadedAudio.duration)}
                      max={maxAllowedLength}
                      step={0.5}
                      value={Math.min(segLength, maxAllowedLength)}
                      disabled={analyzingSlice || exporting || loadedAudio.duration <= MIN_SEGMENT_SEC}
                      onChange={(e) => {
                        const nextLen = Number(e.target.value);
                        const clampedStart = Math.max(
                          0,
                          Math.min(loadedAudio.duration - nextLen, segStart)
                        );
                        setSegLength(nextLen);
                        setSegStart(clampedStart);
                        latestRangeRef.current = { start: clampedStart, length: nextLen };
                      }}
                      onMouseUp={() =>
                        void applyCustomSegment(
                          loadedAudio,
                          latestRangeRef.current.start,
                          latestRangeRef.current.length
                        )
                      }
                      onTouchEnd={() =>
                        void applyCustomSegment(
                          loadedAudio,
                          latestRangeRef.current.start,
                          latestRangeRef.current.length
                        )
                      }
                      onKeyUp={() =>
                        void applyCustomSegment(
                          loadedAudio,
                          latestRangeRef.current.start,
                          latestRangeRef.current.length
                        )
                      }
                      className="w-full accent-[#f4f4f5] cursor-pointer"
                    />
                  </label>
                </div>

                {/* Quick Jump + Audition Buttons */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={analyzingSlice || exporting}
                    onClick={() => {
                      setSegStart(loadedAudio.suggestedStartSec);
                      setSegLength(loadedAudio.suggestedLengthSec);
                      void applyCustomSegment(
                        loadedAudio,
                        loadedAudio.suggestedStartSec,
                        loadedAudio.suggestedLengthSec
                      );
                    }}
                    className="flex-1 min-w-[100px] py-1.5 px-2 rounded-md bg-[#f4f4f5]/15 hover:bg-[#f4f4f5]/25 border border-[#f4f4f5]/45 text-[11px] font-bold text-[#ffe68c] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>{isAr ? 'أقوى دروب' : 'Hottest Drop'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={analyzingSlice || exporting}
                    onClick={() => {
                      setSegStart(0);
                      void applyCustomSegment(loadedAudio, 0, segLength);
                    }}
                    className="py-1.5 px-2.5 rounded-md bg-[#121218] hover:bg-[#16161c] border border-white/10 text-[11px] font-bold text-[#e4e4e7] cursor-pointer disabled:opacity-50"
                  >
                    {isAr ? 'من 0:00' : 'From 0:00'}
                  </button>
                  <button
                    type="button"
                    disabled={analyzingSlice || exporting}
                    onClick={() => void handleAuditionSlice()}
                    className={`py-1.5 px-2.5 rounded-md border text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                      previewingAudioOnly
                        ? 'bg-[#1baca6]/25 border-[#5ce1db] text-white'
                        : 'bg-[#121218] hover:bg-[#16161c] border-white/10 text-[#5ce1db]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>
                      {previewingAudioOnly
                        ? isAr
                          ? 'إيقاف'
                          : 'Stop'
                        : isAr
                        ? 'اسمع الجزء'
                        : 'Hear Clip'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="text-xs font-bold text-[#ff8784] bg-[#ca3431]/20 border border-[#ca3431]/35 rounded-lg p-2.5">
                {errorMsg}
              </div>
            )}

            {/* Export Progress */}
            {exporting && (
              <div className="bg-[#0d0d12] rounded-xl p-3 border border-[#1baca6]/40 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#1baca6]" />
                    {isAr
                      ? 'جارٍ تسجيل وتصدير الفيديو مع المقطع المختار...'
                      : 'Recording video with your selected audio...'}
                  </span>
                  <span className="font-mono text-[#5ce1db] tabular-nums">{exportPct}%</span>
                </div>
                <div className="w-full h-2 bg-[#121218] rounded-full overflow-hidden" dir="ltr">
                  <div
                    className="h-full bg-[#1baca6] transition-all duration-100"
                    style={{ width: `${exportPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Primary Export / Share CTAs */}
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={building || analyzingSlice || exporting || !session || !hasCustomAudio}
                onClick={() => void handleExport()}
                className="flex-1 min-w-[180px] py-3 px-4 rounded-lg bg-[#1baca6] hover:bg-[#199e99] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {exporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {!hasCustomAudio
                    ? isAr
                      ? 'ارفع أغنية أولاً للتصدير'
                      : 'Upload a Song to Export'
                    : exportedVideo
                    ? isAr
                      ? 'إعادة تحميل الفيديو'
                      : 'Download Again'
                    : isAr
                    ? 'تصميم وتحميل الفيديو (9:16)'
                    : 'Export Video (9:16)'}
                </span>
              </button>

              {canShareFiles && (
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="py-3 px-4 rounded-lg chess-btn-primary font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{isAr ? 'مشاركة' : 'Share'}</span>
                </button>
              )}
            </div>

            {exportedVideo && (
              <div className="text-[11px] text-[#f4f4f5] font-bold text-center">
                {isAr
                  ? `تم تجهيز الفيديو بنجاح (arabchess-edit.${exportedVideo.ext})!`
                  : `Video ready (arabchess-edit.${exportedVideo.ext})!`}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const DEFAULT_MAX_SAFE = 30;
