import { SoundPack } from '../types/chess';

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let activePack: SoundPack = 'wood';

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
}

export function setSoundPack(pack: SoundPack) {
  activePack = pack;
}

export function getSoundPack(): SoundPack {
  return activePack;
}

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore autoplay errors
  }
}

function playTone(
  type: OscillatorType,
  baseFreq: number,
  endFreq: number,
  duration: number,
  gainPeak: number,
  filterFreq = 1400
) {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = type;
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(filterFreq, now);
  filter.frequency.exponentialRampToValueAtTime(220, now + duration);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playWoodThock(baseFreq: number, endFreq: number, duration: number, gainPeak: number) {
  playTone('triangle', baseFreq, endFreq, duration, gainPeak, 1100);
}

function playNoiseSnap(duration: number, peak: number, freq: number) {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, now);
  filter.Q.value = 1.8;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
}

function playChime(freqs: number[], step = 0.075, duration = 0.22, gainPeak = 0.14) {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  freqs.forEach((f, idx) => {
    const start = now + idx * step;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = activePack === 'arcade' ? 'square' : 'sine';
    osc.frequency.setValueAtTime(f, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(activePack === 'arcade' ? gainPeak * 0.55 : gainPeak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  });
}

export function playMoveSound() {
  switch (activePack) {
    case 'glass':
      playTone('sine', 920, 620, 0.09, 0.16, 2600);
      playNoiseSnap(0.025, 0.06, 2400);
      break;
    case 'arcade':
      playTone('square', 360, 520, 0.065, 0.09, 1800);
      break;
    case 'marble':
      playTone('triangle', 175, 68, 0.095, 0.42, 850);
      playNoiseSnap(0.05, 0.18, 1700);
      break;
    default:
      playWoodThock(240, 105, 0.085, 0.34);
      playNoiseSnap(0.045, 0.12, 920);
  }
}

export function playCaptureSound() {
  switch (activePack) {
    case 'glass':
      playTone('sine', 1240, 540, 0.12, 0.22, 3200);
      playNoiseSnap(0.06, 0.16, 3000);
      break;
    case 'arcade':
      playTone('sawtooth', 420, 140, 0.11, 0.12, 2200);
      break;
    case 'marble':
      playTone('triangle', 145, 52, 0.12, 0.48, 760);
      playNoiseSnap(0.08, 0.3, 1900);
      break;
    default:
      playWoodThock(190, 72, 0.11, 0.42);
      playNoiseSnap(0.07, 0.26, 1350);
  }
}

export function playCastleSound() {
  playMoveSound();
  setTimeout(() => {
    playMoveSound();
  }, 90);
}

export function playCheckSound() {
  playMoveSound();
  if (activePack === 'arcade') {
    playChime([660, 880], 0.04, 0.13, 0.1);
  } else {
    playChime([520, 680], 0.04, 0.15, 0.11);
  }
}

export function playPromoteSound() {
  playChime([440, 554.37, 659.25], 0.055, 0.2, 0.14);
}

export function playPremoveSound() {
  playWoodThock(310, 200, 0.05, 0.15);
}

export function playLowTimeSound() {
  playChime([740], 0, 0.09, 0.09);
}

export function playGameStartSound() {
  playChime([392, 523.25], 0.08, 0.22, 0.14);
}

export function playGameEndSound(won: boolean) {
  if (won) {
    playChime([523.25, 659.25, 783.99, 1046.5], 0.09, 0.35, 0.15);
  } else {
    playChime([392, 349.23, 293.66], 0.12, 0.35, 0.13);
  }
}

export function playPuzzleSuccessSound() {
  playChime([587.33, 880], 0.07, 0.24, 0.14);
}

export function playPuzzleErrorSound() {
  playChime([220, 196], 0.08, 0.18, 0.12);
}

export function previewSoundPack(pack: SoundPack) {
  const prev = activePack;
  activePack = pack;
  playMoveSound();
  setTimeout(() => {
    playCaptureSound();
    activePack = prev;
  }, 150);
}
