(function () {
  var $ = TM.$, esc = TM.esc;
  var KIND = { duo: '둘이 함께', oneday: '원데이', program: '4주 프로그램', open: '오픈 나이트', meetup: '모임', online: '온라인', retreat: '리트릿' };
  TM.KIND = KIND;
  var state = { kind: '', category: '', area: '', free: false, day: '' };
  var qs = new URLSearchParams(location.search);
  if (qs.get('kind')) state.kind = qs.get('kind');
  if (qs.get('category')) state.category = qs.get('category');
  var all = [];

  function chipGroup(id, key) {
    TM.$$('#' + id + ' .chip').forEach(function (b) {
      if (b.dataset.v === state[key]) { TM.$$('#' + id + ' .chip').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); }
      b.onclick = function () { TM.$$('#' + id + ' .chip').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); state[key] = b.dataset.v; render(); };
    });
  }
  chipGroup('f-kind', 'kind'); chipGroup('f-cat', 'category');
  $('#f-area').onchange = function () { state.area = this.value; render(); };
  $('#f-free').onchange = function () { state.free = this.checked; render(); };

  function days() {
    var out = [], base = Date.parse(TM.today());
    for (var i = 0; i < 21; i++) out.push(new Date(base + i * 864e5).toISOString().slice(0, 10));
    return out;
  }
  function renderDates() {
    var have = {};
    filtered(true).forEach(function (c) { c.sessions.forEach(function (s) { have[s.startsAt.slice(0, 10)] = 1; }); });
    $('#datebar').innerHTML = '<button class="' + (state.day ? '' : 'on') + '" data-d=""><small>전체</small><b>∞</b></button>' + days().map(function (d) {
      var dt = new Date(d + 'T00:00:00Z'), w = dt.getUTCDay();
      return '<button data-d="' + d + '" class="' + (state.day === d ? 'on ' : '') + (w === 0 ? 'sun ' : w === 6 ? 'sat ' : '') + (have[d] ? '' : 'none') + '"><small>' + (d === TM.today() ? '오늘' : TM.DOW[w]) + '</small><b>' + dt.getUTCDate() + '</b></button>';
    }).join('');
    TM.$$('#datebar button').forEach(function (b) { b.onclick = function () { state.day = b.dataset.d; render(); }; });
  }
  function filtered(ignoreDay) {
    return all.filter(function (c) {
      if (state.kind && c.kind !== state.kind) return false;
      if (state.category && c.category !== state.category) return false;
      if (state.area && c.area !== state.area) return false;
      if (state.free && c.price) return false;
      if (!ignoreDay && state.day && !c.sessions.some(function (s) { return s.startsAt.slice(0, 10) === state.day; })) return false;
      return true;
    });
  }
  TM.classCard = function (c, day) {
    var s = (c.sessions || []).filter(function (x) { return !day || x.startsAt.slice(0, 10) === day; })[0];
    var left = s ? s.left : null;
    return '<a class="cls" href="/classes/view/?id=' + c.id + (s ? '&s=' + s.id : '') + '" data-track="class:' + c.id + '">' +
      '<div class="cls-top c-' + esc(c.color) + '"><span class="tag">' + esc(KIND[c.kind] || '') + (c.lang === 'en' ? ' · English' : '') + '</span>' + (left != null && left <= 3 && left > 0 ? '<span class="tag warn left">' + left + (c.unit === 'team' ? '팀' : '자리') + ' 남음</span>' : '') + esc(c.emoji) + '</div>' +
      '<div class="cls-body"><div class="meta"><span>📍 ' + esc(c.area) + '</span><span>⏱ ' + (c.duration >= 120 ? (c.duration / 60) + '시간' : c.duration + '분') + '</span>' + (c.first_ok ? '<span>🌱 처음이어도 좋아요</span>' : '') + '</div>' +
      '<h3>' + esc(c.title) + '</h3><p class="sum">' + esc(c.summary) + '</p>' +
      '<div class="foot"><span class="price ' + (c.price ? '' : 'free') + '">' + TM.priceOf(c) + '</span><span class="next">' + (c.status === 'soon' ? '오픈 예정' : s ? TM.when(s.startsAt) : '일정 준비 중') + '</span></div></div></a>';
  };
  function render() {
    renderDates();
    var list = filtered();
    $('#count').textContent = list.length ? list.length + '개의 클래스·모임' : '';
    $('#list').innerHTML = list.length ? list.map(function (c) { return TM.classCard(c, state.day); }).join('') : '<div class="empty" style="grid-column:1/-1"><b>조건에 맞는 클래스가 없어요</b>다른 날짜나 지역을 골라 보세요.</div>';
  }
  TM.api('/api/classes').then(function (d) {
    all = d.items;
    var areas = []; all.forEach(function (c) { if (areas.indexOf(c.area) < 0) areas.push(c.area); });
    $('#f-area').innerHTML += areas.map(function (a) { return '<option>' + esc(a) + '</option>'; }).join('');
    render();
  }).catch(TM.fail);
})();
