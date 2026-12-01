// Synthesised sound effects, made with the Web Audio API: no audio files, no
// network, nothing to load. Every sound is a short oscillator or noise burst
// shaped by an envelope, and the pickup blip climbs in pitch with the combo.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      try {
        context = new AudioContext();
      } catch {
        return null;
      }
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(startFreq, endFreq, seconds, type, gainValue) {
    const audio = ensure();
    if (audio === null || muted) return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(startFreq, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), now + seconds);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  function noise(seconds, gainValue, lowFreq) {
    const audio = ensure();
    if (audio === null || muted) return;
    const now = audio.currentTime;
    const length = Math.max(1, Math.floor(audio.sampleRate * seconds));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(now);
  }

  return {
    /** Warm up the audio context on the first user gesture, so later sounds play. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** A core collected: higher combo, higher blip. */
    pickup(combo) {
      const base = 520 * Math.pow(1.06, Math.min(combo, 12));
      tone(base, base * 1.5, 0.12, 'sine', 0.16);
      tone(base * 2, base * 2.4, 0.08, 'triangle', 0.05);
    },
    /** A near miss: a soft whoosh that says "that was close, and it paid". */
    nearMiss() {
      noise(0.18, 0.1, 2400);
    },
    /** The ship is hit: a low thud plus noise. */
    hit() {
      tone(160, 40, 0.35, 'sawtooth', 0.2);
      noise(0.4, 0.22, 900);
    },
    /** The ship is lost to the star: a long falling tone. */
    starDeath() {
      tone(420, 55, 0.8, 'sine', 0.18);
      noise(0.7, 0.12, 500);
    },
    /** A wave clears: a short rising fanfare. */
    waveClear() {
      tone(392, 392, 0.1, 'triangle', 0.14);
      setTimeout(() => tone(523, 523, 0.1, 'triangle', 0.14), 90);
      setTimeout(() => tone(784, 784, 0.22, 'triangle', 0.16), 180);
    },
    /** A dash: a quick airy burst. */
    dash() {
      noise(0.14, 0.12, 3200);
    },
    /** Game over: two low notes. */
    gameOver() {
      tone(220, 220, 0.25, 'triangle', 0.16);
      setTimeout(() => tone(165, 110, 0.5, 'triangle', 0.16), 220);
    },
  };
}
