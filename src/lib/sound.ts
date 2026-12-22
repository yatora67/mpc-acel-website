/** A quiet computer made of generated sound: fans, a low hum and a warm chord. No audio files. */
export function startHum() {
  const ctx = new AudioContext(), out = ctx.createGain();
  out.gain.value = 0; out.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = noise.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 4; }
  for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[d.length - 4000 + i] * (1 - i / 4000); // hides the loop point
  const air = ctx.createBufferSource(); air.buffer = noise; air.loop = true; air.loopEnd = 4 - 4000 / ctx.sampleRate;
  const band = ctx.createBiquadFilter(); band.type = "bandpass"; band.frequency.value = 420; band.Q.value = 0.5;
  const airLevel = ctx.createGain(); airLevel.gain.value = 0.16; air.connect(band).connect(airLevel).connect(out); air.start();
  [[55, 0.05], [110, 0.03], [164.8, 0.016], [220, 0.014], [277.2, 0.01], [329.6, 0.008]].forEach(([f, v], i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), swell = ctx.createOscillator(), depth = ctx.createGain();
    o.frequency.value = f; g.gain.value = v; swell.frequency.value = 0.05 + i * 0.017; depth.gain.value = v * 0.5;
    swell.connect(depth).connect(g.gain); o.connect(g).connect(out); o.start(); swell.start();
  });
  // Rain on the windows, as loud as the weather outside
  const drops = ctx.createBufferSource(); drops.buffer = noise; drops.loop = true; drops.loopEnd = air.loopEnd; drops.playbackRate.value = 1.7;
  const high = ctx.createBiquadFilter(); high.type = "highpass"; high.frequency.value = 1400;
  const wet = ctx.createGain(); wet.gain.value = 0; drops.connect(high).connect(wet).connect(out); drops.start();
  // Far thunder, a moment after the lightning
  const thunder = () => {
    if (ctx.state !== "running") return;
    const boom = ctx.createBufferSource(), deep = ctx.createBiquadFilter(), level = ctx.createGain(), t = ctx.currentTime + 1 + Math.random() * 1.5;
    boom.buffer = noise; boom.playbackRate.value = 0.35; deep.type = "lowpass"; deep.frequency.value = 130; level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(2.4, t + 0.35); level.gain.linearRampToValueAtTime(1.1, t + 0.9); level.gain.linearRampToValueAtTime(1.7, t + 1.4); level.gain.exponentialRampToValueAtTime(0.001, t + 4.5);
    boom.connect(deep).connect(level).connect(out); boom.start(t); boom.stop(t + 4.6);
  };
  addEventListener("thunder", thunder);
  const hidden = () => { if (document.hidden) ctx.suspend(); else ctx.resume(); };
  document.addEventListener("visibilitychange", hidden);
  out.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 1.5);
  return {
    rain(k: number) { wet.gain.setTargetAtTime(k * 1.6, ctx.currentTime, 1); },
    stop() {
    removeEventListener("thunder", thunder); document.removeEventListener("visibilitychange", hidden);
    out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    setTimeout(() => ctx.close(), 700);
    },
  };
}
