(function () {
  var $ = TM.$, esc = TM.esc, W = TM.WEATHER;
  var me;
  var AVATARS = ['🌱', '🐻', '🐰', '🦊', '🐱', '🐶', '🐼', '🐨', '🐯', '🐸', '🐧', '🦉', '🐳', '🐢', '🌻', '🍀', '🌙', '☁️', '🍵', '🎐'];
  var COLORS = ['mint', 'sky', 'peach', 'lilac', 'sun', 'sage', 'rose', 'sand'];
  var BK = { requested: ['신청 완료', ''], confirmed: ['확정', 'brand'], attended: ['참석', 'brand'], noshow: ['불참', 'warn'], cancelled: ['취소', ''] };
  var TYPE_NAME = { moon: '🌙 달빛 고요형', sound: '🎐 소리 목욕형', wind: '🌬️ 바람 산책형', chat: '☕ 온기 수다형', hand: '✏️ 손끝 몰입형', forest: '🌳 숲속 햇살형' };

  function head() {
    var u = me.user, li = u.levelInfo;
    $('#me-head').innerHTML = TM.avatar(u, 'lg') + '<div class="info"><h1>' + esc(u.nickname) + ' <span class="lv-pill">' + li.icon + ' Lv.' + li.lv + ' ' + esc(li.name) + '</span></h1>' +
      '<p class="muted" style="margin:4px 0 10px">' + esc(u.bio || '한 줄 소개를 적어 보세요.') + (u.restType ? ' · ' + TYPE_NAME[u.restType] : '') + '</p>' +
      '<div class="bar" style="max-width:440px"><i style="width:' + li.pct + '%"></i></div><small class="muted">' + (li.next ? li.next.icon + ' ' + li.next.name + '까지 ' + TM.num(li.next.need) + ' 마음씨' : '최고 등급이에요') + '</small></div>' +
      '<div class="row" style="gap:10px"><div class="stat" style="min-width:120px"><small>마음씨</small><b>' + TM.num(u.points) + '</b></div><div class="stat" style="min-width:120px"><small>연속 기록</small><b>🔥 ' + (u.lastCheckin && u.lastCheckin >= new Date(Date.now() + 9 * 3600e3 - 864e5).toISOString().slice(0, 10) ? u.streak : 0) + '일</b></div></div>';
  }
  var PANES = {
    home: function () {
      return TM.api('/api/me/summary').then(function (s) {
        var m = me.missions;
        return '<div class="grid g2" style="align-items:start"><div class="card"><div class="row" style="justify-content:space-between"><h3>오늘의 미션</h3><span class="tag accent">모두 하면 +20</span></div>' + m.missions.map(function (x) { return '<a class="mission ' + (x.done ? 'done' : '') + '" href="' + x.link + '"><span class="ck">' + (x.done ? '✓' : '') + '</span><span>' + esc(x.icon + ' ' + x.title) + '</span>' + (x.done ? '' : '<em>하러 가기</em>') + '</a>'; }).join('') + '</div>' +
          '<div class="card"><h3>나의 기록</h3><div class="stats" style="grid-template-columns:repeat(2,1fr);margin-top:12px"><div class="stat"><small>마음 날씨</small><b>' + s.checkins + '일</b></div><div class="stat"><small>숨 고르기</small><b>' + s.breaths + '번</b></div><div class="stat"><small>모은 뱃지</small><b>' + s.badges + ' / ' + s.badgeTotal + '</b></div><div class="stat"><small>다가오는 예약</small><b>' + s.upcoming + '개</b></div><div class="stat"><small>쓴 글</small><b>' + s.posts + '개</b></div><div class="stat"><small>초대한 친구</small><b>' + s.invites + '명</b></div></div></div></div>' +
          '<div class="card" style="margin-top:16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap"><span style="font-size:36px">💌</span><div style="flex:1;min-width:220px"><h3>친구를 초대하면 둘 다 마음씨</h3><p class="muted" style="font-size:14px">내 초대 링크로 친구가 가입하면 나는 +100, 친구는 +50 마음씨를 받아요. 초대 코드 <b>' + esc(me.user.refCode) + '</b></p></div><button class="btn sm" id="invite">초대 링크 복사</button></div>' +
          (me.user.restType ? '' : '<a class="card" href="/test/" style="margin-top:16px;display:flex;gap:16px;align-items:center;background:linear-gradient(120deg,#ECE5FA,#E1ECFA);border:0"><span style="font-size:36px">🧭</span><span><b>아직 쉼 유형을 모르시나요?</b><br><small class="muted">3분 테스트로 나에게 맞는 쉼을 찾으면 +20 마음씨</small></span></a>');
      });
    },
    checkins: function (month) {
      month = month || TM.today().slice(0, 7);
      return TM.api('/api/me/checkins?month=' + month).then(function (d) {
        var y = +month.slice(0, 4), mo = +month.slice(5, 7), first = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
        var map = {}; d.items.forEach(function (c) { map[c.day] = c; });
        var cells = TM.DOW.map(function (x) { return '<div class="dh">' + x + '</div>'; }).join('');
        for (var i = 0; i < first; i++) cells += '<div class="d pad"></div>';
        for (var k = 1; k <= n; k++) { var day = month + '-' + String(k).padStart(2, '0'), c = map[day]; cells += '<div class="d ' + (day === TM.today() ? 'today' : '') + '" ' + (c ? 'data-day="' + day + '" style="cursor:pointer"' : '') + '>' + (c ? '<span>' + W[c.weather][0] + '</span>' : '') + k + '</div>'; }
        var prev = new Date(Date.UTC(y, mo - 2, 1)).toISOString().slice(0, 7), next = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7);
        var tot = d.totals.reduce(function (a, b) { return a + b.n; }, 0);
        var energy = d.items.length ? (d.items.reduce(function (a, c) { return a + (c.energy || 3); }, 0) / d.items.length) : 0;
        PANES._month = month; PANES._data = d;
        return '<div class="grid g2" style="align-items:start"><div class="card"><div class="row" style="justify-content:space-between;margin-bottom:12px"><button class="btn xs ghost" data-m="' + prev + '">←</button><h3>' + y + '년 ' + mo + '월</h3><button class="btn xs ghost" data-m="' + next + '" ' + (next > TM.today().slice(0, 7) ? 'disabled' : '') + '>→</button></div><div class="cal">' + cells + '</div></div>' +
          '<div><div class="card"><h3>이달의 흐름</h3><p class="muted" style="margin:6px 0 12px">' + (d.items.length ? d.items.length + '일 기록했어요. 평균 몸의 배터리는 ' + Math.round(energy * 20) + '%예요.' : '이달 기록이 아직 없어요.') + '</p>' + (d.items.length ? TM.skyBar(d.items.reduce(function (acc, c) { var f = acc.find(function (x) { return x.weather === c.weather; }); if (f) f.n++; else acc.push({ weather: c.weather, n: 1 }); return acc; }, [])) : '') + '</div>' +
          '<div class="card" style="margin-top:14px"><h3>지금까지</h3><p class="muted" style="margin:6px 0 10px">모두 ' + tot + '일, 최고 연속 기록 ' + d.best + '일</p>' + (tot ? TM.skyBar(d.totals) : '') + '<a class="btn sm" href="/rest/#checkin" style="margin-top:14px">오늘 마음 날씨 남기기</a></div>' +
          '<p class="muted" style="font-size:12.5px;margin-top:12px">마음 날씨와 메모는 나만 볼 수 있어요. 설정에서 언제든 모두 지울 수 있어요.</p></div></div>';
      });
    },
    badges: function () {
      return TM.api('/api/me/badges').then(function (d) {
        var got = d.items.filter(function (b) { return b.earnedAt; }).length;
        var groups = {}; d.items.forEach(function (b) { (groups[b.group] = groups[b.group] || []).push(b); });
        return '<p style="font-weight:700;margin-bottom:6px">' + got + ' / ' + d.items.length + '개 모았어요</p><div class="bar" style="max-width:420px;margin-bottom:10px"><i style="width:' + (got / d.items.length) * 100 + '%"></i></div>' + Object.keys(groups).map(function (k) {
          return '<h3 style="font-size:16px;font-weight:800;margin:20px 0 10px">' + esc(k) + '</h3><div class="badges">' + groups[k].map(function (b) { return '<div class="bdg ' + (b.earnedAt ? '' : 'locked') + '"><div class="ic">' + b.icon + '</div><b>' + esc(b.name) + '</b><small>' + esc(b.desc) + '</small>' + (b.earnedAt ? '<small style="color:var(--brand)">' + TM.ago(b.earnedAt) + ' 받음</small>' : '') + '</div>'; }).join('') + '</div>';
        }).join('');
      });
    },
    points: function () {
      return TM.api('/api/me/points').then(function (d) {
        return '<div class="grid g2" style="align-items:start"><div class="card"><h3>최근 마음씨</h3>' + (d.items.length ? d.items.map(function (p) { return '<div class="list-row"><span>' + esc(p.label) + '<br><small class="muted">' + TM.ago(p.created_at) + '</small></span><span class="r ' + (p.points > 0 ? 'pts-plus' : 'pts-minus') + '">' + (p.points > 0 ? '+' : '') + p.points + '</span></div>'; }).join('') : '<p class="muted">아직 내역이 없어요.</p>') + '</div>' +
          '<div class="card"><h3>등급표</h3>' + d.levels.map(function (l) { return '<div class="list-row"><span style="font-size:22px">' + l.icon + '</span><span>Lv.' + l.lv + ' ' + esc(l.name) + '</span><span class="r muted">' + TM.num(l.min) + '+</span></div>'; }).join('') + '<a class="btn sm soft" href="/guide/" style="margin-top:12px">마음씨 받는 법</a></div></div>';
      });
    },
    bookings: function () {
      return TM.api('/api/me/bookings').then(function (d) {
        var now = TM.kstNow().toISOString().slice(0, 16);
        return d.items.length ? '<div class="plist">' + d.items.map(function (b) {
          var up = b.starts_at > now, s = BK[b.status] || ['', ''];
          return '<div class="prow" style="display:flex;gap:14px;align-items:center"><span class="av md c-' + esc(b.color) + '">' + esc(b.emoji) + '</span><div style="flex:1;min-width:0"><a href="/classes/view/?id=' + b.class_id + '"><b>' + esc(b.title) + '</b></a><div class="muted" style="font-size:13.5px">' + TM.dateLong(b.starts_at) + ' · ' + esc(b.area) + ' · ' + b.people + '명 · ' + TM.won(b.price * b.people) + '</div></div><span class="tag ' + s[1] + '">' + s[0] + '</span>' +
            (up && (b.status === 'requested' || b.status === 'confirmed') ? '<button class="btn xs ghost" data-cancel="' + b.id + '">취소</button>' : '') + (b.status === 'attended' ? '<a class="btn xs soft" href="/community/write/?board=review&class=' + b.class_id + '">후기 쓰기</a>' : '') + '</div>';
        }).join('') + '</div>' : '<div class="empty"><b>아직 예약한 클래스가 없어요</b><a class="btn sm" href="/classes/" style="margin-top:12px">클래스 둘러보기</a></div>';
      });
    },
    challenges: function () {
      return TM.api('/api/me/challenges').then(function (d) {
        return d.items.length ? '<div class="grid g3">' + d.items.map(function (c) { return '<a class="chl" href="/challenges/#c' + c.id + '"><div class="top"><span class="em c-' + esc(c.color) + '">' + esc(c.emoji) + '</span><div><h3>' + esc(c.title) + '</h3><span class="muted" style="font-size:13px">' + c.days_done + ' / ' + c.days + '일</span></div></div><div class="bar"><i style="width:' + Math.min(100, (c.days_done / c.days) * 100) + '%"></i></div>' + (c.completed_at ? '<span class="tag brand">🏁 완주</span>' : c.last_day === d.today ? '<span class="tag">오늘 인증 완료</span>' : '<span class="tag accent">오늘 인증하러 가기</span>') + '</a>'; }).join('') + '</div>'
          : '<div class="empty"><b>참여 중인 챌린지가 없어요</b><a class="btn sm" href="/challenges/" style="margin-top:12px">챌린지 둘러보기</a></div>';
      });
    },
    posts: function () {
      return TM.api('/api/me/posts').then(function (d) {
        return d.items.length ? '<div class="plist">' + d.items.map(function (p) { return '<a class="prow" href="/community/post/?id=' + p.id + '"><span class="tag">' + esc(TM.BOARDS[p.board] || '') + '</span><h3>' + esc(p.title || p.snippet) + '</h3><div class="foot"><span>' + TM.ago(p.created_at) + '</span><span>🤲 ' + p.todak_count + '</span><span>💬 ' + p.comment_count + '</span></div></a>'; }).join('') + '</div>'
          : '<div class="empty"><b>아직 쓴 글이 없어요</b><a class="btn sm" href="/community/?board=line" style="margin-top:12px">오늘의 한 줄 남기기</a></div>';
      });
    },
    settings: function () {
      var u = me.user, av = u.avatar;
      return Promise.resolve('<div class="grid g2" style="align-items:start"><form class="card" id="pf"><h3>프로필</h3>' +
        '<div class="field" style="margin-top:14px"><label>아바타</label><div class="pick" id="pick">' + AVATARS.map(function (e) { return '<button type="button" class="' + (e === av.emoji ? 'on' : '') + '" data-e="' + e + '">' + e + '</button>'; }).join('') + '</div><div class="colors" id="colors" style="margin-top:10px">' + COLORS.map(function (c) { return '<button type="button" class="c-' + c + ' ' + (c === av.color ? 'on' : '') + '" data-c="' + c + '" aria-label="' + c + '"></button>'; }).join('') + '</div></div>' +
        '<div class="field"><label for="s-nick">닉네임</label><input class="inp" id="s-nick" value="' + esc(u.nickname) + '" maxlength="12"></div>' +
        '<div class="field"><label for="s-bio">한 줄 소개</label><input class="inp" id="s-bio" value="' + esc(u.bio || '') + '" maxlength="80" placeholder="예: 퇴근 후 걷는 걸 좋아해요"><span class="hint">아바타와 소개를 처음 채우면 +30 마음씨</span></div>' +
        '<label class="check"><input type="checkbox" id="s-rank" ' + (u.rankPublic ? 'checked' : '') + '> 랭킹에 내 닉네임 보이기</label><label class="check"><input type="checkbox" id="s-mkt" ' + (u.marketing ? 'checked' : '') + '> 새 클래스·이벤트 소식 받기 (선택)</label>' +
        '<button class="btn" style="margin-top:12px">저장하기</button></form>' +
        '<div><div class="card"><h3>계정</h3><p class="muted" style="margin:6px 0 12px">' + ({ email: '이메일', google: '구글', kakao: '카카오' }[u.provider] || '') + '로 가입 · ' + esc(u.email || '이메일 정보 없음') + '</p>' +
        (u.provider === 'email' ? '<form id="pwf"><div class="field"><label>현재 비밀번호</label><input class="inp" type="password" id="pw0" autocomplete="current-password"></div><div class="field"><label>새 비밀번호</label><input class="inp" type="password" id="pw1" autocomplete="new-password" placeholder="영문과 숫자 섞어 8자 이상"></div><button class="btn sm ghost">비밀번호 바꾸기</button></form>' : '') + '</div>' +
        '<div class="card" style="margin-top:14px"><h3>기록 관리</h3><p class="muted" style="font-size:14px;margin:6px 0 12px">마음 날씨와 메모를 모두 지울 수 있어요. 지운 기록은 되살릴 수 없어요.</p><button class="btn sm ghost" id="del-rec">마음 날씨 기록 모두 지우기</button></div>' +
        '<div class="card" style="margin-top:14px"><h3>탈퇴</h3><p class="muted" style="font-size:14px;margin:6px 0 12px">탈퇴하면 마음씨, 뱃지, 기록이 모두 사라지고 쓴 글은 보이지 않게 돼요.</p><button class="btn sm ghost" id="quit" style="color:var(--danger)">탈퇴하기</button></div></div></div>');
    },
  };
  function bind(t) {
    if (t === 'home') { var iv = $('#invite'); if (iv) iv.onclick = function () { TM.copy(location.origin + '/signup/?ref=' + me.user.refCode, '초대 링크를 복사했어요'); }; }
    if (t === 'checkins') {
      TM.$$('[data-m]').forEach(function (b) { b.onclick = function () { show('checkins', b.dataset.m); }; });
      TM.$$('.cal [data-day]').forEach(function (el) { el.onclick = function () { var c = PANES._data.items.find(function (x) { return x.day === el.dataset.day; }); var tags = JSON.parse(c.tags || '[]'); TM.modal('<div style="font-size:52px">' + W[c.weather][0] + '</div><h2>' + c.day + ' · ' + W[c.weather][1] + '</h2><p class="muted">몸의 배터리 ' + (c.energy || 3) * 20 + '%</p>' + (tags.length ? '<div class="chips" style="margin:12px 0">' + tags.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</div>' : '') + (c.memo ? '<div class="notice-box">' + esc(c.memo) + '</div>' : '')); }; });
    }
    if (t === 'bookings') TM.$$('[data-cancel]').forEach(function (b) { b.onclick = function () { TM.confirm('예약을 취소할까요?', '예약 취소').then(function (ok) { if (ok) TM.api('/api/classes/bookings/' + b.dataset.cancel + '/cancel', { body: {} }).then(function () { TM.toast('예약을 취소했어요'); show('bookings'); }).catch(TM.fail); }); }; });
    if (t === 'settings') {
      var sel = { e: me.user.avatar.emoji, c: me.user.avatar.color };
      TM.$$('#pick button').forEach(function (b) { b.onclick = function () { sel.e = b.dataset.e; TM.$$('#pick button').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
      TM.$$('#colors button').forEach(function (b) { b.onclick = function () { sel.c = b.dataset.c; TM.$$('#colors button').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
      $('#pf').onsubmit = function (e) {
        e.preventDefault();
        TM.api('/api/me/profile', { body: { nickname: $('#s-nick').value.trim(), bio: $('#s-bio').value, avatar: sel.e + '|' + sel.c, rankPublic: $('#s-rank').checked, marketing: $('#s-mkt').checked } })
          .then(function (r) { me.user = Object.assign(me.user, r.user); TM.user = me.user; head(); TM.toast('저장했어요'); }).catch(TM.fail);
      };
      var pwf = $('#pwf'); if (pwf) pwf.onsubmit = function (e) { e.preventDefault(); TM.api('/api/me/password', { body: { current: $('#pw0').value, next: $('#pw1').value } }).then(function () { pwf.reset(); TM.toast('비밀번호를 바꿨어요'); }).catch(TM.fail); };
      $('#del-rec').onclick = function () { TM.confirm('마음 날씨 기록을 모두 지울까요? 되살릴 수 없어요.', '모두 지우기').then(function (ok) { if (ok) TM.api('/api/me/delete-records', { body: {} }).then(function () { TM.toast('기록을 지웠어요'); }).catch(TM.fail); }); };
      $('#quit').onclick = function () {
        var m = TM.modal('<h2>정말 탈퇴할까요?</h2><p class="muted" style="margin:6px 0 14px">마음씨와 뱃지, 기록이 모두 사라져요. 계속하려면 아래에 <b>탈퇴</b>라고 적어 주세요.</p><input class="inp" id="qc"><button class="btn block" style="margin-top:12px;background:var(--danger)" id="qb">탈퇴하기</button>');
        m.querySelector('#qb').onclick = function () { TM.api('/api/me/withdraw', { body: { confirm: m.querySelector('#qc').value.trim() } }).then(function () { location.href = '/'; }).catch(TM.fail); };
      };
    }
  }
  function show(t, arg) {
    if (!PANES[t]) t = 'home';
    TM.$$('#my-tabs a').forEach(function (a) { a.classList.toggle('on', a.dataset.t === t); });
    $('#pane').innerHTML = '<div class="skel" style="height:300px"></div>';
    PANES[t](arg).then(function (html) { $('#pane').innerHTML = html; bind(t); }).catch(TM.fail);
  }
  TM.requireLogin().then(function (d) {
    me = d; head();
    show((location.hash || '#home').slice(1));
    window.addEventListener('hashchange', function () { show((location.hash || '#home').slice(1)); });
  }).catch(function () {});
})();
