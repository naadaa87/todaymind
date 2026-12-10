(function () {
  var $ = TM.$, esc = TM.esc;
  var COLORS = ['#FFB3C1', '#C3B6FF', '#A4E6CB', '#FFDC85', '#ACCBFF', '#FFC2A6'];
  var RN = { 1: '보통', 2: '특별', 3: '아주 특별' };
  $('#dome').innerHTML = Array.from({ length: 14 }, function (_, i) { return '<i style="left:' + (18 + (i * 37) % 190) + 'px;top:' + (70 + ((i * 53) % 130)) + 'px;background:' + COLORS[i % COLORS.length] + '"></i>'; }).join('');
  var L, state;
  function render() {
    var owned = {}; (state.owned || []).forEach(function (o) { owned[o.item] = o.count; });
    var n = Object.keys(owned).length;
    $('#dex-cnt').textContent = n + ' / ' + L.capsules.length; $('#dex-bar').style.width = (n / L.capsules.length) * 100 + '%';
    $('#dex').innerHTML = L.capsules.map(function (c) { var have = owned[c.id]; return '<div class="r' + c.r + (have ? '' : ' lock') + '" title="' + (have ? esc(c.msg) : '아직 못 만났어요') + '" data-c="' + c.id + '"><span>' + c.e + '</span>' + (have ? esc(c.name) : '???') + (have > 1 ? '<em>×' + have + '</em>' : '') + '</div>'; }).join('');
    TM.$$('#dex [data-c]').forEach(function (el) { el.onclick = function () { var c = L.capsules.filter(function (x) { return x.id === el.dataset.c; })[0]; if (owned[c.id]) show(c, false, true); }; });
    var t = state.tickets;
    if (!state.login) {
      $('#tickets').innerHTML = '<i>🎟️</i>'; $('#t-text').textContent = '로그인하면 하루 한 번 무료로 뽑을 수 있어요.'; $('#pull').textContent = '로그인하고 뽑기';
    } else {
      $('#tickets').innerHTML = Array.from({ length: 4 }, function (_, i) { return '<i class="' + (i < t.left ? 'on' : '') + '">' + (i < t.max ? '🎟️' : '·') + '</i>'; }).join('');
      $('#t-text').textContent = t.left ? '오늘 ' + t.left + '번 더 뽑을 수 있어요.' : '오늘 기회를 다 썼어요. 아래 방법으로 기회를 늘려 보세요.';
      $('#pull').disabled = !t.left; $('#pull').textContent = t.left ? '캡슐 뽑기' : '내일 또 만나요';
    }
    var w = t ? t.ways : {};
    $('#ways').innerHTML = [['🎟️', '매일 무료 1번', true, null], ['💌', '마음 편지 보내기 +1', w.letter, '/lounge/letter/'], ['🟨', '응원의 벽에 포스트잇 붙이기 +1', w.postit, '/lounge/wall/'], ['🧘', '명상 끝까지 듣기 +1', w.meditate, '/meditate/']].map(function (x) {
      return '<div><span>' + x[0] + '</span><span style="flex:1">' + x[1] + '</span>' + (x[2] && state.login ? '<span class="tag mint">오늘 완료</span>' : x[3] ? '<a class="btn xs soft" href="' + x[3] + '">하러 가기</a>' : '') + '</div>';
    }).join('');
  }
  function show(c, dup, again) {
    TM.modal('<div class="center"><div style="width:120px;height:120px;margin:0 auto 6px;border-radius:50%;display:grid;place-items:center;font-size:64px;background:' + (c.r === 3 ? 'linear-gradient(150deg,#FFF1C2,#FFE2EA)' : c.r === 2 ? 'linear-gradient(150deg,#EFECFF,#DDEBFF)' : 'var(--line2)') + '">' + c.e + '</div><span class="rar r' + c.r + '">' + RN[c.r] + '</span><h2 style="margin-top:8px">' + esc(c.name) + '</h2><p style="font-size:17px;font-weight:650;margin:6px 0 16px">' + esc(c.msg) + '</p>' +
      (dup ? '<p class="muted" style="font-size:13px;margin-bottom:12px">이미 있는 캡슐이라 마음씨 3으로 바꿔 드렸어요.</p>' : again ? '' : '<p class="muted" style="font-size:13px;margin-bottom:12px">새 캡슐이 도감에 들어갔어요!</p>') +
      '<button class="btn block" data-close>좋아요</button><button class="btn ghost block" style="margin-top:8px" id="cap-share">이 문장 공유하기</button></div>');
    $('#cap-share').onclick = function () { TM.share('오늘의 마음 캡슐', c.e + ' ' + c.name + ' — ' + c.msg, location.origin + '/lounge/capsule/'); };
  }
  function load() { return Promise.all([TM.api('/api/lounge/capsule'), TM.data('lounge')]).then(function (r) { state = r[0]; L = r[1]; render(); }); }
  $('#pull').onclick = function () {
    if (!state || !state.login) return TM.loginPrompt('로그인하고 마음 캡슐을 뽑아 보세요');
    var g = $('#gacha'), btn = $('#pull'); btn.disabled = true;
    g.classList.remove('out'); g.classList.add('spin');
    TM.api('/api/lounge/capsule/pull', { body: {} }).then(function (r) {
      var c = L.capsules.filter(function (x) { return x.id === r.item; })[0];
      $('#capout').style.background = 'linear-gradient(180deg,' + COLORS[Math.floor(Math.random() * COLORS.length)] + ' 50%,#fff 50%)';
      TM.track('capsule_pull', r.item);
      setTimeout(function () { g.classList.remove('spin'); g.classList.add('out'); }, 900);
      setTimeout(function () { if (c.r >= 2) TM.confetti(); show(c, r.dup); load(); }, 1900);
    }).catch(function (e) { g.classList.remove('spin'); btn.disabled = false; TM.fail(e); });
  };
  load();
})();
