(function () {
  var $ = TM.$, esc = TM.esc, W = TM.WEATHER;
  var p = { w: 'partly', e: 3, tags: [], seed: 1 + Math.floor(Math.random() * 99999) };
  var sort = 'new', page = 1, L;
  var EN = ['', '바닥이에요', '조금 남았어요', '반쯤', '넉넉해요', '가득해요'];
  TM.data('lounge').then(function (data) {
    L = data;
    $('#g-w').innerHTML = Object.keys(W).map(function (k) { return '<button class="wbtn" data-w="' + k + '"><span>' + W[k][0] + '</span>' + W[k][1] + '</button>'; }).join('');
    $('#g-tags').innerHTML = L.art.tags.map(function (t) { return '<button class="chip soft" data-t="' + esc(t) + '">' + esc(t) + '</button>'; }).join('');
    TM.$$('#g-w .wbtn').forEach(function (b) { b.onclick = function () { p.w = b.dataset.w; draw(); }; });
    TM.$$('#g-tags .chip').forEach(function (b) { b.onclick = function () { var i = p.tags.indexOf(b.dataset.t); if (i >= 0) p.tags.splice(i, 1); else if (p.tags.length < 3) p.tags.push(b.dataset.t); else return TM.toast('감정은 세 개까지 고를 수 있어요'); draw(); }; });
    $('#g-e').oninput = function () { p.e = +this.value; draw(); };
    $('#g-redo').onclick = function () { p.seed = 1 + Math.floor(Math.random() * 99999); draw(); };
    $('#g-title').oninput = caption;
    // 오늘 마음 날씨가 있으면 그걸로 시작
    TM.ready.then(function (d) {
      if (d.user && d.user.status === 'active') TM.api('/api/rest/checkin').then(function (r) { if (r.item) { p.w = r.item.weather; p.e = r.item.energy || 3; $('#g-e').value = p.e; p.tags = (r.item.tags || []).filter(function (t) { return L.art.tags.indexOf(t) >= 0; }).slice(0, 3); draw(); } }).catch(function () {});
    });
    draw(); list();
  });
  function caption() { $('#g-cap').textContent = '“' + ($('#g-title').value.trim() || '오늘의 마음') + '” · ' + W[p.w][1] + ' · ' + EN[p.e] + (p.tags.length ? ' · ' + p.tags.join(', ') : ''); }
  function draw() {
    TM.$$('#g-w .wbtn').forEach(function (b) { b.classList.toggle('on', b.dataset.w === p.w); });
    TM.$$('#g-tags .chip').forEach(function (b) { b.classList.toggle('on', p.tags.indexOf(b.dataset.t) >= 0); });
    $('#g-ev').textContent = EN[p.e];
    $('#g-art').innerHTML = TM.artSVG(p, L.art.palettes); caption();
  }
  $('#g-png').onclick = function () { TM.savePng(TM.artSVG(p, L.art.palettes), 'todaymind-art.png'); TM.track('art_png'); };
  $('#g-save').onclick = function () {
    TM.ready.then(function (d) {
      if (!d.user) return TM.loginPrompt('갤러리에 걸려면 로그인해 주세요');
      $('#g-save').disabled = true;
      TM.api('/api/lounge/gallery', { body: { title: $('#g-title').value, params: p } }).then(function () {
        $('#g-save').disabled = false; TM.toast('갤러리에 걸었어요'); TM.track('art_save', p.w);
        sort = 'new'; page = 1; TM.$$('#g-sort button').forEach(function (x) { x.classList.toggle('on', x.dataset.s === 'new'); }); list();
      }).catch(function (e) { $('#g-save').disabled = false; TM.fail(e); });
    });
  };
  function list(append) {
    var q = sort === 'mine' ? 'mine=1' : 'sort=' + sort;
    TM.api('/api/lounge/gallery?' + q + '&page=' + page).then(function (d) {
      var html = d.items.map(function (a) { return TM.frame(a, L.art.palettes); }).join('');
      if (append) $('#g-list').insertAdjacentHTML('beforeend', html);
      else $('#g-list').innerHTML = html || '<div class="empty" style="grid-column:1/-1"><b>' + (sort === 'mine' ? '아직 건 작품이 없어요' : '첫 작품을 기다리고 있어요') + '</b>위에서 오늘의 마음 무늬를 만들어 걸어 보세요.</div>';
      $('#g-more').classList.toggle('hide', page * 24 >= d.total);
      TM.$$('[data-aheart]').forEach(function (b) {
        if (b._b) return; b._b = true;
        b.onclick = function () { TM.ready.then(function (u) { if (!u.user) return TM.loginPrompt('하트를 남기려면 로그인해 주세요'); TM.api('/api/lounge/gallery/' + b.dataset.aheart + '/heart', { body: {} }).then(function (r) { b.classList.toggle('on', r.on); b.querySelector('b').textContent = r.count; }).catch(TM.fail); }); };
      });
    });
  }
  TM.$$('#g-sort button').forEach(function (b) { b.onclick = function () { if (b.dataset.s === 'mine' && !TM.user) return TM.loginPrompt(); sort = b.dataset.s; page = 1; TM.$$('#g-sort button').forEach(function (x) { x.classList.toggle('on', x === b); }); list(); }; });
  $('#g-more').onclick = function () { page++; list(true); };
})();
