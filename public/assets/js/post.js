(function () {
  var $ = TM.$, esc = TM.esc;
  var id = new URLSearchParams(location.search).get('id');
  var data;
  function render() {
    var p = data.item;
    document.title = (p.title || (p.board === 'diary' ? '명상 일기' : '오늘의 한 줄')) + ' | 오늘마음';
    $('#back').href = '/community/?board=' + p.board; $('#back').textContent = '← ' + (TM.BOARDS[p.board] || '커뮤니티');
    $('#post').innerHTML = '<div class="card pad-l">' +
      '<div class="row" style="gap:6px"><span class="tag">' + esc(TM.BOARDS[p.board] || '') + '</span>' + (p.classTitle ? '<a class="tag accent" href="/classes/view/?id=' + p.classId + '">🎐 ' + esc(p.classTitle) + '</a>' : '') + '</div>' +
      (p.title ? '<h1 style="font-size:clamp(22px,3vw,30px);font-weight:800;margin:12px 0 14px">' + esc(p.title) + '</h1>' : '<div style="height:12px"></div>') +
      '<div class="row" style="justify-content:space-between">' + TM.who(p.author, '<span class="lvn">' + esc(p.author.levelName || '') + '</span>') + (p.anon && p.mine ? '<span class="tag brand">내 익명 글</span>' : '') + '<span class="muted" style="font-size:13px">' + TM.ago(p.createdAt) + (p.updatedAt && p.updatedAt - p.createdAt > 60000 ? ' · 수정됨' : '') + ' · 👀 ' + TM.num(p.views) + '</span></div>' +
      '<div class="post-body">' + esc(p.body) + '</div>' +
      '<div class="row" style="justify-content:space-between"><button class="todak big ' + (p.myTodak ? 'on' : '') + '" id="todak" data-track="post:todak"><span>🤲</span> 토닥 <b>' + p.todak + '</b></button>' +
      '<div class="row" style="gap:6px">' + (p.mine ? '<a class="btn xs ghost" href="/community/write/?id=' + p.id + '">수정</a><button class="btn xs ghost" id="del">삭제</button>' : '<button class="btn xs ghost" id="report">신고</button>') + '<button class="btn xs ghost" id="share">공유</button></div></div>' +
      (p.board === 'review' && p.classId ? '<div class="notice-box" style="margin-top:20px">이 클래스가 궁금하다면 <a href="/classes/view/?id=' + p.classId + '" style="text-decoration:underline;font-weight:700">일정 보러 가기</a></div>' : '') +
      '</div>';
    $('#todak').onclick = todak;
    if ($('#del')) $('#del').onclick = function () { TM.confirm('이 글을 삭제할까요?', '삭제').then(function (ok) { if (ok) TM.api('/api/community/posts/' + id + '/delete', { body: {} }).then(function () { location.href = '/community/?board=' + p.board; }).catch(TM.fail); }); };
    if ($('#report')) $('#report').onclick = function () { report('post', p.id); };
    $('#share').onclick = function () { TM.share(p.title || '오늘의 한 줄', (p.body || '').slice(0, 60)); };
    renderComments();
  }
  function renderComments() {
    var cs = data.comments;
    $('#comments').innerHTML = '<div class="card pad-l"><h3>댓글 ' + cs.length + '</h3>' +
      '<form id="cf" style="margin:14px 0 6px"><textarea class="inp" id="c-body" maxlength="1000" style="min-height:80px" placeholder="따뜻한 한마디를 남겨 주세요. 조언보다 공감이 먼저예요."></textarea><div class="row" style="justify-content:space-between;margin-top:8px"><span class="muted" style="font-size:12.5px">댓글 하나에 +5 마음씨</span><div class="row" style="gap:12px">' + (data.item.anonOk ? '<label class="switch"><input type="checkbox" id="c-anon"' + (data.item.anon ? ' checked' : '') + '> 이름 없이</label>' : '') + '<button class="btn sm">댓글 남기기</button></div></div></form>' +
      (cs.length ? cs.map(function (c) {
        return '<div class="cmt">' + TM.avatar(c.author, 'md') + '<div style="flex:1;min-width:0"><div class="row" style="gap:8px"><b style="font-size:14px">' + esc(c.author.nickname) + '</b>' + (c.author.isAuthor ? '<span class="anon-tag">글쓴이</span>' : '') + '<span class="muted" style="font-size:12px">' + (c.author.anon ? '' : esc(c.author.levelIcon || '') + ' ' + esc(c.author.levelName || '') + ' · ') + TM.ago(c.createdAt) + '</span>' +
          (c.mine ? '<button class="muted" style="font-size:12px;margin-left:auto" data-cdel="' + c.id + '">삭제</button>' : '<button class="muted" style="font-size:12px;margin-left:auto" data-crep="' + c.id + '">신고</button>') + '</div><div class="txt">' + esc(c.body) + '</div></div></div>';
      }).join('') : '<p class="muted" style="padding:14px 0">첫 댓글을 남겨 주세요.</p>') + '</div>';
    $('#cf').onsubmit = function (e) {
      e.preventDefault();
      TM.ready.then(function (d) {
        if (!d.user) return TM.loginPrompt('댓글을 남기려면 로그인해 주세요');
        var body = $('#c-body').value.trim(); if (!body) return;
        var b = $('#cf button'); b.disabled = true;
        TM.api('/api/community/posts/' + id + '/comments', { body: { body: body, anon: !!($('#c-anon') && $('#c-anon').checked) } }).then(function (r) { if (r.help) setTimeout(TM.helpModal, 1200); load(); }).catch(function (e) { b.disabled = false; TM.fail(e); });
      });
    };
    TM.$$('[data-cdel]').forEach(function (b) { b.onclick = function () { TM.confirm('댓글을 삭제할까요?', '삭제').then(function (ok) { if (ok) TM.api('/api/community/comments/' + b.dataset.cdel + '/delete', { body: {} }).then(load).catch(TM.fail); }); }; });
    TM.$$('[data-crep]').forEach(function (b) { b.onclick = function () { report('comment', +b.dataset.crep); }; });
  }
  function todak() {
    TM.ready.then(function (d) {
      if (!d.user) return TM.loginPrompt('토닥을 건네려면 로그인해 주세요');
      TM.api('/api/community/posts/' + id + '/todak', { body: {} }).then(function (r) {
        var b = $('#todak'); b.classList.toggle('on', r.on); b.querySelector('b').textContent = r.count;
        if (r.on) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
      }).catch(TM.fail);
    });
  }
  function report(type, tid) {
    TM.ready.then(function (d) {
      if (!d.user) return TM.loginPrompt();
      var m = TM.modal('<h2>신고하기</h2><p class="muted" style="margin-bottom:14px">운영자가 확인 후 조치할게요.</p>' + ['광고·홍보', '욕설·비하', '개인정보 노출', '포교·투자 권유', '위험해 보이는 내용', '기타'].map(function (r, i) { return '<label class="check"><input type="radio" name="rr" value="' + r + '" ' + (i ? '' : 'checked') + '> ' + r + '</label>'; }).join('') + '<button class="btn block" style="margin-top:12px" id="rs">신고하기</button>');
      m.querySelector('#rs').onclick = function () { TM.api('/api/community/report', { body: { type: type, id: tid, reason: m.querySelector('input[name=rr]:checked').value } }).then(function () { m.close(); TM.toast('신고가 접수됐어요. 고마워요.'); }).catch(TM.fail); };
    });
  }
  function load() { return TM.api('/api/community/posts/' + encodeURIComponent(id)).then(function (d) { data = d; render(); }).catch(function () { $('#post').innerHTML = '<div class="empty"><b>글을 찾을 수 없어요</b>삭제되었거나 주소가 바뀌었어요.</div>'; }); }
  if (!id) location.href = '/community/'; else load();
})();
