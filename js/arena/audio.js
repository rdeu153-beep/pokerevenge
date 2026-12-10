let audioContext;
let masterGain;
let masterVolume = 0.72;
const lastPlayed = new Map();

function initializeAudio() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return false;
  audioContext = new AudioContextConstructor();
  masterGain = audioContext.createGain();
  masterGain.gain.value = masterVolume;
  masterGain.connect(audioContext.destination);
  return true;
}

export function setSoundVolume(volume) {
  if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
    throw new RangeError("El volumen de sonido debe estar entre 0 y 1.");
  }
  masterVolume = volume;
  if (masterGain && audioContext) {
    masterGain.gain.setTargetAtTime(volume, audioContext.currentTime, 0.025);
  }
}

function tone(startFrequency, endFrequency, duration, waveform, volume, delay = 0) {
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(startFrequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(masterGain);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export function playSound(name) {
  if (masterVolume === 0) return;
  if (!audioContext && !initializeAudio()) return;
  if (audioContext.state === "suspended") void audioContext.resume();

  const now = performance.now();
  const last = lastPlayed.get(name) ?? -Infinity;
  const rateLimit = name === "dash" ? 52 : name === "hit" ? 48 : name === "playerHit" ? 75 : name === "gachaTick" ? 45 : 90;
  if (now - last < rateLimit) return;
  lastPlayed.set(name, now);

  if (name === "dash") {
    tone(620, 150, 0.12, "triangle", 0.14);
  } else if (name === "punch") {
    tone(340, 95, 0.09, "square", 0.12);
  } else if (name === "hit") {
    tone(190, 62, 0.1, "square", 0.18);
    tone(680, 240, 0.07, "triangle", 0.1);
  } else if (name === "playerHit") {
    tone(155, 48, 0.18, "sawtooth", 0.2);
  } else if (name === "ability") {
    tone(280, 720, 0.16, "triangle", 0.13);
    tone(480, 880, 0.11, "square", 0.07, 0.04);
  } else if (name === "charge") {
    tone(220, 390, 0.35, "triangle", 0.12);
    tone(330, 620, 0.32, "sine", 0.1, 0.18);
    tone(490, 920, 0.3, "square", 0.08, 0.38);
  } else if (name === "explosion") {
    tone(155, 32, 0.48, "sawtooth", 0.24);
    tone(74, 24, 0.58, "triangle", 0.2, 0.02);
    tone(920, 140, 0.12, "square", 0.08, 0.01);
  } else if (name === "ultradash") {
    tone(760, 210, 0.28, "sawtooth", 0.2);
    tone(125, 45, 0.3, "square", 0.18);
    tone(520, 1050, 0.24, "triangle", 0.13, 0.04);
  } else if (name === "special") {
    tone(360, 860, 0.18, "triangle", 0.17);
    tone(680, 1240, 0.22, "square", 0.11, 0.06);
    tone(940, 420, 0.2, "sawtooth", 0.1, 0.15);
  } else if (name === "ko") {
    tone(420, 110, 0.32, "square", 0.16);
    tone(170, 45, 0.36, "triangle", 0.14, 0.04);
  } else if (name === "victory") {
    tone(392, 392, 0.16, "square", 0.12);
    tone(523, 523, 0.16, "square", 0.13, 0.13);
    tone(659, 659, 0.16, "square", 0.14, 0.26);
    tone(784, 1047, 0.42, "triangle", 0.16, 0.39);
  } else if (name === "defeat") {
    tone(440, 220, 0.28, "triangle", 0.14);
    tone(220, 82, 0.42, "sawtooth", 0.12, 0.22);
  } else if (name === "start") {
    tone(330, 520, 0.13, "square", 0.11);
    tone(520, 760, 0.16, "triangle", 0.12, 0.12);
  } else if (name === "ui") {
    tone(540, 760, 0.06, "square", 0.08);
  } else if (name === "gachaStart") {
    tone(180, 520, 0.28, "triangle", 0.12);
    tone(260, 680, 0.34, "sine", 0.09, 0.12);
  } else if (name === "gachaTick") {
    tone(760, 580, 0.035, "square", 0.055);
  } else if (name === "gachaStop") {
    tone(480, 720, 0.16, "triangle", 0.15);
    tone(720, 960, 0.24, "sine", 0.12, 0.08);
  } else if (name === "gachaRare") {
    tone(392, 523, 0.22, "square", 0.12);
    tone(523, 659, 0.24, "triangle", 0.15, 0.1);
    tone(659, 1047, 0.42, "sine", 0.16, 0.22);
  }
}
