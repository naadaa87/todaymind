/* 오늘마음 소리 엔진: 브라우저(Web Audio)에서 직접 만드는 자연 소리와 종소리 */
(function () {
  var ctx, master, bufs = {};
  function audio() {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function noise(type) {
    if (bufs[type]) return bufs[type];
    var len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), last = 0, b = [0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else if (type === 'pink') { b[0] = 0.99886 * b[0] + w * 0.0555179; b[1] = 0.99332 * b[1] + w * 0.0750759; b[2] = 0.969 * b[2] + w * 0.153852; b[3] = 0.8665 * b[3] + w * 0.3104856; b[4] = 0.55 * b[4] + w * 0.5329522; b[5] = -0.7616 * b[5] - w * 0.016898; d[i] = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362) * 0.11; b[6] = w * 0.115926; }
      else d[i] = w;
    }
    return (bufs[type] = buf);
  }
  function src(type) { var s = ctx.createBufferSource(); s.buffer = noise(type); s.loop = true; return s; }
  function chime(freq, vol, len) {
    audio(); var t = ctx.currentTime;
    [1, 2.76, 5.4].forEach(function (m, i) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol / (i * 2.2 + 1), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 6) / (i + 1));
      o.connect(g); g.connect(master); o.start(t); o.stop(t + (len || 6));
    });
  }
  var LAYERS = [
    { k: 'rain', e: '🌧️', n: '빗소리', make: function (out) { var s = src('pink'); var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500; var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000; s.connect(hp); hp.connect(lp); lp.connect(out); s.start(); return [s]; } },
    { k: 'wave', e: '🌊', n: '파도', make: function (out) { var s = src('brown'); var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; var g = ctx.createGain(); g.gain.value = 0.5; var lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; var lg = ctx.createGain(); lg.gain.value = 0.45; lfo.connect(lg); lg.connect(g.gain); s.connect(lp); lp.connect(g); g.connect(out); s.start(); lfo.start(); return [s, lfo]; } },
    { k: 'wind', e: '🍃', n: '바람', make: function (out) { var s = src('white'); var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 600; bp.Q.value = 1.2; var lfo = ctx.createOscillator(); lfo.frequency.value = 0.05; var lg = ctx.createGain(); lg.gain.value = 350; lfo.connect(lg); lg.connect(bp.frequency); var g = ctx.createGain(); g.gain.value = 0.35; s.connect(bp); bp.connect(g); g.connect(out); s.start(); lfo.start(); return [s, lfo]; } },
    { k: 'stream', e: '💧', n: '시냇물', make: function (out) { var s = src('white'); var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7; var g = ctx.createGain(); g.gain.value = 0.25; var lfo = ctx.createOscillator(); lfo.frequency.value = 3.1; var lg = ctx.createGain(); lg.gain.value = 0.08; lfo.connect(lg); lg.connect(g.gain); s.connect(bp); bp.connect(g); g.connect(out); s.start(); lfo.start(); return [s, lfo]; } },
    { k: 'fire', e: '🔥', n: '모닥불', make: function (out) {
      var s = src('brown'); var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; var g = ctx.createGain(); g.gain.value = 0.6; s.connect(lp); lp.connect(g); g.connect(out); s.start();
      var timer = { stop: function () { clearTimeout(timer.id); timer.dead = true; } };
      (function pop() { if (timer.dead) return; var t = ctx.currentTime; var b = ctx.createBufferSource(); b.buffer = noise('white'); var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500 + Math.random() * 2000; var cg = ctx.createGain(); cg.gain.setValueAtTime(0.0001, t); cg.gain.exponentialRampToValueAtTime(0.4 + Math.random() * 0.5, t + 0.005); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.04 + Math.random() * 0.05); b.connect(hp); hp.connect(cg); cg.connect(out); b.start(t, Math.random() * 3, 0.1); timer.id = setTimeout(pop, 60 + Math.random() * 500); })();
      return [s, timer];
    } },
    { k: 'bowl', e: '🎐', n: '싱잉볼', make: function (out) {
      var timer = { stop: function () { clearTimeout(timer.id); timer.dead = true; } };
      (function ring() { if (timer.dead) return; var t = ctx.currentTime, f = [196, 220, 261.6, 293.7][Math.floor(Math.random() * 4)];
        [1, 2.76, 5.4, 8.9].forEach(function (m, i) { var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m * (1 + (Math.random() - 0.5) * 0.002); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18 / (i * 1.8 + 1), t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 11 / (i * 0.7 + 1)); o.connect(g); g.connect(out); o.start(t); o.stop(t + 12); });
        timer.id = setTimeout(ring, 9000 + Math.random() * 6000); })();
      return [timer];
    } },
  ];
  // 소리 한 겹을 켜고, 끌 수 있는 손잡이를 돌려줌
  function start(k, vol) {
    audio();
    var l = LAYERS.filter(function (x) { return x.k === k; })[0]; if (!l) return null;
    var g = ctx.createGain(); g.gain.value = 0; g.connect(master);
    var nodes = l.make(g); var v = vol == null ? 0.6 : vol;
    g.gain.linearRampToValueAtTime(v, ctx.currentTime + 1.5);
    var dead = false;
    return {
      k: k,
      setVol: function (x) { v = x; if (!dead) g.gain.setTargetAtTime(x, ctx.currentTime, 0.2); },
      stop: function (fade) {
        if (dead) return; dead = true; fade = fade == null ? 0.8 : fade;
        g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
        setTimeout(function () { nodes.forEach(function (n) { try { n.stop(); } catch (e) {} }); try { g.disconnect(); } catch (e) {} }, fade * 1000 + 120);
      },
    };
  }
  TM.Sound = {
    audio: audio, chime: chime, start: start,
    layers: LAYERS.map(function (l) { return { k: l.k, e: l.e, n: l.n }; }),
    bell: function () { chime(196, 0.32, 9); },
    fadeMaster: function (to, sec) { audio(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(to, ctx.currentTime + (sec || 1)); },
  };
  TM.chime = chime;
})();
