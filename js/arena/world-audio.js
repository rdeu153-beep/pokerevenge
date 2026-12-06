let audioContext;
let masterGain;
let musicGain;
let natureGain;
let masterVolume = 0.72;
let unlocked = false;
let menuActive = false;
let musicTimer = 0;
let nextMusicStep = 0;
let musicStep = 0;
let windSource;
let windOscillator;
let birdTimer = 0;

const melody = [0, null, 2, 4, null, 2, 4, 5, 4, null, 2, 0, null, 1, 2, null];
const scale = [523.25, 587.33, 659.25, 783.99, 880];
const chords = [
  [261.63, 329.63, 392],
  [196, 246.94, 293.66],
  [220, 261.63, 329.63],
  [174.61, 220, 261.63]
];

function createAudioGraph() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    console.warn("Este navegador no admite audio Web Audio.");
    return false;
  }

  audioContext = new AudioContextConstructor();
  masterGain = audioContext.createGain();
  masterGain.gain.value = masterVolume;
  masterGain.connect(audioContext.destination);

  musicGain = audioContext.createGain();
  musicGain.gain.value = 0.42;
  musicGain.connect(masterGain);

  natureGain = audioContext.createGain();
  natureGain.gain.value = 0.72;
  natureGain.connect(masterGain);
  return true;
}

function playTone(frequency, duration, volume, waveform, destination, startTime, endFrequency = frequency) {
  const oscillator = audioContext.createOscillator();
  const envelope = audioContext.createGain();
  const endTime = startTime + duration;

  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, startTime);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), endTime);
  envelope.gain.setValueAtTime(0.0001, startTime);
  envelope.gain.exponentialRampToValueAtTime(volume, startTime + Math.min(0.025, duration * 0.2));
  envelope.gain.exponentialRampToValueAtTime(0.0001, endTime);
  oscillator.connect(envelope);
  envelope.connect(destination);
  oscillator.start(startTime);
  oscillator.stop(endTime + 0.02);
}

function scheduleMusicStep(time, step) {
  const measure = Math.floor(step / 8) % chords.length;
  const note = melody[step % melody.length];
  if (note !== null) playTone(scale[note], 0.24, 0.038, "triangle", musicGain, time);
  if (step % 4 === 0) {
    playTone(chords[measure][0] / 2, 0.5, 0.036, "sine", musicGain, time);
  }
  if (step % 8 === 0) {
    chords[measure].forEach((frequency, index) => {
      playTone(frequency, 1.65, 0.009, "sine", musicGain, time, frequency * 1.002);
      if (index === 0) playTone(frequency * 2, 0.22, 0.018, "triangle", musicGain, time + 0.04);
    });
  }
}

function startMusic() {
  if (musicTimer || !audioContext) return;
  musicStep = 0;
  nextMusicStep = audioContext.currentTime + 0.06;
  musicTimer = window.setInterval(() => {
    const horizon = audioContext.currentTime + 0.14;
    while (nextMusicStep < horizon) {
      scheduleMusicStep(nextMusicStep, musicStep);
      musicStep = (musicStep + 1) % 32;
      nextMusicStep += 60 / 96 / 2;
    }
  }, 80);
}

function scheduleBirdsong() {
  if (!menuActive || !audioContext || audioContext.state !== "running") return;
  const start = audioContext.currentTime + 0.2;
  const chirps = 2 + Math.floor(Math.random() * 2);
  for (let index = 0; index < chirps; index++) {
    const time = start + index * 0.22;
    const pitch = 2350 + Math.random() * 650;
    playTone(pitch, 0.14, 0.025, "sine", natureGain, time, pitch * 1.28);
  }
  birdTimer = window.setTimeout(scheduleBirdsong, 9000 + Math.random() * 9000);
}

function startNature() {
  if (!menuActive || windSource || !audioContext || audioContext.state !== "running") return;

  const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 3, audioContext.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = (Math.random() * 2 - 1) * 0.35;

  const filter = audioContext.createBiquadFilter();
  const windGain = audioContext.createGain();
  windSource = audioContext.createBufferSource();
  windOscillator = audioContext.createOscillator();
  const windDepth = audioContext.createGain();
  filter.type = "lowpass";
  filter.frequency.value = 720;
  windGain.gain.value = 0.09;
  windDepth.gain.value = 0.025;
  windOscillator.frequency.value = 0.09;
  windSource.buffer = buffer;
  windSource.loop = true;
  windSource.connect(filter);
  filter.connect(windGain);
  windGain.connect(natureGain);
  windOscillator.connect(windDepth);
  windDepth.connect(windGain.gain);
  windSource.start();
  windOscillator.start();
  birdTimer = window.setTimeout(scheduleBirdsong, 5000 + Math.random() * 4000);
}

function stopNature() {
  window.clearTimeout(birdTimer);
  birdTimer = 0;
  if (windSource) {
    windSource.stop();
    windSource.disconnect();
    windSource = null;
  }
  if (windOscillator) {
    windOscillator.stop();
    windOscillator.disconnect();
    windOscillator = null;
  }
}

function resumeAudio() {
  if (!audioContext || audioContext.state === "running") return;
  void audioContext.resume().then(() => {
    startMusic();
    startNature();
  }).catch(error => {
    console.warn("No se pudo reanudar el audio del juego.", error);
  });
}

function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  document.removeEventListener("pointerdown", unlockAudio, true);
  document.removeEventListener("keydown", unlockAudio, true);
  if (!audioContext && !createAudioGraph()) return;
  resumeAudio();
}

export function setWorldAudioVolume(volume) {
  if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
    throw new RangeError("El volumen de audio debe estar entre 0 y 1.");
  }
  masterVolume = volume;
  if (masterGain && audioContext) {
    masterGain.gain.setTargetAtTime(volume, audioContext.currentTime, 0.04);
  }
}

export function setWorldMenuActive(active) {
  menuActive = Boolean(active);
  if (!audioContext || !unlocked) return;
  if (menuActive) startNature();
  else stopNature();
}

document.addEventListener("pointerdown", unlockAudio, true);
document.addEventListener("keydown", unlockAudio, true);
document.addEventListener("visibilitychange", () => {
  if (!audioContext || !unlocked) return;
  if (document.hidden) {
    stopNature();
    void audioContext.suspend().catch(error => {
      console.warn("No se pudo pausar el audio al ocultar el juego.", error);
    });
  } else {
    resumeAudio();
  }
});
