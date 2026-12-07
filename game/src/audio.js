// Every sound is synthesised with WebAudio: no audio files, no network. A short
// filtered-noise crowd bed runs under play, and kicks, whistles and the goal cheer
// are oscillators and noise bursts shaped by envelopes.
export function createAudio() {
  let context = null;
  let master = null;
  let crowdGain = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(context.destination);
    startCrowdBed();
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  /** The crowd bed: looped brown-ish noise through a low-pass, quiet until a goal. */
  function startCrowdBed() {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(2);
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    crowdGain = context.createGain();
    crowdGain.gain.value = 0.05;
    source.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(master);
    source.start();
  }

  function blip(frequency, duration, type, volume, slideTo) {
    if (!context) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, volume, filterFrequency) {
    if (!context) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(duration + 0.05);
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
    source.stop(now + duration + 0.05);
  }

  return {
    /** Call from any user gesture: browsers only allow audio after one. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    kick(power) {
      if (!ensure()) return;
      blip(150 + power * 60, 0.09, 'sine', 0.5 + power * 0.3, 55);
      noiseBurst(0.06, 0.18, 900);
    },
    pass() {
      if (!ensure()) return;
      blip(420, 0.07, 'triangle', 0.22, 640);
    },
    tackle() {
      if (!ensure()) return;
      noiseBurst(0.08, 0.22, 500);
    },
    save() {
      if (!ensure()) return;
      noiseBurst(0.25, 0.35, 700);
      blip(220, 0.18, 'sine', 0.25, 90);
    },
    whistle(kind) {
      if (!ensure()) return;
      const notes = kind === 'fulltime' ? [2350, 2350, 2350] : kind === 'goal' ? [2350] : [2350, 2350];
      const gap = kind === 'fulltime' ? 0.22 : 0.16;
      notes.forEach((frequency, i) => {
        window.setTimeout(() => blip(frequency, 0.18, 'square', 0.16), i * gap * 1000);
      });
    },
    /** The goal cheer: the crowd bed swells, then settles back over a few seconds. */
    cheer() {
      if (!ensure()) return;
      const now = context.currentTime;
      crowdGain.gain.cancelScheduledValues(now);
      crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
      crowdGain.gain.linearRampToValueAtTime(0.5, now + 0.15);
      crowdGain.gain.exponentialRampToValueAtTime(0.05, now + 4.5);
      noiseBurst(1.4, 0.5, 1100);
      blip(523, 0.5, 'triangle', 0.12);
      blip(659, 0.5, 'triangle', 0.12);
      blip(784, 0.7, 'triangle', 0.14);
    },
  };
}
