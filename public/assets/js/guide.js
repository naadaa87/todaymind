(function () {
  var $ = TM.$, esc = TM.esc;
  var CAP = function (r) { return r.once ? '한 번' : r.perRef ? '대상마다 한 번' : r.daily ? '하루 ' + r.daily + '번' : ''; };
  TM.api('/api/guide').then(function (g) {
    TM.ready.then(function (d) {
      var u = d.user, cur = u ? u.level : 0;
      $('#levels').innerHTML = g.levels.map(function (l) { return '<div class="lvbox ' + (l.lv === cur ? 'cur' : '') + '"><div class="ic">' + l.icon + '</div><b>Lv.' + l.lv + ' ' + esc(l.name) + '</b><small>' + TM.num(l.min) + ' 마음씨부터</small><small>' + TM.num(l.members) + '명</small></div>'; }).join('');
      if (u && u.levelInfo) {
        var li = u.levelInfo;
        $('#my-level').innerHTML = '<div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + TM.avatar(u, 'md') + '<div style="flex:1;min-width:220px"><b>' + esc(u.nickname) + '님은 지금 ' + li.icon + ' ' + esc(li.name) + '</b><div class="bar" style="margin:8px 0 4px"><i style="width:' + li.pct + '%"></i></div><small class="muted">' + (li.next ? li.next.icon + ' ' + li.next.name + '까지 ' + TM.num(li.next.need) + ' 마음씨 남았어요' : '가장 높은 등급이에요. 고마워요!') + '</small></div><b style="font-size:22px">' + TM.num(u.points) + '</b></div>';
      }
    });
    var groups = {};
    var rules = g.rules.filter(function (r) { return r.pt; });
    $('#rules').innerHTML = '<tr><th>활동</th><th>마음씨</th><th>받을 수 있는 횟수</th></tr>' + rules.map(function (r) { return '<tr><td>' + esc(r.label) + '</td><td class="pt">+' + r.pt + '</td><td>' + CAP(r) + '</td></tr>'; }).join('') + '<tr><td>챌린지 완주</td><td class="pt">+80~300</td><td>챌린지마다 한 번</td></tr>';
    g.badges.forEach(function (b) { (groups[b.group] = groups[b.group] || []).push(b); });
    $('#b-count').textContent = '모두 ' + g.badges.length + '개의 뱃지가 있어요. 괄호 안 숫자는 받은 사람 수예요.';
    $('#badges').innerHTML = Object.keys(groups).map(function (k) {
      return '<h3 style="font-size:16px;font-weight:800;margin:20px 0 10px">' + esc(k) + '</h3><div class="badges">' + groups[k].map(function (b) { return '<div class="bdg"><div class="ic">' + b.icon + '</div><b>' + esc(b.name) + '</b><small>' + esc(b.desc) + '</small><small>(' + TM.num(b.owners) + '명)</small></div>'; }).join('') + '</div>';
    }).join('');
  }).catch(TM.fail);
})();
