(function () {
  var $ = TM.$, esc = TM.esc;
  var Q = [
    ['정말 지친 금요일 저녁, 가장 끌리는 건?', [['불 끄고 이불 속에서 아무것도 안 하기', 'moon'], ['따뜻하게 씻고 좋아하는 음악 틀기', 'sound'], ['동네 한 바퀴 걷고 들어오기', 'wind'], ['친한 친구에게 전화해서 수다 떨기', 'chat']]],
    ['주말 하루가 통째로 비었다면?', [['공원이나 숲에 가서 햇빛 쬐기', 'forest'], ['집에서 그림이나 뜨개질처럼 손 쓰는 일', 'hand'], ['카페에서 친구 만나기', 'chat'], ['약속 없이 집에서 푹 쉬기', 'moon']]],
    ['스트레스를 받으면 몸이 먼저 원하는 건?', [['움직이고 싶다. 땀을 좀 흘리고 싶다', 'wind'], ['조용한 곳에 숨고 싶다', 'moon'], ['따뜻한 차나 좋은 향이 생각난다', 'sound'], ['밖에 나가 바람을 쐬고 싶다', 'forest']]],
    ['머릿속이 복잡할 때 정리하는 방법은?', [['노트에 적어 본다', 'hand'], ['누군가에게 털어놓는다', 'chat'], ['걸으면서 생각한다', 'wind'], ['생각을 멈추고 음악을 듣는다', 'sound']]],
    ['여행에서 가장 오래 기억에 남는 순간은?', [['숙소에서 혼자 보낸 조용한 아침', 'moon'], ['바다나 산을 한참 바라본 시간', 'forest'], ['그곳 사람들과 나눈 대화', 'chat'], ['직접 해 본 공예나 요리 체험', 'hand']]],
    ['나를 가장 편하게 하는 소리는?', [['빗소리나 파도 소리', 'sound'], ['아무 소리도 없는 고요', 'moon'], ['새소리와 나뭇잎 스치는 소리', 'forest'], ['친구들의 웃음소리', 'chat']]],
    ['새로운 취미를 하나 고른다면?', [['러닝이나 요가', 'wind'], ['캘리그라피나 드로잉', 'hand'], ['식물 키우기나 텃밭', 'forest'], ['싱잉볼이나 아로마', 'sound']]],
    ['휴대폰을 하루 꺼 둔다면 무엇을 할까?', [['하루 종일 걸어 다닌다', 'wind'], ['밀린 일기를 쓴다', 'hand'], ['좋아하는 사람과 얼굴 보며 시간을 보낸다', 'chat'], ['낮잠을 실컷 잔다', 'moon']]],
    ['하루 중 가장 좋아하는 시간은?', [['모두 잠든 늦은 밤', 'moon'], ['햇살 좋은 오전', 'forest'], ['퇴근 후 저녁 약속', 'chat'], ['씻고 막 누운 직후', 'sound']]],
    ['기분이 가라앉을 때 효과가 있었던 건?', [['몸을 움직이고 나니 개운했다', 'wind'], ['무언가를 완성하고 나니 뿌듯했다', 'hand'], ['볕 좋은 데 앉아 있었더니 나아졌다', 'forest'], ['따뜻한 목욕이나 마사지가 좋았다', 'sound']]],
    ["친구가 '쉬러 가자'고 하면 떠오르는 곳은?", [['조용한 북카페나 혼자 머무는 숙소', 'moon'], ['둘레길이나 수목원', 'forest'], ['공방이나 원데이 클래스', 'hand'], ['스파나 찜질방', 'sound']]],
    ["나에게 '잘 쉬었다'는 느낌은?", [['몸이 가벼워졌을 때', 'wind'], ['마음이 따뜻해졌을 때', 'chat'], ['무언가 해낸 느낌이 들 때', 'hand'], ['바깥 공기를 충분히 마셨을 때', 'forest']]],
  ];
  var CLS = { tea: '차 한 잔 명상', sound: '싱잉볼 사운드 쉼', walk: '말없이 걷기 모임', talk: '번아웃 회복 4주', writing: '나에게 쓰는 편지' };
  var TOOL = { moon: ['/rest/#sound', '소리 풍경 켜 두기'], sound: ['/rest/#sound', '빗소리·싱잉볼 소리 풍경'], wind: ['/rest/#breath', '3분 숨 고르기'], chat: ['/community/?board=line', '오늘의 한 줄 남기기'], hand: ['/rest/#card', '마음 카드 뽑고 적어 보기'], forest: ['/challenges/', '하루 20분 걷기 챌린지'] };
  var root = $('#quiz'), types, ans = [], i = 0;
  var preset = $('#test-root').dataset.preset;

  fetch('/assets/data/types.json').then(function (r) { return r.json(); }).then(function (t) {
    types = t;
    if (preset && types[preset]) showResult(preset, true);
  });
  $('#start').onclick = function () { TM.track('test_start'); ans = []; i = 0; ask(); };

  function ask() {
    var q = Q[i];
    root.innerHTML = '<div class="qprog"><span>' + (i + 1) + ' / ' + Q.length + '</span><div class="bar"><i style="width:' + (i / Q.length) * 100 + '%"></i></div>' + (i ? '<button class="btn xs ghost" id="back">이전</button>' : '') + '</div><h2>' + esc(q[0]) + '</h2><div class="opts">' +
      q[1].map(function (o, k) { return '<button class="opt" data-k="' + k + '">' + esc(o[0]) + '</button>'; }).join('') + '</div>';
    TM.$$('.opt', root).forEach(function (b) { b.onclick = function () { ans[i] = q[1][+b.dataset.k][1]; i++; if (i < Q.length) ask(); else finish(); }; });
    var bk = $('#back'); if (bk) bk.onclick = function () { i--; ask(); };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function finish() {
    var score = {}; ans.forEach(function (a, k) { score[a] = (score[a] || 0) + (k >= 9 ? 1.2 : 1); });
    var sorted = Object.keys(score).sort(function (a, b) { return score[b] - score[a]; });
    var top = sorted[0];
    TM.track('test_done', top);
    root.innerHTML = '<div class="center" style="padding:60px 0"><div style="font-size:56px;animation:spin 1.2s linear infinite;display:inline-block">🧭</div><p class="muted" style="margin-top:14px">나의 쉼을 찾는 중…</p></div>';
    setTimeout(function () {
      showResult(top, false, sorted[1]);
      TM.ready.then(function (d) { if (d.user) TM.api('/api/rest/activity', { body: { type: 'test', value: top } }).catch(function () {}); });
    }, 1200);
  }
  function showResult(key, isShared, second) {
    var t = types[key], m = types[t.match];
    var url = location.origin + '/test/r/' + key + '/';
    if (!isShared) history.replaceState(null, '', '/test/r/' + key + '/');
    root.innerHTML =
      (isShared ? '<p class="center muted" style="margin-bottom:12px">친구가 공유한 결과예요</p>' : '') +
      '<div class="result-card c-' + t.color + '"><div class="big">' + t.emoji + '</div><p style="font-weight:700;margin-top:14px">' + (isShared ? '이 사람의 쉼 유형은' : '나의 쉼 유형은') + '</p><h2>' + esc(t.name) + '</h2><p style="font-size:17px;font-weight:600">' + esc(t.short) + '</p></div>' +
      '<div class="card" style="margin-top:16px"><p class="prose">' + esc(t.desc) + '</p></div>' +
      '<div class="grid g2" style="margin-top:16px"><div class="card"><h3>이런 쉼이 잘 맞아요</h3><ul style="margin:10px 0 0;padding-left:20px;color:var(--ink2)">' + t.good.map(function (g) { return '<li style="margin:6px 0">' + esc(g) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="card"><h3>이것만 조심해요</h3><p style="margin-top:10px;color:var(--ink2)">' + esc(t.care) + '</p><p style="margin-top:14px;font-size:14px"><b>잘 맞는 짝</b> ' + m.emoji + ' ' + esc(m.name) + '<br><span class="muted">' + esc(t.matchWhy) + '</span></p></div></div>' +
      (second && types[second] && second !== key ? '<p class="center muted" style="margin-top:14px">두 번째로 가까운 유형은 ' + types[second].emoji + ' ' + esc(types[second].name) + '이에요.</p>' : '') +
      '<div class="card" style="margin-top:16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>추천 클래스</b><p class="muted" style="font-size:14px">' + esc(CLS[t.cls] || '') + '처럼 ' + esc(t.name) + '에게 잘 맞는 클래스를 모았어요.</p></div><a class="btn sm" href="/classes/?category=' + t.cls + '" data-track="test:to-class">클래스 보기</a><a class="btn sm ghost" href="' + TOOL[key][0] + '">' + esc(TOOL[key][1]) + '</a></div>' +
      '<div class="card" style="margin-top:12px"><b>어울리는 명상</b><div class="medlist" id="t-med" style="margin-top:10px"></div></div>' +
      '<div class="row" style="justify-content:center;margin-top:24px">' + (isShared ? '<a class="btn" href="/test/" data-track="test:shared-start">나도 해 보기</a>' : '<button class="btn" id="share">결과 공유하기</button><a class="btn ghost" href="/test/">다시 하기</a>') + '</div>' +
      '<div class="center" style="margin-top:20px;font-size:28px">' + Object.keys(types).map(function (k) { return '<a href="/test/r/' + k + '/" title="' + esc(types[k].name) + '" style="opacity:' + (k === key ? 1 : 0.35) + ';margin:0 4px">' + types[k].emoji + '</a>'; }).join('') + '</div>';
    var MED = { moon: ['bodyscan', 'sleep'], sound: ['letgo', 'commute'], wind: ['walk', 'wake'], chat: ['together', 'someone'], hand: ['focus', 'intention'], forest: ['walk', 'shoulder'] };
    TM.data('meditations').then(function (md) { var el = $('#t-med'); if (!el) return; el.innerHTML = (MED[key] || []).map(function (id) { var x = md.items.filter(function (i) { return i.id === id; })[0]; return x ? TM.medCard(x) : ''; }).join(''); });
    var s = $('#share'); if (s) s.onclick = function () { TM.share('나의 쉼 유형은 ' + t.name, t.emoji + ' ' + t.short + ' 나에게 맞는 쉼은 뭘까?', url); };
    if (!isShared) TM.confetti();
  }
})();
