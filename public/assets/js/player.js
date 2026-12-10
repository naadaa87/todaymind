(function () {
  var $ = TM.$, esc = TM.esc, S = TM.Sound;
  var id = new URLSearchParams(location.search).get('id');
  var C = 351.86;
  TM.data('meditations').then(function (md) {
    var m = md.items.filter(function (x) { return x.id === id; })[0];
    if (!m) { location.replace('/meditate/'); return; }
    var total = m.min * 60;
    document.title = m.title + ' | 오늘마음 명상';
    $('#p-theme').textContent = m.themes.join(' · ') + ' · ' + m.min + '분';
    $('#p-title').textContent = m.title; $('#p-desc').textContent = m.desc;
    $('#p-mong').innerHTML = TM.mong(m.color, 'calm', '');
    $('#p-glow').style.background = 'radial-gradient(circle at 35% 30%,#fff 0,var(--' + m.color + ') 60%,transparent 72%)';
    $('#p-sound').innerHTML = '<option value="">없음</option>' + S.layers.map(function (l) { return '<option value="' + l.k + '"' + (l.k === m.sound ? ' selected' : '') + '>' + l.e + ' ' + l.n + '</option>'; }).join('');
    var others = md.items.filter(function (x) { return x.id !== m.id && (x.slot === m.slot || x.themes.some(function (t) { return m.themes.indexOf(t) >= 0; })); }).slice(0, 4);
    $('#p-next').innerHTML = others.map(function (x) { return TM.medCard(x); }).join('');

    // 음성 안내 (기기에 한국어 음성이 있을 때)
    var voice = null, synth = window.speechSynthesis;
    function pickVoice() { if (!synth) return; var vs = synth.getVoices(); voice = vs.filter(function (v) { return /^ko/i.test(v.lang); })[0] || null; $('#p-voice').disabled = !voice; if (!voice) $('#p-note').textContent = '이 기기에서는 한국어 음성 안내를 쓸 수 없어요. 자막을 따라와 주세요.'; }
    if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; } else { $('#p-voice').disabled = true; }
    try { $('#p-voice').checked = localStorage.getItem('tm_voice') === '1'; } catch (e) {}
    $('#p-voice').onchange = function () { try { localStorage.setItem('tm_voice', this.checked ? '1' : '0'); } catch (e) {} if (!this.checked && synth) synth.cancel(); };
    function say(text) { if (!synth || !voice || !$('#p-voice').checked) return; synth.cancel(); var u = new SpeechSynthesisUtterance(text.replace(/[…—]/g, ', ')); u.voice = voice; u.lang = voice.lang; u.rate = 0.88; u.pitch = 1; synth.speak(u); }

    var elapsed = 0, listened = 0, playing = false, last = 0, cueIdx = -1, snd = null, started = false, finished = false, lock = null;
    function fmt(s) { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
    function showCue(i) {
      var el = $('#p-cue'); el.classList.add('fade');
      setTimeout(function () { el.textContent = m.cues[i][1]; el.classList.remove('fade'); }, 450);
      if (playing) say(m.cues[i][1]);
    }
    function render(cues) {
      $('#p-prog').style.strokeDashoffset = (C * (1 - Math.min(1, elapsed / total))).toFixed(2);
      $('#p-time').textContent = fmt(elapsed) + ' / ' + fmt(total);
      var i = -1; for (var k = 0; k < m.cues.length; k++) if (elapsed >= m.cues[k][0]) i = k;
      if (cues && i !== cueIdx && i >= 0) { cueIdx = i; showCue(i); }
    }
    function loop(ts) {
      if (!playing) return;
      var dt = last ? (ts - last) / 1000 : 0; last = ts;
      if (dt > 0 && dt < 2) { elapsed += dt; listened += dt; }
      if (elapsed >= total) { elapsed = total; render(false); return finish(); }
      render(true); requestAnimationFrame(loop);
    }
    function startSound() { var k = $('#p-sound').value; if (snd) { snd.stop(); snd = null; } if (k) snd = S.start(k, 0.45); }
    function play() {
      if (finished) return;
      S.audio(); playing = true; last = 0;
      if (!started) { started = true; TM.track('med_start', m.id); if ($('#p-bell').checked) S.bell(); }
      startSound();
      $('#p-mong').firstChild && $('#p-mong').firstChild.classList.add('breathe');
      $('#p-glow').style.transform = 'scale(1.05)';
      $('#p-play').textContent = '❚❚'; $('#p-play').setAttribute('aria-label', '일시정지');
      if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { lock = l; }).catch(function () {});
      if (cueIdx >= 0) say(m.cues[cueIdx][1]);
      requestAnimationFrame(loop);
    }
    function pause() {
      playing = false; if (snd) { snd.stop(1); snd = null; } if (synth) synth.cancel();
      $('#p-mong').firstChild && $('#p-mong').firstChild.classList.remove('breathe');
      $('#p-glow').style.transform = '';
      $('#p-play').textContent = '▶'; $('#p-play').setAttribute('aria-label', '재생');
      if (lock) { try { lock.release(); } catch (e) {} lock = null; }
    }
    $('#p-play').onclick = function () { playing ? pause() : play(); };
    $('#p-restart').onclick = function () { elapsed = 0; cueIdx = -1; finished = false; $('#p-end').classList.add('hide'); render(true); };
    $('#p-skip').onclick = function () { if (finished) return; elapsed = Math.min(total - 1, elapsed + 15); render(true); };
    $('#p-sound').onchange = function () { if (playing) startSound(); };
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && playing) last = 0; });

    function finish() {
      pause(); finished = true;
      if ($('#p-bell').checked) { S.bell(); setTimeout(function () { S.bell(); }, 1500); }
      $('#p-cue').textContent = '명상을 마쳤어요. 천천히 눈을 떠 보세요.';
      try { var dn = JSON.parse(localStorage.getItem('tm_med_done') || '{}'); dn[m.id] = Date.now(); localStorage.setItem('tm_med_done', JSON.stringify(dn)); } catch (e) {}
      TM.track('med_done', m.id, Math.round(listened));
      var rel = m.themes.indexOf('관계') >= 0;
      var box = $('#p-end'); box.classList.remove('hide');
      box.innerHTML = '<div class="card pad-l" style="margin-top:22px"><div class="row" style="gap:14px;align-items:center"><div style="width:64px">' + TM.mong(m.color, 'smile', 'bob') + '</div><div><h3 style="font-size:20px">' + (listened >= 60 ? Math.round(listened / 60) + '분 동안' : '잠깐이라도') + ' 잘 쉬었어요</h3><p class="muted" style="font-size:14px">지금 마음을 한 줄로 남겨 두면, 나중에 다시 꺼내 볼 수 있어요.</p></div></div>' +
        '<textarea class="inp" id="d-text" maxlength="200" style="min-height:90px;margin-top:14px" placeholder="예) 어깨가 조금 가벼워졌다. 오늘은 일찍 자야지."></textarea>' +
        '<div class="row" style="justify-content:space-between;margin-top:10px"><label class="switch"><input type="checkbox" id="d-anon" checked> 이름 없이 올리기</label><button class="btn sm" id="d-send">명상 일기 남기기</button></div>' +
        (rel ? '<a class="btn soft block" style="margin-top:14px" href="/lounge/letter/" data-track="player:letter">💌 떠오른 사람에게 마음 편지 보내기</a>' : '<a class="btn ghost block" style="margin-top:14px" href="/lounge/capsule/">🫙 명상 보상으로 마음 캡슐 뽑기</a>') + '</div>';
      $('#d-send').onclick = function () {
        TM.ready.then(function (d) {
          if (!d.user) return TM.loginPrompt('명상 일기를 남기려면 로그인해 주세요');
          var t = $('#d-text').value.trim(); if (t.length < 2) return TM.toast('한 줄만 적어 주세요');
          $('#d-send').disabled = true;
          TM.api('/api/community/posts', { body: { board: 'diary', body: '[' + m.title + '] ' + t, anon: $('#d-anon').checked } }).then(function (r) {
            if (r.help) TM.helpModal();
            box.querySelector('.card').innerHTML = '<p style="font-weight:800">명상 일기를 남겼어요 🌿</p><p class="muted" style="font-size:14px;margin-top:4px">다른 사람들의 일기에도 토닥을 건네 보세요.</p><a class="btn sm" style="margin-top:12px" href="/community/?board=diary">명상 일기 보러 가기</a>';
          }).catch(function (e) { $('#d-send').disabled = false; TM.fail(e); });
        });
      };
      TM.ready.then(function (d) {
        if (d.user) TM.api('/api/rest/activity', { body: { type: 'meditate', value: m.id, sec: Math.round(listened) } }).catch(function (e) { if (e.code === 'too_short') TM.toast('조금 더 들으면 마음씨를 받을 수 있어요'); });
        else TM.toast('로그인하면 명상할 때마다 마음씨를 받아요');
      });
    }
    render(false);
  });
})();
