"use strict";

const MineAudio = (() => {
  const maxSources = 8, fadeSeconds = 0.15, tapNoisePeriod = 0.084;
  const root = 293.665, pentatonic = [0, 2, 4, 7, 9];
  const random = (min, max) => min + audioRandom() * (max - min);
  const scale = (steps, base = root) => steps.map(step => base * 2 ** (step / 12));
  const db = level => 10 ** (level / 20);
  const burstTimes = new Map();
  let ctx, masterGain, sfxGain, musicGain, whiteNoise, pending, audioRandom;
  let volume, musicEnabled, paused = false, voices = 0, lastTapNoise = -Infinity;
  let pad, padStopTimer, sparkTimer, sparkAt;

  function init() {
    volume ??= CONFIG.audio.defaults.volume;
    musicEnabled ??= CONFIG.audio.defaults.music;
    audioRandom ??= seededRandom(Date.now());
    for (const event of ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown"]) {
      document.addEventListener(event, unlockOnGesture, { capture: true, passive: true });
    }
    for (const event of ["pointercancel", "touchcancel"]) document.addEventListener(event, clearPending, true);
  }

  function clearPending() { pending = null; }

  function unlockOnGesture(event) {
    if (!event.isTrusted || paused || document.hidden) return;
    if (event.type.startsWith("pointer") && (!event.isPrimary || event.button !== 0)) return;
    if (event.type === "keydown" && (event.repeat || event.ctrlKey || event.altKey || event.metaKey)) return;
    if (navigator.userActivation?.isActive === false) {
      // На таче порода реагирует на pointerdown, а браузер разрешает звук лишь при отпускании.
      if (!ctx && (event.type === "pointerdown" || event.type === "touchstart")) pending ??= [];
      return;
    }
    unlock();
  }

  function unlock() {
    if (paused || document.hidden) return;
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) { clearPending(); return; }
      try { ctx = new Context(); }
      catch (_) { clearPending(); return; }
      masterGain = ctx.createGain(); masterGain.gain.value = volume;
      sfxGain = ctx.createGain(); sfxGain.connect(masterGain);
      musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(masterGain);
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12; compressor.ratio.value = 4; compressor.knee.value = 18;
      masterGain.connect(compressor).connect(ctx.destination);
      ctx.onstatechange = () => { if (ctx.state === "running") scheduleSpark(); else stopSpark(); };
      syncMusic();
    }
    if (ctx.state !== "running") resume();
    const firstTouch = pending;
    clearPending();
    firstTouch?.forEach(([name, opts]) => play(name, opts));
  }

  function suspend() {
    paused = true;
    clearPending(); stopSpark();
    ctx?.suspend().catch(() => {});
  }

  function resume() {
    if (document.hidden) return;
    paused = false;
    ctx?.resume().catch(() => {});
    startPad(); scheduleSpark();
  }

  function fade(param, target) {
    const at = ctx.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at);
    else {
      const current = param.value;
      param.cancelScheduledValues(at); param.setValueAtTime(current, at);
    }
    param.linearRampToValueAtTime(target, at + fadeSeconds);
  }

  function setMasterVolume(value) {
    if (!Number.isFinite(value)) return;
    const next = Math.max(0, Math.min(1, value)), wasSilent = !volume;
    if (next === volume) return;
    volume = next;
    if (ctx) {
      fade(masterGain.gain, volume);
      if (wasSilent !== !volume) syncMusic();
    }
  }

  function setMusicEnabled(enabled) {
    if (enabled === musicEnabled) return;
    musicEnabled = enabled;
    syncMusic();
  }

  function envelope(param, at, duration, peak, attack = 0.003) {
    param.setValueAtTime(0, at);
    param.linearRampToValueAtTime(peak, at + attack);
    param.exponentialRampToValueAtTime(peak * 0.001, at + duration - 0.002);
    param.linearRampToValueAtTime(0, at + duration);
  }

  function startVoice(source, nodes, at, end, offset) {
    voices++;
    source.onended = () => {
      source.onended = null;
      source.disconnect();
      nodes.forEach(node => node.disconnect());
      voices--;
      startPad();
    };
    if (offset === undefined) source.start(at); else source.start(at, offset);
    if (end !== undefined) source.stop(end);
  }

  function filter(type, hz, q = 0) {
    const node = ctx.createBiquadFilter();
    node.type = type; node.frequency.value = hz; node.Q.value = q;
    return node;
  }

  function notes(at, pitches, peak, { duration, step = 0, wave = "sine", attack, to, echo = 0, output = sfxGain }) {
    if (voices >= maxSources) return false;
    const osc = ctx.createOscillator(), gain = ctx.createGain(), nodes = [gain];
    osc.type = wave; gain.gain.value = 0;
    osc.connect(gain).connect(output);
    let end;
    // Один генератор на арпеджио: меняем ноту в тишине между огибающими.
    pitches.forEach((hz, i) => {
      const start = at + i * step, last = i === pitches.length - 1;
      const length = last ? duration : step - 0.004;
      end = start + length;
      osc.frequency.setValueAtTime(hz, start);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, end);
      envelope(gain.gain, start, length, peak * (last ? 1 : 0.85), attack);
    });
    if (echo) {
      const delay = ctx.createDelay(), feedback = ctx.createGain();
      delay.delayTime.value = echo; feedback.gain.value = 0.24;
      gain.connect(delay).connect(feedback);
      feedback.connect(delay); feedback.connect(output);
      nodes.push(delay, feedback);
    }
    startVoice(osc, nodes, at, end + echo * 5);
    return true;
  }

  function noise(at, duration, peak, type, hz, { to, attack, shards = 0 } = {}) {
    if (voices >= maxSources) return false;
    if (!whiteNoise) {
      whiteNoise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 1.5), ctx.sampleRate);
      const data = whiteNoise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = random(-1, 1);
    }
    const source = ctx.createBufferSource(), nodes = [];
    source.buffer = whiteNoise;
    function layer(kind, frequency) {
      const band = filter(kind, frequency, kind === "bandpass" ? 1.25 : 0), gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(band).connect(gain).connect(sfxGain);
      nodes.push(band, gain);
      return { band, gain: gain.gain };
    }
    const main = layer(type, hz);
    if (to) {
      main.band.frequency.setValueAtTime(hz, at);
      main.band.frequency.exponentialRampToValueAtTime(to, at + duration);
    }
    envelope(main.gain, at, duration, peak, attack);
    if (shards) {
      const bits = layer("bandpass", 2400);
      for (let i = 0; i < shards; i++) {
        const start = at + i * 0.045 + random(0.03, 0.05);
        bits.band.frequency.setValueAtTime(random(1300, 4600), start);
        envelope(bits.gain, start, random(0.01, 0.02), peak * random(0.35, 0.65) / (1 + i * 0.27));
      }
    }
    startVoice(source, nodes, at, at + duration, random(0, whiteNoise.duration - duration));
    return true;
  }

  const cues = {
    tap(at, level, { strength = 1 }) {
      const pitch = random(0.92, 1.08);
      notes(at, [90 * pitch], level * strength * 0.8, { duration: 0.054 });
      if (at - lastTapNoise >= tapNoisePeriod && noise(at, random(0.025, 0.035), level * strength, "lowpass", 900 * pitch)) lastTapNoise = at;
    },
    chip: (at, level) => noise(at, 0.016, level * 0.42, "bandpass", random(1700, 3000)),
    break(at, level) {
      noise(at, 0.25, level, "lowpass", random(3500, 4500), { to: random(260, 340), shards: audioRandom() < 0.5 ? 3 : 4 });
      notes(at, [random(56, 65)], level * 0.84, { duration: 0.16, to: 46 });
    },
    common: (at, level) => notes(at, [1047], level * 0.6, { duration: 0.075, wave: "triangle" }),
    coin: (at, level) => notes(at, [880, 1320], level * 0.84, { step: 0.05, duration: 0.15 }),
    rare: (at, level) => notes(at, scale([0, 4, 7]), level * 0.70, { wave: "triangle", step: 0.085, duration: 0.22, echo: 0.093 }),
    epic(at, level) {
      notes(at, scale([0, 4, 7, 12], 392), level * 0.82, { wave: "triangle", step: 0.105, duration: 0.34 });
      notes(at, [root / 4], level * 0.45, { duration: 0.58, attack: 0.05 });
    },
    legendary(at, level) {
      notes(at, scale(pentatonic, 440), level * 0.9, { wave: "triangle", step: 0.13, duration: 0.49 });
      noise(at, random(0.8, 1), level * 0.58, "bandpass", 420, { to: 5600, attack: 0.56 });
    },
    mythic(at, level) {
      notes(at, scale([0, 7, 12, 19, 24], root), level * 0.78, { step: 0.076, duration: 0.43, echo: 0.123 });
      notes(at, [root / 4], level * 0.39, { duration: 0.95, attack: 0.08, to: root / 8 });
    },
    artifact(at, level) {
      notes(at, [55], level * 0.83, { duration: 1.2, attack: 0.49, to: 130 });
      notes(at + 0.33, scale([0, 7, 12], root * 2), level * 0.54, { wave: "triangle", step: 0.18, duration: 0.55, attack: 0.066 });
    },
    cut_perfect(at, level) {
      notes(at, [1760], level * 0.80, { duration: 0.27, echo: 0.052 });
      notes(at, [2860], level * 0.26, { duration: 0.12 });
    },
    cut_good: (at, level) => notes(at, [1320], level * 0.83, { duration: 0.19 }),
    cut_rough: (at, level) => notes(at, [790], level * 0.83, { duration: 0.13, to: 700 }),
    cut_chip(at, level) {
      notes(at, [435], level * 0.72, { duration: 0.078, to: 280 });
      noise(at, 0.019, level * 0.46, "bandpass", 1400);
    },
    buy(at, level) {
      notes(at, scale([0, 7], 523.25), level * 0.82, { wave: "triangle", step: 0.065, duration: 0.145 });
      noise(at, 0.17, level * 0.32, "bandpass", 750, { to: 2800, attack: 0.044 });
    },
    deny: (at, level) => notes(at, [120], level * 0.88, { duration: 0.08, attack: 0.009 }),
    depth(at, level) {
      notes(at + 0.10, [659], level * 0.67, { duration: 0.44, attack: 0.025 });
      noise(at, 0.52, level, "lowpass", 380, { to: 95, attack: 0.072 });
    },
    achievement: (at, level) => notes(at, scale([0, 7], 698.46), level * 0.72, { step: 0.09, duration: 0.24, wave: "triangle" }),
    showcase: (at, level) => notes(at, [520, 780], level * 0.67, { step: 0.041, duration: 0.105 }),
    museum: (at, level) => notes(at, [440, 880], level * 0.75, { step: 0.074, duration: 0.25, wave: "triangle" }),
    ui: (at, level) => notes(at, [360], level * 0.55, { duration: 0.012, wave: "square", to: 220 })
  };
  const category = { common: "find", rare: "find", epic: "find", legendary: "find",
    cut_perfect: "cut", cut_good: "cut", cut_rough: "cut", cut_chip: "cut", showcase: "collection", museum: "collection" };

  function play(name, opts = {}) {
    if (!volume || paused || document.hidden || !Object.hasOwn(cues, name)) return;
    if (!ctx) { if (pending && pending.length < maxSources) pending.push([name, opts]); return; }
    if (ctx.state === "closed" || voices >= maxSources) return;
    const now = ctx.currentTime, at = now + (opts.delay ?? 0), key = category[name] ?? name;
    const times = (burstTimes.get(key) ?? []).filter(time => now - time < 0.3);
    if (times.filter(time => Math.abs(at - time) < 0.3).length >= 2) return;
    times.push(at); burstTimes.set(key, times);
    cues[name](at, db(CONFIG.audio.levels[name]), opts);
  }

  function wantsMusic() { return musicEnabled && volume > 0; }

  function startPad() {
    if (!ctx || ctx.state === "closed" || paused || document.hidden || !wantsMusic() || pad || voices + 3 > maxSources) return;
    const lowpass = filter("lowpass", 600), lfo = ctx.createOscillator(), mod = ctx.createGain();
    const at = ctx.currentTime;
    lowpass.connect(musicGain);
    lfo.frequency.value = 0.073; mod.gain.value = 190;
    lfo.connect(mod).connect(lowpass.frequency);
    pad = [[root / 4, -7, "triangle", 0.31], [root / 2, 6, "sawtooth", 0.18]].map(([hz, cents, wave, level]) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = wave; osc.frequency.value = hz; osc.detune.value = cents; gain.gain.value = level;
      osc.connect(gain).connect(lowpass);
      startVoice(osc, [gain], at);
      return osc;
    });
    pad.push(lfo); startVoice(lfo, [mod, lowpass], at);
  }

  function stopSpark() { clearTimeout(sparkTimer); sparkTimer = null; }

  function scheduleSpark() {
    if (sparkTimer || ctx?.state !== "running" || paused || document.hidden || !wantsMusic()) return;
    sparkAt ??= ctx.currentTime + random(8, 15);
    sparkTimer = setTimeout(() => {
      sparkTimer = null;
      if (ctx.state !== "running" || paused || document.hidden || !wantsMusic()) return;
      if (ctx.currentTime >= sparkAt - 0.015) {
        const hz = root * 2 * 2 ** (pentatonic[Math.floor(random(0, pentatonic.length))] / 12);
        notes(Math.max(sparkAt, ctx.currentTime), [hz], 0.23, { duration: 0.3, attack: 0.017, wave: "triangle", output: musicGain });
        sparkAt = null;
      }
      scheduleSpark();
    }, Math.max(20, (sparkAt - ctx.currentTime) * 1000));
  }

  function syncMusic() {
    if (!ctx) return;
    clearTimeout(padStopTimer);
    const wanted = wantsMusic();
    fade(musicGain.gain, wanted ? db(CONFIG.audio.levels.music) : 0);
    if (wanted) { startPad(); scheduleSpark(); }
    else {
      stopSpark(); sparkAt = null;
      if (pad) {
        const end = ctx.currentTime + fadeSeconds;
        padStopTimer = setTimeout(() => {
          const oldPad = pad; pad = null;
          oldPad.forEach(osc => osc.stop(Math.max(ctx.currentTime, end)));
        }, fadeSeconds * 1000);
      }
    }
  }

  return { init, unlock, play, setMasterVolume, setMusicEnabled, suspend, resume };
})();
