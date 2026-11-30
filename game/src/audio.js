// All sound is synthesized with WebAudio oscillators: no audio files, no
// network. The synth starts on the first user gesture and stays quiet until
// then, so the page never needs permission up front.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function blip(frequency, duration, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') {
      if (ctx) ctx.resume().catch(() => {});
      return;
    }
    const start = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    pickup() { blip(620, 0.12, 'sine', 0.12, 940); },
    chop() { blip(180, 0.08, 'square', 0.08, 120); },
    craft() { blip(330, 0.16, 'triangle', 0.14, 520); blip(520, 0.18, 'triangle', 0.1, 780); },
    eat() { blip(440, 0.1, 'sine', 0.12, 660); },
    hurt() { blip(140, 0.25, 'sawtooth', 0.14, 70); },
    wolfHowl() { blip(520, 0.7, 'sine', 0.05, 760); },
    dawn() { blip(392, 0.3, 'triangle', 0.1, 523); blip(523, 0.4, 'triangle', 0.08, 659); },
    denied() { blip(160, 0.15, 'square', 0.08, 110); },
  };
}
