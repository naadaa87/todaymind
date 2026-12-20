/* 오늘마음 관리자 화면 */
(function () {
  'use strict';
  var $ = TM.$, $$ = TM.$$, esc = TM.esc, num = TM.num;
  var state = { from: null, to: null, role: null };
  var COLORS = ['#7464EE', '#FF7F95', '#4A9BF0', '#3FB58E', '#F0B429', '#B07CE0', '#E5484D', '#8A87A0'];
  var PAGE_NAME = { '/': '홈', '/magazine/': '마음 매거진', '/faq/': '자주 묻는 질문', '/search/': '검색', '/meditate/scripts/': '명상 스크립트', '/classes/': '클래스 목록', '/classes/view/': '클래스 상세', '/rest/': '오늘의 쉼', '/test/': '쉼 유형 테스트', '/challenges/': '챌린지', '/community/': '커뮤니티', '/community/post/': '커뮤니티 글', '/community/write/': '글쓰기', '/ranking/': '랭킹', '/guide/': '등급·뱃지 안내', '/my/': '마이페이지', '/login/': '로그인', '/signup/': '가입', '/signup/complete/': '가입 마무리', '/about/': '소개', '/business/': '기업·단체', '/host/': '진행자·공간 지원', '/contact/': '문의', '/help/': '도움이 필요할 때', '/privacy/': '개인정보처리방침', '/terms/': '이용약관',
    '/meditate/': '명상', '/meditate/play/': '명상 듣기', '/lounge/': '마음 전시관', '/lounge/letter/': '편지 쓰기', '/lounge/letter/view/': '편지 열람', '/lounge/wall/': '응원의 벽', '/lounge/capsule/': '마음 캡슐', '/lounge/pair/': '우리 사이 테스트', '/lounge/gallery/': '마음 무늬 갤러리' };
  var CH = { direct: '직접 방문', google: '구글 검색', naver: '네이버', kakao: '카카오', instagram: '인스타그램', social: '기타 SNS', referral: '다른 사이트', search_other: '기타 검색', campaign: '캠페인', paid: '광고', email: '이메일', email_: '이메일' };
  var PROV = { email: '이메일', google: '구글', kakao: '카카오' };
  var BK = { requested: '신청', confirmed: '확정', attended: '참석', noshow: '불참', cancelled: '취소' };
  var FS = { new: '신규', contacted: '연락함', progress: '진행 중', done: '완료', hold: '보류', spam: '스팸' };
  var FK = { business: '기업·단체', host: '진행자·공간', contact: '일반 문의', waitlist: '오픈 알림' };
  var KIND = { duo: '둘이 함께', oneday: '원데이', program: '4주 프로그램', open: '오픈 나이트', meetup: '모임', online: '온라인', retreat: '리트릿' };
  var CAT = { sound: '소리', breath: '호흡·몸', writing: '글쓰기', tea: '차', walk: '걷기·자연', talk: '대화' };
  var BOARD = TM.BOARDS;
  var WEATHER = TM.WEATHER;
  var TYPES = { moon: '🌙 달빛 고요형', sound: '🎐 소리 목욕형', wind: '🌬️ 바람 산책형', chat: '☕ 온기 수다형', hand: '✏️ 손끝 몰입형', forest: '🌳 숲속 햇살형' };
  var DEFS = {
    visitors: '기간 안에 사이트를 본 서로 다른 브라우저 수. 같은 사람이 휴대폰과 PC로 오면 2명으로 셉니다.',
    sessions: '한 번 들어와서 30분 넘게 쉬지 않고 이어진 이용을 1회 방문으로 셉니다.',
    pageviews: '페이지를 연 횟수(새로고침 포함).',
    signups: '가입을 마친 회원 수(소셜 가입 후 닉네임 입력까지 마친 경우).',
    bookings: '예약 신청 건수(취소 포함).',
    attended: '기간 안에 열린 회차에서 참석 처리된 예약 수.',
    activeMembers: '기간 안에 마음씨를 한 번이라도 받은 회원 수(방문, 기록, 글, 예약 등).',
    signupRate: '신규 가입 ÷ 방문자.', bookingRate: '예약 신청 ÷ 방문자.',
    avgEngage: '방문 1회당 화면을 실제로 보고 있던 평균 시간(탭이 숨겨진 시간 제외).',
    bounce: '한 페이지만 보고 10초 안에 떠난 방문의 비율.',
    pagesPerSession: '방문 1회당 본 페이지 수.',
    checkins: '마음 날씨 기록 수.', posts: '공지를 뺀 커뮤니티 글 수.', challengeDone: '챌린지 완주 수.', breaths: '회원이 끝까지 마친 호흡 수.',
  };

  /* ── 공용 ── */
  function api(path, opt) { return TM.api('/api/admin/' + path, opt).catch(function (e) { if (e.code === 'admin_required') showLogin(); throw e; }); }
  function q(extra) { var p = new URLSearchParams({ from: state.from, to: state.to }); for (var k in extra || {}) if (extra[k] !== '' && extra[k] != null) p.set(k, extra[k]); return p.toString(); }
  function pct(a, b) { return b ? Math.round((a / b) * 1000) / 10 : 0; }
  function secs(s) { s = Math.round(s || 0); return s < 60 ? s + '초' : Math.floor(s / 60) + '분 ' + (s % 60) + '초'; }
  function dt(ts) { var d = new Date(ts + 9 * 3600e3).toISOString(); return d.slice(5, 10).replace('-', '.') + ' ' + d.slice(11, 16); }
  function delta(c, p, inverse) {
    if (p == null) return '';
    if (!p && !c) return '<span class="d flat">변화 없음</span>';
    if (!p) return '<span class="d up">새로 생김</span>';
    var d = Math.round(((c - p) / p) * 1000) / 10, good = inverse ? d < 0 : d > 0;
    return '<span class="d ' + (d === 0 ? 'flat' : good ? 'up' : 'down') + '">' + (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + Math.abs(d) + '% <span class="muted" style="font-weight:600">이전 기간 대비</span></span>';
  }
  function kpi(label, val, prev, opt) {
    opt = opt || {};
    var f = opt.fmt || num;
    return '<div class="kpi"><small>' + esc(label) + (opt.def ? ' <span class="q" title="' + esc(opt.def) + '">?</span>' : '') + '</small><b>' + f(val) + (opt.unit || '') + '</b>' + (prev !== undefined ? delta(val, prev, opt.inverse) : (opt.note ? '<span class="d flat">' + esc(opt.note) + '</span>' : '')) + '</div>';
  }
  function panel(title, body, sub, right) { return '<div class="panel"><h3>' + title + (right || '') + '</h3>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + body + '</div>'; }
  function lineChart(labels, series, h) {
    h = h || 220; var W = 760, pad = { l: 40, r: 12, t: 12, b: 26 };
    var max = Math.max(1, Math.max.apply(null, series.map(function (s) { return Math.max.apply(null, s.data.concat([0])); })));
    var step = Math.pow(10, Math.floor(Math.log10(max))); var top = Math.ceil(max / step) * step; if (top / step < 3) { step /= 2; top = Math.ceil(max / step) * step; }
    var n = labels.length, x = function (i) { return pad.l + (n <= 1 ? 0 : (i * (W - pad.l - pad.r)) / (n - 1)); }, y = function (v) { return pad.t + (h - pad.t - pad.b) * (1 - v / top); };
    var g = '';
    for (var v = 0; v <= top + 1e-9; v += step) g += '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#EDEEE9"/><text x="' + (pad.l - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + num(Math.round(v * 10) / 10) + '</text>';
    var every = Math.max(1, Math.ceil(n / 8));
    labels.forEach(function (l, i) { if (i % every === 0 || i === n - 1) g += '<text x="' + x(i) + '" y="' + (h - 6) + '" text-anchor="middle">' + esc(l.slice(5).replace('-', '.')) + '</text>'; });
    series.forEach(function (s, k) {
      var c = s.color || COLORS[k], pts = s.data.map(function (v, i) { return x(i) + ',' + y(v); }).join(' ');
      if (k === 0) g += '<polygon points="' + x(0) + ',' + y(0) + ' ' + pts + ' ' + x(n - 1) + ',' + y(0) + '" fill="' + c + '" opacity=".08"/>';
      g += '<polyline points="' + pts + '" fill="none" stroke="' + c + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
      if (n <= 31) s.data.forEach(function (v, i) { g += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="2.6" fill="' + c + '"><title>' + esc(labels[i] + ' ' + s.name + ' ' + num(v)) + '</title></circle>'; });
    });
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + h + '" role="img">' + g + '</svg>' + (series.length > 1 ? '<div class="legend">' + series.map(function (s, k) { return '<span><i style="background:' + (s.color || COLORS[k]) + '"></i>' + esc(s.name) + ' ' + num(s.data.reduce(function (a, b) { return a + b; }, 0)) + '</span>'; }).join('') + '</div>' : '');
  }
  function bars(items, opt) {
    opt = opt || {};
    if (!items.length) return '<p class="muted">아직 데이터가 없어요.</p>';
    var max = Math.max.apply(null, items.map(function (i) { return i.v; }).concat([1]));
    return items.map(function (i, k) { return '<div class="hbar"><span class="t" title="' + esc(i.l) + '">' + esc(i.l) + '</span><span class="b"><i style="width:' + (i.v / max) * 100 + '%;background:' + (i.c || opt.color || COLORS[0]) + '"></i></span><span class="v">' + (opt.fmt ? opt.fmt(i.v) : num(i.v)) + (i.s ? '<small class="muted" style="font-weight:600"> ' + esc(i.s) + '</small>' : '') + '</span></div>'; }).join('');
  }
  function funnel(steps) {
    var top = steps[0].n || 1;
    return '<div class="funnel">' + steps.map(function (s, i) {
      return (i ? '<div class="drop">↓ ' + (steps[i - 1].n ? pct(s.n, steps[i - 1].n) : 0) + '% 이어짐</div>' : '') + '<div class="st"><span><b>' + esc(s.label) + '</b></span><span class="b"><i style="width:' + Math.max(2, (s.n / top) * 100) + '%"></i></span><span class="n" style="text-align:right;font-weight:800">' + num(s.n) + '<small class="muted" style="font-weight:600"> ' + pct(s.n, top) + '%</small></span></div>';
    }).join('') + '</div>';
  }
  function heat(rows, label) {
    var m = {}, max = 1; rows.forEach(function (r) { m[r.dow + '-' + r.hour] = r.n; if (r.n > max) max = r.n; });
    var h = '<div class="heat"><span></span>' + Array.from({ length: 24 }, function (_, i) { return '<span class="lab" style="aspect-ratio:auto;justify-content:center">' + (i % 3 ? '' : i) + '</span>'; }).join('');
    [1, 2, 3, 4, 5, 6, 0].forEach(function (d) { h += '<span class="lab">' + TM.DOW[d] + '</span>'; for (var hr = 0; hr < 24; hr++) { var v = m[d + '-' + hr] || 0; h += '<span title="' + TM.DOW[d] + ' ' + hr + '시 · ' + v + (label || '') + '" style="background:' + (v ? 'rgba(116,100,238,' + (0.12 + 0.88 * (v / max)) + ')' : '#F1F2EE') + '"></span>'; } });
    return h + '</div>';
  }
  function table(head, rows, opt) {
    opt = opt || {};
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + head.map(function (h) { return '<th class="' + (/^[#]/.test(h) ? 'n' : '') + '">' + esc(h.replace(/^#/, '')) + '</th>'; }).join('') + '</tr></thead><tbody>' + (rows.length ? rows.join('') : '<tr><td colspan="' + head.length + '" class="muted">' + (opt.empty || '데이터가 없어요.') + '</td></tr>') + '</tbody></table></div>';
  }
  function pill(st, map) { return '<span class="st-pill st-' + esc(st) + '">' + esc((map || {})[st] || st) + '</span>'; }
  function pname(p) { return PAGE_NAME[p] || p; }

  /* ── 화면들 ── */
  var V = {};
  V.dashboard = function () {
    return api('kpi/overview?' + q()).then(function (d) {
      var c = d.cur, p = d.prev, t = d.today, todo = d.todo;
      return '<div class="todo" style="margin-bottom:16px">' +
        '<a href="#bookings" class="' + (todo.bookings ? 'hot' : '') + '"><small class="muted">확정 대기 예약</small><b>' + num(todo.bookings) + '</b></a>' +
        '<a href="#forms" class="' + (todo.forms ? 'hot' : '') + '"><small class="muted">새 문의·신청</small><b>' + num(todo.forms) + '</b></a>' +
        '<a href="#reports" class="' + (todo.reports + todo.flagged ? 'hot' : '') + '"><small class="muted">신고 · 확인 필요 글</small><b>' + num(todo.reports) + ' · ' + num(todo.flagged) + '</b></a>' +
        '<a><small class="muted">오늘 방문자 · 지금 접속</small><b>' + num(t.visitors) + ' · ' + num(t.liveSessions) + '</b></a>' +
        '<a><small class="muted">오늘 가입 · 예약</small><b>' + num(t.signups) + ' · ' + num(t.bookings) + '</b></a></div>' +
        '<div class="kpis">' + kpi('방문자', c.visitors, p.visitors, { def: DEFS.visitors }) + kpi('방문 수', c.sessions, p.sessions, { def: DEFS.sessions }) + kpi('페이지뷰', c.pageviews, p.pageviews, { def: DEFS.pageviews }) +
        kpi('신규 가입', c.signups, p.signups, { def: DEFS.signups }) + kpi('가입 전환율', c.signupRate, p.signupRate, { unit: '%', def: DEFS.signupRate, fmt: String }) + kpi('예약 신청', c.bookings, p.bookings, { def: DEFS.bookings }) +
        kpi('예약 전환율', c.bookingRate, p.bookingRate, { unit: '%', def: DEFS.bookingRate, fmt: String }) + kpi('클래스 참석', c.attended, p.attended, { def: DEFS.attended }) + kpi('활동 회원', c.activeMembers, p.activeMembers, { def: DEFS.activeMembers }) +
        kpi('평균 참여 시간', c.avgEngage, p.avgEngage, { fmt: secs, def: DEFS.avgEngage }) + kpi('이탈률', c.bounce, p.bounce, { unit: '%', inverse: true, fmt: String, def: DEFS.bounce }) + kpi('방문당 페이지', c.pagesPerSession, p.pagesPerSession, { fmt: String, def: DEFS.pagesPerSession }) + '</div>' +
        '<div class="cols21">' + panel('일별 추이', lineChart(d.series.days, [{ name: '방문자', data: d.series.visitors }, { name: '가입', data: d.series.signups }, { name: '예약 신청', data: d.series.bookings }, { name: '활동 회원', data: d.series.active }])) +
        panel('예약 퍼널', funnel(d.funnel), '방문자가 예약 신청까지 이어지는 흐름') + '</div>' +
        '<div class="kpis">' + kpi('마음 날씨 기록', c.checkins, p.checkins) + kpi('호흡 완료', c.breaths, p.breaths) + kpi('커뮤니티 글', c.posts, p.posts) + kpi('댓글', c.comments, p.comments) + kpi('챌린지 완주', c.challengeDone, p.challengeDone) + kpi('문의·신청', c.forms, p.forms) + kpi('명상 완료', c.meditates, p.meditates) + kpi('마음 편지', c.letters, p.letters) + kpi('우리 사이 완료', c.pairs, p.pairs) + '</div>';
    });
  };
  V.goals = function () {
    var month = state.goalMonth || TM.today().slice(0, 7);
    return api('goals?month=' + month).then(function (d) {
      return panel(d.month.replace('-', '년 ') + '월 목표', '<div class="toolbar"><input type="month" class="inp" id="g-month" value="' + d.month + '"><span class="muted">' + d.elapsed + ' / ' + d.total + '일 지남</span>' + (state.role === 'admin' ? '<button class="btn sm" id="g-edit">목표 정하기</button>' : '') + '</div>' +
        d.items.map(function (g) {
          var warn = g.target && g.pace < 90;
          return '<div class="goal"><div><b>' + esc(g.label) + '</b><br><small class="muted">' + (g.target ? '목표 ' + num(g.target) : '목표 미설정') + '</small></div><div class="bar"><i class="' + (warn ? 'warn' : '') + '" style="width:' + Math.min(100, g.rate) + '%"></i></div><div><b>' + num(g.actual) + '</b> ' + (g.target ? '<span class="muted">(' + g.rate + '%)</span><br><small class="' + (warn ? '' : 'muted') + '" style="' + (warn ? 'color:#C9473F;font-weight:700' : '') + '">지금 속도 ' + g.pace + '% · 월말 예상 ' + num(g.forecast) + '</small>' : '<br><small class="muted">월말 예상 ' + num(g.forecast) + '</small>') + '</div></div>';
        }).join(''), '지금 속도 100%는 남은 기간 동안 같은 속도면 목표를 딱 채운다는 뜻이에요. 90% 아래면 주황색으로 표시돼요.') +
        '<div class="panel" style="background:var(--brand-tt)"><b>추천 목표 세우는 법</b><p class="sub" style="margin:6px 0 0">처음 한 달은 목표 없이 실제 숫자를 보고, 다음 달부터 그 숫자의 1.2~1.5배로 정해 보세요. 오픈 초기에는 방문자보다 예약 전환율과 재참여(활동 회원)가 더 중요한 지표예요.</p></div>';
    }).then(function (h) {
      setTimeout(function () {
        var gm = $('#g-month'); if (gm) gm.onchange = function () { state.goalMonth = gm.value; render(); };
        var ge = $('#g-edit'); if (ge) ge.onclick = editGoals;
      });
      return h;
    });
  };
  function editGoals() {
    var month = state.goalMonth || TM.today().slice(0, 7);
    api('goals?month=' + month).then(function (d) {
      var m = TM.modal('<h2>' + month + ' 목표</h2><form id="gf">' + d.items.map(function (g) { return '<div class="field"><label>' + esc(g.label) + '</label><input class="inp" type="number" min="0" name="' + g.key + '" value="' + (g.target || '') + '" placeholder="지난달 실적을 참고해 정해 보세요"></div>'; }).join('') + '<button class="btn block">저장</button></form>', { wide: true });
      m.querySelector('#gf').onsubmit = function (e) { e.preventDefault(); var t = {}; $$('input', this).forEach(function (i) { t[i.name] = +i.value || 0; }); api('goals', { body: { month: month, targets: t } }).then(function () { m.close(); TM.toast('목표를 저장했어요'); render(); }).catch(TM.fail); };
    });
  }
  V.traffic = function () {
    return api('kpi/traffic?' + q()).then(function (d) {
      var c = d.cards, p = d.prev, dv = { mobile: '모바일', desktop: 'PC', tablet: '태블릿' };
      return '<div class="kpis">' + kpi('방문자', c.visitors, p.visitors, { def: DEFS.visitors }) + kpi('신규 방문자', c.newVisitors, p.newVisitors) + kpi('재방문자', c.visitors - c.newVisitors, p.visitors - p.newVisitors) + kpi('방문 수', c.sessions, p.sessions, { def: DEFS.sessions }) +
        kpi('페이지뷰', c.pageviews, p.pageviews) + kpi('방문당 페이지', c.pagesPerSession, p.pagesPerSession, { fmt: String }) + kpi('평균 참여 시간', c.avgEngage, p.avgEngage, { fmt: secs, def: DEFS.avgEngage }) + kpi('이탈률', c.bounce, p.bounce, { unit: '%', inverse: true, fmt: String, def: DEFS.bounce }) + kpi('로그인 방문자', d.loggedInVisitors, undefined, { note: '회원으로 로그인한 상태로 본 사람' }) + '</div>' +
        panel('일별 방문', lineChart(d.series.days, [{ name: '방문자', data: d.series.visitors }, { name: '방문 수', data: d.series.sessions }, { name: '페이지뷰', data: d.series.pageviews }, { name: '신규 방문자', data: d.series.newVisitors }])) +
        '<div class="cols3">' + panel('기기', bars(d.devices.map(function (x) { return { l: dv[x.k] || x.k, v: x.n }; }))) + panel('국가', bars(d.countries.map(function (x) { return { l: x.k, v: x.n }; }))) + panel('브라우저 언어', bars(d.langs.map(function (x) { return { l: x.k, v: x.n }; }))) + '</div>' +
        panel('요일·시간대별 페이지뷰', heat(d.heat, '회'), '진할수록 많이 본 시간이에요. 클래스 시간과 SNS 게시 시간을 정할 때 참고하세요.');
    });
  };
  V.pages = function () {
    return api('kpi/pages?' + q()).then(function (d) {
      return panel('페이지별 지표', table(['페이지', '#조회', '#방문자', '#진입', '#이탈률', '#나감', '#평균 참여', '#스크롤'], d.items.map(function (p) {
        return '<tr><td><b>' + esc(pname(p.path)) + '</b><br><small class="muted">' + esc(p.path) + '</small></td><td class="n">' + num(p.views) + '</td><td class="n">' + num(p.visitors) + '</td><td class="n">' + num(p.entries) + '</td><td class="n">' + (p.entries ? p.bounce + '%' : '–') + '</td><td class="n">' + p.exitRate + '%</td><td class="n">' + secs(p.avgSecs) + '</td><td class="n">' + (p.scroll != null ? p.scroll + '%' : '–') + '</td></tr>';
      })), '진입은 그 페이지로 처음 들어온 방문, 이탈률은 그 페이지로 들어와 바로 떠난 비율, 나감은 마지막으로 본 페이지인 비율이에요.') +
        panel('버튼·링크 클릭', bars(d.clicks.map(function (x) { return { l: x.k, v: x.n, s: x.v + '명' }; })), '사이트 곳곳의 주요 버튼(data-track)과 외부 링크 클릭 수');
    });
  };
  V.sources = function () {
    return api('kpi/sources?' + q()).then(function (d) {
      var keys = d.channels.slice(0, 6).map(function (x) { return x.k; });
      var series = keys.map(function (k, i) { var m = {}; d.daily.filter(function (r) { return r.k === k; }).forEach(function (r) { m[r.day] = r.n; }); return { name: CH[k] || k, data: d.days.map(function (x) { return m[x] || 0; }), color: COLORS[i] }; });
      return panel('채널별 성과', table(['채널', '#방문', '#방문자', '#가입', '#가입 전환율', '#예약', '#예약 전환율'], d.channels.map(function (c) { return '<tr><td><b>' + esc(CH[c.k] || c.k) + '</b></td><td class="n">' + num(c.sessions) + '</td><td class="n">' + num(c.visitors) + '</td><td class="n">' + num(c.signups) + '</td><td class="n">' + c.signupRate + '%</td><td class="n">' + num(c.bookings) + '</td><td class="n">' + c.bookingRate + '%</td></tr>'; })), '가입·예약은 그 회원이 처음 들어온 경로 기준이에요.') +
        (series.length ? panel('채널별 일별 방문', lineChart(d.days, series)) : '') +
        '<div class="cols2">' + panel('들어온 사이트', bars(d.referrers.map(function (x) { return { l: x.k, v: x.n }; }))) + panel('처음 본 페이지', bars(d.landings.map(function (x) { return { l: pname(x.k), v: x.n }; }))) + '</div>' +
        panel('UTM 캠페인', table(['source', 'medium', 'campaign', '#방문'], d.campaigns.map(function (c) { return '<tr><td>' + esc(c.s) + '</td><td>' + esc(c.m) + '</td><td>' + esc(c.c) + '</td><td class="n">' + num(c.n) + '</td></tr>'; }), { empty: '아래에서 캠페인 링크를 만들어 인스타그램·카카오 채널에 써 보세요.' })) +
        panel('캠페인 링크 만들기', '<div class="toolbar"><select class="inp" id="u-path">' + Object.keys(PAGE_NAME).filter(function (k) { return !/my|login|write|post|complete/.test(k); }).map(function (k) { return '<option value="' + k + '">' + PAGE_NAME[k] + '</option>'; }).join('') + '</select><select class="inp" id="u-src"><option>instagram</option><option>kakao</option><option>naver</option><option>google</option><option>newsletter</option><option>partner</option></select><select class="inp" id="u-med"><option>social</option><option>message</option><option>cpc</option><option>email</option><option>referral</option></select><input class="inp" id="u-cmp" placeholder="캠페인 이름 (예: open-night-jan)"><button class="btn sm" id="u-make">만들기</button></div><div id="u-out"></div>', '어디서 들어왔는지 정확히 보려면 SNS·광고에 이 링크를 쓰세요.');
    }).then(function (h) {
      setTimeout(function () { var b = $('#u-make'); if (b) b.onclick = function () { var u = location.origin + $('#u-path').value + '?utm_source=' + encodeURIComponent($('#u-src').value) + '&utm_medium=' + encodeURIComponent($('#u-med').value) + ($('#u-cmp').value ? '&utm_campaign=' + encodeURIComponent($('#u-cmp').value.trim()) : ''); $('#u-out').innerHTML = '<code class="k">' + esc(u) + '</code> <button class="btn xs ghost" id="u-copy">복사</button>'; $('#u-copy').onclick = function () { TM.copy(u, '링크를 복사했어요'); }; }; });
      return h;
    });
  };
  V['members-kpi'] = function () {
    return api('kpi/members?' + q()).then(function (d) {
      var r = d.retention, st = d.status, newCount = d.signupSeries.email.concat(d.signupSeries.google, d.signupSeries.kakao).reduce(function (a, b) { return a + b; }, 0);
      return '<div class="kpis">' + kpi('전체 회원', d.total, undefined, { note: '활동 가능 회원' }) + kpi('기간 신규 가입', newCount) + kpi('오늘 활동(DAU)', d.dau, undefined, { def: '오늘 마음씨를 받은 회원 수' }) + kpi('주간 활동(WAU)', d.wau) + kpi('월간 활동(MAU)', d.mau) +
        kpi('고착도', d.stickiness, undefined, { unit: '%', fmt: String, def: 'DAU ÷ MAU. 한 달 활동 회원 중 매일 오는 비율. 20%를 넘으면 좋은 편이에요.' }) + kpi('재방문 회원', r.returnRate, undefined, { unit: '%', fmt: String, def: '기간 안에 가입한 회원 중 가입한 날 이후에 다시 활동한 비율' }) +
        kpi('7일 안 재방문', r.d7Rate, undefined, { unit: '%', fmt: String, def: '가입 후 1~7일 안에 다시 활동한 비율(D7 리텐션)' }) + kpi('마케팅 수신 동의', d.marketing, undefined, { unit: '%', fmt: String }) + kpi('가입 미완료', st.pending || 0, undefined, { note: '소셜 로그인 후 닉네임 입력 전' }) + '</div>' +
        panel('일별 가입 (가입 방식별)', lineChart(d.signupSeries.days, [{ name: '이메일', data: d.signupSeries.email }, { name: '구글', data: d.signupSeries.google, color: '#5B8DEF' }, { name: '카카오', data: d.signupSeries.kakao, color: '#E0A31B' }])) +
        panel('일별 활동 회원', lineChart(d.signupSeries.days, [{ name: '활동 회원', data: d.activeSeries }])) +
        '<div class="cols3">' + panel('등급 분포', bars(d.levels.map(function (l) { return { l: l.icon + ' ' + l.name, v: l.n, c: l.color }; }))) + panel('가입 방식', bars(d.providers.map(function (x) { return { l: PROV[x.k] || x.k, v: x.n }; }))) + panel('연속 기록 일수', bars(['0', '1-2', '3-6', '7-13', '14-29', '30+'].map(function (k) { var f = d.streaks.find(function (x) { return x.k === k; }); return { l: k + '일', v: f ? f.n : 0 }; }))) + '</div>' +
        '<div class="cols2">' + panel('기간 마음씨 TOP 10', table(['회원', '#마음씨'], d.top.map(function (t) { return '<tr><td>' + TM.who(t.user, '<span class="lvn">' + esc(t.user.levelName) + '</span>') + '</td><td class="n">' + num(t.value) + '</td></tr>'; }))) + panel('쉼 유형 분포', bars(d.restTypes.map(function (x) { return { l: TYPES[x.k] || x.k, v: x.n }; }))) + '</div>';
    });
  };
  V['bookings-kpi'] = function () {
    return api('kpi/bookings?' + q()).then(function (d) {
      var s = d.status;
      return '<div class="kpis">' + kpi('예약 신청', d.total) + kpi('신청 인원', d.people) + kpi('확정', (s.confirmed || 0) + (s.attended || 0)) + kpi('참석', s.attended || 0) + kpi('좌석 판매율', d.fillRate, undefined, { unit: '%', fmt: String, def: '기간 안에 열리는 회차의 전체 좌석 중 신청·확정·참석으로 찬 좌석 비율' }) +
        kpi('취소율', d.cancelRate, undefined, { unit: '%', fmt: String }) + kpi('불참률', d.noshowRate, undefined, { unit: '%', fmt: String, def: '참석·불참 처리된 예약 중 불참 비율' }) + kpi('예약 기준 금액', d.amount, undefined, { fmt: TM.won, def: '확정·참석된 예약의 참가비 합계(실제 결제 금액과 다를 수 있음)' }) +
        kpi('평균 예약 시점', d.leadDays == null ? 0 : d.leadDays, undefined, { unit: '일 전', fmt: String }) + kpi('두 번 이상 참여', d.repeatMembers, undefined, { def: '확정·참석 예약이 2번 이상인 회원(전체 기간)' }) + kpi('오픈 알림 신청', d.waitlist) + '</div>' +
        '<div class="cols21">' + panel('일별 예약 신청', lineChart(d.series.days, [{ name: '신청 건', data: d.series.requests }, { name: '인원', data: d.series.people }])) + panel('예약 퍼널', funnel(d.funnel)) + '</div>' +
        panel('클래스별 성과', table(['클래스', '종류', '#신청', '#확정', '#참석', '#불참', '#취소', '#인원', '#금액'], d.classes.map(function (c) { return '<tr><td>' + esc(c.emoji + ' ' + c.title) + '</td><td>' + esc(KIND[c.kind] || '') + '</td><td class="n">' + num(c.requests) + '</td><td class="n">' + num(c.confirmed) + '</td><td class="n">' + num(c.attended) + '</td><td class="n">' + num(c.noshow) + '</td><td class="n">' + num(c.cancelled) + '</td><td class="n">' + num(c.people) + '</td><td class="n">' + TM.won(c.amount || 0) + '</td></tr>'; }))) +
        '<div class="cols2">' + panel('지역별 신청', bars(d.areas.map(function (x) { return { l: x.k, v: x.n }; }))) + panel('신청이 몰리는 회차 시간', heat(d.heat, '건'), '요일·시작 시간별 신청 건수') + '</div>';
    });
  };
  V.engagement = function () {
    return api('kpi/engagement?' + q()).then(function (d) {
      var tool = function (k) { return d.tools.find(function (x) { return x.k === k; }) || { n: 0, u: 0 }; }, ev = function (k) { return (d.toolEvents.find(function (x) { return x.k === k; }) || { n: 0, v: 0 }); };
      var W = WEATHER;
      return '<div class="kpis">' + kpi('마음 날씨 기록', d.series.checkins.reduce(function (a, b) { return a + b; }, 0)) + kpi('평균 몸의 배터리', d.avgEnergy ? Math.round(d.avgEnergy * 20) : 0, undefined, { unit: '%', fmt: String }) +
        kpi('호흡 완료(회원)', tool('breath').n, undefined, { note: tool('breath').u + '명' }) + kpi('호흡 완료(전체 방문자)', ev('breath_done').n, undefined, { note: '시작 ' + num(ev('breath_start').n) + '회' }) + kpi('소리 풍경 재생', ev('sound_play').n, undefined, { note: '10분 이상 ' + num(tool('sound').n) + '회' }) +
        kpi('마음 카드', ev('card_draw').n) + kpi('쉼 유형 테스트 완료', ev('test_done').n, undefined, { note: '시작 ' + num(ev('test_start').n) + '회 · 완료율 ' + pct(ev('test_done').n, ev('test_start').n) + '%' }) + kpi('오늘의 미션 완료', d.missions) + kpi('공유하기', ev('share').n) + '</div>' +
        panel('일별 마음 날씨·호흡', lineChart(d.series.days, [{ name: '마음 날씨', data: d.series.checkins }, { name: '호흡', data: d.series.breaths }])) +
        '<div class="cols2">' + panel('마음 날씨 분포', bars(['sunny', 'partly', 'fog', 'cloudy', 'rain', 'storm'].map(function (k) { var f = d.weather.find(function (x) { return x.k === k; }); return { l: W[k][0] + ' ' + W[k][1], v: f ? f.n : 0, c: W[k][2] }; })), '회원 전체의 마음 흐름. 흐림·비가 늘면 클래스 주제와 공지 톤을 조정해 보세요.') +
        panel('쉼 유형 결과', bars(d.tests.map(function (x) { return { l: TYPES[x.k] || x.k, v: x.n }; }))) + '</div>' +
        panel('챌린지', table(['챌린지', '#기간', '#참여', '#완주', '#완주율', '#기간 인증'], d.challenges.map(function (c) { return '<tr><td>' + esc(c.emoji + ' ' + c.title) + '</td><td class="n">' + c.days + '일</td><td class="n">' + num(c.joined) + '</td><td class="n">' + num(c.done) + '</td><td class="n">' + pct(c.done, c.joined) + '%</td><td class="n">' + num(c.logs) + '</td></tr>'; }))) +
        '<div class="cols2">' + panel('마음씨 지급 (활동별)', table(['활동', '#건수', '#마음씨'], d.points.map(function (p) { return '<tr><td>' + esc(d.actionLabels[p.k] || p.k) + '</td><td class="n">' + num(p.n) + '</td><td class="n">' + num(p.p) + '</td></tr>'; }))) +
        panel('기간 뱃지 획득', bars(d.badges.filter(function (b) { return b.n; }).sort(function (a, b) { return b.n - a.n; }).map(function (b) { return { l: b.icon + ' ' + b.name, v: b.n }; }))) + '</div>';
    });
  };
  V['community-kpi'] = function () {
    return api('kpi/community?' + q()).then(function (d) {
      var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
      return '<div class="kpis">' + kpi('새 글', sum(d.series.posts)) + kpi('댓글', sum(d.series.comments)) + kpi('토닥', sum(d.series.todaks)) + kpi('글·댓글 쓴 회원', d.writers) + kpi('커뮤니티 방문자', d.readers) +
        kpi('답글 달린 비율', d.answerRate, undefined, { unit: '%', fmt: String, def: '공지·한 줄을 뺀 새 글 중 댓글이 하나 이상 달린 비율. 커뮤니티 건강도의 핵심 지표예요.' }) + kpi('토닥 받은 비율', d.todakRate, undefined, { unit: '%', fmt: String }) +
        kpi('확인 필요 글·댓글', d.flagged, undefined, { note: '힘든 마음을 표현한 글' }) + '</div>' +
        panel('일별 커뮤니티 활동', lineChart(d.series.days, [{ name: '글', data: d.series.posts }, { name: '댓글', data: d.series.comments }, { name: '토닥', data: d.series.todaks }])) +
        '<div class="cols2">' + panel('게시판별', table(['게시판', '#글', '#댓글', '#토닥', '#조회'], d.boards.map(function (b) { return '<tr><td>' + esc(BOARD[b.k] || b.k) + '</td><td class="n">' + num(b.n) + '</td><td class="n">' + num(b.c) + '</td><td class="n">' + num(b.t) + '</td><td class="n">' + num(b.v) + '</td></tr>'; }))) +
        panel('인기 글', table(['글', '#토닥', '#댓글', '#조회'], d.top.map(function (p) { return '<tr><td><a href="/community/post/?id=' + p.id + '" target="_blank">' + esc(p.title || p.snippet) + '</a><br><small class="muted">' + esc(BOARD[p.board] || '') + ' · ' + esc(p.nickname || '') + '</small></td><td class="n">' + p.todak_count + '</td><td class="n">' + p.comment_count + '</td><td class="n">' + p.views + '</td></tr>'; }))) + '</div>';
    });
  };
  V.glossary = function () {
    var items = [['방문자', DEFS.visitors], ['방문 수', DEFS.sessions], ['페이지뷰', DEFS.pageviews], ['평균 참여 시간', DEFS.avgEngage], ['이탈률', DEFS.bounce], ['신규 가입', DEFS.signups], ['가입 전환율', DEFS.signupRate], ['예약 신청', DEFS.bookings], ['예약 전환율', DEFS.bookingRate], ['좌석 판매율', '열린 회차의 전체 좌석 중 찬 좌석 비율. 60% 이상이면 회차를 늘리고, 30% 아래면 시간대나 홍보를 바꿔 보세요.'], ['클래스 참석', DEFS.attended], ['활동 회원', DEFS.activeMembers], ['DAU·WAU·MAU', '하루·7일·30일 안에 활동한 회원 수'], ['고착도', 'DAU ÷ MAU'], ['D7 리텐션', '가입 후 1~7일 안에 다시 활동한 비율'], ['답글 달린 비율', '새 글 중 댓글이 하나 이상 달린 비율'], ['채널', '처음 들어온 경로. UTM 값이 있으면 그것을 우선하고, 없으면 들어온 사이트로 판단해요.'], ['명상 완주율', '재생을 시작한 명상 중 끝까지 들은 비율. 30% 아래면 명상 길이나 첫 문장을 다듬어 보세요.'], ['편지 열람률', '보낸 마음 편지 중 받는 사람이 연 비율. 받는 사람이 새 방문자가 되는 바이럴 지표예요.'], ['우리 사이 완료율', '만들어진 2인 테스트 중 상대가 끝까지 답한 비율.']];
    return Promise.resolve(panel('KPI 사전', '<dl class="gl">' + items.map(function (i) { return '<dt>' + esc(i[0]) + '</dt><dd>' + esc(i[1]) + '</dd>'; }).join('') + '</dl>', '관리자 화면의 숫자가 무엇을 뜻하는지 정리했어요.') +
      panel('수집 방식', '<p style="color:var(--ink2);font-size:14px">방문 기록은 오늘마음 서버(Cloudflare D1)에 직접 모아요. 쿠키나 IP 주소를 저장하지 않고, 브라우저마다 만든 무작위 번호로 방문자를 셉니다. Do Not Track 설정을 켠 브라우저와 \'내 방문 제외\'를 켠 브라우저는 집계하지 않아요. 관리자 화면(/admin)은 집계하지 않아요.</p>'));
  };

  /* ── 운영 ── */
  V.bookings = function () {
    var f = state.bf || (state.bf = { status: '', when: 'upcoming', q: '', page: 1, cls: '' });
    return Promise.all([api('bookings?' + new URLSearchParams({ status: f.status, when: f.when, q: f.q, page: f.page, class: f.cls })), state.classes ? Promise.resolve({ items: state.classes }) : api('classes')]).then(function (r) {
      var d = r[0]; state.classes = r[1].items;
      setTimeout(function () {
        ['status', 'when', 'cls'].forEach(function (k) { var el = $('#bf-' + k); el.value = f[k]; el.onchange = function () { f[k] = el.value; f.page = 1; render(); }; });
        $('#bf-q').onkeydown = function (e) { if (e.key === 'Enter') { f.q = this.value; f.page = 1; render(); } };
        $('#bf-csv').href = '/api/admin/bookings.csv?' + new URLSearchParams({ status: f.status, when: f.when, class: f.cls });
        $$('[data-bk]').forEach(function (s) { s.onchange = function () { var st = s.value; api('bookings/' + s.dataset.bk, { body: { status: st } }).then(function () { TM.toast(BK[st] + '(으)로 바꿨어요' + (st === 'attended' ? ' · 회원에게 마음씨 100 지급' : '')); render(); }).catch(TM.fail); }; });
        $$('[data-memo]').forEach(function (b) { b.onclick = function () { var bk = d.items.find(function (x) { return String(x.id) === b.dataset.memo; }); var m = TM.modal('<h2>관리 메모</h2><p class="muted">' + esc(bk.name + ' · ' + bk.title) + '</p><textarea class="inp" id="mm" style="margin:12px 0">' + esc(bk.admin_memo || '') + '</textarea><button class="btn block" id="ms">저장</button>'); m.querySelector('#ms').onclick = function () { api('bookings/' + bk.id, { body: { adminMemo: m.querySelector('#mm').value } }).then(function () { m.close(); render(); }); }; }; });
        pager(d.total, 30, f, 'page');
      });
      return '<div class="toolbar"><select class="inp" id="bf-when"><option value="upcoming">다가오는 회차</option><option value="past">지난 회차</option><option value="">전체</option></select><select class="inp" id="bf-status"><option value="">모든 상태</option>' + Object.keys(BK).map(function (k) { return '<option value="' + k + '">' + BK[k] + '</option>'; }).join('') + '</select>' +
        '<select class="inp" id="bf-cls"><option value="">모든 클래스</option>' + state.classes.map(function (c) { return '<option value="' + c.id + '">' + esc(c.title) + '</option>'; }).join('') + '</select><input class="inp" id="bf-q" placeholder="이름·연락처·닉네임 검색 후 Enter" value="' + esc(f.q) + '"><a class="btn sm ghost" id="bf-csv">엑셀(CSV) 내려받기</a><span class="muted">' + num(d.total) + '건</span></div>' +
        '<div class="panel">' + table(['신청', '클래스·회차', '신청자', '#인원', '상태', '요청·메모'], d.items.map(function (b) {
          return '<tr><td>' + dt(b.created_at) + '<br><small class="muted">#' + b.id + (b.channel ? ' · ' + esc(CH[b.channel] || b.channel) : '') + '</small></td><td><b>' + esc(b.emoji + ' ' + b.title) + '</b><br><small>' + TM.dateLong(b.starts_at) + '</small></td><td>' + esc(b.name) + '<br><a href="tel:' + esc(b.phone) + '" class="muted">' + esc(b.phone) + '</a><br><small class="muted">' + esc(b.nickname || '') + '</small></td><td class="n">' + b.people + '</td>' +
            '<td><select class="inp" data-bk="' + b.id + '" style="height:34px;min-width:90px">' + Object.keys(BK).map(function (k) { return '<option value="' + k + '" ' + (k === b.status ? 'selected' : '') + '>' + BK[k] + '</option>'; }).join('') + '</select></td><td style="max-width:260px"><small>' + esc(b.memo || '') + '</small>' + (b.admin_memo ? '<br><small style="color:var(--brand)">📝 ' + esc(b.admin_memo) + '</small>' : '') + '<br><button class="btn xs ghost" data-memo="' + b.id + '" style="margin-top:4px">메모</button></td></tr>';
        }), { empty: '조건에 맞는 예약이 없어요.' }) + '<div class="pager" id="pager"></div></div>' +
        '<p class="muted" style="font-size:13px">상태를 \'확정\'으로 바꾸면 회원에게 알림이 가요. 문자·결제 안내는 따로 보내 주세요. \'참석\'으로 바꾸면 회원에게 마음씨 100과 후기 작성 알림이 가요.</p>';
    });
  };
  function pager(total, size, obj, key) {
    var pages = Math.ceil(total / size), el = $('#pager'); if (!el || pages <= 1) return;
    el.innerHTML = Array.from({ length: Math.min(pages, 12) }, function (_, i) { var n = i + 1; return '<button class="' + (n === obj[key] ? 'on' : '') + '" data-p="' + n + '">' + n + '</button>'; }).join('');
    $$('button', el).forEach(function (b) { b.onclick = function () { obj[key] = +b.dataset.p; render(); }; });
  }
  V.classes = function () {
    return api('classes').then(function (d) {
      state.classes = d.items;
      setTimeout(function () { $$('[data-edit]').forEach(function (b) { b.onclick = function () { editClass(b.dataset.edit); }; }); $('#c-new').onclick = function () { editClass('new'); }; });
      return '<div class="toolbar"><button class="btn sm" id="c-new">+ 새 클래스</button><span class="muted">반복 일정이 있는 클래스는 앞으로 4주 회차가 자동으로 만들어져요.</span></div><div class="panel">' + table(['클래스', '종류', '지역', '#참가비', '#정원', '반복', '#다가오는 회차', '#누적 예약', '상태', ''], d.items.map(function (c) {
        var r = c.recur ? JSON.parse(c.recur) : null;
        return '<tr><td><b>' + esc(c.emoji + ' ' + c.title) + '</b></td><td>' + esc(KIND[c.kind] || c.kind) + '</td><td>' + esc(c.area || '') + '</td><td class="n">' + TM.won(c.price) + '</td><td class="n">' + c.capacity + '</td><td>' + (r ? r.dows.map(function (x) { return TM.DOW[x]; }).join('·') + ' ' + r.time : '–') + '</td><td class="n">' + c.upcoming + '</td><td class="n">' + c.bookings + '</td><td>' + pill(c.status, { open: '공개', soon: '오픈 예정', closed: '마감', hidden: '숨김' }) + '</td><td><button class="btn xs ghost" data-edit="' + c.id + '">관리</button></td></tr>';
      })) + '</div>';
    });
  };
  function editClass(id) {
    (id === 'new' ? Promise.resolve({ item: { kind: 'oneday', status: 'open', capacity: 10, duration: 90, price: 0, color: 'mint', emoji: '🌿', first_ok: 1, leader: '오늘마음 진행팀' }, sessions: [] }) : api('classes/' + id)).then(function (d) {
      var c = d.item, r = c.recur ? JSON.parse(c.recur) : { dows: [], time: '19:30' };
      var sel = function (name, map, v) { return '<select class="inp" name="' + name + '">' + Object.keys(map).map(function (k) { return '<option value="' + k + '" ' + (k === v ? 'selected' : '') + '>' + map[k] + '</option>'; }).join('') + '</select>'; };
      var inp = function (name, label, v, attr) { return '<div class="field"><label>' + label + '</label><input class="inp" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (attr || '') + '></div>'; };
      var m = TM.modal('<h2>' + (id === 'new' ? '새 클래스' : '클래스 관리') + '</h2><form id="cf">' +
        '<div class="row2">' + inp('title', '이름', c.title, 'required maxlength="60"') + inp('emoji', '이모지', c.emoji, 'maxlength="4"') + '</div>' +
        '<div class="row2"><div class="field"><label>종류</label>' + sel('kind', KIND, c.kind) + '</div><div class="field"><label>분야</label>' + sel('category', CAT, c.category) + '</div></div>' +
        '<div class="field"><label>한 줄 소개</label><input class="inp" name="summary" value="' + esc(c.summary || '') + '" maxlength="120"></div>' +
        '<div class="field"><label>자세한 설명</label><textarea class="inp" name="description">' + esc(c.description || '') + '</textarea></div>' +
        '<div class="row2">' + inp('area', '지역', c.area) + inp('place', '장소', c.place) + '</div>' +
        '<div class="row2">' + inp('price', '참가비(원)', c.price, 'type="number" min="0"') + inp('capacity', '정원 (팀 단위면 팀 수)', c.capacity, 'type="number" min="1"') + '</div>' +
        '<div class="row2"><div class="field"><label>가격 단위</label>' + sel('unit', { person: '1인 기준', team: '팀 기준 (둘이 함께)' }, c.unit || 'person') + '</div>' + inp('team_size', '1팀 인원', c.team_size || 2, 'type="number" min="1" max="8"') + '</div>' +
        '<div class="row2">' + inp('duration', '소요 시간(분)', c.duration, 'type="number" min="10"') + '<div class="field"><label>카드 색</label>' + sel('color', { mint: '민트', sky: '하늘', peach: '복숭아', lilac: '라일락', sun: '햇살', sage: '세이지', rose: '장미', sand: '모래' }, c.color) + '</div></div>' +
        '<div class="row2">' + inp('leader', '진행자', c.leader) + inp('leader_intro', '진행자 소개', c.leader_intro) + '</div>' +
        inp('includes', '준비물·포함 사항', c.includes) + inp('notice', '안내 사항', c.notice) +
        '<div class="field"><label>반복 일정 (매주)</label><div class="chips" id="dows">' + [1, 2, 3, 4, 5, 6, 0].map(function (x) { return '<button type="button" class="chip soft ' + (r.dows.indexOf(x) >= 0 ? 'on' : '') + '" data-d="' + x + '">' + TM.DOW[x] + '</button>'; }).join('') + '<input class="inp" type="time" id="rtime" value="' + esc(r.time || '19:30') + '" style="width:130px;height:36px"></div><span class="hint">요일을 고르면 앞으로 4주 회차가 자동으로 만들어져요. 비우면 아래에서 회차를 직접 추가해요.</span></div>' +
        '<div class="row2"><div class="field"><label>상태</label>' + sel('status', { open: '공개(예약 받기)', soon: '오픈 예정(알림 받기)', closed: '마감', hidden: '숨김' }, c.status) + '</div><div class="field"><label>정렬 순서</label><input class="inp" name="sort" type="number" value="' + (c.sort || 0) + '"></div></div>' +
        '<label class="check"><input type="checkbox" name="first_ok" ' + (c.first_ok ? 'checked' : '') + '> 처음이어도 좋아요 표시</label><label class="check"><input type="checkbox" name="lang_en" ' + (c.lang === 'en' ? 'checked' : '') + '> 영어 진행</label>' +
        '<button class="btn block" style="margin-top:12px">저장</button></form>' +
        (id !== 'new' ? '<h3 style="margin:24px 0 8px">회차</h3><div class="toolbar"><input class="inp" type="datetime-local" id="s-at"><input class="inp" type="number" id="s-cap" placeholder="정원(비우면 기본)" style="width:150px"><button class="btn sm" id="s-add">회차 추가</button></div>' +
          table(['일시', '#신청/정원', '상태', ''], d.sessions.map(function (s) { return '<tr><td>' + TM.dateLong(s.starts_at) + '</td><td class="n">' + s.taken + ' / ' + s.cap + '</td><td>' + pill(s.status, { open: '열림', closed: '마감', cancelled: '취소' }) + '</td><td>' + (s.status === 'open' ? '<button class="btn xs ghost" data-ss="' + s.id + '" data-v="closed">마감</button> <button class="btn xs ghost" data-ss="' + s.id + '" data-v="cancelled">취소</button>' : '<button class="btn xs ghost" data-ss="' + s.id + '" data-v="open">다시 열기</button>') + '</td></tr>'; })) : ''), { wide: true });
      $$('#dows .chip', m).forEach(function (b) { b.onclick = function () { b.classList.toggle('on'); }; });
      m.querySelector('#cf').onsubmit = function (e) {
        e.preventDefault(); var f = this, body = {};
        ['title', 'emoji', 'kind', 'category', 'summary', 'description', 'area', 'place', 'price', 'capacity', 'duration', 'color', 'leader', 'leader_intro', 'includes', 'notice', 'status', 'sort', 'unit', 'team_size'].forEach(function (k) { body[k] = f.elements.namedItem(k).value; });
        body.first_ok = f.elements.namedItem('first_ok').checked; body.lang = f.elements.namedItem('lang_en').checked ? 'en' : 'ko';
        var dows = $$('#dows .chip.on', m).map(function (b) { return +b.dataset.d; });
        body.recur = dows.length ? { dows: dows, time: m.querySelector('#rtime').value } : null;
        api('classes/' + id, { body: body }).then(function () { m.close(); TM.toast('저장했어요'); state.classes = null; render(); }).catch(TM.fail);
      };
      var sa = m.querySelector('#s-add'); if (sa) sa.onclick = function () { var v = m.querySelector('#s-at').value; if (!v) return TM.toast('일시를 골라 주세요'); api('classes/' + id + '/sessions', { body: { startsAt: v.slice(0, 16), capacity: m.querySelector('#s-cap').value } }).then(function () { m.close(); editClass(id); }).catch(TM.fail); };
      $$('[data-ss]', m).forEach(function (b) { b.onclick = function () { api('sessions/' + b.dataset.ss, { body: { status: b.dataset.v } }).then(function () { m.close(); editClass(id); }).catch(TM.fail); }; });
    }).catch(TM.fail);
  }
  V.members = function () {
    var f = state.mf || (state.mf = { q: '', status: '', provider: '', sort: '', page: 1 });
    return api('members?' + new URLSearchParams(f)).then(function (d) {
      setTimeout(function () {
        ['status', 'provider', 'sort'].forEach(function (k) { var el = $('#mf-' + k); el.value = f[k]; el.onchange = function () { f[k] = el.value; f.page = 1; render(); }; });
        $('#mf-q').onkeydown = function (e) { if (e.key === 'Enter') { f.q = this.value; f.page = 1; render(); } };
        $$('[data-mem]').forEach(function (b) { b.onclick = function () { memberModal(b.dataset.mem); }; });
        pager(d.total, 30, f, 'page');
      });
      return '<div class="toolbar"><input class="inp" id="mf-q" placeholder="닉네임·이메일 검색 후 Enter" value="' + esc(f.q) + '"><select class="inp" id="mf-status"><option value="">모든 상태</option><option value="active">활동</option><option value="pending">가입 미완료</option><option value="suspended">정지</option><option value="deleted">탈퇴</option></select><select class="inp" id="mf-provider"><option value="">모든 가입 방식</option><option value="email">이메일</option><option value="google">구글</option><option value="kakao">카카오</option></select><select class="inp" id="mf-sort"><option value="">최근 가입순</option><option value="points">마음씨순</option><option value="recent">최근 방문순</option><option value="streak">연속 기록순</option></select><span class="muted">' + num(d.total) + '명</span></div>' +
        '<div class="panel">' + table(['회원', '가입', '등급', '#마음씨', '#연속', '#예약', '#글', '최근 방문', '상태', ''], d.items.map(function (u) {
          return '<tr><td>' + TM.who({ nickname: u.nickname || '(미완료)', avatar: { emoji: (u.avatar || '🌱|mint').split('|')[0], color: (u.avatar || '🌱|mint').split('|')[1] }, role: u.role }) + '<small class="muted">' + esc(u.email || '') + '</small></td><td>' + esc(PROV[u.provider] || u.provider) + '<br><small class="muted">' + dt(u.created_at) + '</small></td><td>Lv.' + u.level + '</td><td class="n">' + num(u.points) + '</td><td class="n">' + u.streak + '</td><td class="n">' + u.bookings + '</td><td class="n">' + u.posts + '</td><td>' + (u.last_seen ? TM.ago(u.last_seen) : '–') + '</td><td>' + pill(u.status, { active: '활동', pending: '미완료', suspended: '정지', deleted: '탈퇴' }) + (u.role !== 'member' ? ' ' + pill('open', { open: u.role }) : '') + '</td><td><button class="btn xs ghost" data-mem="' + u.id + '">보기</button></td></tr>';
        })) + '<div class="pager" id="pager"></div></div>';
    });
  };
  function memberModal(id) {
    api('members/' + id).then(function (d) {
      var u = d.item, admin = state.role === 'admin';
      var m = TM.modal('<h2>' + esc(u.nickname || '(가입 미완료)') + '</h2><p class="muted">' + esc((PROV[u.provider] || u.provider) + ' · ' + (u.email || '이메일 없음') + ' · 가입 ' + dt(u.created_at)) + '</p>' +
        '<div class="kpis" style="margin:14px 0"><div class="kpi"><small>마음씨</small><b>' + num(u.points) + '</b><span class="d flat">Lv.' + u.level + ' ' + esc(u.levelName) + '</span></div><div class="kpi"><small>마음 날씨</small><b>' + d.checkins + '</b><span class="d flat">최고 연속 ' + u.best_streak + '일</span></div><div class="kpi"><small>뱃지</small><b>' + d.badges.length + '</b><span class="d flat">' + d.badges.map(function (b) { return b.icon; }).join('') + '</span></div></div>' +
        '<div class="toolbar">' + (admin ? '<select class="inp" id="m-role"><option value="member">일반 회원</option><option value="leader">진행자</option><option value="staff">운영 스태프</option><option value="admin">관리자</option></select><button class="btn sm ghost" id="m-role-s">권한 저장</button>' : '') +
        (u.status === 'suspended' ? '<button class="btn sm ghost" id="m-act">정지 풀기</button>' : u.status === 'active' ? '<button class="btn sm ghost" id="m-sus" style="color:var(--danger)">이용 정지</button>' : '') + '</div>' +
        (admin ? '<div class="toolbar"><input class="inp" type="number" id="m-pt" placeholder="마음씨 (예: 100 또는 -50)" style="width:190px"><input class="inp" id="m-why" placeholder="사유 (회원에게 보여요)"><button class="btn sm" id="m-pt-s">지급·조정</button></div>' : '') +
        (admin && u.provider === 'email' ? '<div class="toolbar"><button class="btn sm ghost" id="m-pw">임시 비밀번호 만들기</button><span class="muted" style="font-size:13px">본인 확인 후에만 사용하세요</span></div>' : '') +
        '<h3 style="margin:18px 0 6px">최근 예약</h3>' + table(['클래스', '회차', '상태'], d.bookings.map(function (b) { return '<tr><td>' + esc(b.title) + '</td><td>' + TM.dateLong(b.starts_at) + '</td><td>' + pill(b.status, BK) + '</td></tr>'; })) +
        '<h3 style="margin:18px 0 6px">마음씨 내역</h3>' + table(['내용', '#마음씨', '일시'], d.ledger.map(function (l) { return '<tr><td>' + esc(l.label) + '</td><td class="n">' + l.points + '</td><td>' + dt(l.created_at) + '</td></tr>'; })) +
        '<h3 style="margin:18px 0 6px">쓴 글</h3>' + table(['글', '상태'], d.posts.map(function (p) { return '<tr><td><a href="/community/post/?id=' + p.id + '" target="_blank">' + esc(p.title || p.snippet) + '</a><br><small class="muted">' + esc(BOARD[p.board] || '') + ' · ' + dt(p.created_at) + '</small></td><td>' + pill(p.status, { visible: '공개', hidden: '숨김', deleted: '삭제' }) + '</td></tr>'; })), { wide: true });
      var rs = m.querySelector('#m-role'); if (rs) { rs.value = u.role; m.querySelector('#m-role-s').onclick = function () { api('members/' + id, { body: { role: rs.value } }).then(function () { TM.toast('권한을 바꿨어요'); render(); }).catch(TM.fail); }; }
      var su = m.querySelector('#m-sus'); if (su) su.onclick = function () { TM.confirm('이 회원의 이용을 정지할까요? 로그인이 바로 풀려요.', '정지').then(function (ok) { if (ok) api('members/' + id, { body: { status: 'suspended' } }).then(function () { m.close(); render(); }); }); };
      var ac = m.querySelector('#m-act'); if (ac) ac.onclick = function () { api('members/' + id, { body: { status: 'active' } }).then(function () { m.close(); render(); }); };
      var ps = m.querySelector('#m-pt-s'); if (ps) ps.onclick = function () { api('members/' + id + '/points', { body: { points: +m.querySelector('#m-pt').value, reason: m.querySelector('#m-why').value } }).then(function () { TM.toast('반영했어요'); m.close(); memberModal(id); }).catch(TM.fail); };
      var pw = m.querySelector('#m-pw'); if (pw) pw.onclick = function () { TM.confirm('임시 비밀번호를 만들까요? 지금 비밀번호는 더 이상 쓸 수 없어요.', '만들기').then(function (ok) { if (ok) api('members/' + id + '/reset-password', { body: {} }).then(function (r) { TM.modal('<h2>임시 비밀번호</h2><p class="muted">회원 본인에게만 전달하고, 로그인 후 바로 바꾸도록 안내해 주세요.</p><p style="font-size:24px;font-weight:800;margin:14px 0"><code class="k">' + esc(r.temp) + '</code></p>'); }).catch(TM.fail); }); };
    }).catch(TM.fail);
  }
  V.posts = function () {
    var f = state.pf || (state.pf = { board: '', status: '', flagged: '', q: '', page: 1 });
    return api('posts?' + new URLSearchParams(f)).then(function (d) {
      setTimeout(function () {
        ['board', 'status', 'flagged'].forEach(function (k) { var el = $('#pf-' + k); el.value = f[k]; el.onchange = function () { f[k] = el.value; f.page = 1; render(); }; });
        $('#pf-q').onkeydown = function (e) { if (e.key === 'Enter') { f.q = this.value; f.page = 1; render(); } };
        $$('[data-pa]').forEach(function (b) { b.onclick = function () { var body = {}; body[b.dataset.k] = b.dataset.v === 'true' ? true : b.dataset.v === 'false' ? false : b.dataset.v; api('posts/' + b.dataset.pa, { body: body }).then(render).catch(TM.fail); }; });
        $('#n-new').onclick = function () { var m = TM.modal('<h2>공지 쓰기</h2><form id="nf"><div class="field"><label>제목</label><input class="inp" id="n-t" required maxlength="80"></div><div class="field"><label>내용</label><textarea class="inp" id="n-b" style="min-height:200px" required></textarea></div><label class="check"><input type="checkbox" id="n-p" checked> 게시판 위에 고정</label><button class="btn block" style="margin-top:10px">올리기</button></form>', { wide: true }); m.querySelector('#nf').onsubmit = function (e) { e.preventDefault(); api('notice', { body: { title: m.querySelector('#n-t').value, body: m.querySelector('#n-b').value, pinned: m.querySelector('#n-p').checked } }).then(function () { m.close(); render(); }).catch(TM.fail); }; };
        pager(d.total, 30, f, 'page');
      });
      return '<div class="toolbar"><select class="inp" id="pf-board"><option value="">모든 게시판</option>' + Object.keys(BOARD).map(function (k) { return '<option value="' + k + '">' + BOARD[k] + '</option>'; }).join('') + '</select><select class="inp" id="pf-status"><option value="">모든 상태</option><option value="visible">공개</option><option value="hidden">숨김</option><option value="deleted">삭제</option></select><select class="inp" id="pf-flagged"><option value="">전체</option><option value="1">확인 필요만</option></select><input class="inp" id="pf-q" placeholder="제목·내용·닉네임 검색 후 Enter" value="' + esc(f.q) + '"><button class="btn sm" id="n-new">공지 쓰기</button><span class="muted">' + num(d.total) + '개</span></div>' +
        '<div class="panel">' + table(['글', '작성자', '#토닥', '#댓글', '#신고', '상태', '관리'], d.items.map(function (p) {
          return '<tr><td style="max-width:420px">' + (p.flagged ? '<span class="st-pill st-noshow">확인 필요</span> ' : '') + (p.anon ? '<span class="st-pill st-requested">익명</span> ' : '') + (p.pinned ? '📌 ' : '') + '<a href="/community/post/?id=' + p.id + '" target="_blank"><b>' + esc(p.title || '(한 줄)') + '</b></a><br><small class="muted">' + esc(BOARD[p.board] || '') + ' · ' + dt(p.created_at) + ' · ' + esc(p.snippet) + '</small></td><td>' + esc(p.nickname || '') + '</td><td class="n">' + p.todak_count + '</td><td class="n">' + p.comment_count + '</td><td class="n">' + (p.reports ? '<b style="color:#C9473F">' + p.reports + '</b>' : 0) + '</td><td>' + pill(p.status, { visible: '공개', hidden: '숨김', deleted: '삭제' }) + '</td><td style="white-space:nowrap">' +
            (p.status === 'visible' ? '<button class="btn xs ghost" data-pa="' + p.id + '" data-k="status" data-v="hidden">숨기기</button>' : '<button class="btn xs ghost" data-pa="' + p.id + '" data-k="status" data-v="visible">공개</button>') +
            ' <button class="btn xs ghost" data-pa="' + p.id + '" data-k="pinned" data-v="' + !p.pinned + '">' + (p.pinned ? '고정 해제' : '고정') + '</button>' + (p.flagged ? ' <button class="btn xs ghost" data-pa="' + p.id + '" data-k="flagged" data-v="false">확인 완료</button>' : '') + '</td></tr>';
        })) + '<div class="pager" id="pager"></div></div>';
    });
  };
  V.reports = function () {
    return Promise.all([api('reports'), api('comments?flagged=1'), api('posts?flagged=1')]).then(function (r) {
      setTimeout(function () {
        $$('[data-rp]').forEach(function (b) { b.onclick = function () { api('reports/' + b.dataset.rp, { body: { status: b.dataset.v } }).then(render); }; });
        $$('[data-cm]').forEach(function (b) { b.onclick = function () { var body = {}; body[b.dataset.k] = b.dataset.v === 'false' ? false : b.dataset.v; api('comments/' + b.dataset.cm, { body: body }).then(render); }; });
        $$('[data-fp]').forEach(function (b) { b.onclick = function () { api('posts/' + b.dataset.fp, { body: { flagged: false } }).then(render); }; });
        $$('[data-lh]').forEach(function (b) { b.onclick = function () { api('lounge/' + b.dataset.lh, { body: { status: 'hidden' } }).then(function () { TM.toast('숨겼어요'); render(); }); }; });
      });
      return '<div class="panel" style="background:#FFF8F1;border-color:#f4c49b"><b>확인 필요 글은 \'죽고 싶다\' 같은 표현이 들어간 글이에요.</b><p class="sub" style="margin:6px 0 0">작성자에게는 109·1577-0199 안내가 이미 보였어요. 운영자는 글을 지우기보다 공감 댓글과 함께 도움 창구를 한 번 더 안내해 주세요. 급박해 보이면 112·119 신고를 검토하세요.</p></div>' +
        panel('확인 필요 글', table(['글', '작성', ''], r[2].items.map(function (p) { return '<tr><td><a href="/community/post/?id=' + p.id + '" target="_blank"><b>' + esc(p.title || '(한 줄)') + '</b></a><br><small class="muted">' + esc(p.snippet) + '</small></td><td>' + esc(p.nickname) + '<br><small class="muted">' + dt(p.created_at) + '</small></td><td><button class="btn xs ghost" data-fp="' + p.id + '">확인 완료</button></td></tr>'; }), { empty: '확인할 글이 없어요.' })) +
        panel('확인 필요 댓글', table(['댓글', '작성', ''], r[1].items.map(function (c) { return '<tr><td><a href="/community/post/?id=' + c.post_id + '" target="_blank">' + esc(c.body) + '</a><br><small class="muted">' + esc(c.post_title || '') + '</small></td><td>' + esc(c.nickname) + '<br><small class="muted">' + dt(c.created_at) + '</small></td><td><button class="btn xs ghost" data-cm="' + c.id + '" data-k="flagged" data-v="false">확인 완료</button></td></tr>'; }), { empty: '확인할 댓글이 없어요.' })) +
        panel('신고', table(['대상', '사유', '신고자', '상태', ''], r[0].items.map(function (x) { var TT = { post: '글', comment: '댓글', letter: '편지', postit: '포스트잇' }; return '<tr><td>' + (x.post_id ? '<a href="/community/post/?id=' + x.post_id + '" target="_blank">' : '<a href="#lounge">') + (TT[x.target_type] || x.target_type) + ': ' + esc(x.target_text || '') + '</a></td><td>' + esc(x.reason) + '</td><td>' + esc(x.reporter || '') + '<br><small class="muted">' + dt(x.created_at) + '</small></td><td>' + pill(x.status, { open: '접수', resolved: '조치함', dismissed: '기각' }) + '</td><td style="white-space:nowrap">' + (x.status === 'open' ? '<button class="btn xs ghost" data-rp="' + x.id + '" data-v="resolved">조치함</button> <button class="btn xs ghost" data-rp="' + x.id + '" data-v="dismissed">기각</button>' + (x.target_type === 'comment' ? ' <button class="btn xs ghost" data-cm="' + x.target_id + '" data-k="status" data-v="hidden">댓글 숨기기</button>' : '') + (x.target_type === 'letter' || x.target_type === 'postit' ? ' <button class="btn xs ghost" data-lh="' + (x.target_type === 'letter' ? 'letters' : 'postits') + '/' + x.target_id + '">숨기기</button>' : '') : '') + '</td></tr>'; }), { empty: '접수된 신고가 없어요.' }), '글 숨기기는 게시판 관리에서 할 수 있어요.');
    });
  };
  V.forms = function () {
    var f = state.ff || (state.ff = { kind: '', status: '' });
    return api('forms?' + new URLSearchParams(f)).then(function (d) {
      setTimeout(function () {
        ['kind', 'status'].forEach(function (k) { var el = $('#ff-' + k); el.value = f[k]; el.onchange = function () { f[k] = el.value; render(); }; });
        $('#ff-csv').href = '/api/admin/forms.csv?' + new URLSearchParams(f);
        $$('[data-fs]').forEach(function (s) { s.onchange = function () { api('forms/' + s.dataset.fs, { body: { status: s.value } }).then(function () { TM.toast('상태를 바꿨어요'); }); }; });
        $$('[data-fm]').forEach(function (b) { b.onclick = function () { var it = d.items.find(function (x) { return String(x.id) === b.dataset.fm; }); var m = TM.modal('<h2>메모</h2><textarea class="inp" id="fm" style="margin:12px 0">' + esc(it.memo || '') + '</textarea><button class="btn block" id="fms">저장</button>'); m.querySelector('#fms').onclick = function () { api('forms/' + it.id, { body: { memo: m.querySelector('#fm').value } }).then(function () { m.close(); render(); }); }; }; });
      });
      var cnt = {}; d.counts.forEach(function (c) { cnt[c.kind] = (cnt[c.kind] || 0) + (c.status === 'new' ? c.n : 0); });
      return '<div class="toolbar"><select class="inp" id="ff-kind"><option value="">모든 종류</option>' + Object.keys(FK).map(function (k) { return '<option value="' + k + '">' + FK[k] + (cnt[k] ? ' (신규 ' + cnt[k] + ')' : '') + '</option>'; }).join('') + '</select><select class="inp" id="ff-status"><option value="">모든 상태</option>' + Object.keys(FS).map(function (k) { return '<option value="' + k + '">' + FS[k] + '</option>'; }).join('') + '</select><a class="btn sm ghost" id="ff-csv">엑셀(CSV) 내려받기</a></div>' +
        '<div class="panel">' + table(['접수', '종류', '보낸 사람', '내용', '상태'], d.items.map(function (x) {
          var p = x.payload, body = Object.keys(p).map(function (k) { return '<b>' + esc({ size: '인원', type: '관심', when: '시기', budget: '예산', message: '내용', role: '역할', field: '분야', career: '경력', area: '지역', link: '링크', topic: '주제', classId: '클래스', title: '클래스' }[k] || k) + '</b> ' + esc(p[k]); }).join('<br>');
          return '<tr><td>' + dt(x.created_at) + '</td><td>' + esc(FK[x.kind] || x.kind) + '</td><td><b>' + esc(x.name || '') + '</b>' + (x.org ? '<br>' + esc(x.org) : '') + (x.phone ? '<br><a href="tel:' + esc(x.phone) + '">' + esc(x.phone) + '</a>' : '') + (x.email ? '<br><a href="mailto:' + esc(x.email) + '">' + esc(x.email) + '</a>' : '') + '</td><td style="max-width:420px;font-size:13px">' + body + (x.memo ? '<br><span style="color:var(--brand)">📝 ' + esc(x.memo) + '</span>' : '') + '</td>' +
            '<td><select class="inp" data-fs="' + x.id + '" style="height:34px">' + Object.keys(FS).map(function (k) { return '<option value="' + k + '" ' + (k === x.status ? 'selected' : '') + '>' + FS[k] + '</option>'; }).join('') + '</select><button class="btn xs ghost" data-fm="' + x.id + '" style="margin-top:6px">메모</button></td></tr>';
        }), { empty: '접수된 내용이 없어요.' }) + '</div>';
    });
  };
  V.challenges = function () {
    return api('challenges').then(function (d) {
      setTimeout(function () {
        $$('[data-ct]').forEach(function (b) { b.onclick = function () { api('challenges/' + b.dataset.ct, { body: { status: b.dataset.v } }).then(render); }; });
        $('#ch-new').onclick = function () { var m = TM.modal('<h2>새 챌린지</h2><form id="chf"><div class="row2"><div class="field"><label>이름</label><input class="inp" name="title" required></div><div class="field"><label>이모지</label><input class="inp" name="emoji" value="✨"></div></div><div class="field"><label>한 줄 설명</label><input class="inp" name="summary"></div><div class="field"><label>하는 방법</label><input class="inp" name="how"></div><div class="row2"><div class="field"><label>기간(일)</label><input class="inp" name="days" type="number" value="7"></div><div class="field"><label>완주 마음씨</label><input class="inp" name="points" type="number" value="100"></div></div><button class="btn block">만들기</button></form>'); m.querySelector('#chf').onsubmit = function (e) { e.preventDefault(); var b = {}; ['title', 'emoji', 'summary', 'how', 'days', 'points'].forEach(function (k) { b[k] = e.target.elements.namedItem(k).value; }); api('challenges/new', { body: b }).then(function () { m.close(); render(); }).catch(TM.fail); }; };
      });
      return '<div class="toolbar"><button class="btn sm" id="ch-new">+ 새 챌린지</button></div><div class="panel">' + table(['챌린지', '#기간', '#완주 마음씨', '#참여', '#완주', '#완주율', '상태', ''], d.items.map(function (c) { return '<tr><td>' + esc(c.emoji + ' ' + c.title) + '<br><small class="muted">' + esc(c.summary || '') + '</small></td><td class="n">' + c.days + '일</td><td class="n">' + c.points + '</td><td class="n">' + c.joined + '</td><td class="n">' + c.done + '</td><td class="n">' + pct(c.done, c.joined) + '%</td><td>' + pill(c.status, { open: '진행', closed: '종료' }) + '</td><td>' + (c.status === 'open' ? '<button class="btn xs ghost" data-ct="' + c.id + '" data-v="closed">종료</button>' : '<button class="btn xs ghost" data-ct="' + c.id + '" data-v="open">다시 열기</button>') + '</td></tr>'; })) + '</div>';
    });
  };
  V.seo = function () {
    return api('seo').then(function (d) {
      var s = d.settings, admin = state.role === 'admin', site = d.site;
      setTimeout(function () {
        $$('[data-copy]').forEach(function (b) { b.onclick = function () { TM.copy(b.dataset.copy, '복사했어요'); }; });
        var sv = $('#seo-save'); if (sv) sv.onclick = function () {
          var b = { events: $('#seo-events').checked }; ['google', 'naver', 'bing', 'daum'].forEach(function (k) { b[k] = $('#seo-' + k).value.trim(); });
          api('seo', { body: b }).then(function () { TM.toast('저장했어요. 1분 안에 사이트에 반영돼요'); render(); }).catch(TM.fail);
        };
        $('#seo-ping').onclick = function () {
          var btn = this; btn.disabled = true; btn.textContent = '보내는 중…';
          api('seo/ping', { body: {} }).then(function (r) {
            var x = r.result || {};
            TM.toast(x.skipped ? '대표 도메인이 아직 연결되지 않아 보내지 않았어요' : x.ok ? '주소 ' + num(x.count) + '개를 검색엔진에 알렸어요' : '보내지 못했어요 (응답 ' + (x.status || '오류') + ')');
            render();
          }).catch(TM.fail);
        };
      });
      var row = function (url) { return '<code class="k">' + esc(url) + '</code> <button class="btn xs ghost" data-copy="' + esc(url) + '">복사</button>'; };
      var field = function (id, label, help, val) { return '<div class="field"><label>' + label + '</label><input class="inp" id="seo-' + id + '" value="' + esc(val) + '" placeholder="' + esc(help) + '"' + (admin ? '' : ' disabled') + '></div>'; };
      var lp = d.lastPing;
      return panel('대표 주소 ' + (d.live ? '<span class="st-pill st-active">연결됨</span>' : '<span class="st-pill st-closed">연결 전</span>'),
          '<p style="color:var(--ink2);font-size:14px;line-height:1.8">대표 주소는 ' + row(site) + ' 예요. ' + (d.live ? 'todaymind.pages.dev와 www 주소로 들어오면 대표 주소로 자동으로 옮겨 가요.' : 'Cloudflare Pages의 사용자 지정 도메인에 todaymind.life를 연결하면, 연결이 확인되는 대로 옛 주소에서 자동으로 옮겨 가요.') + '</p>') +
        panel('검색엔진 소유 확인',
          '<p style="color:var(--ink2);font-size:14px;line-height:1.8">각 검색엔진의 웹마스터 도구에서 <b>HTML 태그(메타 태그)</b> 방식을 고르고, 나온 태그를 통째로 붙여 넣어도 돼요. 저장하면 모든 페이지 머리말에 들어가요.</p>' +
          '<div class="row2">' + field('naver', '네이버 서치어드바이저', '<meta name="naver-site-verification" content="…"> 붙여 넣기', s.naver) + field('google', '구글 서치 콘솔', '<meta name="google-site-verification" content="…">', s.google) + '</div>' +
          '<div class="row2">' + field('bing', '빙 웹마스터 도구', '<meta name="msvalidate.01" content="…">', s.bing) + field('daum', '다음 웹마스터도구 PIN', '#DaumWebMasterTool:… 전체를 붙여 넣기', s.daum) + '</div>' +
          '<label class="check" style="margin:4px 0 12px"><input type="checkbox" id="seo-events"' + (s.events ? ' checked' : '') + (admin ? '' : ' disabled') + '> 클래스 일정을 구글 검색의 \'이벤트\' 정보로 내보내기 <span class="sub">실제 일정·장소·가격이 확정된 뒤에 켜 주세요</span></label>' +
          (admin ? '<button class="btn sm" id="seo-save">저장</button>' : '<p class="muted">관리자만 바꿀 수 있어요.</p>')) +
        panel('제출할 주소',
          '<table class="tbl"><tbody>' +
          '<tr><td>사이트맵 (페이지·글·명상)</td><td>' + row(site + '/sitemap.xml') + '</td></tr>' +
          '<tr><td>사이트맵 (클래스·커뮤니티)</td><td>' + row(site + '/sitemap-community.xml') + '</td></tr>' +
          '<tr><td>RSS (마음 매거진)</td><td>' + row(site + '/rss.xml') + '</td></tr>' +
          '<tr><td>robots.txt</td><td>' + row(site + '/robots.txt') + '</td></tr>' +
          '<tr><td>AI 답변용 안내 (llms.txt)</td><td>' + row(site + '/llms.txt') + '</td></tr></tbody></table>' +
          '<p class="sub" style="margin-top:10px">네이버 서치어드바이저: [요청 → 사이트맵 제출]에 사이트맵 두 개, [요청 → RSS 제출]에 RSS 주소를 넣어 주세요.</p>') +
        panel('새 글 알리기 (IndexNow)',
          '<p style="color:var(--ink2);font-size:14px;line-height:1.8">클래스를 저장하거나 공개 게시판에 글이 올라오면 빙·네이버 등 IndexNow 참여 검색엔진에 자동으로 알려요. 아래 버튼은 사이트 전체 주소를 한 번에 다시 알려요. 콘텐츠를 크게 바꾼 날 한 번 누르면 충분해요.</p>' +
          '<div class="toolbar"><button class="btn sm" id="seo-ping">전체 주소 다시 알리기</button>' + (lp ? '<span class="sub">마지막: ' + new Date(lp.at).toLocaleString('ko-KR') + ' · ' + (lp.skipped ? '도메인 연결 전이라 건너뜀' : (lp.ok ? '성공' : '실패') + ' · ' + num(lp.count) + '개') + '</span>' : '') + '</div>');
    });
  };
  V.oauth = function () {
    return api('settings').then(function (s) {
      var g = s.oauth.google, k = s.oauth.kakao, admin = state.role === 'admin';
      setTimeout(function () {
        if (!admin) return;
        $('#g-save').onclick = function () { api('settings/oauth', { body: { google: { clientId: $('#g-id').value.trim(), clientSecret: $('#g-sec').value.trim() } } }).then(function () { TM.toast('구글 로그인 설정을 저장했어요'); render(); }).catch(TM.fail); };
        $('#k-save').onclick = function () { api('settings/oauth', { body: { kakao: { restKey: $('#k-id').value.trim(), clientSecret: $('#k-sec').value.trim() } } }).then(function () { TM.toast('카카오 로그인 설정을 저장했어요'); render(); }).catch(TM.fail); };
        $$('[data-copy]').forEach(function (b) { b.onclick = function () { TM.copy(b.dataset.copy, '복사했어요'); }; });
      });
      var row = function (url) { return '<code class="k">' + esc(url) + '</code> <button class="btn xs ghost" data-copy="' + esc(url) + '">복사</button>'; };
      return panel('카카오 로그인 ' + (k.restKey ? '<span class="st-pill st-active">켜짐</span>' : '<span class="st-pill st-closed">꺼짐</span>'),
        '<ol style="color:var(--ink2);font-size:14px;line-height:1.9;padding-left:20px"><li><a href="https://developers.kakao.com" target="_blank" rel="noopener" style="text-decoration:underline">카카오 디벨로퍼스</a>에서 애플리케이션을 만들고 [앱 키]의 <b>REST API 키</b>를 복사해요.</li><li>[플랫폼 → Web]에 사이트 도메인 ' + row(s.origin) + ' 을 등록해요.</li><li>[카카오 로그인]을 켜고 Redirect URI에 ' + row(k.redirect) + ' 를 등록해요.</li><li>[동의항목]에서 닉네임(필수), 카카오계정 이메일(선택)을 설정해요.</li><li>[보안]에서 Client Secret을 켰다면 아래 칸에 함께 넣어요.</li></ol>' +
        (admin ? '<div class="row2" style="margin-top:12px"><div class="field"><label>REST API 키</label><input class="inp" id="k-id" value="' + esc(k.restKey) + '"></div><div class="field"><label>Client Secret (선택)</label><input class="inp" id="k-sec" placeholder="' + (k.secretSet ? '저장됨 ' + esc(k.secretMask) + ' · 바꿀 때만 입력' : '사용하는 경우에만') + '"></div></div><button class="btn sm" id="k-save">저장</button>' : '<p class="muted">관리자만 바꿀 수 있어요.</p>') + (k.fromEnv ? '<p class="muted" style="font-size:13px;margin-top:8px">Cloudflare 환경 변수(KAKAO_REST_KEY)가 있어서 그 값이 먼저 쓰여요.</p>' : '')) +
        panel('구글 로그인 ' + (g.clientId && g.secretSet ? '<span class="st-pill st-active">켜짐</span>' : '<span class="st-pill st-closed">꺼짐</span>'),
          '<ol style="color:var(--ink2);font-size:14px;line-height:1.9;padding-left:20px"><li><a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener" style="text-decoration:underline">Google Cloud 콘솔</a>에서 프로젝트를 만들고 [OAuth 동의 화면]을 \'외부\'로 설정해요. 앱 이름은 오늘마음, 범위는 email·profile·openid.</li><li>[사용자 인증 정보 → OAuth 클라이언트 ID]에서 유형을 \'웹 애플리케이션\'으로 만들어요.</li><li>승인된 JavaScript 원본에 ' + row(s.origin) + ', 승인된 리디렉션 URI에 ' + row(g.redirect) + ' 를 넣어요.</li><li>만들어진 클라이언트 ID와 보안 비밀번호를 아래에 넣어요. 동의 화면을 \'프로덕션\'으로 게시해야 누구나 로그인할 수 있어요.</li></ol>' +
          (admin ? '<div class="row2" style="margin-top:12px"><div class="field"><label>클라이언트 ID</label><input class="inp" id="g-id" value="' + esc(g.clientId) + '"></div><div class="field"><label>클라이언트 보안 비밀번호</label><input class="inp" id="g-sec" placeholder="' + (g.secretSet ? '저장됨 ' + esc(g.secretMask) + ' · 바꿀 때만 입력' : '') + '"></div></div><button class="btn sm" id="g-save">저장</button>' : '<p class="muted">관리자만 바꿀 수 있어요.</p>') + (g.fromEnv ? '<p class="muted" style="font-size:13px;margin-top:8px">Cloudflare 환경 변수(GOOGLE_CLIENT_ID)가 있어서 그 값이 먼저 쓰여요.</p>' : '')) +
        panel('이메일 가입', '<p style="color:var(--ink2);font-size:14px">이메일 가입은 따로 설정하지 않아도 바로 쓸 수 있어요. 비밀번호는 PBKDF2로 암호화해 저장하고, 5번 틀리면 10분 동안 잠겨요.</p>');
    });
  };
  V.data = function () {
    return api('settings').then(function (s) {
      var off = false; try { off = localStorage.getItem('tm_notrack') === '1'; } catch (e) {}
      setTimeout(function () {
        $('#nt').onchange = function () { try { if (this.checked) localStorage.setItem('tm_notrack', '1'); else localStorage.removeItem('tm_notrack'); } catch (e) {} TM.toast(this.checked ? '이 브라우저의 방문은 이제 집계하지 않아요' : '이 브라우저의 방문도 집계해요'); };
        var rb = $('#ret-s'); if (rb) rb.onclick = function () { api('settings/retention', { body: { days: +$('#ret').value } }).then(function (r) { TM.toast('저장했어요 · 오래된 기록 ' + num(r.deleted) + '건 정리'); }).catch(TM.fail); };
      });
      return panel('내 방문 제외', '<label class="check"><input type="checkbox" id="nt" ' + (off ? 'checked' : '') + '> 이 브라우저에서 보는 사이트 방문은 KPI에 넣지 않기</label><p class="sub" style="margin-top:6px">운영자가 자주 들어가는 휴대폰과 PC에서 각각 한 번씩 켜 두세요. 관리자 화면은 원래 집계하지 않아요.</p>') +
        panel('데이터 현황', '<div class="kpis"><div class="kpi"><small>방문 기록</small><b>' + num(s.data.events) + '</b><span class="d flat">' + (s.data.firstDay ? s.data.firstDay + '부터' : '아직 없음') + '</span></div><div class="kpi"><small>가입 계정</small><b>' + num(s.data.users) + '</b></div></div>' +
          (state.role === 'admin' ? '<div class="toolbar"><span>방문 기록 보관</span><input class="inp" type="number" id="ret" value="' + s.retention + '" min="30" max="1000" style="width:100px"><span>일</span><button class="btn sm ghost" id="ret-s">저장하고 정리</button></div>' : '')) +
        panel('관리자 로그인', '<p style="color:var(--ink2);font-size:14px">관리자 화면은 두 가지 방법으로 들어올 수 있어요.<br>① Cloudflare에 저장한 관리자 비밀번호(ADMIN_PASSWORD)로 로그인 ' + (s.passwordSet ? '<span class="st-pill st-active">설정됨</span>' : '<span class="st-pill st-closed">미설정</span>') + '<br>② 회원관리에서 권한이 \'관리자\'나 \'운영 스태프\'인 회원 계정으로 사이트에 로그인한 상태로 접속</p>');
    });
  };

  /* ── 명상·전시관 ── */
  var MEDN = {}; TM.data('meditations').then(function (md) { md.items.forEach(function (m) { MEDN[m.id] = m.emoji + ' ' + m.title; }); MEDN.timer = '⏱ 자유 명상 타이머'; });
  V['lounge-kpi'] = function () {
    return api('kpi/lounge?' + q()).then(function (d) {
      var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
      var starts = {}, dones = {}; d.medStarts.forEach(function (x) { starts[x.k] = x.n; }); d.medDones.forEach(function (x) { dones[x.k] = x.n; });
      var L = d.letters, P = d.pairs;
      return '<div class="kpis">' + kpi('명상 완료(회원)', sum(d.series.meditates)) + kpi('명상 시작(전체)', sum(d.medStarts.map(function (x) { return x.n; }))) + kpi('명상 완주율', pct(sum(d.medDones.map(function (x) { return x.n; })), sum(d.medStarts.map(function (x) { return x.n; }))), undefined, { unit: '%', fmt: String, def: '재생을 시작한 명상 중 끝까지 들은 비율(전체 방문자 기준)' }) + kpi('명상 일기', d.diary) +
        kpi('전시관 방문자', d.loungeVisitors) + kpi('보낸 편지', L.n) + kpi('편지 열람률', pct(L.opened, L.n), undefined, { unit: '%', fmt: String, def: '보낸 편지 중 받는 사람이 한 번이라도 연 비율. 바이럴 유입의 핵심 지표예요.' }) + kpi('편지로 온 방문자', L.viewers, undefined, { def: '편지 열람 페이지를 본 서로 다른 방문자 수' }) +
        kpi('우리 사이 생성', P.n) + kpi('우리 사이 완료율', pct(P.done, P.n), undefined, { unit: '%', fmt: String, def: '만들어진 테스트 중 상대가 답을 마친 비율' }) + kpi('비회원이 만든 테스트', P.guest) + kpi('답한 사람 중 회원', P.bjoin) +
        kpi('응원 포스트잇', d.postits.n, undefined, { note: d.postits.u + '명 · 하트 ' + d.postits.hearts }) + kpi('캡슐 뽑기', d.capsules.n, undefined, { note: d.capsules.u + '명 · 중복 ' + (d.capsules.dup || 0) }) + kpi('마음 무늬 전시', d.arts.n, undefined, { note: '하트 ' + d.arts.hearts }) + kpi('익명 글', d.anonPosts) + '</div>' +
        panel('일별 추이', lineChart(d.series.days, [{ name: '명상 완료', data: d.series.meditates }, { name: '보낸 편지', data: d.series.letters }, { name: '우리 사이 생성', data: d.series.pairs }])) +
        '<div class="cols2">' + panel('명상별 성과', table(['명상', '#시작', '#완료(회원)', '#회원 수', '#평균 들은 시간'], d.meditations.map(function (m) { return '<tr><td>' + esc(MEDN[m.k] || m.k) + '</td><td class="n">' + num(starts[m.k] || 0) + '</td><td class="n">' + num(m.n) + '</td><td class="n">' + num(m.u) + '</td><td class="n">' + secs(m.n ? m.s / m.n : 0) + '</td></tr>'; }), { empty: '아직 완료된 명상이 없어요.' }), '시작은 전체 방문자, 완료는 로그인 회원 기준이에요.') +
        panel('전시관 방별 방문자', bars(d.rooms.map(function (x) { return { l: pname(x.k), v: x.n }; }))) + '</div>' +
        panel('우리 사이 테스트 관계', bars(P.rels.map(function (x) { return { l: x.k, v: x.n }; })), '어떤 관계끼리 많이 하는지 보면 2인 클래스 기획에 참고가 돼요.');
    });
  };
  V.lounge = function () {
    var f = state.lf || (state.lf = { kind: 'postits', status: '' });
    return api('lounge?' + new URLSearchParams(f)).then(function (d) {
      setTimeout(function () {
        $$('[data-lk]').forEach(function (b) { b.onclick = function () { f.kind = b.dataset.lk; render(); }; });
        var sf = $('#lf-status'); sf.value = f.status; sf.onchange = function () { f.status = sf.value; render(); };
        $$('[data-ls]').forEach(function (b) { b.onclick = function () { api('lounge/' + f.kind + '/' + b.dataset.ls, { body: { status: b.dataset.v } }).then(function () { TM.toast('바꿨어요'); render(); }).catch(TM.fail); }; });
        var ws = $('#wall-save'); if (ws) ws.onclick = function () { api('lounge/wall', { body: { title: $('#wall-title').value, desc: $('#wall-desc').value, newTheme: $('#wall-new').checked } }).then(function () { TM.toast('응원의 벽 주제를 저장했어요'); render(); }).catch(TM.fail); };
      });
      var tabs = '<div class="toolbar"><div class="seg">' + [['postits', '응원 포스트잇'], ['letters', '마음 편지'], ['arts', '마음 무늬']].map(function (x) { return '<button class="' + (f.kind === x[0] ? 'on' : '') + '" data-lk="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><select class="inp" id="lf-status"><option value="">모든 상태</option><option value="visible">공개</option><option value="review">확인 필요</option><option value="hidden">숨김</option><option value="deleted">삭제</option></select></div>';
      var act = function (it) { return it.status === 'visible' ? '<button class="btn xs ghost" data-ls="' + it.id + '" data-v="hidden">숨기기</button>' : '<button class="btn xs ghost" data-ls="' + it.id + '" data-v="visible">공개</button>'; };
      var SP = { visible: '공개', review: '확인 필요', hidden: '숨김', deleted: '삭제' };
      var body = '';
      if (f.kind === 'postits') body = (d.wall ? panel('응원의 벽 주제', '<div class="row2"><div class="field"><label>제목</label><input class="inp" id="wall-title" value="' + esc(d.wall.title || '') + '" maxlength="40"></div><div class="field"><label>설명</label><input class="inp" id="wall-desc" value="' + esc(d.wall.desc || '') + '" maxlength="160"></div></div><label class="check"><input type="checkbox" id="wall-new"> 새 시즌으로 시작 (지금 붙은 포스트잇은 벽에서 내려가고 기록으로 남아요)</label><button class="btn sm" id="wall-save" style="margin-top:8px">저장</button>', '수능 응원, 연말 회고, 새해 다짐처럼 시즌마다 주제를 바꾸면 재방문이 늘어요.') : '') +
        '<div class="panel">' + table(['포스트잇', '작성자', '#하트', '#신고', '상태', ''], d.items.map(function (x) { return '<tr><td style="max-width:420px">' + esc(x.text) + '<br><small class="muted">' + dt(x.created_at) + ' · ' + esc(x.theme || '') + '</small></td><td>' + esc(x.nickname) + (x.anon ? ' <small class="muted">(익명)</small>' : '') + '</td><td class="n">' + x.hearts + '</td><td class="n">' + (x.reports || 0) + '</td><td>' + pill(x.status, SP) + '</td><td>' + act(x) + '</td></tr>'; })) + '</div>' +
        '<p class="muted" style="font-size:13px">\'확인 필요\'는 힘든 마음 표현이 들어갔거나 신고가 3번 이상 쌓여 자동으로 내려간 포스트잇이에요. 작성자에게는 도움 창구가 안내됐어요.</p>';
      if (f.kind === 'letters') body = '<div class="panel">' + table(['편지', '보낸 사람', '#열람', '#신고', '상태', ''], d.items.map(function (x) { return '<tr><td style="max-width:460px"><b>' + esc(x.to_name) + '에게</b> · ' + esc(x.from_name) + '<br><small class="muted">' + esc(x.message) + '</small></td><td>' + esc(x.nickname) + '<br><small class="muted">' + dt(x.created_at) + '</small></td><td class="n">' + x.opens + '</td><td class="n">' + (x.reports ? '<b style="color:#C9473F">' + x.reports + '</b>' : 0) + '</td><td>' + pill(x.status, SP) + '</td><td>' + act(x) + '</td></tr>'; })) + '</div><p class="muted" style="font-size:13px">편지는 개인적인 내용이라 신고가 들어온 경우에만 열어 보는 것을 원칙으로 해 주세요.</p>';
      if (f.kind === 'arts') body = '<div class="panel">' + table(['제목', '작가', '#하트', '상태', ''], d.items.map(function (x) { return '<tr><td>' + esc(x.title) + '<br><small class="muted">' + dt(x.created_at) + '</small></td><td>' + esc(x.nickname) + '</td><td class="n">' + x.hearts + '</td><td>' + pill(x.status, SP) + '</td><td>' + act(x) + '</td></tr>'; })) + '</div>';
      return tabs + body;
    });
  };

  /* ── 메뉴·라우팅 ── */
  var MENU = [
    ['', [['dashboard', '📊', '대시보드']]],
    ['KPI', [['goals', '🎯', '목표 달성'], ['traffic', '👥', '방문 분석'], ['pages', '📄', '페이지 조회'], ['sources', '🧭', '유입 경로'], ['members-kpi', '🌱', '회원 지표'], ['bookings-kpi', '🎟️', '예약 지표'], ['engagement', '🌤️', '참여·쉼 도구'], ['lounge-kpi', '🧘', '명상·전시관 지표'], ['community-kpi', '💬', '커뮤니티 지표'], ['glossary', '📘', 'KPI 사전']]],
    ['운영', [['bookings', '🗓️', '예약 관리'], ['classes', '🎐', '클래스 관리'], ['members', '🧑‍🤝‍🧑', '회원 관리'], ['posts', '📝', '게시판 관리'], ['lounge', '🖼️', '전시관 관리'], ['reports', '🚩', '신고·확인 필요'], ['forms', '📮', '문의·신청'], ['challenges', '🏁', '챌린지']]],
    ['설정', [['seo', '🔎', '검색 노출'], ['oauth', '🔑', '로그인 연동'], ['data', '⚙️', '데이터·내 방문 제외']]],
  ];
  var TITLES = {}; MENU.forEach(function (g) { g[1].forEach(function (m) { TITLES[m[0]] = m[2]; }); });
  var NO_RANGE = { goals: 1, glossary: 1, bookings: 1, classes: 1, members: 1, posts: 1, lounge: 1, reports: 1, forms: 1, challenges: 1, oauth: 1, data: 1, seo: 1 };
  function current() { var h = (location.hash || '#dashboard').slice(1); return V[h] ? h : 'dashboard'; }
  function render() {
    var v = current();
    $$('#menu a').forEach(function (a) { a.classList.toggle('on', a.dataset.v === v); });
    $('#page-title').textContent = TITLES[v];
    $('#range').style.visibility = NO_RANGE[v] ? 'hidden' : 'visible';
    document.title = TITLES[v] + ' · 오늘마음 관리자';
    $('#side').classList.remove('open');
    var box = $('#view'); box.innerHTML = '<div class="skel" style="height:320px"></div>';
    V[v]().then(function (html) { if (current() === v) box.innerHTML = html; }).catch(function (e) { if (e && e.code !== 'admin_required') box.innerHTML = '<div class="empty"><b>불러오지 못했어요</b>' + esc(TM.errText(e && e.code)) + '</div>'; });
  }
  function setRange(p) {
    var t = TM.today(), d = new Date(t + 'T00:00:00Z');
    if (p === 'month') { state.from = t.slice(0, 8) + '01'; state.to = t; }
    else if (p === 'lastmonth') { var a = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)), b = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0)); state.from = a.toISOString().slice(0, 10); state.to = b.toISOString().slice(0, 10); }
    else { state.to = t; state.from = new Date(Date.parse(t) - (+p - 1) * 864e5).toISOString().slice(0, 10); }
    $('#from').value = state.from; $('#to').value = state.to;
    $$('#presets button').forEach(function (b) { b.classList.toggle('on', b.dataset.p === String(p)); });
  }
  function boot(st) {
    state.role = st.role;
    $('#login').classList.add('hide'); $('#app').classList.remove('hide');
    $('#menu').innerHTML = MENU.map(function (g) { return (g[0] ? '<h6>' + g[0] + '</h6>' : '') + g[1].map(function (m) { return '<a href="#' + m[0] + '" data-v="' + m[0] + '"><span>' + m[1] + '</span>' + m[2] + '</a>'; }).join(''); }).join('');
    setRange(28);
    $$('#presets button').forEach(function (b) { b.onclick = function () { setRange(b.dataset.p); render(); }; });
    $('#from').onchange = $('#to').onchange = function () { state.from = $('#from').value; state.to = $('#to').value; $$('#presets button').forEach(function (b) { b.classList.remove('on'); }); render(); };
    $('#burger').onclick = function () { $('#side').classList.toggle('open'); };
    $('#logout').onclick = function () { api('logout', { body: {} }).then(function () { location.reload(); }); };
    window.addEventListener('hashchange', render);
    render();
  }
  function showLogin(st) {
    $('#app').classList.add('hide'); var box = $('#login'); box.classList.remove('hide');
    st = st || {};
    box.innerHTML = '<div class="card"><div style="font-size:40px">🌿</div><h1 style="font-size:24px;font-weight:800;margin:8px 0">오늘마음 관리자</h1>' +
      (st.passwordSet === false ? '<div class="notice-box warn" style="margin:12px 0">아직 관리자 비밀번호가 설정되지 않았어요. Cloudflare 대시보드 → Workers &amp; Pages → todaymind → 설정 → 변수 및 비밀에서 <b>ADMIN_PASSWORD</b>를 비밀(Secret)로 추가한 뒤 다시 배포해 주세요.</div>' : '') +
      '<form id="alf"><div class="field" style="margin-top:12px"><label>관리자 비밀번호</label><input class="inp" type="password" id="apw" autocomplete="current-password" required></div><button class="btn block">들어가기</button></form>' +
      '<p class="muted" style="font-size:13px;margin-top:14px">관리자 권한이 있는 회원 계정으로 사이트에 로그인한 상태라면 바로 들어갈 수 있어요. <a href="/login/?next=/admin/" style="text-decoration:underline">회원으로 로그인</a></p></div>';
    $('#alf').onsubmit = function (e) {
      e.preventDefault();
      TM.api('/api/admin/login', { body: { password: $('#apw').value } }).then(function () { return TM.api('/api/admin/status'); }).then(boot).catch(function (err) { TM.toast(err.code === 'wrong_password' ? '비밀번호가 맞지 않아요' : err.code === 'locked' ? '여러 번 틀려서 15분 동안 잠겼어요' : err.code === 'password_not_set' ? '관리자 비밀번호가 아직 설정되지 않았어요' : TM.errText(err.code)); });
    };
  }
  TM.api('/api/admin/status').then(function (st) { if (st.loggedIn) boot(st); else showLogin(st); }).catch(function () { showLogin({}); });
})();
