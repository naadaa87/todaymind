(function () {
  var $ = TM.$, esc = TM.esc;
  var qs = new URLSearchParams(location.search);
  var st = { board: qs.get('board') || '', sort: qs.get('sort') || 'new', q: qs.get('q') || '', page: +qs.get('page') || 1, cls: qs.get('class') || '' };
  var boards = [];
  var SHORT = { line: 1, diary: 1 };

  function url() {
    var p = new URLSearchParams();
    if (st.board) p.set('board', st.board); if (st.sort !== 'new') p.set('sort', st.sort); if (st.q) p.set('q', st.q); if (st.page > 1) p.set('page', st.page); if (st.cls) p.set('class', st.cls);
    history.replaceState(null, '', '/community/' + (p.toString() ? '?' + p : ''));
  }
  function header() {
    $('#boards').innerHTML = '<button class="chip ' + (st.board ? '' : 'on') + '" data-b="">전체</button>' + boards.map(function (b) { return '<button class="chip ' + (st.board === b.id ? 'on' : '') + '" data-b="' + b.id + '">' + b.icon + ' ' + esc(b.name) + '</button>'; }).join('');
    TM.$$('#boards .chip').forEach(function (c) { c.onclick = function () { st.board = c.dataset.b; st.page = 1; st.cls = ''; load(); }; });
    var b = boards.find(function (x) { return x.id === st.board; });
    $('#board-title').textContent = b ? b.icon + ' ' + b.name : '함께 쉬어 가는 이야기';
    $('#board-desc').textContent = b ? b.desc : '조언보다 먼저 들어 주기. 마음에 닿는 글에는 토닥을 건네 주세요.';
    $('#write-btn').href = '/community/write/' + (st.board && st.board !== 'notice' ? '?board=' + st.board : '');
    $('#write-btn').classList.toggle('hide', st.board === 'notice');
    $('#line-composer').classList.toggle('hide', !SHORT[st.board]);
    $('#lc-text').placeholder = st.board === 'diary' ? '명상을 마친 지금 마음을 남겨 보세요. (200자까지)' : '오늘을 한 줄로 남겨 보세요. (200자까지)';
    TM.$$('#sort button').forEach(function (x) { x.classList.toggle('on', x.dataset.s === st.sort); });
    $('#q').value = st.q;
  }
  function row(p, pin) {
    return '<a class="prow ' + (pin ? 'pin' : '') + '" href="/community/post/?id=' + p.id + '"><div class="row" style="gap:6px">' + (pin ? '<span class="tag brand">📌 공지</span>' : '<span class="tag">' + esc(TM.BOARDS[p.board] || '') + '</span>') + (p.classTitle ? '<span class="tag accent">' + esc(p.classTitle) + '</span>' : '') + '</div>' +
      '<h3>' + esc(p.title || p.snippet) + (p.comments ? ' <span style="color:var(--brand);font-size:14px">[' + p.comments + ']</span>' : '') + '</h3>' + (p.title && !pin ? '<p class="snip">' + esc(p.snippet) + '</p>' : '') +
      '<div class="foot">' + TM.who(p.author) + '<span>' + TM.ago(p.createdAt) + '</span><span>🤲 ' + p.todak + '</span><span>👀 ' + TM.num(p.views) + '</span></div></a>';
  }
  function lineCard(p) {
    return '<div class="line"><a href="/community/post/?id=' + p.id + '">' + (p.board === 'diary' && st.board !== 'diary' ? '<span class="tag brand" style="margin-bottom:8px">🧘 명상 일기</span>' : '') + '<p>' + esc(p.snippet) + '</p></a><div class="foot">' + TM.who(p.author, '<span class="lvn">' + TM.ago(p.createdAt) + '</span>') +
      '<button class="todak ' + (p.myTodak ? 'on' : '') + '" data-todak="' + p.id + '"><span>🤲</span> <b>' + p.todak + '</b></button></div></div>';
  }
  function load() {
    header(); url();
    $('#list').innerHTML = '<div class="skel" style="height:300px"></div>';
    var p = new URLSearchParams({ sort: st.sort, page: st.page, size: SHORT[st.board] ? 24 : 15 });
    if (st.board) p.set('board', st.board); if (st.q) p.set('q', st.q); if (st.cls) p.set('class', st.cls);
    TM.api('/api/community/posts?' + p).then(function (d) {
      if (SHORT[st.board]) $('#list').innerHTML = d.items.length ? '<div class="lines">' + d.items.map(lineCard).join('') + '</div>' : '<div class="empty"><div style="width:90px;margin:0 auto">' + TM.mong('sun', 'smile', 'bob') + '</div><b>' + (st.board === 'diary' ? '첫 명상 일기를 남겨 주세요' : '첫 번째 한 줄을 남겨 주세요') + '</b>' + (st.board === 'diary' ? '명상을 마친 뒤의 마음을 한 줄로 적어 보세요.' : '오늘 하루를 한 문장으로 적어 보세요.') + '</div>';
      else $('#list').innerHTML = (d.items.length || d.pinned.length) ? '<div class="plist">' + d.pinned.map(function (x) { return row(x, true); }).join('') + d.items.map(function (x) { return row(x); }).join('') + '</div>'
        : '<div class="empty"><b>' + (st.q ? '검색 결과가 없어요' : '아직 글이 없어요') + '</b>' + (st.q ? '다른 말로 찾아보세요.' : '첫 이야기를 들려주시면 마음씨 20을 드려요.') + '</div>';
      var pages = Math.ceil(d.total / d.size);
      $('#pager').innerHTML = pages > 1 ? Array.from({ length: Math.min(pages, 10) }, function (_, i) { var n = Math.max(1, Math.min(st.page - 4, pages - 9)) + i; return '<button class="' + (n === st.page ? 'on' : '') + '" data-p="' + n + '">' + n + '</button>'; }).join('') : '';
      TM.$$('#pager button').forEach(function (b) { b.onclick = function () { st.page = +b.dataset.p; load(); scrollTo(0, 0); }; });
      TM.$$('[data-todak]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); todak(b); }; });
    }).catch(TM.fail);
  }
  function todak(b) {
    TM.ready.then(function (d) {
      if (!d.user) return TM.loginPrompt('토닥을 건네려면 로그인해 주세요');
      TM.api('/api/community/posts/' + b.dataset.todak + '/todak', { body: {} }).then(function (r) {
        b.classList.toggle('on', r.on); b.querySelector('b').textContent = r.count; if (r.on) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
      }).catch(TM.fail);
    });
  }
  TM.$$('#sort button').forEach(function (b) { b.onclick = function () { st.sort = b.dataset.s; st.page = 1; load(); }; });
  $('#search').onsubmit = function (e) { e.preventDefault(); st.q = $('#q').value.trim(); st.page = 1; TM.track('search', 'community'); load(); };

  var lc = $('#lc-text');
  lc.oninput = function () { $('#lc-n').textContent = lc.value.length; };
  $('#lc-send').onclick = function () {
    TM.ready.then(function (d) {
      if (!d.user) return TM.loginPrompt('한 줄을 남기려면 로그인해 주세요');
      var t = lc.value.trim(); if (t.length < 2) return TM.toast('두 글자 이상 적어 주세요');
      $('#lc-send').disabled = true;
      TM.api('/api/community/posts', { body: { board: st.board === 'diary' ? 'diary' : 'line', body: t, anon: $('#lc-anon').checked } }).then(function (r) { lc.value = ''; $('#lc-n').textContent = 0; $('#lc-send').disabled = false; if (r.help) setTimeout(TM.helpModal, 1200); st.sort = 'new'; st.page = 1; load(); })
        .catch(function (e) { $('#lc-send').disabled = false; TM.fail(e); });
    });
  };
  TM.ready.then(function (d) { $('#lc-av').innerHTML = TM.avatar(d.user || {}, 'md'); });

  TM.api('/api/community/boards').then(function (d) { boards = d.items.filter(function (b) { return b.id !== 'notice'; }).concat(d.items.filter(function (b) { return b.id === 'notice'; })); load(); }).catch(TM.fail);
})();
