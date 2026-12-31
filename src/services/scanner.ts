/** An imitation of gradient noise: short square pulses, as in a fast imaging sequence. Quiet on purpose. */
export function startScanner(): (() => void) | null {
  const Ctx = window.AudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.6);
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 2400;
  low.connect(master).connect(ctx.destination);
  const gate = ctx.createGain();
  gate.connect(low);
  for (const [f, g] of [[587, 0.5], [880, 0.28], [146, 0.6]] as const) {
    const o = ctx.createOscillator();
    const v = ctx.createGain();
    o.type = "square";
    o.frequency.value = f;
    v.gain.value = g;
    o.connect(v).connect(gate);
    o.start();
  }
  // Groups of knocks with a pause, scheduled one second ahead
  let t = ctx.currentTime;
  const plan = () => {
    while (t < ctx.currentTime + 1) {
      const beat = Math.round((t * 1000) / 95) % 14;
      gate.gain.setValueAtTime(beat < 11 ? 1 : 0, t);
      gate.gain.setValueAtTime(0, t + 0.055);
      t += 0.095;
    }
  };
  plan();
  const timer = setInterval(plan, 300);
  return () => {
    clearInterval(timer);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    setTimeout(() => void ctx.close(), 300);
  };
}
