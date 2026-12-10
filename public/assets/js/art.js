/* 오늘마음 그림 도우미: 전시관 방 일러스트, 마음 무늬(생성형 그림), 이미지 저장 */
(function () {
  var esc = TM.esc;

  /* ── 전시관 방 ── */
  var ILL = {
    letter: '<svg viewBox="0 0 150 130"><rect x="22" y="46" width="96" height="66" rx="10" fill="#fff"/><path d="M22 54l48 34 48-34" stroke="#FFB3C1" stroke-width="4" fill="none" stroke-linejoin="round"/><path d="M70 76c-6-8-18-4-14 5 3 6 14 12 14 12s11-6 14-12c4-9-8-13-14-5z" fill="#FF8FA7"/><circle cx="120" cy="34" r="12" fill="#FFD36E"/><circle cx="132" cy="48" r="9" fill="#FFB3C1"/><circle cx="110" cy="52" r="8" fill="#C3B6FF"/><path d="M120 46v30M132 56v20M110 60v16" stroke="#7FD3A6" stroke-width="3" stroke-linecap="round"/></svg>',
    wall: '<svg viewBox="0 0 150 130"><rect x="14" y="18" width="128" height="104" rx="12" fill="#F3E2C6"/><rect x="26" y="30" width="38" height="36" rx="3" fill="#FFF3B8" transform="rotate(-6 45 48)"/><rect x="72" y="28" width="38" height="36" rx="3" fill="#FFD9E3" transform="rotate(5 91 46)"/><rect x="40" y="74" width="38" height="36" rx="3" fill="#CFF2E2" transform="rotate(4 59 92)"/><rect x="88" y="72" width="38" height="36" rx="3" fill="#D6E7FF" transform="rotate(-5 107 90)"/><circle cx="45" cy="33" r="3" fill="#FF8FA7"/><circle cx="91" cy="31" r="3" fill="#7464EE"/><circle cx="59" cy="77" r="3" fill="#FFB347"/><circle cx="107" cy="75" r="3" fill="#3FB58E"/></svg>',
    capsule: '<svg viewBox="0 0 150 130"><circle cx="80" cy="50" r="38" fill="#fff" opacity=".9"/><circle cx="64" cy="54" r="10" fill="#FFB3C1"/><circle cx="86" cy="42" r="10" fill="#C3B6FF"/><circle cx="96" cy="64" r="10" fill="#A4E6CB"/><circle cx="72" cy="72" r="9" fill="#FFDC85"/><rect x="44" y="80" width="72" height="44" rx="12" fill="#8B7CFF"/><circle cx="66" cy="102" r="10" fill="#fff"/><rect x="86" y="96" width="20" height="14" rx="4" fill="#5A48D4"/></svg>',
    pair: '<svg viewBox="0 0 150 130"><path d="M52 52c16 0 28 11 28 28 0 16-12 26-28 26S24 96 24 80c0-17 12-28 28-28z" fill="#C3B6FF"/><path d="M102 46c16 0 28 11 28 28 0 16-12 26-28 26S74 90 74 74c0-17 12-28 28-28z" fill="#A4E6CB"/><circle cx="45" cy="80" r="3" fill="#2B2742"/><circle cx="59" cy="80" r="3" fill="#2B2742"/><circle cx="95" cy="74" r="3" fill="#2B2742"/><circle cx="109" cy="74" r="3" fill="#2B2742"/><path d="M48 88q4 4 8 0M98 82q4 4 8 0" stroke="#2B2742" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M77 34c-4-6-13-3-10 4 2 4 10 9 10 9s8-5 10-9c3-7-6-10-10-4z" fill="#FF8FA7"/></svg>',
    gallery: '<svg viewBox="0 0 150 130"><rect x="18" y="26" width="58" height="72" rx="4" fill="#fff" stroke="#E9DCC5" stroke-width="5"/><circle cx="40" cy="52" r="12" fill="#FFD36E" opacity=".8"/><circle cx="55" cy="70" r="14" fill="#C3B6FF" opacity=".8"/><rect x="86" y="40" width="50" height="50" rx="4" fill="#fff" stroke="#E9DCC5" stroke-width="5"/><path d="M92 76q10-18 20-4t18-10" stroke="#9CC3FF" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="118" cy="56" r="6" fill="#FFB3C1"/></svg>',
    class: '<svg viewBox="0 0 150 130"><rect x="40" y="22" width="64" height="96" rx="32" fill="#fff"/><rect x="50" y="34" width="44" height="76" rx="22" fill="#CFE9DA"/><circle cx="84" cy="74" r="4" fill="#3FB58E"/><path d="M20 118h110" stroke="#BEE2AC" stroke-width="6" stroke-linecap="round"/><path d="M122 64c0-10 8-16 14-16" stroke="#7FD3A6" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  };
  TM.ROOMS = [
    { k: 'letter', no: 'ROOM 1', title: '마음 꽃다발 편지', desc: '고마운 사람의 좋은 점을 꽃 세 송이로 엮어 보내요.', href: '/lounge/letter/', cls: 'r-letter', cnt: function (c) { return c.letters ? '편지 ' + TM.num(c.letters) + '통' : ''; } },
    { k: 'wall', no: 'ROOM 2', title: '응원의 벽', desc: '이름 없이 붙이는 응원 한 장. 누군가에겐 오늘 필요한 말이에요.', href: '/lounge/wall/', cls: 'r-wall', cnt: function (c) { return c.postits ? '포스트잇 ' + TM.num(c.postits) + '장' : ''; } },
    { k: 'capsule', no: 'ROOM 3', title: '마음 캡슐 뽑기', desc: '하루 한 번 캡슐을 뽑고 36종 도감을 채워요.', href: '/lounge/capsule/', cls: 'r-capsule', cnt: function (c) { return c.pulls ? TM.num(c.pulls) + '번 뽑았어요' : ''; } },
    { k: 'pair', no: 'ROOM 4', title: '우리 사이 테스트', desc: '우리는 서로를 얼마나 알까? 둘이 함께 하는 10문항.', href: '/lounge/pair/', cls: 'r-pair', cnt: function (c) { return c.pairs ? TM.num(c.pairs) + '쌍 완료' : ''; } },
    { k: 'gallery', no: 'ROOM 5', title: '마음 무늬 갤러리', desc: '오늘의 마음으로 하나뿐인 무늬를 만들어 걸어요.', href: '/lounge/gallery/', cls: 'r-gallery', cnt: function (c) { return c.arts ? '작품 ' + TM.num(c.arts) + '점' : ''; } },
    { k: 'class', no: 'EXIT', title: '진짜 공간에서 만나요', desc: '둘이 듣는 사운드 쉼, 대화 살롱까지. 오프라인 클래스로 이어 가요.', href: '/classes/?kind=duo', cls: 'r-class', cnt: function () { return ''; } },
  ];
  TM.roomCard = function (r, counts) {
    var c = counts ? r.cnt(counts) : '';
    return '<a class="room ' + r.cls + '" href="' + r.href + '" data-track="lounge:' + r.k + '"><span class="no">' + r.no + '</span><h3>' + esc(r.title) + '</h3><p>' + esc(r.desc) + '</p><span class="go">들어가기 →</span>' + (c ? '<span class="cnt">' + esc(c) + '</span>' : '') + '<span class="ill">' + ILL[r.k] + '</span></a>';
  };

  /* ── 응원 포스트잇 ── */
  TM.postit = function (p, i) {
    var rot = ((p.id * 37) % 7) - 3;
    return '<div class="postit p-' + esc(p.color || 'yellow') + '" style="--rot:' + rot + 'deg" data-id="' + p.id + '">' + esc(p.text) +
      '<span class="by">' + (p.by ? esc(p.by) : '익명의 마음') + '</span>' +
      (p.myHeart !== undefined ? '<button class="heart ' + (p.myHeart ? 'on' : '') + '" data-heart="' + p.id + '" aria-label="하트">♥ <b>' + (p.hearts || 0) + '</b></button>' : '<span class="heart">♥ ' + (p.hearts || 0) + '</span>') + '</div>';
  };
  TM.frame = function (a, palettes) {
    return '<div class="frame" data-id="' + a.id + '"><div class="art">' + TM.artSVG(a.params, palettes) + '</div><div class="cap"><span><b>' + esc(a.title || '오늘의 마음') + '</b><small class="muted">' + esc(a.author ? a.author.nickname : (a.nickname || '')) + '</small></span>' +
      (a.myHeart !== undefined ? '<button class="todak ' + (a.myHeart ? 'on' : '') + '" data-aheart="' + a.id + '">♥ <b>' + (a.hearts || 0) + '</b></button>' : '<span class="muted" style="font-size:13px">♥ ' + (a.hearts || 0) + '</span>') + '</div></div>';
  };

  /* ── 마음 무늬: 같은 재료면 언제나 같은 그림 ── */
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var SHAPE_OF = { '설레요': 'star', '평온해요': 'circle', '고마워요': 'heart', '피곤해요': 'wave', '불안해요': 'zigzag', '뿌듯해요': 'sun', '외로워요': 'moon', '바빠요': 'dots', '무기력해요': 'drop', '화가 나요': 'tri', '잘 잤어요': 'moon', '긴장돼요': 'lines' };
  function shape(kind, x, y, s, col, op, rot) {
    var t = ' transform="rotate(' + rot.toFixed(1) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"', f = ' fill="' + col + '" opacity="' + op.toFixed(2) + '"';
    switch (kind) {
      case 'star': { var p = ''; for (var i = 0; i < 10; i++) { var r = i % 2 ? s * 0.42 : s, a = (Math.PI / 5) * i - Math.PI / 2; p += (i ? 'L' : 'M') + (x + r * Math.cos(a)).toFixed(1) + ' ' + (y + r * Math.sin(a)).toFixed(1); } return '<path d="' + p + 'Z"' + f + t + '/>'; }
      case 'heart': return '<path d="M' + x + ' ' + (y + s * 0.6) + 'C' + (x - s * 1.2) + ' ' + (y - s * 0.2) + ' ' + (x - s * 0.5) + ' ' + (y - s) + ' ' + x + ' ' + (y - s * 0.35) + 'C' + (x + s * 0.5) + ' ' + (y - s) + ' ' + (x + s * 1.2) + ' ' + (y - s * 0.2) + ' ' + x + ' ' + (y + s * 0.6) + 'Z"' + f + t + '/>';
      case 'wave': return '<path d="M' + (x - s * 1.6) + ' ' + y + 'q' + s * 0.4 + ' ' + -s * 0.5 + ' ' + s * 0.8 + ' 0t' + s * 0.8 + ' 0t' + s * 0.8 + ' 0t' + s * 0.8 + ' 0" stroke="' + col + '" stroke-width="' + (s * 0.28).toFixed(1) + '" fill="none" stroke-linecap="round" opacity="' + op.toFixed(2) + '"' + t + '/>';
      case 'zigzag': return '<path d="M' + (x - s * 1.4) + ' ' + y + 'l' + s * 0.35 + ' ' + -s * 0.5 + 'l' + s * 0.35 + ' ' + s * 0.5 + 'l' + s * 0.35 + ' ' + -s * 0.5 + 'l' + s * 0.35 + ' ' + s * 0.5 + 'l' + s * 0.35 + ' ' + -s * 0.5 + 'l' + s * 0.35 + ' ' + s * 0.5 + 'l' + s * 0.35 + ' ' + -s * 0.5 + '" stroke="' + col + '" stroke-width="' + (s * 0.2).toFixed(1) + '" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity="' + op.toFixed(2) + '"' + t + '/>';
      case 'sun': { var rays = ''; for (var j = 0; j < 8; j++) { var b = (Math.PI / 4) * j; rays += 'M' + (x + s * 0.8 * Math.cos(b)).toFixed(1) + ' ' + (y + s * 0.8 * Math.sin(b)).toFixed(1) + 'L' + (x + s * 1.25 * Math.cos(b)).toFixed(1) + ' ' + (y + s * 1.25 * Math.sin(b)).toFixed(1); } return '<g opacity="' + op.toFixed(2) + '"><circle cx="' + x + '" cy="' + y + '" r="' + (s * 0.6) + '" fill="' + col + '"/><path d="' + rays + '" stroke="' + col + '" stroke-width="' + (s * 0.14).toFixed(1) + '" stroke-linecap="round"/></g>'; }
      case 'moon': return '<path d="M' + (x + s * 0.3) + ' ' + (y - s) + 'A' + s + ' ' + s + ' 0 1 0 ' + (x + s * 0.3) + ' ' + (y + s) + 'A' + s * 0.75 + ' ' + s * 0.75 + ' 0 1 1 ' + (x + s * 0.3) + ' ' + (y - s) + 'Z"' + f + t + '/>';
      case 'dots': { var d = ''; for (var k = 0; k < 9; k++) d += '<circle cx="' + (x + ((k % 3) - 1) * s * 0.6).toFixed(1) + '" cy="' + (y + (Math.floor(k / 3) - 1) * s * 0.6).toFixed(1) + '" r="' + (s * 0.14).toFixed(1) + '"/>'; return '<g fill="' + col + '" opacity="' + op.toFixed(2) + '"' + t + '>' + d + '</g>'; }
      case 'drop': return '<path d="M' + x + ' ' + (y - s) + 'C' + (x + s * 0.2) + ' ' + (y - s * 0.4) + ' ' + (x + s * 0.8) + ' ' + y + ' ' + (x + s * 0.8) + ' ' + (y + s * 0.35) + 'A' + s * 0.8 + ' ' + s * 0.8 + ' 0 0 1 ' + (x - s * 0.8) + ' ' + (y + s * 0.35) + 'C' + (x - s * 0.8) + ' ' + y + ' ' + (x - s * 0.2) + ' ' + (y - s * 0.4) + ' ' + x + ' ' + (y - s) + 'Z"' + f + t + '/>';
      case 'tri': return '<path d="M' + x + ' ' + (y - s) + 'L' + (x + s * 0.9) + ' ' + (y + s * 0.6) + 'L' + (x - s * 0.9) + ' ' + (y + s * 0.6) + 'Z"' + f + ' stroke-linejoin="round"' + t + '/>';
      case 'lines': return '<path d="M' + (x - s) + ' ' + (y - s * 0.4) + 'h' + 2 * s + 'M' + (x - s) + ' ' + y + 'h' + 2 * s + 'M' + (x - s) + ' ' + (y + s * 0.4) + 'h' + 2 * s + '" stroke="' + col + '" stroke-width="' + (s * 0.16).toFixed(1) + '" stroke-linecap="round" opacity="' + op.toFixed(2) + '"' + t + '/>';
      default: return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (s * 0.8).toFixed(1) + '"' + f + '/>';
    }
  }
  TM.artSVG = function (p, palettes) {
    var R = rng((p.seed || 1) * 7919 + (p.e || 3) * 131 + (p.w || 'x').length * 17);
    var pal = (palettes && palettes[p.w]) || ['#C3B6FF', '#A4E6CB', '#FFE6DA', '#FFB3C1', '#ACCBFF'];
    var kinds = (p.tags || []).map(function (t) { return SHAPE_OF[t] || 'circle'; });
    if (!kinds.length) kinds = ['circle'];
    var id = 'af' + Math.floor(R() * 1e9);
    var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="' + pal[2] + '"/></linearGradient><filter id="' + id + 'b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="28"/></filter></defs>';
    out += '<rect width="400" height="400" fill="url(#' + id + 'g)"/>';
    for (var i = 0; i < 4; i++) out += '<circle cx="' + (R() * 400).toFixed(0) + '" cy="' + (R() * 400).toFixed(0) + '" r="' + (90 + R() * 80).toFixed(0) + '" fill="' + pal[i % pal.length] + '" opacity=".55" filter="url(#' + id + 'b)"/>';
    var n = 8 + (p.e || 3) * 4;
    for (var j = 0; j < n; j++) {
      var kind = kinds[j % kinds.length], s = 10 + R() * (j < 3 ? 46 : 26);
      out += shape(kind, 30 + R() * 340, 30 + R() * 340, s, pal[Math.floor(R() * pal.length)], 0.55 + R() * 0.4, R() * 360);
    }
    out += '<circle cx="200" cy="200" r="190" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="2 10"/>';
    return out + '</svg>';
  };

  /* ── SVG를 PNG로 저장 ── */
  TM.savePng = function (svg, name, size) {
    size = size || 1080;
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'); c.width = size; c.height = size;
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.drawImage(img, 0, 0, size, size);
      c.toBlob(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name || 'todaymind.png'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); });
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  // 카드형 결과 이미지 (캔버스에 글자를 직접 그림)
  TM.cardPng = function (opt) {
    var W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, W, H); (opt.bg || ['#F3EFFF', '#E4F7EF', '#FFF0E8']).forEach(function (col, i, arr) { g.addColorStop(i / (arr.length - 1), col); });
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.75)'; roundRect(x, 70, 70, W - 140, H - 140, 56); x.fill();
    var font = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    x.textAlign = 'center'; x.fillStyle = '#7464EE'; x.font = '800 38px ' + font; x.fillText(opt.eyebrow || '오늘마음', W / 2, 190);
    x.font = '120px ' + font; x.fillText(opt.emoji || '🌿', W / 2, 360);
    x.fillStyle = '#23213A'; x.font = '850 72px ' + font; wrap(x, opt.title || '', W / 2, 500, W - 240, 86);
    x.fillStyle = '#4B4864'; x.font = '600 38px ' + font;
    var y = wrap(x, opt.sub || '', W / 2, 640, W - 260, 56);
    (opt.lines || []).forEach(function (l, i) { x.fillStyle = i % 2 ? '#4B4864' : '#23213A'; x.font = (i % 2 ? '600 ' : '800 ') + '40px ' + font; x.fillText(l, W / 2, y + 90 + i * 62); });
    x.fillStyle = '#8B88A2'; x.font = '700 32px ' + font; x.fillText('todaymind.pages.dev', W / 2, H - 130);
    c.toBlob(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = opt.file || 'todaymind-card.png'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); });
    function roundRect(ctx, a, b, w, h, r) { ctx.beginPath(); ctx.moveTo(a + r, b); ctx.arcTo(a + w, b, a + w, b + h, r); ctx.arcTo(a + w, b + h, a, b + h, r); ctx.arcTo(a, b + h, a, b, r); ctx.arcTo(a, b, a + w, b, r); ctx.closePath(); }
    function wrap(ctx, text, cx, cy, maxW, lh) {
      var words = String(text).split(' '), line = '', yy = cy;
      words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, cx, yy); line = w; yy += lh; } else line = t; });
      if (line) ctx.fillText(line, cx, yy);
      return yy;
    }
  };
})();
