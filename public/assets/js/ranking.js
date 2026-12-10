(function () {
  var $ = TM.$, esc = TM.esc;
  var st = { period: 'week', kind: 'points' };
  var DESC = { points: '명상, 마음 날씨, 편지, 글, 댓글, 클래스 참석으로 모은 마음씨 순위예요.', todak: '다른 사람의 글에 토닥을 가장 많이 건넨 사람들이에요.', checkin: '마음 날씨를 가장 많이 남긴 사람들이에요.', meditate: '명상을 끝까지 가장 많이 들은 사람들이에요.', story: '이름을 걸고 글과 댓글로 이야기를 가장 많이 나눈 사람들이에요. 익명 글은 세지 않아요.' };
  function seg(id, key, attr) { TM.$$('#' + id + ' button').forEach(function (b) { b.onclick = function () { TM.$$('#' + id + ' button').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); st[key] = b.dataset[attr]; load(); }; }); }
  seg('period', 'period', 'p'); seg('kind', 'kind', 'k');
  function load() {
    $('#kdesc').textContent = DESC[st.kind];
    $('#list').innerHTML = '<div class="skel" style="height:300px"></div>';
    TM.api('/api/ranking?period=' + st.period + '&kind=' + st.kind).then(function (d) {
      var unit = d.unit;
      $('#mine').innerHTML = d.me ? '<div class="mycard">' + TM.avatar(TM.user, 'md') + '<div><b>' + esc(TM.user.nickname) + '</b><br><small style="opacity:.75">' + (d.me.hidden ? '랭킹 비공개 중이에요. 나만 볼 수 있어요.' : d.me.rank ? (d.me.of ? '상위 ' + Math.max(1, Math.round((d.me.rank / d.me.of) * 100)) + '%' : '') : '아직 기록이 없어요') + '</small></div><div class="v"><b>' + (d.me.rank ? d.me.rank + '위' : '–') + '</b><small style="opacity:.75">' + TM.num(d.me.value) + unit + '</small></div></div>'
        : '<div class="notice-box">로그인하면 내 순위를 볼 수 있어요. <a href="/signup/" style="text-decoration:underline;font-weight:700">가입하고 마음씨 100 받기</a></div>';
      var top = d.items.slice(0, 3), rest = d.items.slice(3);
      $('#podium').innerHTML = top.length ? '<div class="podium">' + [top[1], top[0], top[2]].map(function (r, i) {
        if (!r) return '<div></div>';
        return '<div class="pod ' + (r.rank === 1 ? 'r1' : '') + '"><div class="medal">' + ['🥇', '🥈', '🥉'][r.rank - 1] + '</div>' + TM.avatar(r.user, 'lg') + '<b>' + esc(r.user.nickname) + '</b><small class="muted">' + esc(r.user.levelIcon + ' ' + r.user.levelName) + '</small><div class="v">' + TM.num(r.value) + unit + '</div></div>';
      }).join('') + '</div>' : '';
      $('#list').innerHTML = rest.length ? rest.map(function (r) {
        var me = TM.user && r.user.id === TM.user.id;
        return '<div class="rk ' + (me ? 'me' : '') + '"><span class="n">' + r.rank + '</span>' + TM.who(r.user, '<span class="lvn">' + esc(r.user.levelName) + '</span>') + '<span class="v">' + TM.num(r.value) + '<small class="muted" style="font-weight:600"> ' + unit + '</small></span></div>';
      }).join('') : (top.length ? '<div class="rk muted">4위부터는 아직 비어 있어요. 지금 시작하면 금방 올라갈 수 있어요.</div>' : '<div class="empty" style="border:0"><b>아직 랭킹이 비어 있어요</b>첫 번째 주인공이 되어 보세요. <a class="btn sm" href="/rest/#checkin" style="margin-top:12px">마음 날씨 남기기</a></div>');
    }).catch(TM.fail);
  }
  TM.ready.then(load);
})();
