/* 오늘마음 공용 스크립트: API, 로그인 상태, 보상 연출, 모달, 방문 기록 */
(function () {
  'use strict';
  var TM = (window.TM = {});
  var $ = (TM.$ = function (s, el) { return (el || document).querySelector(s); });
  TM.$$ = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };
  var esc = (TM.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); });

  var ERR = {
    login_required: '로그인이 필요해요.', need_complete: '가입 마무리가 필요해요.', email_invalid: '이메일 주소를 확인해 주세요.',
    password_weak: '비밀번호는 영문과 숫자를 섞어 8자 이상으로 정해 주세요.', nickname_length: '닉네임은 2~12자로 정해 주세요.',
    nickname_chars: '닉네임은 한글, 영문, 숫자, 밑줄(_)만 쓸 수 있어요.', nickname_reserved: '쓸 수 없는 닉네임이에요.',
    nickname_taken: '이미 누가 쓰고 있는 닉네임이에요.', email_taken: '이미 가입된 이메일이에요. 로그인해 주세요.',
    agree_required: '필수 항목에 동의해 주세요.', login_failed: '이메일 또는 비밀번호가 맞지 않아요.',
    locked: '여러 번 틀려서 잠시 잠겼어요. 10분 뒤에 다시 해 주세요.', account_unavailable: '이용할 수 없는 계정이에요.',
    sold_out: '아쉽지만 자리가 다 찼어요.', session_closed: '신청할 수 없는 회차예요.', already_booked: '이미 신청한 회차예요.',
    name_required: '이름을 적어 주세요.', phone_required: '연락처를 확인해 주세요.', too_many: '오늘은 더 이상 할 수 없어요. 내일 다시 해 주세요.',
    too_fast: '조금만 천천히 해 주세요.', title_required: '제목을 적어 주세요.', body_required: '내용을 적어 주세요.',
    class_required: '후기를 남길 클래스를 골라 주세요.', own_post: '내 글에는 토닥할 수 없어요.', already_today: '오늘은 이미 인증했어요.',
    not_joined: '먼저 챌린지에 참여해 주세요.', too_many_challenges: '챌린지는 동시에 4개까지 할 수 있어요.',
    contact_required: '연락처나 이메일을 적어 주세요.', wrong_password: '현재 비밀번호가 맞지 않아요.', confirm_required: '확인 문구를 정확히 입력해 주세요.',
    weather_required: '오늘의 마음 날씨를 골라 주세요.', cannot_cancel: '취소할 수 없는 예약이에요.', already_started: '이미 시작한 회차는 취소할 수 없어요.',
    server_error: '잠시 문제가 생겼어요. 조금 뒤에 다시 시도해 주세요.', network: '인터넷 연결을 확인해 주세요.', forbidden: '권한이 없어요.',
    flowers_required: '마음 꽃을 세 송이 골라 주세요.', message_required: '편지 내용을 적어 주세요.', to_required: '받는 사람 이름을 적어 주세요.',
    no_ticket: '오늘 뽑기 기회를 다 썼어요. 편지를 보내거나 응원을 남기면 기회가 생겨요.', text_required: '내용을 적어 주세요.',
    answers_required: '모든 질문에 답해 주세요.', values_required: '가치를 세 개 골라 주세요.', already_done: '이미 답이 도착한 테스트예요.',
    not_found: '찾을 수 없어요. 주소를 다시 확인해 주세요.', too_short: '조금 더 해야 기록돼요.', own_item: '내가 남긴 것에는 하트를 줄 수 없어요.',
    title_long: '제목이 너무 길어요.', review_hidden: '확인 후 공개될 예정이에요.',
  };
  TM.errText = function (code) { return ERR[code] || '처리하지 못했어요. 다시 시도해 주세요.'; };

  TM.api = function (path, opt) {
    opt = opt || {};
    var init = { method: opt.method || (opt.body ? 'POST' : 'GET'), credentials: 'same-origin', headers: {} };
    if (opt.body) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
    return fetch(path, init).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'server_error' }; }).then(function (d) {
        if (!r.ok || d.ok === false) {
          var e = new Error(d.error || 'server_error'); e.code = d.error || 'server_error'; e.status = r.status; e.data = d;
          if (e.code === 'need_complete') location.href = '/signup/complete/?next=' + encodeURIComponent(location.pathname + location.search);
          throw e;
        }
        if (d.reward) { if (opt.keepReward) { try { sessionStorage.setItem('tm_reward', JSON.stringify(d.reward)); } catch (x) {} } else TM.reward(d.reward); }
        return d;
      });
    }, function () { var e = new Error('network'); e.code = 'network'; throw e; });
  };
  TM.fail = function (e) {
    if (e && e.code === 'login_required') return TM.loginPrompt();
    TM.toast(TM.errText(e && e.code));
  };

  /* 날짜·숫자 */
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  TM.kstNow = function () { return new Date(Date.now() + 9 * 3600e3); };
  TM.today = function () { return TM.kstNow().toISOString().slice(0, 10); };
  TM.when = function (iso) { // 'YYYY-MM-DDTHH:MM' (KST)
    if (!iso) return '';
    var d = new Date(iso.slice(0, 10) + 'T00:00:00Z');
    var t = TM.today(), tm = new Date(Date.parse(t) + 864e5).toISOString().slice(0, 10);
    var label = iso.slice(0, 10) === t ? '오늘' : iso.slice(0, 10) === tm ? '내일' : (d.getUTCMonth() + 1) + '.' + d.getUTCDate();
    return label + '(' + DOW[d.getUTCDay()] + ') ' + iso.slice(11, 16);
  };
  TM.dateLong = function (iso) { var d = new Date(iso.slice(0, 10) + 'T00:00:00Z'); return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일 (' + DOW[d.getUTCDay()] + ') ' + iso.slice(11, 16); };
  TM.ago = function (ts) {
    var s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return '방금'; if (s < 3600) return Math.floor(s / 60) + '분 전'; if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    if (s < 604800) return Math.floor(s / 86400) + '일 전';
    var d = new Date(ts + 9 * 3600e3); return (d.getUTCMonth() + 1) + '.' + d.getUTCDate();
  };
  TM.won = function (n) { return n ? Number(n).toLocaleString('ko-KR') + '원' : '무료'; };
  TM.num = function (n) { return Number(n || 0).toLocaleString('ko-KR'); };
  TM.DOW = DOW;

  /* 마스코트 몽글이 (오늘마음 자체 캐릭터) */
  var MONG = { lilac: ['#F6F3FF', '#C3B6FF'], mint: ['#F1FFF9', '#A4E6CB'], peach: ['#FFF6F0', '#FFC2A6'], sky: ['#F1F7FF', '#ACCBFF'], sun: ['#FFFCEC', '#FFDC85'], rose: ['#FFF4F7', '#FFB6C9'], sage: ['#F5FBF1', '#BEE2AC'], sand: ['#FFFAF3', '#EBD3B0'] };
  var mongN = 0;
  TM.mong = function (color, mood, cls) {
    var c = MONG[color] || MONG.lilac, id = 'mg' + (++mongN), ink = '#2B2742';
    var eyes = mood === 'calm' || mood === 'sleep'
      ? '<path d="M40 67q6 5 12 0M68 67q6 5 12 0" stroke="' + ink + '" stroke-width="2.8" fill="none" stroke-linecap="round"/>'
      : mood === 'wow'
        ? '<ellipse cx="46" cy="64" rx="5.4" ry="6.6" fill="' + ink + '"/><ellipse cx="74" cy="64" rx="5.4" ry="6.6" fill="' + ink + '"/><circle cx="48" cy="61.5" r="1.8" fill="#fff"/><circle cx="76" cy="61.5" r="1.8" fill="#fff"/>'
        : '<ellipse cx="46" cy="65" rx="4.3" ry="5.2" fill="' + ink + '"/><ellipse cx="74" cy="65" rx="4.3" ry="5.2" fill="' + ink + '"/><circle cx="47.6" cy="63.2" r="1.4" fill="#fff"/><circle cx="75.6" cy="63.2" r="1.4" fill="#fff"/>';
    var mouth = mood === 'wow' ? '<ellipse cx="60" cy="79" rx="4" ry="4.6" fill="' + ink + '"/>' : mood === 'sleep' ? '<path d="M56 78q4 2 8 0" stroke="' + ink + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>' : '<path d="M54 76q6 6 12 0" stroke="' + ink + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    return '<svg class="mong ' + (cls || '') + '" viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="' + id + '" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></radialGradient></defs>' +
      '<ellipse cx="60" cy="112" rx="32" ry="5" fill="#2B2742" opacity=".07"/>' +
      '<path d="M60 24c25 0 45 18 45 44 0 25-20 40-45 40S15 93 15 68c0-26 20-44 45-44z" fill="url(#' + id + ')"/>' +
      '<path d="M60 24c-.5-7 2.5-12.5 8-15.5" stroke="#6DC89B" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M67 9c5-4.5 12.5-3.8 15 .6-4.6 4.4-11 5-15-.6z" fill="#8FDCB2"/><path d="M60 23c-4-4-10-4-12.5-.6 3.6 3.4 8.8 3.8 12.5.6z" fill="#A7E6C4"/>' +
      '<ellipse cx="42" cy="42" rx="11" ry="6" fill="#fff" opacity=".6" transform="rotate(-28 42 42)"/>' + eyes +
      '<ellipse cx="34" cy="76" rx="6.4" ry="3.8" fill="#FF8FA7" opacity=".42"/><ellipse cx="86" cy="76" rx="6.4" ry="3.8" fill="#FF8FA7" opacity=".42"/>' + mouth + '</svg>';
  };
  var dataCache = {};
  TM.data = function (name) {
    if (!dataCache[name]) dataCache[name] = fetch('/assets/data/' + name + '.json?v=' + (window.TM_VER || '1')).then(function (r) { return r.json(); });
    return dataCache[name];
  };

  /* 명상 공용 */
  TM.SLOTS = { morning: ['아침', '☀️', '하루를 여는'], day: ['낮', '🌤️', '잠깐 쉬어 가는'], night: ['밤', '🌙', '하루를 닫는'] };
  TM.slotNow = function () { var h = TM.kstNow().getUTCHours(); return h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 19 ? 'day' : 'night'; };
  TM.medPicks = function (items) {
    var t = TM.today(), doy = Math.floor((Date.parse(t) - Date.parse(t.slice(0, 4) + '-01-01')) / 864e5), out = {};
    ['morning', 'day', 'night'].forEach(function (s, i) { var pool = items.filter(function (m) { return m.slot === s; }); out[s] = pool[(doy + i * 2) % pool.length]; });
    return out;
  };
  TM.medCard = function (m, done) {
    return '<a class="med" href="/meditate/play/?id=' + m.id + '" data-track="med:' + m.id + '"><span class="em c-' + esc(m.color) + '">' + esc(m.emoji) + '</span><span style="min-width:0"><h4>' + esc(m.title) + '</h4><span class="meta">' + m.min + '분 · ' + esc(m.themes.join(' · ')) + '</span>' + (done ? '<br><span class="done">✓ 들었어요</span>' : '') + '</span></a>';
  };
  TM.slotCard = function (slot, m, isNow) {
    var S = TM.SLOTS[slot];
    return '<a class="medslot slot-' + slot + '" href="/meditate/play/?id=' + m.id + '" data-track="med-slot:' + slot + '"><span class="when">' + S[1] + ' ' + S[2] + ' ' + S[0] + ' 명상' + (isNow ? '<span class="now">지금</span>' : '') + '</span><span class="em">' + esc(m.emoji) + '</span><h3>' + esc(m.title) + '</h3><span class="meta">' + m.min + '분 · ' + esc(m.desc) + '</span><span class="play">▶</span></a>';
  };
  TM.MOOD_MED = { sunny: ['someone', 'intention'], partly: ['reset', 'worth'], fog: ['focus', 'shoulder'], cloudy: ['worth', 'kind'], rain: ['letgo', 'anxiety'], storm: ['anxiety', 'anger'] };

  /* 아바타 */
  TM.avatar = function (u, size) {
    u = u || {};
    var a = u.avatar || { emoji: '🌱', color: 'mint' };
    return '<span class="av ' + (size || '') + ' c-' + esc(a.color) + '">' + esc(a.emoji) + (u.levelIcon ? '<i class="lv" title="' + esc(u.levelName || '') + '">' + esc(u.levelIcon) + '</i>' : '') + '</span>';
  };
  TM.who = function (u, extra) {
    u = u || {};
    if (u.anon) return '<span class="who">' + TM.avatar(u, 'sm') + '<b>' + esc(u.nickname) + '</b>' + (u.isAuthor ? '<span class="anon-tag">글쓴이</span>' : '') + '</span>';
    return '<span class="who">' + TM.avatar(u, 'sm') + '<b>' + esc(u.nickname || '회원') + '</b>' + (u.role === 'admin' || u.role === 'staff' ? '<span class="staff">운영</span>' : u.role === 'leader' ? '<span class="staff" style="background:#F0B429">진행자</span>' : '') + (extra || '') + '</span>';
  };

  /* 토스트·모달 */
  TM.toast = function (msg, cls) {
    var box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    var t = document.createElement('div'); t.className = 'toast ' + (cls || ''); t.textContent = msg; box.appendChild(t);
    setTimeout(function () { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 400); }, 2600);
  };
  TM.modal = function (html, opt) {
    opt = opt || {};
    var bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal ' + (opt.wide ? 'wide' : '') + '" role="dialog" aria-modal="true"><button class="x" aria-label="닫기">×</button>' + html + '</div>';
    document.body.appendChild(bg); document.body.style.overflow = 'hidden';
    var closed = false;
    var onKey = function (e) { if (e.key === 'Escape' && bg === TM.$$('.modal-bg').pop()) close(); };
    var close = function () { if (closed) return; closed = true; document.removeEventListener('keydown', onKey); bg.remove(); if (!$('.modal-bg')) document.body.style.overflow = ''; if (opt.onClose) opt.onClose(); };
    bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('.x') || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    var m = bg.querySelector('.modal'); m.close = close;
    var f = m.querySelector('input,textarea,select,button:not(.x)'); if (f && opt.focus !== false) setTimeout(function () { f.focus(); }, 50);
    return m;
  };
  TM.confirm = function (msg, okText) {
    return new Promise(function (res) {
      var m = TM.modal('<h2>' + esc(msg) + '</h2><div class="row" style="justify-content:flex-end;margin-top:20px"><button class="btn ghost sm" data-close>취소</button><button class="btn sm" data-ok>' + esc(okText || '확인') + '</button></div>', { onClose: function () { res(false); } });
      m.querySelector('[data-ok]').onclick = function () { res(true); m.close(); };
    });
  };
  TM.loginPrompt = function (msg) {
    var next = encodeURIComponent(location.pathname + location.search + location.hash);
    TM.modal('<div class="center"><div style="width:92px;margin:0 auto 6px">' + TM.mong('lilac', 'smile', 'bob') + '</div><h2>' + esc(msg || '로그인하고 함께해요') + '</h2><p class="muted" style="margin:6px 0 20px">가입하면 바로 마음씨 100을 드려요. 활동할수록 등급이 자라요.</p>' +
      '<div style="display:flex;flex-direction:column;gap:8px"><a class="btn kakao block" href="/api/auth/kakao?next=' + next + '">카카오로 시작하기</a><a class="btn google block" href="/api/auth/google?next=' + next + '">구글로 시작하기</a><a class="btn block" href="/signup/?next=' + next + '">이메일로 가입하기</a><a class="btn ghost block" href="/login/?next=' + next + '">이미 회원이에요</a></div></div>');
  };

  /* 보상 연출: +마음씨, 등급 업, 뱃지 */
  function confetti() {
    var box = document.createElement('div'); box.className = 'confetti';
    var colors = ['#8B7CFF', '#FF8FA3', '#FFD36E', '#7FD8B4', '#9CC3FF', '#FFB38A'];
    for (var i = 0; i < 70; i++) {
      var p = document.createElement('i');
      p.style.left = Math.random() * 100 + 'vw'; p.style.background = colors[i % colors.length];
      p.style.animationDuration = 1.6 + Math.random() * 1.8 + 's'; p.style.animationDelay = Math.random() * 0.4 + 's';
      box.appendChild(p);
    }
    document.body.appendChild(box); setTimeout(function () { box.remove(); }, 4000);
  }
  TM.confetti = confetti;
  var queue = [], showing = false;
  function nextCelebrate() {
    if (showing || !queue.length) return;
    if ($('.modal-bg')) { setTimeout(nextCelebrate, 400); return; }
    showing = true;
    var c = queue.shift();
    confetti();
    TM.modal('<div class="celebrate"><div class="big">' + esc(c.icon) + '</div><h2>' + esc(c.title) + '</h2><p class="muted" style="margin-bottom:20px">' + esc(c.desc) + '</p><button class="btn block" data-close>' + esc(c.btn || '좋아요') + '</button>' + (c.link ? '<a class="btn ghost block" style="margin-top:8px" href="' + c.link + '">' + esc(c.linkText) + '</a>' : '') + '</div>', { onClose: function () { showing = false; setTimeout(nextCelebrate, 250); } });
  }
  TM.reward = function (r) {
    if (!r) return;
    if (r.points) {
      TM.toast('+' + r.points + ' 마음씨 · ' + r.items.map(function (i) { return i.label; }).join(', '), 'pts');
      var el = $('.hd-pts'); if (el) {
        var rect = el.getBoundingClientRect(); var f = document.createElement('div'); f.className = 'fly'; f.textContent = '+' + r.points;
        f.style.left = rect.left + 20 + 'px'; f.style.top = rect.top + 10 + 'px'; document.body.appendChild(f); setTimeout(function () { f.remove(); }, 1300);
      }
      if (TM.user) { TM.user.points += r.points; renderPts(); }
    }
    if (r.levelUp) queue.push({ icon: r.levelUp.icon, title: r.levelUp.name + ' 등급이 되었어요!', desc: '꾸준히 쉬어 온 시간이 쌓였어요. 다음 등급까지 천천히 함께 가요.', link: '/guide/', linkText: '등급 안내 보기' });
    (r.badges || []).forEach(function (b) { queue.push({ icon: b.icon, title: "'" + b.name + "' 뱃지를 받았어요", desc: b.desc, link: '/my/#badges', linkText: '내 뱃지 보기' }); });
    if (r.levelUp && TM.user) { TM.user.levelIcon = r.levelUp.icon; TM.user.level = r.levelUp.lv; }
    setTimeout(nextCelebrate, r.points ? 600 : 0);
  };

  /* 방문 기록 */
  var NOTRACK = false;
  try { NOTRACK = localStorage.getItem('tm_notrack') === '1' || navigator.doNotTrack === '1'; } catch (e) {}
  function rid() { return (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, '').slice(0, 24); }
  var vid, sid, newVisitor = false, landing = false;
  try {
    vid = localStorage.getItem('tm_vid'); if (!vid) { vid = rid(); localStorage.setItem('tm_vid', vid); newVisitor = true; }
    var ss = JSON.parse(sessionStorage.getItem('tm_sid') || 'null');
    if (!ss || Date.now() - ss.t > 30 * 60e3) { ss = { id: rid(), t: Date.now() }; landing = true; }
    ss.t = Date.now(); sessionStorage.setItem('tm_sid', JSON.stringify(ss)); sid = ss.id;
  } catch (e) { vid = vid || rid(); sid = sid || rid(); }
  var qs = new URLSearchParams(location.search);
  function channelGuess() {
    var s = (qs.get('utm_source') || '').toLowerCase(), m = (qs.get('utm_medium') || '').toLowerCase(), h = '';
    try { h = document.referrer ? new URL(document.referrer).host : ''; } catch (e) {}
    if (h === location.host) h = '';
    if (s) { if (/kakao/.test(s)) return 'kakao'; if (/insta|ig/.test(s)) return 'instagram'; if (/naver/.test(s)) return /cpc/.test(m) ? 'paid' : 'naver'; if (/google/.test(s)) return /cpc/.test(m) ? 'paid' : 'google'; return /cpc|paid|ad/.test(m) ? 'paid' : 'campaign'; }
    if (!h) return 'direct'; if (/google\./.test(h)) return 'google'; if (/naver/.test(h)) return 'naver'; if (/daum|kakao/.test(h)) return 'kakao'; if (/instagram/.test(h)) return 'instagram';
    if (/facebook|threads|twitter|x\.com|t\.co|youtube|tiktok/.test(h)) return 'social'; return 'referral';
  }
  try { if (landing && !localStorage.getItem('tm_ch')) localStorage.setItem('tm_ch', channelGuess()); if (landing) sessionStorage.setItem('tm_sch', channelGuess()); } catch (e) {}
  TM.channel = function () { try { return sessionStorage.getItem('tm_sch') || localStorage.getItem('tm_ch') || 'direct'; } catch (e) { return 'direct'; } };
  TM.track = function (type, label, value, extra) {
    if (NOTRACK) return;
    var b = { type: type, path: location.pathname, vid: vid, sid: sid, label: label || null, value: value == null ? null : value, lang: (navigator.language || '').slice(0, 5) };
    if (extra) for (var k in extra) b[k] = extra[k];
    var body = JSON.stringify(b);
    if (type === 'leave' && navigator.sendBeacon) { navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' })); return; }
    fetch('/api/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, keepalive: true, credentials: 'same-origin' }).catch(function () {});
  };
  var engaged = 0, lastTick = Date.now(), maxScroll = 0, sentLeave = false;
  function tick() { if (document.visibilityState === 'visible') engaged += (Date.now() - lastTick) / 1000; lastTick = Date.now(); }
  if (!/^\/admin/.test(location.pathname)) {
    TM.track('pageview', null, null, { ref: document.referrer || null, landing: landing ? 1 : 0, newVisitor: newVisitor ? 1 : 0,
      utm_source: qs.get('utm_source'), utm_medium: qs.get('utm_medium'), utm_campaign: qs.get('utm_campaign') });
    var pinged = 0;
    setInterval(function () { tick(); var d = Math.floor(engaged - pinged); if (d >= 15 && document.visibilityState === 'visible') { pinged += d; TM.track('ping', null, d); } }, 15000);
    document.addEventListener('visibilitychange', function () { tick(); if (document.visibilityState === 'hidden') leave(); else lastTick = Date.now(); });
    window.addEventListener('pagehide', leave);
    window.addEventListener('scroll', function () { var h = document.documentElement; var p = Math.round(((h.scrollTop + innerHeight) / h.scrollHeight) * 100); if (p > maxScroll) maxScroll = p; }, { passive: true });
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-track]'); if (a) TM.track('click', a.getAttribute('data-track'));
      var o = e.target.closest('a[href^="http"]'); if (o && o.host !== location.host) TM.track('outbound', o.host);
    });
  }
  function leave() { if (sentLeave) return; sentLeave = true; tick(); TM.track('leave', null, Math.round(engaged), { scroll: maxScroll }); setTimeout(function () { sentLeave = false; }, 3000); }

  /* 헤더: 로그인 상태, 알림, 메뉴 */
  function renderPts() { var p = $('.hd-pts b'); if (p && TM.user) p.textContent = TM.num(TM.user.points); }
  function renderHeader(d) {
    var box = $('#hd-user'); if (!box) return;
    var u = d && d.user;
    if (!u) {
      box.innerHTML = '<a class="btn ghost sm" href="/login/?next=' + encodeURIComponent(location.pathname + location.search) + '" data-track="hd:login">로그인</a><a class="btn sm" href="/signup/" data-track="hd:signup">가입하기</a>';
      return;
    }
    if (u.status === 'pending') { box.innerHTML = '<a class="btn sm" href="/signup/complete/">가입 마무리</a>'; return; }
    box.innerHTML = '<a class="hd-pts" href="/my/#points" title="내 마음씨">' + esc(u.levelIcon) + ' <b>' + TM.num(u.points) + '</b></a>' +
      '<div style="position:relative"><button class="icon-btn" id="bell" aria-label="알림"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>' + (d.unread ? '<span class="dot">' + (d.unread > 9 ? '9+' : d.unread) + '</span>' : '') + '</button></div>' +
      '<div style="position:relative"><button id="me-btn" aria-label="내 메뉴">' + TM.avatar(u, 'sm') + '</button></div>';
    $('#bell').onclick = function (e) { e.stopPropagation(); openNotifs(this.parentNode); };
    $('#me-btn').onclick = function (e) { e.stopPropagation(); openMe(this.parentNode, u); };
  }
  function closePops() { TM.$$('.menu-pop').forEach(function (p) { p.remove(); }); }
  document.addEventListener('click', function (e) { if (!e.target.closest('.menu-pop')) closePops(); });
  function openNotifs(host) {
    closePops();
    var pop = document.createElement('div'); pop.className = 'menu-pop'; pop.innerHTML = '<div class="mp-head">알림</div><div class="skel" style="min-height:80px"></div>'; host.appendChild(pop);
    TM.api('/api/me/notifications').then(function (d) {
      pop.innerHTML = '<div class="mp-head">알림 <button class="btn xs ghost" id="readall" style="width:auto">모두 읽음</button></div>' + (d.items.length ? d.items.map(function (n) {
        return '<a href="' + esc(n.link || '#') + '" class="' + (n.is_read ? '' : 'unread') + '"><span>' + esc(n.text) + '<small>' + TM.ago(n.created_at) + '</small></span></a>';
      }).join('') : '<p class="muted" style="padding:12px">아직 알림이 없어요.</p>');
      var b = pop.querySelector('#readall'); if (b) b.onclick = function (e) { e.stopPropagation(); TM.api('/api/me/notifications/read', { body: {} }).then(function () { var dt = $('#bell .dot'); if (dt) dt.remove(); TM.$$('.unread', pop).forEach(function (x) { x.classList.remove('unread'); }); }); };
      if (d.items.some(function (n) { return !n.is_read; })) setTimeout(function () { TM.api('/api/me/notifications/read', { body: {} }).then(function () { var dt = $('#bell .dot'); if (dt) dt.remove(); }); }, 1500);
    });
  }
  function openMe(host, u) {
    closePops();
    var pop = document.createElement('div'); pop.className = 'menu-pop'; pop.style.width = '250px';
    pop.innerHTML = '<div class="mp-head"><span class="who">' + TM.avatar(u, 'md') + '<span><b style="display:block">' + esc(u.nickname) + '</b><small>' + esc(u.levelIcon + ' ' + u.levelName) + ' · ' + TM.num(u.points) + ' 마음씨</small></span></span></div>' +
      '<a href="/my/">🏠 마이페이지</a><a href="/my/#report">📊 이달의 마음 리포트</a><a href="/my/#checkins">🌤️ 마음 날씨 기록</a><a href="/my/#badges">🏅 내 뱃지</a><a href="/lounge/capsule/">🫙 캡슐 도감</a><a href="/my/#lounge">💌 보낸 편지·테스트</a><a href="/my/#bookings">🎟️ 예약 내역</a>' +
      (u.role === 'admin' || u.role === 'staff' ? '<a href="/admin/">🛠️ 관리자</a>' : '') + '<a href="/my/#settings">⚙️ 설정</a><button id="logout">↩️ 로그아웃</button>';
    host.appendChild(pop);
    pop.querySelector('#logout').onclick = function () { TM.api('/api/auth/logout', { body: {} }).then(function () { location.href = '/'; }); };
  }

  TM.ready = new Promise(function (res) { TM._res = res; });
  function loadMe() {
    return TM.api('/api/me').then(function (d) { TM.user = d.user; TM.meData = d; renderHeader(d); TM._res(d); return d; })
      .catch(function () { TM.user = null; renderHeader(null); TM._res({ user: null }); });
  }
  TM.requireLogin = function () {
    return TM.ready.then(function (d) {
      if (!d.user) { location.href = '/login/?next=' + encodeURIComponent(location.pathname + location.search + location.hash); throw new Error('login'); }
      if (d.user.status === 'pending') { location.href = '/signup/complete/'; throw new Error('pending'); }
      return d;
    });
  };

  document.addEventListener('DOMContentLoaded', function () {
    var bg = $('#burger'); if (bg) bg.onclick = function () { $('.nav').classList.toggle('open'); };
    var path = location.pathname;
    TM.$$('.nav a, .tabbar a').forEach(function (a) { var h = a.getAttribute('href'); if (h !== '/' ? path.indexOf(h) === 0 : path === '/') a.classList.add('on'); });
    if (!/^\/admin/.test(path)) loadMe(); else TM._res({ user: null });
    try { var pend = sessionStorage.getItem('tm_reward'); if (pend) { sessionStorage.removeItem('tm_reward'); setTimeout(function () { TM.reward(JSON.parse(pend)); }, 900); } } catch (x) {}
    var hd = $('.page-hd');
    if (hd && !hd.hasAttribute('data-plain')) {
      if (!hd.querySelector('.blobs')) hd.insertAdjacentHTML('afterbegin', '<div class="blobs"><i></i><i></i><i></i></div>');
      if (!hd.querySelector('.deco')) {
        var DECO = { '/classes': ['sage', 'smile'], '/rest': ['sky', 'calm'], '/test': ['lilac', 'wow'], '/challenges': ['sun', 'smile'], '/ranking': ['sun', 'wow'], '/guide': ['mint', 'smile'], '/my': ['peach', 'smile'], '/about': ['lilac', 'smile'], '/business': ['sky', 'smile'], '/host': ['mint', 'smile'], '/contact': ['peach', 'smile'], '/help': ['sky', 'calm'] };
        var key = Object.keys(DECO).filter(function (k) { return path.indexOf(k) === 0; })[0];
        if (key) hd.querySelector('.wrap').insertAdjacentHTML('beforeend', '<div class="deco">' + TM.mong(DECO[key][0], DECO[key][1], 'bob') + '</div>');
      }
    }
    TM.$$('[data-mong]').forEach(function (el) { el.innerHTML = TM.mong(el.getAttribute('data-mong'), el.getAttribute('data-mood') || 'smile', el.getAttribute('data-anim') || 'bob'); });
    TM.$$('[data-share]').forEach(function (b) { b.addEventListener('click', function () { TM.share(b.getAttribute('data-share-title'), b.getAttribute('data-share-text'), b.getAttribute('data-share')); }); });
  });

  TM.share = function (title, text, url) {
    url = url || location.href; TM.track('share', location.pathname);
    if (navigator.share) return navigator.share({ title: title || document.title, text: text || '', url: url }).catch(function () {});
    TM.copy(url, '링크를 복사했어요');
  };
  TM.copy = function (text, msg) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { TM.toast(msg || '복사했어요'); }, function () {
      var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); TM.toast(msg || '복사했어요'); } catch (e) {} t.remove();
    });
  };
  /* 공용 표시 도우미 */
  var esc2 = esc;
  var W = { sunny: ['☀️', '맑음', '#FFD36E'], partly: ['🌤️', '구름 조금', '#FFE6A8'], fog: ['🌫️', '안개', '#D9DCEB'], cloudy: ['☁️', '흐림', '#B9C4DE'], rain: ['🌧️', '비', '#9CC3FF'], storm: ['⛈️', '천둥', '#A99BE8'] };
  TM.WEATHER = W;
  var BOARD = TM.BOARDS = { free: '쉼터', line: '오늘의 한 줄', diary: '명상 일기', review: '클래스 후기', tip: '쉼 노하우', meet: '함께해요', qna: '궁금해요', notice: '공지' };
  TM.priceOf = function (c) { if (!c.price) return '무료'; return TM.won(c.price) + (c.unit === 'team' ? ' <small>/ ' + (c.team_size || 2) + '인 1팀</small>' : ''); };

  TM.sessionCard = function (s) {
    return '<a class="sess" href="/classes/view/?id=' + s.id + '&s=' + s.session_id + '" data-track="sess:' + s.id + '"><span class="em c-' + esc2(s.color) + '">' + esc2(s.emoji) + '</span><span style="min-width:0"><span class="when">' + TM.when(s.starts_at) + '</span><h4>' + esc2(s.title) + '</h4><span class="meta">' + esc2(s.area) + ' · ' + (s.price ? TM.won(s.price) + (s.unit === 'team' ? '/팀' : '') : '무료') + ' · ' + (s.left > 0 ? (s.left <= 3 ? '<b style="color:#E5484D">' + s.left + (s.unit === 'team' ? '팀' : '자리') + ' 남음</b>' : s.left + (s.unit === 'team' ? '팀' : '자리')) : '마감') + '</span></span></a>';
  };
  TM.skyBar = function (weather) {
    var tot = weather.reduce(function (a, w) { return a + w.n; }, 0);
    var order = ['sunny', 'partly', 'fog', 'cloudy', 'rain', 'storm'];
    var rows = order.map(function (k) { var w = weather.find(function (x) { return x.weather === k; }); return { k: k, n: w ? w.n : 0 }; }).filter(function (x) { return x.n; });
    return '<div class="wbar">' + rows.map(function (r) { return '<i style="width:' + (r.n / tot) * 100 + '%;background:' + W[r.k][2] + '" title="' + W[r.k][1] + ' ' + r.n + '"></i>'; }).join('') + '</div>' +
      '<div class="row" style="gap:10px;font-size:13px">' + rows.map(function (r) { return '<span>' + W[r.k][0] + ' ' + Math.round((r.n / tot) * 100) + '%</span>'; }).join('') + '</div>';
  };


  TM.helpModal = function () {
    TM.modal('<div style="font-size:42px">🫂</div><h2>지금 많이 힘드신가요?</h2><p class="muted" style="margin:8px 0 18px">혼자 견디지 않아도 돼요. 아래 번호로 언제든 이야기할 수 있어요.</p>' +
      '<div class="helpcard" style="margin-bottom:8px"><span class="num">109</span><span><b>자살예방상담전화</b><br><small class="muted">24시간 · 전화와 문자 상담</small></span><a class="btn sm" style="margin-left:auto" href="tel:109">전화</a></div>' +
      '<div class="helpcard" style="margin-bottom:8px"><span class="num" style="font-size:20px">1577-0199</span><span><b>정신건강위기상담</b><br><small class="muted">24시간</small></span><a class="btn sm ghost" style="margin-left:auto" href="tel:15770199">전화</a></div>' +
      '<p class="muted" style="font-size:13px;margin-top:12px">지금 위험한 상황이라면 바로 119에 연락해 주세요. <a href="/help/" style="text-decoration:underline">도움받을 수 있는 곳 더 보기</a></p>');
  };
})();
