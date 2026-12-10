(function () {
  var $ = TM.$, esc = TM.esc;
  var W = TM.WEATHER;
  var BOARD = TM.BOARDS;

  TM.api('/api/home').then(function (d) {
    $('#hs-classes').textContent = TM.num(d.sessions.filter(function (s) { return s.starts_at <= new Date(Date.now() + 9 * 3600e3 + 7 * 864e5).toISOString(); }).length);
    $('#hs-checkins').textContent = TM.num(d.pulse.checkins);
    $('#hs-breaths').textContent = TM.num(d.pulse.breaths);
    $('#sessions').innerHTML = d.sessions.length ? d.sessions.map(TM.sessionCard).join('') : '<div class="empty"><b>곧 새 일정이 열려요</b>오픈 알림은 클래스 페이지에서 받을 수 있어요.</div>';
    if (d.pulse.weather) { $('#sky').innerHTML = TM.skyBar(d.pulse.weather); $('#sky-text').textContent = '오늘 ' + d.pulse.checkins + '명이 마음 날씨를 남겼어요.'; }
    else $('#sky').innerHTML = '<p style="font-size:30px;margin:14px 0 4px">☀️ 🌤️ 🌫️ ☁️ 🌧️ ⛈️</p><p class="muted" style="font-size:13px">' + (d.pulse.checkins ? '오늘 ' + d.pulse.checkins + '명이 남겼어요. 다섯 명이 모이면 오늘의 하늘을 보여 드려요.' : '오늘 첫 번째로 마음 날씨를 남겨 보세요.') + '</p>';
    $('#challenges').innerHTML = d.challenges.slice(0, 3).map(function (c) {
      return '<a class="chl" href="/challenges/#c' + c.id + '"><div class="top"><span class="em c-' + esc(c.color) + '">' + esc(c.emoji) + '</span><div><h3>' + esc(c.title) + '</h3><span class="muted" style="font-size:13px">' + c.days + '일 · 완주하면 +' + c.points + ' 마음씨</span></div></div><span class="tag brand">' + TM.num(c.joined) + '명 참여 중</span></a>';
    }).join('');
    $('#lines').innerHTML = d.lines.length ? d.lines.slice(0, 6).map(function (l) {
      return '<a class="line" href="/community/post/?id=' + l.id + '"><p>' + esc(l.body) + '</p><div class="foot">' + TM.who(l.author) + '<span>🤲 ' + l.todak + '</span></div></a>';
    }).join('') : '<div class="empty" style="column-span:all"><b>첫 번째 한 줄을 남겨 주세요</b><a class="btn sm" href="/community/?board=line" style="margin-top:10px">오늘의 한 줄 쓰기</a></div>';
    $('#posts').innerHTML = (d.notice ? '<a class="prow pin" href="/community/post/?id=' + d.notice.id + '"><span class="tag brand">공지</span><h3>' + esc(d.notice.title) + '</h3></a>' : '') + (d.posts.length ? d.posts.map(function (p) {
      return '<a class="prow" href="/community/post/?id=' + p.id + '"><span class="tag">' + esc(BOARD[p.board] || '') + '</span><h3>' + esc(p.title) + '</h3><div class="foot">' + TM.who(p.author) + '<span>' + TM.ago(p.createdAt) + '</span><span>🤲 ' + p.todak + '</span><span>💬 ' + p.comments + '</span></div></a>';
    }).join('') : '<div class="prow muted">아직 글이 없어요. 첫 이야기를 들려주세요.</div>');
    $('#ranking').innerHTML = d.ranking.length ? d.ranking.map(function (r) {
      return '<div class="rk"><span class="n">' + (['🥇', '🥈', '🥉'][r.rank - 1] || r.rank) + '</span>' + TM.who(r.user, '<span class="lvn">' + esc(r.user.levelName) + '</span>') + '<span class="v">' + TM.num(r.value) + '</span></div>';
    }).join('') : '<div class="rk muted">이번 주 랭킹이 비어 있어요. 마음 날씨 하나로 1등이 될 수도 있어요.</div>';
  }).catch(function () {});

  TM.ready.then(function (d) {
    if (!d.user || !d.missions) return;
    $('#mission-hint').innerHTML = d.missions.bonus ? '오늘 미션을 모두 마쳤어요. 내일 또 만나요 🌙' : '미션을 모두 마치면 보너스 마음씨 20을 드려요.';
    $('#missions').innerHTML = d.missions.missions.map(function (m) {
      return '<a class="mission ' + (m.done ? 'done' : '') + '" href="' + m.link + '"><span class="ck">' + (m.done ? '✓' : '') + '</span><span>' + esc(m.icon + ' ' + m.title) + '</span>' + (m.done ? '' : '<em>하러 가기</em>') + '</a>';
    }).join('');
  });

  var drawn = false;
  $('#mini-card').addEventListener('click', function () {
    if (drawn) { location.href = '/rest/#card'; return; }
    drawn = true;
    var c = (window.TM_CARDS || [['질문', '오늘 나를 웃게 한 작은 일은 무엇이었나요?']])[Math.floor(Math.random() * (window.TM_CARDS ? window.TM_CARDS.length : 1))];
    this.style.background = '#fff'; this.style.color = 'var(--ink)'; this.style.border = '1px solid var(--line)';
    this.innerHTML = '<span><small style="color:var(--brand);font-weight:800">' + esc(c[0]) + '</small><br>' + esc(c[1]) + '<br><small class="muted" style="font-weight:600">더 뽑으려면 오늘의 쉼으로 →</small></span>';
    TM.track('card_draw', 'home');
  });
})();
