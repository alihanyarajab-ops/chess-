import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Language } from '../types/chess';
import viceBoardImg from '../assets/images/intro_vice_board_1798463357660.jpg';
import viceKingImg from '../assets/images/intro_vice_king_1798463356649.jpg';

interface IntroSplashProps {
  lang: Language;
  soundEnabled: boolean;
  onFinish: () => void;
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
}

type Beat = 1 | 2 | 3;

const TOTAL_MS = 5400;
const EXIT_MS = 540;

function playViceSynthIntro() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.close().catch(() => {});
      return;
    }

    const now = ctx.currentTime;
    // Warm analog Vice-City synth pad (F#m -> D -> A -> E shimmer vibe)
    const padFreqs = [146.83, 220, 293.66, 369.99];
    padFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1650, now + 3.4);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.018, now + 0.7);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 5.1);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 5.2);
    });

    // Dramatic Beat-2 & Beat-3 cinematic bass drops
    [1.88, 3.52].forEach((offset, idx) => {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(idx === 0 ? 110 : 128, now + offset);
      sub.frequency.exponentialRampToValueAtTime(34, now + offset + 0.65);
      subGain.gain.setValueAtTime(0.0001, now + offset);
      subGain.gain.linearRampToValueAtTime(0.24, now + offset + 0.03);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.75);
      sub.connect(subGain).connect(ctx.destination);
      sub.start(now + offset);
      sub.stop(now + offset + 0.8);
    });

    window.setTimeout(() => ctx.close().catch(() => {}), 5500);
  } catch {
    // Autoplay blocked or unsupported
  }
}

export const IntroSplash: React.FC<IntroSplashProps> = ({
  lang,
  soundEnabled,
  onFinish,
}) => {
  const isAr = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [beat, setBeat] = useState<Beat>(1);
  const [flashKey, setFlashKey] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [boardFailed, setBoardFailed] = useState(false);
  const [kingFailed, setKingFailed] = useState(false);
  const doneRef = useRef(false);

  const dismiss = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setExiting(true);
    window.setTimeout(onFinish, EXIT_MS);
  }, [onFinish]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setBeat(3);
      const t = window.setTimeout(dismiss, 550);
      return () => window.clearTimeout(t);
    }

    if (soundEnabled) {
      playViceSynthIntro();
    }

    const t2 = window.setTimeout(() => {
      setBeat(2);
      setFlashKey((k) => k + 1);
    }, 1880);

    const t3 = window.setTimeout(() => {
      setBeat(3);
      setFlashKey((k) => k + 1);
    }, 3520);

    const tEnd = window.setTimeout(dismiss, TOTAL_MS);

    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(tEnd);
    };
  }, [dismiss, soundEnabled]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dismiss]);

  // Living Vice-City coral / gold / cyan twilight embers
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = ['#ffbe6b', '#ff5d8f', '#39e5d6', '#ffd97d', '#ffffff'];
    let raf = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const embers: Ember[] = Array.from({ length: 58 }).map((_, i) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: -0.3 + Math.random() * 0.9,
      vy: -0.5 - Math.random() * 1.15,
      r: 0.9 + Math.random() * 2.4,
      color: palette[i % palette.length],
      alpha: 0.25 + Math.random() * 0.65,
    }));

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const e of embers) {
        e.x += e.vx;
        e.y += e.vy;
        if (e.y < -8) {
          e.y = canvas.height + 8;
          e.x = Math.random() * canvas.width;
        }
        if (e.x > canvas.width + 8) e.x = -8;
        ctx.save();
        ctx.globalAlpha = e.alpha;
        ctx.fillStyle = e.color;
        ctx.shadowColor = e.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-label={isAr ? 'مقدمة شطرنج العرب السينمائية' : 'ArabChess Cinematic Intro'}
      onClick={dismiss}
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#120b1f] select-none cursor-pointer ${
        exiting ? 'intro-curtain-exit' : ''
      }`}
    >
      {/* Guaranteed Sunset Twilight Fallback Mesh */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(160deg, #1b0f35 0%, #5b1d5c 36%, #d94e6f 68%, #ff9b5b 100%)',
        }}
      />

      {/* Shot 1: Sunset Rooftop Marble Chessboard */}
      {beat === 1 && !boardFailed && (
        <img
          src={viceBoardImg}
          alt=""
          onError={() => setBoardFailed(true)}
          className="vice-ken-burns-1 absolute inset-0 w-full h-full object-cover"
        />
      )}

      {/* Shot 2 & 3: Rain-Slicked Heroic Gold Chess King at Twilight */}
      {(beat === 2 || beat === 3) && !kingFailed && (
        <img
          src={viceKingImg}
          alt=""
          onError={() => setKingFailed(true)}
          className={`vice-ken-burns-2 absolute inset-0 w-full h-full object-cover transition-[filter] duration-700 ${
            beat === 3 ? 'brightness-[0.52] saturate-[1.2] blur-[3px]' : 'brightness-[0.88]'
          }`}
        />
      )}

      {/* Vice-City Twilight Atmospheric Color Scrim */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            beat === 3
              ? 'radial-gradient(circle at 50% 48%, rgba(255,94,132,0.22) 0%, rgba(29,14,52,0.78) 60%, rgba(12,8,24,0.96) 100%)'
              : 'linear-gradient(to top, rgba(16,8,30,0.86) 0%, rgba(16,8,30,0.24) 48%, rgba(16,8,30,0.58) 100%)',
        }}
      />

      {/* Living Golden-Coral-Cyan Sparks */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 w-full h-full" />

      {/* Camera Flash Cut on Beat Transitions */}
      {flashKey > 0 && (
        <div
          key={flashKey}
          className="vice-flash-cut pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at center, rgba(255,228,176,0.95) 0%, rgba(255,93,143,0.45) 55%, rgba(18,11,31,0) 100%)',
          }}
        />
      )}

      {/* Cinema 2.39:1 Letterbox Bars */}
      <div className="vice-letterbox-top pointer-events-none absolute top-0 inset-x-0 h-[8vh] min-h-[44px] max-h-[82px] bg-black/95 z-20 flex items-center justify-between px-5 sm:px-8">
        <span className="text-[11px] font-bold tracking-widest text-[#f4f4f5]/85 whitespace-nowrap">
          {isAr ? 'مقدّمة سينمائية' : 'ARABCHESS ORIGINAL'}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            dismiss();
          }}
          className="pointer-events-auto px-3.5 py-1.5 rounded bg-white/10 hover:bg-white/25 text-xs font-bold text-white border border-white/20 transition-colors whitespace-nowrap cursor-pointer"
        >
          {isAr ? 'تخطّي المقدمة' : 'Skip Intro'}
        </button>
      </div>

      {/* Center Stage Content */}
      <div className="relative z-10 px-6 text-center max-w-4xl mx-auto">
        {beat === 1 && (
          <div key="beat1" className="vice-caption-slam space-y-2.5">
            <h1 className="text-4xl sm:text-6xl font-extrabold text-white drop-shadow-[0_8px_28px_rgba(0,0,0,0.8)]">
              {isAr ? 'الساحة جاهزة.' : 'The Board Is Set.'}
            </h1>
            <p className="text-sm sm:text-base font-bold text-[#ffd7a1] drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)]">
              {isAr ? 'مواجهات حقيقية لحظياً · بطولات حيّة' : 'Real-Time Rated Matches · Live Arenas'}
            </p>
          </div>
        )}

        {beat === 2 && (
          <div key="beat2" className="vice-caption-slam space-y-2.5">
            <h1 className="text-4xl sm:text-6xl font-extrabold text-white drop-shadow-[0_8px_32px_rgba(0,0,0,0.85)]">
              {isAr ? 'كل نقلة تصنع أسطورة.' : 'Every Move Writes History.'}
            </h1>
            <p className="text-sm sm:text-base font-bold text-[#7ef3e9] drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)]">
              {isAr ? 'مليار لغز ودرس · Stockfish 19 Lite' : '1B Puzzles & Lessons · Stockfish 19 Lite'}
            </p>
          </div>
        )}

        {beat === 3 && (
          <div key="beat3" className="relative flex flex-col items-center justify-center py-6">
            {/* Iconic Giant GTA-VI-Style "64" Sunset Emblem Behind Title */}
            <div
              aria-hidden="true"
              className="vice-crest-bg vice-sunset-text pointer-events-none select-none font-black leading-none tracking-tighter text-[150px] sm:text-[230px] md:text-[270px] drop-shadow-[0_20px_50px_rgba(255,77,132,0.45)] opacity-90 -mb-20 sm:-mb-28 md:-mb-32"
              style={{ fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' }}
            >
              64
            </div>

            {/* Foreground Chrome-White Wordmark Lockup */}
            <div className="vice-logo-reveal relative flex flex-col items-center">
              {/* Lens Flare Sweep */}
              <div
                className="vice-flare-sweep pointer-events-none absolute inset-y-0 w-1/2"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.48) 50%, transparent 100%)',
                }}
              />

              <div className="flex items-center gap-3">
                <h1 className="text-5xl sm:text-7xl md:text-8xl font-black text-white drop-shadow-[0_10px_36px_rgba(0,0,0,0.92)] leading-tight">
                  {isAr ? 'شطرنج العرب' : 'ArabChess'}
                </h1>
                <span
                  className="inline-flex items-center justify-center w-11 h-11 sm:w-14 sm:h-14 rounded-full text-white font-black text-base sm:text-xl border-2 border-white/90 shadow-[0_0_32px_rgba(57,229,214,0.8)] shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #41e0d9 0%, #1baca6 55%, #0f7672 100%)',
                  }}
                >
                  !!
                </span>
              </div>

              {/* Clean Sunset Metadata Line */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm font-extrabold text-[#ffe4cc] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                <span>{isAr ? 'أونلاين' : 'Online'}</span>
                <span aria-hidden="true" className="text-[#ff5d8f]">·</span>
                <span>{isAr ? 'بطولات' : 'Tournaments'}</span>
                <span aria-hidden="true" className="text-[#ff5d8f]">·</span>
                <span>{isAr ? 'مليار لغز ودرس' : '1B Puzzles & Lessons'}</span>
                <span aria-hidden="true" className="text-[#ff5d8f]">·</span>
                <span dir="ltr">Stockfish 19 Lite</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Letterbox Bar with Sunset Progress Sweep */}
      <div className="vice-letterbox-bottom pointer-events-none absolute bottom-0 inset-x-0 h-[8vh] min-h-[44px] max-h-[82px] bg-black/95 z-20 flex flex-col justify-between">
        <div className="w-full h-[3px] bg-white/10 overflow-hidden">
          <div
            className="vice-progress-bar w-full h-full"
            style={{
              background: 'linear-gradient(90deg, #ff9b5b 0%, #ff4d84 48%, #9b51e0 76%, #39e5d6 100%)',
            }}
          />
        </div>
        <div className="flex-1 flex items-center justify-center text-[11px] font-bold text-white/65">
          {isAr ? 'انقر في أي مكان للدخول فوراً' : 'Click anywhere to enter immediately'}
        </div>
      </div>
    </div>
  );
};
