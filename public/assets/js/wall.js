(function () {
  var $ = TM.$;
  var color = 'yellow', sort = 'new', page = 1;
  TM.data('lounge').then(function (L) {
    $('#w-colors').innerHTML = L.postitColors.map(function (c) { return '<button type="button" data-c="' + c.id + '" style="background:' + c.color + '" class="' + (c.id === color ? 'on' : '') + '" aria-label="' + c.id + '"></button>'; }).join('');
    TM.$$('#w-colors button').forEach(function (b) { b.onclick = function () { color = b.dataset.c; TM.$$('#w-colors button').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
  });
  $('#w-text').oninput = function () { $('#w-len').textContent = this.value.length; };
  function load(append) {
    TM.api('/api/lounge/wall?sort=' + sort + '&page=' + page).then(function (d) {
      $('#w-title').textContent = d.wall.title; $('#w-desc').textContent = d.wall.desc;
      $('#w-total').textContent = '포스트잇 ' + TM.num(d.total) + '장';
      var html = d.items.map(function (p) { return TM.postit(p); }).join('');
      if (append) $('#w-list').insertAdjacentHTML('beforeend', html);
      else $('#w-list').innerHTML = html || '<div class="empty" style="grid-column:1/-1"><div style="width:90px;margin:0 auto">' + TM.mong('sun', 'smile', 'bob') + '</div><b>아직 비어 있는 벽이에요</b>첫 번째 응원을 붙여 주세요.</div>';
      $('#w-more').classList.toggle('hide', page * 48 >= d.total);
      bind();
    });
  }
  function bind() {
    TM.$$('[data-heart]').forEach(function (b) {
      if (b._b) return; b._b = true;
      b.onclick = function () {
        TM.ready.then(function (d) {
          if (!d.user) return TM.loginPrompt('하트를 남기려면 로그인해 주세요');
          TM.api('/api/lounge/wall/' + b.dataset.heart + '/heart', { body: {} }).then(function (r) { b.classList.toggle('on', r.on); b.querySelector('b').textContent = r.count; }).catch(TM.fail);
        });
      };
    });
  }
  TM.$$('#w-sort button').forEach(function (b) { b.onclick = function () { sort = b.dataset.s; page = 1; TM.$$('#w-sort button').forEach(function (x) { x.classList.toggle('on', x === b); }); load(); }; });
  $('#w-more').onclick = function () { page++; load(true); };
  $('#w-send').onclick = function () {
    TM.ready.then(function (d) {
      if (!d.user) return TM.loginPrompt('응원을 남기려면 로그인해 주세요');
      var t = $('#w-text').value.trim(); if (t.length < 2) return TM.toast('응원 한마디를 적어 주세요');
      $('#w-send').disabled = true;
      TM.api('/api/lounge/wall', { body: { text: t, color: color, anon: $('#w-anon').checked } }).then(function (r) {
        $('#w-send').disabled = false; $('#w-text').value = ''; $('#w-len').textContent = '0';
        TM.track('postit_send', color);
        if (r.help) { TM.helpModal(); return; }
        page = 1; sort = 'new'; TM.$$('#w-sort button').forEach(function (x) { x.classList.toggle('on', x.dataset.s === 'new'); }); load();
      }).catch(function (e) { $('#w-send').disabled = false; TM.fail(e); });
    });
  };
  load();
})();
