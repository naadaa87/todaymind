(function () {
  var $ = TM.$, esc = TM.esc;
  var KIND = { duo: '둘이 함께', oneday: '원데이 클래스', program: '4주 프로그램', open: '오픈 나이트', meetup: '모임', online: '온라인', retreat: '리트릿' };
  var CAT = { sound: '소리', breath: '호흡·몸', writing: '글쓰기', tea: '차', walk: '걷기·자연', talk: '대화' };
  var qs = new URLSearchParams(location.search);
  var id = qs.get('id'), pick = qs.get('s');
  var data, chosen = null;

  function draw() {
    var c = data.item, ss = data.sessions;
    document.title = c.title + ' | 오늘마음';
    var mineIds = data.mine.map(function (m) { return m.session_id; });
    if (chosen && mineIds.indexOf(chosen.id) >= 0) chosen = null;
    if (!chosen && pick) chosen = ss.find(function (s) { return String(s.id) === pick && s.left > 0 && mineIds.indexOf(s.id) < 0; }) || null;
    var mineFuture = data.mine.filter(function (m) { return m.starts_at > TM.kstNow().toISOString().slice(0, 16); });
    $('#detail').innerHTML =
      '<div><div class="d-cover c-' + esc(c.color) + '">' + esc(c.emoji) + '</div>' +
      '<div class="row" style="gap:6px"><span class="tag brand">' + esc(KIND[c.kind] || '') + '</span>' + (c.category ? '<span class="tag">' + esc(CAT[c.category] || '') + '</span>' : '') + (c.first_ok ? '<span class="tag accent">🌱 처음이어도 좋아요</span>' : '') + (c.lang === 'en' ? '<span class="tag">English</span>' : '') + '</div>' +
      '<h1 style="font-size:clamp(26px,3.6vw,36px);font-weight:800;margin:12px 0 8px">' + esc(c.title) + '</h1><p style="font-size:17px;color:var(--ink2)">' + esc(c.summary) + '</p>' +
      '<div class="d-info"><div><small>장소</small>' + esc(c.area) + ' · ' + esc(c.place || '') + '</div><div><small>소요 시간</small>' + (c.duration >= 120 ? (c.duration / 60) + '시간' : c.duration + '분') + '</div><div><small>정원</small>' + c.capacity + '명</div><div><small>참가비</small>' + TM.won(c.price) + (c.kind === 'program' ? ' (4회)' : '') + '</div></div>' +
      '<h2 style="font-size:20px;font-weight:800;margin:28px 0 10px">이런 시간이에요</h2><p class="prose">' + esc(c.description) + '</p>' +
      (c.includes ? '<h2 style="font-size:20px;font-weight:800;margin:28px 0 10px">준비되어 있어요</h2><p class="prose">' + esc(c.includes) + '</p>' : '') +
      (c.notice ? '<div class="notice-box" style="margin-top:24px">📌 ' + esc(c.notice) + '</div>' : '') +
      '<h2 style="font-size:20px;font-weight:800;margin:28px 0 10px">진행자</h2><div class="card" style="display:flex;gap:14px;align-items:center"><span class="av md c-sage">🌿</span><div><b>' + esc(c.leader || '오늘마음 진행팀') + '</b><p class="muted" style="font-size:14px">' + esc(c.leader_intro || '') + '</p></div></div>' +
      '<div class="sec-hd" style="margin:36px 0 12px"><div><h2 style="font-size:20px">참가 후기</h2></div><a class="more" href="/community/?board=review&class=' + c.id + '">후기 전체 →</a></div>' +
      (data.reviews.length ? '<div class="plist">' + data.reviews.map(function (r) { return '<a class="prow" href="/community/post/?id=' + r.id + '"><h3>' + esc(r.title) + '</h3><p class="snip">' + esc(r.snippet) + '</p><div class="foot">' + TM.who(r.author) + '<span>' + TM.ago(r.createdAt) + '</span><span>🤲 ' + r.todak + '</span></div></a>'; }).join('') + '</div>'
        : '<div class="empty"><b>아직 후기가 없어요</b>다녀오신 뒤 후기를 남기면 마음씨 50을 더 드려요.</div>') +
      '<div class="notice-box" style="margin-top:28px;font-size:13.5px">오늘마음의 클래스는 휴식과 자기 돌봄을 위한 프로그램이며 의료 행위나 심리치료가 아니에요. 치료 중이거나 몸이 불편하면 신청할 때 요청 사항에 적어 주세요.</div>' +
      '</div>' +
      '<aside class="sticky"><div class="card pad-l">' +
      (c.status === 'soon'
        ? '<h3>오픈 준비 중이에요</h3><p class="muted" style="margin:8px 0 18px">일정이 정해지면 알림을 신청한 분께 먼저 알려 드려요.</p><button class="btn block" id="notify" data-track="class:notify">오픈 알림 받기</button>'
        : '<div class="row" style="justify-content:space-between"><span class="price ' + (c.price ? '' : 'free') + '" style="font-size:24px">' + TM.priceOf(c) + '</span><span class="tag">' + (ss.length ? ss.length + '개 회차' : '일정 준비 중') + '</span></div>' +
          (mineFuture.length ? '<div class="notice-box ok" style="margin-top:14px">🎟️ ' + mineFuture.map(function (m) { return TM.when(m.starts_at) + ' ' + (m.status === 'confirmed' ? '확정' : '신청 완료'); }).join(', ') + '</div>' : '') +
          '<p style="font-weight:700;margin-top:18px">회차 고르기</p><div class="slots">' + (ss.length ? ss.map(function (s) {
            var mine = data.mine.some(function (m) { return m.session_id === s.id; });
            return '<button class="slot ' + (chosen && chosen.id === s.id ? 'on' : '') + '" data-id="' + s.id + '" ' + (s.left <= 0 || mine ? 'disabled' : '') + '><b>' + TM.dateLong(s.startsAt) + '</b><small>' + (mine ? '신청함' : s.left <= 0 ? '마감' : (function (u) { return s.left <= 3 ? '<span style="color:#E5484D;font-weight:700">' + s.left + u + ' 남음</span>' : s.left + u + ' 남음'; })(c.unit === 'team' ? '팀' : '자리')) + '</small></button>';
          }).join('') : '<p class="muted">다음 일정을 준비하고 있어요.</p>') + '</div>' +
          '<button class="btn block" id="book" ' + (chosen ? '' : 'disabled') + ' data-track="class:book-open">' + (chosen ? TM.when(chosen.startsAt) + ' 예약 신청' : '회차를 골라 주세요') + '</button>' +
          '<p class="muted" style="font-size:12.5px;margin-top:10px">신청 후 운영팀이 확인하고 확정 안내와 결제 방법을 보내 드려요. 예약 신청만 해도 마음씨 30을 드려요.</p>') +
      '<button class="btn ghost block sm" style="margin-top:12px" data-share="" data-share-title="' + esc(c.title) + '">공유하기</button></div></aside>';
    TM.$$('.slot').forEach(function (b) { b.onclick = function () { chosen = ss.find(function (s) { return String(s.id) === b.dataset.id; }); draw(); }; });
    var bk = $('#book'); if (bk) bk.onclick = openBook;
    var nt = $('#notify'); if (nt) nt.onclick = openNotify;
    TM.$$('[data-share]').forEach(function (b) { b.onclick = function () { TM.share(c.title, c.summary, location.origin + '/classes/view/?id=' + c.id); }; });
  }

  function openBook() {
    TM.ready.then(function (d) {
      if (!d.user) return TM.loginPrompt('예약하려면 로그인이 필요해요');
      TM.track('booking_open', 'class:' + data.item.id);
      var c = data.item;
      var m = TM.modal('<h2>예약 신청</h2><p class="muted" style="margin-bottom:18px">' + esc(c.title) + ' · ' + TM.dateLong(chosen.startsAt) + '</p>' +
        '<form id="bf"><div class="row2"><div class="field"><label for="b-name">이름</label><input class="inp" id="b-name" required maxlength="30" autocomplete="name"></div>' +
        '<div class="field"><label for="b-phone">연락처</label><input class="inp" id="b-phone" required inputmode="tel" placeholder="010-0000-0000" autocomplete="tel"></div></div>' +
        (c.unit === 'team'
          ? '<div class="field"><label for="b-people">팀 수 <small class="muted">(' + (c.team_size || 2) + '인 1팀)</small></label><select class="inp" id="b-people">' + [1, 2].filter(function (n) { return n <= chosen.left; }).map(function (n) { return '<option value="' + n + '">' + n + '팀 (' + n * (c.team_size || 2) + '명)' + (c.price ? ' · ' + TM.won(c.price * n) : '') + '</option>'; }).join('') + '</select><span class="hint">함께 오는 분 이름은 요청 사항에 적어 주세요.</span></div>'
          : '<div class="field"><label for="b-people">인원</label><select class="inp" id="b-people">' + [1, 2, 3, 4].filter(function (n) { return n <= chosen.left; }).map(function (n) { return '<option value="' + n + '">' + n + '명' + (c.price ? ' · ' + TM.won(c.price * n) : '') + '</option>'; }).join('') + '</select></div>') +
        '<div class="field"><label for="b-memo">요청 사항 <small class="muted">(선택)</small></label><textarea class="inp" id="b-memo" maxlength="300" style="min-height:80px" placeholder="허리가 불편해요, 친구와 같이 가요 같은 내용을 적어 주세요"></textarea></div>' +
        '<label class="check"><input type="checkbox" id="b-agree" required> <span>예약 확인 연락을 위해 이름과 연락처를 수집·이용하는 데 동의해요. (클래스 종료 후 1년 보관, <a href="/privacy/" target="_blank">개인정보처리방침</a>)</span></label>' +
        '<button class="btn block" style="margin-top:14px" type="submit">신청하기</button><p class="muted" style="font-size:12.5px;margin-top:8px">확정 전까지는 결제되지 않아요.</p></form>');
      var f = m.querySelector('#bf');
      f.onsubmit = function (e) {
        e.preventDefault();
        var btn = f.querySelector('button[type=submit]'); btn.disabled = true;
        TM.api('/api/classes/' + c.id + '/book', { body: { sessionId: chosen.id, name: f.querySelector('#b-name').value, phone: f.querySelector('#b-phone').value, people: +f.querySelector('#b-people').value, memo: f.querySelector('#b-memo').value, agree: f.querySelector('#b-agree').checked, channel: TM.channel() } })
          .then(function () {
            m.close();
            TM.modal('<div class="celebrate"><div class="big">🎟️</div><h2>신청이 접수됐어요</h2><p class="muted">' + esc(c.title) + '<br>' + TM.dateLong(chosen.startsAt) + '</p><p style="margin:14px 0 20px;font-size:14px">운영팀이 확인 후 확정 안내를 보내 드릴게요. 예약 내역은 마이페이지에서 볼 수 있어요.</p><a class="btn block" href="/my/#bookings">예약 내역 보기</a><button class="btn ghost block" style="margin-top:8px" data-close>닫기</button></div>');
            load();
          }).catch(function (err) { btn.disabled = false; TM.fail(err); });
      };
    });
  }
  function openNotify() {
    TM.ready.then(function (d) {
      var m = TM.modal('<h2>오픈 알림 받기</h2><p class="muted" style="margin-bottom:16px">' + esc(data.item.title) + ' 일정이 열리면 알려 드릴게요.</p><form id="nf">' +
        (d.user ? '' : '<div class="field"><label>이름</label><input class="inp" id="n-name" maxlength="30"></div>') +
        '<div class="field"><label>연락받을 휴대폰 또는 이메일</label><input class="inp" id="n-contact" ' + (d.user ? '' : 'required') + ' maxlength="100" placeholder="' + (d.user ? '비워 두면 가입한 이메일로 알려 드려요' : '010-0000-0000 또는 이메일') + '"></div>' +
        '<label class="check"><input type="checkbox" id="n-agree" required> <span>오픈 알림 발송을 위한 연락처 수집·이용에 동의해요. (알림 발송 후 파기)</span></label><button class="btn block" style="margin-top:12px">알림 신청</button></form>');
      m.querySelector('#nf').onsubmit = function (e) {
        e.preventDefault();
        TM.api('/api/classes/' + data.item.id + '/notify', { body: { name: (m.querySelector('#n-name') || {}).value, contact: m.querySelector('#n-contact').value, agree: m.querySelector('#n-agree').checked, channel: TM.channel() } })
          .then(function () { m.close(); TM.toast('알림을 신청했어요. 소식이 생기면 바로 알려 드릴게요.'); }).catch(TM.fail);
      };
    });
  }
  function load() {
    return TM.api('/api/classes/' + encodeURIComponent(id)).then(function (d) { data = d; if (chosen) chosen = d.sessions.find(function (s) { return s.id === chosen.id && s.left > 0; }) || null; draw(); })
      .catch(function () { $('#detail').innerHTML = '<div class="empty" style="grid-column:1/-1"><b>클래스를 찾을 수 없어요</b><a class="btn sm" href="/classes/" style="margin-top:12px">클래스 목록으로</a></div>'; });
  }
  if (!id) location.href = '/classes/'; else load();
})();
