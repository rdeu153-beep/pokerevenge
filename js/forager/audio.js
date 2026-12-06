export class Soundscape {
  constructor(volume = 0.35) {
    this.volume = volume;
    this.context = null;
    this.master = null;
    this.failed = false;
  }

  setVolume(volume) {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.volume * 0.17, this.context.currentTime, 0.04);
    }
  }

  play(name) {
    if (this.volume <= 0 || this.failed) return;
    try {
      if (!this.context) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
          this.failed = true;
          return;
        }
        this.context = new AudioContextClass();
        this.master = this.context.createGain();
        this.master.gain.value = this.volume * 0.17;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === "suspended") this.context.resume();
      const presets = {
        collect: [660, 880, .09],
        attack: [220, 145, .08],
        capture: [523, 784, .34],
        build: [245, 392, .15],
        level: [440, 880, .42],
        evolve: [330, 990, .55],
        hurt: [145, 95, .18],
        error: [180, 130, .12]
      };
      const [startFrequency, endFrequency, duration] = presets[name] || presets.collect;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = name === "hurt" || name === "attack" ? "triangle" : "square";
      oscillator.frequency.setValueAtTime(startFrequency, this.context.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(35, endFrequency), this.context.currentTime + duration);
      gain.gain.setValueAtTime(.42, this.context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, this.context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(this.master);
      oscillator.start();
      oscillator.stop(this.context.currentTime + duration);
    } catch (error) {
      this.failed = true;
      console.error("El audio del juego no está disponible en este navegador.", error);
    }
  }
}
