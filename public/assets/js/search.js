(function () {
  var $ = TM.$, esc = TM.esc;
  var HINTS = ['잠이 안 올 때', '불안할 때', '호흡법', '번아웃', '바디스캔', '감사 일기', '커플 테스트', '싱잉볼', '출근길 명상'];
  $('#shint').innerHTML = HINTS.map(function (h) { return '<a class="chip" href="/search/?q=' + encodeURIComponent(h) + '">' + esc(h) + '</a>'; }).join('');
  var q = (new URLSearchParams(location.search).get('q') || '').trim();
  $('#sq').value = q;
  if (!q) { $('#sq').focus(); return; }
  function norm(s) { return (s || '').toLowerCase().replace(/\s+/g, ''); }
  TM.data('search').then(function (items) {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean), whole = norm(q);
    var res = items.map(function (it) {
      var t = norm(it.t), k = norm(it.k), d = norm(it.d), x = norm(it.x), sc = 0;
      if (t.indexOf(whole) >= 0) sc += 12;
      if (k.indexOf(whole) >= 0) sc += 8;
      if (d.indexOf(whole) >= 0) sc += 5;
      if (x.indexOf(whole) >= 0) sc += 3;
      words.forEach(function (w) { w = norm(w); if (w.length < 1) return; if (t.indexOf(w) >= 0) sc += 4; if (k.indexOf(w) >= 0) sc += 3; if (d.indexOf(w) >= 0) sc += 2; if (x.indexOf(w) >= 0) sc += 1; });
      return { it: it, sc: sc };
    }).filter(function (r) { return r.sc > 0; }).sort(function (a, b) { return b.sc - a.sc; });
    var seen = {};
    res = res.filter(function (r) { var key = r.it.u + '|' + r.it.t; if (seen[key]) return false; seen[key] = 1; return true; }).slice(0, 30);
    $('#scount').textContent = res.length ? '‘' + q + '’ 검색 결과 ' + res.length + '개' : '';
    $('#sres').innerHTML = res.length ? res.map(function (r) {
      return '<a class="sitem" href="' + esc(r.it.u) + '"><span class="cat">' + esc(r.it.c) + '</span><h3>' + esc(r.it.t) + '</h3><p>' + esc(r.it.d) + '</p></a>';
    }).join('') : '<div class="empty"><div data-mong="sky" data-mood="wow" style="width:90px;margin:0 auto"></div><b>‘' + esc(q) + '’에 맞는 결과가 없어요</b>다른 말로 검색하거나 <a href="/magazine/" style="text-decoration:underline">마음 매거진</a>을 둘러보세요.</div>';
    TM.$$('#sres [data-mong]').forEach(function (el) { el.innerHTML = TM.mong(el.getAttribute('data-mong'), el.getAttribute('data-mood') || 'smile', 'bob'); });
    TM.track && TM.track('search', q.slice(0, 40));
  });
})();
