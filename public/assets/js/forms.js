(function () {
  var f = TM.$('#form'); if (!f) return;
  var t0 = Date.now(), opened = false;
  var el = function (n) { return f.elements.namedItem(n); };
  var qs = new URLSearchParams(location.search);
  if (qs.get('topic') && el('topic')) { var o = [].slice.call(el('topic').options).find(function (x) { return x.text === qs.get('topic'); }); if (o) el('topic').value = o.text; }
  f.addEventListener('focusin', function () { if (!opened) { opened = true; TM.track('form_open', f.dataset.kind); } });
  TM.ready.then(function (d) { if (d.user) { if (el('email') && !el('email').value && d.user.email) el('email').value = d.user.email; } });
  f.onsubmit = function (e) {
    e.preventDefault();
    var b = f.querySelector('button:not([type=button])'); b.disabled = true;
    var data = { kind: f.dataset.kind, t: t0, channel: TM.channel() };
    [].slice.call(f.elements).forEach(function (el) { if (!el.name) return; data[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
    TM.api('/api/forms', { body: data }).then(function () {
      f.innerHTML = '<div class="center" style="padding:30px 0"><div style="font-size:52px">💌</div><h2 style="font-size:22px;font-weight:800;margin:10px 0">잘 받았어요</h2><p class="muted">확인 후 남겨 주신 연락처로 답장을 드릴게요. 고마워요.</p><a class="btn ghost" href="/" style="margin-top:18px">홈으로</a></div>';
    }).catch(function (err) { b.disabled = false; TM.$('#form-msg').innerHTML = '<div class="notice-box warn" style="margin-top:12px">' + TM.esc(TM.errText(err.code)) + '</div>'; });
  };
})();
