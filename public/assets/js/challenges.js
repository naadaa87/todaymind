(function () {
  var $ = TM.$, esc = TM.esc;
  var data;
  function card(c, isMine) {
    var m = c.mine, done = m && m.completed_at, today = m && m.last_day === data.today;
    var stamps = '';
    if (m) { for (var i = 0; i < c.days; i++) stamps += '<i class="' + (i < m.days_done ? 'on' : '') + (i === m.days_done && !today && !done ? ' today' : '') + '">' + (i < m.days_done ? '✓' : i + 1) + '</i>'; }
    var btn;
    if (!m) btn = '<button class="btn sm" data-join="' + c.id + '" data-track="ch:join">참여하기</button>';
    else if (done) btn = '<span class="tag brand">🏁 완주했어요</span>';
    else if (c.slug === 'weather-21') btn = '<a class="btn sm soft" href="/rest/#checkin">' + (today ? '오늘 기록 완료' : '마음 날씨 남기러 가기') + '</a>';
    else btn = '<button class="btn sm ' + (today ? 'ghost' : 'accent') + '" data-check="' + c.id + '" ' + (today ? 'disabled' : '') + '>' + (today ? '오늘 인증 완료' : '오늘 인증하기') + '</button>';
    return '<div class="chl" id="c' + c.id + '"><div class="top"><span class="em c-' + esc(c.color) + '">' + esc(c.emoji) + '</span><div><h3>' + esc(c.title) + '</h3><span class="muted" style="font-size:13px">' + c.days + '일 · 완주 +' + c.points + ' 마음씨</span></div></div>' +
      '<p style="font-size:14.5px;color:var(--ink2)">' + esc(c.summary) + '</p>' + (m ? '<div class="stamps">' + stamps + '</div><div class="bar"><i style="width:' + Math.min(100, (m.days_done / c.days) * 100) + '%"></i></div>' : '<p class="muted" style="font-size:13px">💡 ' + esc(c.how) + '</p>') +
      '<div class="row" style="justify-content:space-between;margin-top:auto"><span class="muted" style="font-size:13px">👥 ' + TM.num(c.joined) + '명 참여 · 오늘 ' + TM.num(c.today) + '명 인증</span>' + btn + '</div>' +
      (m && !done && isMine ? '<button class="muted" style="font-size:12px;text-align:right" data-leave="' + c.id + '">그만두기</button>' : '') + '</div>';
  }
  function render() {
    var mine = data.items.filter(function (c) { return c.mine; });
    $('#mine-wrap').classList.toggle('hide', !mine.length);
    $('#mine').innerHTML = mine.map(function (c) { return card(c, true); }).join('');
    $('#all').innerHTML = data.items.map(function (c) { return card(c, false); }).join('');
    TM.$$('[data-join]').forEach(function (b) { b.onclick = function () { act('/api/challenges/' + b.dataset.join + '/join', '참여했어요. 오늘부터 시작해요!'); }; });
    TM.$$('[data-check]').forEach(function (b) { b.onclick = function () { b.disabled = true; act('/api/challenges/' + b.dataset.check + '/check'); }; });
    TM.$$('[data-leave]').forEach(function (b) { b.onclick = function () { TM.confirm('이 챌린지를 그만둘까요? 기록이 사라져요.', '그만두기').then(function (ok) { if (ok) act('/api/challenges/' + b.dataset.leave + '/leave'); }); }; });
    if (location.hash) { var el = $(location.hash); if (el) { el.scrollIntoView({ block: 'center' }); el.style.boxShadow = '0 0 0 3px rgba(116,100,238,.3)'; } }
  }
  function act(url, msg) {
    TM.ready.then(function (d) {
      if (!d.user) return TM.loginPrompt('챌린지에 참여하려면 로그인해 주세요');
      TM.api(url, { body: {} }).then(function (r) { if (msg) TM.toast(msg); if (r.completed) TM.confetti(); load(); }).catch(function (e) { TM.fail(e); load(); });
    });
  }
  function load() { return TM.api('/api/challenges').then(function (d) { data = d; render(); }).catch(TM.fail); }
  load();
})();
