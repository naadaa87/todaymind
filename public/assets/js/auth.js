(function () {
  var $ = TM.$, esc = TM.esc;
  var qs = new URLSearchParams(location.search);
  var next = qs.get('next') && /^\/[^/]/.test(qs.get('next')) ? qs.get('next') : '/my/';
  var ref = (qs.get('ref') || '').toUpperCase();
  try { if (ref) localStorage.setItem('tm_ref', ref); else ref = localStorage.getItem('tm_ref') || ''; } catch (e) {}
  var OAUTH_ERR = { provider_off: '이 로그인 방식은 준비 중이에요. 이메일로 가입해 주세요.', oauth_cancel: '로그인을 취소했어요.', oauth_state: '로그인 시간이 지났어요. 다시 시도해 주세요.', oauth_fail: '로그인 중 문제가 생겼어요. 다시 시도해 주세요.', email_exists: '같은 이메일로 이미 가입한 계정이 있어요. 이메일과 비밀번호로 로그인해 주세요.', account_unavailable: '이용할 수 없는 계정이에요.' };
  function msg(text, cls) { var b = $('#auth-msg'); if (b) b.innerHTML = text ? '<div class="notice-box ' + (cls || 'warn') + '" style="margin-bottom:14px">' + esc(text) + '</div>' : ''; }
  if (qs.get('error')) msg(OAUTH_ERR[qs.get('error')] || '다시 시도해 주세요.');

  // 소셜 로그인 버튼: 설정 여부와 다음 주소
  TM.$$('[data-oauth]').forEach(function (a) { a.href = '/api/auth/' + a.dataset.oauth + '?next=' + encodeURIComponent(next) + (ref ? '&ref=' + ref : ''); });
  if (TM.$$('[data-oauth]').length) TM.api('/api/auth/providers').then(function (p) {
    TM.$$('[data-oauth]').forEach(function (a) {
      if (!p[a.dataset.oauth]) { a.classList.add('ghost'); a.style.opacity = '.55'; a.removeAttribute('href'); a.onclick = function () { TM.toast(a.dataset.oauth === 'kakao' ? '카카오 로그인은 곧 열려요. 지금은 이메일로 가입해 주세요.' : '구글 로그인은 곧 열려요. 지금은 이메일로 가입해 주세요.'); }; a.insertAdjacentHTML('beforeend', ' <small>(준비 중)</small>'); }
    });
  }).catch(function () {});
  var ts = $('#to-signup'); if (ts) ts.href = '/signup/?next=' + encodeURIComponent(next);
  var tl = $('#to-login'); if (tl) tl.href = '/login/?next=' + encodeURIComponent(next);

  // 이미 로그인했다면
  TM.ready.then(function (d) {
    if (d.user && d.user.status === 'active' && !$('#auth-complete')) location.replace(next);
    if ($('#auth-complete') && !d.user) location.replace('/login/');
    if ($('#auth-complete') && d.user && d.user.status === 'active') location.replace(next);
  });

  // 아바타 고르기
  var AV = ['🌱', '🐻', '🐰', '🦊', '🐱', '🐶', '🐼', '🐨', '🐯', '🐸', '🐧', '🦉', '🐳', '🐢', '🌻', '🍀', '🌙', '☁️', '🍵', '🎐'];
  var COLORS = ['mint', 'sky', 'peach', 'lilac', 'sun', 'sage', 'rose', 'sand'];
  var pick = { e: AV[Math.floor(Math.random() * AV.length)], c: COLORS[Math.floor(Math.random() * COLORS.length)] };
  var pk = $('#s-pick');
  if (pk) {
    pk.innerHTML = AV.map(function (e) { return '<button type="button" class="c-' + pick.c + ' ' + (e === pick.e ? 'on' : '') + '" data-e="' + e + '">' + e + '</button>'; }).join('');
    TM.$$('button', pk).forEach(function (b) { b.onclick = function () { pick.e = b.dataset.e; TM.$$('button', pk).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
  }
  var rf = $('#s-ref'); if (rf && ref) { rf.value = ref; var rn = $('#ref-note'); if (rn) rn.innerHTML = '<div class="notice-box ok" style="margin-top:14px">💌 친구의 초대로 오셨네요. 가입하면 마음씨 50을 더 드려요.</div>'; }

  // 동의
  var all = $('#s-all');
  if (all) {
    all.onchange = function () { TM.$$('.agree').forEach(function (c) { c.checked = all.checked; }); };
    TM.$$('.agree').forEach(function (c) { c.onchange = function () { all.checked = TM.$$('.agree').every(function (x) { return x.checked; }); }; });
  }
  // 닉네임 확인
  var nick = $('#s-nick') || $('#c-nick'), nt;
  if (nick) {
    if (qs.get('name') && !nick.value) nick.value = qs.get('name').replace(/[^가-힣a-zA-Z0-9_]/g, '').slice(0, 12);
    nick.oninput = function () {
      clearTimeout(nt); var v = nick.value.trim(), h = $('#nick-hint');
      if (v.length < 2) { h.textContent = ''; return; }
      nt = setTimeout(function () { TM.api('/api/auth/nickname?n=' + encodeURIComponent(v)).then(function (r) { h.className = 'hint ' + (r.ok ? 'ok' : 'err'); h.textContent = r.ok ? '좋은 이름이에요!' : TM.errText(r.error); }).catch(function () {}); }, 350);
    };
  }

  var lf = $('#lf');
  if (lf) lf.onsubmit = function (e) {
    e.preventDefault(); var b = $('#l-btn'); b.disabled = true; msg('');
    TM.api('/api/auth/login', { body: { email: $('#l-email').value.trim(), password: $('#l-pw').value } }).then(function () { location.href = next; })
      .catch(function (err) { b.disabled = false; msg(TM.errText(err.code)); });
  };
  var t0 = Date.now();
  var sf = $('#sf');
  if (sf) {
    TM.track('signup_open');
    sf.onsubmit = function (e) {
      e.preventDefault(); msg('');
      var b = $('#s-btn'); b.disabled = true;
      TM.api('/api/auth/signup', { body: { email: $('#s-email').value.trim(), password: $('#s-pw').value, nickname: nick.value.trim(), avatar: pick.e + '|' + pick.c, ref: $('#s-ref').value.trim(), age19: $('#s-age').checked, agreeTerms: $('#s-terms').checked, agreePrivacy: $('#s-priv').checked, marketing: $('#s-mkt').checked, hp: $('#hp').value, t: t0, channel: TM.channel() }, keepReward: true })
        .then(function () { try { localStorage.removeItem('tm_ref'); } catch (x) {} location.href = next === '/my/' ? '/rest/#checkin' : next; })
        .catch(function (err) { b.disabled = false; msg(TM.errText(err.code)); });
    };
  }
  var cf = $('#cf');
  if (cf) cf.onsubmit = function (e) {
    e.preventDefault(); msg('');
    var b = $('#c-btn'); b.disabled = true;
    TM.api('/api/auth/complete', { body: { nickname: nick.value.trim(), avatar: pick.e + '|' + pick.c, ref: $('#s-ref').value.trim(), age19: $('#s-age').checked, agreeTerms: $('#s-terms').checked, agreePrivacy: $('#s-priv').checked, marketing: $('#s-mkt').checked, channel: TM.channel() }, keepReward: true })
      .then(function () { try { localStorage.removeItem('tm_ref'); } catch (x) {} location.href = next === '/my/' ? '/rest/#checkin' : next; })
      .catch(function (err) { b.disabled = false; msg(TM.errText(err.code)); });
  };
})();
