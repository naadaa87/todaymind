(function () {
  var $ = TM.$, esc = TM.esc;
  var qs = new URLSearchParams(location.search);
  var editId = qs.get('id');
  var boards = [];
  TM.requireLogin().then(function (me) {
    return Promise.all([TM.api('/api/community/boards'), TM.api('/api/classes'), editId ? TM.api('/api/community/posts/' + editId) : null]).then(function (r) {
      var isStaff = me.user.role === 'admin' || me.user.role === 'staff';
      boards = r[0].items.filter(function (b) { return !b.adminOnly || isStaff; });
      $('#w-board').innerHTML = boards.map(function (b) { return '<option value="' + b.id + '">' + b.icon + ' ' + esc(b.name) + '</option>'; }).join('');
      $('#w-class').innerHTML += r[1].items.map(function (c) { return '<option value="' + c.id + '">' + esc(c.emoji + ' ' + c.title) + '</option>'; }).join('');
      if (qs.get('board')) $('#w-board').value = qs.get('board');
      if (qs.get('class')) $('#w-class').value = qs.get('class');
      if (qs.get('text')) $('#w-body').value = qs.get('text');
      if (r[2]) {
        var p = r[2].item;
        if (!p.mine) { location.href = '/community/post/?id=' + editId; return; }
        $('#w-title').textContent = '글 고치기'; $('#w-board').value = p.board; $('#w-board').disabled = true;
        $('#w-t').value = p.title || ''; $('#w-body').value = p.body; if (p.classId) $('#w-class').value = p.classId; $('#w-class').disabled = true; $('#w-anon').checked = !!p.anon;
      }
      sync();
    });
  }).catch(function () {});
  function sync() {
    var b = boards.find(function (x) { return x.id === $('#w-board').value; }) || {};
    $('#w-bdesc').textContent = b.desc || '';
    $('#w-class-f').classList.toggle('hide', b.id !== 'review');
    $('#w-title-f').classList.toggle('hide', !!b.short);
    $('#w-anon-f').classList.toggle('hide', !b.anon); $('#w-anon-hint').classList.toggle('hide', !b.anon);
    $('#w-body').maxLength = b.short ? 200 : 5000;
    $('#w-body').style.minHeight = b.short ? '110px' : '260px';
    $('#w-body').placeholder = b.id === 'diary' ? '명상을 마친 지금 마음을 남겨 보세요.' : b.short ? '오늘을 한 줄로 남겨 보세요.' : b.id === 'review' ? '어떤 시간이었는지, 무엇이 좋았는지 들려주세요.' : '';
    $('#w-n').textContent = $('#w-body').value.length;
  }
  $('#w-board').onchange = sync;
  $('#w-body').oninput = function () { $('#w-n').textContent = this.value.length; };
  $('#wf').onsubmit = function (e) {
    e.preventDefault();
    var btn = $('#w-send'); btn.disabled = true;
    var body = { board: $('#w-board').value, title: $('#w-t').value, body: $('#w-body').value, classId: $('#w-class').value, anon: $('#w-anon').checked };
    var req = editId ? TM.api('/api/community/posts/' + editId, { body: body }) : TM.api('/api/community/posts', { body: body });
    req.then(function (r) {
      var go = function () { location.href = '/community/post/?id=' + (editId || r.id); };
      if (r.help) { TM.helpModal(); setTimeout(go, 6000); } else setTimeout(go, r.reward ? 1400 : 0);
    }).catch(function (err) { btn.disabled = false; TM.fail(err); });
  };
})();
