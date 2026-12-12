// Procedural WebAudio bleeps: no audio files, everything is a tiny
// oscillator envelope shaped per event. Created lazily on first input
// so browsers never block it, and silenced wholesale by the mute toggle.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return context;
  }
  const AudioCtor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioCtor) return null;
  context = new AudioCtor();
  return context;
}

function tone(frequency, seconds, type, gain, delay = 0, slideTo = null) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const envelope = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  envelope.gain.setValueAtTime(gain, start);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(envelope).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.02);
}

const SOUNDS = {
  step: () => tone(520, 0.07, 'sine', 0.05, 0, 640),
  bump: () => tone(140, 0.12, 'triangle', 0.09, 0, 90),
  melt: () => tone(300, 0.4, 'sine', 0.1, 0, 880),
  pollen: () => {
    tone(880, 0.12, 'sine', 0.08);
    tone(1318, 0.18, 'sine', 0.08, 0.09);
  },
  sticky: () => tone(220, 0.3, 'sine', 0.09, 0, 130),
  nectar: () => {
    tone(1046, 0.1, 'sine', 0.08);
    tone(1568, 0.16, 'sine', 0.08, 0.07);
  },
  crumble: () => {
    tone(180, 0.35, 'triangle', 0.1, 0, 70);
    tone(120, 0.3, 'triangle', 0.07, 0.08, 55);
  },
  current: () => tone(440, 0.3, 'sine', 0.07, 0, 990),
  sting: () => tone(1100, 0.28, 'sawtooth', 0.07, 0, 300),
  finish: () => {
    [523, 659, 784, 1046].forEach((note, index) => tone(note, 0.32, 'triangle', 0.11, index * 0.13));
  },
  select: () => tone(700, 0.09, 'triangle', 0.07, 0, 940),
};

export function playSound(name) {
  if (muted) return;
  const sound = SOUNDS[name];
  if (sound) sound();
}

/** Call from any press or click so the context is allowed to start. */
export function unlockAudio() {
  ensureContext();
}
