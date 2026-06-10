/* Web Audio sound effects — no external files needed */

const Sounds = (() => {
  let ctx = null;
  let enabled = true;

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, duration, type = 'sine', volume = 0.15, ramp = true) {
    if (!enabled) return;
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = volume;
    if (ramp) gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duration);
  }

  function noise(duration, volume = 0.08) {
    if (!enabled) return;
    const c = getCtx();
    const buffer = c.createBuffer(1, c.sampleRate * duration, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    const gain = c.createGain();
    src.buffer = buffer;
    gain.gain.value = volume;
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    src.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  const sfx = {
    tap: () => tone(520, 0.06, 'sine', 0.1),
    click: () => tone(380, 0.08, 'triangle', 0.12),
    success: () => {
      tone(523, 0.1, 'sine', 0.14);
      setTimeout(() => tone(659, 0.1, 'sine', 0.14), 80);
      setTimeout(() => tone(784, 0.15, 'sine', 0.14), 160);
    },
    error: () => {
      tone(200, 0.15, 'sawtooth', 0.12);
      setTimeout(() => tone(150, 0.2, 'sawtooth', 0.1), 100);
    },
    tick: () => tone(800, 0.04, 'square', 0.06),
    levelUp: () => {
      tone(440, 0.1, 'sine', 0.13);
      setTimeout(() => tone(554, 0.1, 'sine', 0.13), 90);
      setTimeout(() => tone(659, 0.1, 'sine', 0.13), 180);
      setTimeout(() => tone(880, 0.2, 'sine', 0.13), 270);
    },
    start: () => {
      tone(330, 0.12, 'sine', 0.12);
      setTimeout(() => tone(440, 0.18, 'sine', 0.14), 120);
    },
    win: () => {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.14), i * 120));
    },
    ready: () => tone(600, 0.08, 'sine', 0.1),
    go: () => {
      noise(0.05, 0.06);
      tone(880, 0.15, 'square', 0.1);
    },
  };

  return {
    play(name) { if (sfx[name]) sfx[name](); },
    setEnabled(val) { enabled = val; },
    isEnabled() { return enabled; },
    unlock() { getCtx(); },
  };
})();
