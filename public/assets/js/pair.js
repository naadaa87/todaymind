(function () {
  var $ = TM.$, esc = TM.esc;
  var code = new URLSearchParams(location.search).get('k');
  var box = $('#pr'), L;
  var RES = {};

  function qScreen(title, sub, q, i, n, onPick, chosen) {
    box.innerHTML = '<div class="quiz"><div class="qprog"><span>' + (i + 1) + ' / ' + n + '</span><div class="bar"><i style="width:' + ((i + 1) / n) * 100 + '%"></i></div></div>' +
      '<p class="eyebrow">' + esc(title) + '</p><h2>' + esc(q.q) + '</h2>' + (sub ? '<p class="muted" style="margin:-12px 0 16px">' + esc(sub) + '</p>' : '') +
      '<div class="opts">' + q.opts.map(function (o, k) { return '<button class="opt ' + (chosen === k ? 'on' : '') + '" data-k="' + k + '">' + esc(o) + '</button>'; }).join('') + '</div>' +
      (i > 0 ? '<button class="btn xs ghost" id="q-back" style="margin-top:14px">← 이전 질문</button>' : '') + '</div>';
    TM.$$('.opt', box).forEach(function (b) { b.onclick = function () { b.classList.add('on'); setTimeout(function () { onPick(+b.dataset.k); }, 160); }; });
    var bk = $('#q-back'); if (bk) bk.onclick = function () { onPick(null, true); };
    window.scrollTo({ top: box.offsetTop - 90, behavior: 'smooth' });
  }
  function runQs(title, subFn, answers, done) {
    var i = answers.length && answers.length < L.questions.length ? answers.length : 0;
    (function step() {
      qScreen(title, subFn ? subFn(i) : '', L.questions[i], i, L.questions.length, function (k, back) {
        if (back) { i = Math.max(0, i - 1); return step(); }
        answers[i] = k; i++;
        if (i < L.questions.length) step(); else done(answers);
      }, answers[i]);
    })();
  }
  function valuesScreen(title, done) {
    var picked = [];
    box.innerHTML = '<div class="card pad-l"><p class="eyebrow">' + esc(title) + '</p><h2 style="font-size:24px;font-weight:850">요즘 나에게 가장 중요한 가치 세 가지는?</h2><p class="muted" style="margin:6px 0 16px">고민되면 지금 마음에 먼저 들어오는 걸 골라요.</p><div class="vals" id="vals">' +
      L.values.map(function (v, i) { return '<button data-i="' + i + '">' + esc(v) + '</button>'; }).join('') + '</div><button class="btn lg block" id="v-next" style="margin-top:20px" disabled>다 골랐어요</button></div>';
    TM.$$('#vals button').forEach(function (b) { b.onclick = function () { var i = +b.dataset.i, at = picked.indexOf(i); if (at >= 0) picked.splice(at, 1); else if (picked.length < 3) picked.push(i); else return TM.toast('세 개까지 고를 수 있어요'); TM.$$('#vals button').forEach(function (x) { x.classList.toggle('on', picked.indexOf(+x.dataset.i) >= 0); }); $('#v-next').disabled = picked.length !== 3; }; });
    $('#v-next').onclick = function () { done(picked.slice()); };
  }

  /* 1) 만드는 사람 */
  function startCreate() {
    $('#pr-h1').innerHTML = '우리는 서로를<br>얼마나 알까?';
    box.innerHTML = '<div class="card pad-l"><h2 style="font-size:22px;font-weight:850;margin-bottom:6px">테스트 만들기</h2><p class="muted" style="margin-bottom:18px">1분이면 끝나요. 가입하지 않아도 만들 수 있고, 로그인하면 결과가 도착했을 때 알림을 받아요.</p>' +
      '<div class="field"><label for="p-name">내 이름이나 별명</label><input class="inp" id="p-name" maxlength="12" placeholder="상대가 알아볼 수 있는 이름"></div>' +
      '<div class="field"><label>누구와 해 볼까요?</label><div class="chips" id="p-rel">' + L.rels.map(function (r, i) { return '<button class="chip soft ' + (i === 1 ? 'on' : '') + '" data-r="' + esc(r) + '">' + esc(r) + '</button>'; }).join('') + '</div></div>' +
      '<input type="text" id="p-hp" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">' +
      '<button class="btn lg block" id="p-go" data-track="pair:start">나에 대한 질문 시작하기</button>' +
      '<div class="steps" style="margin-top:22px;grid-template-columns:repeat(3,1fr)"><div class="step"><h3>내가 답하기</h3><p>나에 대한 질문 10개와 가치 세 개.</p></div><div class="step"><h3>링크 보내기</h3><p>카톡이나 DM으로 상대에게 보내요.</p></div><div class="step"><h3>결과 보기</h3><p>상대가 맞히고 답하면 결과가 나와요.</p></div></div></div>' +
      '<div id="p-mine" style="margin-top:16px"></div>';
    var rel = L.rels[1];
    TM.$$('#p-rel .chip').forEach(function (b) { b.onclick = function () { rel = b.dataset.r; TM.$$('#p-rel .chip').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    TM.ready.then(function (d) { if (d.user && !$('#p-name').value) $('#p-name').value = d.user.nickname; if (d.user) mine(); });
    $('#p-go').onclick = function () {
      var name = $('#p-name').value.trim(); if (!name) return TM.toast('이름이나 별명을 적어 주세요');
      var hp = $('#p-hp').value;
      runQs('나에 대해 답해 주세요', null, [], function (answers) {
        valuesScreen('마지막 질문', function (values) {
          box.innerHTML = '<div class="skel" style="height:200px"></div>';
          TM.api('/api/lounge/pairs', { body: { name: name, rel: rel, answers: answers, values: values, hp: hp } }).then(function (r) {
            TM.track('pair_create', rel); share(r.code, name, true);
          }).catch(function (e) { TM.fail(e); startCreate(); });
        });
      });
    };
  }
  function share(c, name, fresh) {
    var url = location.origin + '/lounge/pair/?k=' + c;
    history.replaceState(null, '', '/lounge/pair/?k=' + c);
    box.innerHTML = '<div class="card pad-l center"><div style="width:96px;margin:0 auto">' + TM.mong('mint', 'wow', 'bob') + '</div><h2 style="font-size:24px;font-weight:850;margin-top:6px">' + (fresh ? '테스트가 준비됐어요!' : '아직 답을 기다리고 있어요') + '</h2><p class="muted" style="margin:6px 0 18px">이 링크를 함께 해 볼 사람에게 보내 주세요. 상대가 답하면 ' + (TM.user ? '알림으로 알려 드려요.' : '이 페이지에서 결과를 볼 수 있어요. 주소를 꼭 저장해 두세요.') + '</p>' +
      '<div class="notice-box" style="word-break:break-all;font-size:13px">' + esc(url) + '</div><div class="row" style="margin-top:12px"><button class="btn" id="s-share" style="flex:1">공유하기</button><button class="btn ghost" id="s-copy" style="flex:1">링크 복사</button></div>' +
      '<a class="btn soft block" style="margin-top:10px" href="/lounge/">다른 방 구경하기</a></div>';
    $('#s-share').onclick = function () { TM.share('우리는 서로를 얼마나 알까?', name + '님이 보낸 우리 사이 테스트예요. 내 답을 맞혀 봐!', url); };
    $('#s-copy').onclick = function () { TM.copy(url, '링크를 복사했어요'); };
  }
  function mine() {
    TM.api('/api/lounge/pairs').then(function (r) {
      if (!r.items.length || !$('#p-mine')) return;
      $('#p-mine').innerHTML = '<div class="card"><h3 style="font-size:16px;margin-bottom:6px">내 우리 사이 테스트</h3>' + r.items.slice(0, 6).map(function (x) {
        return '<a class="list-row" href="/lounge/pair/?k=' + x.code + '"><span style="font-size:22px">' + (x.doneAt ? (RES[x.type] || {}).e || '👫' : '⏳') + '</span><span><b>' + esc(x.aName) + (x.bName ? ' & ' + esc(x.bName) : '') + '</b><br><small class="muted">' + esc(x.rel) + ' · ' + TM.ago(x.createdAt) + '</small></span><span class="r">' + (x.doneAt ? '<span class="tag mint">앎 ' + x.know + ' · 닮음 ' + x.similar + '</span>' : '<span class="tag">답 기다리는 중</span>') + '</span></a>';
      }).join('') + '</div>';
    }).catch(function () {});
  }

  /* 2) 받은 사람 */
  function startAnswer(info) {
    $('#pr-h1').innerHTML = esc(info.aName) + '님이 보낸<br>우리 사이 테스트';
    $('#pr-lead').textContent = info.aName + '님이 나에 대한 질문 10개에 답했어요. 어떻게 답했을지 맞혀 보고, 같은 질문에 내 답도 골라 주세요.';
    box.innerHTML = '<div class="card pad-l"><div class="row" style="gap:14px"><div style="width:70px">' + TM.mong('mint', 'wow', 'bob') + '</div><div><h2 style="font-size:22px;font-weight:850">' + esc(info.aName) + '님을 얼마나 알고 있나요?</h2><p class="muted">관계: ' + esc(info.rel) + ' · 2분이면 끝나요</p></div></div>' +
      '<div class="field" style="margin-top:18px"><label for="b-name">내 이름이나 별명</label><input class="inp" id="b-name" maxlength="12" placeholder="' + esc(info.aName) + '님이 알아볼 수 있게"></div>' +
      '<input type="text" id="b-hp" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">' +
      '<button class="btn lg block mint" id="b-go" data-track="pair:answer">맞히러 가기</button><p class="muted" style="font-size:12.5px;margin-top:10px">답한 내용은 두 사람만 링크로 볼 수 있어요.</p></div>';
    TM.ready.then(function (d) { if (d.user) $('#b-name').value = d.user.nickname; });
    $('#b-go').onclick = function () {
      var name = $('#b-name').value.trim(); if (!name) return TM.toast('이름이나 별명을 적어 주세요');
      var hp = $('#b-hp').value;
      runQs('1단계 · ' + info.aName + '님은 어떻게 답했을까?', function () { return info.aName + '님이라면…'; }, [], function (guess) {
        runQs('2단계 · 이번엔 나에 대해', null, [], function (answers) {
          valuesScreen('마지막 · 나의 가치', function (values) {
            box.innerHTML = '<div class="skel" style="height:240px"></div>';
            TM.api('/api/lounge/pairs/' + code, { body: { name: name, guess: guess, answers: answers, values: values, hp: hp } }).then(function (r) {
              TM.track('pair_done', r.result.type); TM.confetti(); result(r.result, false);
            }).catch(function (e) { TM.fail(e); load(); });
          });
        });
      });
    };
  }

  /* 3) 결과 */
  function result(r, mineSide) {
    var t = RES[r.type] || L.results[0];
    $('#pr-h1').innerHTML = esc(r.aName) + ' & ' + esc(r.bName); $('#pr-lead').textContent = '두 사람의 우리 사이 테스트 결과예요.';
    var V = L.values;
    var rows = L.questions.map(function (q, i) {
      var hit = r.guess[i] === r.a[i];
      return '<div class="' + (hit ? 'hit' : 'miss') + '"><b>Q' + (i + 1) + '. ' + esc(q.q) + '</b>' + esc(r.aName) + ': ' + esc(q.opts[r.a[i]]) + '<br>' + esc(r.bName) + '의 추측: ' + esc(q.opts[r.guess[i]]) + (hit ? ' ✓' : '') + '<br><span class="muted">' + esc(r.bName) + '의 답: ' + esc(q.opts[r.b[i]]) + (r.b[i] === r.a[i] ? ' · 둘이 같아요' : '') + '</span></div>';
    }).join('');
    var miss = L.questions.map(function (q, i) { return r.guess[i] !== r.a[i] ? q.q : null; }).filter(Boolean).slice(0, 3);
    box.innerHTML = '<div class="result-card" style="background:linear-gradient(150deg,#E9FAF3,#EEF0FF 60%,#FFF0F4)"><div class="big">' + t.e + '</div><h2>' + esc(t.name) + '</h2><p style="font-size:16.5px;color:var(--ink2);max-width:460px;margin:0 auto">' + esc(t.desc) + '</p></div>' +
      '<div class="gauges"><div class="gauge"><small>앎 지수</small><b style="color:var(--brand)">' + r.know + '</b><small>' + esc(r.bName) + '님이 ' + esc(r.aName) + '님을 맞힌 정도</small></div><div class="gauge"><small>닮음 지수</small><b style="color:var(--ok)">' + r.similar + '</b><small>두 사람의 답이 같은 정도</small></div></div>' +
      '<div class="card"><h3 style="font-size:16px">두 사람의 가치</h3><div class="row" style="margin-top:10px;align-items:flex-start;gap:20px"><div><small class="muted">' + esc(r.aName) + '</small><div class="vals" style="margin-top:4px">' + r.aValues.map(function (i) { return '<button class="' + (r.common.indexOf(i) >= 0 ? 'on' : '') + '">' + esc(V[i]) + '</button>'; }).join('') + '</div></div><div><small class="muted">' + esc(r.bName) + '</small><div class="vals" style="margin-top:4px">' + r.bValues.map(function (i) { return '<button class="' + (r.common.indexOf(i) >= 0 ? 'on' : '') + '">' + esc(V[i]) + '</button>'; }).join('') + '</div></div></div>' +
      '<p class="muted" style="font-size:14px;margin-top:10px">' + (r.common.length ? '둘 다 고른 가치: <b style="color:var(--ink)">' + r.common.map(function (i) { return V[i]; }).join(', ') + '</b>' : '겹치는 가치가 없어요. 왜 그걸 골랐는지 서로 물어보세요.') + '</p></div>' +
      (miss.length ? '<div class="card" style="margin-top:12px;background:var(--brand-tt)"><h3 style="font-size:16px">이 질문으로 이야기 나눠 보세요</h3><ul style="margin:8px 0 0;padding-left:18px;color:var(--ink2);font-size:14.5px;line-height:1.9">' + miss.map(function (q) { return '<li>' + esc(q) + ' — 왜 그렇게 골랐어?</li>'; }).join('') + '</ul></div>' : '') +
      '<h3 style="font-size:17px;font-weight:800;margin:22px 0 10px">질문별로 보기</h3><div class="cmp">' + rows + '</div>' +
      '<div class="row" style="margin-top:20px"><button class="btn" id="r-save" style="flex:1">결과 카드 저장</button><button class="btn ghost" id="r-share" style="flex:1">결과 공유</button></div>' +
      '<a class="btn soft block" style="margin-top:8px" href="/lounge/pair/" id="r-again">이번엔 내가 테스트 만들기</a>' +
      '<a class="banner" href="/classes/?kind=duo" style="margin-top:16px;background:linear-gradient(120deg,#FFF1F4,#F1ECFF)" data-track="pair:duo-class"><div><span class="eyebrow">오프라인</span><h2 style="font-size:20px">둘이 함께 쉬러 가 볼까요?</h2><p>둘이 듣는 사운드 쉼, 우리 사이 대화 살롱.</p></div><span class="btn sm">2인 클래스 보기</span></a>';
    $('#r-save').onclick = function () { TM.cardPng({ eyebrow: '우리 사이 테스트', emoji: t.e, title: t.name, sub: r.aName + ' & ' + r.bName, lines: ['앎 지수 ' + r.know + ' · 닮음 지수 ' + r.similar, r.common.length ? '함께 고른 가치 · ' + r.common.map(function (i) { return V[i]; }).join(', ') : '서로 다른 가치를 골랐어요'], bg: ['#E9FAF3', '#EEF0FF', '#FFF0F4'], file: 'todaymind-pair.png' }); };
    $('#r-share').onclick = function () { TM.share('우리 사이 테스트 결과', r.aName + ' & ' + r.bName + ' · ' + t.name + ' (앎 ' + r.know + ', 닮음 ' + r.similar + ')', location.href); };
    $('#r-again').onclick = function (e) { e.preventDefault(); history.replaceState(null, '', '/lounge/pair/'); code = null; startCreate(); };
  }

  function load() {
    TM.data('lounge').then(function (data) {
      L = data; L.results.forEach(function (r) { RES[r.id] = r; });
      if (!code) return startCreate();
      TM.api('/api/lounge/pairs/' + encodeURIComponent(code)).then(function (d) {
        if (d.status === 'done') return result(d.result, d.mine);
        if (d.mine) return share(code, d.aName, false);
        TM.ready.then(function () { startAnswer(d); });
      }).catch(function () { box.innerHTML = '<div class="empty"><b>테스트를 찾을 수 없어요</b>주소를 다시 확인해 주세요.<br><a class="btn sm" href="/lounge/pair/" style="margin-top:10px">새 테스트 만들기</a></div>'; });
    });
  }
  load();
})();
