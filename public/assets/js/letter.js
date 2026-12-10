(function () {
  var $ = TM.$, esc = TM.esc;
  var STARTERS = ['요즘 네 생각이 자주 났어.', '말로는 잘 못 했지만, 늘 고마웠어.', '올해 네 덕분에 웃은 날이 참 많았어.', '힘들 때 옆에 있어 줘서 고마워.', '너는 네가 생각하는 것보다 훨씬 멋진 사람이야.', '같이 보낸 시간들이 나한테는 큰 힘이었어.'];

  function bouquet(L, ids, wrap) {
    var by = {}; L.flowers.forEach(function (f) { by[f.id] = f; });
    var wc = (L.wraps.filter(function (w) { return w.id === wrap; })[0] || L.wraps[0]).color;
    var pos = [[34, 34, -14], [89, 6, 0], [144, 36, 14]];
    return '<div class="bouquet" id="bq"><div class="wrap-paper" style="background:linear-gradient(170deg,' + wc + ',#fff 120%)"></div>' +
      '<span class="bloom" style="left:16px;top:92px;font-size:46px;transition-delay:.05s">🌿</span><span class="bloom" style="left:176px;top:96px;font-size:44px;transition-delay:.1s">🍃</span>' +
      ids.map(function (id, i) { var f = by[id]; return f ? '<span class="bloom" style="left:' + pos[i][0] + 'px;top:' + pos[i][1] + 'px;rotate:' + pos[i][2] + 'deg;transition-delay:' + (0.3 + i * 0.25) + 's">' + f.e + '</span>' : ''; }).join('') +
      '<span class="ribbon">🎀</span></div>';
  }
  function strengths(L, ids) {
    var by = {}; L.flowers.forEach(function (f) { by[f.id] = f; });
    return '<div class="str-list">' + ids.map(function (id) { var f = by[id]; return f ? '<div><span>' + f.e + '</span><span><b>' + esc(f.name) + '</b> · ' + esc(f.desc) + '</span></div>' : ''; }).join('') + '</div>';
  }

  /* ── 편지 쓰기 ── */
  if ($('#l-flowers')) TM.data('lounge').then(function (L) {
    var st = { flowers: [], wrap: 'peach' };
    $('#l-flowers').innerHTML = L.flowers.map(function (f) { return '<button type="button" class="flower" data-f="' + f.id + '"><span>' + f.e + '</span>' + esc(f.name) + '<small>' + esc(f.desc) + '</small></button>'; }).join('');
    $('#l-wraps').innerHTML = L.wraps.map(function (w) { return '<button type="button" data-w="' + w.id + '" style="background:' + w.color + '" aria-label="' + w.id + '"></button>'; }).join('');
    function paint() {
      TM.$$('#l-flowers .flower').forEach(function (b) { var i = st.flowers.indexOf(b.dataset.f); b.classList.toggle('on', i >= 0); var n = b.querySelector('.n'); if (n) n.remove(); if (i >= 0) b.insertAdjacentHTML('beforeend', '<span class="n">' + (i + 1) + '</span>'); });
      TM.$$('#l-wraps button').forEach(function (b) { b.classList.toggle('on', b.dataset.w === st.wrap); });
      $('#l-cnt').textContent = st.flowers.length + ' / 3';
      var to = $('#l-to').value.trim() || '받는 사람';
      $('#l-preview').innerHTML = bouquet(L, st.flowers, st.wrap) + '<div class="paper" style="margin-top:10px;font-size:15px"><div class="to">' + esc(to) + '에게</div>' + (esc($('#l-msg').value) || '<span class="muted">편지 내용이 여기에 보여요.</span>') + '<div class="from">' + esc($('#l-from').value.trim() || (TM.user ? TM.user.nickname : '나')) + '</div></div>';
      requestAnimationFrame(function () { var bq = $('#bq'); if (bq) bq.classList.add('show'); });
      $('#l-len').textContent = $('#l-msg').value.length;
    }
    TM.$$('#l-flowers .flower').forEach(function (b) { b.onclick = function () { var i = st.flowers.indexOf(b.dataset.f); if (i >= 0) st.flowers.splice(i, 1); else if (st.flowers.length < 3) st.flowers.push(b.dataset.f); else TM.toast('꽃은 세 송이까지 고를 수 있어요'); paint(); }; });
    TM.$$('#l-wraps button').forEach(function (b) { b.onclick = function () { st.wrap = b.dataset.w; paint(); }; });
    ['#l-to', '#l-msg', '#l-from'].forEach(function (s) { $(s).addEventListener('input', paint); });
    $('#l-ex').onclick = function () { var t = STARTERS[Math.floor(Math.random() * STARTERS.length)]; $('#l-msg').value = ($('#l-msg').value ? $('#l-msg').value + '\n' : '') + t; paint(); $('#l-msg').focus(); };
    var q = new URLSearchParams(location.search); if (q.get('to')) $('#l-to').value = q.get('to').slice(0, 20);
    TM.ready.then(paint);
    $('#l-send').onclick = function () {
      TM.ready.then(function (d) {
        if (!d.user) return TM.loginPrompt('편지를 보내려면 로그인해 주세요');
        var btn = $('#l-send'); btn.disabled = true;
        TM.api('/api/lounge/letters', { body: { to: $('#l-to').value, from: $('#l-from').value, flowers: st.flowers, wrap: st.wrap, message: $('#l-msg').value } }).then(function (r) {
          btn.disabled = false; TM.track('letter_send', st.flowers.join('+'));
          var url = location.origin + '/lounge/letter/view/?k=' + r.code;
          TM.modal('<div class="center"><div style="width:90px;margin:0 auto">' + TM.mong('peach', 'wow', 'bob') + '</div><h2>꽃다발 편지가 준비됐어요</h2><p class="muted" style="margin-bottom:16px">아래 링크를 ' + esc($('#l-to').value) + '님에게 보내 주세요. 열어 보면 알림으로 알려 드릴게요.</p></div>' +
            '<div class="notice-box" style="word-break:break-all;font-size:13px">' + esc(url) + '</div><div class="row" style="margin-top:12px"><button class="btn" id="lk-share" style="flex:1">공유하기</button><button class="btn ghost" id="lk-copy" style="flex:1">링크 복사</button></div><a class="btn soft block" style="margin-top:8px" href="/lounge/capsule/">🫙 받은 기회로 마음 캡슐 뽑기</a>');
          $('#lk-share').onclick = function () { TM.share('마음 꽃다발 편지가 도착했어요', $('#l-from').value || (TM.user && TM.user.nickname) + '님이 보낸 편지예요', url); };
          $('#lk-copy').onclick = function () { TM.copy(url, '링크를 복사했어요'); };
          $('#l-to').value = ''; $('#l-msg').value = ''; st.flowers = []; paint(); mine();
        }).catch(function (e) { btn.disabled = false; TM.fail(e); });
      });
    };
    function mine() {
      TM.ready.then(function (d) {
        if (!d.user) return;
        TM.api('/api/lounge/letters').then(function (r) {
          var by = {}; L.flowers.forEach(function (f) { by[f.id] = f; });
          $('#l-mine').innerHTML = r.items.length ? r.items.slice(0, 8).map(function (x) {
            return '<div class="list-row"><span style="font-size:20px">' + x.flowers.map(function (f) { return by[f] ? by[f].e : ''; }).join('') + '</span><span><b>' + esc(x.to_name) + '</b><br><small class="muted">' + TM.ago(x.created_at) + '</small></span><span class="r">' + (x.first_open ? '<span class="tag mint">읽음 ' + x.opens + '</span>' : '<span class="tag">아직 안 읽음</span>') + '<br><button class="btn xs ghost" data-k="' + x.code + '" style="margin-top:4px">링크</button></span></div>';
          }).join('') : '<p class="muted" style="font-size:14px">아직 보낸 편지가 없어요.</p>';
          TM.$$('#l-mine [data-k]').forEach(function (b) { b.onclick = function () { TM.copy(location.origin + '/lounge/letter/view/?k=' + b.dataset.k, '링크를 복사했어요'); }; });
        }).catch(function () {});
      });
    }
    mine();
  });

  /* ── 편지 열어 보기 ── */
  if ($('#lv')) {
    var k = new URLSearchParams(location.search).get('k');
    if (!k) { $('#lv').innerHTML = '<div class="empty"><b>편지 주소가 올바르지 않아요</b><a class="btn sm" href="/lounge/letter/" style="margin-top:10px">편지 쓰러 가기</a></div>'; return; }
    Promise.all([TM.api('/api/lounge/letters/' + encodeURIComponent(k)), TM.data('lounge')]).then(function (r) {
      var l = r[0].item, L = r[1], mine = r[0].mine;
      $('#lv').innerHTML = '<div style="width:110px;margin:0 auto">' + TM.mong('peach', 'smile', 'bob') + '</div><p class="eyebrow" style="margin-top:8px">💌 마음 꽃다발 편지</p><h1 style="font-size:clamp(24px,4vw,32px);font-weight:850">' + esc(l.to) + '님에게<br>꽃다발이 도착했어요</h1><p class="muted" style="margin:8px 0 22px">' + esc(l.from) + '님이 당신의 좋은 점을 꽃으로 골랐어요.</p><button class="btn lg" id="lv-open" data-track="letter:open">열어 보기</button>' +
        (mine ? '<p class="muted" style="font-size:13px;margin-top:14px">내가 보낸 편지예요. 받는 사람이 ' + (l.opens || 0) + '번 열어 봤어요.</p>' : '');
      $('#lv-open').onclick = function () {
        TM.track('letter_open');
        $('#lv').innerHTML = bouquet(L, l.flowers, l.wrap) + strengths(L, l.flowers) +
          '<div class="paper" style="margin-top:18px;text-align:left"><div class="to">' + esc(l.to) + '에게</div>' + esc(l.message) + '<div class="from">' + esc(l.from) + '</div></div>' +
          '<div class="card" style="margin-top:18px;text-align:center"><h3>나도 누군가에게 보내 볼까요?</h3><p class="muted" style="font-size:14px;margin:6px 0 14px">답장으로 보내도 좋고, 떠오르는 다른 사람에게 보내도 좋아요.</p><div class="row" style="justify-content:center"><a class="btn" href="/lounge/letter/?to=' + encodeURIComponent(l.from) + '" data-track="letter:reply">답장 꽃다발 보내기</a><a class="btn ghost" href="/" data-track="letter:explore">오늘마음 둘러보기</a></div></div>' +
          '<p style="margin-top:16px"><button class="btn xs ghost" id="lv-report">불편한 내용이 있다면 신고하기</button></p>';
        requestAnimationFrame(function () { setTimeout(function () { $('#bq').classList.add('show'); }, 60); });
        setTimeout(TM.confetti, 700);
        $('#lv-report').onclick = function () { TM.confirm('이 편지를 운영팀에 신고할까요?', '신고').then(function (ok) { if (ok) TM.api('/api/lounge/letters/' + encodeURIComponent(k) + '/report', { body: {} }).then(function () { TM.toast('신고가 접수됐어요. 확인 후 조치할게요.'); }); }); };
      };
    }).catch(function () { $('#lv').innerHTML = '<div class="empty"><div style="width:90px;margin:0 auto">' + TM.mong('sky', 'wow') + '</div><b>편지를 찾을 수 없어요</b>주소가 바뀌었거나 삭제된 편지예요.<br><a class="btn sm" href="/lounge/" style="margin-top:10px">마음 전시관 둘러보기</a></div>'; });
  }
})();
