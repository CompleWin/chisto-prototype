'use strict';

// A hard piece bounces against the tube several times. Lint briefly seals
// the intake with a lower, padded gulp. Bake the short sounds only on startup.
function pickupBuffer(context, hard) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.21), rate);
  const data = buffer.getChannelData(0);
  let start = 0;
  for (let bounce = 0; bounce < (hard ? 4 : 1); bounce++) {
    let phase = 0, air = 0, body = 0;
    const frequency = hard ? 310 + Math.random() * 190 : 145 + Math.random() * 39;
    for (let i = start; i < data.length; i++) {
      const t = (i - start) / rate;
      const attack = Math.min(1, t / (hard ? 0.0008 : 0.014));
      const pitch = hard ? 0.77 + 0.52 * Math.exp(-t * 160) : 0.46 + 0.80 * Math.exp(-t * 19);
      phase += frequency * pitch * 2 * Math.PI / rate;
      air += (Math.random() * 2 - 1 - air) * (hard ? 0.52 : 0.12);
      body += (air - body) * 0.075;
      const knock = Math.sin(phase) + 0.54 * Math.sin(phase * 2.37);
      const tap = knock * 0.45 * Math.exp(-t * 96)
        + (0.32 * Math.sin(phase * 5.37) + air) * Math.exp(-t * 240);
      const gulp = (0.37 * knock + body * 1.8 + air) * Math.exp(-t * 29);
      data[i] += attack * (hard ? tap * 0.63 ** bounce : gulp);
    }
    start += Math.round(rate * (0.021 + Math.random() * 0.022));
  }
  return buffer;
}

class CleaningAudio {
  start() {
    if (!this.context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try {
        this.setup(new Audio());
      } catch (error) {
        console.warn('Звуки уборки недоступны', error);
        return;
      }
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
  }

  setup(context) {
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = () => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.start(0, Math.random() * 2);
      return source;
    };
    const filter = (type, frequency, quality) => {
      const node = context.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = quality;
      return node;
    };
    const gain = value => {
      const node = context.createGain();
      node.gain.value = value;
      return node;
    };
    const master = gain(0.7);
    master.connect(context.destination);
    const vacuum = gain(0);
    const crackle = gain(0);
    const rag = gain(0);
    const brush = gain(0);
    for (const channel of [vacuum, crackle, rag, brush]) channel.connect(master);

    const vacuumFilter = filter('lowpass', 1200, 0.7);
    noise().connect(vacuumFilter).connect(vacuum);
    noise().connect(filter('bandpass', 530, 2.3)).connect(gain(0.75)).connect(vacuum);
    const motor = context.createOscillator();
    motor.type = 'triangle';
    motor.frequency.value = 76;
    motor.connect(filter('lowpass', 440, 1)).connect(gain(0.32)).connect(vacuum);
    motor.start();
    noise().connect(filter('bandpass', 2900, 1.3)).connect(crackle);
    noise().connect(filter('bandpass', 900, 0.8)).connect(rag);
    noise().connect(filter('bandpass', 3800, 1.6)).connect(brush);

    this.bookDrop = new Audio('sounds/falling-book.wav');
    this.cupBreak = new Audio('sounds/china-cup-breaks.wav');
    this.nodes = { master, vacuum, crackle, rag, brush, vacuumFilter, motor };
    this.hard = Array.from({ length: 5 }, () => pickupBuffer(context, true));
    this.soft = Array.from({ length: 3 }, () => pickupBuffer(context, false));
    this.lastTap = this.lastGulp = -1;
    this.dip = this.dipTime = 0;
    this.context = context;
  }

  motorDip(now) {
    return this.dip * Math.exp(-12 * (now - this.dipTime));
  }

  swallow(hard, soft) {
    if (this.context?.state !== 'running') return;
    const now = this.context.currentTime;
    const play = (bank, mass, volume) => {
      const source = this.context.createBufferSource();
      const gain = this.context.createGain();
      const size = Math.min(1, Math.sqrt(mass / 2.2));
      source.buffer = bank[Math.floor(Math.random() * bank.length)];
      source.playbackRate.value = 1.28 - 0.42 * size + Math.random() * 0.14;
      gain.gain.value = volume * (0.32 + 0.68 * size);
      source.connect(gain).connect(this.nodes.master);
      source.start(now);
    };
    if (hard && now - this.lastTap > (hard > 1 ? 0.012 : 0.029)) {
      play(this.hard, hard, 0.44);
      this.lastTap = now;
    }
    if (soft && now - this.lastGulp > (soft > 1 ? 0.022 : 0.075)) {
      play(this.soft, soft, 0.68);
      this.lastGulp = now;
    }
    this.dip = Math.min(1, this.motorDip(now) + 0.38 * soft + 0.16 * hard);
    this.dipTime = now;
  }

  update(tool, active, load = 0, speed = 0) {
    if (!this.context) return;
    const { vacuum, crackle, rag, brush, vacuumFilter, motor } = this.nodes;
    const now = this.context.currentTime;
    const vacuuming = active && tool === 0;
    const dip = this.motorDip(now);
    vacuum.gain.setTargetAtTime(vacuuming ? 0.18 - 0.07 * dip : 0, now, vacuuming ? 0.034 : 0.092);
    motor.frequency.setTargetAtTime(vacuuming ? 124 + 13 * load - 33 * dip : 76, now, dip > 0.4 ? 0.019 : 0.074);
    vacuumFilter.frequency.setTargetAtTime(1160 + 860 * load - 680 * dip, now, 0.045);
    crackle.gain.setTargetAtTime(vacuuming ? 0.076 * load * (0.52 + Math.random() * 0.48) : 0, now, 0.022);
    rag.gain.setTargetAtTime(active && tool === 1 ? 0.04 + speed * 0.5 : 0, now, 0.05);
    brush.gain.setTargetAtTime(active && tool === 2 ? (0.03 + speed * 0.32) * (0.55 + Math.random() * 0.45) : 0, now, 0.02);
  }

  impact(sound) {
    if (!sound) return;
    sound.volume = this.nodes.master.gain.value;
    sound.currentTime = 0;
    sound.play().catch(error => console.warn('Не удалось воспроизвести звук удара', error));
  }

  thud() {
    this.impact(this.bookDrop);
  }

  smash() {
    this.impact(this.cupBreak);
  }

  chime(won) {
    if (!this.context || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [1318.5, 1975.5, 2637];
    notes.forEach((frequency, index) => {
      const at = now + index * 0.085;
      const tone = this.context.createOscillator();
      const volume = this.context.createGain();
      tone.type = won ? 'triangle' : 'sine';
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.11, at + 0.012);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.7);
      tone.connect(volume).connect(this.nodes.master);
      tone.start(at);
      tone.stop(at + 0.75);
    });
  }
}
