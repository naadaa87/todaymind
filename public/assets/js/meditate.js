(function () {
  var $ = TM.$, esc = TM.esc;
  var done = {}; try { done = JSON.parse(localStorage.getItem('tm_med_done') || '{}'); } catch (e) {}
  var theme = '전체';
  TM.data('meditations').then(function (md) {
    var picks = TM.medPicks(md.items), now = TM.slotNow();
    var t = TM.today(); $('#med-date').textContent = Number(t.slice(5, 7)) + '월 ' + Number(t.slice(8, 10)) + '일의 명상이에요. 매일 새로 골라 드려요.';
    $('#med3').innerHTML = ['morning', 'day', 'night'].map(function (s) { return TM.slotCard(s, picks[s], s === now); }).join('');
    var themes = ['전체'].concat(md.themes);
    function list() {
      $('#themes').innerHTML = themes.map(function (x) { return '<button class="chip soft ' + (x === theme ? 'on' : '') + '" data-t="' + esc(x) + '">' + esc(x) + '</button>'; }).join('');
      TM.$$('#themes .chip').forEach(function (b) { b.onclick = function () { theme = b.dataset.t; list(); }; });
      var items = md.items.filter(function (m) { return theme === '전체' || m.themes.indexOf(theme) >= 0; });
      $('#medlist').innerHTML = items.map(function (m) { return TM.medCard(m, done[m.id]); }).join('');
    }
    list();
  });

  /* 자유 명상 타이머 */
  var S = TM.Sound, min = 5, run = null;
  $('#t-sound').innerHTML = '<option value="">없음</option>' + S.layers.map(function (l) { return '<option value="' + l.k + '">' + l.e + ' ' + l.n + '</option>'; }).join('');
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  TM.$$('#t-min button').forEach(function (b) { b.onclick = function () { if (run) return; TM.$$('#t-min button').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); min = +b.dataset.v; $('#t-left').textContent = fmt(min * 60); }; });
  function stopTimer(finished) {
    if (!run) return;
    clearInterval(run.iv); if (run.snd) run.snd.stop(2); var sec = run.elapsed;
    if (run.lock) try { run.lock.release(); } catch (e) {}
    run = null; $('#t-start').textContent = '시작하기'; $('#t-left').textContent = fmt(min * 60);
    $('#t-msg').textContent = finished ? '잘했어요. 지금 몸의 느낌을 잠깐 기억해 두세요.' : '허리를 편하게 세우고, 숨이 오가는 걸 지켜봐요.';
    if (sec >= 120) {
      TM.track('med_done', 'timer', Math.round(sec));
      TM.ready.then(function (d) {
        if (d.user) TM.api('/api/rest/activity', { body: { type: 'meditate', value: 'timer', sec: Math.round(sec) } }).catch(function () {});
        else TM.toast('로그인하면 명상할 때마다 마음씨를 받아요');
      });
    }
  }
  $('#t-start').onclick = function () {
    if (run) return stopTimer(false);
    S.audio(); S.bell(); TM.track('med_start', 'timer');
    var total = min * 60, every = +$('#t-bell').value, start = Date.now(), lastBell = 0;
    run = { elapsed: 0 };
    var snd = $('#t-sound').value; if (snd) run.snd = S.start(snd, 0.5);
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (run) run.lock = l; }).catch(function () {});
    $('#t-start').textContent = '그만하기'; $('#t-msg').textContent = '생각이 떠오르면 알아차리고, 다시 숨으로 돌아와요.';
    run.iv = setInterval(function () {
      run.elapsed = (Date.now() - start) / 1000;
      $('#t-left').textContent = fmt(total - run.elapsed);
      if (every && Math.floor(run.elapsed / every) > lastBell && run.elapsed < total - 2) { lastBell = Math.floor(run.elapsed / every); S.chime(261.6, 0.18, 5); }
      if (run.elapsed >= total) { S.bell(); setTimeout(function () { S.bell(); }, 1600); stopTimer(true); }
    }, 250);
  };

  /* 명상 일기 */
  TM.api('/api/community/posts?board=diary&size=6').then(function (d) {
    $('#diary').innerHTML = d.items.length ? d.items.map(function (p) {
      return '<a class="line" href="/community/post/?id=' + p.id + '"><p>' + esc(p.snippet) + '</p><div class="foot">' + TM.who(p.author) + '<span>🤲 ' + p.todak + '</span></div></a>';
    }).join('') : '<div class="empty" style="column-span:all"><b>첫 명상 일기를 남겨 주세요</b>명상을 끝까지 들으면 한 줄 남길 수 있어요.</div>';
  }).catch(function () {});
})();
