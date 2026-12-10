(function () {
  var $ = TM.$, esc = TM.esc;
  var W = TM.WEATHER;
  var BOARD = TM.BOARDS;
  var COMFORT = {
    sunny: '맑은 날이네요. 이 기분을 고마운 사람과 나눠 보는 건 어때요?',
    partly: '구름이 조금 있어도 괜찮아요. 잠깐 숨 고르고 이어 가요.',
    fog: '머릿속이 뿌옇게 느껴지는 날이네요. 몸부터 풀어 볼까요?',
    cloudy: '흐린 날엔 나에게 다정한 말 한마디가 필요해요.',
    rain: '마음에 비가 오는 날이네요. 빗소리와 함께 천천히 내려놓아요.',
    storm: '많이 힘든 하루였나 봐요. 혼자 견디지 않아도 돼요.',
  };

  // 히어로: 마음 날씨 고르기 → 어울리는 명상 추천
  $('#moods').innerHTML = Object.keys(W).map(function (k) { return '<button data-w="' + k + '" data-track="home:mood-' + k + '"><span>' + W[k][0] + '</span>' + W[k][1] + '</button>'; }).join('');
  TM.data('meditations').then(function (md) {
    var by = {}; md.items.forEach(function (m) { by[m.id] = m; });
    var picks = TM.medPicks(md.items), now = TM.slotNow();
    $('#hero-med').href = '/meditate/play/?id=' + picks[now].id;
    $('#hero-med').innerHTML = '▶ ' + TM.SLOTS[now][0] + ' 명상 ' + picks[now].min + '분';
    $('#med3').innerHTML = ['morning', 'day', 'night'].map(function (s) { return TM.slotCard(s, picks[s], s === now); }).join('');
    TM.$$('#moods button').forEach(function (b) {
      b.onclick = function () {
        var w = b.dataset.w, recs = TM.MOOD_MED[w].map(function (id) { return by[id]; });
        TM.modal('<div class="center"><div style="font-size:54px;line-height:1.2">' + W[w][0] + '</div><h2>' + W[w][1] + '</h2><p class="muted" style="margin-bottom:16px">' + esc(COMFORT[w]) + '</p></div>' +
          '<p style="font-weight:800;font-size:14px;margin-bottom:8px">지금 어울리는 명상</p><div style="display:grid;gap:8px">' + recs.map(function (m) { return TM.medCard(m); }).join('') + '</div>' +
          (w === 'storm' ? '<div class="notice-box warn" style="margin-top:14px">힘든 마음이 오래 이어진다면 <a href="tel:109" style="font-weight:800;text-decoration:underline">109</a>(24시간)에 이야기해 보세요. <a href="/help/" style="text-decoration:underline">도움받을 수 있는 곳</a></div>' : '') +
          '<a class="btn block ghost" style="margin-top:14px" href="/rest/?w=' + w + '#checkin">이 날씨로 마음 기록하기</a>');
      };
    });
  });

  TM.api('/api/home').then(function (d) {
    $('#hs-med').textContent = TM.num(d.pulse.meditates);
    $('#hs-checkins').textContent = TM.num(d.pulse.checkins);
    $('#hs-letters').textContent = TM.num(d.lounge && d.lounge.letters || 0);
    $('#rooms').innerHTML = TM.ROOMS.slice(0, 6).map(function (r) { return TM.roomCard(r, d.lounge); }).join('');
    $('#sessions').innerHTML = d.sessions.length ? d.sessions.map(TM.sessionCard).join('') : '<div class="empty"><b>곧 새 일정이 열려요</b>오픈 알림은 클래스 페이지에서 받을 수 있어요.</div>';
    if (d.pulse.weather) { $('#sky').innerHTML = TM.skyBar(d.pulse.weather); $('#sky-text').textContent = '오늘 ' + d.pulse.checkins + '명이 마음 날씨를 남겼어요.'; }
    else $('#sky').innerHTML = '<p style="font-size:30px;margin:14px 0 4px">☀️ 🌤️ 🌫️ ☁️ 🌧️ ⛈️</p><p class="muted" style="font-size:13px">' + (d.pulse.checkins ? '오늘 ' + d.pulse.checkins + '명이 남겼어요. 다섯 명이 모이면 오늘의 하늘을 보여 드려요.' : '오늘 첫 번째로 마음 날씨를 남겨 보세요.') + '</p>';
    $('#challenges').innerHTML = d.challenges.slice(0, 3).map(function (c) {
      return '<a class="chl" href="/challenges/#c' + c.id + '"><div class="top"><span class="em c-' + esc(c.color) + '">' + esc(c.emoji) + '</span><div><h3>' + esc(c.title) + '</h3><span class="muted" style="font-size:13px">' + c.days + '일 · 완주하면 +' + c.points + ' 마음씨</span></div></div><span class="tag brand">' + TM.num(c.joined) + '명 참여 중</span></a>';
    }).join('');
    $('#lines').innerHTML = d.lines.length ? d.lines.slice(0, 6).map(function (l) {
      return '<a class="line" href="/community/post/?id=' + l.id + '">' + (l.board === 'diary' ? '<span class="tag brand" style="margin-bottom:8px">🧘 명상 일기</span>' : '') + '<p>' + esc(l.body) + '</p><div class="foot">' + TM.who(l.author) + '<span>🤲 ' + l.todak + '</span></div></a>';
    }).join('') : '<div class="empty" style="column-span:all"><div data-mong="sun"></div><b>첫 번째 한 줄을 남겨 주세요</b><a class="btn sm" href="/community/?board=line" style="margin-top:10px">오늘의 한 줄 쓰기</a></div>';
    TM.$$('#lines [data-mong]').forEach(function (el) { el.innerHTML = TM.mong('sun', 'smile', 'bob'); });
    $('#posts').innerHTML = (d.notice ? '<a class="prow pin" href="/community/post/?id=' + d.notice.id + '"><span class="tag brand">공지</span><h3>' + esc(d.notice.title) + '</h3></a>' : '') + (d.posts.length ? d.posts.map(function (p) {
      return '<a class="prow" href="/community/post/?id=' + p.id + '"><span class="tag">' + esc(BOARD[p.board] || '') + '</span><h3>' + esc(p.title) + '</h3><div class="foot">' + TM.who(p.author) + '<span>' + TM.ago(p.createdAt) + '</span><span>🤲 ' + p.todak + '</span><span>💬 ' + p.comments + '</span></div></a>';
    }).join('') : '<div class="prow muted">아직 글이 없어요. 첫 이야기를 들려주세요.</div>');
    $('#ranking').innerHTML = d.ranking.length ? d.ranking.map(function (r) {
      return '<div class="rk"><span class="n">' + (['🥇', '🥈', '🥉'][r.rank - 1] || r.rank) + '</span>' + TM.who(r.user, '<span class="lvn">' + esc(r.user.levelName) + '</span>') + '<span class="v">' + TM.num(r.value) + '</span></div>';
    }).join('') : '<div class="rk muted">이번 주 랭킹이 비어 있어요. 명상 한 번으로 1등이 될 수도 있어요.</div>';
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
    this.style.background = '#fff'; this.style.color = 'var(--ink)'; this.style.border = '1px solid var(--line)'; this.style.boxShadow = 'none';
    this.innerHTML = '<span><small style="color:var(--brand);font-weight:800">' + esc(c[0]) + '</small><br>' + esc(c[1]) + '<br><small class="muted" style="font-weight:600">더 뽑으려면 오늘의 쉼으로 →</small></span>';
    TM.track('card_draw', 'home');
  });
})();
