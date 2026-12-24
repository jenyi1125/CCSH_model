let audioContext = null;
let muted = false;

function getContext() {
  const AudioContextType = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextType) return null;
  try {
    if (!audioContext) audioContext = new AudioContextType();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    return audioContext;
  } catch {
    return null;
  }
}

function tone(frequency, duration, options = {}) {
  if (muted) return false;
  const context = getContext();
  if (!context) return false;
  try {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;
    oscillator.type = options.type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    if (options.endFrequency) oscillator.frequency.exponentialRampToValueAtTime(options.endFrequency, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(options.volume || 0.04, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
    return true;
  } catch {
    return false;
  }
}

function unlockAudio() {
  getContext();
}

function setMuted(value) {
  muted = Boolean(value);
  return muted;
}

function isMuted() {
  return muted;
}

function playDribble() {
  tone(92, 0.07, { volume: 0.028, endFrequency: 58 });
}

function playShot() {
  tone(230, 0.12, { type: 'triangle', volume: 0.035, endFrequency: 125 });
}

function playScore() {
  tone(520, 0.13, { type: 'triangle', volume: 0.045 });
  tone(780, 0.2, { type: 'sine', volume: 0.04 });
}

function playBlock() {
  tone(125, 0.14, { type: 'square', volume: 0.035, endFrequency: 75 });
}

function playSteal() {
  tone(190, 0.09, { type: 'square', volume: 0.03, endFrequency: 110 });
}

function playPickup() {
  tone(420, 0.1, { type: 'triangle', volume: 0.035 });
  tone(620, 0.13, { type: 'sine', volume: 0.03 });
}

module.exports = { setMuted, isMuted, unlockAudio, playDribble, playShot, playScore, playBlock, playSteal, playPickup };
