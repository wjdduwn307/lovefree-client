import '../core/util.js';   // waits for the fonts before anything draws text

/* ================= cafe ambience (synthesized, no audio files) ================= */
export const Ambience = (() => {
  let ctx = null, master = null, buf = null, active = false, timers = [], chordIdx = 0, level = 0.9;
  let enabled = true; try { enabled = localStorage.getItem('yh3d_sound') !== 'off'; } catch (e) {}
  const r = (a, b) => a + Math.random() * (b - a);
  function pinkBuffer(sec) {
    const len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
        b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
      }
    }
    return b;
  }
  function noise(dest, offset = r(0, 5)) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(dest); s.start(0, offset); return s; }
  function filt(type, f, q = 0.7) { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
  function gain(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function lfo(rate, depth, target) { const o = ctx.createOscillator(); o.frequency.value = rate; const g = gain(depth); o.connect(g); g.connect(target); o.start(); }
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = gain(0);
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    buf = pinkBuffer(6);
    // room tone (air, fridge hum) and murmur kept low: a faint bed, not a hiss
    const room = filt('lowpass', 650); noise(room).loop = true; const rg = gain(0.12); room.connect(rg); rg.connect(master);
    // crowd murmur: band-passed noise voices whose loudness drifts and flutters like speech
    for (const [f, q, rate, v] of [[330, 1.1, 0.13, .5], [520, 1.4, 0.21, .42], [780, 1.7, 0.09, .32], [1150, 2.2, 0.27, .2]]) {
      const bp = filt('bandpass', f, q), g = gain(v * 0.19);
      noise(bp); bp.connect(g);
      lfo(rate, v * 0.14, g.gain); lfo(rate * r(14, 22), v * 0.063, g.gain);
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) { pan.pan.value = r(-0.6, 0.6); g.connect(pan); pan.connect(master); } else g.connect(master);
    }
  }
  function clink() {          // spoon on cup / cup on saucer
    const t = ctx.currentTime + 0.02, f = r(2300, 3900), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = gain(1); if (pan) { pan.pan.value = r(-0.9, 0.9); out.connect(pan); pan.connect(master); } else out.connect(master);
    const n = Math.random() < 0.35 ? 2 : 1;
    for (let k = 0; k < n; k++) for (const [mul, amp] of [[1, .025], [2.76, .011], [5.4, .005]]) {
      const o = ctx.createOscillator(), g = gain(0), tt = t + k * r(0.09, 0.16);
      o.frequency.value = f * mul; o.connect(g); g.connect(out);
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(amp, tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, tt + r(0.25, 0.5));
      o.start(tt); o.stop(tt + 0.6);
    }
  }
  function steam() {          // milk steamer hiss with a little gurgle
    const t = ctx.currentTime + 0.05, dur = r(2.5, 4);
    // hiss kept quiet and with the harsh top cut off (lowpass) so it sits behind the clinks
    const hp = filt('highpass', 2600), soft = filt('lowpass', 6500), g = gain(0), s = noise(hp); hp.connect(soft); soft.connect(g); g.connect(master);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.6); g.gain.setValueAtTime(0.05, t + dur - 0.8); g.gain.linearRampToValueAtTime(0, t + dur);
    const lp = filt('lowpass', 380), g2 = gain(0), s2 = noise(lp); lp.connect(g2); g2.connect(master);
    g2.gain.setValueAtTime(0, t + 0.6); g2.gain.linearRampToValueAtTime(0.18, t + 1.2); g2.gain.linearRampToValueAtTime(0, t + dur);
    lfo(9, 0.08, g2.gain);
    s.stop(t + dur + 0.1); s2.stop(t + dur + 0.1);
  }
  const CHORDS = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];   // Fmaj7 Em7 Dm7 Cmaj7
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function chord() {          // soft lo-fi electric-piano pad in the background
    const t = ctx.currentTime + 0.05, notes = CHORDS[chordIdx++ % 4], lp = filt('lowpass', 1400), out = gain(1);
    lp.connect(out); out.connect(master);
    notes.forEach((m, i) => {
      const o = ctx.createOscillator(), g = gain(0); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = r(-6, 6);
      o.connect(g); g.connect(lp); const tt = t + i * 0.03;
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.022, tt + 0.08); g.gain.exponentialRampToValueAtTime(0.0008, tt + 3.9);
      o.start(tt); o.stop(tt + 4);
    });
    if (Math.random() < 0.6) {  // a little melody note on top
      const o = ctx.createOscillator(), g = gain(0), m = notes[3] + [5, 7, 9, 12][(Math.random() * 4) | 0], tt = t + r(0.8, 2.2);
      o.type = 'sine'; o.frequency.value = hz(m); o.connect(g); g.connect(lp);
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.018, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.0006, tt + 1.6);
      o.start(tt); o.stop(tt + 1.7);
    }
  }
  function every(fn, min, max) {
    const tick = () => { if (!active) return; try { fn(); } catch (e) {} timers.push(setTimeout(tick, r(min, max))); };
    timers.push(setTimeout(tick, r(min, max) * 0.4));
  }
  function fade(v, sec) {
    if (!ctx) return; const g = master.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(v, now + sec);
  }
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (active) ctx.resume(); });
  return {
    get enabled() { return enabled; },
    fx(name) { if (!ctx || !active || !enabled) return; try { ({ steam, clink })[name](); } catch (e) {} },
    start() {                 // call from a click handler (browser autoplay rules)
      try { if (!ctx) build(); ctx.resume(); } catch (e) { return; }
      timers.forEach(clearTimeout); timers = []; active = true;
      every(clink, 3000, 7000); every(steam, 30000, 60000); every(chord, 4000, 4000);
      fade(enabled ? level : 0, 1.5);
    },
    setLevel(v) { level = v; if (active && enabled) fade(v, 1.2); },
    stop() { active = false; timers.forEach(clearTimeout); timers = []; fade(0, 0.8); },
    toggle() {
      enabled = !enabled; try { localStorage.setItem('yh3d_sound', enabled ? 'on' : 'off'); } catch (e) {}
      if (active) { try { ctx.resume(); } catch (e) {} fade(enabled ? level : 0, 0.4); }
      return enabled;
    }
  };
})();

