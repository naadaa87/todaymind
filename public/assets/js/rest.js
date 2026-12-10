(function () {
  var $ = TM.$, esc = TM.esc, W = TM.WEATHER;
  var TAGS = ['잘 잤어요', '피곤해요', '긴장돼요', '설레요', '외로워요', '화가 나요', '고마워요', '무기력해요', '바빠요', '평온해요', '불안해요', '뿌듯해요'];
  var ck = { weather: null, tags: [] };

  /* ── 마음 날씨 ── */
  $('#tags').innerHTML = TAGS.map(function (t) { return '<button class="chip soft" data-t="' + t + '">' + t + '</button>'; }).join('');
  function paint() {
    TM.$$('#weathers .wbtn').forEach(function (b) { b.classList.toggle('on', b.dataset.w === ck.weather); });
    TM.$$('#tags .chip').forEach(function (b) { b.classList.toggle('on', ck.tags.indexOf(b.dataset.t) >= 0); });
    $('#en-val').textContent = ['', '바닥이에요', '조금 남았어요', '반쯤', '넉넉해요', '가득해요'][+$('#energy').value];
  }
  TM.$$('#weathers .wbtn').forEach(function (b) { b.onclick = function () { ck.weather = b.dataset.w; $('#ck-more').classList.remove('hide'); TM.track('checkin_open', ck.weather); paint(); }; });
  TM.$$('#tags .chip').forEach(function (b) { b.onclick = function () { var i = ck.tags.indexOf(b.dataset.t); if (i >= 0) ck.tags.splice(i, 1); else if (ck.tags.length < 5) ck.tags.push(b.dataset.t); paint(); }; });
  $('#energy').oninput = paint; paint();
  var COMFORT = {
    sunny: '맑은 날이네요. 이 기분을 만든 게 무엇인지 기억해 두면 흐린 날에 꺼내 쓸 수 있어요.',
    partly: '구름이 조금 있어도 괜찮아요. 오늘 하루도 잘 지나가고 있어요.',
    fog: '머릿속이 뿌옇게 느껴지는 날이네요. 1분 호흡이나 물 한 잔으로 잠깐 멈춰 가요.',
    cloudy: '흐린 날도 지나가요. 오늘은 할 일을 하나만 줄여 보는 건 어때요?',
    rain: '마음에 비가 오는 날이네요. 빗소리를 틀어 두고 잠시 쉬어 가요.',
    storm: '많이 힘든 하루였나 봐요. 혼자 견디지 않아도 돼요.',
  };
  $('#ck-save').onclick = function () {
    TM.ready.then(function (d) {
      if (!d.user) return TM.loginPrompt('마음 날씨를 기록하려면 로그인해 주세요');
      var btn = $('#ck-save'); btn.disabled = true;
      TM.api('/api/rest/checkin', { body: { weather: ck.weather, energy: +$('#energy').value, tags: ck.tags, memo: $('#memo').value } }).then(function (r) {
        btn.disabled = false;
        $('#ck-done').classList.remove('hide');
        $('#ck-done').innerHTML = '<b>' + W[ck.weather][0] + ' ' + (r.updated ? '오늘의 마음 날씨를 고쳤어요.' : '오늘의 마음 날씨를 남겼어요.') + '</b><br>' + esc(COMFORT[ck.weather]) + (r.streak > 1 ? '<br>🔥 ' + r.streak + '일 연속 기록 중이에요.' : '') + ' <a href="/my/#checkins" style="text-decoration:underline">내 기록 보기</a>';
        $('#streak-tag').textContent = r.streak > 1 ? '🔥 ' + r.streak + '일 연속' : '오늘 기록 완료';
        btn.textContent = '마음 날씨 고치기';
        if (r.help) setTimeout(TM.helpModal, r.reward ? 1600 : 200);
        loadPulse();
      }).catch(function (e) { btn.disabled = false; TM.fail(e); });
    });
  };
  TM.ready.then(function (d) {
    if (!d.user || d.user.status !== 'active') return;
    TM.api('/api/rest/checkin').then(function (r) {
      if (r.streak > 1) $('#streak-tag').textContent = '🔥 ' + r.streak + '일 연속';
      if (r.item) { ck.weather = r.item.weather; ck.tags = r.item.tags || []; $('#energy').value = r.item.energy || 3; $('#memo').value = r.item.memo || ''; $('#ck-more').classList.remove('hide'); $('#ck-save').textContent = '마음 날씨 고치기'; $('#streak-tag').textContent = r.streak > 1 ? '🔥 ' + r.streak + '일 연속' : '오늘 기록 완료'; paint(); }
    });
  });

  /* ── 소리 엔진 (Web Audio로 직접 합성) ── */
  var ctx, master;
  function audio() {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function noiseBuffer(type) {
    var len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), last = 0, b = [0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else if (type === 'pink') { b[0] = 0.99886 * b[0] + w * 0.0555179; b[1] = 0.99332 * b[1] + w * 0.0750759; b[2] = 0.969 * b[2] + w * 0.153852; b[3] = 0.8665 * b[3] + w * 0.3104856; b[4] = 0.55 * b[4] + w * 0.5329522; b[5] = -0.7616 * b[5] - w * 0.016898; d[i] = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362) * 0.11; b[6] = w * 0.115926; }
      else d[i] = w;
    }
    return buf;
  }
  function chime(freq, vol, len) {
    audio(); var t = ctx.currentTime;
    [1, 2.76, 5.4].forEach(function (m, i) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol / (i * 2.2 + 1), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 6) / (i + 1));
      o.connect(g); g.connect(master); o.start(t); o.stop(t + (len || 6));
    });
  }
  TM.chime = chime;
  var LAYERS = [
    { k: 'rain', e: '🌧️', n: '빗소리', make: function (out) { var s = ctx.createBufferSource(); s.buffer = noiseBuffer('pink'); s.loop = true; var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500; var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000; s.connect(hp); hp.connect(lp); lp.connect(out); s.start(); return [s]; } },
    { k: 'wave', e: '🌊', n: '파도', make: function (out) { var s = ctx.createBufferSource(); s.buffer = noiseBuffer('brown'); s.loop = true; var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; var g = ctx.createGain(); g.gain.value = 0.5; var lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; var lg = ctx.createGain(); lg.gain.value = 0.45; lfo.connect(lg); lg.connect(g.gain); s.connect(lp); lp.connect(g); g.connect(out); s.start(); lfo.start(); return [s, lfo]; } },
    { k: 'wind', e: '🍃', n: '바람', make: function (out) { var s = ctx.createBufferSource(); s.buffer = noiseBuffer('white'); s.loop = true; var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 600; bp.Q.value = 1.2; var lfo = ctx.createOscillator(); lfo.frequency.value = 0.05; var lg = ctx.createGain(); lg.gain.value = 350; lfo.connect(lg); lg.connect(bp.frequency); var g = ctx.createGain(); g.gain.value = 0.35; s.connect(bp); bp.connect(g); g.connect(out); s.start(); lfo.start(); return [s, lfo]; } },
    { k: 'stream', e: '💧', n: '시냇물', make: function (out) { var s = ctx.createBufferSource(); s.buffer = noiseBuffer('white'); s.loop = true; var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7; var g = ctx.createGain(); g.gain.value = 0.25; var lfo = ctx.createOscillator(); lfo.frequency.value = 3.1; var lg = ctx.createGain(); lg.gain.value = 0.08; lfo.connect(lg); lg.connect(g.gain); s.connect(bp); bp.connect(g); g.connect(out); s.start(); lfo.start(); return [s, lfo]; } },
    { k: 'fire', e: '🔥', n: '모닥불', make: function (out) {
      var s = ctx.createBufferSource(); s.buffer = noiseBuffer('brown'); s.loop = true; var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; var g = ctx.createGain(); g.gain.value = 0.6; s.connect(lp); lp.connect(g); g.connect(out); s.start();
      var crack = ctx.createBufferSource(); crack.buffer = noiseBuffer('white');
      var timer = { stop: function () { clearTimeout(timer.id); } };
      (function pop() { if (!ctx) return; var t = ctx.currentTime; var b = ctx.createBufferSource(); b.buffer = crack.buffer; var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500 + Math.random() * 2000; var cg = ctx.createGain(); cg.gain.setValueAtTime(0.0001, t); cg.gain.exponentialRampToValueAtTime(0.4 + Math.random() * 0.5, t + 0.005); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.04 + Math.random() * 0.05); b.connect(hp); hp.connect(cg); cg.connect(out); b.start(t, Math.random() * 3, 0.1); timer.id = setTimeout(pop, 60 + Math.random() * 500); })();
      return [s, timer];
    } },
    { k: 'bowl', e: '🎐', n: '싱잉볼', make: function (out) {
      var timer = { stop: function () { clearTimeout(timer.id); } };
      (function ring() { var t = ctx.currentTime, f = [196, 220, 261.6, 293.7][Math.floor(Math.random() * 4)];
        [1, 2.76, 5.4, 8.9].forEach(function (m, i) { var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m * (1 + (Math.random() - 0.5) * 0.002); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18 / (i * 1.8 + 1), t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 11 / (i * 0.7 + 1)); o.connect(g); g.connect(out); o.start(t); o.stop(t + 12); });
        timer.id = setTimeout(ring, 9000 + Math.random() * 6000); })();
      return [timer];
    } },
  ];
  var mix = {}; // k -> {gain, nodes, on, vol}
  $('#mixer').innerHTML = LAYERS.map(function (l) { return '<div class="layer" data-k="' + l.k + '"><button><span>' + l.e + '</span>' + l.n + '</button><input type="range" class="range" min="0" max="100" value="60" aria-label="' + l.n + ' 소리 크기"></div>'; }).join('');
  var playing = false, played = 0, playTimer = null, soundSent = false, limit = 1200;
  function setLayer(k, on) {
    var l = LAYERS.find(function (x) { return x.k === k; }), el = $('.layer[data-k="' + k + '"]');
    var m = mix[k] || (mix[k] = { vol: +el.querySelector('input').value / 100 });
    m.on = on; el.classList.toggle('on', on);
    if (!playing) return;
    if (on && !m.nodes) { audio(); m.gain = ctx.createGain(); m.gain.gain.value = 0; m.gain.connect(master); m.nodes = l.make(m.gain); m.gain.gain.linearRampToValueAtTime(m.vol, ctx.currentTime + 1.5); }
    if (!on && m.nodes) { var g = m.gain, ns = m.nodes; g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8); setTimeout(function () { ns.forEach(function (n) { try { n.stop(); } catch (e) {} }); g.disconnect(); }, 900); m.nodes = null; }
  }
  TM.$$('.layer').forEach(function (el) {
    var k = el.dataset.k;
    el.querySelector('button').onclick = function () { var on = !(mix[k] && mix[k].on); if (!playing && on) { setLayer(k, true); start(); } else setLayer(k, on); };
    el.querySelector('input').oninput = function () { var m = mix[k] || (mix[k] = {}); m.vol = this.value / 100; if (m.gain) m.gain.gain.setTargetAtTime(m.vol, ctx.currentTime, 0.2); };
  });
  function fmt(s) { return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function start() {
    audio(); playing = true; limit = +$('#snd-timer').value;
    if (!Object.keys(mix).some(function (k) { return mix[k].on; })) { setLayer('rain', true); }
    Object.keys(mix).forEach(function (k) { if (mix[k].on) { mix[k].on = false; setLayer(k, true); } });
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(0.9, ctx.currentTime);
    $('#snd-play').textContent = '⏸ 멈춤'; TM.track('sound_play', Object.keys(mix).filter(function (k) { return mix[k].on; }).join('+'));
    var startAt = played;
    clearInterval(playTimer);
    playTimer = setInterval(function () {
      played++; $('#snd-time').textContent = fmt(played) + (limit ? ' / ' + fmt(limit) : '');
      if (played >= 600 && !soundSent) { soundSent = true; TM.ready.then(function (d) { if (d.user) TM.api('/api/rest/activity', { body: { type: 'sound', value: played } }).catch(function () {}); }); }
      if (limit && played - startAt >= limit) { master.gain.linearRampToValueAtTime(0, ctx.currentTime + 8); setTimeout(stop, 8200); clearInterval(playTimer); }
    }, 1000);
  }
  function stop() {
    playing = false; clearInterval(playTimer); $('#snd-play').textContent = '▶ 재생';
    Object.keys(mix).forEach(function (k) { var m = mix[k]; if (m.nodes) { m.nodes.forEach(function (n) { try { n.stop(); } catch (e) {} }); m.gain.disconnect(); m.nodes = null; } });
  }
  $('#snd-play').onclick = function () { if (playing) stop(); else start(); };

  /* ── 호흡 ── */
  var MODES = {
    calm: { steps: [['들이쉬기', 4, 1], ['내쉬기', 6, 0.62]], desc: '들이쉬기 4초, 내쉬기 6초. 내쉬는 숨을 길게 하면 몸이 쉬는 쪽으로 기울어요.' },
    box: { steps: [['들이쉬기', 4, 1], ['멈추기', 4, 1], ['내쉬기', 4, 0.62], ['멈추기', 4, 0.62]], desc: '넷 세며 들이쉬고, 멈추고, 내쉬고, 멈춰요. 긴장되는 일 앞에서 쓰기 좋아요.' },
    478: { steps: [['들이쉬기', 4, 1], ['멈추기', 7, 1], ['내쉬기', 8, 0.62]], desc: '코로 4초 들이쉬고, 7초 멈추고, 입으로 8초 내쉬어요. 어지러우면 바로 편하게 쉬세요.' },
  };
  var bmode = 'calm', blen = 60, brun = null;
  function segs(id, key, cb) { TM.$$('#' + id + ' button').forEach(function (b) { b.onclick = function () { if (brun) return; TM.$$('#' + id + ' button').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); cb(b.dataset[key]); }; }); }
  segs('br-mode', 'm', function (v) { bmode = v; $('#br-desc').textContent = MODES[v].desc; });
  segs('br-len', 's', function (v) { blen = +v; });
  var ball = $('#ball'), label = $('#br-label');
  function stopBreath(done) {
    clearTimeout(brun && brun.t); clearInterval(brun && brun.c); brun = null;
    ball.style.transitionDuration = '1.2s'; ball.style.transform = 'scale(.7)';
    $('#br-start').textContent = '시작하기';
    label.innerHTML = done ? '잘했어요<small>🌿</small>' : '준비되면<small>시작</small>';
  }
  $('#br-start').onclick = function () {
    if (brun) return stopBreath(false);
    audio(); TM.track('breath_start', bmode);
    var steps = MODES[bmode].steps, i = 0, startTs = Date.now();
    brun = {};
    $('#br-start').textContent = '그만하기';
    function step() {
      var el = (Date.now() - startTs) / 1000;
      if (el >= blen - 0.5) {
        stopBreath(true);
        if ($('#br-sound').checked) chime(261.6, 0.25, 5);
        TM.track('breath_done', bmode, Math.round(el));
        TM.ready.then(function (d) {
          if (d.user) TM.api('/api/rest/activity', { body: { type: 'breath', value: Math.round(el) } }).catch(function () {});
          else TM.toast('로그인하면 호흡할 때마다 마음씨를 받을 수 있어요');
        });
        return;
      }
      var s = steps[i % steps.length]; i++;
      ball.style.transitionDuration = s[1] + 's'; ball.style.transform = 'scale(' + s[2] + ')';
      if ($('#br-sound').checked && s[0] !== '멈추기') chime(s[0] === '들이쉬기' ? 329.6 : 220, 0.08, 2.5);
      if (navigator.vibrate && s[0] !== '멈추기') try { navigator.vibrate(30); } catch (e) {}
      var left = s[1];
      label.innerHTML = s[0] + '<small>' + left + '</small>';
      clearInterval(brun.c);
      brun.c = setInterval(function () { left--; if (left > 0) label.innerHTML = s[0] + '<small>' + left + '</small>'; }, 1000);
      brun.t = setTimeout(step, s[1] * 1000);
    }
    step();
  };
  if (location.hash === '#breath' && /from=orb/.test(location.search)) setTimeout(function () { $('#br-start').click(); }, 600);

  /* ── 마음 카드 ── */
  var flip = $('#flip'), cardIdx = -1;
  function draw() {
    var cards = window.TM_CARDS; var n; do { n = Math.floor(Math.random() * cards.length); } while (n === cardIdx && cards.length > 1); cardIdx = n;
    $('#c-kind').textContent = cards[n][0]; $('#c-text').textContent = cards[n][1];
    flip.classList.add('flipped'); TM.track('card_draw', 'rest', n);
    TM.ready.then(function (d) { if (d.user) TM.api('/api/rest/activity', { body: { type: 'card', value: n } }).catch(function () {}); });
  }
  flip.querySelector('.front').onclick = draw;
  $('#c-again').onclick = function () { if (!flip.classList.contains('flipped')) return draw(); flip.classList.remove('flipped'); setTimeout(draw, 500); };
  $('#c-share').onclick = function () { if (cardIdx < 0) return TM.toast('먼저 카드를 뽑아 주세요'); location.href = '/community/write/?board=line&text=' + encodeURIComponent('[' + window.TM_CARDS[cardIdx][1] + '] '); };

  /* ── 오늘 현황 ── */
  function loadPulse() {
    TM.api('/api/rest/pulse').then(function (p) {
      $('#pulse').innerHTML = '<div class="stats" style="grid-template-columns:repeat(3,1fr)"><div class="stat"><small>마음 날씨</small><b>' + TM.num(p.checkins) + '</b></div><div class="stat"><small>숨 고르기</small><b>' + TM.num(p.breaths) + '</b></div><div class="stat"><small>활동한 사람</small><b>' + TM.num(p.active) + '</b></div></div>' +
        (p.weather ? '<p style="font-weight:700;margin-top:14px">오늘의 하늘</p>' + TM.skyBar(p.weather) : '<p class="muted" style="font-size:13px;margin-top:12px">마음 날씨가 다섯 개 이상 모이면 오늘의 하늘을 보여 드려요.</p>');
    }).catch(function () {});
  }
  loadPulse();
})();
